import 'dotenv/config';
import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import { Readable } from 'node:stream';
import type { ReadableStream as NodeWebReadableStream } from 'node:stream/web';
import cookieParser from 'cookie-parser';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import {
  fetchFreeTrackAudioResponse,
  getTrendingFreeMusic,
  isValidFreeTrackId,
  searchFreeMusic,
} from './server/freeMusicService.ts';
import { fetchLyrics } from './server/lyricsService.ts';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteSpotifySession,
  getRedirectUri,
  getSpotifySession,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
  saveSpotifySession,
} from './server/oauthHelpers.ts';
import { attachPartyWebSocketServer } from './server/partyHub.ts';
import {
  getRadioByGenre,
  getTopRadioStations,
  searchRadioStations,
} from './server/radioService.ts';
import {
  getAlbumDetail,
  getArtistDetail,
  getExploreFeed,
  getHomeFeed,
  getPlaylistDetail,
  getSearchSuggestions,
  getUpNextTracks,
  matchTrackOnYouTubeMusic,
  searchYouTubeMusic,
} from './server/ytMusic.ts';

const SPOTIFY_AUTHORIZE_URL = 'https://accounts.spotify.com/authorize';
const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token';
const SPOTIFY_SCOPES = [
  'user-read-private',
  'user-library-read',
  'playlist-read-private',
  'playlist-read-collaborative',
].join(' ');

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

// ============================================================
// Spotify OAuth 2.0 (Official Web API — Popup Flow)
// ============================================================

async function getValidSpotifyAccessToken(sessionId: string | undefined): Promise<string | null> {
  const session = getSpotifySession(sessionId);
  if (!session) return null;
  if (session.tokenExpiresAt > Date.now()) return session.accessToken;
  if (!session.refreshToken) return null;

  const clientId = process.env['SPOTIFY_CLIENT_ID'] || '';
  const clientSecret = process.env['SPOTIFY_CLIENT_SECRET'] || '';
  if (!clientId || !clientSecret) return null;

  try {
    const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    const resp = await fetch(SPOTIFY_TOKEN_URL, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: session.refreshToken,
      }),
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };
    if (!data.access_token || !sessionId) return null;
    saveSpotifySession(
      sessionId,
      data.access_token,
      data.refresh_token || session.refreshToken,
      data.expires_in || 3600,
    );
    return data.access_token;
  } catch {
    return null;
  }
}

app.get('/api/auth/url', (_req, res) => {
  const clientId = process.env['SPOTIFY_CLIENT_ID'];
  const clientSecret = process.env['SPOTIFY_CLIENT_SECRET'];
  if (!clientId || !clientSecret) {
    res.status(400).json({
      error:
        'Spotify OAuth is not configured yet. Add SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET in Settings > Secrets.',
      redirectUri: getRedirectUri('/auth/callback'),
      configured: false,
    });
    return;
  }

  const { state, nonce } = createOAuthState();
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_BASE,
    maxAge: 10 * 60 * 1000,
  });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getRedirectUri('/auth/callback'),
    response_type: 'code',
    scope: SPOTIFY_SCOPES,
    state,
    show_dialog: 'true',
  });
  res.json({ url: `${SPOTIFY_AUTHORIZE_URL}?${params.toString()}` });
});

app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
  const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

  if (error || !code || !consumeOAuthState(state, stateNonce)) {
    res
      .status(400)
      .type('html')
      .send(renderOAuthCallbackHtml(false, error || 'Invalid OAuth state'));
    return;
  }

  try {
    const clientId = process.env['SPOTIFY_CLIENT_ID'] || '';
    const clientSecret = process.env['SPOTIFY_CLIENT_SECRET'] || '';
    const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

    const tokenResp = await fetch(SPOTIFY_TOKEN_URL, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: getRedirectUri('/auth/callback'),
      }),
    });

    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      error?: string;
      error_description?: string;
    };

    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed');
    }

    const sessionId = crypto.randomBytes(32).toString('hex');
    saveSpotifySession(
      sessionId,
      tokenData.access_token,
      tokenData.refresh_token,
      tokenData.expires_in || 3600,
    );

    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.type('html').send(renderOAuthCallbackHtml(true));
  } catch (err) {
    console.error('Spotify OAuth callback error:', err);
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml(false, 'Spotify token exchange failed'));
  }
});

