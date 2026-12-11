import {
  Check,
  ChevronRight,
  Download,
  Loader2,
  MessageSquareQuote,
  MoreVertical,
  Play,
  RefreshCw,
  WifiOff,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { ArtworkImage } from '../components/ArtworkImage';
import { useZyro } from '../context/ZyroContext';
import { zyroApi } from '../lib/api';
import { formatTime } from '../lib/format';
import type { AlbumSummary, HomeShelf, PlaylistSummary, Track } from '../types/music';

export function HomeView() {
  const {
    currentTrack,
    isPlaying,
    playTrack,
    playQueue,
    setMenuTrack,
    setPlayerOpen,
    setLyricsOpen,
    recentlyPlayed,
    recentAlbums,
    isOnline,
    offlineDownloads,
    offlinePlayableTracks,
    isDownloaded,
    downloadingIds,
    downloadTrack,
    setDownloadSheetTrack,
    playAllOffline,
    openDownloadsView,
    openFreeMusicView,
    navigate,
    recordRecentAlbum,
  } = useZyro();

  const [shelves, setShelves] = useState<HomeShelf[]>([]);
  const [freeTracks, setFreeTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHome = async () => {
    if (!navigator.onLine) {
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [homeRes, freeRes] = await Promise.allSettled([
        zyroApi.getHomeFeed(),
        zyroApi.getFreeMusicTrending(),
      ]);
      if (homeRes.status === 'fulfilled') {
        setShelves(homeRes.value.shelves);
      } else {
        setError(
          homeRes.reason instanceof Error
            ? homeRes.reason.message
            : 'Unable to load home feed.',
        );
      }
      if (freeRes.status === 'fulfilled') {
        setFreeTracks(freeRes.value.tracks.slice(0, 6));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHome();
  }, [isOnline]);

  const albumShelves = shelves.filter(
    (s) => s.kind === 'albums' || s.items.some((i) => i.itemType === 'album'),
  );
  const playlistShelves = shelves.filter(
    (s) => s.kind === 'playlists' || s.items.some((i) => i.itemType === 'playlist'),
  );
  const trackShelves = shelves.filter(
    (s) => s.kind === 'tracks' || s.items.some((i) => i.itemType === 'track'),
  );

  const featuredAlbums: AlbumSummary[] = [];
  const seenAlb = new Set<string>();
  for (const shelf of albumShelves) {
    for (const it of shelf.items) {
      if (it.album && !seenAlb.has(it.album.id)) {
        seenAlb.add(it.album.id);
        featuredAlbums.push(it.album);
      }
    }
  }

  const popularPlaylists: PlaylistSummary[] = [];
  const seenPl = new Set<string>();
  for (const shelf of playlistShelves) {
    for (const it of shelf.items) {
      if (it.playlist && !seenPl.has(it.playlist.id)) {
        seenPl.add(it.playlist.id);
        popularPlaylists.push(it.playlist);
      }
    }
  }

  const quickPicksTracks: Track[] = [];
  const seenTr = new Set<string>();
  for (const shelf of trackShelves) {
    for (const it of shelf.items) {
      if (it.track && !seenTr.has(it.track.id)) {
        seenTr.add(it.track.id);
        quickPicksTracks.push(it.track);
      }
    }
  }

  const recentsToShow = recentlyPlayed.length > 0 ? recentlyPlayed.slice(0, 8) : quickPicksTracks.slice(0, 8);
  const recentsHeading = recentlyPlayed.length > 0 ? 'Recents' : 'Quick Picks';

  return (
    <div className="space-y-8 pb-6">
      {/* Centered Replay '26 Action Button (matching attached Home screenshot) */}
      <div className="flex justify-center pt-1">
        <button
          type="button"
          onClick={() => navigate({ kind: 'replay' })}
          className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-xs font-semibold tracking-[0.14em] text-zinc-200 transition-colors"
        >
          <span>REPLAY&apos;26</span>
          <Play className="w-3 h-3 fill-zinc-200" />
        </button>
      </div>

      {/* Offline Ready Section (always prominent when offline, or when user has offline downloads) */}
      {(!isOnline || offlinePlayableTracks.length > 0 || offlineDownloads.length > 0) && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {!isOnline ? (
                <WifiOff className="w-4 h-4 text-white" />
              ) : (
                <Download className="w-4 h-4 text-zinc-300" />
              )}
              <h2 className="text-lg font-bold tracking-tight text-white">
                {!isOnline ? 'Listen Offline' : 'Ready Offline'}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              {offlinePlayableTracks.length > 0 && (
                <button
                  type="button"
                  onClick={playAllOffline}
                  className="px-3.5 py-1.5 rounded-full bg-white text-black hover:bg-zinc-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Play className="w-3 h-3 fill-black" />
                  Play All Offline
                </button>
              )}
              <button
                type="button"
                onClick={openDownloadsView}
                className="text-xs font-medium text-zinc-400 hover:text-white transition-colors"
              >
                Manage
              </button>
            </div>
          </div>

          {offlinePlayableTracks.length === 0 && offlineDownloads.length === 0 ? (
            <div className="rounded-3xl zyro-card p-6 text-center space-y-2.5">
              <p className="text-sm font-semibold text-white">No offline songs saved yet</p>
              <p className="text-xs text-zinc-400 max-w-sm mx-auto leading-relaxed">
                Open Library → Downloads to add MP3, FLAC, or WAV files from your device or attach
                local audio to your downloaded songs so they play without internet.
              </p>
              <button
                type="button"
                onClick={openDownloadsView}
                className="mt-1 px-4 py-2 rounded-full bg-white text-black text-xs font-semibold hover:bg-zinc-200 transition-colors"
              >
                Open Downloads
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {(offlinePlayableTracks.length > 0
                ? offlinePlayableTracks
                : offlineDownloads.map((d) => d.track)
              )
                .slice(0, 6)
                .map((track, idx, list) => {
                  const active = currentTrack?.id === track.id;
                  const entry = offlineDownloads.find((d) => d.id === track.id);
                  const canPlayOffline = Boolean(
                    entry?.hasOfflineAudio || track.source === 'local',
                  );
                  return (
                    <div
                      key={`off-${track.id}`}
                      className="flex items-center gap-2.5 p-2.5 rounded-2xl zyro-card hover:bg-zinc-900 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => playQueue(list, idx, 'Offline Downloads')}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left"
                      >
                        <ArtworkImage
                          src={entry?.offlineArtworkUrl || track.artwork}
                          alt={track.title}
                          isPlaying={active && isPlaying}
                          className="w-12 h-12 rounded-xl"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-white truncate">{track.title}</p>
                          <p className="text-xs text-zinc-400 truncate mt-0.5">
                            {track.artist} · {canPlayOffline ? 'Offline Audio' : 'Lyrics Only'}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playQueue(list, idx, 'Offline Downloads');
                          setPlayerOpen(true);
                          setLyricsOpen(true);
                        }}
                        aria-label={`View offline lyrics for ${track.title}`}
                        className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-300 hover:text-white shrink-0"
                      >
                        <MessageSquareQuote className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
            </div>
          )}
        </section>
      )}

      {/* Free Offline Music — 1-Click Direct MP3 + Lyrics Download */}
      {isOnline && freeTracks.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold tracking-[0.14em] text-zinc-300 uppercase">
                FREE OFFLINE DOWNLOADS
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Open-licensed tracks · Tap Download to save full MP3 &amp; lyrics offline
              </p>
            </div>
            <button
              type="button"
              onClick={openFreeMusicView}
              className="text-xs text-zinc-400 hover:text-white inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              See all
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
            {freeTracks.map((track, idx) => {
              const active = currentTrack?.id === track.id;
              const saved = isDownloaded(track.id);
              const busy = Boolean(downloadingIds[track.id]);
              return (
                <div
                  key={track.id}
                  className={`flex items-center gap-3 p-2 rounded-2xl transition-colors ${
                    active ? 'bg-white/[0.08]' : 'hover:bg-white/[0.05]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => playQueue(freeTracks, idx, 'Free Offline Music')}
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
                      <p className="text-xs text-zinc-400 truncate mt-0.5 tabular-nums">
                        {track.artist}
                        {track.durationSec > 0 ? ` · ${formatTime(track.durationSec)}` : ''}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (saved) setDownloadSheetTrack(track);
                      else void downloadTrack(track);
                    }}
                    aria-label={saved ? 'Saved offline' : `Download ${track.title}`}
                    title={saved ? 'Saved offline — plays without internet' : 'Download MP3 & lyrics offline'}
                    className={`w-9 h-9 rounded-full flex items-center justify-center border shrink-0 transition-colors ${
                      saved
                        ? 'bg-white text-black border-white'
                        : 'bg-white/10 text-white border-white/15 hover:bg-white hover:text-black'
                    }`}
                  >
                    {busy ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : saved ? (
                      <Check className="w-4 h-4" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Continue Listening Banner (when user has active history) */}
      {recentlyPlayed.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold tracking-tight text-white">Continue Listening</h2>
            <button
              type="button"
              onClick={() => playQueue(recentlyPlayed, 0, 'Continue Listening')}
              className="text-xs font-medium text-zinc-400 hover:text-white transition-colors"
            >
              Play all
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {recentlyPlayed.slice(0, 3).map((track) => {
              const active = currentTrack?.id === track.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => playTrack(track, 'Continue Listening')}
                  className="flex items-center gap-3 p-2.5 rounded-2xl zyro-card hover:bg-zinc-900 transition-colors text-left group"
                >
                  <ArtworkImage
                    src={track.artwork}
                    alt={track.title}
                    isPlaying={active && isPlaying}
                    className="w-12 h-12 rounded-xl"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-white truncate">{track.title}</p>
                    <p className="text-xs text-zinc-400 truncate mt-0.5">{track.artist}</p>
                  </div>
                  <span className="w-9 h-9 rounded-full bg-white/8 group-hover:bg-white group-hover:text-black flex items-center justify-center text-white transition-colors shrink-0">
                    <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Recents / Quick Picks List (reproducing screenshot 7 vertical track list) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-tight text-white">{recentsHeading}</h2>
          {recentsToShow.length > 0 && (
            <button
              type="button"
              onClick={() => playQueue(recentsToShow, 0, recentsHeading)}
              className="text-xs font-medium text-zinc-400 hover:text-white flex items-center gap-1"
            >
              Play mix
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {loading && recentsToShow.length === 0 ? (
          <div className="space-y-2.5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3.5 p-2 rounded-2xl animate-pulse">
                <div className="w-13 h-13 rounded-xl bg-zinc-900 shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-44 rounded bg-zinc-900" />
                  <div className="h-3 w-28 rounded bg-zinc-900/70" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
            {recentsToShow.slice(0, 8).map((track, idx) => {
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
                    onClick={() => playQueue(recentsToShow, idx, recentsHeading)}
                    className="flex items-center gap-3.5 min-w-0 flex-1 text-left"
                  >
                    <ArtworkImage
                      src={track.artwork}
                      alt={track.title}
                      isPlaying={active && isPlaying}
                      className="w-13 h-13 rounded-xl"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-semibold text-white truncate leading-snug">
                        {track.title}
                      </p>
                      <p className="text-xs text-zinc-400 truncate mt-0.5">
                        {track.artist}
                        {track.durationSec > 0 ? ` · ${formatTime(track.durationSec)}` : ''}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMenuTrack(track)}
                    aria-label={`Options for ${track.title}`}
                    className="w-10 h-10 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-400 hover:text-white shrink-0"
                  >
                    <MoreVertical className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Error Recovery Banner */}
      {error && (
        <div className="rounded-2xl zyro-card p-4 flex items-center justify-between gap-3">
          <p className="text-xs text-zinc-300">{error}</p>
          <button
            type="button"
            onClick={loadHome}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-black text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      )}

      {/* Recently Played Albums (when user has opened albums) */}
      {recentAlbums.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold tracking-[0.14em] text-zinc-400">
            RECENTLY PLAYED ALBUMS
          </h2>
          <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
            {recentAlbums.slice(0, 10).map((album) => (
              <button
                key={album.id}
                type="button"
                onClick={() => navigate({ kind: 'album', albumId: album.id })}
                className="w-36 sm:w-40 shrink-0 text-left group"
              >
                <ArtworkImage
                  src={album.artwork}
                  alt={album.title}
                  fallbackKind="album"
                  className="w-36 h-36 sm:w-40 sm:h-40 rounded-2xl border border-white/[0.08] group-hover:scale-[1.02] transition-transform"
                />
                <p className="text-sm font-semibold text-white truncate mt-2.5">{album.title}</p>
                <p className="text-xs text-zinc-400 truncate mt-0.5">{album.artist}</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* ALBUMS & SINGLES — Signature Circular Framed Dark Cards (matching screenshot 7) */}
      {(loading || featuredAlbums.length > 0) && (
        <section className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold tracking-[0.14em] text-zinc-300">
              ALBUMS &amp; SINGLES
            </h2>
            <button
              type="button"
              onClick={() => navigate({ kind: 'tab', tab: 'explore' })}
              className="text-xs text-zinc-400 hover:text-white transition-colors"
            >
              See all
            </button>
          </div>

          {loading && featuredAlbums.length === 0 ? (
            <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="w-52 h-68 shrink-0 rounded-3xl bg-zinc-900/70 animate-pulse"
                />
              ))}
            </div>
          ) : (
            <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
              {featuredAlbums.slice(0, 12).map((album) => (
                <button
                  key={album.id}
                  type="button"
                  onClick={() => {
                    recordRecentAlbum(album);
                    navigate({ kind: 'album', albumId: album.id });
                  }}
                  className="w-52 sm:w-56 shrink-0 rounded-3xl zyro-card hover:bg-[#18181b] p-4 flex flex-col items-center text-center transition-colors group"
                >
                  <div className="w-full flex justify-end mb-1">
                    <span className="text-[10px] font-mono text-zinc-400">
                      {album.year || album.type || 'NEW'}
                    </span>
                  </div>
                  <div className="relative mb-4">
                    <div className="w-36 h-36 rounded-full p-1 border border-zinc-400/50 group-hover:border-white transition-colors">
                      <ArtworkImage
                        src={album.artwork}
                        alt={album.title}
                        fallbackKind="album"
                        className="w-full h-full rounded-full"
                      />
                    </div>
                  </div>
                  <span className="text-[10px] font-medium tracking-[0.16em] text-zinc-500">
                    {album.type || 'ALBUM'}
                  </span>
                  <p className="text-base font-bold text-white truncate w-full mt-1">
                    {album.title}
                  </p>
                  <p className="text-xs text-zinc-400 truncate w-full mt-0.5">{album.artist}</p>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Popular Playlists */}
      {popularPlaylists.length > 0 && (
        <section className="space-y-3.5">
          <h2 className="text-sm font-semibold tracking-[0.14em] text-zinc-300">
            POPULAR PLAYLISTS
          </h2>
          <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
            {popularPlaylists.slice(0, 12).map((pl) => (
              <button
                key={pl.id}
                type="button"
                onClick={() => navigate({ kind: 'playlist', playlistId: pl.id })}
                className="w-40 sm:w-44 shrink-0 text-left group"
              >
                <ArtworkImage
                  src={pl.artwork}
                  alt={pl.title}
                  className="w-40 h-40 sm:w-44 sm:h-44 rounded-2xl border border-white/[0.08] group-hover:scale-[1.02] transition-transform"
                />
                <p className="text-sm font-semibold text-white truncate mt-2.5">{pl.title}</p>
                <p className="text-xs text-zinc-400 truncate mt-0.5">
                  {pl.author || pl.subtitle || 'Curated Playlist'}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Dynamic Recommended & Trending Shelves from YouTube Music */}
      {trackShelves.slice(0, 3).map((shelf) => {
        const tracks = shelf.items
          .map((i) => i.track)
          .filter((t): t is Track => Boolean(t));
        if (tracks.length === 0) return null;
        return (
          <section key={shelf.id} className="space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold tracking-[0.14em] text-zinc-300 uppercase">
                {shelf.title}
              </h2>
              <button
                type="button"
                onClick={() => playQueue(tracks, 0, shelf.title)}
                className="text-xs text-zinc-400 hover:text-white"
              >
                Play all
              </button>
            </div>
            <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
              {tracks.slice(0, 12).map((track, idx) => {
                const active = currentTrack?.id === track.id;
                return (
                  <button
                    key={`${shelf.id}-${track.id}`}
                    type="button"
                    onClick={() => playQueue(tracks, idx, shelf.title)}
                    className="w-36 sm:w-40 shrink-0 text-left group"
                  >
                    <ArtworkImage
                      src={track.artwork}
                      alt={track.title}
                      isPlaying={active && isPlaying}
                      className="w-36 h-36 sm:w-40 sm:h-40 rounded-2xl border border-white/[0.08] group-hover:scale-[1.02] transition-transform"
                    />
                    <p className="text-sm font-semibold text-white truncate mt-2">{track.title}</p>
                    <p className="text-xs text-zinc-400 truncate mt-0.5">{track.artist}</p>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
