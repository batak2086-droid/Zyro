import type { LyricLine, LyricsPayload } from '../src/types/music.ts';

interface CachedLyrics {
  payload: LyricsPayload;
  expiresAt: number;
}

const LYRICS_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_CACHE = 400;
const cache = new Map<string, CachedLyrics>();

const LRC_TIME_RE = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

export function parseLrc(syncedLyrics: string): LyricLine[] {
  const lines: LyricLine[] = [];
  for (const rawLine of syncedLyrics.split(/\r?\n/)) {
    const matches = [...rawLine.matchAll(LRC_TIME_RE)];
    if (matches.length === 0) continue;
    const text = rawLine.replace(LRC_TIME_RE, '').trim();
    for (const m of matches) {
      const minutes = Number(m[1]);
      const seconds = Number(m[2]);
      const fracRaw = m[3] || '0';
      const millis =
        fracRaw.length === 1
          ? Number(fracRaw) * 100
          : fracRaw.length === 2
            ? Number(fracRaw) * 10
            : Number(fracRaw.slice(0, 3));
      const timeMs = minutes * 60_000 + seconds * 1000 + millis;
      lines.push({ timeMs, text: text || '···' });
    }
  }
  lines.sort((a, b) => a.timeMs - b.timeMs);
  return lines;
}

function cleanQueryPart(value: string): string {
  return value
    .replace(/\s*\((?:feat\.|ft\.|official|audio|video|lyric|remaster|deluxe)[^)]*\)/gi, '')
    .replace(/\s*\[(?:official|audio|video|lyric|explicit)[^\]]*\]/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

interface LrcLibRecord {
  trackName?: string;
  artistName?: string;
  albumName?: string;
  duration?: number;
  instrumental?: boolean;
  plainLyrics?: string | null;
  syncedLyrics?: string | null;
}

function mapLrcLibRecord(rec: LrcLibRecord): LyricsPayload | null {
  if (rec.instrumental) {
    return {
      source: 'lrclib',
      synced: false,
      lines: [],
      plainText: 'Instrumental track',
      trackName: rec.trackName,
      artistName: rec.artistName,
      instrumental: true,
    };
  }
  if (rec.syncedLyrics && rec.syncedLyrics.trim()) {
    const lines = parseLrc(rec.syncedLyrics);
    if (lines.length > 0) {
      return {
        source: 'lrclib',
        synced: true,
        lines,
        plainText: rec.plainLyrics || lines.map((l) => l.text).join('\n'),
        trackName: rec.trackName,
        artistName: rec.artistName,
      };
    }
  }
  if (rec.plainLyrics && rec.plainLyrics.trim()) {
    const plainLines = rec.plainLyrics
      .split(/\r?\n/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((text, idx) => ({ timeMs: idx * 4000, text }));
    return {
      source: 'lrclib',
      synced: false,
      lines: plainLines,
      plainText: rec.plainLyrics,
      trackName: rec.trackName,
      artistName: rec.artistName,
    };
  }
  return null;
}

export async function fetchLyrics(params: {
  title: string;
  artist: string;
  album?: string;
  durationSec?: number;
}): Promise<LyricsPayload> {
  const cleanTitle = cleanQueryPart(params.title);
  const cleanArtist = cleanQueryPart(params.artist.split(',')[0] || params.artist);
  const cacheKey = `${cleanArtist.toLowerCase()}::${cleanTitle.toLowerCase()}::${Math.round(params.durationSec || 0)}`;

  const existing = cache.get(cacheKey);
  if (existing && existing.expiresAt > Date.now()) {
    return existing.payload;
  }

  const headers = {
    'User-Agent': 'ZYRO/1.0 (https://github.com/flamex111/wavr-compatible)',
    Accept: 'application/json',
  };

  let result: LyricsPayload | null = null;

  // 1. Exact LRCLIB lookup
  try {
    const qs = new URLSearchParams({
      track_name: cleanTitle,
      artist_name: cleanArtist,
    });
    if (params.album) qs.set('album_name', cleanQueryPart(params.album));
    if (params.durationSec && params.durationSec > 10) {
      qs.set('duration', String(Math.round(params.durationSec)));
    }
    const resp = await fetch(`https://lrclib.net/api/get?${qs.toString()}`, {
      headers,
      signal: AbortSignal.timeout(5000),
    });
    if (resp.ok) {
      const data = (await resp.json()) as LrcLibRecord;
      result = mapLrcLibRecord(data);
    }
  } catch {
    // Fall through to LRCLIB search
  }

  // 2. Fuzzy LRCLIB search (preferring synced lyrics & closest duration)
  if (!result) {
    try {
      const qs = new URLSearchParams({
        q: `${cleanArtist} ${cleanTitle}`,
      });
      const resp = await fetch(`https://lrclib.net/api/search?${qs.toString()}`, {
        headers,
        signal: AbortSignal.timeout(5000),
      });
      if (resp.ok) {
        const list = (await resp.json()) as LrcLibRecord[];
        if (Array.isArray(list) && list.length > 0) {
          const sorted = [...list].sort((a, b) => {
            const aSynced = a.syncedLyrics ? 1 : 0;
            const bSynced = b.syncedLyrics ? 1 : 0;
            if (aSynced !== bSynced) return bSynced - aSynced;
            if (params.durationSec && a.duration && b.duration) {
              return (
                Math.abs(a.duration - params.durationSec) -
                Math.abs(b.duration - params.durationSec)
              );
            }
            return 0;
          });
          for (const candidate of sorted) {
            const mapped = mapLrcLibRecord(candidate);
            if (mapped) {
              result = mapped;
              break;
            }
          }
        }
      }
    } catch {
      // Ignore network errors
    }
  }

  const finalPayload: LyricsPayload = result ?? {
    source: 'none',
    synced: false,
    lines: [],
    plainText: '',
  };

  if (cache.size >= MAX_CACHE) {
    const firstKey = cache.keys().next().value;
    if (firstKey) cache.delete(firstKey);
  }
  cache.set(cacheKey, { payload: finalPayload, expiresAt: Date.now() + LYRICS_TTL_MS });
  return finalPayload;
}