app.get('/api/auth/status', async (req, res) => {
  const configured = Boolean(
    process.env['SPOTIFY_CLIENT_ID'] && process.env['SPOTIFY_CLIENT_SECRET'],
  );
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const token = await getValidSpotifyAccessToken(sid);
  if (!token) {
    res.json({
      connected: false,
      configured,
      redirectUri: getRedirectUri('/auth/callback'),
    });
    return;
  }

  try {
    const profileResp = await fetch('https://api.spotify.com/v1/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!profileResp.ok) {
      res.json({
        connected: false,
        configured,
        redirectUri: getRedirectUri('/auth/callback'),
      });
      return;
    }
    const profile = (await profileResp.json()) as {
      id: string;
      display_name?: string;
      images?: Array<{ url: string }>;
      product?: string;
    };
    res.json({
      connected: true,
      configured,
      redirectUri: getRedirectUri('/auth/callback'),
      profile: {
        id: profile.id,
        displayName: profile.display_name || profile.id,
        image: profile.images?.[0]?.url,
        product: profile.product,
      },
    });
  } catch {
    res.json({
      connected: true,
      configured,
      redirectUri: getRedirectUri('/auth/callback'),
    });
  }
});

app.post('/api/auth/logout', (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  deleteSpotifySession(sid);
  res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
  res.json({ ok: true });
});

app.get('/api/spotify/playlists', async (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const token = await getValidSpotifyAccessToken(sid);
  if (!token) {
    res.status(401).json({ error: 'Spotify account not connected.' });
    return;
  }

  try {
    const [plResp, likedResp] = await Promise.all([
      fetch('https://api.spotify.com/v1/me/playlists?limit=50', {
        headers: { Authorization: `Bearer ${token}` },
      }),
      fetch('https://api.spotify.com/v1/me/tracks?limit=1', {
        headers: { Authorization: `Bearer ${token}` },
      }),
    ]);

    if (!plResp.ok) {
      res.status(plResp.status === 401 ? 401 : 500).json({ error: 'Failed to load Spotify playlists.' });
      return;
    }

    const plData = (await plResp.json()) as {
      items?: Array<{
        id: string;
        name: string;
        description?: string;
        owner?: { display_name?: string };
        tracks?: { total?: number };
        images?: Array<{ url: string }>;
      }>;
    };

    const likedData = likedResp.ok
      ? ((await likedResp.json()) as { total?: number })
      : { total: 0 };

    const items = [
      {
        id: '__liked__',
        name: 'Liked Songs',
        description: 'Your saved Spotify Liked Songs — matched for playback in ZYRO.',
        owner: 'Spotify Library',
        trackCount: likedData.total || 0,
        artwork: '',
        isLikedSongs: true,
      },
      ...(plData.items || []).map((p) => ({
        id: p.id,
        name: p.name,
        description: p.description || '',
        owner: p.owner?.display_name || 'Spotify',
        trackCount: p.tracks?.total || 0,
        artwork: p.images?.[0]?.url || '',
        isLikedSongs: false,
      })),
    ];

    res.json({ playlists: items });
  } catch (err) {
    console.error('Spotify playlists error:', err);
    res.status(500).json({ error: 'Failed to fetch Spotify playlists.' });
  }
});

app.post('/api/spotify/import', async (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const token = await getValidSpotifyAccessToken(sid);
  if (!token) {
    res.status(401).json({ error: 'Spotify account not connected.' });
    return;
  }

  const playlistId = typeof req.body?.playlistId === 'string' ? req.body.playlistId.trim() : '';
  const playlistName = typeof req.body?.playlistName === 'string' ? req.body.playlistName.trim() : 'Spotify Import';
  if (!playlistId) {
    res.status(400).json({ error: 'Missing playlistId.' });
    return;
  }

  try {
    const endpoint =
      playlistId === '__liked__'
        ? 'https://api.spotify.com/v1/me/tracks?limit=25'
        : `https://api.spotify.com/v1/playlists/${encodeURIComponent(playlistId)}/tracks?limit=25`;

    const resp = await fetch(endpoint, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!resp.ok) {
      res.status(400).json({ error: 'Unable to read tracks from Spotify playlist.' });
      return;
    }

    const data = (await resp.json()) as {
      items?: Array<{
        track?: {
          name?: string;
          artists?: Array<{ name: string }>;
          album?: { name?: string; images?: Array<{ url: string }> };
          duration_ms?: number;
          external_ids?: { isrc?: string };
        } | null;
      }>;
    };

    const spotifyTracks = (data.items || [])
      .map((i) => i.track)
      .filter((t): t is NonNullable<typeof t> => Boolean(t && t.name));

    const matchedTracks = [];
    let unmatchedCount = 0;

    // Match in small parallel batches to stay fast and respectful of rate limits
    for (let i = 0; i < spotifyTracks.length; i += 4) {
      const batch = spotifyTracks.slice(i, i + 4);
      const results = await Promise.all(
        batch.map(async (st) => {
          const artist = (st.artists || []).map((a) => a.name).join(', ');
          const matched = await matchTrackOnYouTubeMusic(st.name || '', artist);
          if (!matched) return null;
          return {
            ...matched,
            artwork: matched.artwork || st.album?.images?.[0]?.url || '',
            album: matched.album || st.album?.name,
            isrc: st.external_ids?.isrc,
          };
        }),
      );
      for (const r of results) {
        if (r) matchedTracks.push(r);
        else unmatchedCount++;
      }
    }

    res.json({
      playlistName,
      totalFound: spotifyTracks.length,
      matchedCount: matchedTracks.length,
      unmatchedCount,
      tracks: matchedTracks,
    });
  } catch (err) {
    console.error('Spotify import error:', err);
    res.status(500).json({ error: 'Failed to import and match Spotify tracks.' });
  }
});

