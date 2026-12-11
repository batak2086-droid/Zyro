import { Check, Download, Loader2, MoreVertical, Play, RefreshCw, Search } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ArtworkImage } from '../components/ArtworkImage';
import { useZyro } from '../context/ZyroContext';
import { zyroApi } from '../lib/api';
import { formatTime } from '../lib/format';
import type { HomeShelf, SearchResults, Track } from '../types/music';

const EXPLORE_GENRES = [
  'All',
  'Free Offline',
  'Pop',
  'Hip-Hop',
  'R&B',
  'Electronic',
  'Indie',
  'Rock',
  'Jazz',
  'Lo-Fi',
  'Classical',
];

const FREE_OFFLINE_GENRES = ['All', 'Electronic', 'Hip-Hop/Rap', 'Pop', 'R&B/Soul', 'Ambient', 'Lo-Fi', 'House', 'Rock'];

export function ExploreView() {
  const {
    currentTrack,
    isPlaying,
    playQueue,
    setMenuTrack,
    isDownloaded,
    downloadingIds,
    downloadTrack,
    setDownloadSheetTrack,
    requestedExploreSection,
    clearRequestedExploreSection,
    navigate,
    recordRecentAlbum,
  } = useZyro();

  const [shelves, setShelves] = useState<HomeShelf[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedGenre, setSelectedGenre] = useState('All');
  const [genreResults, setGenreResults] = useState<SearchResults | null>(null);
  const [genreLoading, setGenreLoading] = useState(false);

  const [freeTracks, setFreeTracks] = useState<Track[]>([]);
  const [freeGenre, setFreeGenre] = useState('All');
  const [freeQuery, setFreeQuery] = useState('');
  const [freeLoading, setFreeLoading] = useState(false);

  const loadExplore = async () => {
    setLoading(true);
    setError(null);
    try {
      const { shelves: data } = await zyroApi.getExploreFeed();
      setShelves(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Explore.');
    } finally {
      setLoading(false);
    }
  };

  const loadFreeOfflineMusic = useCallback(async (genre = 'All', query = '') => {
    setFreeLoading(true);
    try {
      const { tracks } = query.trim()
        ? await zyroApi.searchFreeMusic(query.trim())
        : await zyroApi.getFreeMusicTrending(genre);
      setFreeTracks(tracks);
    } catch {
      setFreeTracks([]);
    } finally {
      setFreeLoading(false);
    }
  }, []);

  useEffect(() => {
    loadExplore();
  }, []);

  useEffect(() => {
    if (requestedExploreSection === 'Free Offline') {
      setSelectedGenre('Free Offline');
      clearRequestedExploreSection();
      void loadFreeOfflineMusic('All', '');
    }
  }, [requestedExploreSection, clearRequestedExploreSection, loadFreeOfflineMusic]);

  const handleSelectGenre = async (genre: string) => {
    setSelectedGenre(genre);
    if (genre === 'All') {
      setGenreResults(null);
      return;
    }
    if (genre === 'Free Offline') {
      void loadFreeOfflineMusic(freeGenre, freeQuery);
      return;
    }
    setGenreLoading(true);
    try {
      const res = await zyroApi.searchMusic(`${genre} music hits`, 'all');
      setGenreResults(res);
    } catch {
      setGenreResults(null);
    } finally {
      setGenreLoading(false);
    }
  };

  return (
    <div className="space-y-7 pb-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Explore</h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Trending music, new releases, artists, and curated playlists
          </p>
        </div>
        <button
          type="button"
          onClick={loadExplore}
          aria-label="Refresh explore"
          className="w-10 h-10 rounded-full zyro-glass hover:bg-white/10 flex items-center justify-center text-zinc-300"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Genres Filter Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {EXPLORE_GENRES.map((genre) => {
          const active = selectedGenre === genre;
          return (
            <button
              key={genre}
              type="button"
              onClick={() => handleSelectGenre(genre)}
              className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-white text-black'
                  : 'bg-zinc-900 text-zinc-400 hover:text-white border border-white/[0.06]'
              }`}
            >
              {genre}
            </button>
          );
        })}
      </div>

      {/* Free Offline Music Section (1-Click Full MP3 + Synced Lyrics Offline Download) */}
      {selectedGenre === 'Free Offline' ? (
        <div className="space-y-5">
          <div className="rounded-3xl zyro-card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-white">Free Offline Music</h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Open-licensed indie tracks — tap Download on any song to save full MP3 audio &amp;
                  lyrics for playback without internet.
                </p>
              </div>
              {freeTracks.length > 0 && (
                <button
                  type="button"
                  onClick={() => playQueue(freeTracks, 0, 'Free Offline Music')}
                  className="h-9 px-4 rounded-full bg-white text-black hover:bg-zinc-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <Play className="w-3.5 h-3.5 fill-black" />
                  Play All
                </button>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void loadFreeOfflineMusic(freeGenre, freeQuery);
              }}
              className="flex items-center gap-2"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={freeQuery}
                  onChange={(e) => setFreeQuery(e.target.value)}
                  placeholder="Search free offline-downloadable indie songs..."
                  className="w-full h-10 bg-zinc-900/90 border border-white/[0.08] rounded-xl pl-10 pr-3 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/25"
                />
              </div>
              <button
                type="submit"
                className="h-10 px-4 rounded-xl bg-white text-black text-xs font-semibold hover:bg-zinc-200 transition-colors shrink-0"
              >
                Search
              </button>
            </form>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {FREE_OFFLINE_GENRES.map((g) => {
                const active = freeGenre === g && !freeQuery.trim();
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => {
                      setFreeGenre(g);
                      setFreeQuery('');
                      void loadFreeOfflineMusic(g, '');
                    }}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-white text-black'
                        : 'bg-zinc-900 text-zinc-400 hover:text-white border border-white/[0.06]'
                    }`}
                  >
                    {g}
                  </button>
                );
              })}
            </div>
          </div>

          {freeLoading ? (
            <div className="py-16 flex flex-col items-center gap-3 text-zinc-400">
              <Loader2 className="w-6 h-6 animate-spin text-white" />
              <p className="text-xs">Loading free offline-downloadable tracks...</p>
            </div>
          ) : freeTracks.length === 0 ? (
            <div className="rounded-3xl zyro-card p-8 text-center space-y-2">
              <p className="text-sm text-zinc-200 font-medium">No free tracks found</p>
              <p className="text-xs text-zinc-500">Try another keyword or genre filter above.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
              {freeTracks.map((track, idx) => {
                const active = currentTrack?.id === track.id;
                const saved = isDownloaded(track.id);
                const busy = Boolean(downloadingIds[track.id]);
                return (
                  <div
                    key={track.id}
                    className={`flex items-center gap-3 p-2.5 rounded-2xl transition-colors ${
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
                      aria-label={saved ? 'Saved offline' : `Download ${track.title} offline`}
                      title={saved ? 'Saved offline — tap to manage' : 'Download full audio & lyrics offline'}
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

                    <button
                      type="button"
                      onClick={() => setMenuTrack(track)}
                      aria-label="Track options"
                      className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-400 shrink-0"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : selectedGenre !== 'All' ? (
        genreLoading ? (
          <div className="py-16 flex flex-col items-center gap-3 text-zinc-400">
            <Loader2 className="w-6 h-6 animate-spin text-white" />
            <p className="text-xs">Loading {selectedGenre} music...</p>
          </div>
        ) : genreResults ? (
          <div className="space-y-7">
            {genreResults.songs.length > 0 && (
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold tracking-[0.14em] text-zinc-300 uppercase">
                    Top {selectedGenre} Tracks
                  </h2>
                  <button
                    type="button"
                    onClick={() => playQueue(genreResults.songs, 0, `${selectedGenre} Mix`)}
                    className="text-xs text-zinc-400 hover:text-white"
                  >
                    Play all
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                  {genreResults.songs.slice(0, 10).map((track, idx) => {
                    const active = currentTrack?.id === track.id;
                    return (
                      <div
                        key={track.id}
                        className="flex items-center gap-3 p-2 rounded-2xl hover:bg-white/[0.05]"
                      >
                        <button
                          type="button"
                          onClick={() => playQueue(genreResults.songs, idx, `${selectedGenre} Mix`)}
                          className="flex items-center gap-3 min-w-0 flex-1 text-left"
                        >
                          <ArtworkImage
                            src={track.artwork}
                            alt={track.title}
                            isPlaying={active && isPlaying}
                            className="w-12 h-12 rounded-xl"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-white truncate">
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
                          aria-label="Track menu"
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

            {genreResults.playlists.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-sm font-semibold tracking-[0.14em] text-zinc-300 uppercase">
                  Curated {selectedGenre} Playlists
                </h2>
                <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
                  {genreResults.playlists.map((pl) => (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => navigate({ kind: 'playlist', playlistId: pl.id })}
                      className="w-40 shrink-0 text-left group"
                    >
                      <ArtworkImage
                        src={pl.artwork}
                        alt={pl.title}
                        className="w-40 h-40 rounded-2xl border border-white/[0.08] group-hover:scale-[1.02] transition-transform"
                      />
                      <p className="text-sm font-semibold text-white truncate mt-2">{pl.title}</p>
                      <p className="text-xs text-zinc-400 truncate mt-0.5">{pl.author}</p>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {genreResults.artists.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-sm font-semibold tracking-[0.14em] text-zinc-300 uppercase">
                  Popular {selectedGenre} Artists
                </h2>
                <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
                  {genreResults.artists.map((art) => (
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
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        ) : null
      ) : loading ? (
        <div className="space-y-6">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="space-y-3">
              <div className="h-4 w-40 rounded bg-zinc-900 animate-pulse" />
              <div className="flex gap-4 overflow-hidden">
                {Array.from({ length: 4 }).map((__, j) => (
                  <div key={j} className="w-40 h-48 rounded-2xl bg-zinc-900/70 animate-pulse shrink-0" />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="rounded-3xl zyro-card p-6 text-center space-y-3">
          <p className="text-sm text-zinc-300">{error}</p>
          <button
            type="button"
            onClick={loadExplore}
            className="px-5 py-2 rounded-full bg-white text-black text-xs font-semibold"
          >
            Try Again
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {shelves.map((shelf) => {
            const tracks = shelf.items
              .map((i) => i.track)
              .filter((t): t is Track => Boolean(t));

            return (
              <section key={shelf.id} className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold tracking-[0.14em] text-zinc-300 uppercase">
                    {shelf.title}
                  </h2>
                  {tracks.length > 0 && (
                    <button
                      type="button"
                      onClick={() => playQueue(tracks, 0, shelf.title)}
                      className="text-xs text-zinc-400 hover:text-white inline-flex items-center gap-1"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      Play all
                    </button>
                  )}
                </div>

                {shelf.kind === 'tracks' ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                    {tracks.slice(0, 10).map((track, idx) => {
                      const active = currentTrack?.id === track.id;
                      return (
                        <div
                          key={`${shelf.id}-${track.id}`}
                          className="flex items-center gap-3 p-2 rounded-2xl hover:bg-white/[0.05] transition-colors"
                        >
                          <button
                            type="button"
                            onClick={() => playQueue(tracks, idx, shelf.title)}
                            className="flex items-center gap-3 min-w-0 flex-1 text-left"
                          >
                            <span className="w-5 text-center font-mono text-xs text-zinc-500 tabular-nums shrink-0">
                              {idx + 1}
                            </span>
                            <ArtworkImage
                              src={track.artwork}
                              alt={track.title}
                              isPlaying={active && isPlaying}
                              className="w-12 h-12 rounded-xl"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-white truncate">
                                {track.title}
                              </p>
                              <p className="text-xs text-zinc-400 truncate mt-0.5">
                                {track.artist}
                              </p>
                            </div>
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
                ) : (
                  <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
                    {shelf.items.map((item, idx) => {
                      if (item.album) {
                        const alb = item.album;
                        return (
                          <button
                            key={`${alb.id}-${idx}`}
                            type="button"
                            onClick={() => {
                              recordRecentAlbum(alb);
                              navigate({ kind: 'album', albumId: alb.id });
                            }}
                            className="w-40 sm:w-44 shrink-0 text-left group"
                          >
                            <ArtworkImage
                              src={alb.artwork}
                              alt={alb.title}
                              fallbackKind="album"
                              className="w-40 h-40 sm:w-44 sm:h-44 rounded-2xl border border-white/[0.08] group-hover:scale-[1.02] transition-transform"
                            />
                            <p className="text-sm font-semibold text-white truncate mt-2.5">
                              {alb.title}
                            </p>
                            <p className="text-xs text-zinc-400 truncate mt-0.5">
                              {alb.artist}
                              {alb.year ? ` · ${alb.year}` : ''}
                            </p>
                          </button>
                        );
                      }
                      if (item.playlist) {
                        const pl = item.playlist;
                        return (
                          <button
                            key={`${pl.id}-${idx}`}
                            type="button"
                            onClick={() => navigate({ kind: 'playlist', playlistId: pl.id })}
                            className="w-40 sm:w-44 shrink-0 text-left group"
                          >
                            <ArtworkImage
                              src={pl.artwork}
                              alt={pl.title}
                              className="w-40 h-40 sm:w-44 sm:h-44 rounded-2xl border border-white/[0.08] group-hover:scale-[1.02] transition-transform"
                            />
                            <p className="text-sm font-semibold text-white truncate mt-2.5">
                              {pl.title}
                            </p>
                            <p className="text-xs text-zinc-400 truncate mt-0.5">
                              {pl.author || 'Playlist'}
                            </p>
                          </button>
                        );
                      }
                      if (item.artist) {
                        const art = item.artist;
                        return (
                          <button
                            key={`${art.id}-${idx}`}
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
                          </button>
                        );
                      }
                      if (item.track) {
                        const tr = item.track;
                        return (
                          <button
                            key={`${tr.id}-${idx}`}
                            type="button"
                            onClick={() => playQueue([tr], 0, shelf.title)}
                            className="w-40 shrink-0 text-left group"
                          >
                            <ArtworkImage
                              src={tr.artwork}
                              alt={tr.title}
                              className="w-40 h-40 rounded-2xl border border-white/[0.08]"
                            />
                            <p className="text-sm font-semibold text-white truncate mt-2">
                              {tr.title}
                            </p>
                            <p className="text-xs text-zinc-400 truncate mt-0.5">{tr.artist}</p>
                          </button>
                        );
                      }
                      return null;
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
