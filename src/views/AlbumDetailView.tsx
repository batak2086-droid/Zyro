import {
  Check,
  Loader2,
  MoreVertical,
  Play,
  Plus,
  Shuffle,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { ArtworkImage } from '../components/ArtworkImage';
import { useZyro } from '../context/ZyroContext';
import { zyroApi } from '../lib/api';
import { formatTime, formatTotalDuration } from '../lib/format';
import type { AlbumDetail } from '../types/music';

export function AlbumDetailView({ albumId }: { albumId: string }) {
  const {
    currentTrack,
    isPlaying,
    playQueue,
    prevTrack,
    nextTrack,
    toggleShuffle,
    shuffle,
    setMenuTrack,
    createPlaylist,
    navigate,
    recordRecentAlbum,
  } = useZyro();

  const [album, setAlbum] = useState<AlbumDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savedAsPlaylist, setSavedAsPlaylist] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    zyroApi
      .getAlbum(albumId)
      .then((data) => {
        if (cancelled) return;
        setAlbum(data);
        recordRecentAlbum({
          id: data.id,
          title: data.title,
          artist: data.artist,
          year: data.year,
          type: data.type,
          artwork: data.artwork,
          trackCount: data.tracks.length,
        });
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load album.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [albumId, recordRecentAlbum]);

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center gap-3 text-zinc-400">
        <Loader2 className="w-6 h-6 animate-spin text-white" />
        <p className="text-xs">Loading album...</p>
      </div>
    );
  }

  if (error || !album) {
    return (
      <div className="rounded-3xl zyro-card p-8 text-center space-y-2">
        <p className="text-sm font-medium text-white">{error || 'Album not found.'}</p>
        <p className="text-xs text-zinc-500">Try searching for this release again.</p>
      </div>
    );
  }

  const totalSec = album.tracks.reduce((acc, t) => acc + (t.durationSec || 0), 0);
  const durationText = album.durationLabel || formatTotalDuration(totalSec);

  return (
    <div className="space-y-7 pb-8">
      {/* Centered Hero Artwork + Metadata (reproducing attached album screenshot) */}
      <div className="flex flex-col items-center text-center pt-2">
        <div className="relative w-64 h-64 sm:w-72 sm:h-72 mb-6">
          <div className="absolute inset-3 rounded-3xl bg-zinc-800/45 -rotate-6 scale-95 border border-white/[0.06]" />
          <div className="absolute inset-3 rounded-3xl bg-zinc-900/60 rotate-4 scale-95 border border-white/[0.06]" />
          <ArtworkImage
            src={album.artwork}
            alt={album.title}
            fallbackKind="album"
            className="relative z-10 w-full h-full rounded-3xl shadow-[0_24px_55px_rgba(0,0,0,0.85)] border border-white/10"
          />
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white max-w-lg text-balance">
          {album.title}
        </h1>

        <button
          type="button"
          onClick={() => {
            if (album.artistId) navigate({ kind: 'artist', artistId: album.artistId });
          }}
          className={`text-base text-zinc-300 mt-1.5 ${
            album.artistId ? 'hover:text-white transition-colors' : 'cursor-default'
          }`}
        >
          {album.artist}
        </button>

        <p className="text-xs text-zinc-500 mt-1.5 tabular-nums">
          {album.type}
          {album.year ? ` · ${album.year}` : ''} · {album.tracks.length}{' '}
          {album.tracks.length === 1 ? 'Track' : 'Tracks'}
          {durationText ? ` · ${durationText}` : ''}
        </p>

        <button
          type="button"
          onClick={() => navigate({ kind: 'spotify' })}
          className="mt-4 px-5 py-1.5 rounded-full zyro-glass hover:bg-white/10 text-xs font-medium text-zinc-200 transition-colors"
        >
          Connect Spotify
        </button>

        {/* Transport Action Bar: Shuffle | Wide Prev-Play-Next Pill | Save */}
        <div className="mt-5 flex items-center justify-center gap-3 w-full max-w-sm">
          <button
            type="button"
            onClick={() => {
              toggleShuffle();
              if (album.tracks.length > 0) {
                const rand = Math.floor(Math.random() * album.tracks.length);
                playQueue(album.tracks, rand, album.title);
              }
            }}
            aria-label="Shuffle album"
            className={`w-12 h-12 rounded-full flex items-center justify-center border transition-colors ${
              shuffle
                ? 'bg-white text-black border-white'
                : 'zyro-glass text-white hover:bg-white/10'
            }`}
          >
            <Shuffle className="w-5 h-5" />
          </button>

          <div className="flex-1 h-12 rounded-full bg-zinc-200 text-black flex items-center justify-around px-3 shadow-lg">
            <button
              type="button"
              onClick={prevTrack}
              aria-label="Previous"
              className="w-10 h-10 rounded-full hover:bg-black/10 flex items-center justify-center"
            >
              <SkipBack className="w-4 h-4 fill-black" />
            </button>
            <button
              type="button"
              onClick={() => playQueue(album.tracks, 0, album.title)}
              aria-label="Play album"
              className="w-10 h-10 rounded-full hover:bg-black/10 flex items-center justify-center"
            >
              <Play className="w-5 h-5 fill-black ml-0.5" />
            </button>
            <button
              type="button"
              onClick={nextTrack}
              aria-label="Next"
              className="w-10 h-10 rounded-full hover:bg-black/10 flex items-center justify-center"
            >
              <SkipForward className="w-4 h-4 fill-black" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              if (savedAsPlaylist || album.tracks.length === 0) return;
              createPlaylist(album.title, `Album by ${album.artist}`, album.tracks);
              setSavedAsPlaylist(true);
            }}
            aria-label="Save album as playlist"
            className={`w-12 h-12 rounded-full flex items-center justify-center border transition-colors ${
              savedAsPlaylist
                ? 'bg-white text-black border-white'
                : 'zyro-glass text-white hover:bg-white/10'
            }`}
          >
            {savedAsPlaylist ? <Check className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Top 3 Numbered Highlight Cards (matching attached album/playlist screenshots) */}
      {album.tracks.length >= 3 && (
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
          {album.tracks.slice(0, 3).map((track, idx) => {
            const active = currentTrack?.id === track.id;
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => playQueue(album.tracks, idx, album.title)}
                className="relative rounded-2xl overflow-hidden zyro-card text-left group"
              >
                <div className="relative">
                  <ArtworkImage
                    src={track.artwork || album.artwork}
                    alt={track.title}
                    isPlaying={active && isPlaying}
                    className="w-full aspect-square"
                  />
                  <span className="absolute top-2 left-2 w-6 h-6 rounded-full bg-black/70 backdrop-blur-md text-xs font-bold text-white flex items-center justify-center tabular-nums">
                    {idx + 1}
                  </span>
                </div>
                <div className="p-2.5">
                  <p className="text-xs font-semibold text-white truncate">{track.title}</p>
                  <p className="text-[11px] text-zinc-400 truncate mt-0.5">{track.artist}</p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Full Tracklist */}
      <div className="space-y-1">
        {album.tracks.map((track, idx) => {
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
                onClick={() => playQueue(album.tracks, idx, album.title)}
                className="flex items-center gap-3 min-w-0 flex-1 text-left"
              >
                <span className="w-5 text-center font-mono text-xs text-zinc-500 tabular-nums shrink-0">
                  {idx + 1}
                </span>
                <ArtworkImage
                  src={track.artwork || album.artwork}
                  alt={track.title}
                  isPlaying={active && isPlaying}
                  className="w-11 h-11 rounded-xl"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    {track.explicit && (
                      <span className="text-[9px] font-bold px-1 rounded bg-zinc-700 text-zinc-200 shrink-0">
                        E
                      </span>
                    )}
                    <p className="text-sm font-semibold text-white truncate">{track.title}</p>
                  </div>
                  <p className="text-xs text-zinc-400 truncate mt-0.5">{track.artist}</p>
                </div>
                {track.durationSec > 0 && (
                  <span className="text-xs font-mono tabular-nums text-zinc-500 shrink-0">
                    {formatTime(track.durationSec)}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setMenuTrack(track)}
                aria-label="Track options"
                className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-400"
              >
                <MoreVertical className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>

      {album.description && (
        <p className="text-xs text-zinc-500 leading-relaxed pt-2 border-t border-white/[0.06]">
          {album.description}
        </p>
      )}
    </div>
  );
}
