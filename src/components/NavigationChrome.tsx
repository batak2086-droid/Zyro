import {
  ChevronLeft,
  Disc3,
  Download,
  Home,
  LayoutGrid,
  Library,
  Loader2,
  Pause,
  Play,
  Radio,
  Search,
  SkipForward,
  Sparkles,
  Users,
  WifiOff,
} from 'lucide-react';
import { useState } from 'react';
import { type NavTab, useZyro } from '../context/ZyroContext';
import { ArtworkImage } from './ArtworkImage';
import { PWAInstallButton } from './PWAInstallButton';

export function TopAppBar() {
  const {
    route,
    canGoBack,
    goBack,
    navigate,
    profileName,
    setProfileName,
    partyRoom,
    partyRttMs,
    isOnline,
    offlinePlayableTracks,
    playAllOffline,
    openDownloadsView,
  } = useZyro();
  const [profileOpen, setProfileOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState(profileName);

  const isSubPage = route.kind !== 'tab';

  return (
    <>
      <header className="sticky top-0 z-30 bg-black/80 backdrop-blur-xl border-b border-white/[0.06] lg:border-b-0">
        <div className="flex items-center justify-between h-14 px-4 sm:px-6 max-w-6xl mx-auto">
          {/* Left slot: Back button on subpages, User profile avatar on tabs */}
          <div className="flex items-center w-24">
            {isSubPage && canGoBack ? (
              <button
                type="button"
                onClick={goBack}
                aria-label="Go back"
                className="w-10 h-10 rounded-full zyro-glass flex items-center justify-center text-white hover:bg-white/10 transition-colors"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setNameDraft(profileName);
                  setProfileOpen(true);
                }}
                aria-label="User profile"
                className="w-10 h-10 rounded-full bg-zinc-900 border border-white/15 flex items-center justify-center text-xs font-semibold text-white hover:border-white/35 transition-colors"
              >
                {profileName
                  .split(' ')
                  .map((w) => w[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()}
              </button>
            )}
          </div>

          {/* Center slot: ZYRO serif wordmark */}
          <button
            type="button"
            onClick={() => navigate({ kind: 'tab', tab: 'home' })}
            className="font-serif italic text-[26px] leading-none tracking-wide text-white select-none whitespace-nowrap"
          >
            zyro
          </button>

          {/* Right slot: Install App & Listen Together / RTT indicator */}
          <div className="flex items-center justify-end w-24 gap-2">
            <PWAInstallButton variant="icon" />
            {route.kind === 'listen_together' && partyRttMs !== null ? (
              <span className="font-mono tabular-nums text-xs text-zinc-300 px-2.5 py-1 rounded-lg bg-zinc-900 border border-white/10">
                {partyRttMs} ms
              </span>
            ) : (
              <button
                type="button"
                onClick={() => navigate({ kind: 'listen_together' })}
                aria-label="Listen Together"
                className={`relative w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                  partyRoom
                    ? 'bg-white text-black'
                    : 'zyro-glass text-white hover:bg-white/10'
                }`}
              >
                <Users className="w-4 h-4" />
                {partyRoom && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-zinc-200 text-black text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {partyRoom.members.length}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Global Monochrome Offline Mode Strip */}
        {!isOnline && (
          <div className="border-t border-white/[0.08] bg-[#111114]/95 px-4 py-2">
            <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <WifiOff className="w-3.5 h-3.5 text-white shrink-0" />
                <p className="text-xs text-zinc-200 truncate tabular-nums">
                  Offline Mode · {offlinePlayableTracks.length}{' '}
                  {offlinePlayableTracks.length === 1 ? 'song' : 'songs'} ready without internet
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {offlinePlayableTracks.length > 0 && (
                  <button
                    type="button"
                    onClick={playAllOffline}
                    className="px-3 py-1 rounded-full bg-white text-black text-[11px] font-semibold whitespace-nowrap hover:bg-zinc-200 transition-colors"
                  >
                    Play Offline
                  </button>
                )}
                <button
                  type="button"
                  onClick={openDownloadsView}
                  className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/15 text-[11px] font-medium text-white whitespace-nowrap transition-colors"
                >
                  Downloads
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Lightweight Profile & Brand Modal */}
      {profileOpen && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setProfileOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl zyro-glass-strong p-6 text-white space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <p className="font-serif italic text-2xl">zyro</p>
              <p className="text-xs text-zinc-400 mt-1">FEEL EVERY BEAT.</p>
            </div>

            <div className="space-y-2">
              <label className="block text-xs text-zinc-400">Listener Display Name</label>
              <input
                type="text"
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                maxLength={32}
                className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-white/30"
                placeholder="Your name for Listen Together"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  navigate({ kind: 'spotify' });
                }}
                className="px-3 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-xs font-medium text-white transition-colors"
              >
                Connect Spotify
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  navigate({ kind: 'listen_together' });
                }}
                className="px-3 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-xs font-medium text-white transition-colors"
              >
                Listen Together
              </button>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setProfileOpen(false)}
                className="px-4 py-2 rounded-xl text-xs text-zinc-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (nameDraft.trim()) setProfileName(nameDraft.trim());
                  setProfileOpen(false);
                }}
                className="px-4 py-2 rounded-xl bg-white text-black text-xs font-semibold hover:bg-zinc-200 transition-colors"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function DesktopSidebar() {
  const {
    activeTab,
    route,
    navigate,
    playlists,
    partyRoom,
    offlinePlayableTracks,
    openDownloadsView,
  } = useZyro();

  const navItems: Array<{ id: NavTab; label: string; icon: typeof Home }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'library', label: 'Library', icon: Library },
    { id: 'radio', label: 'Radio', icon: Radio },
    { id: 'explore', label: 'Explore', icon: LayoutGrid },
    { id: 'search', label: 'Search', icon: Search },
  ];

  return (
    <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-[#070708] border-r border-white/[0.07] px-4 py-6 z-40">
      <button
        type="button"
        onClick={() => navigate({ kind: 'tab', tab: 'home' })}
        className="text-left px-3 mb-7"
      >
        <span className="font-serif italic text-3xl text-white tracking-wide block leading-none">
          zyro
        </span>
        <span className="text-[11px] tracking-[0.18em] text-zinc-500 mt-1.5 block">
          FEEL EVERY BEAT.
        </span>
      </button>

      <nav className="space-y-1">
        {navItems.map(({ id, label, icon: Icon }) => {
          const active = route.kind === 'tab' && activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => navigate({ kind: 'tab', tab: id })}
              className={`w-full flex items-center gap-3.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                active
                  ? 'bg-white text-black'
                  : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.2 : 1.8} />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      <div className="mt-6 pt-5 border-t border-white/[0.07] space-y-1">
        <button
          type="button"
          onClick={() => navigate({ kind: 'listen_together' })}
          className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
            route.kind === 'listen_together'
              ? 'bg-white/12 text-white'
              : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
          }`}
        >
          <span className="flex items-center gap-3.5">
            <Users className="w-[18px] h-[18px]" />
            <span>Listen Together</span>
          </span>
          {partyRoom && (
            <span className="font-mono text-[11px] text-white tabular-nums">
              {partyRoom.code}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => navigate({ kind: 'replay' })}
          className={`w-full flex items-center gap-3.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
            route.kind === 'replay'
              ? 'bg-white/12 text-white'
              : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
          }`}
        >
          <Sparkles className="w-[18px] h-[18px]" />
          <span>Replay &apos;26</span>
        </button>

        <button
          type="button"
          onClick={openDownloadsView}
          className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors"
        >
          <span className="flex items-center gap-3.5">
            <Download className="w-[18px] h-[18px]" />
            <span>Offline Downloads</span>
          </span>
          {offlinePlayableTracks.length > 0 && (
            <span className="font-mono text-[11px] text-zinc-300 tabular-nums">
              {offlinePlayableTracks.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => navigate({ kind: 'spotify' })}
          className={`w-full flex items-center gap-3.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
            route.kind === 'spotify'
              ? 'bg-white/12 text-white'
              : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
          }`}
        >
          <Disc3 className="w-[18px] h-[18px]" />
          <span>Spotify Import</span>
        </button>

        <PWAInstallButton variant="sidebar" />
      </div>

      {playlists.length > 0 && (
        <div className="mt-6 pt-5 border-t border-white/[0.07] flex-1 overflow-y-auto no-scrollbar">
          <p className="px-3.5 text-xs font-medium text-zinc-500 mb-2">Playlists</p>
          <div className="space-y-1">
            {playlists.slice(0, 10).map((pl) => (
              <button
                key={pl.id}
                type="button"
                onClick={() => navigate({ kind: 'playlist', playlistId: pl.id, isUser: true })}
                className="w-full text-left px-3.5 py-2 rounded-lg text-xs text-zinc-400 hover:text-white hover:bg-white/[0.05] truncate transition-colors"
              >
                {pl.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
}

export function FloatingDock() {
  const {
    activeTab,
    route,
    navigate,
    currentTrack,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    togglePlayPause,
    nextTrack,
    setPlayerOpen,
  } = useZyro();

  const progressPct =
    currentTrack && currentTrack.source !== 'radio' && duration > 0
      ? Math.min(100, (currentTime / duration) * 100)
      : 0;

  const tabs: Array<{ id: NavTab; label: string; icon: typeof Home; featured?: boolean }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'library', label: 'Library', icon: Library },
    { id: 'radio', label: 'Radio', icon: Radio, featured: true },
    { id: 'explore', label: 'Explore', icon: LayoutGrid },
    { id: 'search', label: 'Search', icon: Search },
  ];

  return (
    <div className="fixed bottom-0 left-0 right-0 lg:left-64 z-40 pointer-events-none px-3 pb-3 pt-2">
      <div className="max-w-xl mx-auto flex flex-col gap-2.5">
        {/* Persistent Floating Mini-Player */}
        {currentTrack && (
          <div className="pointer-events-auto relative overflow-hidden rounded-2xl zyro-glass-strong shadow-[0_12px_40px_rgba(0,0,0,0.75)]">
            <div className="flex items-center gap-3 px-3 py-2.5">
              <button
                type="button"
                onClick={() => setPlayerOpen(true)}
                className="flex items-center gap-3 min-w-0 flex-1 text-left"
              >
                <ArtworkImage
                  src={currentTrack.artwork}
                  alt={currentTrack.title}
                  fallbackKind={currentTrack.source === 'radio' ? 'radio' : 'track'}
                  isPlaying={isPlaying}
                  className="w-10 h-10 rounded-xl"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    {currentTrack.explicit && (
                      <span className="text-[9px] font-bold px-1 rounded bg-zinc-700 text-zinc-200 shrink-0">
                        E
                      </span>
                    )}
                    <p className="text-sm font-semibold text-white truncate leading-tight">
                      {currentTrack.title}
                    </p>
                  </div>
                  <p className="text-xs text-zinc-400 truncate mt-0.5">
                    {currentTrack.artist}
                  </p>
                </div>
              </button>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={togglePlayPause}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="w-10 h-10 rounded-full hover:bg-white/10 flex items-center justify-center text-white transition-colors"
                >
                  {isBuffering ? (
                    <Loader2 className="w-5 h-5 animate-spin text-zinc-300" />
                  ) : isPlaying ? (
                    <Pause className="w-5 h-5 fill-white" />
                  ) : (
                    <Play className="w-5 h-5 fill-white ml-0.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={nextTrack}
                  aria-label="Next track"
                  className="w-10 h-10 rounded-full hover:bg-white/10 flex items-center justify-center text-white transition-colors"
                >
                  <SkipForward className="w-5 h-5 fill-white" />
                </button>
              </div>
            </div>

            {/* Subtle progress hairline */}
            {currentTrack.source !== 'radio' && (
              <div className="h-[2px] w-full bg-white/10">
                <div
                  className="h-full bg-white transition-[width] duration-200"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            )}
          </div>
        )}

        {/* 5 Floating Circular Navigation Icons (Mobile & Tablet) */}
        <nav
          aria-label="Main navigation"
          className="lg:hidden pointer-events-auto flex items-center justify-between px-2 py-1.5"
        >
          {tabs.map(({ id, label, icon: Icon, featured }) => {
            const active = route.kind === 'tab' && activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigate({ kind: 'tab', tab: id })}
                aria-label={label}
                aria-current={active ? 'page' : undefined}
                className="flex flex-col items-center gap-1 group min-w-[54px]"
              >
                <span
                  className={`w-12 h-12 rounded-full flex items-center justify-center transition-all duration-150 active:scale-95 ${
                    featured
                      ? active
                        ? 'bg-white text-black shadow-[0_6px_22px_rgba(255,255,255,0.28)]'
                        : 'bg-zinc-200 text-black hover:bg-white shadow-[0_6px_20px_rgba(0,0,0,0.65)]'
                      : active
                        ? 'bg-zinc-800 text-white border border-white/30 shadow-[0_6px_20px_rgba(0,0,0,0.65)]'
                        : 'zyro-glass text-zinc-400 group-hover:text-white shadow-[0_6px_20px_rgba(0,0,0,0.65)]'
                  }`}
                >
                  <Icon className="w-5 h-5" strokeWidth={active || featured ? 2.2 : 1.75} />
                </span>
                <span
                  className={`text-[10px] font-medium tracking-tight ${
                    active ? 'text-white' : 'text-zinc-500'
                  }`}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
