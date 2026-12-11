import {
  Clock,
  Loader2,
  MoreVertical,
  Play,
  Radio,
  Search,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ArtworkImage } from '../components/ArtworkImage';
import { useZyro } from '../context/ZyroContext';
import { zyroApi } from '../lib/api';
import { formatTime } from '../lib/format';
import type { RadioStation, SearchResults } from '../types/music';

type SearchTab = 'all' | 'songs' | 'albums' | 'artists' | 'playlists' | 'radio';

export function SearchView() {
  const {
    currentTrack,
    isPlaying,
    playQueue,
    playRadioStation,
    setMenuTrack,
    navigate,
    recordRecentAlbum,
    searchHistory,
    addSearchHistory,
    removeSearchHistory,
    clearSearchHistory,
  } = useZyro();

  const [query, setQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<SearchTab>('all');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [results, setResults] = useState<SearchResults | null>(null);
  const [radioResults, setRadioResults] = useState<RadioStation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const suggestTimerRef = useRef<number | null>(null);

  // Live autocomplete suggestions from YouTube Music
  useEffect(() => {
    if (suggestTimerRef.current) window.clearTimeout(suggestTimerRef.current);
    const trimmed = query.trim();
    if (!trimmed || trimmed === submittedQuery) {
      setSuggestions([]);
      return;
    }
    suggestTimerRef.current = window.setTimeout(() => {
      zyroApi
        .getSuggestions(trimmed)
        .then(({ suggestions: list }) => setSuggestions(list))
        .catch(() => setSuggestions([]));
    }, 260);
    return () => {
      if (suggestTimerRef.current) window.clearTimeout(suggestTimerRef.current);
    };
  }, [query, submittedQuery]);

  const executeSearch = async (term: string, tab: SearchTab = activeFilter) => {
    const clean = term.trim();
    if (!clean) return;
    setQuery(clean);
    setSubmittedQuery(clean);
    setSuggestions([]);
    addSearchHistory(clean);
    setLoading(true);
    setError(null);

    try {
      if (tab === 'radio') {
        const { stations } = await zyroApi.getRadioStations({ q: clean });
        setRadioResults(stations);
        setResults({ query: clean, songs: [], albums: [], artists: [], playlists: [] });
      } else {
        const [musicRes, radioRes] = await Promise.all([
          zyroApi.searchMusic(clean, tab),
          tab === 'all' ? zyroApi.getRadioStations({ q: clean }).catch(() => ({ stations: [] })) : Promise.resolve({ stations: [] }),
        ]);
        setResults(musicRes);
        setRadioResults(radioRes.stations);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (tab: SearchTab) => {
    setActiveFilter(tab);
    if (submittedQuery) {
      executeSearch(submittedQuery, tab);
    }
  };

  const filterTabs: Array<{ id: SearchTab; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'songs', label: 'Songs' },
    { id: 'albums', label: 'Albums' },
    { id: 'artists', label: 'Artists' },
    { id: 'playlists', label: 'Playlists' },
    { id: 'radio', label: 'Radio' },
  ];

  const hasResults =
    results &&
    (results.songs.length > 0 ||
      results.albums.length > 0 ||
      results.artists.length > 0 ||
      results.playlists.length > 0 ||
      radioResults.length > 0);

  return (
    <div className="space-y-5 pb-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Search</h1>
        <p className="text-xs text-zinc-400 mt-0.5">
          Powered by YouTube Music &amp; Live Radio
        </p>
      </div>

      {/* Search Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          executeSearch(query);
        }}
        className="relative"
      >
        <Search className="w-4 h-4 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Songs, albums, artists, playlists, radio..."
          autoComplete="off"
          className="w-full h-12 rounded-2xl bg-zinc-900 border border-white/10 pl-11 pr-20 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/30"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSubmittedQuery('');
              setResults(null);
              setRadioResults([]);
              setSuggestions([]);
            }}
            aria-label="Clear search"
            className="absolute right-14 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-400"
          >
            <X className="w-4 h-4" />
          </button>
        )}
        <button
          type="submit"
          className="absolute right-2 top-1/2 -translate-y-1/2 h-8 px-3.5 rounded-xl bg-white text-black text-xs font-semibold hover:bg-zinc-200 transition-colors"
        >
          Go
        </button>
      </form>

      {/* Live Autocomplete Suggestions */}
      {suggestions.length > 0 && (
        <div className="rounded-2xl zyro-card divide-y divide-white/[0.06] overflow-hidden">
          {suggestions.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => executeSearch(item)}
              className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/[0.06] text-left text-sm text-zinc-200 transition-colors"
            >
              <Search className="w-4 h-4 text-zinc-500 shrink-0" />
              <span className="truncate">{item}</span>
            </button>
          ))}
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {filterTabs.map((tab) => {
          const active = activeFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleFilterChange(tab.id)}
              className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-white text-black'
                  : 'bg-zinc-900 text-zinc-400 hover:text-white border border-white/[0.06]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Empty / Initial History View */}
      {!submittedQuery && !loading && (
        <div className="space-y-6 pt-2">
          {searchHistory.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold tracking-[0.14em] text-zinc-400">
                  RECENT SEARCHES
                </h2>
                <button
                  type="button"
                  onClick={clearSearchHistory}
                  className="text-xs text-zinc-500 hover:text-white"
                >
                  Clear all
                </button>
              </div>
              <div className="space-y-1">
                {searchHistory.map((item) => (
                  <div
                    key={item}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl hover:bg-white/[0.05]"
                  >
                    <button
                      type="button"
                      onClick={() => executeSearch(item)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left"
                    >
                      <Clock className="w-4 h-4 text-zinc-500 shrink-0" />
                      <span className="text-sm text-zinc-200 truncate">{item}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeSearchHistory(item)}
                      aria-label={`Remove ${item}`}
                      className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-500 hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="space-y-3">
            <h2 className="text-sm font-semibold tracking-[0.14em] text-zinc-400">
              POPULAR SEARCHES
            </h2>
            <div className="flex flex-wrap gap-2">
              {[
                'The Weeknd',
                'Harry Styles As It Was',
                'Tame Impala',
                'Anirudh Ravichander',
                'Daft Punk',
                'Sabrina Carpenter',
                'Lo-Fi Beats',
              ].map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => executeSearch(term)}
                  className="px-4 py-2 rounded-full bg-zinc-900 hover:bg-zinc-800 border border-white/[0.08] text-xs font-medium text-zinc-200 transition-colors"
                >
                  {term}
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="py-16 flex flex-col items-center gap-3 text-zinc-400">
          <Loader2 className="w-6 h-6 animate-spin text-white" />
          <p className="text-xs">Searching YouTube Music...</p>
        </div>
      )}

      {/* Error */}
      {error && !loading && (
        <div className="rounded-2xl zyro-card p-6 text-center space-y-3">
          <p className="text-sm text-zinc-300">{error}</p>
          <button
            type="button"
            onClick={() => executeSearch(submittedQuery)}
            className="px-5 py-2 rounded-full bg-white text-black text-xs font-semibold"
          >
            Retry Search
          </button>
        </div>
      )}

      {/* No results */}
      {!loading && !error && submittedQuery && !hasResults && (
        <div className="rounded-3xl zyro-card p-8 text-center">
          <p className="text-sm font-medium text-zinc-200">
            No results found for &ldquo;{submittedQuery}&rdquo;
          </p>
          <p className="text-xs text-zinc-500 mt-1">
            Try another song title, artist name, or switch category filters.
          </p>
        </div>
      )}

      {/* Real Search Results */}
      {!loading && results && hasResults && (
        <div className="space-y-8">
          {/* Songs */}
          {results.songs.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold tracking-[0.14em] text-zinc-300">SONGS</h2>
                <button
                  type="button"
                  onClick={() => playQueue(results.songs, 0, 'Playing from Search')}
                  className="text-xs text-zinc-400 hover:text-white inline-flex items-center gap-1"
                >
                  <Play className="w-3 h-3 fill-current" />
                  Play all
                </button>
              </div>
              <div className="space-y-1">
                {results.songs.map((track, idx) => {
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
                        onClick={() => playQueue(results.songs, idx, 'Playing from Search')}
                        className="flex items-center gap-3.5 min-w-0 flex-1 text-left"
                      >
                        <ArtworkImage
                          src={track.artwork}
                          alt={track.title}
                          isPlaying={active && isPlaying}
                          className="w-12 h-12 rounded-xl"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            {track.explicit && (
                              <span className="text-[9px] font-bold px-1 rounded bg-zinc-700 text-zinc-200 shrink-0">
                                E
                              </span>
                            )}
                            <p className="text-sm font-semibold text-white truncate">
                              {track.title}
                            </p>
                          </div>
                          <p className="text-xs text-zinc-400 truncate mt-0.5">
                            {track.artist}
                            {track.album ? ` · ${track.album}` : ''}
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

          {/* Albums */}
          {results.albums.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold tracking-[0.14em] text-zinc-300">ALBUMS</h2>
              <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
                {results.albums.map((alb) => (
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
                    <p className="text-xs text-zinc-400 truncate mt-0.5">
                      {alb.artist}
                      {alb.year ? ` · ${alb.year}` : ''}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Artists */}
          {results.artists.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold tracking-[0.14em] text-zinc-300">ARTISTS</h2>
              <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
                {results.artists.map((art) => (
                  <button
                    key={art.id}
                    type="button"
                    onClick={() => navigate({ kind: 'artist', artistId: art.id })}
                    className="w-32 shrink-0 flex flex-col items-center text-center group"
                  >
                    <ArtworkImage
                      src={art.artwork}
                      alt={art.name}
                      className="w-28 h-28 rounded-full border border-white/10 group-hover:scale-[1.03] transition-transform"
                    />
                    <p className="text-sm font-semibold text-white truncate w-full mt-2.5">
                      {art.name}
                    </p>
                    {art.subscribers && (
                      <p className="text-[11px] text-zinc-500 truncate w-full mt-0.5">
                        {art.subscribers}
                      </p>
                    )}
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Playlists */}
          {results.playlists.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold tracking-[0.14em] text-zinc-300">PLAYLISTS</h2>
              <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
                {results.playlists.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => navigate({ kind: 'playlist', playlistId: pl.id })}
                    className="w-36 sm:w-40 shrink-0 text-left group"
                  >
                    <ArtworkImage
                      src={pl.artwork}
                      alt={pl.title}
                      className="w-36 h-36 sm:w-40 sm:h-40 rounded-2xl border border-white/[0.08] group-hover:scale-[1.02] transition-transform"
                    />
                    <p className="text-sm font-semibold text-white truncate mt-2">{pl.title}</p>
                    <p className="text-xs text-zinc-400 truncate mt-0.5">
                      {pl.author || 'Playlist'}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Live Radio Stations */}
          {radioResults.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold tracking-[0.14em] text-zinc-300">
                RADIO STATIONS
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {radioResults.slice(0, 8).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => playRadioStation(st)}
                    className="flex items-center gap-3 p-2.5 rounded-2xl zyro-card hover:bg-zinc-900 text-left transition-colors"
                  >
                    <ArtworkImage
                      src={st.artwork}
                      alt={st.name}
                      fallbackKind="radio"
                      className="w-11 h-11 rounded-xl"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-white truncate">{st.name}</p>
                      <p className="text-xs text-zinc-400 truncate">
                        {st.country} · {st.codec} {st.bitrate}k
                      </p>
                    </div>
                    <Radio className="w-4 h-4 text-zinc-400 shrink-0" />
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
