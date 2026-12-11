import crypto from 'node:crypto';
import type { Server as HttpServer } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import type {
  PartyMember,
  PartyPlaybackState,
  PartyRoomState,
  Track,
} from '../src/types/music.ts';

// WAVR party code alphabet: excludes ambiguous O and I so "oh" is always zero (0)
const PARTY_ALPHABET = '0123456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const MAX_ROOMS = 500;

interface InternalClient {
  id: string;
  name: string;
  ws: WebSocket;
  roomCode: string | null;
}

interface InternalRoom {
  code: string;
  hostId: string;
  maxCapacity: number;
  hostOnlyControl: boolean;
  members: Map<string, { member: PartyMember; client: InternalClient }>;
  playback: PartyPlaybackState;
  createdAt: number;
}

const rooms = new Map<string, InternalRoom>();

function generatePartyCode(): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    const bytes = crypto.randomBytes(6);
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += PARTY_ALPHABET[bytes[i] % PARTY_ALPHABET.length];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function serializeRoom(room: InternalRoom): PartyRoomState {
  return {
    code: room.code,
    hostId: room.hostId,
    maxCapacity: room.maxCapacity,
    hostOnlyControl: room.hostOnlyControl,
    members: Array.from(room.members.values()).map((entry) => ({
      ...entry.member,
      isHost: entry.member.id === room.hostId,
    })),
    playback: room.playback,
    createdAt: room.createdAt,
  };
}

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room: InternalRoom, eventType = 'room:state'): void {
  const state = serializeRoom(room);
  for (const { client } of room.members.values()) {
    sendJson(client.ws, {
      type: eventType,
      room: state,
      serverMs: Date.now(),
    });
  }
}

function leaveCurrentRoom(client: InternalClient): void {
  if (!client.roomCode) return;
  const room = rooms.get(client.roomCode);
  client.roomCode = null;
  if (!room) return;

  room.members.delete(client.id);
  if (room.members.size === 0) {
    rooms.delete(room.code);
    return;
  }

  // Promote earliest remaining member if host left
  if (room.hostId === client.id) {
    const nextHost = Array.from(room.members.values()).sort(
      (a, b) => a.member.joinedAt - b.member.joinedAt,
    )[0];
    if (nextHost) {
      room.hostId = nextHost.member.id;
    }
  }
  broadcastRoom(room);
}

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Listener';
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 32);
  return cleaned || 'Listener';
}

function sanitizeCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .toUpperCase()
    .replace(/O/g, '0')
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}

export function attachPartyWebSocketServer(httpServer: HttpServer): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (req, socket, head) => {
    let pathname = '';
    try {
      pathname = new URL(req.url || '/', 'http://localhost').pathname;
    } catch {
      return;
    }
    if (pathname !== '/ws/party') return;

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (ws) => {
    const client: InternalClient = {
      id: crypto.randomUUID(),
      name: 'Listener',
      ws,
      roomCode: null,
    };

    sendJson(ws, {
      type: 'connected',
      clientId: client.id,
      serverMs: Date.now(),
    });

    ws.on('message', (rawData) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(rawData)) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg['type'] || '');

      // NTP-style clock sync ping/pong (WAVR Listen Together protocol)
      if (type === 'ping') {
        sendJson(ws, {
          type: 'pong',
          clientMs: Number(msg['clientMs']) || Date.now(),
          serverMs: Date.now(),
        });
        return;
      }

      if (type === 'room:create') {
        leaveCurrentRoom(client);
        if (rooms.size >= MAX_ROOMS) {
          const oldest = rooms.keys().next().value;
          if (oldest) rooms.delete(oldest);
        }

        client.name = sanitizeName(msg['name']);
        const code = generatePartyCode();
        const initialTrack = (msg['track'] as Track | null) ?? null;
        const initialPositionMs = Math.max(0, Number(msg['positionMs']) || 0);
        const initialPlaying = Boolean(msg['isPlaying']);

        const room: InternalRoom = {
          code,
          hostId: client.id,
          maxCapacity: 5,
          hostOnlyControl: false,
          members: new Map(),
          playback: {
            track: initialTrack,
            positionMs: initialPositionMs,
            anchorMs: Date.now(),
            isPlaying: initialPlaying,
            updatedBy: client.id,
          },
          createdAt: Date.now(),
        };

        room.members.set(client.id, {
          member: {
            id: client.id,
            name: client.name,
            isHost: true,
            joinedAt: Date.now(),
          },
          client,
        });
        rooms.set(code, room);
        client.roomCode = code;
        broadcastRoom(room);
        return;
      }

      if (type === 'room:join') {
        const code = sanitizeCode(msg['code']);
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, {
            type: 'room:error',
            error: `Party "${code || '???'}" not found. Check the 6-character code.`,
          });
          return;
        }
        if (room.members.size >= room.maxCapacity && !room.members.has(client.id)) {
          sendJson(ws, {
            type: 'room:error',
            error: `This party is full (${room.maxCapacity}/${room.maxCapacity} listeners).`,
          });
          return;
        }

        leaveCurrentRoom(client);
        client.name = sanitizeName(msg['name']);
        room.members.set(client.id, {
          member: {
            id: client.id,
            name: client.name,
            isHost: false,
            joinedAt: Date.now(),
          },
          client,
        });
        client.roomCode = code;
        broadcastRoom(room);
        return;
      }

      if (type === 'room:leave') {
        leaveCurrentRoom(client);
        sendJson(ws, { type: 'room:left' });
        return;
      }

      if (!client.roomCode) return;
      const room = rooms.get(client.roomCode);
      if (!room) return;

      if (type === 'room:settings') {
        if (room.hostId !== client.id) {
          sendJson(ws, { type: 'room:error', error: 'Only the host can change party settings.' });
          return;
        }
        if (typeof msg['maxCapacity'] === 'number') {
          room.maxCapacity = Math.min(12, Math.max(2, Math.round(msg['maxCapacity'])));
        }
        if (typeof msg['hostOnlyControl'] === 'boolean') {
          room.hostOnlyControl = msg['hostOnlyControl'];
        }
        broadcastRoom(room);
        return;
      }

      if (type === 'room:kick') {
        if (room.hostId !== client.id) return;
        const targetId = String(msg['memberId'] || '');
        if (!targetId || targetId === client.id) return;
        const targetEntry = room.members.get(targetId);
        if (!targetEntry) return;
        room.members.delete(targetId);
        targetEntry.client.roomCode = null;
        sendJson(targetEntry.client.ws, {
          type: 'room:kicked',
          reason: 'Removed from the party by the host.',
        });
        broadcastRoom(room);
        return;
      }

      if (type === 'playback:sync') {
        if (room.hostOnlyControl && room.hostId !== client.id) {
          sendJson(ws, {
            type: 'room:error',
            error: 'Only the host controls playback right now.',
          });
          return;
        }

        const nextTrack =
          msg['track'] !== undefined ? (msg['track'] as Track | null) : room.playback.track;
        const nextPositionMs =
          typeof msg['positionMs'] === 'number' && Number.isFinite(msg['positionMs'])
            ? Math.max(0, msg['positionMs'])
            : room.playback.positionMs;
        const nextPlaying =
          typeof msg['isPlaying'] === 'boolean' ? msg['isPlaying'] : room.playback.isPlaying;

        room.playback = {
          track: nextTrack,
          positionMs: nextPositionMs,
          anchorMs: Date.now(),
          isPlaying: nextPlaying,
          updatedBy: client.id,
        };
        broadcastRoom(room, 'playback:update');
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom(client);
    });
  });

  return wss;
}
