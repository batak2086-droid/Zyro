import { Innertube, Log, Parser } from 'youtubei.js';
import type {
  AlbumDetail,
  AlbumSummary,
  ArtistDetail,
  ArtistSummary,
  HomeShelf,
  PlaylistDetail,
  PlaylistSummary,
  SearchResults,
  Track,
} from '../src/types/music.ts';

// Silence non-fatal InnerTube schema drift logs (e.g. TextBadge / SearchSuggestion nodes)
Log.setLevel(Log.Level.NONE);
Parser.setParserErrorHandler(() => {});

let innertubePromise: Promise<Innertube> | null = null;

async function getInnertube(): Promise<Innertube> {
  if (!innertubePromise) {
    innertubePromise = Innertube.create({
      lang: 'en',
      location: 'US',
      retrieve_player: false,
    }).catch((err) => {
      innertubePromise = null;
      throw err;
    });
  }
  return innertubePromise;
}

function upscaleArtwork(url: string | undefined): string {
  if (!url) return '';
  let clean = url.startsWith('//') ? `https:${url}` : url;
  if (clean.includes('googleusercontent.com') || clean.includes('ggpht.com')) {
    clean = clean.replace(/=w\d+-h\d+[^&]*/i, '=w544-h544-l90-rj');
    clean = clean.replace(/=s\d+[^&]*/i, '=w544-h544-l90-rj');
  }
  return clean;
}

function pickBestThumb(raw: unknown): string {
  if (!raw) return '';
  if (typeof raw === 'string') return upscaleArtwork(raw);
  const obj = raw as Record<string, unknown>;
  const list = Array.isArray(raw)
    ? raw
    : Array.isArray(obj['thumbnails'])
      ? (obj['thumbnails'] as unknown[])
      : Array.isArray(obj['contents'])
        ? (obj['contents'] as unknown[])
        : obj['thumbnail'] && typeof obj['thumbnail'] === 'object'
          ? pickBestThumb(obj['thumbnail'])
          : [];
  if (typeof list === 'string') return list;
  if (!Array.isArray(list) || list.length === 0) return '';
  const sorted = [...list].sort((a, b) => {
    const aw = Number((a as Record<string, unknown>)?.['width'] || 0);
    const bw = Number((b as Record<string, unknown>)?.['width'] || 0);
    return bw - aw;
  });
  const best = sorted[0] as Record<string, unknown> | undefined;
  return upscaleArtwork(typeof best?.['url'] === 'string' ? best['url'] : '');
}

function textOf(val: unknown): string {
  if (!val) return '';
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number') return String(val);
  const obj = val as Record<string, unknown>;
  if (typeof obj['text'] === 'string') return obj['text'].trim();
  if (typeof obj['toString'] === 'function' && obj['toString'] !== Object.prototype.toString) {
    const str = String(obj.toString()).trim();
    if (str && str !== '[object Object]') return str;
  }
  if (Array.isArray(obj['runs'])) {
    return (obj['runs'] as Array<Record<string, unknown>>)
      .map((r) => (typeof r['text'] === 'string' ? r['text'] : ''))
      .join('')
      .trim();
  }
  return '';
}

function parseDurationSeconds(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'number' && Number.isFinite(val)) return Math.max(0, Math.round(val));
  const obj = val as Record<string, unknown>;
  if (typeof obj['seconds'] === 'number') return Math.max(0, Math.round(obj['seconds']));
  const str = typeof val === 'string' ? val : textOf(val);
  if (!str) return 0;
  const parts = str
    .trim()
    .split(':')
    .map((n) => Number(n));
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

