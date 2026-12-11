import type { RadioStation } from '../src/types/music.ts';

const RADIO_MIRRORS = [
  'https://de1.api.radio-browser.info',
  'https://de2.api.radio-browser.info',
  'https://nl1.api.radio-browser.info',
  'https://at1.api.radio-browser.info',
];

interface RawRadioStation {
  stationuuid?: string;
  name?: string;
  url_resolved?: string;
  url?: string;
  favicon?: string;
  country?: string;
  tags?: string;
  codec?: string;
  bitrate?: number;
  votes?: number;
  homepage?: string;
  lastcheckok?: number;
}

const CACHE_TTL_MS = 10 * 60 * 1000;
const cache = new Map<string, { data: RadioStation[]; expiresAt: number }>();

function mapStations(rawList: RawRadioStation[]): RadioStation[] {
  const seen = new Set<string>();
  const stations: RadioStation[] = [];
  for (const s of rawList) {
    const streamUrl = (s.url_resolved || s.url || '').trim();
    if (!streamUrl.startsWith('https://')) continue;
    const codec = (s.codec || '').toUpperCase();
    // Filter for browser-playable audio codecs (MP3, AAC, OGG, OPUS, FLAC)
    if (codec && !/(MP3|AAC|OGG|OPUS|FLAC)/i.test(codec)) continue;
    if (s.lastcheckok === 0) continue;
    const name = (s.name || '').trim();
    if (!name || seen.has(streamUrl)) continue;
    seen.add(streamUrl);

    const favicon = (s.favicon || '').trim();
    const artwork = favicon.startsWith('https://') ? favicon : '';
    const tags = (s.tags || '')
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 4);

    stations.push({
      id: `radio:${s.stationuuid || Buffer.from(streamUrl).toString('base64url').slice(0, 16)}`,
      name,
      streamUrl,
      artwork,
      country: (s.country || 'International').trim(),
      tags,
      codec: codec || 'MP3',
      bitrate: Number(s.bitrate) || 128,
      votes: Number(s.votes) || 0,
      homepage: s.homepage || undefined,
    });
  }
  return stations;
}

async function fetchFromMirrors(pathAndQuery: string): Promise<RadioStation[]> {
  const cached = cache.get(pathAndQuery);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  for (const base of RADIO_MIRRORS) {
    try {
      const resp = await fetch(`${base}${pathAndQuery}`, {
        headers: {
          'User-Agent': 'ZYRO-Music-App/1.0',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(5000),
      });
      if (!resp.ok) continue;
      const json = (await resp.json()) as RawRadioStation[];
      if (!Array.isArray(json)) continue;
      const mapped = mapStations(json);
      cache.set(pathAndQuery, { data: mapped, expiresAt: Date.now() + CACHE_TTL_MS });
      return mapped;
    } catch {
      // Try next mirror
    }
  }
  return [];
}

export async function getTopRadioStations(limit = 24): Promise<RadioStation[]> {
  const safeLimit = Math.min(48, Math.max(6, limit));
  return fetchFromMirrors(
    `/json/stations/search?limit=${safeLimit * 2}&order=votes&reverse=true&hidebroken=true&is_https=true`,
  ).then((list) => list.slice(0, safeLimit));
}

export async function getRadioByGenre(genre: string, limit = 20): Promise<RadioStation[]> {
  const safeGenre = genre.trim().toLowerCase().slice(0, 40);
  if (!safeGenre || safeGenre === 'all' || safeGenre === 'top') {
    return getTopRadioStations(limit);
  }
  const safeLimit = Math.min(40, Math.max(6, limit));
  const qs = new URLSearchParams({
    tag: safeGenre,
    limit: String(safeLimit * 2),
    order: 'votes',
    reverse: 'true',
    hidebroken: 'true',
    is_https: 'true',
  });
  return fetchFromMirrors(`/json/stations/search?${qs.toString()}`).then((list) =>
    list.slice(0, safeLimit),
  );
}

export async function searchRadioStations(query: string, limit = 20): Promise<RadioStation[]> {
  const clean = query.trim().slice(0, 80);
  if (!clean) return getTopRadioStations(limit);
  const qs = new URLSearchParams({
    name: clean,
    limit: String(limit * 2),
    order: 'votes',
    reverse: 'true',
    hidebroken: 'true',
    is_https: 'true',
  });
  return fetchFromMirrors(`/json/stations/search?${qs.toString()}`).then((list) =>
    list.slice(0, limit),
  );
}
