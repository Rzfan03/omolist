"use client";

import {
  faHouse,
  faMagnifyingGlass,
  faMusic,
  faUser,
} from "@fortawesome/free-solid-svg-icons";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import { useEffect, useMemo } from "react";
import { FullPlayer } from "@/components/FullPlayer";
import { MiniPlayer } from "@/components/MiniPlayer";
import { OmoMark } from "@/components/OmoMark";
import { PlaylistPicker } from "@/components/PlaylistPicker";
import { QueueSheet } from "@/components/QueueSheet";
import { ToastHost } from "@/components/ui";
import { AuthScreen } from "@/features/auth/AuthScreen";
import { HomeScreen } from "@/features/home/HomeScreen";
import { LibraryScreen } from "@/features/library/LibraryScreen";
import { LocalMusicScreen } from "@/features/library/LocalMusicScreen";
import { PlaylistDetailScreen } from "@/features/library/PlaylistDetailScreen";
import { EditProfileScreen } from "@/features/profile/EditProfileScreen";
import { HistoryScreen } from "@/features/profile/HistoryScreen";
import { ProfileScreen } from "@/features/profile/ProfileScreen";
import { AboutScreen } from "@/features/settings/AboutScreen";
import { AudioEffectsScreen } from "@/features/settings/AudioEffectsScreen";
import { BackupScreen } from "@/features/settings/BackupScreen";
import { SettingsScreen } from "@/features/settings/SettingsScreen";
import { StorageScreen } from "@/features/settings/StorageScreen";
import {
  AlbumScreen,
  ArtistScreen,
  RemotePlaylistScreen,
} from "@/features/search/DetailScreens";
import { SearchScreen } from "@/features/search/SearchScreen";
import { WrappedScreen } from "@/features/wrapped/WrappedScreen";
import { Icon } from "@/lib/icons";
import { selectCurrentSong, tabForRoute, useAppStore, type TabName } from "@/lib/store";
import { cn, isEditableTarget } from "@/lib/utils";

const NAV_ITEMS: Array<{ tab: TabName; label: string; icon: IconDefinition }> = [
  { tab: "home", label: "Home", icon: faHouse },
  { tab: "search", label: "Search", icon: faMagnifyingGlass },
  { tab: "library", label: "Library", icon: faMusic },
  { tab: "profile", label: "Profile", icon: faUser },
];

function effectiveTheme(mode: "dark" | "light" | "system"): "dark" | "light" {
  if (mode === "dark" || mode === "light") {
    return mode;
  }
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return "dark";
  }
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

function useAppEffects() {
  const settings = useAppStore((state) => state.settings);

  useEffect(() => {
    const root = document.documentElement;
    const applyTheme = () => {
      root.dataset.theme = effectiveTheme(settings.theme);
    };
    applyTheme();
    root.dataset.reducedMotion = settings.reducedMotion ? "true" : "false";
    root.dataset.reducedTransparency = settings.reducedTransparency ? "true" : "false";
    const blurActive = settings.blurEnabled && !settings.reducedTransparency;
    root.style.setProperty("--omo-blur", blurActive ? `${settings.blurRadius}px` : "0px");
    let media: MediaQueryList | null = null;
    const onSystemChange = () => applyTheme();
    if (settings.theme === "system" && typeof window.matchMedia === "function") {
      media = window.matchMedia("(prefers-color-scheme: light)");
      media.addEventListener?.("change", onSystemChange);
    }
    return () => {
      media?.removeEventListener?.("change", onSystemChange);
    };
  }, [
    settings.theme,
    settings.reducedMotion,
    settings.reducedTransparency,
    settings.blurEnabled,
    settings.blurRadius,
  ]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      useAppStore.getState().checkSleepTimer();
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isEditableTarget(event.target)) {
        return;
      }
      const state = useAppStore.getState();
      if (event.key === "Escape") {
        if (state.queueOpen) {
          state.setQueueOpen(false);
          return;
        }
        if (state.playerOpen) {
          state.setPlayerOpen(false);
          return;
        }
        if (state.addToPlaylistSong) {
          state.closeAddToPlaylist();
          return;
        }
        return;
      }
      if (state.playerOpen && event.key === " ") {
        event.preventDefault();
        state.togglePlay();
        return;
      }
      if (event.target instanceof HTMLElement) {
        const tag = event.target.tagName.toLowerCase();
        if (tag === "button" || tag === "a" || tag === "input" || tag === "textarea" || tag === "select") {
          return;
        }
      }
      if (event.key === " " && state.queue.length > 0) {
        event.preventDefault();
        state.togglePlay();
      } else if (event.key === "ArrowRight" && event.altKey && state.queue.length > 0) {
        state.next();
      } else if (event.key === "ArrowLeft" && event.altKey && state.queue.length > 0) {
        state.previous();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        void useAppStore.getState().persistQueueNow();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);
}

function SplashScreen({ error, onRetry }: { error: string | null; onRetry: () => void }) {
  return (
    <main className="flex min-h-[100dvh] items-center justify-center px-6">
      <div className="flex w-full max-w-[340px] flex-col items-center text-center">
        <span className="glass flex h-20 w-20 items-center justify-center rounded-[26px]">
          <OmoMark className="h-10 w-10" />
        </span>
        <h1 className="mt-5 text-[30px] font-bold tracking-[-0.03em] text-ink">OMO</h1>
        {error ? (
          <div className="glass mt-5 w-full rounded-xl px-4 py-4" role="alert">
            <p className="text-sm font-semibold text-ink">Startup problem</p>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">{error}</p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-ink px-5 text-sm font-semibold text-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            <div className="mt-5 h-1 w-24 overflow-hidden rounded-full bg-ink/10" aria-hidden="true">
              <div className="h-full w-1/2 animate-pulse rounded-full bg-ink" />
            </div>
            <p className="mt-3 text-xs text-ink-secondary" role="status">
              Opening your local library
            </p>
          </>
        )}
      </div>
    </main>
  );
}

