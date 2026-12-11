import { Loader2, MoreVertical, Play, Radio } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ArtworkImage } from '../components/ArtworkImage';
import { useZyro } from '../context/ZyroContext';
import { zyroApi } from '../lib/api';
import { formatTime } from '../lib/format';
import type { ArtistDetail } from '../types/music';

export function ArtistDetailView({ artistId }: { artistId: string }) {
  const {
    currentTrack,
    isPlaying,
    playQueue,
    startSongRadio,
    setMenuTrack,
    navigate,
    recordRecentAlbum,
  } = useZyro();

  const [artist, setArtist] = useState<ArtistDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    zyroApi
      .getArtist(artistId)
      .then((data) => {
        if (!cancelled) setArtist(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load artist.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [artistId]);

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center gap-3 text-zinc-400">
        <Loader2 className="w-6 h-6 animate-spin text-white" />
        <p className="text-xs">Loading artist...</p>
      </div>
    );
  }

  if (error || !artist) {
    return (
      <div className="rounded-3xl zyro-card p-8 text-center">
        <p className="text-sm font-medium text-white">{error || 'Artist not found.'}</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-8">
      <div className="flex flex-col items-center text-center pt-2">
        <ArtworkImage
          src={artist.artwork}
          alt={artist.name}
          className="w-44 h-44 rounded-full border border-white/15 shadow-2xl mb-5"
        />
        <h1 className="text-3xl font-bold tracking-tight text-white">{artist.name}</h1>
        {artist.subscribers && (
          <p className="text-xs text-zinc-400 mt-1">{artist.subscribers}</p>
        )}

        <div className="mt-5 flex items-center gap-3">
          {artist.topSongs.length > 0 && (
            <button
              type="button"
              onClick={() => playQueue(artist.topSongs, 0, `${artist.name} Top Songs`)}
              className="h-11 px-6 rounded-full bg-white text-black text-xs font-semibold inline-flex items-center gap-2 hover:bg-zinc-200 transition-colors"
            >
              <Play className="w-4 h-4 fill-black" />
              Play Top Songs
            </button>
          )}
          {artist.topSongs[0] && (
            <button
              type="button"
              onClick={() => startSongRadio(artist.topSongs[0])}
              className="h-11 px-5 rounded-full zyro-glass hover:bg-white/10 text-xs font-semibold text-white inline-flex items-center gap-2 transition-colors"
            >
              <Radio className="w-4 h-4" />
              Artist Radio
            </button>
          )}
        </div>
      </div>

      {artist.topSongs.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold tracking-[0.14em] text-zinc-300">TOP SONGS</h2>
          <div className="space-y-1">
            {artist.topSongs.map((track, idx) => {
              const active = currentTrack?.id === track.id;
              return (
                <div
                  key={track.id}
                  className={`flex items-center gap-3 p-2 rounded-2xl transition-colors ${
                    active ? 'bg-white/[0.08]' : 'hover:bg-white/[0.05]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => playQueue(artist.topSongs, idx, `${artist.name} Top Songs`)}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left"
                  >
                    <span className="w-5 text-center font-mono text-xs text-zinc-500 tabular-nums shrink-0">
                      {idx + 1}
                    </span>
                    <ArtworkImage
                      src={track.artwork}
                      alt={track.title}
                      isPlaying={active && isPlaying}
                      className="w-11 h-11 rounded-xl"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-white truncate">{track.title}</p>
                      <p className="text-xs text-zinc-400 truncate mt-0.5">
                        {track.album || track.artist}
                      </p>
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
        </section>
      )}

      {artist.albums.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold tracking-[0.14em] text-zinc-300">ALBUMS</h2>
          <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
            {artist.albums.map((alb) => (
              <button
                key={alb.id}
                type="button"
                onClick={() => {
                  recordRecentAlbum(alb);
                  navigate({ kind: 'album', albumId: alb.id });
                }}
                className="w-36 sm:w-40 shrink-0 text-left group"
              >
                <ArtworkImage
                  src={alb.artwork}
                  alt={alb.title}
                  fallbackKind="album"
                  className="w-36 h-36 sm:w-40 sm:h-40 rounded-2xl border border-white/[0.08] group-hover:scale-[1.02] transition-transform"
                />
                <p className="text-sm font-semibold text-white truncate mt-2">{alb.title}</p>
                <p className="text-xs text-zinc-400 truncate mt-0.5">{alb.year || 'Album'}</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {artist.singles.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold tracking-[0.14em] text-zinc-300">
            SINGLES &amp; EPS
          </h2>
          <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
            {artist.singles.map((alb) => (
              <button
                key={alb.id}
                type="button"
                onClick={() => {
                  recordRecentAlbum(alb);
                  navigate({ kind: 'album', albumId: alb.id });
                }}
                className="w-36 sm:w-40 shrink-0 text-left group"
              >
                <ArtworkImage
                  src={alb.artwork}
                  alt={alb.title}
                  fallbackKind="album"
                  className="w-36 h-36 sm:w-40 sm:h-40 rounded-2xl border border-white/[0.08] group-hover:scale-[1.02] transition-transform"
                />
                <p className="text-sm font-semibold text-white truncate mt-2">{alb.title}</p>
                <p className="text-xs text-zinc-400 truncate mt-0.5">{alb.year || 'Single'}</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {artist.description && (
        <p className="text-xs text-zinc-500 leading-relaxed pt-2 border-t border-white/[0.06]">
          {artist.description}
        </p>
      )}
    </div>
  );
}
