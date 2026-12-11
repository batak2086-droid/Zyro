import type { Track } from '../types/music';
import { resolveApiUrl } from './api';

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement | string,
        options: {
          height?: string | number;
          width?: string | number;
          videoId?: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: (ev: { target: YTPlayerInstance }) => void;
            onStateChange?: (ev: { data: number; target: YTPlayerInstance }) => void;
            onError?: (ev: { data: number }) => void;
          };
        },
      ) => YTPlayerInstance;
      PlayerState: {
        UNSTARTED: number;
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
        BUFFERING: number;
        CUED: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface YTPlayerInstance {
  loadVideoById(args: string | { videoId: string; startSeconds?: number }): void;
  cueVideoById(args: string | { videoId: string; startSeconds?: number }): void;
  playVideo(): void;
  pauseVideo(): void;
  stopVideo(): void;
  seekTo(seconds: number, allowSeekAhead?: boolean): void;
  setVolume(vol: number): void;
  mute(): void;
  unMute(): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  destroy(): void;
}

export interface AudioEngineCallbacks {
  onStateChange: (state: {
    isPlaying: boolean;
    isBuffering: boolean;
    currentTime: number;
    duration: number;
  }) => void;
  onEnded: () => void;
  onError: (message: string) => void;
}

let ytApiLoadPromise: Promise<void> | null = null;

function loadYouTubeIframeApi(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve();
  if (ytApiLoadPromise) return ytApiLoadPromise;

  ytApiLoadPromise = new Promise<void>((resolve, reject) => {
    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevCallback?.();
      resolve();
    };
    const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        ytApiLoadPromise = null;
        reject(new Error('Could not load YouTube IFrame Player API.'));
      };
      document.head.appendChild(script);
    }
  });
  return ytApiLoadPromise;
}

function mapYouTubeError(code: number): string {
  switch (code) {
    case 2:
      return 'Invalid YouTube track identifier.';
    case 5:
      return 'Browser audio playback error. Try another track or reload.';
    case 100:
      return 'This track is unavailable or removed on YouTube Music.';
    case 101:
    case 150:
      return 'The rights holder restricted embedded playback for this track.';
    default:
      return 'Unable to stream this track right now.';
  }
}

export class ZyroAudioEngine {
  private audioEl: HTMLAudioElement;
  private ytPlayer: YTPlayerInstance | null = null;
  private ytContainer: HTMLDivElement | null = null;
  private ytReady = false;
  private ytInitPromise: Promise<YTPlayerInstance> | null = null;
  private activeSource: Track['source'] | null = null;
  private activeTrack: Track | null = null;
  private callbacks: AudioEngineCallbacks;
  private pollTimer: number | null = null;
  private volume = 0.85;
  private muted = false;

  constructor(callbacks: AudioEngineCallbacks) {
    this.callbacks = callbacks;
    this.audioEl = new Audio();
    this.audioEl.preload = 'auto';
    this.audioEl.volume = this.volume;

    this.audioEl.addEventListener('playing', () => this.emitHtmlState(true, false));
    this.audioEl.addEventListener('pause', () => this.emitHtmlState(false, false));
    this.audioEl.addEventListener('waiting', () => this.emitHtmlState(false, true));
    this.audioEl.addEventListener('timeupdate', () => {
      if (this.activeSource !== 'youtube_music') {
        this.emitHtmlState(!this.audioEl.paused, false);
      }
    });
    this.audioEl.addEventListener('loadedmetadata', () => {
      if (this.activeSource !== 'youtube_music') {
        this.emitHtmlState(!this.audioEl.paused, false);
      }
    });
    this.audioEl.addEventListener('ended', () => {
      if (this.activeSource !== 'youtube_music') {
        this.callbacks.onEnded();
      }
    });
    this.audioEl.addEventListener('error', () => {
      if (this.activeSource && this.activeSource !== 'youtube_music') {
        this.callbacks.onError(
          this.activeSource === 'radio'
            ? 'This live radio stream is currently offline or blocked by the broadcaster.'
            : 'Could not decode this local audio file in your browser.',
        );
      }
    });
  }

  private emitHtmlState(isPlaying: boolean, isBuffering: boolean) {
    const duration =
      this.activeSource === 'radio'
        ? 0
        : Number.isFinite(this.audioEl.duration) && this.audioEl.duration > 0
          ? this.audioEl.duration
          : this.activeTrack?.durationSec || 0;
    this.callbacks.onStateChange({
      isPlaying,
      isBuffering,
      currentTime: Number.isFinite(this.audioEl.currentTime) ? this.audioEl.currentTime : 0,
      duration,
    });
  }