function extractArtists(item: Record<string, unknown>): { name: string; id?: string } {
  const artists = item['artists'] as Array<Record<string, unknown>> | undefined;
  if (Array.isArray(artists) && artists.length > 0) {
    const names = artists
      .map((a) => textOf(a['name']) || textOf(a))
      .filter(Boolean);
    const firstId =
      (artists[0]?.['channel_id'] as string | undefined) ||
      (artists[0]?.['id'] as string | undefined) ||
      ((artists[0]?.['endpoint'] as Record<string, unknown> | undefined)?.['payload'] as Record<string, unknown> | undefined)?.['browseId'] as string | undefined;
    if (names.length > 0) {
      return { name: names.join(', '), id: firstId };
    }
  }
  const author = item['author'] as Record<string, unknown> | string | undefined;
  if (author) {
    const name = typeof author === 'string' ? author : textOf(author['name']) || textOf(author);
    const id = typeof author === 'object' ? (author['channel_id'] as string | undefined) || (author['id'] as string | undefined) : undefined;
    if (name) return { name, id };
  }
  const subtitle = textOf(item['subtitle']);
  if (subtitle) {
    const clean = subtitle
      .split('•')
      .map((s) => s.trim())
      .filter(
        (s) =>
          s &&
          !/^(song|video|album|ep|single|playlist|artist|\d{4}|\d+:\d{2}|[\d.,]+[kmb]?\s*(views|plays|songs|tracks|subscribers))/i.test(
            s,
          ),
      );
    if (clean.length > 0) return { name: clean[0] };
  }
  return { name: 'Unknown Artist' };
}

