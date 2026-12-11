import type {
  AlbumDetail,
  ArtistDetail,
  HomeShelf,
  LyricsPayload,
  PlaylistDetail,
  RadioStation,
  SearchResults,
  SpotifyPlaylistItem,
  SpotifyProfile,
  Track,
} from '../types/music';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export function resolveApiUrl(path: string): string {
  if (!path) return path;
  if (/^https?:\/\//i.test(path) || path.startsWith('blob:')) return path;
  return `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const resp = await fetch(resolveApiUrl(url), {
    credentials: API_BASE ? 'omit' : 'include',
    ...init,
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(
      typeof data?.error === 'string' ? data.error : `Request failed (${resp.status})`,
    );
  }
  return data as T;
}

export const zyroApi = {
  getHomeFeed: () => fetchJson<{ shelves: HomeShelf[] }>('/api/music/home'),

  getExploreFeed: () => fetchJson<{ shelves: HomeShelf[] }>('/api/music/explore'),

  searchMusic: (query: string, filter: 'all' | 'songs' | 'albums' | 'artists' | 'playlists' = 'all') =>
    fetchJson<SearchResults>(
      `/api/music/search?q=${encodeURIComponent(query)}&filter=${encodeURIComponent(filter)}`,
    ),

  getSuggestions: (query: string) =>
    fetchJson<{ suggestions: string[] }>(
      `/api/music/suggestions?q=${encodeURIComponent(query)}`,
    ),

  getAlbum: (id: string) =>
    fetchJson<AlbumDetail>(`/api/music/album/${encodeURIComponent(id)}`),

  getPlaylist: (id: string) =>
    fetchJson<PlaylistDetail>(`/api/music/playlist/${encodeURIComponent(id)}`),

  getArtist: (id: string) =>
    fetchJson<ArtistDetail>(`/api/music/artist/${encodeURIComponent(id)}`),

  getUpNext: (videoId: string) =>
    fetchJson<{ tracks: Track[] }>(`/api/music/upnext/${encodeURIComponent(videoId)}`),

  getLyrics: (track: Track) => {
    const qs = new URLSearchParams({
      title: track.title,
      artist: track.artist,
    });
    if (track.album) qs.set('album', track.album);
    if (track.durationSec > 0) qs.set('duration', String(Math.round(track.durationSec)));
    return fetchJson<LyricsPayload>(`/api/lyrics?${qs.toString()}`);
  },

  getRadioStations: (params?: { genre?: string; q?: string }) => {
    const qs = new URLSearchParams();
    if (params?.genre) qs.set('genre', params.genre);
    if (params?.q) qs.set('q', params.q);
    return fetchJson<{ stations: RadioStation[] }>(`/api/radio/stations?${qs.toString()}`);
  },

  getFreeMusicTrending: (genre?: string) => {
    const qs = new URLSearchParams();
    if (genre && genre !== 'All') qs.set('genre', genre);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return fetchJson<{ tracks: Track[] }>(`/api/free-music/trending${suffix}`);
  },

  searchFreeMusic: (q: string) =>
    fetchJson<{ tracks: Track[] }>(`/api/free-music/search?q=${encodeURIComponent(q)}`),

  getSpotifyStatus: () =>
    fetchJson<{
      connected: boolean;
      configured: boolean;
      redirectUri: string;
      profile?: SpotifyProfile;
    }>('/api/auth/status'),

  getSpotifyAuthUrl: () => fetchJson<{ url: string }>('/api/auth/url'),

  logoutSpotify: () =>
    fetchJson<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  getSpotifyPlaylists: () =>
    fetchJson<{ playlists: SpotifyPlaylistItem[] }>('/api/spotify/playlists'),

  importSpotifyPlaylist: (playlistId: string, playlistName: string) =>
    fetchJson<{
      playlistName: string;
      totalFound: number;
      matchedCount: number;
      unmatchedCount: number;
      tracks: Track[];
    }>('/api/spotify/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playlistId, playlistName }),
    }),

  getPartyServerTime: () => fetchJson<{ serverMs: number }>('/api/party/time'),
};