// ============================================================
// WAVR YouTube Music InnerTube API Routes
// ============================================================

app.get('/api/music/home', async (_req, res) => {
  try {
    const shelves = await getHomeFeed();
    res.json({ shelves });
  } catch (err) {
    console.error('YT Music home error:', err);
    res.status(500).json({ error: 'Could not load YouTube Music home feed.', shelves: [] });
  }
});

app.get('/api/music/explore', async (_req, res) => {
  try {
    const shelves = await getExploreFeed();
    res.json({ shelves });
  } catch (err) {
    console.error('YT Music explore error:', err);
    res.status(500).json({ error: 'Could not load YouTube Music explore feed.', shelves: [] });
  }
});

app.get('/api/music/search', async (req, res) => {
  const q = typeof req.query['q'] === 'string' ? req.query['q'].trim() : '';
  const filterRaw = typeof req.query['filter'] === 'string' ? req.query['filter'] : 'all';
  const filter = (['all', 'songs', 'albums', 'artists', 'playlists'].includes(filterRaw)
    ? filterRaw
    : 'all') as 'all' | 'songs' | 'albums' | 'artists' | 'playlists';

  if (!q) {
    res.json({ query: '', songs: [], albums: [], artists: [], playlists: [] });
    return;
  }
  try {
    const results = await searchYouTubeMusic(q.slice(0, 120), filter);
    res.json(results);
  } catch (err) {
    console.error('YT Music search error:', err);
    res.status(500).json({
      error: 'YouTube Music search failed. Please try again.',
      query: q,
      songs: [],
      albums: [],
      artists: [],
      playlists: [],
    });
  }
});

app.get('/api/music/suggestions', async (req, res) => {
  const q = typeof req.query['q'] === 'string' ? req.query['q'].trim() : '';
  if (!q) {
    res.json({ suggestions: [] });
    return;
  }
  const suggestions = await getSearchSuggestions(q.slice(0, 80));
  res.json({ suggestions });
});

app.get('/api/music/album/:id', async (req, res) => {
  const id = String(req.params.id || '').trim();
  if (!id || id.length > 80) {
    res.status(400).json({ error: 'Invalid album ID.' });
    return;
  }
  try {
    const album = await getAlbumDetail(id);
    res.json(album);
  } catch (err) {
    console.error('YT Music album error:', err);
    res.status(500).json({ error: 'Failed to load album details.' });
  }
});

app.get('/api/music/playlist/:id', async (req, res) => {
  const id = String(req.params.id || '').trim();
  if (!id || id.length > 100) {
    res.status(400).json({ error: 'Invalid playlist ID.' });
    return;
  }
  try {
    const playlist = await getPlaylistDetail(id);
    res.json(playlist);
  } catch (err) {
    console.error('YT Music playlist error:', err);
    res.status(500).json({ error: 'Failed to load playlist details.' });
  }
});

app.get('/api/music/artist/:id', async (req, res) => {
  const id = String(req.params.id || '').trim();
  if (!id || id.length > 80) {
    res.status(400).json({ error: 'Invalid artist ID.' });
    return;
  }
  try {
    const artist = await getArtistDetail(id);
    res.json(artist);
  } catch (err) {
    console.error('YT Music artist error:', err);
    res.status(500).json({ error: 'Failed to load artist details.' });
  }
});

app.get('/api/music/upnext/:videoId', async (req, res) => {
  const videoId = String(req.params.videoId || '').trim();
  if (!/^[a-zA-Z0-9_-]{8,16}$/.test(videoId)) {
    res.status(400).json({ error: 'Invalid video ID.' });
    return;
  }
  try {
    const tracks = await getUpNextTracks(videoId);
    res.json({ tracks });
  } catch (err) {
    console.error('YT Music upnext error:', err);
    res.status(500).json({ error: 'Failed to load radio queue.', tracks: [] });
  }
});