function mapTrackNode(raw: unknown, fallbackAlbum?: { title?: string; id?: string; artwork?: string }): Track | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const videoId =
    (typeof item['id'] === 'string' && item['id'].length === 11 ? item['id'] : undefined) ||
    (typeof item['video_id'] === 'string' ? item['video_id'] : undefined) ||
    (((item['endpoint'] as Record<string, unknown> | undefined)?.['payload'] as Record<string, unknown> | undefined)?.['videoId'] as string | undefined) ||
    (((item['overlay'] as Record<string, unknown> | undefined)?.['content'] as Record<string, unknown> | undefined)?.['endpoint'] as Record<string, unknown> | undefined)?.['videoId'] as string | undefined;

  if (!videoId || videoId.length < 8) return null;

  const title = textOf(item['title']) || textOf(item['name']);
  if (!title) return null;

  const { name: artist, id: artistId } = extractArtists(item);
  const albumObj = item['album'] as Record<string, unknown> | undefined;
  const albumTitle = (albumObj ? textOf(albumObj['name']) || textOf(albumObj) : '') || fallbackAlbum?.title || '';
  const albumId = (albumObj?.['id'] as string | undefined) || fallbackAlbum?.id;
  const durationSec = parseDurationSeconds(item['duration']);
  const artwork =
    pickBestThumb(item['thumbnail']) ||
    pickBestThumb(item['thumbnails']) ||
    fallbackAlbum?.artwork ||
    `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

  const badges = Array.isArray(item['badges']) ? (item['badges'] as Array<Record<string, unknown>>) : [];
  const explicit = badges.some((b) =>
    JSON.stringify(b).toLowerCase().includes('explicit'),
  );

  return {
    id: `ytm:${videoId}`,
    videoId,
    title,
    artist,
    artistId,
    album: albumTitle || undefined,
    albumId,
    durationSec,
    artwork,
    source: 'youtube_music',
    qualityLabel: 'YT Music HQ',
    explicit,
  };
}

function mapAlbumNode(raw: unknown): AlbumSummary | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const browseId =
    (typeof item['id'] === 'string' ? item['id'] : undefined) ||
    (((item['endpoint'] as Record<string, unknown> | undefined)?.['payload'] as Record<string, unknown> | undefined)?.['browseId'] as string | undefined);
  if (!browseId || !browseId.startsWith('MPREb_')) return null;

  const title = textOf(item['title']) || textOf(item['name']);
  if (!title) return null;

  const { name: artist } = extractArtists(item);
  const year = textOf(item['year']) || undefined;
  const subtitle = textOf(item['subtitle']);
  const typeMatch = subtitle.match(/\b(Album|EP|Single)\b/i);
  const artwork = pickBestThumb(item['thumbnail']) || pickBestThumb(item['thumbnails']);

  return {
    id: browseId,
    title,
    artist: artist === 'Unknown Artist' && subtitle ? subtitle : artist,
    year,
    type: typeMatch ? typeMatch[1].toUpperCase() : 'ALBUM',
    artwork,
  };
}

function mapArtistNode(raw: unknown): ArtistSummary | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const browseId =
    (typeof item['id'] === 'string' ? item['id'] : undefined) ||
    (((item['endpoint'] as Record<string, unknown> | undefined)?.['payload'] as Record<string, unknown> | undefined)?.['browseId'] as string | undefined);
  if (!browseId || !browseId.startsWith('UC')) return null;

  const name = textOf(item['name']) || textOf(item['title']);
  if (!name) return null;

  const subscribers = textOf(item['subscribers']) || textOf(item['subtitle']) || undefined;
  const artwork = pickBestThumb(item['thumbnail']) || pickBestThumb(item['thumbnails']);

  return {
    id: browseId,
    name,
    subscribers,
    artwork,
  };
}

function mapPlaylistNode(raw: unknown): PlaylistSummary | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const rawId =
    (typeof item['id'] === 'string' ? item['id'] : undefined) ||
    (((item['endpoint'] as Record<string, unknown> | undefined)?.['payload'] as Record<string, unknown> | undefined)?.['browseId'] as string | undefined);
  if (!rawId) return null;
  const id = rawId.startsWith('VL') ? rawId.slice(2) : rawId;
  if (!id || id.startsWith('MPREb_') || id.startsWith('UC')) return null;

  const title = textOf(item['title']) || textOf(item['name']);
  if (!title) return null;

  const author = textOf(item['author']) || textOf(item['subtitle']) || 'YouTube Music';
  const itemCountStr = textOf(item['item_count']) || '';
  const countMatch = itemCountStr.match(/(\d+)/);
  const artwork = pickBestThumb(item['thumbnail']) || pickBestThumb(item['thumbnails']);

  return {
    id,
    title,
    subtitle: textOf(item['subtitle']) || undefined,
    author,
    trackCount: countMatch ? Number(countMatch[1]) : undefined,
    artwork,
    source: 'youtube_music',
  };
}

function classifyAndMapShelfItem(raw: unknown): HomeShelf['items'][number] | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const itemType = String(item['item_type'] || '').toLowerCase();

  if (itemType === 'song' || itemType === 'video') {
    const track = mapTrackNode(item);
    return track ? { itemType: 'track', track } : null;
  }
  if (itemType === 'album') {
    const album = mapAlbumNode(item);
    return album ? { itemType: 'album', album } : null;
  }
  if (itemType === 'artist') {
    const artist = mapArtistNode(item);
    return artist ? { itemType: 'artist', artist } : null;
  }
  if (itemType === 'playlist') {
    const playlist = mapPlaylistNode(item);
    return playlist ? { itemType: 'playlist', playlist } : null;
  }

  // Fallback inspection by ID shape
  const album = mapAlbumNode(item);
  if (album) return { itemType: 'album', album };
  const track = mapTrackNode(item);
  if (track) return { itemType: 'track', track };
  const artist = mapArtistNode(item);
  if (artist) return { itemType: 'artist', artist };
  const playlist = mapPlaylistNode(item);
  if (playlist) return { itemType: 'playlist', playlist };
  return null;
}

function mapShelves(sections: unknown[]): HomeShelf[] {
  const shelves: HomeShelf[] = [];
  for (let i = 0; i < sections.length; i++) {
    const sec = sections[i] as Record<string, unknown>;
    if (!sec) continue;
    const header = sec['header'] as Record<string, unknown> | undefined;
    const title = textOf(header?.['title']) || textOf(sec['title']);
    if (!title) continue;
    // Skip podcasts/episodes/moods buttons that don't have music items
    if (/podcast|episode|moods\s*&\s*genres/i.test(title)) continue;

    const rawContents = Array.isArray(sec['contents'])
      ? (sec['contents'] as unknown[])
      : Array.isArray(sec['items'])
        ? (sec['items'] as unknown[])
        : [];

    const mappedItems: HomeShelf['items'] = [];
    for (const entry of rawContents) {
      const mapped = classifyAndMapShelfItem(entry);
      if (mapped) mappedItems.push(mapped);
    }

    if (mappedItems.length === 0) continue;

    const types = new Set(mappedItems.map((m) => m.itemType));
    const kind: HomeShelf['kind'] =
      types.size === 1
        ? mappedItems[0].itemType === 'track'
          ? 'tracks'
          : mappedItems[0].itemType === 'album'
            ? 'albums'
            : mappedItems[0].itemType === 'playlist'
              ? 'playlists'
              : 'artists'
        : 'mixed';

    shelves.push({
      id: `shelf-${i}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      title,
      strapline: textOf(header?.['strapline']) || undefined,
      kind,
      items: mappedItems.slice(0, 16),
    });
  }
  return shelves;
}

