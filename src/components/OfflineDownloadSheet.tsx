import {
  Check,
  Download,
  FileText,
  HardDriveDownload,
  Loader2,
  MessageSquareQuote,
  Music2,
  Play,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { useZyro } from '../context/ZyroContext';
import {
  exportAudioBlobToDevice,
  exportLyricsAsLrcFile,
  formatBytes,
  getOfflineAudioBlob,
} from '../lib/offlineStore';
import { ArtworkImage } from './ArtworkImage';

export function OfflineDownloadSheet() {
  const {
    downloadSheetTrack,
    setDownloadSheetTrack,
    getOfflineDownload,
    downloadingIds,
    downloadTrack,
    attachAudioToDownload,
    removeDownload,
    playTrack,
    setPlayerOpen,
    setLyricsOpen,
    showToast,
  } = useZyro();

  const fileRef = useRef<HTMLInputElement | null>(null);
  const [attaching, setAttaching] = useState(false);

  if (!downloadSheetTrack) return null;

  const entry = getOfflineDownload(downloadSheetTrack.id);
  const isBusy = Boolean(downloadingIds[downloadSheetTrack.id]);

  const close = () => setDownloadSheetTrack(null);

  const handleAttachFile = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setAttaching(true);
    try {
      if (!entry) {
        await downloadTrack(downloadSheetTrack);
      }
      await attachAudioToDownload(downloadSheetTrack.id, file);
    } finally {
      setAttaching(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleSaveAudioToDevice = async () => {
    const rec = await getOfflineAudioBlob(downloadSheetTrack.id);
    if (!rec) {
      showToast('Attach a local audio file first to export audio');
      return;
    }
    exportAudioBlobToDevice(rec.blob, rec.fileName);
    showToast('Audio file downloaded to device');
  };

  const handleOpenOfflineLyrics = () => {
    const targetTrack = entry ? entry.track : downloadSheetTrack;
    playTrack(targetTrack, 'Offline Downloads');
    close();
    setPlayerOpen(true);
    setLyricsOpen(true);
  };

  return (
    <div
      className="fixed inset-0 z-[86] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      onClick={close}
    >
      <input
        ref={fileRef}
        type="file"
        accept="audio/*,.mp3,.wav,.flac,.ogg,.m4a,.aac,.opus"
        onChange={(e) => handleAttachFile(e.target.files)}
        className="hidden"
      />

      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl zyro-glass-strong p-5 pb-8 sm:pb-5 text-white shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-white/20 mx-auto sm:hidden" />

        {/* Track Header */}
        <div className="flex items-center gap-3 pb-3 border-b border-white/10">
          <ArtworkImage
            src={entry?.offlineArtworkUrl || downloadSheetTrack.artwork}
            alt={downloadSheetTrack.title}
            className="w-12 h-12 rounded-xl"
          />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-sm truncate">{downloadSheetTrack.title}</p>
            <p className="text-xs text-zinc-400 truncate mt-0.5">
              {downloadSheetTrack.artist}
              {entry ? ` · ${formatBytes(entry.sizeBytes)}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Close download manager"
            className="w-9 h-9 rounded-full bg-white/8 hover:bg-white/15 flex items-center justify-center text-zinc-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Not Downloaded Yet */}
        {!entry ? (
          <div className="space-y-4 py-2">
            <p className="text-xs text-zinc-400 leading-relaxed">
              {downloadSheetTrack.source === 'open_audio'
                ? 'Direct 1-click full MP3 audio + synced lyrics download — plays 100% offline without internet.'
                : 'Save this track for offline use in ZYRO. Synced lyrics and artwork are stored automatically; local/attached audio files are stored for full offline playback.'}
            </p>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => downloadTrack(downloadSheetTrack)}
              className="w-full h-11 rounded-2xl bg-white text-black hover:bg-zinc-200 disabled:opacity-50 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              {isBusy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving Offline...
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  Download Song &amp; Lyrics
                </>
              )}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Offline Lyrics Status */}
            <div className="rounded-2xl bg-zinc-900/90 border border-white/[0.08] p-3.5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <MessageSquareQuote className="w-4 h-4 text-white shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-white">Offline Lyrics</p>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      {entry.lyrics.lines.length > 0
                        ? `${entry.lyrics.synced ? 'Time-synced' : 'Plain'} lyrics saved (${entry.lyrics.lines.length} lines)`
                        : entry.lyrics.instrumental
                          ? 'Instrumental track'
                          : 'No lyrics found yet — add custom lyrics in Lyrics view'}
                    </p>
                  </div>
                </div>
                {entry.lyrics.lines.length > 0 && (
                  <span className="w-6 h-6 rounded-full bg-white text-black flex items-center justify-center shrink-0">
                    <Check className="w-3.5 h-3.5" />
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleOpenOfflineLyrics}
                  className="h-9 px-3 rounded-xl bg-white text-black hover:bg-zinc-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <MessageSquareQuote className="w-3.5 h-3.5" />
                  View Lyrics
                </button>
                <button
                  type="button"
                  disabled={entry.lyrics.lines.length === 0}
                  onClick={() => {
                    exportLyricsAsLrcFile(entry.track, entry.lyrics);
                    showToast('Lyrics file saved to device');
                  }}
                  className="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs font-medium text-white inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Export {entry.lyrics.synced ? '.LRC' : '.TXT'}
                </button>
              </div>
            </div>

            {/* Offline Audio Status */}
            <div className="rounded-2xl bg-zinc-900/90 border border-white/[0.08] p-3.5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Music2 className="w-4 h-4 text-white shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-white">Offline Audio</p>
                    <p className="text-xs text-zinc-400 mt-0.5 leading-snug">
                      {entry.hasOfflineAudio
                        ? `Stored offline (${entry.audioFileName || 'Local Audio'}) — plays without internet`
                        : 'YouTube Music streams cannot be saved directly. Attach your own MP3/FLAC/WAV file for full offline playback.'}
                    </p>
                  </div>
                </div>
                {entry.hasOfflineAudio && (
                  <span className="w-6 h-6 rounded-full bg-white text-black flex items-center justify-center shrink-0">
                    <Check className="w-3.5 h-3.5" />
                  </span>
                )}
              </div>

              {entry.hasOfflineAudio ? (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      playTrack(entry.track, 'Offline Downloads');
                      close();
                    }}
                    className="h-9 px-3 rounded-xl bg-white text-black hover:bg-zinc-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Play className="w-3.5 h-3.5 fill-black" />
                    Play Offline
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveAudioToDevice}
                    className="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <HardDriveDownload className="w-3.5 h-3.5" />
                    Save File
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={attaching}
                  onClick={() => fileRef.current?.click()}
                  className="w-full h-10 px-3 rounded-xl bg-white/10 hover:bg-white hover:text-black text-xs font-semibold text-white inline-flex items-center justify-center gap-2 transition-colors"
                >
                  {attaching ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Saving audio...
                    </>
                  ) : (
                    <>
                      <Upload className="w-3.5 h-3.5" />
                      Attach Local Audio (MP3 / FLAC / WAV)
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Refresh Lyrics / Remove */}
            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => downloadTrack(downloadSheetTrack)}
                className="text-xs text-zinc-400 hover:text-white transition-colors"
              >
                {isBusy ? 'Updating...' : 'Refresh saved lyrics'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await removeDownload(entry.id);
                  close();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/8 hover:bg-white/15 text-xs font-medium text-zinc-200 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove Download
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
