import type { Track } from '../types/music';

const DB_NAME = 'zyro-local-audio-db';
const STORE_NAME = 'files';
const DB_VERSION = 1;

interface StoredAudioRecord {
  id: string;
  file: Blob;
  fileName: string;
  title: string;
  artist: string;
  album: string;
  durationSec: number;
  qualityLabel: string;
  addedAt: number;
}

const blobUrlCache = new Map<string, string>();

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

function detectQualityLabel(fileName: string, mimeType: string): string {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  if (ext === 'flac' || mimeType.includes('flac')) return 'Hi-Res FLAC';
  if (ext === 'wav' || mimeType.includes('wav')) return 'Lossless WAV';
  if (ext === 'alac' || ext === 'aiff') return 'Lossless Local';
  if (ext === 'm4a' || ext === 'aac') return 'AAC Local';
  if (ext === 'ogg' || ext === 'opus') return 'Opus Local';
  return 'MP3 Local';
}

function parseFilenameMetadata(fileName: string): { title: string; artist: string } {
  const withoutExt = fileName.replace(/\.[^/.]+$/, '').replace(/_/g, ' ').trim();
  const dashSplit = withoutExt.split(/\s+[-–—]\s+/);
  if (dashSplit.length >= 2) {
    return {
      artist: dashSplit[0].trim() || 'Local Artist',
      title: dashSplit.slice(1).join(' - ').trim() || withoutExt,
    };
  }
  return {
    title: withoutExt || 'Untitled Audio',
    artist: 'Local Library',
  };
}

function probeAudioDuration(blob: Blob): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const audio = new Audio();
    audio.preload = 'metadata';
    const done = (secs: number) => {
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(secs) && secs > 0 ? Math.round(secs) : 0);
    };
    audio.onloadedmetadata = () => done(audio.duration);
    audio.onerror = () => done(0);
    audio.src = url;
  });
}

function recordToTrack(rec: StoredAudioRecord): Track {
  let streamUrl = blobUrlCache.get(rec.id);
  if (!streamUrl) {
    streamUrl = URL.createObjectURL(rec.file);
    blobUrlCache.set(rec.id, streamUrl);
  }
  return {
    id: rec.id,
    title: rec.title,
    artist: rec.artist,
    album: rec.album,
    durationSec: rec.durationSec,
    artwork: '',
    source: 'local',
    qualityLabel: rec.qualityLabel,
    streamUrl,
    localFileName: rec.fileName,
  };
}

export async function importLocalAudioFiles(files: FileList | File[]): Promise<Track[]> {
  const list = Array.from(files);
  const db = await openDb();
  const addedTracks: Track[] = [];

  for (const file of list) {
    const { title, artist } = parseFilenameMetadata(file.name);
    const durationSec = await probeAudioDuration(file);
    const id = `local:${crypto.randomUUID()}`;
    const record: StoredAudioRecord = {
      id,
      file,
      fileName: file.name,
      title,
      artist,
      album: 'Local Files',
      durationSec,
      qualityLabel: detectQualityLabel(file.name, file.type),
      addedAt: Date.now(),
    };

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    addedTracks.push(recordToTrack(record));
  }

  return addedTracks;
}

export async function loadSavedLocalTracks(): Promise<Track[]> {
  if (typeof indexedDB === 'undefined') return [];
  try {
    const db = await openDb();
    const records = await new Promise<StoredAudioRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as StoredAudioRecord[]) || []);
      req.onerror = () => reject(req.error);
    });
    records.sort((a, b) => b.addedAt - a.addedAt);
    return records.map(recordToTrack);
  } catch {
    return [];
  }
}

export async function getLocalAudioBlob(
  id: string,
): Promise<{ blob: Blob; fileName: string } | null> {
  if (typeof indexedDB === 'undefined') return null;
  try {
    const db = await openDb();
    const rec = await new Promise<StoredAudioRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve(req.result as StoredAudioRecord | undefined);
      req.onerror = () => reject(req.error);
    });
    if (!rec?.file) return null;
    return { blob: rec.file, fileName: rec.fileName };
  } catch {
    return null;
  }
}

export async function deleteLocalTrack(id: string): Promise<void> {
  const existingUrl = blobUrlCache.get(id);
  if (existingUrl) {
    URL.revokeObjectURL(existingUrl);
    blobUrlCache.delete(id);
  }
  if (typeof indexedDB === 'undefined') return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
