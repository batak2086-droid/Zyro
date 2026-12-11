import {
  Check,
  Edit3,
  Loader2,
  MoreVertical,
  Play,
  Plus,
  SkipBack,
  SkipForward,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { ArtworkImage } from '../components/ArtworkImage';
import { useZyro } from '../context/ZyroContext';
import { zyroApi } from '../lib/api';
import { formatTime, formatTotalDuration } from '../lib/format';
import type { PlaylistDetail } from '../types/music';

export function PlaylistDetailView({
  playlistId,
  isUser = false,
}: {
  playlistId: string;
  isUser?: boolean;
}) {
  const {
    currentTrack,
    isPlaying,
    playQueue,
    prevTrack,
    nextTrack,
    setMenuTrack,
    playlists,
    updatePlaylist,
    removeTrackFromPlaylist,
    createPlaylist,
  } = useZyro();

  const userPl = isUser ? playlists.find((p) => p.id === playlistId) : undefined;

  const [remotePl, setRemotePl] = useState<PlaylistDetail | null>(null);
  const [loading, setLoading] = useState(!isUser);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [descDraft, setDescDraft] = useState('');
  const [savedCopy, setSavedCopy] = useState(false);

  useEffect(() => {
    if (isUser) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    zyroApi
      .getPlaylist(playlistId)
      .then((data) => {
        if (!cancelled) setRemotePl(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load playlist.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [playlistId, isUser]);

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center gap-3 text-zinc-400">
        <Loader2 className="w-6 h-6 animate-spin text-white" />
        <p className="text-xs">Loading playlist...</p>
      </div>
    );
  }

  const detail: PlaylistDetail | null = isUser
    ? userPl
      ? {
          id: userPl.id,
          title: userPl.name,
          author: userPl.source === 'spotify' ? 'Imported from Spotify' : 'Your Library',
          description: userPl.description,
          artwork: userPl.artwork || userPl.tracks[0]?.artwork || '',
          artworks: userPl.tracks
            .map((t) => t.artwork)
            .filter(Boolean)
            .filter((v, idx, arr) => arr.indexOf(v) === idx)
            .slice(0, 4),
          tracks: userPl.tracks,
          source: userPl.source || 'user',
        }
      : null
    : remotePl;

  if (error || !detail) {
    return (
      <div className="rounded-3xl zyro-card p-8 text-center">
        <p className="text-sm font-medium text-white">{error || 'Playlist not found.'}</p>
      </div>
    );
  }

  const totalSec = detail.tracks.reduce((acc, t) => acc + (t.durationSec || 0), 0);
  const durationLabel = detail.durationLabel || formatTotalDuration(totalSec);
  const collage = (detail.artworks && detail.artworks.length >= 4
    ? detail.artworks.slice(0, 4)
    : detail.tracks.map((t) => t.artwork).filter(Boolean).slice(0, 4));

  return (
    <div className="space-y-7 pb-8">
      {/* Fanned Stacked Collage Artwork Hero (reproducing attached playlist screenshot) */}
      <div className="flex flex-col items-center text-center pt-2">
        <div className="relative w-52 h-52 sm:w-56 sm:h-56 mb-5">
          {/* Fan cards behind main cover */}
          <div className="absolute inset-2 -translate-x-7 -rotate-10 rounded-2xl bg-zinc-900 border border-white/[0.08] overflow-hidden opacity-60">
            {collage[1] && (
              <img
                src={collage[1]}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            )}
          </div>
          <div className="absolute inset-2 translate-x-7 rotate-10 rounded-2xl bg-zinc-900 border border-white/[0.08] overflow-hidden opacity-60">
            {collage[2] && (
              <img
                src={collage[2]}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            )}
          </div>

          {/* Front 2x2 Mosaic or Single Cover */}
          {collage.length >= 4 ? (
            <div className="relative z-10 w-full h-full rounded-2xl overflow-hidden grid grid-cols-2 grid-rows-2 border border-white/15 shadow-[0_24px_55px_rgba(0,0,0,0.85)]">
              {collage.map((src, idx) => (
                <ArtworkImage key={idx} src={src} alt={detail.title} className="w-full h-full" />
              ))}
            </div>
          ) : (
            <ArtworkImage
              src={detail.artwork}
              alt={detail.title}
              className="relative z-10 w-full h-full rounded-2xl border border-white/15 shadow-[0_24px_55px_rgba(0,0,0,0.85)]"
            />
          )}
        </div>

        <p className="text-xs text-zinc-400">
          {detail.author}, {detail.tracks.length} tracks
        </p>

        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1.5 max-w-lg text-balance">
          {detail.title}
        </h1>

        <p className="text-xs text-zinc-500 mt-1.5 tabular-nums">
          Playlist · {detail.tracks.length} {detail.tracks.length === 1 ? 'Track' : 'Tracks'} ·{' '}
          {durationLabel}
        </p>

        {detail.description && (
          <p className="text-xs text-zinc-400 mt-2 max-w-md">{detail.description}</p>
        )}

        {/* Transport Pill + Edit / Save */}
        <div className="mt-5 flex items-center justify-center gap-3 w-full max-w-xs">
          <div className="flex-1 h-12 rounded-full bg-zinc-200 text-black flex items-center justify-around px-3 shadow-lg">
            <button
              type="button"
              onClick={prevTrack}
              aria-label="Previous"
              className="w-10 h-10 rounded-full hover:bg-black/10 flex items-center justify-center"
            >
              <SkipBack className="w-4 h-4 fill-black" />
            </button>
            <button
              type="button"
              onClick={() => playQueue(detail.tracks, 0, detail.title)}
              disabled={detail.tracks.length === 0}
              aria-label="Play playlist"
              className="w-10 h-10 rounded-full hover:bg-black/10 flex items-center justify-center disabled:opacity-40"
            >
              <Play className="w-5 h-5 fill-black ml-0.5" />
            </button>
            <button
              type="button"
              onClick={nextTrack}
              aria-label="Next"
              className="w-10 h-10 rounded-full hover:bg-black/10 flex items-center justify-center"
            >
              <SkipForward className="w-4 h-4 fill-black" />
            </button>
          </div>

          {isUser ? (
            <button
              type="button"
              onClick={() => {
                setNameDraft(detail.title);
                setDescDraft(detail.description || '');
                setEditing(true);
              }}
              aria-label="Edit playlist"
              className="w-12 h-12 rounded-full zyro-glass hover:bg-white/10 flex items-center justify-center text-white"
            >
              <Edit3 className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (savedCopy || detail.tracks.length === 0) return;
                createPlaylist(detail.title, detail.description || '', detail.tracks);
                setSavedCopy(true);
              }}
              aria-label="Save playlist to library"
              className={`w-12 h-12 rounded-full flex items-center justify-center border transition-colors ${
                savedCopy
                  ? 'bg-white text-black border-white'
                  : 'zyro-glass text-white hover:bg-white/10'
              }`}
            >
              {savedCopy ? <Check className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
            </button>
          )}
        </div>
      </div>

      {/* Top 3 Numbered Highlight Cards */}
      {detail.tracks.length >= 3 && (
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
          {detail.tracks.slice(0, 3).map((track, idx) => {
            const active = currentTrack?.id === track.id;
            return (
              <button
                key={`${track.id}-${idx}`}
                type="button"
                onClick={() => playQueue(detail.tracks, idx, detail.title)}
                className="rounded-2xl overflow-hidden zyro-card text-left"
              >
                <div className="relative">
                  <ArtworkImage
                    src={track.artwork}
                    alt={track.title}
                    isPlaying={active && isPlaying}
                    className="w-full aspect-square"
                  />
                  <span className="absolute top-2 left-2 w-6 h-6 rounded-full bg-black/70 backdrop-blur-md text-xs font-bold text-white flex items-center justify-center tabular-nums">
                    {idx + 1}
                  </span>
                </div>
                <div className="p-2.5">
                  <p className="text-xs font-semibold text-white truncate">{track.title}</p>
                  <p className="text-[11px] text-zinc-400 truncate mt-0.5">{track.artist}</p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Track Rows */}
      {detail.tracks.length === 0 ? (
        <div className="rounded-3xl zyro-card p-8 text-center">
          <p className="text-sm text-zinc-300">This playlist has no tracks yet</p>
          <p className="text-xs text-zinc-500 mt-1">
            Use the options menu on any song to add it here.
          </p>
        </div>
      ) : (
        <div className="space-y-1">
          {detail.tracks.map((track, idx) => {
            const active = currentTrack?.id === track.id;
            return (
              <div
                key={`${track.id}-${idx}`}
                className={`flex items-center gap-3 p-2 rounded-2xl transition-colors ${
                  active ? 'bg-white/[0.08]' : 'hover:bg-white/[0.05]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => playQueue(detail.tracks, idx, detail.title)}
                  className="flex items-center gap-3 min-w-0 flex-1 text-left"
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
                      <p className="text-sm font-semibold text-white truncate">{track.title}</p>
                    </div>
                    <p className="text-xs text-zinc-400 truncate mt-0.5">{track.artist}</p>
                  </div>
                  {track.durationSec > 0 && (
                    <span className="text-xs font-mono tabular-nums text-zinc-500 shrink-0">
                      {formatTime(track.durationSec)}
                    </span>
                  )}
                </button>

                {isUser ? (
                  <button
                    type="button"
                    onClick={() => removeTrackFromPlaylist(detail.id, track.id)}
                    aria-label="Remove from playlist"
                    className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-500 hover:text-white"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setMenuTrack(track)}
                    aria-label="Track options"
                    className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-400"
                  >
                    <MoreVertical className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Edit User Playlist Modal */}
      {editing && isUser && (
        <div
          className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEditing(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl zyro-glass-strong p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold">Edit Playlist</h3>
            <div className="space-y-3">
              <input
                type="text"
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                placeholder="Playlist name"
                className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-white/30"
              />
              <textarea
                value={descDraft}
                onChange={(e) => setDescDraft(e.target.value)}
                rows={3}
                placeholder="Description"
                className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-white/30"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-4 py-2 rounded-xl text-xs text-zinc-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  updatePlaylist(detail.id, { name: nameDraft, description: descDraft });
                  setEditing(false);
                }}
                className="px-5 py-2 rounded-xl bg-white text-black text-xs font-semibold hover:bg-zinc-200 transition-colors"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
