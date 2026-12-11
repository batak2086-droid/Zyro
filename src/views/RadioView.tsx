import { Loader2, Play, Radio, RefreshCw, Search, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ArtworkImage } from '../components/ArtworkImage';
import { useZyro } from '../context/ZyroContext';
import { zyroApi } from '../lib/api';
import type { RadioStation } from '../types/music';

const RADIO_GENRES = [
  { id: 'top', label: 'Top Live' },
  { id: 'lofi', label: 'Lo-Fi' },
  { id: 'jazz', label: 'Jazz' },
  { id: 'electronic', label: 'Electronic' },
  { id: 'hiphop', label: 'Hip-Hop' },
  { id: 'indie', label: 'Indie' },
  { id: 'ambient', label: 'Ambient' },
  { id: 'rock', label: 'Rock' },
  { id: 'classical', label: 'Classical' },
  { id: 'pop', label: 'Pop' },
];

const ARTIST_STATIONS = [
  'The Weeknd',
  'Harry Styles',
  'Tame Impala',
  'Daft Punk',
  'Frank Ocean',
  'Billie Eilish',
];

export function RadioView() {
  const {
    currentTrack,
    isPlaying,
    playRadioStation,
    recentStations,
    playQueue,
    showToast,
  } = useZyro();

  const [selectedGenre, setSelectedGenre] = useState('top');
  const [searchQuery, setSearchQuery] = useState('');
  const [stations, setStations] = useState<RadioStation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [artistRadioLoading, setArtistRadioLoading] = useState<string | null>(null);

  const loadStations = async (genre: string, q?: string) => {
    setLoading(true);
    setError(null);
    try {
      const { stations: list } = await zyroApi.getRadioStations(
        q && q.trim() ? { q: q.trim() } : { genre },
      );
      setStations(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load radio stations.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStations(selectedGenre);
  }, [selectedGenre]);

  const handleLaunchArtistRadio = async (artistName: string) => {
    setArtistRadioLoading(artistName);
    try {
      const results = await zyroApi.searchMusic(artistName, 'songs');
      const seed = results.songs[0];
      if (!seed || !seed.videoId) {
        showToast(`No playable tracks found for ${artistName}`);
        return;
      }
      const { tracks: related } = await zyroApi.getUpNext(seed.videoId);
      const stationTracks = [seed, ...related.filter((t) => t.id !== seed.id)];
      playQueue(stationTracks, 0, `${artistName} Radio`);
    } catch {
      showToast(`Unable to start ${artistName} Radio right now.`);
    } finally {
      setArtistRadioLoading(null);
    }
  };

  return (
    <div className="space-y-7 pb-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Radio</h1>
        <p className="text-xs text-zinc-400 mt-0.5">
          Live global stations and endless artist-based mixes
        </p>
      </div>

      {/* Station Search */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadStations(selectedGenre, searchQuery);
        }}
        className="flex items-center gap-2"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search live stations (e.g. BBC, Jazz, SomaFM)..."
            className="w-full h-11 bg-zinc-900 border border-white/[0.08] rounded-2xl pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/25"
          />
        </div>
        <button
          type="submit"
          className="h-11 px-4 rounded-2xl bg-white text-black text-xs font-semibold hover:bg-zinc-200 transition-colors whitespace-nowrap"
        >
          Tune
        </button>
      </form>

      {/* Recently Played Stations */}
      {recentStations.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold tracking-[0.14em] text-zinc-300">
            RECENTLY PLAYED STATIONS
          </h2>
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
            {recentStations.map((st) => {
              const active = currentTrack?.id === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => playRadioStation(st)}
                  className="w-40 shrink-0 rounded-2xl zyro-card hover:bg-zinc-900 p-3 text-left transition-colors"
                >
                  <ArtworkImage
                    src={st.artwork}
                    alt={st.name}
                    fallbackKind="radio"
                    isPlaying={active && isPlaying}
                    className="w-full aspect-square rounded-xl mb-2.5"
                  />
                  <p className="text-sm font-semibold text-white truncate">{st.name}</p>
                  <p className="text-xs text-zinc-400 truncate mt-0.5">{st.country}</p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Artist-Based Instant Radio Mixes (YouTube Music Up Next) */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold tracking-[0.14em] text-zinc-300">
          ARTIST-BASED STATIONS
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {ARTIST_STATIONS.map((artist) => {
            const busy = artistRadioLoading === artist;
            return (
              <button
                key={artist}
                type="button"
                disabled={busy}
                onClick={() => handleLaunchArtistRadio(artist)}
                className="flex items-center justify-between gap-2 p-3.5 rounded-2xl zyro-card hover:bg-zinc-900 text-left transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{artist}</p>
                  <p className="text-[11px] text-zinc-400 mt-0.5">Endless Mix</p>
                </div>
                <span className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center text-white shrink-0">
                  {busy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Genre-Based Live Stations */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold tracking-[0.14em] text-zinc-300">
            LIVE STATIONS BY GENRE
          </h2>
          <button
            type="button"
            onClick={() => loadStations(selectedGenre, searchQuery)}
            className="text-xs text-zinc-400 hover:text-white inline-flex items-center gap-1"
          >
            <RefreshCw className="w-3 h-3" />
            Refresh
          </button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {RADIO_GENRES.map((g) => {
            const active = selectedGenre === g.id && !searchQuery.trim();
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedGenre(g.id);
                }}
                className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-white text-black'
                    : 'bg-zinc-900 text-zinc-400 hover:text-white border border-white/[0.06]'
                }`}
              >
                {g.label}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-18 rounded-2xl bg-zinc-900/70 animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-2xl zyro-card p-6 text-center space-y-3">
            <p className="text-sm text-zinc-300">{error}</p>
            <button
              type="button"
              onClick={() => loadStations(selectedGenre, searchQuery)}
              className="px-4 py-2 rounded-full bg-white text-black text-xs font-semibold"
            >
              Retry
            </button>
          </div>
        ) : stations.length === 0 ? (
          <div className="rounded-2xl zyro-card p-8 text-center">
            <Radio className="w-6 h-6 text-zinc-500 mx-auto mb-2" />
            <p className="text-sm text-zinc-300">No playable HTTPS stations found</p>
            <p className="text-xs text-zinc-500 mt-1">Try another genre or station keyword.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {stations.map((st) => {
              const active = currentTrack?.id === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => playRadioStation(st)}
                  className={`flex items-center gap-3 p-3 rounded-2xl text-left transition-colors ${
                    active
                      ? 'bg-white/[0.10] border border-white/20'
                      : 'zyro-card hover:bg-zinc-900'
                  }`}
                >
                  <ArtworkImage
                    src={st.artwork}
                    alt={st.name}
                    fallbackKind="radio"
                    isPlaying={active && isPlaying}
                    className="w-12 h-12 rounded-xl"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-white truncate">{st.name}</p>
                    <p className="text-xs text-zinc-400 truncate mt-0.5">
                      {st.country} · {st.codec} {st.bitrate}kbps
                    </p>
                  </div>
                  <span className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center text-white shrink-0">
                    <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
