import {
  AlertCircle,
  AudioLines,
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  Headphones,
  ListMusic,
  Loader2,
  Maximize2,
  MessageSquareQuote,
  MoreHorizontal,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Star,
  Users,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useZyro } from '../context/ZyroContext';
import { formatRemainingTime, formatTime } from '../lib/format';
import { ArtworkImage } from './ArtworkImage';

export function FullScreenPlayer() {
  const {
    playerOpen,
    setPlayerOpen,
    setLyricsOpen,
    setQueueOpen,
    lockScreenOpen,
    setLockScreenOpen,
    setMenuTrack,
    currentTrack,
    isPlaying,
    isBuffering,
    playbackError,
    clearPlaybackError,
    currentTime,
    duration,
    volume,
    muted,
    shuffle,
    repeat,
    playContextLabel,
    audioDevices,
    selectedDeviceId,
    selectedDeviceLabel,
    selectAudioDevice,
    togglePlayPause,
    nextTrack,
    prevTrack,
    seekTo,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    isLiked,
    toggleLike,
    isOnline,
    isDownloaded,
    getOfflineDownload,
    downloadingIds,
    downloadTrack,
    setDownloadSheetTrack,
    lyrics,
    navigate,
  } = useZyro();

  const [deviceModalOpen, setDeviceModalOpen] = useState(false);
  const [nowClock, setNowClock] = useState(() => new Date());

  useEffect(() => {
    if (!lockScreenOpen) return;
    const t = window.setInterval(() => setNowClock(new Date()), 10_000);
    return () => window.clearInterval(t);
  }, [lockScreenOpen]);

  const activeLyricText = useMemo(() => {
    if (!lyrics || lyrics.lines.length === 0) return '';
    if (!lyrics.synced) return lyrics.lines[0]?.text || '';
    const nowMs = currentTime * 1000;
    let active = lyrics.lines[0].text;
    for (let i = 0; i < lyrics.lines.length; i++) {
      if (lyrics.lines[i].timeMs <= nowMs + 250) {
        active = lyrics.lines[i].text;
      } else {
        break;
      }
    }
    return active;
  }, [lyrics, currentTime]);

  if (!playerOpen || !currentTrack) return null;

  const liked = isLiked(currentTrack.id);
  const isRadio = currentTrack.source === 'radio';
  const downloaded = isDownloaded(currentTrack.id);
  const isDownloading = Boolean(downloadingIds[currentTrack.id]);
  const offlineEntry = getOfflineDownload(currentTrack.id);
  const progressPct = !isRadio && duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  // Ambient Lock-Screen Focus Mode (inspired by attached lockscreen screenshot)
  if (lockScreenOpen) {
    const timeStr = nowClock.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const dateStr = nowClock.toLocaleDateString([], {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });

    return (
      <div className="fixed inset-0 z-[70] bg-black text-white flex flex-col items-center justify-between p-5 sm:p-8 overflow-y-auto">
        {currentTrack.artwork && (
          <img
            src={currentTrack.artwork}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="fixed inset-0 w-full h-full object-cover scale-125 blur-3xl opacity-25 grayscale-[60%] pointer-events-none"
          />
        )}
        <div className="fixed inset-0 bg-gradient-to-b from-black/70 via-black/60 to-black/90 pointer-events-none" />

        {/* Top Row: Close & Clock */}
        <div className="relative z-10 w-full max-w-md flex items-start justify-between">
          <button
            type="button"
            onClick={() => setLockScreenOpen(false)}
            aria-label="Exit ambient view"
            className="w-11 h-11 rounded-2xl zyro-glass flex items-center justify-center text-white hover:bg-white/10"
          >
            <ChevronDown className="w-5 h-5" />
          </button>
          <div className="text-right">
            <p className="text-3xl font-bold tracking-tight tabular-nums leading-none">{timeStr}</p>
            <p className="text-xs text-zinc-400 mt-1">{dateStr}</p>
          </div>
        </div>

        {/* Live lyric line */}
        {activeLyricText && (
          <button
            type="button"
            onClick={() => {
              setLockScreenOpen(false);
              setLyricsOpen(true);
            }}
            className="relative z-10 w-full max-w-md text-right text-sm font-semibold text-white/90 truncate my-3"
          >
            {activeLyricText}
          </button>
        )}

        {/* Frosted Center Player Card */}
        <div className="relative z-10 w-full max-w-md rounded-3xl zyro-glass-strong p-5 sm:p-6 shadow-2xl space-y-5">
          <ArtworkImage
            src={currentTrack.artwork}
            alt={currentTrack.title}
            fallbackKind={isRadio ? 'radio' : 'album'}
            className="w-full aspect-square rounded-2xl shadow-2xl"
          />

          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xl font-bold truncate">{currentTrack.title}</p>
              <p className="text-sm text-zinc-400 truncate mt-0.5">{currentTrack.artist}</p>
            </div>
            <AudioLines className={`w-5 h-5 shrink-0 ${isPlaying ? 'text-white' : 'text-zinc-500'}`} />
          </div>

          {!isRadio && (
            <div className="space-y-1.5">
              <input
                type="range"
                min={0}
                max={Math.max(1, duration)}
                step={0.5}
                value={Math.min(currentTime, duration || 1)}
                onChange={(e) => seekTo(Number(e.target.value))}
                aria-label="Seek track"
                className="w-full zyro-slider"
                style={{
                  background: `linear-gradient(to right, #ffffff ${progressPct}%, rgba(255,255,255,0.2) ${progressPct}%)`,
                  borderRadius: '9999px',
                  height: '4px',
                }}
              />
              <div className="flex justify-between text-[11px] font-mono tabular-nums text-zinc-400">
                <span>{formatTime(currentTime)}</span>
                <span>{formatRemainingTime(currentTime, duration)}</span>
              </div>
            </div>
          )}

          <div className="flex items-center justify-center gap-9 py-1">
            <button
              type="button"
              onClick={prevTrack}
              aria-label="Previous track"
              className="w-12 h-12 rounded-full hover:bg-white/10 flex items-center justify-center"
            >
              <SkipBack className="w-7 h-7 fill-white" />
            </button>
            <button
              type="button"
              onClick={togglePlayPause}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-16 h-16 rounded-full bg-white text-black flex items-center justify-center hover:bg-zinc-200 transition-colors"
            >
              {isBuffering ? (
                <Loader2 className="w-7 h-7 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-7 h-7 fill-black" />
              ) : (
                <Play className="w-7 h-7 fill-black ml-1" />
              )}
            </button>
            <button
              type="button"
              onClick={nextTrack}
              aria-label="Next track"
              className="w-12 h-12 rounded-full hover:bg-white/10 flex items-center justify-center"
            >
              <SkipForward className="w-7 h-7 fill-white" />
            </button>
          </div>

          <div className="flex items-center gap-3">
            <Volume1 className="w-4 h-4 text-zinc-400 shrink-0" />
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={muted ? 0 : volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label="Volume"
              className="w-full zyro-slider"
              style={{
                background: `linear-gradient(to right, #ffffff ${(muted ? 0 : volume) * 100}%, rgba(255,255,255,0.2) ${(muted ? 0 : volume) * 100}%)`,
                borderRadius: '9999px',
                height: '4px',
              }}
            />
            <Volume2 className="w-4 h-4 text-zinc-400 shrink-0" />
          </div>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setDeviceModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 hover:bg-white/15 text-xs text-zinc-200 transition-colors"
            >
              <Headphones className="w-3.5 h-3.5" />
              <span className="truncate max-w-[200px]">{selectedDeviceLabel}</span>
            </button>
          </div>
        </div>

        <div className="h-2" />
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[60] bg-[#09090b] text-white flex flex-col overflow-y-auto">
      {/* Desaturated Charcoal Ambient Artwork Backdrop */}
      {currentTrack.artwork && (
        <img
          src={currentTrack.artwork}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="fixed inset-0 w-full h-full object-cover scale-125 blur-3xl opacity-25 grayscale-[65%] pointer-events-none"
        />
      )}
      <div className="fixed inset-0 bg-gradient-to-b from-black/55 via-[#0d0d10]/80 to-black/95 pointer-events-none" />

      <div className="relative z-10 w-full max-w-md mx-auto flex-1 flex flex-col justify-between px-6 pt-3 pb-7 min-h-full">
        {/* Top Handle & Context */}
        <div>
          <button
            type="button"
            onClick={() => setPlayerOpen(false)}
            aria-label="Collapse player"
            className="w-11 h-1.5 rounded-full bg-white/30 mx-auto block mb-3 hover:bg-white/50 transition-colors"
          />
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setPlayerOpen(false)}
              aria-label="Minimize player"
              className="w-10 h-10 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-300"
            >
              <ChevronDown className="w-5 h-5" />
            </button>
            <p className="text-xs font-medium text-zinc-300 truncate px-2">
              {playContextLabel}
            </p>
            <button
              type="button"
              onClick={() => setLockScreenOpen(true)}
              aria-label="Ambient focus player"
              title="Ambient Focus Mode"
              className="w-10 h-10 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-300"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Large Square Album Artwork */}
        <div className="my-4">
          <ArtworkImage
            src={currentTrack.artwork}
            alt={currentTrack.title}
            fallbackKind={isRadio ? 'radio' : 'album'}
            className="w-full aspect-square rounded-2xl shadow-[0_24px_60px_rgba(0,0,0,0.8)] border border-white/[0.08]"
          />
        </div>

        {/* Track Info, Actions, Lyric Preview, Progress, Transport, Volume & Bottom Utilities */}
        <div className="space-y-5">
          {/* Title + Artist + Favorite & More */}
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-2xl font-bold tracking-tight truncate leading-tight">
                {currentTrack.title}
              </h2>
              <p className="text-base text-zinc-400 truncate mt-0.5">{currentTrack.artist}</p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!isRadio && (
                <button
                  type="button"
                  disabled={isDownloading}
                  onClick={() => {
                    if (downloaded) {
                      setDownloadSheetTrack(currentTrack);
                    } else {
                      void downloadTrack(currentTrack);
                    }
                  }}
                  aria-label={
                    downloaded ? 'Manage offline download and lyrics' : 'Download song and lyrics offline'
                  }
                  title={downloaded ? 'Saved offline — tap to manage' : 'Download song & lyrics'}
                  className={`w-10 h-10 rounded-full flex items-center justify-center border transition-colors ${
                    downloaded
                      ? 'bg-white text-black border-white'
                      : 'bg-white/10 text-white border-white/15 hover:bg-white/15'
                  }`}
                >
                  {isDownloading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : downloaded ? (
                    <Check className="w-4 h-4" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => toggleLike(currentTrack)}
                aria-label={liked ? 'Remove from favorites' : 'Add to favorites'}
                className={`w-10 h-10 rounded-full flex items-center justify-center border transition-colors ${
                  liked
                    ? 'bg-white text-black border-white'
                    : 'bg-white/10 text-white border-white/15 hover:bg-white/15'
                }`}
              >
                <Star className={`w-4 h-4 ${liked ? 'fill-black' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => setMenuTrack(currentTrack)}
                aria-label="More options"
                className="w-10 h-10 rounded-full bg-white/10 border border-white/15 hover:bg-white/15 flex items-center justify-center text-white transition-colors"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Playback Error Notice */}
          {playbackError && (
            <div className="rounded-2xl bg-zinc-900/95 border border-white/15 px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-zinc-200">
              <AlertCircle className="w-4 h-4 text-white shrink-0" />
              <span className="flex-1 leading-snug">{playbackError}</span>
              {!isOnline && !isRadio && !offlineEntry?.hasOfflineAudio && (
                <button
                  type="button"
                  onClick={() => setDownloadSheetTrack(currentTrack)}
                  className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white font-semibold whitespace-nowrap shrink-0"
                >
                  Attach Audio
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  clearPlaybackError();
                  nextTrack();
                }}
                className="px-2.5 py-1 rounded-lg bg-white text-black font-semibold whitespace-nowrap shrink-0"
              >
                Next
              </button>
            </div>
          )}

          {/* Inline Live Synced Lyric Preview (taps into full lyrics screen) */}
          {!isRadio && (
            <button
              type="button"
              onClick={() => setLyricsOpen(true)}
              className="w-full flex items-center gap-1.5 text-left group min-h-[24px]"
            >
              <span className="text-sm font-medium text-zinc-200 group-hover:text-white truncate transition-colors">
                {activeLyricText || 'View synced or custom lyrics'}
              </span>
              <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
            </button>
          )}

          {/* Scrubber + Elapsed / Quality Indicator / Remaining */}
          <div className="space-y-2">
            {isRadio ? (
              <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                <div className="h-full w-full bg-white/75" />
              </div>
            ) : (
              <input
                type="range"
                min={0}
                max={Math.max(1, duration)}
                step={0.5}
                value={Math.min(currentTime, duration || 1)}
                onChange={(e) => seekTo(Number(e.target.value))}
                aria-label="Playback progress"
                className="w-full zyro-slider"
                style={{
                  background: `linear-gradient(to right, #ffffff ${progressPct}%, rgba(255,255,255,0.22) ${progressPct}%)`,
                  borderRadius: '9999px',
                  height: '5px',
                }}
              />
            )}

            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span className="font-mono tabular-nums">
                {isRadio ? 'LIVE' : formatTime(currentTime)}
              </span>

              <span className="inline-flex items-center gap-1.5 text-zinc-300 font-medium">
                <AudioLines className="w-3.5 h-3.5" />
                <span>
                  {offlineEntry?.hasOfflineAudio
                    ? `${currentTrack.qualityLabel} · Offline`
                    : currentTrack.qualityLabel}
                </span>
              </span>

              <span className="font-mono tabular-nums">
                {isRadio ? 'STREAM' : formatRemainingTime(currentTime, duration)}
              </span>
            </div>
          </div>

          {/* Primary Transport Controls */}
          <div className="flex items-center justify-between px-1">
            <button
              type="button"
              onClick={toggleShuffle}
              aria-label="Toggle shuffle"
              className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${
                shuffle ? 'text-white bg-white/15' : 'text-zinc-500 hover:text-zinc-200'
              }`}
            >
              <Shuffle className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={prevTrack}
              aria-label="Previous track"
              className="w-12 h-12 rounded-full hover:bg-white/10 flex items-center justify-center text-white transition-colors"
            >
              <SkipBack className="w-8 h-8 fill-white" />
            </button>

            <button
              type="button"
              onClick={togglePlayPause}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-16 h-16 rounded-full bg-white text-black hover:bg-zinc-200 active:scale-95 flex items-center justify-center transition-all shadow-lg"
            >
              {isBuffering ? (
                <Loader2 className="w-7 h-7 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-8 h-8 fill-black" />
              ) : (
                <Play className="w-8 h-8 fill-black ml-1" />
              )}
            </button>

            <button
              type="button"
              onClick={nextTrack}
              aria-label="Next track"
              className="w-12 h-12 rounded-full hover:bg-white/10 flex items-center justify-center text-white transition-colors"
            >
              <SkipForward className="w-8 h-8 fill-white" />
            </button>

            <button
              type="button"
              onClick={cycleRepeat}
              aria-label={`Repeat: ${repeat}`}
              className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${
                repeat !== 'off' ? 'text-white bg-white/15' : 'text-zinc-500 hover:text-zinc-200'
              }`}
            >
              {repeat === 'one' ? (
                <Repeat1 className="w-5 h-5" />
              ) : (
                <Repeat className="w-5 h-5" />
              )}
            </button>
          </div>

          {/* Volume Slider */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute' : 'Mute'}
              className="text-zinc-400 hover:text-white p-1"
            >
              {muted || volume === 0 ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume1 className="w-4 h-4" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={muted ? 0 : volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label="Volume"
              className="w-full zyro-slider"
              style={{
                background: `linear-gradient(to right, #ffffff ${(muted ? 0 : volume) * 100}%, rgba(255,255,255,0.22) ${(muted ? 0 : volume) * 100}%)`,
                borderRadius: '9999px',
                height: '4px',
              }}
            />
            <Volume2 className="w-4 h-4 text-zinc-400 shrink-0" />
          </div>

          {/* Bottom 3-Icon Utility Row: Lyrics | Output Device | Queue */}
          <div className="pt-1">
            <div className="grid grid-cols-3 items-center">
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => setLyricsOpen(true)}
                  aria-label="Open lyrics"
                  className="w-12 h-12 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-300 hover:text-white transition-colors"
                >
                  <MessageSquareQuote className="w-5 h-5" />
                </button>
              </div>
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => setDeviceModalOpen(true)}
                  aria-label="Select audio output device"
                  className="w-12 h-12 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-300 hover:text-white transition-colors"
                >
                  <Headphones className="w-5 h-5" />
                </button>
              </div>
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => setQueueOpen(true)}
                  aria-label="Open queue"
                  className="w-12 h-12 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-300 hover:text-white transition-colors"
                >
                  <ListMusic className="w-5 h-5" />
                </button>
              </div>
            </div>
            <p className="text-center text-xs text-zinc-400 mt-0.5 truncate">
              {selectedDeviceLabel}
            </p>
          </div>
        </div>
      </div>

      {/* Audio Output & Listen Together Modal */}
      {deviceModalOpen && (
        <div
          className="fixed inset-0 z-[85] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setDeviceModalOpen(false)}
        >
          <div
            className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl zyro-glass-strong p-5 pb-8 sm:pb-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">Audio Output &amp; Sync</h3>
              <button
                type="button"
                onClick={() => setDeviceModalOpen(false)}
                className="w-9 h-9 rounded-full bg-white/8 flex items-center justify-center text-zinc-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              {audioDevices.map((dev) => {
                const active = dev.deviceId === selectedDeviceId;
                return (
                  <button
                    key={dev.deviceId}
                    type="button"
                    onClick={() => {
                      selectAudioDevice(dev.deviceId);
                      setDeviceModalOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-sm transition-colors ${
                      active
                        ? 'bg-white text-black font-semibold'
                        : 'bg-zinc-900/90 text-zinc-200 hover:bg-zinc-800'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Headphones className="w-4 h-4 shrink-0" />
                      <span className="truncate">{dev.label}</span>
                    </span>
                    {active && <span className="text-[11px]">Active</span>}
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => {
                  setDeviceModalOpen(false);
                  setPlayerOpen(false);
                  navigate({ kind: 'listen_together' });
                }}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-sm text-white transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <Users className="w-4 h-4" />
                  <span>Open Listen Together Room</span>
                </span>
                <ChevronRight className="w-4 h-4 text-zinc-400" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
