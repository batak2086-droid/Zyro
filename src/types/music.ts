export type TrackSource = 'youtube_music' | 'open_audio' | 'local' | 'radio';

export interface Track {
  id: string;
  videoId?: string;
  audiusTrackId?: string;
  title: string;
  artist: string;
  artistId?: string;
  album?: string;
  albumId?: string;
  genre?: string;
  durationSec: number;
  artwork: string;
  source: TrackSource;
  qualityLabel: string;
  streamUrl?: string;
  explicit?: boolean;
  isrc?: string;
  localFileName?: string;
  radioCountry?: string;
  radioTags?: string[];
  radioBitrate?: number;
}

export interface AlbumSummary {
  id: string;
  title: string;
  artist: string;
  year?: string;
  type?: string;
  artwork: string;
  trackCount?: number;
}

export interface ArtistSummary {
  id: string;
  name: string;
  subscribers?: string;
  artwork: string;
}

export interface PlaylistSummary {
  id: string;
  title: string;
  subtitle?: string;
  author?: string;
  trackCount?: number;
  artwork: string;
  source: 'youtube_music' | 'spotify' | 'user';
}

export interface HomeShelf {
  id: string;
  title: string;
  strapline?: string;
  kind: 'tracks' | 'albums' | 'playlists' | 'artists' | 'mixed';
  items: Array<{
    itemType: 'track' | 'album' | 'playlist' | 'artist';
    track?: Track;
    album?: AlbumSummary;
    playlist?: PlaylistSummary;
    artist?: ArtistSummary;
  }>;
}

export interface SearchResults {
  query: string;
  songs: Track[];
  albums: AlbumSummary[];
  artists: ArtistSummary[];
  playlists: PlaylistSummary[];
}

export interface AlbumDetail {
  id: string;
  title: string;
  artist: string;
  artistId?: string;
  year?: string;
  type: string;
  durationLabel?: string;
  description?: string;
  artwork: string;
  tracks: Track[];
}

export interface PlaylistDetail {
  id: string;
  title: string;
  author: string;
  description?: string;
  durationLabel?: string;
  artwork: string;
  artworks?: string[];
  tracks: Track[];
  source: 'youtube_music' | 'spotify' | 'user';
}

export interface ArtistDetail {
  id: string;
  name: string;
  subscribers?: string;
  description?: string;
  artwork: string;
  topSongs: Track[];
  albums: AlbumSummary[];
  singles: AlbumSummary[];
}

export interface LyricLine {
  timeMs: number;
  text: string;
}

export interface LyricsPayload {
  source: 'lrclib' | 'user' | 'none';
  synced: boolean;
  lines: LyricLine[];
  plainText: string;
  trackName?: string;
  artistName?: string;
  instrumental?: boolean;
}

export interface RadioStation {
  id: string;
  name: string;
  streamUrl: string;
  artwork: string;
  country: string;
  tags: string[];
  codec: string;
  bitrate: number;
  votes: number;
  homepage?: string;
}

export interface UserPlaylist {
  id: string;
  name: string;
  description: string;
  createdAt: number;
  updatedAt: number;
  tracks: Track[];
  source?: 'user' | 'spotify';
  artwork?: string;
}

export interface PartyMember {
  id: string;
  name: string;
  isHost: boolean;
  joinedAt: number;
}

export interface PartyPlaybackState {
  track: Track | null;
  positionMs: number;
  anchorMs: number;
  isPlaying: boolean;
  updatedBy: string;
}

export interface PartyRoomState {
  code: string;
  hostId: string;
  maxCapacity: number;
  hostOnlyControl: boolean;
  members: PartyMember[];
  playback: PartyPlaybackState;
  createdAt: number;
}

export interface SpotifyProfile {
  id: string;
  displayName: string;
  image?: string;
  product?: string;
}

export interface SpotifyPlaylistItem {
  id: string;
  name: string;
  description: string;
  owner: string;
  trackCount: number;
  artwork: string;
  isLikedSongs?: boolean;
}