export async function searchYouTubeMusic(
  query: string,
  filter: 'all' | 'songs' | 'albums' | 'artists' | 'playlists' = 'all',
): Promise<SearchResults> {
  const yt = await getInnertube();
  const songs: Track[] = [];
  const albums: AlbumSummary[] = [];
  const artists: ArtistSummary[] = [];
  const playlists: PlaylistSummary[] = [];
  const seenSongIds = new Set<string>();
  const seenAlbumIds = new Set<string>();
  const seenArtistIds = new Set<string>();
  const seenPlaylistIds = new Set<string>();

  const collectFromResults = (res: unknown) => {
    const obj = res as Record<string, unknown>;
    const contents = Array.isArray(obj['contents']) ? (obj['contents'] as unknown[]) : [];
    for (const shelf of contents) {
      const s = shelf as Record<string, unknown>;
      const shelfTitle = textOf(s['title']).toLowerCase();
      const items = Array.isArray(s['contents'])
        ? (s['contents'] as unknown[])
        : Array.isArray(s['items'])
          ? (s['items'] as unknown[])
          : [s];

      for (const item of items) {
        if (!item || typeof item !== 'object') continue;
        const rec = item as Record<string, unknown>;
        const itemType = String(rec['item_type'] || '').toLowerCase();

        if (itemType === 'song' || itemType === 'video' || shelfTitle.includes('song') || shelfTitle.includes('top result')) {
          const t = mapTrackNode(rec);
          if (t && !seenSongIds.has(t.id)) {
            seenSongIds.add(t.id);
            songs.push(t);
            continue;
          }
        }
        if (itemType === 'album' || shelfTitle.includes('album')) {
          const a = mapAlbumNode(rec);
          if (a && !seenAlbumIds.has(a.id)) {
            seenAlbumIds.add(a.id);
            albums.push(a);
            continue;
          }
        }
        if (itemType === 'artist' || shelfTitle.includes('artist')) {
          const ar = mapArtistNode(rec);
          if (ar && !seenArtistIds.has(ar.id)) {
            seenArtistIds.add(ar.id);
            artists.push(ar);
            continue;
          }
        }
        if (itemType === 'playlist' || shelfTitle.includes('playlist')) {
          const p = mapPlaylistNode(rec);
          if (p && !seenPlaylistIds.has(p.id)) {
            seenPlaylistIds.add(p.id);
            playlists.push(p);
            continue;
          }
        }

        // General fallback classification
        const mapped = classifyAndMapShelfItem(rec);
        if (!mapped) continue;
        if (mapped.track && !seenSongIds.has(mapped.track.id)) {
          seenSongIds.add(mapped.track.id);
          songs.push(mapped.track);
        } else if (mapped.album && !seenAlbumIds.has(mapped.album.id)) {
          seenAlbumIds.add(mapped.album.id);
          albums.push(mapped.album);
        } else if (mapped.artist && !seenArtistIds.has(mapped.artist.id)) {
          seenArtistIds.add(mapped.artist.id);
          artists.push(mapped.artist);
        } else if (mapped.playlist && !seenPlaylistIds.has(mapped.playlist.id)) {
          seenPlaylistIds.add(mapped.playlist.id);
          playlists.push(mapped.playlist);
        }
      }
    }
  };

  if (filter === 'all') {
    const [allRes, songRes] = await Promise.allSettled([
      yt.music.search(query),
      yt.music.search(query, { type: 'song' }),
    ]);
    if (songRes.status === 'fulfilled') collectFromResults(songRes.value);
    if (allRes.status === 'fulfilled') collectFromResults(allRes.value);
  } else {
    const ytType =
      filter === 'songs'
        ? 'song'
        : filter === 'albums'
          ? 'album'
          : filter === 'artists'
            ? 'artist'
            : 'playlist';
    const res = await yt.music.search(query, { type: ytType });
    collectFromResults(res);
  }

  return {
    query,
    songs: songs.slice(0, 25),
    albums: albums.slice(0, 16),
    artists: artists.slice(0, 16),
    playlists: playlists.slice(0, 16),
  };
}

