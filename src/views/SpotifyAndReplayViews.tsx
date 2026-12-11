import {
  Check,
  Copy,
  Disc3,
  Download,
  ExternalLink,
  Heart,
  Loader2,
  LogOut,
  Play,
  Sparkles,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArtworkImage } from '../components/ArtworkImage';
import { useZyro } from '../context/ZyroContext';
import { zyroApi } from '../lib/api';
import { isTrustedOAuthOrigin } from '../lib/format';
import type { SpotifyPlaylistItem, SpotifyProfile } from '../types/music';

export function SpotifyConnectView() {
  const { createPlaylist, navigate, showToast } = useZyro();

  const [statusLoading, setStatusLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [configured, setConfigured] = useState(false);
  const [redirectUri, setRedirectUri] = useState(`${window.location.origin}/auth/callback`);
  const [profile, setProfile] = useState<SpotifyProfile | undefined>(undefined);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [playlists, setPlaylists] = useState<SpotifyPlaylistItem[]>([]);
  const [loadingPlaylists, setLoadingPlaylists] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [importSummary, setImportSummary] = useState<string | null>(null);

  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const loadPlaylists = useCallback(async () => {
    setLoadingPlaylists(true);
    try {
      const { playlists: list } = await zyroApi.getSpotifyPlaylists();
      setPlaylists(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Spotify playlists.');
    } finally {
      setLoadingPlaylists(false);
    }
  }, []);

  const checkStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const st = await zyroApi.getSpotifyStatus();
      setConnected(st.connected);
      setConfigured(st.configured);
      if (st.redirectUri) setRedirectUri(st.redirectUri);
      setProfile(st.profile);
      if (st.connected) {
        loadPlaylists();
      }
    } catch {
      setConnected(false);
    } finally {
      setStatusLoading(false);
    }
  }, [loadPlaylists]);

  useEffect(() => {
    checkStatus();
  }, [checkStatus]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (popupRef.current && event.source !== popupRef.current) return;
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setError(null);
        showToast('Spotify connected');
        checkStatus();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setError(event.data.error || 'Spotify authorization failed.');
      }
    };
    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [checkStatus, showToast, stopPolling]);

  const handleConnect = async () => {
    setError(null);
    setConnecting(true);
    try {
      const { url } = await zyroApi.getSpotifyAuthUrl();
      const popup = window.open(url, 'oauth_popup', 'width=560,height=700');
      if (!popup) {
        setConnecting(false);
        setError('Popup was blocked. Please allow popups for this site to connect Spotify.');
        return;
      }
      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        try {
          const st = await zyroApi.getSpotifyStatus();
          if (st.connected) checkStatus();
        } catch {
          // ignore
        }
      }, 500);
    } catch (err) {
      setConnecting(false);
      setError(err instanceof Error ? err.message : 'Unable to start Spotify OAuth.');
    }
  };

  const handleDisconnect = async () => {
    try {
      await zyroApi.logoutSpotify();
      setConnected(false);
      setProfile(undefined);
      setPlaylists([]);
      showToast('Disconnected Spotify');
    } catch {
      setError('Failed to disconnect Spotify session.');
    }
  };

  const handleImport = async (pl: SpotifyPlaylistItem) => {
    setImportingId(pl.id);
    setError(null);
    setImportSummary(null);
    try {
      const result = await zyroApi.importSpotifyPlaylist(pl.id, pl.name);
      if (result.tracks.length === 0) {
        setError(`No playable matches found for "${pl.name}".`);
        return;
      }
      const created = createPlaylist(
        pl.isLikedSongs ? 'Spotify Liked Songs' : pl.name,
        `Imported from Spotify (${result.matchedCount}/${result.totalFound} tracks matched for playback)`,
        result.tracks,
        'spotify',
      );
      setImportSummary(
        `Imported "${created.name}" — matched ${result.matchedCount} of ${result.totalFound} tracks to playable sources.`,
      );
      navigate({ kind: 'playlist', playlistId: created.id, isUser: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import playlist.');
    } finally {
      setImportingId(null);
    }
  };

  return (
    <div className="space-y-6 pb-8 max-w-2xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Spotify Import</h1>
        <p className="text-xs text-zinc-400 mt-1">
          Official Spotify Web API OAuth 2.0 integration. Import your playlists and Liked Songs,
          then automatically match tracks to playable YouTube Music sources inside ZYRO.
        </p>
      </div>

      {statusLoading ? (
        <div className="py-16 flex flex-col items-center gap-3 text-zinc-400">
          <Loader2 className="w-6 h-6 animate-spin text-white" />
          <p className="text-xs">Checking Spotify connection...</p>
        </div>
      ) : (
        <>
          <div className="rounded-3xl zyro-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-white/10 flex items-center justify-center shrink-0">
                  <Disc3 className="w-6 h-6 text-white" />
                </div>
                <div className="min-w-0">
                  <p className="text-base font-bold text-white truncate">
                    {connected ? profile?.displayName || 'Spotify Connected' : 'Spotify Account'}
                  </p>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    {connected
                      ? 'Ready to import Playlists & Liked Songs'
                      : configured
                        ? 'OAuth credentials configured — ready to sign in'
                        : 'Requires SPOTIFY_CLIENT_ID & SPOTIFY_CLIENT_SECRET'}
                  </p>
                </div>
              </div>

              {connected ? (
                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="h-10 px-4 rounded-full bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5 shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Disconnect
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleConnect}
                  disabled={connecting}
                  className="h-10 px-5 rounded-full bg-white text-black hover:bg-zinc-200 disabled:opacity-50 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors"
                >
                  {connecting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Connecting...
                    </>
                  ) : (
                    <>
                      <ExternalLink className="w-3.5 h-3.5" />
                      Connect Spotify
                    </>
                  )}
                </button>
              )}
            </div>

            {!connected && (
              <div className="pt-3 border-t border-white/[0.06] space-y-2.5 text-xs text-zinc-400">
                <p className="font-medium text-zinc-300">Callback URL for Spotify Dashboard</p>
                <div className="flex items-center gap-2 bg-black/70 border border-white/10 rounded-xl px-3 py-2">
                  <code className="font-mono text-[11px] text-zinc-200 truncate flex-1">
                    {redirectUri}
                  </code>
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(redirectUri).catch(() => {});
                      showToast('Callback URI copied');
                    }}
                    className="p-1.5 rounded-lg hover:bg-white/10 text-zinc-300 shrink-0"
                    aria-label="Copy callback URI"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-[11px] text-zinc-500 leading-relaxed">
                  Note: Spotify does not permit third-party web apps to stream Spotify audio
                  directly without Spotify&apos;s DRM Web Playback SDK + Premium. ZYRO strictly
                  imports playlist metadata via official OAuth and matches tracks with playable
                  YouTube Music sources.
                </p>
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-2xl bg-zinc-900 border border-white/15 px-4 py-3 text-xs text-zinc-200">
              {error}
            </div>
          )}

          {importSummary && (
            <div className="rounded-2xl bg-zinc-900 border border-white/20 px-4 py-3 flex items-center gap-2 text-xs text-white">
              <Check className="w-4 h-4 shrink-0" />
              <span>{importSummary}</span>
            </div>
          )}

          {connected && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold tracking-[0.14em] text-zinc-300">
                YOUR SPOTIFY LIBRARY
              </h2>
              {loadingPlaylists ? (
                <div className="py-12 flex justify-center">
                  <Loader2 className="w-5 h-5 animate-spin text-white" />
                </div>
              ) : (
                <div className="space-y-2">
                  {playlists.map((pl) => {
                    const busy = importingId === pl.id;
                    return (
                      <div
                        key={pl.id}
                        className="flex items-center gap-3.5 p-3 rounded-2xl zyro-card"
                      >
                        {pl.isLikedSongs ? (
                          <div className="w-12 h-12 rounded-xl bg-white text-black flex items-center justify-center shrink-0">
                            <Heart className="w-5 h-5 fill-black" />
                          </div>
                        ) : (
                          <ArtworkImage
                            src={pl.artwork}
                            alt={pl.name}
                            className="w-12 h-12 rounded-xl"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-white truncate">{pl.name}</p>
                          <p className="text-xs text-zinc-400 truncate mt-0.5">
                            {pl.owner} · {pl.trackCount} tracks
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={busy || Boolean(importingId)}
                          onClick={() => handleImport(pl)}
                          className="h-9 px-4 rounded-full bg-white text-black hover:bg-zinc-200 disabled:opacity-40 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors"
                        >
                          {busy ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              Matching...
                            </>
                          ) : (
                            <>
                              <Download className="w-3.5 h-3.5" />
                              Import
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}

export function ReplayView() {
  const { playCounts, likedSongs, recentlyPlayed, playQueue, navigate } = useZyro();

  const topTracks = useMemo(() => {
    return Object.values(playCounts).sort((a, b) => b.count - a.count);
  }, [playCounts]);

  const totalPlays = useMemo(
    () => topTracks.reduce((sum, item) => sum + item.count, 0),
    [topTracks],
  );

  const topArtists = useMemo(() => {
    const map = new Map<string, { name: string; count: number; artwork: string }>();
    for (const entry of topTracks) {
      const name = entry.track.artist.split(',')[0].trim();
      if (!name) continue;
      const cur = map.get(name.toLowerCase());
      if (cur) cur.count += entry.count;
      else map.set(name.toLowerCase(), { name, count: entry.count, artwork: entry.track.artwork });
    }
    return Array.from(map.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [topTracks]);

  return (
    <div className="space-y-7 pb-8 max-w-2xl mx-auto">
      <div className="rounded-3xl zyro-card p-6 sm:p-8 text-center space-y-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-[0.18em] text-zinc-400">
          <Sparkles className="w-3.5 h-3.5" />
          ZYRO REPLAY &apos;26
        </span>
        <h1 className="text-3xl font-bold tracking-tight text-white">Your Listening Recap</h1>
        <p className="text-xs text-zinc-400 tabular-nums">
          {totalPlays} total plays · {topTracks.length} unique tracks · {likedSongs.length} liked
        </p>

        {topTracks.length > 0 && (
          <div className="pt-2">
            <button
              type="button"
              onClick={() =>
                playQueue(
                  topTracks.map((t) => t.track),
                  0,
                  "Replay '26 Mix",
                )
              }
              className="h-11 px-6 rounded-full bg-white text-black text-xs font-semibold inline-flex items-center gap-2 hover:bg-zinc-200 transition-colors"
            >
              <Play className="w-4 h-4 fill-black" />
              Play Your Replay Mix
            </button>
          </div>
        )}
      </div>

      {topTracks.length === 0 ? (
        <div className="rounded-3xl zyro-card p-8 text-center space-y-3">
          <p className="text-sm font-medium text-white">Start listening to build your Replay</p>
          <p className="text-xs text-zinc-500">
            Every track you stream or play from local audio is counted automatically here.
          </p>
          <button
            type="button"
            onClick={() => navigate({ kind: 'tab', tab: 'search' })}
            className="px-5 py-2.5 rounded-full bg-white text-black text-xs font-semibold"
          >
            Search Music
          </button>
        </div>
      ) : (
        <>
          {topArtists.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold tracking-[0.14em] text-zinc-300">
                TOP ARTISTS
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {topArtists.map((art, idx) => (
                  <div
                    key={art.name}
                    className="rounded-2xl zyro-card p-3.5 flex items-center gap-3"
                  >
                    <span className="font-mono text-xs text-zinc-500 tabular-nums">
                      0{idx + 1}
                    </span>
                    <ArtworkImage
                      src={art.artwork}
                      alt={art.name}
                      className="w-10 h-10 rounded-full"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-white truncate">{art.name}</p>
                      <p className="text-[11px] text-zinc-400 tabular-nums">
                        {art.count} {art.count === 1 ? 'play' : 'plays'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="space-y-3">
            <h2 className="text-sm font-semibold tracking-[0.14em] text-zinc-300">
              MOST PLAYED TRACKS
            </h2>
            <div className="space-y-1">
              {topTracks.slice(0, 15).map(({ track, count }, idx) => (
                <button
                  key={track.id}
                  type="button"
                  onClick={() =>
                    playQueue(
                      topTracks.map((t) => t.track),
                      idx,
                      "Replay '26 Mix",
                    )
                  }
                  className="w-full flex items-center gap-3.5 p-2.5 rounded-2xl hover:bg-white/[0.05] text-left transition-colors"
                >
                  <span className="w-6 text-center font-mono text-xs text-zinc-500 tabular-nums">
                    {idx + 1}
                  </span>
                  <ArtworkImage
                    src={track.artwork}
                    alt={track.title}
                    className="w-11 h-11 rounded-xl"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-white truncate">{track.title}</p>
                    <p className="text-xs text-zinc-400 truncate mt-0.5">{track.artist}</p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-zinc-400 shrink-0">
                    {count} {count === 1 ? 'play' : 'plays'}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </>
      )}

      {recentlyPlayed.length > 0 && (
        <p className="text-center text-xs text-zinc-600">
          Replay stats are stored privately in your browser.
        </p>
      )}
    </div>
  );
}
