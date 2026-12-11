import type { LyricsPayload, Track } from '../types/music';

const DB_NAME = 'zyro-offline-downloads-db';
const STORE_NAME = 'downloads';
const DB_VERSION = 1;

interface StoredOfflineRecord {
  id: string;
  track: Track;
  audioBlob?: Blob;
  audioFileName?: string;
  artworkBlob?: Blob;
  lyrics: LyricsPayload;
  downloadedAt: number;
  sizeBytes: number;
}

export interface OfflineDownloadEntry {
  id: string;
  track: Track;
  hasOfflineAudio: boolean;
  audioStreamUrl?: string;
  audioFileName?: string;
  offlineArtworkUrl?: string;
  lyrics: LyricsPayload;
  downloadedAt: number;
  sizeBytes: number;
}

const audioUrlCache = new Map<string, string>();
const artworkUrlCache = new Map<string, string>();

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function hydrateRecord(rec: StoredOfflineRecord): OfflineDownloadEntry {
  let audioStreamUrl: string | undefined;
  if (rec.audioBlob) {
    audioStreamUrl = audioUrlCache.get(rec.id);
    if (!audioStreamUrl) {
      audioStreamUrl = URL.createObjectURL(rec.audioBlob);
      audioUrlCache.set(rec.id, audioStreamUrl);
    }
  }

  let offlineArtworkUrl: string | undefined;
  if (rec.artworkBlob) {
    offlineArtworkUrl = artworkUrlCache.get(rec.id);
    if (!offlineArtworkUrl) {
      offlineArtworkUrl = URL.createObjectURL(rec.artworkBlob);
      artworkUrlCache.set(rec.id, offlineArtworkUrl);
    }
  }

  const hydratedTrack: Track = {
    ...rec.track,
    artwork: offlineArtworkUrl || rec.track.artwork,
    ...(audioStreamUrl
      ? {
          source: 'local' as const,
          streamUrl: audioStreamUrl,
          qualityLabel: rec.track.qualityLabel.includes('Offline')
            ? rec.track.qualityLabel
            : `${rec.track.qualityLabel} · Offline`,
        }
      : {}),
  };

  return {
    id: rec.id,
    track: hydratedTrack,
    hasOfflineAudio: Boolean(rec.audioBlob),
    audioStreamUrl,
    audioFileName: rec.audioFileName,
    offlineArtworkUrl,
    lyrics: rec.lyrics,
    downloadedAt: rec.downloadedAt,
    sizeBytes: rec.sizeBytes,
  };
}

async function tryFetchArtworkBlob(url: string): Promise<Blob | undefined> {
  if (!url || url.startsWith('blob:')) return undefined;
  try {
    const resp = await fetch(url, { mode: 'cors', signal: AbortSignal.timeout(4500) });
    if (!resp.ok) return undefined;
    const blob = await resp.blob();
    if (blob.size > 0 && blob.size < 5 * 1024 * 1024) return blob;
  } catch {
    // Some artwork CDNs omit CORS headers; keep URL fallback cleanly
  }
  return undefined;
}

export async function saveTrackOffline(params: {
  track: Track;
  lyrics: LyricsPayload;
  audioBlob?: Blob;
  audioFileName?: string;
}): Promise<OfflineDownloadEntry> {
  const artworkBlob = await tryFetchArtworkBlob(params.track.artwork);
  const lyricsBytes = new Blob([JSON.stringify(params.lyrics)]).size;
  const sizeBytes = (params.audioBlob?.size || 0) + (artworkBlob?.size || 0) + lyricsBytes;

  // Store clean track metadata without transient blob: URLs
  const cleanTrack: Track = {
    ...params.track,
    streamUrl: params.track.streamUrl?.startsWith('blob:') ? undefined : params.track.streamUrl,
  };

  const record: StoredOfflineRecord = {
    id: params.track.id,
    track: cleanTrack,
    audioBlob: params.audioBlob,
    audioFileName: params.audioFileName || params.track.localFileName,
    artworkBlob,
    lyrics: params.lyrics,
    downloadedAt: Date.now(),
    sizeBytes,
  };

  // Clear old cached object URLs for this ID before re-hydrating
  const oldAudio = audioUrlCache.get(record.id);
  if (oldAudio) {
    URL.revokeObjectURL(oldAudio);
    audioUrlCache.delete(record.id);
  }
  const oldArt = artworkUrlCache.get(record.id);
  if (oldArt) {
    URL.revokeObjectURL(oldArt);
    artworkUrlCache.delete(record.id);
  }

  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  return hydrateRecord(record);
}