export async function getSearchSuggestions(query: string): Promise<string[]> {
  if (!query.trim()) return [];
  const yt = await getInnertube();
  try {
    const response = await yt.actions.execute('/music/get_search_suggestions', {
      input: query,
      client: 'YTMUSIC',
    });
    const rawContents = (response?.data as Record<string, unknown> | undefined)?.['contents'];
    const results: string[] = [];
    if (Array.isArray(rawContents)) {
      for (const sec of rawContents) {
        const renderer = (sec as Record<string, unknown>)?.['searchSuggestionsSectionRenderer'] as
          | Record<string, unknown>
          | undefined;
        const items = renderer?.['contents'];
        if (!Array.isArray(items)) continue;
        for (const item of items) {
          const rec = item as Record<string, unknown>;
          const suggestionRenderer =
            (rec['searchSuggestionRenderer'] as Record<string, unknown> | undefined) ||
            (rec['historySuggestionRenderer'] as Record<string, unknown> | undefined);
          const text = textOf(suggestionRenderer?.['suggestion']);
          if (text && !results.includes(text)) {
            results.push(text);
          }
        }
      }
    }
    return results.slice(0, 8);
  } catch {
    return [];
  }
}

export async function getHomeFeed(): Promise<HomeShelf[]> {
  const yt = await getInnertube();
  const [homeRes, exploreRes] = await Promise.allSettled([
    yt.music.getHomeFeed(),
    yt.music.getExplore(),
  ]);

  const sections: unknown[] = [];
  if (homeRes.status === 'fulfilled') {
    const raw = (homeRes.value as unknown as Record<string, unknown>)['sections'];
    if (Array.isArray(raw)) sections.push(...raw);
  }
  if (exploreRes.status === 'fulfilled') {
    const raw = (exploreRes.value as unknown as Record<string, unknown>)['sections'];
    if (Array.isArray(raw)) sections.push(...raw);
  }

  const all = mapShelves(sections);
  const seenTitles = new Set<string>();
  return all.filter((s) => {
    const key = s.title.toLowerCase();
    if (seenTitles.has(key)) return false;
    seenTitles.add(key);
    return true;
  });
}

export async function getExploreFeed(): Promise<HomeShelf[]> {
  const yt = await getInnertube();
  const explore = await yt.music.getExplore();
  const sections = Array.isArray((explore as unknown as Record<string, unknown>)['sections'])
    ? ((explore as unknown as Record<string, unknown>)['sections'] as unknown[])
    : [];
  return mapShelves(sections);
}

export async function getAlbumDetail(browseId: string): Promise<AlbumDetail> {
  const yt = await getInnertube();
  const album = (await yt.music.getAlbum(browseId)) as unknown as Record<string, unknown>;
  const header = (album['header'] || {}) as Record<string, unknown>;

  const title = textOf(header['title']) || 'Album';
  const artwork = pickBestThumb(header['thumbnail']) || pickBestThumb(header['thumbnails']);
  const extracted = extractArtists(header);
  let artist = extracted.name;
  let artistId = extracted.id;

  const strapline = textOf(header['strapline_text_one']);
  if (artist === 'Unknown Artist' && strapline) {
    artist = strapline;
  }

  const subtitle = textOf(header['subtitle']);
  const secondSubtitle = textOf(header['second_subtitle']);
  const yearMatch = subtitle.match(/\b(19|20)\d{2}\b/);
  const typeMatch = subtitle.match(/\b(Album|EP|Single)\b/i);

  const rawContents = Array.isArray(album['contents']) ? (album['contents'] as unknown[]) : [];
  const tracks: Track[] = [];
  for (const item of rawContents) {
    const mapped = mapTrackNode(item, { title, id: browseId, artwork });
    if (mapped) {
      if (artist === 'Unknown Artist' && mapped.artist !== 'Unknown Artist') {
        artist = mapped.artist;
        artistId = artistId || mapped.artistId;
      }
      if (mapped.artist === 'Unknown Artist' && artist !== 'Unknown Artist') {
        mapped.artist = artist;
      }
      tracks.push(mapped);
    }
  }

  return {
    id: browseId,
    title,
    artist,
    artistId,
    year: yearMatch?.[0],
    type: typeMatch ? typeMatch[1] : 'Album',
    durationLabel: secondSubtitle || undefined,
    description: textOf(header['description']) || undefined,
    artwork,
    tracks,
  };
}

