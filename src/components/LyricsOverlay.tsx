import {
  Check,
  ChevronDown,
  Download,
  Edit3,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Star,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useZyro } from '../context/ZyroContext';
import { ArtworkImage } from './ArtworkImage';

export function LyricsOverlay() {
  const {
    lyricsOpen,
    setLyricsOpen,
    currentTrack,
    currentTime,
    isPlaying,
    togglePlayPause,
    seekTo,
    lyrics,
    lyricsLoading,
    saveCustomLyrics,
    clearCustomLyrics,
    isLiked,
    toggleLike,
    isDownloaded,
    downloadingIds,
    downloadTrack,
    setDownloadSheetTrack,
    showToast,
  } = useZyro();

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [manualScroll, setManualScroll] = useState(false);
  const manualTimerRef = useRef<number | null>(null);
  const activeLineRef = useRef<HTMLButtonElement | null>(null);

  const activeIndex = useMemo(() => {
    if (!lyrics || !lyrics.synced || lyrics.lines.length === 0) return -1;
    const nowMs = currentTime * 1000;
    let idx = -1;
    for (let i = 0; i < lyrics.lines.length; i++) {
      if (lyrics.lines[i].timeMs <= nowMs + 250) idx = i;
      else break;
    }
    return idx;
  }, [lyrics, currentTime]);

  useEffect(() => {
    if (!lyricsOpen || manualScroll || activeIndex < 0) return;
    activeLineRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  }, [activeIndex, lyricsOpen, manualScroll]);

  useEffect(() => {
    return () => {
      if (manualTimerRef.current) window.clearTimeout(manualTimerRef.current);
    };
  }, []);

  if (!lyricsOpen || !currentTrack) return null;

  const liked = isLiked(currentTrack.id);
  const downloaded = isDownloaded(currentTrack.id);
  const isDownloading = Boolean(downloadingIds[currentTrack.id]);
  const isRadio = currentTrack.source === 'radio';

  const handleManualScroll = () => {
    setManualScroll(true);
    if (manualTimerRef.current) window.clearTimeout(manualTimerRef.current);
    manualTimerRef.current = window.setTimeout(() => setManualScroll(false), 6000);
  };

  const handleShareLyrics = async () => {
    const snippet =
      activeIndex >= 0 && lyrics?.lines[activeIndex]
        ? `"${lyrics.lines[activeIndex].text}" — ${currentTrack.title} by ${currentTrack.artist}`
        : `${currentTrack.title} by ${currentTrack.artist} on ZYRO`;
    try {
      if (navigator.share) {
        await navigator.share({ title: currentTrack.title, text: snippet });
      } else {
        await navigator.clipboard.writeText(snippet);
        showToast('Lyric line copied');
      }
    } catch {
      // cancelled
    }
  };

  return (
    <div className="fixed inset-0 z-[72] bg-[#0a0a0c] text-white flex flex-col">
      {currentTrack.artwork && (
        <img
          src={currentTrack.artwork}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="fixed inset-0 w-full h-full object-cover scale-125 blur-3xl opacity-25 grayscale-[65%] pointer-events-none"
        />
      )}
      <div className="fixed inset-0 bg-gradient-to-b from-black/65 via-[#0d0d10]/80 to-black/95 pointer-events-none" />

      {/* Top Header */}
      <div className="relative z-10 w-full max-w-2xl mx-auto px-5 pt-3 pb-4">
        <button
          type="button"
          onClick={() => setLyricsOpen(false)}
          aria-label="Close lyrics"
          className="w-11 h-1.5 rounded-full bg-white/30 mx-auto block mb-4"
        />

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <ArtworkImage
              src={currentTrack.artwork}
              alt={currentTrack.title}
              className="w-12 h-12 rounded-xl"
            />
            <div className="min-w-0">
              <p className="text-base font-bold truncate leading-tight">{currentTrack.title}</p>
              <p className="text-sm text-zinc-400 truncate mt-0.5">{currentTrack.artist}</p>
            </div>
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
                aria-label={downloaded ? 'Offline download saved' : 'Save song and lyrics offline'}
                title={downloaded ? 'Saved offline — tap to manage' : 'Download song & lyrics offline'}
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
              aria-label={liked ? 'Unfavorite' : 'Favorite'}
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
              onClick={handleShareLyrics}
              aria-label="Share lyrics"
              className="w-10 h-10 rounded-full bg-white/10 border border-white/15 hover:bg-white/15 flex items-center justify-center text-white"
            >
              <Share2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft(lyrics?.plainText || '');
                setEditing((v) => !v);
              }}
              aria-label="Add or edit custom lyrics"
              title="Add or edit custom LRC lyrics"
              className={`w-10 h-10 rounded-full border flex items-center justify-center transition-colors ${
                editing
                  ? 'bg-white text-black border-white'
                  : 'bg-white/10 text-white border-white/15 hover:bg-white/15'
              }`}
            >
              <Edit3 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setLyricsOpen(false)}
              aria-label="Close lyrics screen"
              className="w-10 h-10 rounded-full bg-white/10 border border-white/15 hover:bg-white/15 flex items-center justify-center text-white"
            >
              <ChevronDown className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Scrollable Lyrics Canvas */}
      <div
        onWheel={handleManualScroll}
        onTouchMove={handleManualScroll}
        className="relative z-10 flex-1 overflow-y-auto px-6 sm:px-10 py-6 max-w-2xl w-full mx-auto no-scrollbar"
      >
        {editing ? (
          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-semibold">Custom Lyrics</h3>
              <p className="text-xs text-zinc-400 mt-1">
                Paste plain text or time-synced LRC lines (for example{' '}
                <code className="font-mono text-zinc-300">[00:14.10] Your lyric line</code>). Saved locally for this track.
              </p>
            </div>
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={12}
              placeholder="[00:12.00] First line&#10;[00:16.50] Second line"
              className="w-full rounded-2xl bg-zinc-900/90 border border-white/15 p-4 text-sm font-mono text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/35"
            />
            <div className="flex items-center justify-between gap-2">
              {lyrics?.source === 'user' ? (
                <button
                  type="button"
                  onClick={() => {
                    clearCustomLyrics(currentTrack.id);
                    setEditing(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-white/10 text-xs text-zinc-300 hover:text-white"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Use LRCLIB
                </button>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="px-4 py-2.5 rounded-xl text-xs text-zinc-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    saveCustomLyrics(currentTrack.id, draft);
                    setEditing(false);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-white text-black text-xs font-semibold hover:bg-zinc-200 transition-colors"
                >
                  Save Lyrics
                </button>
              </div>
            </div>
          </div>
        ) : lyricsLoading ? (
          <div className="h-full flex flex-col items-center justify-center gap-3 text-zinc-400 py-20">
            <Loader2 className="w-6 h-6 animate-spin text-white" />
            <p className="text-sm">Fetching synchronized lyrics...</p>
          </div>
        ) : lyrics?.instrumental ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-24 space-y-2">
            <p className="text-2xl font-bold text-white">Instrumental</p>
            <p className="text-sm text-zinc-400">Enjoy the music without vocals.</p>
          </div>
        ) : lyrics && lyrics.lines.length > 0 ? (
          <div className="space-y-6 pb-32 pt-6">
            {lyrics.lines.map((line, idx) => {
              const isActive = lyrics.synced ? idx === activeIndex : false;
              const isPast = lyrics.synced && activeIndex >= 0 && idx < activeIndex;
              return (
                <button
                  key={`${line.timeMs}-${idx}`}
                  ref={isActive ? activeLineRef : null}
                  type="button"
                  onClick={() => {
                    if (lyrics.synced) {
                      seekTo(line.timeMs / 1000);
                      setManualScroll(false);
                    }
                  }}
                  className={`block w-full text-left text-2xl sm:text-[30px] font-bold leading-snug tracking-tight transition-all duration-300 ${
                    lyrics.synced ? 'cursor-pointer' : 'cursor-default'
                  } ${
                    isActive
                      ? 'text-white scale-[1.01] origin-left'
                      : !lyrics.synced
                        ? 'text-zinc-200'
                        : isPast
                          ? 'text-white/30 hover:text-white/60'
                          : 'text-white/45 hover:text-white/75'
                  }`}
                >
                  {line.text}
                </button>
              );
            })}
            <p className="pt-8 text-xs text-zinc-500">
              {downloaded
                ? lyrics.synced
                  ? 'Saved Offline · Time-synced lyrics'
                  : 'Saved Offline · Plain lyrics'
                : lyrics.source === 'user'
                  ? 'Source: User-provided custom lyrics'
                  : lyrics.synced
                    ? 'Source: LRCLIB · Time-synced lyrics'
                    : 'Source: LRCLIB · Plain lyrics'}
            </p>
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-center py-20 space-y-4">
            <p className="text-xl font-semibold text-white">No lyrics available for this track</p>
            <p className="text-sm text-zinc-400 max-w-xs">
              ZYRO fetches licensed/open lyrics from LRCLIB and never fabricates copyrighted lyrics.
              You can paste your own LRC or plain lyrics for this track.
            </p>
            <button
              type="button"
              onClick={() => {
                setDraft('');
                setEditing(true);
              }}
              className="px-5 py-2.5 rounded-full bg-white text-black text-xs font-semibold hover:bg-zinc-200 transition-colors"
            >
              Add Custom Lyrics
            </button>
          </div>
        )}
      </div>

      {/* Bottom Compact Playback Control Bar */}
      <div className="relative z-10 w-full max-w-2xl mx-auto px-6 py-4 flex items-center justify-between border-t border-white/[0.08] bg-black/40 backdrop-blur-md">
        <span className="text-xs text-zinc-400">
          {downloaded
            ? lyrics?.synced
              ? 'Available offline · Tap any line to seek'
              : 'Available offline'
            : lyrics?.synced
              ? 'Tap any line to seek'
              : 'Lyrics view'}
        </span>

        <div className="flex items-center gap-3">
          {manualScroll && lyrics?.synced && (
            <button
              type="button"
              onClick={() => setManualScroll(false)}
              className="px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/15 text-xs font-medium text-white"
            >
              Resume sync
            </button>
          )}
          <button
            type="button"
            onClick={togglePlayPause}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-11 h-11 rounded-full bg-white text-black flex items-center justify-center hover:bg-zinc-200 transition-colors"
          >
            {isPlaying ? (
              <Pause className="w-5 h-5 fill-black" />
            ) : (
              <Play className="w-5 h-5 fill-black ml-0.5" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
