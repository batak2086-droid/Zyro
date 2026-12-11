import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { resolveApiUrl, zyroApi } from '../lib/api';
import { ZyroAudioEngine } from '../lib/audioEngine';
import { parseUserLyricsInput } from '../lib/format';
import {
  deleteLocalTrack,
  getLocalAudioBlob,
  importLocalAudioFiles,
  loadSavedLocalTracks,
} from '../lib/localAudioStore';
import {
  type OfflineDownloadEntry,
  attachOfflineAudioToDownload,
  getOfflineAudioBlob,
  loadAllOfflineDownloads,
  removeOfflineDownload,
  saveTrackOffline,
} from '../lib/offlineStore';
import type {
  AlbumSummary,
  LyricsPayload,
  PartyRoomState,
  RadioStation,
  Track,
  UserPlaylist,
} from '../types/music';

export type RepeatMode = 'off' | 'all' | 'one';
export type NavTab = 'home' | 'library' | 'radio' | 'explore' | 'search';

export type RouteView =
  | { kind: 'tab'; tab: NavTab }
  | { kind: 'album'; albumId: string }
  | { kind: 'playlist'; playlistId: string; isUser?: boolean }
  | { kind: 'artist'; artistId: string }
  | { kind: 'listen_together' }
  | { kind: 'replay' }
  | { kind: 'spotify' };

interface PersistedLibrary {
  likedSongs: Track[];
  recentlyPlayed: Track[];
  recentAlbums: AlbumSummary[];
  recentStations: RadioStation[];
  playlists: UserPlaylist[];
  searchHistory: string[];
  customLyrics: Record<string, string>;
  playCounts: Record<string, { track: Track; count: number; lastPlayedAt: number }>;
  profileName: string;
  volume: number;
  shuffle: boolean;
  repeat: RepeatMode;
  lastTrack: Track | null;
  lastQueue: Track[];
  lastQueueIndex: number;
  lastPosition: number;
}

const STORAGE_KEY = 'zyro_state_v1';

const DEFAULT_PERSISTED: PersistedLibrary = {
  likedSongs: [],
  recentlyPlayed: [],
  recentAlbums: [],
  recentStations: [],
  playlists: [],
  searchHistory: [],
  customLyrics: {},
  playCounts: {},
  profileName: 'ZYRO Listener',
  volume: 0.85,
  shuffle: false,
  repeat: 'off',
  lastTrack: null,
  lastQueue: [],
  lastQueueIndex: -1,
  lastPosition: 0,
};

function readPersisted(): PersistedLibrary {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PERSISTED;
    const parsed = JSON.parse(raw) as Partial<PersistedLibrary>;
    return {
      ...DEFAULT_PERSISTED,
      ...parsed,
    };
  } catch {
    return DEFAULT_PERSISTED;
  }
}

export interface AudioOutputDevice {
  deviceId: string;
  label: string;
}

interface ZyroContextValue {
  // Navigation
  route: RouteView;
  activeTab: NavTab;
  navigate: (next: RouteView) => void;
  goBack: () => void;
  canGoBack: boolean;

  // Player modal sheets
  playerOpen: boolean;
  setPlayerOpen: (open: boolean) => void;
  lyricsOpen: boolean;
  setLyricsOpen: (open: boolean) => void;
  queueOpen: boolean;
  setQueueOpen: (open: boolean) => void;
  lockScreenOpen: boolean;
  setLockScreenOpen: (open: boolean) => void;
  menuTrack: Track | null;
  setMenuTrack: (track: Track | null) => void;
  downloadSheetTrack: Track | null;
  setDownloadSheetTrack: (track: Track | null) => void;

  // Offline Downloads (Audio + Synced Lyrics)
  isOnline: boolean;
  offlineDownloads: OfflineDownloadEntry[];
  offlinePlayableTracks: Track[];
  downloadingIds: Record<string, boolean>;
  isDownloaded: (trackId: string) => boolean;
  getOfflineDownload: (trackId: string) => OfflineDownloadEntry | undefined;
  downloadTrack: (track: Track) => Promise<OfflineDownloadEntry | null>;
  attachAudioToDownload: (trackId: string, file: File) => Promise<void>;
  importAndSaveOfflineFiles: (files: FileList | File[]) => Promise<OfflineDownloadEntry[]>;
  playAllOffline: () => void;
  removeDownload: (trackId: string) => Promise<void>;
  requestedLibrarySection: string | null;
  clearRequestedLibrarySection: () => void;
  openDownloadsView: () => void;
  requestedExploreSection: string | null;
  clearRequestedExploreSection: () => void;
  openFreeMusicView: () => void;

  // Playback state
  currentTrack: Track | null;
  isPlaying: boolean;
  isBuffering: boolean;
  playbackError: string | null;
  clearPlaybackError: () => void;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  playContextLabel: string;
  queue: Track[];
  queueIndex: number;
  audioDevices: AudioOutputDevice[];
  selectedDeviceId: string;
  selectedDeviceLabel: string;
  selectAudioDevice: (deviceId: string) => Promise<void>;

  // Playback actions
  playTrack: (track: Track, contextLabel?: string) => void;
  playQueue: (tracks: Track[], startIndex?: number, contextLabel?: string) => void;
  playRadioStation: (station: RadioStation) => void;
  togglePlayPause: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  seekTo: (seconds: number) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  addToQueue: (track: Track) => void;
  playNextInQueue: (track: Track) => void;
  removeFromQueue: (index: number) => void;
  moveQueueItem: (from: number, to: number) => void;
  clearQueue: () => void;
  startSongRadio: (track: Track) => Promise<void>;

  // Lyrics
  lyrics: LyricsPayload | null;
  lyricsLoading: boolean;
  saveCustomLyrics: (trackId: string, rawText: string) => void;
  clearCustomLyrics: (trackId: string) => void;

  // Library & Playlists
  likedSongs: Track[];
  isLiked: (trackId: string) => boolean;
  toggleLike: (track: Track) => void;
  recentlyPlayed: Track[];
  recentAlbums: AlbumSummary[];
  recordRecentAlbum: (album: AlbumSummary) => void;
  recentStations: RadioStation[];
  playlists: UserPlaylist[];
  createPlaylist: (name: string, description?: string, initialTracks?: Track[], source?: 'user' | 'spotify') => UserPlaylist;
  updatePlaylist: (id: string, patch: { name?: string; description?: string }) => void;
  deletePlaylist: (id: string) => void;
  addTrackToPlaylist: (playlistId: string, track: Track) => void;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => void;
  localTracks: Track[];
  importLocalFiles: (files: FileList | File[]) => Promise<Track[]>;
  removeLocalTrack: (id: string) => Promise<void>;
  searchHistory: string[];
  addSearchHistory: (query: string) => void;
  removeSearchHistory: (query: string) => void;
  clearSearchHistory: () => void;
  playCounts: Record<string, { track: Track; count: number; lastPlayedAt: number }>;
  profileName: string;
  setProfileName: (name: string) => void;