// ============================================================
// WAVR Lyrics Route (LRCLIB)
// ============================================================

app.get('/api/lyrics', async (req, res) => {
  const title = typeof req.query['title'] === 'string' ? req.query['title'].trim() : '';
  const artist = typeof req.query['artist'] === 'string' ? req.query['artist'].trim() : '';
  const album = typeof req.query['album'] === 'string' ? req.query['album'].trim() : undefined;
  const durationSec = req.query['duration'] ? Number(req.query['duration']) : undefined;

  if (!title) {
    res.status(400).json({ error: 'Missing track title.' });
    return;
  }

  try {
    const payload = await fetchLyrics({
      title: title.slice(0, 140),
      artist: artist.slice(0, 140),
      album: album?.slice(0, 140),
      durationSec: Number.isFinite(durationSec) ? durationSec : undefined,
    });
    res.json(payload);
  } catch (err) {
    console.error('Lyrics fetch error:', err);
    res.json({ source: 'none', synced: false, lines: [], plainText: '' });
  }
});

// ============================================================
// Live Radio Directory Routes (Radio Browser API)
// ============================================================

app.get('/api/radio/stations', async (req, res) => {
  const genre = typeof req.query['genre'] === 'string' ? req.query['genre'].trim() : '';
  const q = typeof req.query['q'] === 'string' ? req.query['q'].trim() : '';
  try {
    const stations = q
      ? await searchRadioStations(q, 24)
      : genre
        ? await getRadioByGenre(genre, 24)
        : await getTopRadioStations(24);
    res.json({ stations });
  } catch (err) {
    console.error('Radio stations error:', err);
    res.status(500).json({ error: 'Failed to load live radio stations.', stations: [] });
  }
});

// ============================================================
// Free Offline Music Routes (Open-Licensed Indie / Audius)
// ============================================================

app.get('/api/free-music/trending', async (req, res) => {
  const genre = typeof req.query['genre'] === 'string' ? req.query['genre'].trim() : undefined;
  try {
    const tracks = await getTrendingFreeMusic(genre, 24);
    res.json({ tracks });
  } catch (err) {
    console.error('Free music trending error:', err);
    res.status(502).json({ error: 'Unable to load free offline music catalog.', tracks: [] });
  }
});

app.get('/api/free-music/search', async (req, res) => {
  const q = typeof req.query['q'] === 'string' ? req.query['q'].trim() : '';
  try {
    const tracks = await searchFreeMusic(q, 24);
    res.json({ tracks });
  } catch (err) {
    console.error('Free music search error:', err);
    res.status(502).json({ error: 'Unable to search free offline music.', tracks: [] });
  }
});

app.get('/api/free-music/stream/:trackId', async (req, res) => {
  const trackId = String(req.params['trackId'] || '').trim();
  if (!isValidFreeTrackId(trackId)) {
    res.status(400).json({ error: 'Invalid track ID.' });
    return;
  }

  try {
    const rangeHeader = typeof req.headers.range === 'string' ? req.headers.range : undefined;
    const upstream = await fetchFreeTrackAudioResponse(trackId, rangeHeader);

    res.status(upstream.status);
    res.setHeader('Content-Type', upstream.contentType);
    if (upstream.contentLength) res.setHeader('Content-Length', upstream.contentLength);
    if (upstream.contentRange) res.setHeader('Content-Range', upstream.contentRange);
    if (upstream.acceptRanges) res.setHeader('Accept-Ranges', upstream.acceptRanges);
    res.setHeader('Cache-Control', 'public, max-age=3600');

    const nodeStream = Readable.fromWeb(upstream.body as unknown as NodeWebReadableStream);
    nodeStream.on('error', () => {
      if (!res.headersSent) res.status(502).end();
      else res.end();
    });
    res.on('close', () => {
      nodeStream.destroy();
    });
    nodeStream.pipe(res);
  } catch (err) {
    console.error('Free music stream error:', err);
    if (!res.headersSent) {
      res.status(502).json({ error: 'Audio stream unavailable for this track.' });
    }
  }
});

// ============================================================
// Listen Together Time Reference (WAVR NTP sync bootstrap)
// ============================================================

app.get('/api/party/time', (_req, res) => {
  res.json({ serverMs: Date.now() });
});

// ============================================================
// Start HTTP + WebSocket + Vite/Static Server on Port 3000
// ============================================================

async function startServer() {
  const port = Number(process.env['PORT'] || 3000);
  const httpServer = http.createServer(app);
  attachPartyWebSocketServer(httpServer);

  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env['DISABLE_HMR'] === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`ZYRO server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
