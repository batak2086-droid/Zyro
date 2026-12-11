import {
  Check,
  Disc3,
  Download,
  Heart,
  ListEnd,
  ListPlus,
  ListStart,
  Loader2,
  Plus,
  Radio,
  Share2,
  User,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useZyro } from '../context/ZyroContext';
import { ArtworkImage } from './ArtworkImage';

export function TrackMenuSheet() {
  const {
    menuTrack,
    setMenuTrack,
    isLiked,
    toggleLike,
    isDownloaded,
    downloadingIds,
    downloadTrack,
    setDownloadSheetTrack,
    playNextInQueue,
    addToQueue,
    startSongRadio,
    playlists,
    addTrackToPlaylist,
    createPlaylist,
    navigate,
    showToast,
  } = useZyro();

  const [pickingPlaylist, setPickingPlaylist] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');

  if (!menuTrack) return null;

  const liked = isLiked(menuTrack.id);
  const downloaded = isDownloaded(menuTrack.id);
  const isDownloading = Boolean(downloadingIds[menuTrack.id]);
  const isRadio = menuTrack.source === 'radio';

  const close = () => {
    setPickingPlaylist(false);
    setNewPlaylistName('');
    setMenuTrack(null);
  };

  const handleShare = async () => {
    const shareText = `${menuTrack.title} — ${menuTrack.artist} on ZYRO`;
    try {
      if (navigator.share) {
        await navigator.share({ title: menuTrack.title, text: shareText });
      } else {
        await navigator.clipboard.writeText(shareText);
        showToast('Track info copied');
      }
    } catch {
      // cancelled
    }
    close();
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      onClick={close}
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl zyro-glass-strong p-5 pb-8 sm:pb-5 text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-4 sm:hidden" />

        <div className="flex items-center gap-3 pb-4 border-b border-white/10">
          <ArtworkImage
            src={menuTrack.artwork}
            alt={menuTrack.title}
            className="w-12 h-12 rounded-xl"
          />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-sm truncate">{menuTrack.title}</p>
            <p className="text-xs text-zinc-400 truncate">
              {menuTrack.artist} · {menuTrack.qualityLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Close track options"
            className="w-10 h-10 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-zinc-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!pickingPlaylist ? (
          <div className="mt-2 space-y-1">
            <button
              type="button"
              onClick={() => {
                toggleLike(menuTrack);
                close();
              }}
              className="w-full flex items-center gap-3.5 px-3 py-3 rounded-xl hover:bg-white/8 transition-colors text-left text-sm"
            >
              <Heart className={`w-5 h-5 ${liked ? 'fill-white text-white' : 'text-zinc-300'}`} />
              <span>{liked ? 'Remove from Liked Songs' : 'Add to Liked Songs'}</span>
            </button>

            {!isRadio && (
              <button
                type="button"
                disabled={isDownloading}
                onClick={() => {
                  const trackToHandle = menuTrack;
                  close();
                  if (downloaded) {
                    setDownloadSheetTrack(trackToHandle);
                  } else {
                    void downloadTrack(trackToHandle);
                  }
                }}
                className="w-full flex items-center gap-3.5 px-3 py-3 rounded-xl hover:bg-white/8 transition-colors text-left text-sm disabled:opacity-50"
              >
                {isDownloading ? (
                  <Loader2 className="w-5 h-5 text-white animate-spin" />
                ) : downloaded ? (
                  <Check className="w-5 h-5 text-white" />
                ) : (
                  <Download className="w-5 h-5 text-zinc-300" />
                )}
                <span>
                  {isDownloading
                    ? 'Saving Offline...'
                    : downloaded
                      ? 'Offline Download & Lyrics (Saved)'
                      : 'Download Song & Lyrics Offline'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                playNextInQueue(menuTrack);
                close();
              }}
              className="w-full flex items-center gap-3.5 px-3 py-3 rounded-xl hover:bg-white/8 transition-colors text-left text-sm"
            >
              <ListStart className="w-5 h-5 text-zinc-300" />
              <span>Play Next</span>
            </button>

            <button
              type="button"
              onClick={() => {
                addToQueue(menuTrack);
                close();
              }}
              className="w-full flex items-center gap-3.5 px-3 py-3 rounded-xl hover:bg-white/8 transition-colors text-left text-sm"
            >
              <ListEnd className="w-5 h-5 text-zinc-300" />
              <span>Add to Queue</span>
            </button>

            <button
              type="button"
              onClick={() => setPickingPlaylist(true)}
              className="w-full flex items-center gap-3.5 px-3 py-3 rounded-xl hover:bg-white/8 transition-colors text-left text-sm"
            >
              <ListPlus className="w-5 h-5 text-zinc-300" />
              <span>Add to Playlist</span>
            </button>

            {menuTrack.videoId && (
              <button
                type="button"
                onClick={() => {
                  startSongRadio(menuTrack);
                  close();
                }}
                className="w-full flex items-center gap-3.5 px-3 py-3 rounded-xl hover:bg-white/8 transition-colors text-left text-sm"
              >
                <Radio className="w-5 h-5 text-zinc-300" />
                <span>Start Song Radio</span>
              </button>
            )}

            {menuTrack.albumId && (
              <button
                type="button"
                onClick={() => {
                  navigate({ kind: 'album', albumId: menuTrack.albumId! });
                  close();
                }}
                className="w-full flex items-center gap-3.5 px-3 py-3 rounded-xl hover:bg-white/8 transition-colors text-left text-sm"
              >
                <Disc3 className="w-5 h-5 text-zinc-300" />
                <span>Go to Album</span>
              </button>
            )}

            {menuTrack.artistId && (
              <button
                type="button"
                onClick={() => {
                  navigate({ kind: 'artist', artistId: menuTrack.artistId! });
                  close();
                }}
                className="w-full flex items-center gap-3.5 px-3 py-3 rounded-xl hover:bg-white/8 transition-colors text-left text-sm"
              >
                <User className="w-5 h-5 text-zinc-300" />
                <span>Go to Artist</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleShare}
              className="w-full flex items-center gap-3.5 px-3 py-3 rounded-xl hover:bg-white/8 transition-colors text-left text-sm"
            >
              <Share2 className="w-5 h-5 text-zinc-300" />
              <span>Share Track</span>
            </button>
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newPlaylistName}
                onChange={(e) => setNewPlaylistName(e.target.value)}
                placeholder="New playlist name..."
                className="flex-1 bg-zinc-900 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/30"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newPlaylistName.trim()) return;
                  createPlaylist(newPlaylistName.trim(), '', [menuTrack]);
                  close();
                }}
                className="h-10 px-4 rounded-xl bg-white text-black font-semibold text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:bg-zinc-200 transition-colors"
              >
                <Plus className="w-4 h-4" />
                Create
              </button>
            </div>

            <div className="max-h-60 overflow-y-auto space-y-1">
              {playlists.length === 0 ? (
                <p className="text-xs text-zinc-500 py-6 text-center">
                  No playlists yet. Create your first one above.
                </p>
              ) : (
                playlists.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => {
                      addTrackToPlaylist(pl.id, menuTrack);
                      close();
                    }}
                    className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-white/8 transition-colors text-left"
                  >
                    <ArtworkImage
                      src={pl.artwork || pl.tracks[0]?.artwork}
                      alt={pl.name}
                      className="w-10 h-10 rounded-lg"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{pl.name}</p>
                      <p className="text-xs text-zinc-400">
                        {pl.tracks.length} {pl.tracks.length === 1 ? 'track' : 'tracks'}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