  // Listen Together (real WebSocket NTP anchor sync)
  partyRoom: PartyRoomState | null;
  partyClientId: string | null;
  partyConnected: boolean;
  partyRttMs: number | null;
  partyError: string | null;
  clearPartyError: () => void;
  createParty: (displayName: string) => void;
  joinParty: (code: string, displayName: string) => void;
  leaveParty: () => void;
  updatePartySettings: (patch: { maxCapacity?: number; hostOnlyControl?: boolean }) => void;
  kickPartyMember: (memberId: string) => void;

  // Toast feedback
  toast: string | null;
  showToast: (message: string) => void;
}

const ZyroContext = createContext<ZyroContextValue | null>(null);

export function ZyroProvider({ children }: { children: React.ReactNode }) {
  const initial = useMemo(() => readPersisted(), []);

  // Navigation stack
  const [history, setHistory] = useState<RouteView[]>([{ kind: 'tab', tab: 'home' }]);
  const route = history[history.length - 1];
  const activeTab: NavTab = useMemo(() => {
    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i].kind === 'tab') {
        return (history[i] as { kind: 'tab'; tab: NavTab }).tab;
      }
    }
    return 'home';
  }, [history]);

  const navigate = useCallback((next: RouteView) => {
    setHistory((prev) => {
      if (next.kind === 'tab') {
        return [next];
      }
      return [...prev.slice(-15), next];
    });
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const goBack = useCallback(() => {
    setHistory((prev) => (prev.length > 1 ? prev.slice(0, -1) : [{ kind: 'tab', tab: 'home' }]));
  }, []);

  // Overlays
  const [playerOpen, setPlayerOpen] = useState(false);
  const [lyricsOpen, setLyricsOpen] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [lockScreenOpen, setLockScreenOpen] = useState(false);
  const [menuTrack, setMenuTrack] = useState<Track | null>(null);
  const [downloadSheetTrack, setDownloadSheetTrack] = useState<Track | null>(null);

  // Offline Downloads state
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [offlineDownloads, setOfflineDownloads] = useState<OfflineDownloadEntry[]>([]);
  const [downloadingIds, setDownloadingIds] = useState<Record<string, boolean>>({});
  const [requestedLibrarySection, setRequestedLibrarySection] = useState<string | null>(null);
  const [requestedExploreSection, setRequestedExploreSection] = useState<string | null>(null);
  const offlineDownloadsRef = useRef<OfflineDownloadEntry[]>([]);
  useEffect(() => {
    offlineDownloadsRef.current = offlineDownloads;
  }, [offlineDownloads]);

  const openDownloadsView = useCallback(() => {
    setRequestedLibrarySection('downloads');
    navigate({ kind: 'tab', tab: 'library' });
  }, [navigate]);

  const clearRequestedLibrarySection = useCallback(() => {
    setRequestedLibrarySection(null);
  }, []);

  const openFreeMusicView = useCallback(() => {
    setRequestedExploreSection('Free Offline');
    navigate({ kind: 'tab', tab: 'explore' });
  }, [navigate]);

  const clearRequestedExploreSection = useCallback(() => {
    setRequestedExploreSection(null);
  }, []);

  // Toast
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Persisted library state
  const [likedSongs, setLikedSongs] = useState<Track[]>(initial.likedSongs);
  const [recentlyPlayed, setRecentlyPlayed] = useState<Track[]>(initial.recentlyPlayed);
  const [recentAlbums, setRecentAlbums] = useState<AlbumSummary[]>(initial.recentAlbums);
  const [recentStations, setRecentStations] = useState<RadioStation[]>(initial.recentStations);
  const [playlists, setPlaylists] = useState<UserPlaylist[]>(initial.playlists);
  const [localTracks, setLocalTracks] = useState<Track[]>([]);
  const localTracksRef = useRef<Track[]>([]);
  useEffect(() => {
    localTracksRef.current = localTracks;
  }, [localTracks]);
  const [searchHistory, setSearchHistory] = useState<string[]>(initial.searchHistory);
  const [customLyrics, setCustomLyrics] = useState<Record<string, string>>(initial.customLyrics);
  const [playCounts, setPlayCounts] = useState(initial.playCounts);
  const [profileName, setProfileName] = useState(initial.profileName);

  // Playback state
  const [currentTrack, setCurrentTrack] = useState<Track | null>(initial.lastTrack);
  const [queue, setQueue] = useState<Track[]>(initial.lastQueue);
  const [queueIndex, setQueueIndex] = useState<number>(initial.lastQueueIndex);
  const [playContextLabel, setPlayContextLabel] = useState<string>('Playing from ZYRO');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState<number>(initial.lastPosition);
  const [duration, setDuration] = useState<number>(initial.lastTrack?.durationSec || 0);
  const [volume, setVolumeState] = useState<number>(initial.volume);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState<boolean>(initial.shuffle);
  const [repeat, setRepeat] = useState<RepeatMode>(initial.repeat);

  // Audio output devices
  const [audioDevices, setAudioDevices] = useState<AudioOutputDevice[]>([
    { deviceId: 'default', label: 'System Output' },
  ]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('default');

  // Lyrics state
  const [lyrics, setLyrics] = useState<LyricsPayload | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);

  // Listen Together WebSocket state
  const [partyRoom, setPartyRoom] = useState<PartyRoomState | null>(null);
  const [partyClientId, setPartyClientId] = useState<string | null>(null);
  const [partyConnected, setPartyConnected] = useState(false);
  const [partyRttMs, setPartyRttMs] = useState<number | null>(null);
  const [partyError, setPartyError] = useState<string | null>(null);

  const engineRef = useRef<ZyroAudioEngine | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const clockOffsetRef = useRef<number>(0);
  const bestRttRef = useRef<number>(Infinity);
  const isRemoteSyncRef = useRef<boolean>(false);
  const partyRoomRef = useRef<PartyRoomState | null>(null);
  const partyClientIdRef = useRef<string | null>(null);
  const currentTrackRef = useRef<Track | null>(currentTrack);
  const currentTimeRef = useRef<number>(currentTime);
  const isPlayingRef = useRef<boolean>(isPlaying);
  const queueRef = useRef<Track[]>(queue);
  const queueIndexRef = useRef<number>(queueIndex);
  const shuffleRef = useRef<boolean>(shuffle);
  const repeatRef = useRef<RepeatMode>(repeat);
  const trackLoadedInEngineRef = useRef<string | null>(null);

  useEffect(() => {
    partyRoomRef.current = partyRoom;
  }, [partyRoom]);
  useEffect(() => {
    partyClientIdRef.current = partyClientId;
  }, [partyClientId]);
  useEffect(() => {
    currentTrackRef.current = currentTrack;
  }, [currentTrack]);
  useEffect(() => {
    currentTimeRef.current = currentTime;
  }, [currentTime]);
  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);
  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);
  useEffect(() => {
    queueIndexRef.current = queueIndex;
  }, [queueIndex]);
  useEffect(() => {
    shuffleRef.current = shuffle;
  }, [shuffle]);
  useEffect(() => {
    repeatRef.current = repeat;
  }, [repeat]);

  // Load saved local files and offline downloads from IndexedDB on mount
  // and re-hydrate persisted currentTrack / queue with live offline blob: URLs
  useEffect(() => {
    let active = true;
    Promise.all([loadSavedLocalTracks(), loadAllOfflineDownloads()]).then(([locals, downloads]) => {
      if (!active) return;
      setLocalTracks(locals);
      setOfflineDownloads(downloads);

      const resolveHydrated = (t: Track): Track => {
        const off = downloads.find((d) => d.id === t.id);
        if (off && off.hasOfflineAudio && off.audioStreamUrl) return off.track;
        const loc = locals.find((l) => l.id === t.id);
        if (loc && loc.streamUrl) return loc;
        if (off?.offlineArtworkUrl) return { ...t, artwork: off.offlineArtworkUrl };
        return t;
      };

      setCurrentTrack((prev) => (prev ? resolveHydrated(prev) : prev));
      setQueue((prev) => (prev.length > 0 ? prev.map(resolveHydrated) : prev));
    });
    return () => {
      active = false;
    };
  }, []);

  // Track live online/offline status
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Enumerate audio output devices where supported
  useEffect(() => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    const refreshDevices = async () => {
      try {
        const list = await navigator.mediaDevices.enumerateDevices();
        const outputs = list
          .filter((d) => d.kind === 'audiooutput')
          .map((d, idx) => ({
            deviceId: d.deviceId || `out-${idx}`,
            label: d.label || (idx === 0 ? 'System Output' : `Audio Device ${idx + 1}`),
          }));
        if (outputs.length > 0) setAudioDevices(outputs);
      } catch {
        // Fallback to default output
      }
    };
    refreshDevices();
    navigator.mediaDevices.addEventListener?.('devicechange', refreshDevices);
    return () => {
      navigator.mediaDevices.removeEventListener?.('devicechange', refreshDevices);
    };
  }, []);

  // Persist state to localStorage (debounced gently)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        // Strip transient blob: URLs from local tracks before saving JSON
        const stripBlob = (t: Track | null): Track | null => {
          if (!t) return null;
          return t.source === 'local' ? { ...t, streamUrl: undefined } : t;
        };
        const payload: PersistedLibrary = {
          likedSongs: likedSongs.map((t) => stripBlob(t)!),
          recentlyPlayed: recentlyPlayed.slice(0, 40).map((t) => stripBlob(t)!),
          recentAlbums: recentAlbums.slice(0, 20),
          recentStations: recentStations.slice(0, 16),
          playlists: playlists.map((p) => ({
            ...p,
            tracks: p.tracks.map((t) => stripBlob(t)!),
          })),
          searchHistory: searchHistory.slice(0, 16),
          customLyrics,
          playCounts,
          profileName,
          volume,
          shuffle,
          repeat,
          lastTrack: stripBlob(currentTrack),
          lastQueue: queue.map((t) => stripBlob(t)!).slice(0, 50),
          lastQueueIndex: queueIndex,
          lastPosition: Math.floor(currentTime),
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      } catch {
        // Ignore quota errors
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [
    likedSongs,
    recentlyPlayed,
    recentAlbums,
    recentStations,
    playlists,
    searchHistory,
    customLyrics,
    playCounts,
    profileName,
    volume,
    shuffle,
    repeat,
    currentTrack,
    queue,
    queueIndex,
    currentTime,
  ]);

  const sendPartySync = useCallback(
    (patch: { track?: Track | null; positionMs?: number; isPlaying?: boolean }) => {
      if (isRemoteSyncRef.current) return;
      const room = partyRoomRef.current;
      const ws = wsRef.current;
      if (!room || !ws || ws.readyState !== WebSocket.OPEN) return;
      if (room.hostOnlyControl && room.hostId !== partyClientIdRef.current) return;
      ws.send(
        JSON.stringify({
          type: 'playback:sync',
          track: patch.track !== undefined ? patch.track : currentTrackRef.current,
          positionMs:
            patch.positionMs !== undefined
              ? Math.round(patch.positionMs)
              : Math.round(currentTimeRef.current * 1000),
          isPlaying: patch.isPlaying !== undefined ? patch.isPlaying : isPlayingRef.current,
        }),
      );
    },
    [],
  );

  const recordTrackPlayed = useCallback((track: Track) => {
    if (track.source === 'radio') return;
    setRecentlyPlayed((prev) => [track, ...prev.filter((t) => t.id !== track.id)].slice(0, 40));
    setPlayCounts((prev) => {
      const existing = prev[track.id];
      return {
        ...prev,
        [track.id]: {
          track,
          count: (existing?.count || 0) + 1,
          lastPlayedAt: Date.now(),
        },
      };
    });
  }, []);

  const loadTrackInternal = useCallback(
    (track: Track, startSec = 0, autoPlay = true, skipPartyBroadcast = false) => {
      // Automatically prefer cached offline audio & artwork from IndexedDB when available
      const offlineEntry = offlineDownloadsRef.current.find((d) => d.id === track.id);
      const localMatch = localTracksRef.current.find((t) => t.id === track.id);
      const effectiveTrack: Track =
        offlineEntry && offlineEntry.hasOfflineAudio && offlineEntry.audioStreamUrl
          ? offlineEntry.track
          : localMatch && localMatch.streamUrl
            ? {
                ...localMatch,
                artwork: offlineEntry?.offlineArtworkUrl || localMatch.artwork,
              }
            : offlineEntry?.offlineArtworkUrl
              ? { ...track, artwork: offlineEntry.offlineArtworkUrl }
              : track;

      setPlaybackError(null);
      setCurrentTrack(effectiveTrack);
      setCurrentTime(startSec);
      setDuration(effectiveTrack.durationSec || 0);
      trackLoadedInEngineRef.current = effectiveTrack.id;
      recordTrackPlayed(effectiveTrack);
      engineRef.current?.loadAndPlay(effectiveTrack, startSec, autoPlay);

      if (!skipPartyBroadcast) {
        sendPartySync({ track, positionMs: startSec * 1000, isPlaying: autoPlay });
      }
    },
    [recordTrackPlayed, sendPartySync],
  );

  const handleTrackEnded = useCallback(() => {
    const rep = repeatRef.current;
    const cur = currentTrackRef.current;
    const q = queueRef.current;
    const idx = queueIndexRef.current;

    if (rep === 'one' && cur) {
      engineRef.current?.seekTo(0);
      engineRef.current?.play();
      sendPartySync({ track: cur, positionMs: 0, isPlaying: true });
      return;
    }

    if (q.length > 0) {
      if (shuffleRef.current && q.length > 1) {
        let nextIdx = idx;
        while (nextIdx === idx) {
          nextIdx = Math.floor(Math.random() * q.length);
        }
        setQueueIndex(nextIdx);
        loadTrackInternal(q[nextIdx], 0, true);
        return;
      }

      if (idx + 1 < q.length) {
        const nextIdx = idx + 1;
        setQueueIndex(nextIdx);
        loadTrackInternal(q[nextIdx], 0, true);
        return;
      }

      if (rep === 'all') {
        setQueueIndex(0);
        loadTrackInternal(q[0], 0, true);
        return;
      }
    }

    // Auto-fetch Up Next radio when YouTube Music queue ends (only when online)
    if (cur?.source === 'youtube_music' && cur.videoId && navigator.onLine) {
      zyroApi
        .getUpNext(cur.videoId)
        .then(({ tracks }) => {
          if (tracks.length > 0) {
            const nextQueue = [...q, ...tracks];
            const nextIdx = q.length;
            setQueue(nextQueue);
            setQueueIndex(nextIdx);
            setPlayContextLabel('Autoplay Radio');
            loadTrackInternal(tracks[0], 0, true);
          } else {
            setIsPlaying(false);
          }
        })
        .catch(() => setIsPlaying(false));
      return;
    }

    setIsPlaying(false);
  }, [loadTrackInternal, sendPartySync]);

  // Mount single persistent audio engine
  useEffect(() => {
    const engine = new ZyroAudioEngine({
      onStateChange: ({ isPlaying: p, isBuffering: b, currentTime: t, duration: d }) => {
        setIsPlaying(p);
        setIsBuffering(b);
        setCurrentTime(t);
        if (d > 0) setDuration(d);
      },
      onEnded: () => {
        handleTrackEnded();
      },
      onError: (msg) => {
        setIsPlaying(false);
        setIsBuffering(false);
        setPlaybackError(msg);
      },
    });
    engine.setVolume(initial.volume);
    engineRef.current = engine;

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [handleTrackEnded, initial.volume]);

  // Fetch lyrics whenever currentTrack, customLyrics, or offlineDownloads changes
  useEffect(() => {
    if (!currentTrack || currentTrack.source === 'radio') {
      setLyrics(null);
      setLyricsLoading(false);
      return;
    }

    const savedUserLyrics = customLyrics[currentTrack.id];
    if (savedUserLyrics && savedUserLyrics.trim()) {
      const parsed = parseUserLyricsInput(savedUserLyrics);
      setLyrics({
        source: 'user',
        synced: parsed.synced,
        lines: parsed.lines,
        plainText: savedUserLyrics,
        trackName: currentTrack.title,
        artistName: currentTrack.artist,
      });
      setLyricsLoading(false);
      return;
    }

    // Load instantly from IndexedDB offline download if saved (works 100% offline!)
    const offlineEntry = offlineDownloads.find((d) => d.id === currentTrack.id);
    if (
      offlineEntry &&
      (offlineEntry.lyrics.lines.length > 0 || offlineEntry.lyrics.instrumental)
    ) {
      setLyrics(offlineEntry.lyrics);
      setLyricsLoading(false);
      return;
    }

    if (!navigator.onLine) {
      setLyrics({ source: 'none', synced: false, lines: [], plainText: '' });
      setLyricsLoading(false);
      return;
    }

    let cancelled = false;
    setLyricsLoading(true);
    zyroApi
      .getLyrics(currentTrack)
      .then((payload) => {
        if (!cancelled) setLyrics(payload);
      })
      .catch(() => {
        if (!cancelled) {
          setLyrics({ source: 'none', synced: false, lines: [], plainText: '' });
        }
      })
      .finally(() => {
        if (!cancelled) setLyricsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [currentTrack, customLyrics, offlineDownloads]);

  // Public playback actions
  const playTrack = useCallback(
    (track: Track, contextLabel = 'Playing from ZYRO') => {
      setPlayContextLabel(contextLabel);
      setQueue([track]);
      setQueueIndex(0);
      loadTrackInternal(track, 0, true);

      // Silently hydrate Up Next radio tracks in background for YouTube Music tracks (only when online)
      if (track.source === 'youtube_music' && track.videoId && navigator.onLine) {
        zyroApi
          .getUpNext(track.videoId)
          .then(({ tracks }) => {
            if (tracks.length > 0 && currentTrackRef.current?.id === track.id) {
              setQueue((prev) => (prev.length === 1 ? [track, ...tracks] : prev));
            }
          })
          .catch(() => {});
      }
    },
    [loadTrackInternal],
  );

  const playQueue = useCallback(
    (tracks: Track[], startIndex = 0, contextLabel = 'Playing from Queue') => {
      if (tracks.length === 0) return;
      const safeIdx = Math.min(tracks.length - 1, Math.max(0, startIndex));
      setPlayContextLabel(contextLabel);
      setQueue(tracks);
      setQueueIndex(safeIdx);
      loadTrackInternal(tracks[safeIdx], 0, true);
    },
    [loadTrackInternal],
  );

  const playRadioStation = useCallback(
    (station: RadioStation) => {
      setRecentStations((prev) =>
        [station, ...prev.filter((s) => s.id !== station.id)].slice(0, 16),
      );
      const radioTrack: Track = {
        id: station.id,
        title: station.name,
        artist: `${station.country} · ${station.codec} ${station.bitrate}kbps`,
        album: 'Live Radio',
        durationSec: 0,
        artwork: station.artwork,
        source: 'radio',
        qualityLabel: `Live ${station.codec} ${station.bitrate}k`,
        streamUrl: station.streamUrl,
        radioCountry: station.country,
        radioTags: station.tags,
        radioBitrate: station.bitrate,
      };
      setPlayContextLabel('Live Radio');
      setQueue([radioTrack]);
      setQueueIndex(0);
      loadTrackInternal(radioTrack, 0, true);
    },
    [loadTrackInternal],
  );

  const togglePlayPause = useCallback(() => {
    const cur = currentTrackRef.current;
    if (!cur) return;

    // If restored from localStorage and not yet loaded in engine
    if (trackLoadedInEngineRef.current !== cur.id) {
      loadTrackInternal(cur, currentTimeRef.current, true);
      return;
    }

    if (isPlayingRef.current) {
      engineRef.current?.pause();
      setIsPlaying(false);
      sendPartySync({ isPlaying: false, positionMs: currentTimeRef.current * 1000 });
    } else {
      setPlaybackError(null);
      engineRef.current?.play();
      setIsPlaying(true);
      sendPartySync({ isPlaying: true, positionMs: currentTimeRef.current * 1000 });
    }
  }, [loadTrackInternal, sendPartySync]);

  const nextTrack = useCallback(() => {
    const q = queueRef.current;
    const idx = queueIndexRef.current;
    if (q.length === 0) return;

    if (shuffleRef.current && q.length > 1) {
      let nextIdx = idx;
      while (nextIdx === idx) {
        nextIdx = Math.floor(Math.random() * q.length);
      }
      setQueueIndex(nextIdx);
      loadTrackInternal(q[nextIdx], 0, true);
      return;
    }

    if (idx + 1 < q.length) {
      const nextIdx = idx + 1;
      setQueueIndex(nextIdx);
      loadTrackInternal(q[nextIdx], 0, true);
    } else if (repeatRef.current === 'all') {
      setQueueIndex(0);
      loadTrackInternal(q[0], 0, true);
    } else {
      handleTrackEnded();
    }
  }, [handleTrackEnded, loadTrackInternal]);

  const prevTrack = useCallback(() => {
    if (currentTimeRef.current > 3 && currentTrackRef.current?.source !== 'radio') {
      engineRef.current?.seekTo(0);
      setCurrentTime(0);
      sendPartySync({ positionMs: 0 });
      return;
    }
    const q = queueRef.current;
    const idx = queueIndexRef.current;
    if (q.length === 0) return;
    if (idx > 0) {
      const prevIdx = idx - 1;
      setQueueIndex(prevIdx);
      loadTrackInternal(q[prevIdx], 0, true);
    } else if (repeatRef.current === 'all') {
      const last = q.length - 1;
      setQueueIndex(last);
      loadTrackInternal(q[last], 0, true);
    } else {
      engineRef.current?.seekTo(0);
      setCurrentTime(0);
    }
  }, [loadTrackInternal, sendPartySync]);

  const seekTo = useCallback(
    (seconds: number) => {
      if (currentTrackRef.current?.source === 'radio') return;
      const safe = Math.max(0, seconds);
      setCurrentTime(safe);
      engineRef.current?.seekTo(safe);
      sendPartySync({ positionMs: safe * 1000 });
    },
    [sendPartySync],
  );

  // Bind Media Session hardware / lock-screen controls
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.setActionHandler('play', () => togglePlayPause());
      navigator.mediaSession.setActionHandler('pause', () => togglePlayPause());
      navigator.mediaSession.setActionHandler('nexttrack', () => nextTrack());
      navigator.mediaSession.setActionHandler('previoustrack', () => prevTrack());
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') seekTo(details.seekTime);
      });
    } catch {
      // Ignore unsupported actions
    }
  }, [nextTrack, prevTrack, seekTo, togglePlayPause]);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.min(1, Math.max(0, vol));
    setVolumeState(clamped);
    if (clamped > 0 && muted) {
      setMuted(false);
      engineRef.current?.setMuted(false);
    }
    engineRef.current?.setVolume(clamped);
  }, [muted]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      engineRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const toggleShuffle = useCallback(() => {
    setShuffle((prev) => !prev);
  }, []);

  const cycleRepeat = useCallback(() => {
    setRepeat((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  }, []);

  const addToQueue = useCallback(
    (track: Track) => {
      setQueue((prev) => [...prev, track]);
      showToast(`Added "${track.title}" to queue`);
    },
    [showToast],
  );

  const playNextInQueue = useCallback(
    (track: Track) => {
      setQueue((prev) => {
        if (prev.length === 0) return [track];
        const insertAt = Math.min(prev.length, Math.max(0, queueIndexRef.current + 1));
        const copy = [...prev];
        copy.splice(insertAt, 0, track);
        return copy;
      });
      showToast(`Playing "${track.title}" next`);
    },
    [showToast],
  );

  const removeFromQueue = useCallback((index: number) => {
    setQueue((prev) => {
      if (index < 0 || index >= prev.length) return prev;
      const copy = [...prev];
      copy.splice(index, 1);
      return copy;
    });
    setQueueIndex((prevIdx) => {
      if (index < prevIdx) return prevIdx - 1;
      return prevIdx;
    });
  }, []);

  const moveQueueItem = useCallback((from: number, to: number) => {
    setQueue((prev) => {
      if (from < 0 || to < 0 || from >= prev.length || to >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(from, 1);
      copy.splice(to, 0, moved);
      return copy;
    });
    setQueueIndex((prevIdx) => {
      if (prevIdx === from) return to;
      if (from < prevIdx && to >= prevIdx) return prevIdx - 1;
      if (from > prevIdx && to <= prevIdx) return prevIdx + 1;
      return prevIdx;
    });
  }, []);

  const clearQueue = useCallback(() => {
    const cur = currentTrackRef.current;
    if (cur) {
      setQueue([cur]);
      setQueueIndex(0);
    } else {
      setQueue([]);
      setQueueIndex(-1);
    }
    showToast('Cleared upcoming queue');
  }, [showToast]);

  const startSongRadio = useCallback(
    async (track: Track) => {
      if (!track.videoId) {
        playTrack(track, 'Radio');
        return;
      }
      showToast(`Starting radio for "${track.title}"`);
      try {
        const { tracks } = await zyroApi.getUpNext(track.videoId);
        playQueue([track, ...tracks], 0, `${track.title} Radio`);
      } catch {
        playTrack(track, 'Radio');
      }
    },
    [playQueue, playTrack, showToast],
  );

  const selectAudioDevice = useCallback(
    async (deviceId: string) => {
      setSelectedDeviceId(deviceId);
      await engineRef.current?.setAudioOutputDevice(deviceId);
      const found = audioDevices.find((d) => d.deviceId === deviceId);
      showToast(`Audio output: ${found?.label || 'System Output'}`);
    },
    [audioDevices, showToast],
  );

  const selectedDeviceLabel = useMemo(() => {
    return audioDevices.find((d) => d.deviceId === selectedDeviceId)?.label || 'System Output';
  }, [audioDevices, selectedDeviceId]);

  // Library mutations
  const isLiked = useCallback(
    (trackId: string) => likedSongs.some((t) => t.id === trackId),
    [likedSongs],
  );

  const toggleLike = useCallback(
    (track: Track) => {
      setLikedSongs((prev) => {
        const exists = prev.some((t) => t.id === track.id);
        if (exists) {
          showToast(`Removed from Liked Songs`);
          return prev.filter((t) => t.id !== track.id);
        }
        showToast(`Saved to Liked Songs`);
        return [track, ...prev];
      });
    },
    [showToast],
  );

  const recordRecentAlbum = useCallback((album: AlbumSummary) => {
    setRecentAlbums((prev) => [album, ...prev.filter((a) => a.id !== album.id)].slice(0, 20));
  }, []);

  const createPlaylist = useCallback(
    (
      name: string,
      description = '',
      initialTracks: Track[] = [],
      source: 'user' | 'spotify' = 'user',
    ): UserPlaylist => {
      const created: UserPlaylist = {
        id: `pl-${crypto.randomUUID().slice(0, 8)}`,
        name: name.trim() || 'Untitled Playlist',
        description: description.trim(),
        createdAt: Date.now(),
        updatedAt: Date.now(),
        tracks: initialTracks,
        source,
        artwork: initialTracks[0]?.artwork,
      };
      setPlaylists((prev) => [created, ...prev]);
      showToast(`Created playlist "${created.name}"`);
      return created;
    },
    [showToast],
  );

  const updatePlaylist = useCallback(
    (id: string, patch: { name?: string; description?: string }) => {
      setPlaylists((prev) =>
        prev.map((p) =>
          p.id === id
            ? {
                ...p,
                name: patch.name !== undefined ? patch.name.trim() || p.name : p.name,
                description:
                  patch.description !== undefined ? patch.description.trim() : p.description,
                updatedAt: Date.now(),
              }
            : p,
        ),
      );
      showToast('Playlist updated');
    },
    [showToast],
  );

  const deletePlaylist = useCallback(
    (id: string) => {
      setPlaylists((prev) => prev.filter((p) => p.id !== id));
      showToast('Playlist deleted');
    },
    [showToast],
  );

  const addTrackToPlaylist = useCallback(
    (playlistId: string, track: Track) => {
      setPlaylists((prev) =>
        prev.map((p) => {
          if (p.id !== playlistId) return p;
          if (p.tracks.some((t) => t.id === track.id)) {
            showToast(`Already in "${p.name}"`);
            return p;
          }
          showToast(`Added to "${p.name}"`);
          return {
            ...p,
            tracks: [...p.tracks, track],
            artwork: p.artwork || track.artwork,
            updatedAt: Date.now(),
          };
        }),
      );
    },
    [showToast],
  );

  const removeTrackFromPlaylist = useCallback((playlistId: string, trackId: string) => {
    setPlaylists((prev) =>
      prev.map((p) =>
        p.id === playlistId
          ? {
              ...p,
              tracks: p.tracks.filter((t) => t.id !== trackId),
              updatedAt: Date.now(),
            }
          : p,
      ),
    );
  }, []);

  const importLocalFiles = useCallback(
    async (files: FileList | File[]) => {
      const added = await importLocalAudioFiles(files);
      setLocalTracks((prev) => [...added, ...prev]);
      showToast(`Imported ${added.length} local ${added.length === 1 ? 'track' : 'tracks'}`);
      return added;
    },
    [showToast],
  );

  const removeLocalTrack = useCallback(
    async (id: string) => {
      await deleteLocalTrack(id);
      setLocalTracks((prev) => prev.filter((t) => t.id !== id));
      showToast('Removed local file');
    },
    [showToast],
  );

  const addSearchHistory = useCallback((query: string) => {
    const clean = query.trim();
    if (!clean) return;
    setSearchHistory((prev) =>
      [clean, ...prev.filter((q) => q.toLowerCase() !== clean.toLowerCase())].slice(0, 14),
    );
  }, []);

  const removeSearchHistory = useCallback((query: string) => {
    setSearchHistory((prev) => prev.filter((q) => q !== query));
  }, []);

  const clearSearchHistory = useCallback(() => {
    setSearchHistory([]);
  }, []);

  const saveCustomLyrics = useCallback(
    (trackId: string, rawText: string) => {
      setCustomLyrics((prev) => ({ ...prev, [trackId]: rawText }));
      showToast('Custom lyrics saved');
    },
    [showToast],
  );

  const clearCustomLyrics = useCallback(
    (trackId: string) => {
      setCustomLyrics((prev) => {
        const next = { ...prev };
        delete next[trackId];
        return next;
      });
      showToast('Reverted to provider lyrics');
    },
    [showToast],
  );

  // ============================================================
  // Listen Together WebSocket Client (WAVR NTP Anchor Protocol)
  // ============================================================

  const applyRemotePartyPlayback = useCallback(
    (room: PartyRoomState) => {
      const pb = room.playback;
      if (!pb.track) return;
      if (pb.updatedBy === partyClientIdRef.current) return;

      const serverNow = Date.now() + clockOffsetRef.current;
      const targetPositionMs = pb.isPlaying
        ? pb.positionMs + Math.max(0, serverNow - pb.anchorMs)
        : pb.positionMs;
      const targetSec = Math.max(0, targetPositionMs / 1000);

      isRemoteSyncRef.current = true;
      try {
        const sameTrack = currentTrackRef.current?.id === pb.track.id;
        if (!sameTrack) {
          setPlayContextLabel(`Listen Together · ${room.code}`);
          setQueue([pb.track]);
          setQueueIndex(0);
          loadTrackInternal(pb.track, targetSec, pb.isPlaying, true);
        } else {
          const drift = Math.abs(currentTimeRef.current - targetSec);
          if (drift > 1.5 && pb.track.source !== 'radio') {
            engineRef.current?.seekTo(targetSec);
            setCurrentTime(targetSec);
          }
          if (pb.isPlaying && !isPlayingRef.current) {
            engineRef.current?.play();
            setIsPlaying(true);
          } else if (!pb.isPlaying && isPlayingRef.current) {
            engineRef.current?.pause();
            setIsPlaying(false);
          }
        }
      } finally {
        window.setTimeout(() => {
          isRemoteSyncRef.current = false;
        }, 300);
      }
    },
    [loadTrackInternal],
  );

  const ensurePartySocket = useCallback((): Promise<WebSocket> => {
    const existing = wsRef.current;
    if (existing && existing.readyState === WebSocket.OPEN) {
      return Promise.resolve(existing);
    }

    return new Promise((resolve, reject) => {
      const apiBase = (import.meta.env.VITE_API_BASE_URL || '').trim();
      let wsUrl = '';
      if (apiBase) {
        try {
          const parsed = new URL(apiBase);
          const wsProto = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
          wsUrl = `${wsProto}//${parsed.host}/ws/party`;
        } catch {
          // fallback to current host
        }
      }
      if (!wsUrl) {
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        wsUrl = `${proto}//${window.location.host}/ws/party`;
      }
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      let pingInterval: number | null = null;

      ws.onopen = () => {
        setPartyConnected(true);
        setPartyError(null);
        bestRttRef.current = Infinity;

        const sendPing = () => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping', clientMs: Date.now() }));
          }
        };
        sendPing();
        pingInterval = window.setInterval(sendPing, 6000);
        resolve(ws);
      };

      ws.onmessage = (event) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(event.data)) as Record<string, unknown>;
        } catch {
          return;
        }
        const type = String(msg['type'] || '');

        if (type === 'connected') {
          setPartyClientId(String(msg['clientId'] || ''));
        } else if (type === 'pong') {
          const t1 = Date.now();
          const t0 = Number(msg['clientMs']) || t1;
          const serverMs = Number(msg['serverMs']) || t1;
          const rtt = Math.max(1, t1 - t0);
          setPartyRttMs(rtt);
          if (rtt <= bestRttRef.current) {
            bestRttRef.current = rtt;
            clockOffsetRef.current = serverMs - (t0 + t1) / 2;
          }
        } else if (type === 'room:state' || type === 'playback:update') {
          const room = msg['room'] as PartyRoomState | undefined;
          if (room) {
            setPartyRoom(room);
            setPartyError(null);
            applyRemotePartyPlayback(room);
          }
        } else if (type === 'room:error') {
          setPartyError(String(msg['error'] || 'Party error'));
        } else if (type === 'room:left') {
          setPartyRoom(null);
        } else if (type === 'room:kicked') {
          setPartyRoom(null);
          setPartyError(String(msg['reason'] || 'Removed from party'));
        }
      };

      ws.onerror = () => {
        setPartyError('Could not connect to the Listen Together server.');
        reject(new Error('WebSocket connection failed'));
      };

      ws.onclose = () => {
        setPartyConnected(false);
        if (pingInterval) window.clearInterval(pingInterval);
        if (wsRef.current === ws) wsRef.current = null;
      };
    });
  }, [applyRemotePartyPlayback]);

  useEffect(() => {
    return () => {
      wsRef.current?.close();
    };
  }, []);

  const createParty = useCallback(
    (displayName: string) => {
      setPartyError(null);
      ensurePartySocket()
        .then((ws) => {
          const cur = currentTrackRef.current;
          ws.send(
            JSON.stringify({
              type: 'room:create',
              name: displayName || profileName,
              track: cur?.source === 'local' ? null : cur,
              positionMs: Math.round(currentTimeRef.current * 1000),
              isPlaying: isPlayingRef.current,
            }),
          );
        })
        .catch(() => {});
    },
    [ensurePartySocket, profileName],
  );

  const joinParty = useCallback(
    (code: string, displayName: string) => {
      setPartyError(null);
      ensurePartySocket()
        .then((ws) => {
          ws.send(
            JSON.stringify({
              type: 'room:join',
              code,
              name: displayName || profileName,
            }),
          );
        })
        .catch(() => {});
    },
    [ensurePartySocket, profileName],
  );

  const leaveParty = useCallback(() => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'room:leave' }));
    }
    setPartyRoom(null);
    showToast('Left the Listen Together party');
  }, [showToast]);

  const updatePartySettings = useCallback(
    (patch: { maxCapacity?: number; hostOnlyControl?: boolean }) => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'room:settings', ...patch }));
      }
    },
    [],
  );

  const kickPartyMember = useCallback((memberId: string) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'room:kick', memberId }));
    }
  }, []);

  // ============================================================
  // Offline Downloads (Audio + Synced Lyrics + Artwork)
  // ============================================================

  const isDownloaded = useCallback(
    (trackId: string) => offlineDownloads.some((d) => d.id === trackId),
    [offlineDownloads],
  );

  const getOfflineDownload = useCallback(
    (trackId: string) => offlineDownloads.find((d) => d.id === trackId),
    [offlineDownloads],
  );

  const downloadTrack = useCallback(
    async (track: Track): Promise<OfflineDownloadEntry | null> => {
      if (track.source === 'radio') {
        showToast('Live radio streams cannot be downloaded');
        return null;
      }
      setDownloadingIds((prev) => ({ ...prev, [track.id]: true }));
      try {
        // 1. Resolve lyrics (prefer user custom lyrics -> currently loaded -> fresh LRCLIB fetch)
        let resolvedLyrics: LyricsPayload = {
          source: 'none',
          synced: false,
          lines: [],
          plainText: '',
        };
        const userLyr = customLyrics[track.id];
        if (userLyr && userLyr.trim()) {
          const parsed = parseUserLyricsInput(userLyr);
          resolvedLyrics = {
            source: 'user',
            synced: parsed.synced,
            lines: parsed.lines,
            plainText: userLyr,
            trackName: track.title,
            artistName: track.artist,
          };
        } else if (currentTrackRef.current?.id === track.id && lyrics && lyrics.lines.length > 0) {
          resolvedLyrics = lyrics;
        } else if (navigator.onLine) {
          resolvedLyrics = await zyroApi
            .getLyrics(track)
            .catch(() => ({ source: 'none' as const, synced: false, lines: [], plainText: '' }));
        }

        // 2. Resolve audio blob: local file -> already cached offline -> direct MP3 download for open_audio
        let audioBlob: Blob | undefined;
        let audioFileName: string | undefined;
        if (track.source === 'local') {
          const localRec = await getLocalAudioBlob(track.id);
          if (localRec) {
            audioBlob = localRec.blob;
            audioFileName = localRec.fileName;
          }
        }
        if (!audioBlob) {
          const existingOfflineAudio = await getOfflineAudioBlob(track.id);
          if (existingOfflineAudio) {
            audioBlob = existingOfflineAudio.blob;
            audioFileName = existingOfflineAudio.fileName;
          }
        }
        if (!audioBlob && (track.source === 'open_audio' || track.audiusTrackId)) {
          const streamPath =
            track.audiusTrackId
              ? `/api/free-music/stream/${encodeURIComponent(track.audiusTrackId)}`
              : track.streamUrl || '';
          if (streamPath && navigator.onLine) {
            const resp = await fetch(resolveApiUrl(streamPath));
            if (resp.ok) {
              const fetchedBlob = await resp.blob();
              if (fetchedBlob.size > 0) {
                audioBlob = fetchedBlob;
                audioFileName = `${track.artist} - ${track.title}.mp3`;
              }
            }
          }
        }

        const saved = await saveTrackOffline({
          track,
          lyrics: resolvedLyrics,
          audioBlob,
          audioFileName,
        });

        setOfflineDownloads((prev) => [saved, ...prev.filter((d) => d.id !== saved.id)]);
        // If user just downloaded the currently playing open_audio track, switch smoothly to its offline version
        if (saved.hasOfflineAudio && currentTrackRef.current?.id === saved.id) {
          setCurrentTrack(saved.track);
        }

        const hasLyrics = saved.lyrics.lines.length > 0;
        if (saved.hasOfflineAudio && hasLyrics) {
          showToast('Saved offline: Audio + Synced Lyrics');
        } else if (saved.hasOfflineAudio) {
          showToast('Saved offline: Full Audio');
        } else if (hasLyrics) {
          showToast('Saved offline: Lyrics + Track Info');
        } else {
          showToast('Saved to Offline Downloads');
        }
        return saved;
      } catch {
        showToast('Could not save track offline');
        return null;
      } finally {
        setDownloadingIds((prev) => {
          const next = { ...prev };
          delete next[track.id];
          return next;
        });
      }
    },
    [customLyrics, lyrics, showToast],
  );

  const offlinePlayableTracks = useMemo(() => {
    const map = new Map<string, Track>();
    for (const d of offlineDownloads) {
      if (d.hasOfflineAudio && d.audioStreamUrl) {
        map.set(d.id, d.track);
      }
    }
    for (const loc of localTracks) {
      if (!map.has(loc.id) && loc.streamUrl) {
        map.set(loc.id, loc);
      }
    }
    return Array.from(map.values());
  }, [offlineDownloads, localTracks]);

  const attachAudioToDownload = useCallback(
    async (trackId: string, file: File) => {
      const updated = await attachOfflineAudioToDownload(trackId, file);
      if (!updated) {
        showToast('Could not attach audio file');
        return;
      }
      setOfflineDownloads((prev) => [updated, ...prev.filter((d) => d.id !== updated.id)]);
      // If currently loaded in the player, immediately switch engine to offline audio
      if (currentTrackRef.current?.id === trackId) {
        loadTrackInternal(updated.track, currentTimeRef.current, true);
      }
      showToast(`Offline audio ready for "${updated.track.title}"`);
    },
    [loadTrackInternal, showToast],
  );

  const importAndSaveOfflineFiles = useCallback(
    async (files: FileList | File[]): Promise<OfflineDownloadEntry[]> => {
      const addedLocal = await importLocalAudioFiles(files);
      if (addedLocal.length === 0) return [];
      setLocalTracks((prev) => [...addedLocal, ...prev]);

      const savedEntries: OfflineDownloadEntry[] = [];
      for (const t of addedLocal) {
        const saved = await downloadTrack(t);
        if (saved) savedEntries.push(saved);
      }
      if (savedEntries.length > 1) {
        showToast(`Saved ${savedEntries.length} songs for offline playback`);
      }
      return savedEntries;
    },
    [downloadTrack, showToast],
  );

  const playAllOffline = useCallback(() => {
    if (offlinePlayableTracks.length === 0) {
      showToast('Add or attach an MP3/FLAC/WAV file to play without internet');
      openDownloadsView();
      return;
    }
    playQueue(offlinePlayableTracks, 0, 'Offline Downloads');
  }, [offlinePlayableTracks, openDownloadsView, playQueue, showToast]);

  const removeDownload = useCallback(
    async (trackId: string) => {
      await removeOfflineDownload(trackId);
      setOfflineDownloads((prev) => prev.filter((d) => d.id !== trackId));
      showToast('Removed from Offline Downloads');
    },
    [showToast],
  );

  const value: ZyroContextValue = {
    route,
    activeTab,
    navigate,
    goBack,
    canGoBack: history.length > 1,

    playerOpen,
    setPlayerOpen,
    lyricsOpen,
    setLyricsOpen,
    queueOpen,
    setQueueOpen,
    lockScreenOpen,
    setLockScreenOpen,
    menuTrack,
    setMenuTrack,
    downloadSheetTrack,
    setDownloadSheetTrack,

    isOnline,
    offlineDownloads,
    offlinePlayableTracks,
    downloadingIds,
    isDownloaded,
    getOfflineDownload,
    downloadTrack,
    attachAudioToDownload,
    importAndSaveOfflineFiles,
    playAllOffline,
    removeDownload,
    requestedLibrarySection,
    clearRequestedLibrarySection,
    openDownloadsView,
    requestedExploreSection,
    clearRequestedExploreSection,
    openFreeMusicView,

    currentTrack,
    isPlaying,
    isBuffering,
    playbackError,
    clearPlaybackError: () => setPlaybackError(null),
    currentTime,
    duration,
    volume,
    muted,
    shuffle,
    repeat,
    playContextLabel,
    queue,
    queueIndex,
    audioDevices,
    selectedDeviceId,
    selectedDeviceLabel,
    selectAudioDevice,

    playTrack,
    playQueue,
    playRadioStation,
    togglePlayPause,
    nextTrack,
    prevTrack,
    seekTo,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    addToQueue,
    playNextInQueue,
    removeFromQueue,
    moveQueueItem,
    clearQueue,
    startSongRadio,

    lyrics,
    lyricsLoading,
    saveCustomLyrics,
    clearCustomLyrics,

    likedSongs,
    isLiked,
    toggleLike,
    recentlyPlayed,
    recentAlbums,
    recordRecentAlbum,
    recentStations,
    playlists,
    createPlaylist,
    updatePlaylist,
    deletePlaylist,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
    localTracks,
    importLocalFiles,
    removeLocalTrack,
    searchHistory,
    addSearchHistory,
    removeSearchHistory,
    clearSearchHistory,
    playCounts,
    profileName,
    setProfileName,

    partyRoom,
    partyClientId,
    partyConnected,
    partyRttMs,
    partyError,
    clearPartyError: () => setPartyError(null),
    createParty,
    joinParty,
    leaveParty,
    updatePartySettings,
    kickPartyMember,

    toast,
    showToast,
  };

  return <ZyroContext.Provider value={value}>{children}</ZyroContext.Provider>;
}

export function useZyro(): ZyroContextValue {
  const ctx = useContext(ZyroContext);
  if (!ctx) throw new Error('useZyro must be used inside ZyroProvider');
  return ctx;
}