export async function getPlaylistDetail(playlistId: string): Promise<PlaylistDetail> {
  const yt = await getInnertube();
  const cleanId = playlistId.startsWith('VL') ? playlistId.slice(2) : playlistId;
  const pl = (await yt.music.getPlaylist(cleanId)) as unknown as Record<string, unknown>;
  const header = (pl['header'] || {}) as Record<string, unknown>;

  const title = textOf(header['title']) || 'Playlist';
  const artwork = pickBestThumb(header['thumbnail']) || pickBestThumb(header['thumbnails']);
  const author = textOf(header['author']) || textOf(header['subtitle']) || 'YouTube Music';
  const secondSubtitle = textOf(header['second_subtitle']);
  const rawContents = Array.isArray(pl['contents'])
    ? (pl['contents'] as unknown[])
    : Array.isArray(pl['items'])
      ? (pl['items'] as unknown[])
      : [];

  const tracks: Track[] = [];
  for (const item of rawContents) {
    const mapped = mapTrackNode(item);
    if (mapped) tracks.push(mapped);
  }

  const artworks = tracks
    .map((t) => t.artwork)
    .filter(Boolean)
    .filter((v, idx, arr) => arr.indexOf(v) === idx)
    .slice(0, 4);

  return {
    id: cleanId,
    title,
    author,
    description: textOf(header['description']) || undefined,
    durationLabel: secondSubtitle || undefined,
    artwork: artwork || artworks[0] || '',
    artworks,
    tracks,
    source: 'youtube_music',
  };
}

export async function getArtistDetail(browseId: string): Promise<ArtistDetail> {
  const yt = await getInnertube();
  const artist = (await yt.music.getArtist(browseId)) as unknown as Record<string, unknown>;
  const header = (artist['header'] || {}) as Record<string, unknown>;

  const name = textOf(header['title']) || 'Artist';
  const artwork = pickBestThumb(header['thumbnail']) || pickBestThumb(header['thumbnails']);
  const description = textOf(header['description']) || undefined;
  const subBtn = header['subscription_button'] as Record<string, unknown> | undefined;
  const subscribers = textOf(subBtn?.['subscribe_accessibility_label']) || textOf(header['subscribers']) || undefined;

  const topSongs: Track[] = [];
  const albums: AlbumSummary[] = [];
  const singles: AlbumSummary[] = [];

  const sections = Array.isArray(artist['sections']) ? (artist['sections'] as unknown[]) : [];
  for (const sec of sections) {
    const s = sec as Record<string, unknown>;
    const secTitle = (textOf((s['header'] as Record<string, unknown> | undefined)?.['title']) || textOf(s['title'])).toLowerCase();
    const items = Array.isArray(s['contents']) ? (s['contents'] as unknown[]) : [];

    for (const item of items) {
      if (secTitle.includes('song')) {
        const t = mapTrackNode(item);
        if (t) topSongs.push(t);
      } else if (secTitle.includes('single')) {
        const al = mapAlbumNode(item);
        if (al) singles.push(al);
      } else if (secTitle.includes('album')) {
        const al = mapAlbumNode(item);
        if (al) albums.push(al);
      }
    }
  }

  return {
    id: browseId,
    name,
    subscribers,
    description,
    artwork,
    topSongs: topSongs.slice(0, 15),
    albums: albums.slice(0, 12),
    singles: singles.slice(0, 12),
  };
}

export async function getUpNextTracks(videoId: string): Promise<Track[]> {
  const yt = await getInnertube();
  try {
    const upNext = (await yt.music.getUpNext(videoId, true)) as unknown as Record<string, unknown>;
    const rawContents = Array.isArray(upNext['contents']) ? (upNext['contents'] as unknown[]) : [];
    const tracks: Track[] = [];
    const seen = new Set<string>([`ytm:${videoId}`]);
    for (const item of rawContents) {
      const mapped = mapTrackNode(item);
      if (mapped && !seen.has(mapped.id)) {
        seen.add(mapped.id);
        tracks.push(mapped);
      }
    }
    return tracks.slice(0, 20);
  } catch {
    return [];
  }
}

export async function matchTrackOnYouTubeMusic(
  title: string,
  artist: string,
): Promise<Track | null> {
  const query = `${title} ${artist}`.trim();
  if (!query) return null;
  const results = await searchYouTubeMusic(query, 'songs');
  return results.songs[0] ?? null;
}
