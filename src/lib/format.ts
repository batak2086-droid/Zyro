import type { LyricLine } from '../types/music';

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatRemainingTime(current: number, duration: number): string {
  if (!Number.isFinite(duration) || duration <= 0) return '-0:00';
  const rem = Math.max(0, Math.floor(duration - current));
  return `-${formatTime(rem)}`;
}

export function formatTotalDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return '0 min';
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.round((totalSeconds % 3600) / 60);
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${Math.max(1, mins)} min`;
}

const CLIENT_LRC_RE = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

export function parseUserLyricsInput(raw: string): { synced: boolean; lines: LyricLine[] } {
  const trimmed = raw.trim();
  if (!trimmed) return { synced: false, lines: [] };

  const syncedLines: LyricLine[] = [];
  for (const row of trimmed.split(/\r?\n/)) {
    const matches = [...row.matchAll(CLIENT_LRC_RE)];
    if (matches.length === 0) continue;
    const text = row.replace(CLIENT_LRC_RE, '').trim();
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
      syncedLines.push({
        timeMs: minutes * 60_000 + seconds * 1000 + millis,
        text: text || '···',
      });
    }
  }

  if (syncedLines.length > 0) {
    syncedLines.sort((a, b) => a.timeMs - b.timeMs);
    return { synced: true, lines: syncedLines };
  }

  const plainLines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((text, idx) => ({ timeMs: idx * 4000, text }));

  return { synced: false, lines: plainLines };
}

export function isTrustedOAuthOrigin(origin: string): boolean {
  return origin === window.location.origin;
}
