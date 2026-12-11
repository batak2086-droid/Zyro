import {
  ChevronRight,
  Copy,
  Crown,
  Lock,
  LogOut,
  Minus,
  Music,
  Plus,
  Share2,
  UserMinus,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { useZyro } from '../context/ZyroContext';
import { formatTime } from '../lib/format';

export function ListenTogetherView() {
  const {
    profileName,
    setProfileName,
    partyRoom,
    partyClientId,
    partyRttMs,
    partyError,
    clearPartyError,
    createParty,
    joinParty,
    leaveParty,
    updatePartySettings,
    kickPartyMember,
    currentTrack,
    currentTime,
    duration,
    showToast,
  } = useZyro();

  const [displayName, setDisplayName] = useState(profileName);
  const [joinCode, setJoinCode] = useState('');

  const isHost = Boolean(partyRoom && partyClientId && partyRoom.hostId === partyClientId);
  const spacedCode = partyRoom ? partyRoom.code.split('').join(' ') : '';

  const handleCopyCode = async () => {
    if (!partyRoom) return;
    try {
      await navigator.clipboard.writeText(partyRoom.code);
      showToast(`Copied party code ${partyRoom.code}`);
    } catch {
      showToast(`Party code: ${partyRoom.code}`);
    }
  };

  const handleShareCode = async () => {
    if (!partyRoom) return;
    const text = `Join my ZYRO Listen Together party with code ${partyRoom.code}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'ZYRO Listen Together', text, url: window.location.origin });
      } else {
        await navigator.clipboard.writeText(`${text} — ${window.location.origin}`);
        showToast('Invite copied to clipboard');
      }
    } catch {
      // cancelled
    }
  };

  return (
    <div className="space-y-6 pb-8 max-w-xl mx-auto">
      <h1 className="text-3xl font-bold tracking-tight text-white">Listen together</h1>

      {partyError && (
        <div className="rounded-2xl bg-zinc-900 border border-white/20 px-4 py-3 flex items-center justify-between gap-3 text-xs text-zinc-200">
          <span>{partyError}</span>
          <button
            type="button"
            onClick={clearPartyError}
            className="text-white font-semibold hover:underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {!partyRoom ? (
        <div className="space-y-5">
          {/* Listener Name */}
          <div className="rounded-3xl zyro-card p-5 space-y-3">
            <label className="block text-xs font-semibold tracking-[0.14em] text-zinc-400">
              YOUR DISPLAY NAME
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={32}
              placeholder="Enter your name"
              className="w-full h-11 bg-black/70 border border-white/10 rounded-xl px-3.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/30"
            />
          </div>

          {/* Create Room */}
          <div className="rounded-3xl zyro-card p-5 space-y-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-white text-black flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-white">Start a listening party</h2>
                <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                  Create a 6-character party code and sync YouTube Music or Live Radio playback
                  across devices in real time using NTP clock anchoring.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const clean = displayName.trim() || 'ZYRO Listener';
                setProfileName(clean);
                createParty(clean);
              }}
              className="w-full h-12 rounded-2xl bg-white text-black font-semibold text-sm hover:bg-zinc-200 transition-colors"
            >
              Create Room
            </button>
          </div>

          {/* Join Room */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const cleanCode = joinCode.trim().toUpperCase().replace(/O/g, '0');
              if (cleanCode.length < 4) return;
              const cleanName = displayName.trim() || 'ZYRO Listener';
              setProfileName(cleanName);
              joinParty(cleanCode, cleanName);
            }}
            className="rounded-3xl zyro-card p-5 space-y-4"
          >
            <div>
              <h2 className="text-base font-bold text-white">Join with party code</h2>
              <p className="text-xs text-zinc-400 mt-1">
                Enter the 6-character code shared by the host. O and I aren&apos;t used.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={joinCode}
                onChange={(e) =>
                  setJoinCode(
                    e.target.value
                      .toUpperCase()
                      .replace(/[^A-Z0-9]/g, '')
                      .slice(0, 6),
                  )
                }
                placeholder="MANR5J"
                className="flex-1 h-12 bg-black/70 border border-white/15 rounded-xl px-4 font-mono text-lg tracking-[0.28em] text-center text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/40"
              />
              <button
                type="submit"
                disabled={joinCode.trim().length < 4}
                className="h-12 px-6 rounded-xl bg-white/15 hover:bg-white hover:text-black disabled:opacity-40 text-sm font-semibold text-white transition-colors whitespace-nowrap"
              >
                Join
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="space-y-6">
          {/* PARTY CODE Card (matching attached listen_4e7a7afe.jpg) */}
          <section className="space-y-2.5">
            <p className="text-xs font-semibold tracking-[0.14em] text-zinc-400">PARTY CODE</p>
            <div className="rounded-3xl zyro-card overflow-hidden">
              <div className="py-6 px-5 text-center border-b border-white/[0.06]">
                <p className="font-mono text-3xl sm:text-4xl font-semibold tracking-[0.22em] text-white select-all">
                  {spacedCode}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                className="w-full flex items-center justify-between px-5 py-4 hover:bg-white/[0.05] transition-colors border-b border-white/[0.06]"
              >
                <span className="flex items-center gap-3.5 text-sm font-medium text-white">
                  <Copy className="w-4 h-4 text-zinc-400" />
                  Copy code
                </span>
                <ChevronRight className="w-4 h-4 text-zinc-500" />
              </button>
              <button
                type="button"
                onClick={handleShareCode}
                className="w-full flex items-center justify-between px-5 py-4 hover:bg-white/[0.05] transition-colors"
              >
                <span className="flex items-center gap-3.5 text-sm font-medium text-white">
                  <Share2 className="w-4 h-4 text-zinc-400" />
                  Share
                </span>
                <ChevronRight className="w-4 h-4 text-zinc-500" />
              </button>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed px-1">
              Read it out or send it. O and I aren&apos;t used, so an &ldquo;oh&rdquo; is always a
              zero.
            </p>
          </section>

          {/* NOW PLAYING Sync Card */}
          <section className="space-y-2.5">
            <p className="text-xs font-semibold tracking-[0.14em] text-zinc-400">NOW PLAYING</p>
            <div className="rounded-3xl zyro-card px-5 py-4 flex items-center gap-4">
              <Music className="w-5 h-5 text-zinc-300 shrink-0" />
              <div className="min-w-0 flex-1">
                {partyRoom.playback.track || currentTrack ? (
                  <>
                    <p className="text-base font-semibold text-white truncate">
                      {(partyRoom.playback.track || currentTrack)!.title}
                    </p>
                    <p className="text-xs text-zinc-400 truncate mt-0.5 tabular-nums">
                      {(partyRoom.playback.track || currentTrack)!.artist}
                      {duration > 0 ? ` · ${formatTime(currentTime)} / ${formatTime(duration)}` : ''}
                    </p>
                    <p className="text-xs text-zinc-500 mt-0.5 tabular-nums">
                      In sync{partyRttMs !== null ? ` · ${partyRttMs} ms round trip` : ''}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-medium text-zinc-200">Nothing playing yet</p>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      Pick any song from Home, Explore, or Search to stream together.
                    </p>
                  </>
                )}
              </div>
            </div>
          </section>

          {/* LISTENING · X OF Y + Host Controls + Members */}
          <section className="space-y-2.5">
            <p className="text-xs font-semibold tracking-[0.14em] text-zinc-400 tabular-nums">
              LISTENING · {partyRoom.members.length} OF {partyRoom.maxCapacity}
            </p>
            <div className="rounded-3xl zyro-card divide-y divide-white/[0.06] overflow-hidden">
              {/* Adjustable Party Size */}
              <div className="px-5 py-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-white">Party size</p>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Only the host can change capacity or remove listeners
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    disabled={!isHost || partyRoom.maxCapacity <= 2}
                    onClick={() =>
                      updatePartySettings({ maxCapacity: partyRoom.maxCapacity - 1 })
                    }
                    aria-label="Decrease party size"
                    className="w-8 h-8 rounded-full bg-white/8 hover:bg-white/15 disabled:opacity-30 flex items-center justify-center text-white"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-base font-semibold tabular-nums w-6 text-center">
                    {partyRoom.maxCapacity}
                  </span>
                  <button
                    type="button"
                    disabled={!isHost || partyRoom.maxCapacity >= 12}
                    onClick={() =>
                      updatePartySettings({ maxCapacity: partyRoom.maxCapacity + 1 })
                    }
                    aria-label="Increase party size"
                    className="w-8 h-8 rounded-full bg-white/8 hover:bg-white/15 disabled:opacity-30 flex items-center justify-center text-white"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Host-Only Playback Control Toggle */}
              <div className="px-5 py-4 flex items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <Lock className="w-4 h-4 text-zinc-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-white">Only I control the music</p>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Everyone else listens along and can pause on their own device
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={partyRoom.hostOnlyControl}
                  disabled={!isHost}
                  onClick={() =>
                    updatePartySettings({ hostOnlyControl: !partyRoom.hostOnlyControl })
                  }
                  className={`relative w-12 h-7 rounded-full transition-colors shrink-0 disabled:opacity-40 ${
                    partyRoom.hostOnlyControl ? 'bg-white' : 'bg-zinc-700'
                  }`}
                >
                  <span
                    className={`absolute top-1 w-5 h-5 rounded-full transition-transform ${
                      partyRoom.hostOnlyControl
                        ? 'translate-x-6 bg-black'
                        : 'translate-x-1 bg-white'
                    }`}
                  />
                </button>
              </div>

              {/* Connected Members */}
              <div className="px-5 py-4 space-y-2.5">
                <p className="text-xs font-medium text-zinc-500">Connected Listeners</p>
                <div className="space-y-2">
                  {partyRoom.members.map((m) => {
                    const isMe = m.id === partyClientId;
                    return (
                      <div key={m.id} className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-8 h-8 rounded-full bg-zinc-800 border border-white/10 text-xs font-semibold flex items-center justify-center shrink-0">
                            {m.name.slice(0, 2).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-white truncate">
                              {m.name} {isMe ? '(You)' : ''}
                            </p>
                            <p className="text-[11px] text-zinc-500">
                              {m.isHost ? 'Host' : 'Listener'}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {m.isHost && <Crown className="w-4 h-4 text-zinc-300" />}
                          {isHost && !isMe && (
                            <button
                              type="button"
                              onClick={() => kickPartyMember(m.id)}
                              aria-label={`Remove ${m.name}`}
                              className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-zinc-400 hover:text-white"
                            >
                              <UserMinus className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <p className="text-xs text-zinc-500 px-1">
              A party holds {partyRoom.maxCapacity} devices.{' '}
              {partyRoom.hostOnlyControl
                ? 'Only the host can control playback.'
                : 'Anyone in it can control the music.'}
            </p>
          </section>

          {/* Leave Party */}
          <button
            type="button"
            onClick={leaveParty}
            className="w-full h-12 rounded-2xl zyro-card hover:bg-zinc-900 text-sm font-semibold text-zinc-200 flex items-center justify-center gap-2 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Leave the party
          </button>
        </div>
      )}
    </div>
  );
}