function RouteView() {
  const route = useAppStore((state) => state.route);
  switch (route.name) {
    case "home":
      return <HomeScreen />;
    case "search":
      return <SearchScreen />;
    case "library":
      return <LibraryScreen />;
    case "profile":
      return <ProfileScreen />;
    case "wrapped":
      return <WrappedScreen />;
    case "settings":
      return <SettingsScreen />;
    case "editProfile":
      return <EditProfileScreen />;
    case "history":
      return <HistoryScreen />;
    case "localMusic":
      return <LocalMusicScreen />;
    case "audioEffects":
      return <AudioEffectsScreen />;
    case "storage":
      return <StorageScreen />;
    case "backup":
      return <BackupScreen />;
    case "about":
      return <AboutScreen />;
    case "playlist":
      return <PlaylistDetailScreen playlistId={route.id} />;
    case "album":
      return <AlbumScreen id={route.id} />;
    case "artist":
      return <ArtistScreen id={route.id} />;
    case "remotePlaylist":
      return <RemotePlaylistScreen id={route.id} />;
    default:
      return <HomeScreen />;
  }
}

export default function OmoApp() {
  const initialized = useAppStore((state) => state.initialized);
  const booting = useAppStore((state) => state.booting);
  const bootError = useAppStore((state) => state.bootError);
  const profile = useAppStore((state) => state.profile);
  const route = useAppStore((state) => state.route);
  const currentSong = useAppStore(selectCurrentSong);
  const switchTab = useAppStore((state) => state.switchTab);

  useAppEffects();

  useEffect(() => {
    void useAppStore.getState().init();
  }, []);

  const activeTab = useMemo(() => tabForRoute(route), [route]);

  if (!initialized) {
    return (
      <>
        <SplashScreen
          error={bootError}
          onRetry={() => {
            void useAppStore.getState().init();
          }}
        />
        <ToastHost />
      </>
    );
  }

  if (!profile) {
    return (
      <>
        <AuthScreen />
        <ToastHost />
      </>
    );
  }

  return (
    <div className="relative flex min-h-[100dvh] justify-center overflow-hidden bg-bg">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-32 top-[-12%] h-[440px] w-[440px] rounded-full bg-ink/[0.08] blur-[110px]" />
        <div className="absolute -right-28 top-[32%] h-[400px] w-[400px] rounded-full bg-ink/[0.06] blur-[120px]" />
        <div className="absolute bottom-[-14%] left-1/2 h-[340px] w-[340px] -translate-x-1/2 rounded-full bg-ink/[0.05] blur-[110px]" />
      </div>
      <div className="relative flex h-[100dvh] w-full max-w-[440px] flex-col overflow-hidden bg-bg/70 backdrop-blur-[2px] sm:border-x sm:border-line">
        <main className="omo-scroll relative flex-1 overflow-y-auto overscroll-contain pt-[max(0.5rem,env(safe-area-inset-top))]">
          <RouteView />
          <div className={cn("shrink-0", currentSong ? "h-[164px]" : "h-[92px]")} aria-hidden="true" />
        </main>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20">
          <div className="pointer-events-auto">
            <MiniPlayer />
            <div className="px-3">
              <nav
                aria-label="Primary"
                className="glass-strong mx-auto mb-[max(0.75rem,env(safe-area-inset-bottom))] w-full max-w-[416px] rounded-full p-1.5 shadow-2xl"
              >
                <div className="grid grid-cols-4 gap-1">
                  {NAV_ITEMS.map((item) => {
                    const active = activeTab === item.tab;
                    const routeForTab =
                      item.tab === "home"
                        ? ({ name: "home" } as const)
                        : item.tab === "search"
                          ? ({ name: "search" } as const)
                          : item.tab === "library"
                            ? ({ name: "library" } as const)
                            : ({ name: "profile" } as const);
                    return (
                      <a
                        key={item.tab}
                        href={`#${item.tab}`}
                        onClick={(event) => {
                          event.preventDefault();
                          if (useAppStore.getState().playerOpen) {
                            useAppStore.getState().setPlayerOpen(false);
                          }
                          switchTab(routeForTab);
                        }}
                        aria-current={active ? "page" : undefined}
                        aria-label={item.label}
                        title={item.label}
                        className={cn(
                          "flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-full text-[10px] font-semibold leading-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50",
                          active
                            ? "bg-ink text-bg shadow-sm"
                            : "text-ink-secondary hover:bg-ink/10 hover:text-ink",
                        )}
                      >
                        <Icon icon={item.icon} className="h-[18px] w-[18px]" />
                        <span>{item.label}</span>
                      </a>
                    );
                  })}
                </div>
              </nav>
            </div>
          </div>
        </div>

        <FullPlayer />
        <QueueSheet />
        <PlaylistPicker />
        <ToastHost />
        {booting ? (
          <div className="pointer-events-none fixed inset-x-0 top-2 z-[60] flex justify-center">
            <span className="glass-strong inline-flex min-h-[36px] items-center rounded-full px-3 text-xs text-ink-secondary">
              Refreshing
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
