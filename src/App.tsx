import { FullScreenPlayer } from './components/FullScreenPlayer';
import { LyricsOverlay } from './components/LyricsOverlay';
import { DesktopSidebar, FloatingDock, TopAppBar } from './components/NavigationChrome';
import { OfflineDownloadSheet } from './components/OfflineDownloadSheet';
import { QueueOverlay } from './components/QueueOverlay';
import { TrackMenuSheet } from './components/TrackMenuSheet';
import { ZyroProvider, useZyro } from './context/ZyroContext';
import { useCapacitorNative } from './hooks/useCapacitorNative';
import { AlbumDetailView } from './views/AlbumDetailView';
import { ArtistDetailView } from './views/ArtistDetailView';
import { ExploreView } from './views/ExploreView';
import { HomeView } from './views/HomeView';
import { LibraryView } from './views/LibraryView';
import { ListenTogetherView } from './views/ListenTogetherView';
import { PlaylistDetailView } from './views/PlaylistDetailView';
import { RadioView } from './views/RadioView';
import { SearchView } from './views/SearchView';
import { ReplayView, SpotifyConnectView } from './views/SpotifyAndReplayViews';

function ZyroShell() {
  useCapacitorNative();
  const { route, currentTrack, toast } = useZyro();

  const renderContent = () => {
    switch (route.kind) {
      case 'tab':
        switch (route.tab) {
          case 'home':
            return <HomeView />;
          case 'library':
            return <LibraryView />;
          case 'radio':
            return <RadioView />;
          case 'explore':
            return <ExploreView />;
          case 'search':
            return <SearchView />;
        }
        break;
      case 'album':
        return <AlbumDetailView albumId={route.albumId} />;
      case 'playlist':
        return <PlaylistDetailView playlistId={route.playlistId} isUser={route.isUser} />;
      case 'artist':
        return <ArtistDetailView artistId={route.artistId} />;
      case 'listen_together':
        return <ListenTogetherView />;
      case 'replay':
        return <ReplayView />;
      case 'spotify':
        return <SpotifyConnectView />;
    }
  };

  return (
    <div className="min-h-screen bg-black text-white flex">
      <DesktopSidebar />

      <div className="flex-1 lg:pl-64 min-w-0 flex flex-col min-h-screen">
        <TopAppBar />

        <main
          className={`flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-4 ${
            currentTrack ? 'pb-48 lg:pb-28' : 'pb-28 lg:pb-12'
          }`}
        >
          {renderContent()}
        </main>
      </div>

      <FloatingDock />
      <FullScreenPlayer />
      <LyricsOverlay />
      <QueueOverlay />
      <TrackMenuSheet />
      <OfflineDownloadSheet />

      {toast && (
        <div
          role="status"
          className="fixed top-16 left-1/2 -translate-x-1/2 z-[95] px-4 py-2.5 rounded-full zyro-glass-strong text-xs font-medium text-white shadow-2xl whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ZyroProvider>
      <ZyroShell />
    </ZyroProvider>
  );
}