  private stopYtPolling() {
    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  private startYtPolling() {
    this.stopYtPolling();
    this.pollTimer = window.setInterval(() => {
      if (this.activeSource !== 'youtube_music' || !this.ytPlayer || !this.ytReady) return;
      try {
        const state = this.ytPlayer.getPlayerState();
        const isPlaying = state === window.YT?.PlayerState.PLAYING;
        const isBuffering = state === window.YT?.PlayerState.BUFFERING;
        const currentTime = this.ytPlayer.getCurrentTime() || 0;
        const ytDur = this.ytPlayer.getDuration() || 0;
        const duration = ytDur > 0 ? ytDur : this.activeTrack?.durationSec || 0;
        this.callbacks.onStateChange({ isPlaying, isBuffering, currentTime, duration });
      } catch {
        // Ignore transient player reads
      }
    }, 250);
  }

  private async ensureYouTubePlayer(): Promise<YTPlayerInstance> {
    if (this.ytPlayer && this.ytReady) return this.ytPlayer;
    if (this.ytInitPromise) return this.ytInitPromise;

    this.ytInitPromise = (async () => {
      await loadYouTubeIframeApi();

      if (!this.ytContainer) {
        this.ytContainer = document.createElement('div');
        this.ytContainer.id = 'zyro-yt-engine-host';
        this.ytContainer.setAttribute('aria-hidden', 'true');
        this.ytContainer.style.position = 'fixed';
        this.ytContainer.style.width = '1px';
        this.ytContainer.style.height = '1px';
        this.ytContainer.style.opacity = '0.001';
        this.ytContainer.style.pointerEvents = 'none';
        this.ytContainer.style.bottom = '0';
        this.ytContainer.style.right = '0';
        this.ytContainer.style.overflow = 'hidden';
        const inner = document.createElement('div');
        this.ytContainer.appendChild(inner);
        document.body.appendChild(this.ytContainer);
      }

      const mountEl = this.ytContainer.firstElementChild as HTMLElement;

      return new Promise<YTPlayerInstance>((resolve, reject) => {
        if (!window.YT?.Player) {
          reject(new Error('YouTube Player API unavailable.'));
          return;
        }
        const player = new window.YT.Player(mountEl, {
          height: '1',
          width: '1',
          playerVars: {
            autoplay: 1,
            controls: 0,
            disablekb: 1,
            fs: 0,
            modestbranding: 1,
            playsinline: 1,
            rel: 0,
            origin: window.location.origin,
          },
          events: {
            onReady: (ev) => {
              this.ytPlayer = ev.target;
              this.ytReady = true;
              ev.target.setVolume(Math.round(this.volume * 100));
              if (this.muted) ev.target.mute();
              resolve(ev.target);
            },
            onStateChange: (ev) => {
              if (this.activeSource !== 'youtube_music') return;
              const PS = window.YT?.PlayerState;
              if (!PS) return;
              const currentTime = ev.target.getCurrentTime?.() || 0;
              const ytDur = ev.target.getDuration?.() || 0;
              const duration = ytDur > 0 ? ytDur : this.activeTrack?.durationSec || 0;

              if (ev.data === PS.PLAYING) {
                this.callbacks.onStateChange({
                  isPlaying: true,
                  isBuffering: false,
                  currentTime,
                  duration,
                });
                this.startYtPolling();
              } else if (ev.data === PS.BUFFERING) {
                this.callbacks.onStateChange({
                  isPlaying: false,
                  isBuffering: true,
                  currentTime,
                  duration,
                });
              } else if (ev.data === PS.PAUSED) {
                this.stopYtPolling();
                this.callbacks.onStateChange({
                  isPlaying: false,
                  isBuffering: false,
                  currentTime,
                  duration,
                });
              } else if (ev.data === PS.ENDED) {
                this.stopYtPolling();
                this.callbacks.onEnded();
              }
            },
            onError: (ev) => {
              if (this.activeSource !== 'youtube_music') return;
              this.stopYtPolling();
              this.callbacks.onError(mapYouTubeError(ev.data));
            },
          },
        });
        this.ytPlayer = player;
      });
    })().catch((err) => {
      this.ytInitPromise = null;
      throw err;
    });

    return this.ytInitPromise;
  }

  public async loadAndPlay(track: Track, startSeconds = 0, autoPlay = true): Promise<void> {
    this.activeTrack = track;
    this.activeSource = track.source;
    this.updateMediaSession(track);

    if (track.source === 'youtube_music') {
      // Silence HTML audio engine
      this.audioEl.pause();
      this.audioEl.removeAttribute('src');
      this.audioEl.load();

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        this.callbacks.onError(
          "You're offline. Attach a local MP3/FLAC/WAV file in Downloads or play a downloaded offline song to listen without internet.",
        );
        return;
      }

      if (!track.videoId) {
        this.callbacks.onError('Missing YouTube Music track ID.');
        return;
      }

      this.callbacks.onStateChange({
        isPlaying: false,
        isBuffering: true,
        currentTime: startSeconds,
        duration: track.durationSec || 0,
      });

      try {
        const player = await this.ensureYouTubePlayer();
        player.setVolume(Math.round(this.volume * 100));
        if (this.muted) player.mute();
        else player.unMute();

        if (autoPlay) {
          player.loadVideoById({ videoId: track.videoId, startSeconds });
        } else {
          player.cueVideoById({ videoId: track.videoId, startSeconds });
        }
      } catch (err) {
        this.callbacks.onError(
          err instanceof Error ? err.message : 'Unable to initialize YouTube Music player.',
        );
      }
      return;
    }

    // Silence YouTube engine
    this.stopYtPolling();
    if (this.ytPlayer && this.ytReady) {
      try {
        this.ytPlayer.pauseVideo();
      } catch {
        // ignore
      }
    }

    if (
      (track.source === 'radio' || track.source === 'open_audio') &&
      typeof navigator !== 'undefined' &&
      !navigator.onLine
    ) {
      this.callbacks.onError(
        track.source === 'open_audio'
          ? 'This track is not downloaded yet. Connect once and tap Download to listen without internet.'
          : 'Live radio requires internet. Open Library → Downloads to listen to your offline music.',
      );
      return;
    }

    if (!track.streamUrl) {
      this.callbacks.onError(
        track.source === 'local'
          ? 'Offline audio is loading from storage. Tap play again in a moment.'
          : 'Audio stream URL is unavailable for this track.',
      );
      return;
    }

    this.callbacks.onStateChange({
      isPlaying: false,
      isBuffering: true,
      currentTime: startSeconds,
      duration: track.durationSec || 0,
    });

    this.audioEl.src = resolveApiUrl(track.streamUrl);
    this.audioEl.volume = this.muted ? 0 : this.volume;

    if (startSeconds > 0 && (track.source === 'local' || track.source === 'open_audio')) {
      const applyStartSeek = () => {
        try {
          if (Number.isFinite(startSeconds) && startSeconds > 0) {
            this.audioEl.currentTime = startSeconds;
          }
        } catch {
          // Ignore seek errors on short/unseekable clips
        }
      };
      if (this.audioEl.readyState >= 1) {
        applyStartSeek();
      } else {
        this.audioEl.addEventListener('loadedmetadata', applyStartSeek, { once: true });
      }
    }

    if (autoPlay) {
      try {
        await this.audioEl.play();
      } catch {
        this.callbacks.onStateChange({
          isPlaying: false,
          isBuffering: false,
          currentTime: startSeconds,
          duration: track.durationSec || 0,
        });
      }
    }
  }

