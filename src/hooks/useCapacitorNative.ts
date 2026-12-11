import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { useEffect, useRef } from 'react';
import { useZyro } from '../context/ZyroContext';

/**
 * Wires native Android Capacitor controls (pure-black status bar, splash screen
 * dismissal, and layered hardware back-button navigation) without affecting web builds.
 */
export function useCapacitorNative() {
  const {
    downloadSheetTrack,
    setDownloadSheetTrack,
    menuTrack,
    setMenuTrack,
    lyricsOpen,
    setLyricsOpen,
    queueOpen,
    setQueueOpen,
    lockScreenOpen,
    setLockScreenOpen,
    playerOpen,
    setPlayerOpen,
    canGoBack,
    goBack,
    activeTab,
    navigate,
  } = useZyro();

  const stateRef = useRef({
    downloadSheetTrack,
    menuTrack,
    lyricsOpen,
    queueOpen,
    lockScreenOpen,
    playerOpen,
    canGoBack,
    activeTab,
  });

  useEffect(() => {
    stateRef.current = {
      downloadSheetTrack,
      menuTrack,
      lyricsOpen,
      queueOpen,
      lockScreenOpen,
      playerOpen,
      canGoBack,
      activeTab,
    };
  }, [
    downloadSheetTrack,
    menuTrack,
    lyricsOpen,
    queueOpen,
    lockScreenOpen,
    playerOpen,
    canGoBack,
    activeTab,
  ]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    // Enforce pure black status bar with crisp white icons
    StatusBar.setBackgroundColor({ color: '#000000' }).catch(() => {});
    StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
    StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});

    // Dismiss splash screen cleanly once React shell mounts
    const hideTimer = window.setTimeout(() => {
      SplashScreen.hide({ fadeOutDuration: 220 }).catch(() => {});
    }, 150);

    // Handle Android hardware / gesture back button in priority order
    let listenerHandle: { remove: () => Promise<void> } | null = null;
    CapApp.addListener('backButton', () => {
      const s = stateRef.current;
      if (s.downloadSheetTrack) {
        setDownloadSheetTrack(null);
        return;
      }
      if (s.menuTrack) {
        setMenuTrack(null);
        return;
      }
      if (s.lyricsOpen) {
        setLyricsOpen(false);
        return;
      }
      if (s.queueOpen) {
        setQueueOpen(false);
        return;
      }
      if (s.lockScreenOpen) {
        setLockScreenOpen(false);
        return;
      }
      if (s.playerOpen) {
        setPlayerOpen(false);
        return;
      }
      if (s.canGoBack) {
        goBack();
        return;
      }
      if (s.activeTab !== 'home') {
        navigate({ kind: 'tab', tab: 'home' });
        return;
      }
      // Minimize instead of terminating so background audio stays alive on Android
      CapApp.minimizeApp().catch(() => {});
    })
      .then((handle) => {
        listenerHandle = handle;
      })
      .catch(() => {});

    return () => {
      window.clearTimeout(hideTimer);
      listenerHandle?.remove().catch(() => {});
    };
  }, [
    goBack,
    navigate,
    setDownloadSheetTrack,
    setLockScreenOpen,
    setLyricsOpen,
    setMenuTrack,
    setPlayerOpen,
    setQueueOpen,
  ]);
}
