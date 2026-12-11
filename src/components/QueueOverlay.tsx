import {
  ArrowDown,
  ArrowUp,
  Repeat,
  Repeat1,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import { useZyro } from '../context/ZyroContext';
import { formatTime } from '../lib/format';
import { ArtworkImage } from './ArtworkImage';

export function QueueOverlay() {
  const {
    queueOpen,
    setQueueOpen,
    queue,
    queueIndex,
    isPlaying,
    shuffle,
    repeat,
    toggleShuffle,
    cycleRepeat,
    playQueue,
    removeFromQueue,
    moveQueueItem,
    clearQueue,
  } = useZyro();

  if (!queueOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[74] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={() => setQueueOpen(false)}
    >
      <div
        className="w-full sm:max-w-lg max-h-[85vh] rounded-t-3xl sm:rounded-3xl zyro-glass-strong flex flex-col overflow-hidden text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 pb-3 border-b border-white/10">
          <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-3 sm:hidden" />
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold">Up Next</h3>
              <p className="text-xs text-zinc-400">
                {queue.length} {queue.length === 1 ? 'track' : 'tracks'} in queue
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleShuffle}
                aria-label="Shuffle queue"
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                  shuffle ? 'bg-white text-black' : 'bg-white/8 text-zinc-300 hover:bg-white/15'
                }`}
              >
                <Shuffle className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={cycleRepeat}
                aria-label="Cycle repeat mode"
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                  repeat !== 'off'
                    ? 'bg-white text-black'
                    : 'bg-white/8 text-zinc-300 hover:bg-white/15'
                }`}
              >
                {repeat === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
              </button>
              {queue.length > 1 && (
                <button
                  type="button"
                  onClick={clearQueue}
                  aria-label="Clear upcoming queue"
                  title="Clear upcoming tracks"
                  className="w-9 h-9 rounded-full bg-white/8 text-zinc-300 hover:bg-white/15 flex items-center justify-center"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setQueueOpen(false)}
                aria-label="Close queue"
                className="w-9 h-9 rounded-full bg-white/8 text-zinc-300 hover:bg-white/15 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          {queue.length === 0 ? (
            <p className="text-sm text-zinc-500 text-center py-12">
              Your queue is empty. Play any song to start listening.
            </p>
          ) : (
            queue.map((track, idx) => {
              const isCurrent = idx === queueIndex;
              return (
                <div
                  key={`${track.id}-${idx}`}
                  className={`flex items-center gap-3 p-2 rounded-2xl transition-colors ${
                    isCurrent ? 'bg-white/10' : 'hover:bg-white/[0.05]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => playQueue(queue, idx, 'Playing from Queue')}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left"
                  >
                    <ArtworkImage
                      src={track.artwork}
                      alt={track.title}
                      isPlaying={isCurrent && isPlaying}
                      className="w-11 h-11 rounded-xl"
                    />
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm font-medium truncate ${isCurrent ? 'text-white' : 'text-zinc-200'}`}>
                        {track.title}
                      </p>
                      <p className="text-xs text-zinc-400 truncate">
                        {track.artist}
                        {track.durationSec > 0 ? ` · ${formatTime(track.durationSec)}` : ''}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-0.5 shrink-0">
                    {idx > 0 && (
                      <button
                        type="button"
                        onClick={() => moveQueueItem(idx, idx - 1)}
                        aria-label="Move up"
                        className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-400 hover:text-white"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {idx < queue.length - 1 && (
                      <button
                        type="button"
                        onClick={() => moveQueueItem(idx, idx + 1)}
                        aria-label="Move down"
                        className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-400 hover:text-white"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {!isCurrent && (
                      <button
                        type="button"
                        onClick={() => removeFromQueue(idx)}
                        aria-label="Remove from queue"
                        className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-400 hover:text-white"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