export async function attachOfflineAudioToDownload(
  trackId: string,
  file: File,
): Promise<OfflineDownloadEntry | null> {
  if (typeof indexedDB === 'undefined') return null;
  const db = await openDb();
  const existing = await new Promise<StoredOfflineRecord | undefined>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(trackId);
    req.onsuccess = () => resolve(req.result as StoredOfflineRecord | undefined);
    req.onerror = () => reject(req.error);
  });
  if (!existing) return null;

  const lyricsBytes = new Blob([JSON.stringify(existing.lyrics)]).size;
  const updated: StoredOfflineRecord = {
    ...existing,
    audioBlob: file,
    audioFileName: file.name,
    sizeBytes: file.size + (existing.artworkBlob?.size || 0) + lyricsBytes,
    downloadedAt: Date.now(),
  };

  const oldAudio = audioUrlCache.get(trackId);
  if (oldAudio) {
    URL.revokeObjectURL(oldAudio);
    audioUrlCache.delete(trackId);
  }

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(updated);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  return hydrateRecord(updated);
}

export async function loadAllOfflineDownloads(): Promise<OfflineDownloadEntry[]> {
  if (typeof indexedDB === 'undefined') return [];
  try {
    const db = await openDb();
    const records = await new Promise<StoredOfflineRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as StoredOfflineRecord[]) || []);
      req.onerror = () => reject(req.error);
    });
    records.sort((a, b) => b.downloadedAt - a.downloadedAt);
    return records.map(hydrateRecord);
  } catch {
    return [];
  }
}

export async function getOfflineAudioBlob(
  trackId: string,
): Promise<{ blob: Blob; fileName: string } | null> {
  if (typeof indexedDB === 'undefined') return null;
  try {
    const db = await openDb();
    const rec = await new Promise<StoredOfflineRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(trackId);
      req.onsuccess = () => resolve(req.result as StoredOfflineRecord | undefined);
      req.onerror = () => reject(req.error);
    });
    if (!rec?.audioBlob) return null;
    return {
      blob: rec.audioBlob,
      fileName: rec.audioFileName || `${rec.track.artist} - ${rec.track.title}.audio`,
    };
  } catch {
    return null;
  }
}

export async function removeOfflineDownload(trackId: string): Promise<void> {
  const oldAudio = audioUrlCache.get(trackId);
  if (oldAudio) {
    URL.revokeObjectURL(oldAudio);
    audioUrlCache.delete(trackId);
  }
  const oldArt = artworkUrlCache.get(trackId);
  if (oldArt) {
    URL.revokeObjectURL(oldArt);
    artworkUrlCache.delete(trackId);
  }
  if (typeof indexedDB === 'undefined') return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(trackId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function formatLrcTimestamp(ms: number): string {
  const totalSec = Math.max(0, ms) / 1000;
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const centis = Math.floor((ms % 1000) / 10);
  return `[${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}]`;
}

function sanitizeFileName(name: string): string {
  return name.replace(/[<>:"/\\|?*]+/g, '').trim().slice(0, 80) || 'zyro-track';
}

export function exportLyricsAsLrcFile(track: Track, lyrics: LyricsPayload): void {
  const header = [
    `[ti:${track.title}]`,
    `[ar:${track.artist}]`,
    track.album ? `[al:${track.album}]` : '',
    `[by:ZYRO Offline Lyrics]`,
    '',
  ]
    .filter(Boolean)
    .join('\n');

  const body =
    lyrics.synced && lyrics.lines.length > 0
      ? lyrics.lines.map((l) => `${formatLrcTimestamp(l.timeMs)}${l.text}`).join('\n')
      : lyrics.plainText || lyrics.lines.map((l) => l.text).join('\n');

  const blob = new Blob([`${header}${body}\n`], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${sanitizeFileName(`${track.artist} - ${track.title}`)}.${lyrics.synced ? 'lrc' : 'txt'}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportAudioBlobToDevice(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = sanitizeFileName(fileName);
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
