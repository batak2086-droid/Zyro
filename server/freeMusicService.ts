import type { Track } from '../src/types/music.ts';

const AUDIUS_DISCOVERY_HOST = 'https://discoveryprovider.audius.co';
const AUDIUS_APP_NAME = 'ZYRO';
const VALID_TRACK_ID = /^[a-zA-Z0-9_-]{3,32}$/;
const MAX_AUDIO_BYTES = 35 * 1024 * 1024; // 35 MB safety cap

interface AudiusRawTrack {
  id?: string;
  title?: string;
  duration?: number;
  genre?: string;
  mood?: string;
  is_streamable?: boolean;
  is_downloadable?: boolean;
  artwork?: {
    '150x150'?: string;
    '480x480'?: string;
    '1000x1000'?: string;
  };
  user?: {
    id?: string;
    name?: string;
    handle?: string;
  };
}

function sanitizeHttpsUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:') return parsed.toString();
  } catch {
    // ignore invalid URLs
  }
  return '';
}

function mapAudiusTrack(raw: AudiusRawTrack): Track | null {
  const id = typeof raw.id === 'string' ? raw.id.trim() : '';
  if (!VALID_TRACK_ID.test(id)) return null;
  if (raw.is_streamable === false) return null;

  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  if (!title) return null;

  const artist =
    (typeof raw.user?.name === 'string' && raw.user.name.trim()) ||
    (typeof raw.user?.handle === 'string' && raw.user.handle.trim()) ||
    'Independent Artist';

  const artwork =
    sanitizeHttpsUrl(raw.artwork?.['480x480']) ||
    sanitizeHttpsUrl(raw.artwork?.['1000x1000']) ||
    sanitizeHttpsUrl(raw.artwork?.['150x150']);

  const durationSec =
    typeof raw.duration === 'number' && Number.isFinite(raw.duration) && raw.duration > 0
      ? Math.round(raw.duration)
      : 0;

  return {
    id: `free-${id}`,
    audiusTrackId: id,
    title,
    artist,
    album: raw.genre ? `${raw.genre} · Open Indie` : 'Open Indie',
    genre: raw.genre || undefined,
    durationSec,
    artwork,
    source: 'open_audio',
    qualityLabel: 'MP3 320k · Free Offline',
    streamUrl: `/api/free-music/stream/${encodeURIComponent(id)}`,
  };
}

export async function getTrendingFreeMusic(genre?: string, limit = 24): Promise<Track[]> {
  const params = new URLSearchParams({
    app_name: AUDIUS_APP_NAME,
    limit: String(Math.min(40, Math.max(1, limit))),
  });
  const cleanGenre = (genre || '').trim().slice(0, 40);
  if (cleanGenre && cleanGenre.toLowerCase() !== 'all') {
    params.set('genre', cleanGenre);
  }

  const resp = await fetch(`${AUDIUS_DISCOVERY_HOST}/v1/tracks/trending?${params.toString()}`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(10_000),
  });
  if (!resp.ok) {
    throw new Error(`Free music catalog unavailable (${resp.status})`);
  }
  const json = (await resp.json()) as { data?: AudiusRawTrack[] };
  return (json.data || [])
    .map(mapAudiusTrack)
    .filter((t): t is Track => Boolean(t));
}

export async function searchFreeMusic(query: string, limit = 24): Promise<Track[]> {
  const clean = query.trim().slice(0, 100);
  if (!clean) return getTrendingFreeMusic(undefined, limit);

  const params = new URLSearchParams({
    query: clean,
    app_name: AUDIUS_APP_NAME,
    limit: String(Math.min(40, Math.max(1, limit))),
  });

  const resp = await fetch(`${AUDIUS_DISCOVERY_HOST}/v1/tracks/search?${params.toString()}`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(10_000),
  });
  if (!resp.ok) {
    throw new Error(`Free music search failed (${resp.status})`);
  }
  const json = (await resp.json()) as { data?: AudiusRawTrack[] };
  return (json.data || [])
    .map(mapAudiusTrack)
    .filter((t): t is Track => Boolean(t));
}

export function isValidFreeTrackId(trackId: string): boolean {
  return VALID_TRACK_ID.test(trackId);
}

export async function fetchFreeTrackAudioResponse(
  trackId: string,
  rangeHeader?: string,
): Promise<{
  status: number;
  contentType: string;
  contentLength?: string;
  contentRange?: string;
  acceptRanges?: string;
  body: ReadableStream<Uint8Array>;
}> {
  if (!VALID_TRACK_ID.test(trackId)) {
    throw new Error('Invalid free music track ID.');
  }

  const headers: Record<string, string> = {};
  if (rangeHeader && /^bytes=\d*-\d*$/.test(rangeHeader.trim())) {
    headers['Range'] = rangeHeader.trim();
  }

  const upstreamUrl = `${AUDIUS_DISCOVERY_HOST}/v1/tracks/${encodeURIComponent(trackId)}/stream?app_name=${AUDIUS_APP_NAME}`;
  const resp = await fetch(upstreamUrl, {
    headers,
    redirect: 'follow',
    signal: AbortSignal.timeout(25_000),
  });

  if (!resp.ok || !resp.body) {
    throw new Error(`Upstream audio unavailable (${resp.status})`);
  }

  const contentType = resp.headers.get('content-type') || 'audio/mpeg';
  if (!contentType.startsWith('audio/') && contentType !== 'application/octet-stream') {
    throw new Error('Upstream response is not a valid audio stream.');
  }

  const contentLength = resp.headers.get('content-length') || undefined;
  if (contentLength && Number(contentLength) > MAX_AUDIO_BYTES) {
    throw new Error('Audio track exceeds maximum offline download size.');
  }

  return {
    status: resp.status,
    contentType,
    contentLength,
    contentRange: resp.headers.get('content-range') || undefined,
    acceptRanges: resp.headers.get('accept-ranges') || 'bytes',
    body: resp.body,
  };
}