  public async play(): Promise<void> {
    if (this.activeSource === 'youtube_music') {
      if (this.ytPlayer && this.ytReady) {
        this.ytPlayer.playVideo();
      }
      return;
    }
    if (this.audioEl.src) {
      try {
        await this.audioEl.play();
      } catch {
        // Autoplay gesture required
      }
    }
  }

  public pause(): void {
    if (this.activeSource === 'youtube_music') {
      if (this.ytPlayer && this.ytReady) {
        this.ytPlayer.pauseVideo();
      }
      return;
    }
    this.audioEl.pause();
  }

  public seekTo(seconds: number): void {
    const safe = Math.max(0, seconds);
    if (this.activeSource === 'youtube_music') {
      if (this.ytPlayer && this.ytReady) {
        this.ytPlayer.seekTo(safe, true);
      }
      return;
    }
    if ((this.activeSource === 'local' || this.activeSource === 'open_audio') && Number.isFinite(safe)) {
      this.audioEl.currentTime = safe;
    }
  }

  public setVolume(vol: number): void {
    this.volume = Math.min(1, Math.max(0, vol));
    this.audioEl.volume = this.muted ? 0 : this.volume;
    if (this.ytPlayer && this.ytReady) {
      this.ytPlayer.setVolume(Math.round(this.volume * 100));
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.audioEl.volume = muted ? 0 : this.volume;
    if (this.ytPlayer && this.ytReady) {
      if (muted) this.ytPlayer.mute();
      else this.ytPlayer.unMute();
    }
  }

  public async setAudioOutputDevice(deviceId: string): Promise<boolean> {
    const el = this.audioEl as HTMLAudioElement & {
      setSinkId?: (id: string) => Promise<void>;
    };
    if (typeof el.setSinkId === 'function') {
      try {
        await el.setSinkId(deviceId);
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  private updateMediaSession(track: Track) {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist,
        album: track.album || 'ZYRO',
        artwork: track.artwork
          ? [{ src: track.artwork, sizes: '512x512', type: 'image/jpeg' }]
          : [],
      });
    } catch {
      // Ignore MediaMetadata errors on unsupported platforms
    }
  }

  public destroy(): void {
    this.stopYtPolling();
    this.audioEl.pause();
    this.audioEl.removeAttribute('src');
    if (this.ytPlayer) {
      try {
        this.ytPlayer.destroy();
      } catch {
        // ignore
      }
      this.ytPlayer = null;
    }
    if (this.ytContainer && this.ytContainer.parentNode) {
      this.ytContainer.parentNode.removeChild(this.ytContainer);
      this.ytContainer = null;
    }
  }
}
