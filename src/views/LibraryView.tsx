import {
  ArrowUpDown,
  Disc3,
  Download,
  FolderOpen,
  HardDriveDownload,
  Heart,
  MessageSquareQuote,
  MoreVertical,
  Play,
  Plus,
  Search,
  Trash2,
  Upload,
  WifiOff,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArtworkImage } from '../components/ArtworkImage';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { useZyro } from '../context/ZyroContext';
import { formatTime } from '../lib/format';
import { formatBytes } from '../lib/offlineStore';
import type { Track } from '../types/music';

type LibrarySection =
  | 'playlists'
  | 'downloads'
  | 'songs'
  | 'liked'
  | 'albums'
  | 'artists'
  | 'recent'
  | 'local';
type SortKey = 'recent' | 'title' | 'artist' | 'duration';

export function LibraryView() {
  const {
    currentTrack,
    isPlaying,
    playTrack,
    playQueue,
    setMenuTrack,
    setDownloadSheetTrack,
    setPlayerOpen,
    setLyricsOpen,
    isOnline,
    offlineDownloads,
    offlinePlayableTracks,
    importAndSaveOfflineFiles,
    playAllOffline,
    removeDownload,
    requestedLibrarySection,
    clearRequestedLibrarySection,
    likedSongs,
    recentlyPlayed,
    recentAlbums,
    playlists,
    createPlaylist,
    deletePlaylist,
    localTracks,
    importLocalFiles,
    removeLocalTrack,
    navigate,
  } = useZyro();

  const [section, setSection] = useState<LibrarySection>('playlists');
  const [sortBy, setSortBy] = useState<SortKey>('recent');
  const [filterText, setFilterText] = useState('');
  const [creatingPlaylist, setCreatingPlaylist] = useState(false);
  const [plName, setPlName] = useState('');
  const [plDesc, setPlDesc] = useState('');
  const [importingLocal, setImportingLocal] = useState(false);
  const [importingOffline, setImportingOffline] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const offlineFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (requestedLibrarySection === 'downloads') {
      setSection('downloads');
      clearRequestedLibrarySection();
    }
  }, [requestedLibrarySection, clearRequestedLibrarySection]);

  const allLibrarySongs = useMemo(() => {
    const map = new Map<string, Track>();
    for (const t of likedSongs) map.set(t.id, t);
    for (const t of localTracks) map.set(t.id, t);
    for (const pl of playlists) {
      for (const t of pl.tracks) map.set(t.id, t);
    }
    for (const t of recentlyPlayed) map.set(t.id, t);
    return Array.from(map.values());
  }, [likedSongs, localTracks, playlists, recentlyPlayed]);

  const uniqueArtists = useMemo(() => {
    const map = new Map<string, { name: string; id?: string; artwork: string; count: number }>();
    for (const t of allLibrarySongs) {
      const primary = t.artist.split(',')[0].trim();
      if (!primary) continue;
      const existing = map.get(primary.toLowerCase());
      if (existing) {
        existing.count += 1;
        if (!existing.artwork && t.artwork) existing.artwork = t.artwork;
      } else {
        map.set(primary.toLowerCase(), {
          name: primary,
          id: t.artistId,
          artwork: t.artwork,
          count: 1,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [allLibrarySongs]);

  const sortAndFilterTracks = (list: Track[]) => {
    const q = filterText.trim().toLowerCase();
    const filtered = q
      ? list.filter(
          (t) =>
            t.title.toLowerCase().includes(q) ||
            t.artist.toLowerCase().includes(q) ||
            (t.album || '').toLowerCase().includes(q),
        )
      : list;
    const copy = [...filtered];
    if (sortBy === 'title') copy.sort((a, b) => a.title.localeCompare(b.title));
    else if (sortBy === 'artist') copy.sort((a, b) => a.artist.localeCompare(b.artist));
    else if (sortBy === 'duration') copy.sort((a, b) => b.durationSec - a.durationSec);
    return copy;
  };

  const handleFileChange = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setImportingLocal(true);
    try {
      await importLocalFiles(files);
      setSection('local');
    } finally {
      setImportingLocal(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleOfflineFileChange = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setImportingOffline(true);
    try {
      await importAndSaveOfflineFiles(files);
      setSection('downloads');
    } finally {
      setImportingOffline(false);
      if (offlineFileInputRef.current) offlineFileInputRef.current.value = '';
    }
  };

  const totalOfflineBytes = useMemo(
    () => offlineDownloads.reduce((sum, e) => sum + e.sizeBytes, 0),
    [offlineDownloads],
  );

  const playableDownloadCount = useMemo(
    () => offlineDownloads.filter((d) => d.hasOfflineAudio).length,
    [offlineDownloads],
  );

  const filteredDownloads = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    const list = q
      ? offlineDownloads.filter(
          (e) =>
            e.track.title.toLowerCase().includes(q) ||
            e.track.artist.toLowerCase().includes(q) ||
            (e.track.album || '').toLowerCase().includes(q),
        )
      : offlineDownloads;
    const copy = [...list];
    if (sortBy === 'title') copy.sort((a, b) => a.track.title.localeCompare(b.track.title));
    else if (sortBy === 'artist') copy.sort((a, b) => a.track.artist.localeCompare(b.track.artist));
    else if (sortBy === 'duration') copy.sort((a, b) => b.track.durationSec - a.track.durationSec);
    else copy.sort((a, b) => b.downloadedAt - a.downloadedAt);
    return copy;
  }, [offlineDownloads, filterText, sortBy]);

  const tabs: Array<{ id: LibrarySection; label: string }> = [
    { id: 'playlists', label: 'Playlists' },
    { id: 'downloads', label: `Downloads (${offlineDownloads.length})` },
    { id: 'liked', label: 'Liked' },
    { id: 'songs', label: 'Songs' },
    { id: 'albums', label: 'Albums' },
    { id: 'artists', label: 'Artists' },
    { id: 'recent', label: 'Recent' },
    { id: 'local', label: 'Local' },
  ];

  const renderTrackList = (tracks: Track[], contextLabel: string, allowLocalDelete = false) => {
    const sorted = sortAndFilterTracks(tracks);
    if (sorted.length === 0) {
      return (
        <div className="rounded-3xl zyro-card p-8 text-center space-y-3">
          <p className="text-sm font-medium text-zinc-200">No tracks here yet</p>
          <p className="text-xs text-zinc-500">
            {section === 'local'
              ? 'Import MP3, WAV, FLAC, OGG, or M4A audio files directly from your device.'
              : 'Search for tracks or import playlists from Spotify to build your library.'}
          </p>
          {section === 'local' && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-black text-xs font-semibold hover:bg-zinc-200 transition-colors"
            >
              <Upload className="w-4 h-4" />
              Import Audio Files
            </button>
          )}
        </div>
      );
    }

    return (
      <div className="space-y-1">
        {sorted.map((track, idx) => {
          const active = currentTrack?.id === track.id;
          return (
            <div
              key={`${track.id}-${idx}`}
              className={`flex items-center gap-3 p-2 rounded-2xl transition-colors ${
                active ? 'bg-white/[0.08]' : 'hover:bg-white/[0.05]'
              }`}
            >
              <button
                type="button"
                onClick={() => playQueue(sorted, idx, contextLabel)}
                className="flex items-center gap-3 min-w-0 flex-1 text-left"
              >
                <ArtworkImage
                  src={track.artwork}
                  alt={track.title}
                  isPlaying={active && isPlaying}
                  className="w-12 h-12 rounded-xl"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-white truncate">{track.title}</p>
                  <p className="text-xs text-zinc-400 truncate mt-0.5">
                    {track.artist} · {track.qualityLabel}
                  </p>
                </div>
                {track.durationSec > 0 && (
                  <span className="text-xs font-mono tabular-nums text-zinc-500 shrink-0 pr-1">
                    {formatTime(track.durationSec)}
                  </span>
                )}
              </button>

              {allowLocalDelete ? (
                <button
                  type="button"
                  onClick={() => removeLocalTrack(track.id)}
                  aria-label="Delete local track"
                  className="w-10 h-10 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-400 hover:text-white"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setMenuTrack(track)}
                  aria-label="Track options"
                  className="w-10 h-10 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-400 hover:text-white"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-6 pb-6">
      {/* Hidden Multi-Format Local Audio Importer */}
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.flac,.ogg,.m4a,.aac,.opus"
        multiple
        onChange={(e) => handleFileChange(e.target.files)}
        className="hidden"
      />
      <input
        ref={offlineFileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.flac,.ogg,.m4a,.aac,.opus"
        multiple
        onChange={(e) => handleOfflineFileChange(e.target.files)}
        className="hidden"
      />

      {/* Header & Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Library</h1>
          <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
            {playlists.length} playlists · {offlineDownloads.length} downloads · {likedSongs.length}{' '}
            liked · {localTracks.length} local
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={importingLocal}
            className="h-10 px-3.5 rounded-full zyro-glass hover:bg-white/10 text-xs font-medium text-white inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{importingLocal ? 'Importing...' : 'Local Audio'}</span>
          </button>
          <button
            type="button"
            onClick={() => setCreatingPlaylist(true)}
            className="h-10 px-4 rounded-full bg-white text-black hover:bg-zinc-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Playlist</span>
          </button>
        </div>
      </div>

      {/* Offline Mode Notice */}
      {!isOnline && (
        <div className="rounded-2xl bg-zinc-900/95 border border-white/15 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <WifiOff className="w-4 h-4 text-white shrink-0" />
            <p className="text-xs text-zinc-200">
              You are offline. Downloaded songs and saved lyrics remain available here.
            </p>
          </div>
          {section !== 'downloads' && (
            <button
              type="button"
              onClick={() => setSection('downloads')}
              className="px-3 py-1.5 rounded-full bg-white text-black text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Open Downloads
            </button>
          )}
        </div>
      )}

      {/* Spotify Official Integration Banner */}
      <div className="rounded-3xl zyro-card p-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-zinc-900 border border-white/10 flex items-center justify-center shrink-0">
            <Disc3 className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white">Import Spotify Playlists &amp; Liked Songs</p>
            <p className="text-xs text-zinc-400 truncate mt-0.5">
              Connect via official Spotify OAuth and match tracks for playback in ZYRO.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate({ kind: 'spotify' })}
          className="px-4 py-2 rounded-full bg-white/10 hover:bg-white hover:text-black text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors"
        >
          Connect
        </button>
      </div>

      {/* Section Filter Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {tabs.map((t) => {
          const active = section === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSection(t.id)}
              className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-white text-black'
                  : 'bg-zinc-900 text-zinc-400 hover:text-white border border-white/[0.06]'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Filter & Sort Controls */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter your library..."
            className="w-full h-10 bg-zinc-900/90 border border-white/[0.08] rounded-xl pl-10 pr-3 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/25"
          />
        </div>
        <div className="relative">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            aria-label="Sort library"
            className="h-10 appearance-none bg-zinc-900/90 border border-white/[0.08] rounded-xl pl-3 pr-8 text-xs font-medium text-zinc-200 focus:outline-none focus:border-white/25"
          >
            <option value="recent">Recent</option>
            <option value="title">Title A–Z</option>
            <option value="artist">Artist A–Z</option>
            <option value="duration">Duration</option>
          </select>
          <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>

      {/* Section Content */}
      {section === 'playlists' && (
        <div className="space-y-2.5">
          {/* Built-in Liked Songs, Offline Downloads & Local Music quick cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => setSection('liked')}
              className="flex items-center gap-3.5 p-3 rounded-2xl zyro-card hover:bg-zinc-900 text-left transition-colors"
            >
              <div className="w-13 h-13 rounded-xl bg-white text-black flex items-center justify-center shrink-0">
                <Heart className="w-6 h-6 fill-black" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-white">Liked Songs</p>
                <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
                  {likedSongs.length} saved {likedSongs.length === 1 ? 'track' : 'tracks'}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSection('downloads')}
              className="flex items-center gap-3.5 p-3 rounded-2xl zyro-card hover:bg-zinc-900 text-left transition-colors"
            >
              <div className="w-13 h-13 rounded-xl bg-zinc-800 border border-white/10 text-white flex items-center justify-center shrink-0">
                <Download className="w-6 h-6" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-white">Downloads</p>
                <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
                  {offlineDownloads.length} offline · Audio &amp; Lyrics
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSection('local')}
              className="flex items-center gap-3.5 p-3 rounded-2xl zyro-card hover:bg-zinc-900 text-left transition-colors"
            >
              <div className="w-13 h-13 rounded-xl bg-zinc-800 text-white flex items-center justify-center shrink-0">
                <FolderOpen className="w-6 h-6" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-white">Local Music</p>
                <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
                  {localTracks.length} imported · FLAC / WAV / MP3
                </p>
              </div>
            </button>
          </div>

          {playlists.length === 0 ? (
            <div className="rounded-3xl zyro-card p-8 text-center space-y-3">
              <p className="text-sm font-medium text-zinc-200">No custom playlists yet</p>
              <p className="text-xs text-zinc-500">
                Create a playlist or import your playlists from Spotify.
              </p>
              <button
                type="button"
                onClick={() => setCreatingPlaylist(true)}
                className="px-5 py-2.5 rounded-full bg-white text-black text-xs font-semibold hover:bg-zinc-200 transition-colors"
              >
                Create Playlist
              </button>
            </div>
          ) : (
            <div className="space-y-1.5">
              {playlists
                .filter((p) =>
                  filterText.trim()
                    ? p.name.toLowerCase().includes(filterText.trim().toLowerCase())
                    : true,
                )
                .map((pl) => (
                  <div
                    key={pl.id}
                    className="flex items-center gap-3 p-2.5 rounded-2xl hover:bg-white/[0.05] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        navigate({ kind: 'playlist', playlistId: pl.id, isUser: true })
                      }
                      className="flex items-center gap-3.5 min-w-0 flex-1 text-left"
                    >
                      <ArtworkImage
                        src={pl.artwork || pl.tracks[0]?.artwork}
                        alt={pl.name}
                        className="w-13 h-13 rounded-xl"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-white truncate">{pl.name}</p>
                        <p className="text-xs text-zinc-400 truncate mt-0.5">
                          {pl.source === 'spotify' ? 'Spotify Import' : 'Playlist'} ·{' '}
                          {pl.tracks.length} {pl.tracks.length === 1 ? 'track' : 'tracks'}
                        </p>
                      </div>
                    </button>

                    {pl.tracks.length > 0 && (
                      <button
                        type="button"
                        onClick={() => playQueue(pl.tracks, 0, pl.name)}
                        aria-label={`Play ${pl.name}`}
                        className="w-9 h-9 rounded-full bg-white/10 hover:bg-white hover:text-black flex items-center justify-center text-white transition-colors"
                      >
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => deletePlaylist(pl.id)}
                      aria-label={`Delete ${pl.name}`}
                      className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-500 hover:text-white transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {section === 'downloads' && (
        <div className="space-y-3">
          {/* Offline Playback Action Header */}
          <div className="rounded-3xl zyro-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white">Offline Music &amp; Lyrics</p>
              <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
                {playableDownloadCount} playable without internet · {offlineDownloads.length} saved ·{' '}
                {formatBytes(totalOfflineBytes)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {offlinePlayableTracks.length > 0 && (
                <button
                  type="button"
                  onClick={playAllOffline}
                  className="h-9 px-4 rounded-full bg-white text-black hover:bg-zinc-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <Play className="w-3.5 h-3.5 fill-black" />
                  Play All Offline
                </button>
              )}
              <button
                type="button"
                disabled={importingOffline}
                onClick={() => offlineFileInputRef.current?.click()}
                className="h-9 px-3.5 rounded-full zyro-glass hover:bg-white/10 text-xs font-medium text-white inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                {importingOffline ? 'Saving...' : 'Add Offline Song'}
              </button>
              <PWAInstallButton variant="pill" />
            </div>
          </div>

          {filteredDownloads.length === 0 ? (
            <div className="rounded-3xl zyro-card p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-white/10 flex items-center justify-center mx-auto">
                <Download className="w-5 h-5 text-white" />
              </div>
              <p className="text-sm font-medium text-zinc-200">No offline downloads yet</p>
              <p className="text-xs text-zinc-500 max-w-sm mx-auto leading-relaxed">
                Tap Download while playing any song to save its synced lyrics, or tap Add Offline
                Song to import MP3, FLAC, or WAV tracks for 100% internet-free listening with lyrics.
              </p>
              <button
                type="button"
                disabled={importingOffline}
                onClick={() => offlineFileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-black text-xs font-semibold hover:bg-zinc-200 transition-colors"
              >
                <Upload className="w-4 h-4" />
                Add Offline Song (MP3 / FLAC / WAV)
              </button>
            </div>
          ) : (
            <div className="space-y-1.5">
              {filteredDownloads.map((entry, idx) => {
                const active = currentTrack?.id === entry.track.id;
                const lyricStatus =
                  entry.lyrics.lines.length > 0
                    ? entry.lyrics.synced
                      ? 'Synced Lyrics'
                      : 'Lyrics Saved'
                    : entry.lyrics.instrumental
                      ? 'Instrumental'
                      : 'No Lyrics';
                const audioStatus = entry.hasOfflineAudio ? 'Offline Audio' : 'Attach Audio';
                const queueTracks = filteredDownloads.map((d) => d.track);

                return (
                  <div
                    key={entry.id}
                    className={`flex items-center gap-3 p-2.5 rounded-2xl transition-colors ${
                      active ? 'bg-white/[0.08]' : 'hover:bg-white/[0.05]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => playQueue(queueTracks, idx, 'Offline Downloads')}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left"
                    >
                      <ArtworkImage
                        src={entry.offlineArtworkUrl || entry.track.artwork}
                        alt={entry.track.title}
                        isPlaying={active && isPlaying}
                        className="w-12 h-12 rounded-xl"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-white truncate">
                          {entry.track.title}
                        </p>
                        <p className="text-xs text-zinc-400 truncate mt-0.5 tabular-nums">
                          {entry.track.artist} · {audioStatus} · {lyricStatus} ·{' '}
                          {formatBytes(entry.sizeBytes)}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          playQueue(queueTracks, idx, 'Offline Downloads');
                          setPlayerOpen(true);
                          setLyricsOpen(true);
                        }}
                        aria-label={`View offline lyrics for ${entry.track.title}`}
                        title="View offline lyrics"
                        className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-300 hover:text-white transition-colors"
                      >
                        <MessageSquareQuote className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDownloadSheetTrack(entry.track)}
                        aria-label={`Manage offline download for ${entry.track.title}`}
                        title="Manage offline audio & export"
                        className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-300 hover:text-white transition-colors"
                      >
                        <HardDriveDownload className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeDownload(entry.id)}
                        aria-label={`Remove ${entry.track.title} from downloads`}
                        title="Remove download"
                        className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-500 hover:text-white transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {section === 'liked' && renderTrackList(likedSongs, 'Liked Songs')}
      {section === 'songs' && renderTrackList(allLibrarySongs, 'Library Songs')}
      {section === 'recent' && renderTrackList(recentlyPlayed, 'Recently Played')}
      {section === 'local' && renderTrackList(localTracks, 'Local Music', true)}

      {section === 'albums' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {recentAlbums.length === 0 ? (
            <div className="col-span-full rounded-3xl zyro-card p-8 text-center">
              <p className="text-sm text-zinc-300">No albums saved or visited yet</p>
              <p className="text-xs text-zinc-500 mt-1">
                Explore albums from Home or Search to collect them here.
              </p>
            </div>
          ) : (
            recentAlbums.map((alb) => (
              <button
                key={alb.id}
                type="button"
                onClick={() => navigate({ kind: 'album', albumId: alb.id })}
                className="text-left group"
              >
                <ArtworkImage
                  src={alb.artwork}
                  alt={alb.title}
                  fallbackKind="album"
                  className="w-full aspect-square rounded-2xl border border-white/[0.08] group-hover:scale-[1.02] transition-transform"
                />
                <p className="text-sm font-semibold text-white truncate mt-2">{alb.title}</p>
                <p className="text-xs text-zinc-400 truncate mt-0.5">{alb.artist}</p>
              </button>
            ))
          )}
        </div>
      )}

      {section === 'artists' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {uniqueArtists.length === 0 ? (
            <div className="col-span-full rounded-3xl zyro-card p-8 text-center">
              <p className="text-sm text-zinc-300">No artists in your library yet</p>
              <p className="text-xs text-zinc-500 mt-1">
                Play or favorite tracks to populate your artists list.
              </p>
            </div>
          ) : (
            uniqueArtists.map((art) => (
              <button
                key={art.name}
                type="button"
                onClick={() => {
                  if (art.id) navigate({ kind: 'artist', artistId: art.id });
                  else {
                    const match = allLibrarySongs.find((t) =>
                      t.artist.toLowerCase().includes(art.name.toLowerCase()),
                    );
                    if (match) playTrack(match, art.name);
                  }
                }}
                className="flex flex-col items-center text-center p-3 rounded-2xl zyro-card hover:bg-zinc-900 transition-colors"
              >
                <ArtworkImage
                  src={art.artwork}
                  alt={art.name}
                  className="w-24 h-24 rounded-full border border-white/10"
                />
                <p className="text-sm font-semibold text-white truncate w-full mt-3">{art.name}</p>
                <p className="text-xs text-zinc-400 mt-0.5">
                  {art.count} {art.count === 1 ? 'track' : 'tracks'}
                </p>
              </button>
            ))
          )}
        </div>
      )}

      {/* Create Playlist Modal */}
      {creatingPlaylist && (
        <div
          className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setCreatingPlaylist(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl zyro-glass-strong p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold">New Playlist</h3>
            <div className="space-y-3">
              <input
                type="text"
                value={plName}
                onChange={(e) => setPlName(e.target.value)}
                placeholder="Playlist name"
                className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/30"
              />
              <textarea
                value={plDesc}
                onChange={(e) => setPlDesc(e.target.value)}
                rows={3}
                placeholder="Optional description"
                className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/30"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreatingPlaylist(false)}
                className="px-4 py-2 rounded-xl text-xs text-zinc-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!plName.trim()) return;
                  createPlaylist(plName.trim(), plDesc.trim());
                  setPlName('');
                  setPlDesc('');
                  setCreatingPlaylist(false);
                }}
                className="px-5 py-2 rounded-xl bg-white text-black text-xs font-semibold hover:bg-zinc-200 transition-colors"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
