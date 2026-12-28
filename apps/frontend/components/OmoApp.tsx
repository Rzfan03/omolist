"use client";

import {
  faHouse,
  faMagnifyingGlass,
  faMusic,
  faUser,
} from "@fortawesome/free-solid-svg-icons";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import gsap from "gsap";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AmbientBackground } from "@/components/AmbientBackground";
import { FullPlayer } from "@/components/FullPlayer";
import { MiniPlayer } from "@/components/MiniPlayer";
import { OmoMark } from "@/components/OmoMark";
import { PlaylistPicker } from "@/components/PlaylistPicker";
import { QueueSheet } from "@/components/QueueSheet";
import { LoadingDots, ToastHost } from "@/components/ui";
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
import {
  motionIsReduced,
  prefersReducedMotion,
  useIsomorphicLayoutEffect,
  useMotionReduced,
} from "@/lib/motion";
import {
  tabForRoute,
  useAppStore,
  type Route,
  type RouteDirection,
  type TabName,
} from "@/lib/store";
import { cn, isEditableTarget } from "@/lib/utils";

const NAV_ITEMS: Array<{ tab: TabName; label: string; icon: IconDefinition }> = [
  { tab: "home", label: "Home", icon: faHouse },
  { tab: "search", label: "Search", icon: faMagnifyingGlass },
  { tab: "library", label: "Library", icon: faMusic },
  { tab: "profile", label: "Profile", icon: faUser },
];

const TAB_ROUTES: Record<TabName, Route> = {
  home: { name: "home" },
  search: { name: "search" },
  library: { name: "library" },
  profile: { name: "profile" },
};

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
  const markRef = useRef<HTMLSpanElement | null>(null);
  const haloRef = useRef<HTMLSpanElement | null>(null);
  const wordRef = useRef<HTMLHeadingElement | null>(null);
  const statusRef = useRef<HTMLParagraphElement | null>(null);

  useIsomorphicLayoutEffect(() => {
    const mark = markRef.current;
    const halo = haloRef.current;
    const word = wordRef.current;
    const status = statusRef.current;
    if (!mark || !halo || !word || motionIsReduced()) {
      return;
    }
    const timeline = gsap.timeline();
    timeline
      .fromTo(
        halo,
        { scale: 0.55, opacity: 0 },
        { scale: 1.35, opacity: 0.42, duration: 0.9, ease: "power2.out" },
        0,
      )
      .fromTo(
        mark,
        { scale: 0.72, rotate: -14, opacity: 0 },
        { scale: 1, rotate: 0, opacity: 1, duration: 0.72, ease: "back.out(1.5)" },
        0,
      )
      .fromTo(
        word,
        { y: 12, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.55, ease: "power3.out" },
        0.18,
      );
    if (status) {
      timeline.fromTo(
        status,
        { y: 8, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.45, ease: "power2.out" },
        0.34,
      );
    }
    const breathe = gsap.to(halo, {
      scale: 1.6,
      opacity: 0.2,
      duration: 2.1,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut",
      delay: 0.9,
    });
    return () => {
      timeline.kill();
      breathe.kill();
    };
  }, []);

  return (
    <main className="omo-viewport-min relative z-10 flex items-center justify-center overflow-hidden px-6 py-12">
      <div className="flex w-full max-w-[380px] flex-col items-center text-center">
        <div className="relative flex h-28 w-28 items-center justify-center" aria-hidden="true">
          <span ref={haloRef} className="absolute inset-2 rounded-[36px] bg-ink/20 blur-2xl" />
          <span
            ref={markRef}
            className="glass-strong relative flex h-20 w-20 items-center justify-center rounded-[26px] shadow-2xl"
          >
            <OmoMark className="h-10 w-10" />
          </span>
        </div>
        <h1 ref={wordRef} className="mt-4 text-[30px] font-bold leading-none tracking-[-0.04em] text-ink">
          OMO
        </h1>
        {error ? (
          <div className="glass mt-6 w-full rounded-xl px-4 py-4" role="alert">
            <p className="text-sm font-semibold text-ink">Startup problem</p>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">{error}</p>
            <button
              type="button"
              onClick={onRetry}
              className="glass-active omo-press mt-4 inline-flex min-h-[44px] items-center rounded-full px-5 text-sm font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            <div
              className="mt-7 h-[3px] w-36 overflow-hidden rounded-full bg-ink/10"
              aria-hidden="true"
            >
              <div className="omo-splash-progress h-full w-1/2 rounded-full bg-ink/80" />
            </div>
            <p ref={statusRef} className="mt-3 text-xs font-medium text-ink-secondary" role="status" aria-busy="true">
              Preparing your library
            </p>
          </>
        )}
      </div>
    </main>
  );
}

function PrimaryNav({ variant, activeTab }: { variant: "sidebar" | "dock"; activeTab: TabName }) {
  const switchTab = useAppStore((state) => state.switchTab);
  const setPlayerOpen = useAppStore((state) => state.setPlayerOpen);
  const navRef = useRef<HTMLElement | null>(null);
  const indicatorRef = useRef<HTMLSpanElement | null>(null);
  const itemRefs = useRef(new Map<TabName, HTMLAnchorElement>());
  const previousRectRef = useRef<{ x: number; y: number; width: number; height: number } | null>(null);
  const reduced = useMotionReduced();
  const sidebar = variant === "sidebar";

  const measure = useCallback(() => {
    const nav = navRef.current;
    const item = itemRefs.current.get(activeTab);
    const indicator = indicatorRef.current;
    if (!nav || !item || !indicator) {
      return;
    }
    const navRect = nav.getBoundingClientRect();
    const itemRect = item.getBoundingClientRect();
    if (navRect.width === 0 || itemRect.width === 0) {
      return;
    }
    const rect = {
      x: itemRect.left - navRect.left,
      y: itemRect.top - navRect.top,
      width: itemRect.width,
      height: itemRect.height,
    };
    const previous = previousRectRef.current;
    previousRectRef.current = rect;
    if (reduced || !previous) {
      gsap.set(indicator, { x: rect.x, y: rect.y, width: rect.width, height: rect.height, opacity: 1 });
      return;
    }
    gsap.to(indicator, {
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
      opacity: 1,
      duration: 0.34,
      ease: "power3.out",
      overwrite: "auto",
    });
  }, [activeTab, reduced]);

  useIsomorphicLayoutEffect(() => {
    measure();
  }, [measure]);

  useEffect(() => {
    window.addEventListener("resize", measure);
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && navRef.current) {
      observer = new ResizeObserver(() => measure());
      observer.observe(navRef.current);
    }
    return () => {
      window.removeEventListener("resize", measure);
      observer?.disconnect();
    };
  }, [measure]);

  return (
    <nav
      ref={navRef}
      aria-label="Primary"
      className={cn(
        "relative",
        sidebar
          ? "flex flex-col gap-1 rounded-[24px] glass p-1.5"
          : "w-full rounded-full glass-strong p-1.5 shadow-2xl",
      )}
    >
      <span
        ref={indicatorRef}
        aria-hidden="true"
        className="glass-active pointer-events-none absolute left-0 top-0 rounded-full opacity-0"
        style={{ transition: "none" }}
      />
      {sidebar ? (
        <div className="relative z-10 flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.tab;
            return (
              <a
                key={item.tab}
                ref={(element) => {
                  if (element) {
                    itemRefs.current.set(item.tab, element);
                  } else {
                    itemRefs.current.delete(item.tab);
                  }
                }}
                href={`#${item.tab}`}
                onClick={(event) => {
                  event.preventDefault();
                  if (useAppStore.getState().playerOpen) {
                    setPlayerOpen(false);
                  }
                  switchTab(TAB_ROUTES[item.tab]);
                }}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-[52px] w-full items-center gap-3 rounded-[18px] px-4 text-sm font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50",
                  active ? "text-ink" : "text-ink-secondary hover:bg-ink/5 hover:text-ink",
                )}
              >
                <Icon icon={item.icon} className="h-[18px] w-[18px]" />
                <span>{item.label}</span>
              </a>
            );
          })}
        </div>
      ) : (
        <div className="relative z-10 grid grid-cols-4 gap-1">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.tab;
            return (
              <a
                key={item.tab}
                ref={(element) => {
                  if (element) {
                    itemRefs.current.set(item.tab, element);
                  } else {
                    itemRefs.current.delete(item.tab);
                  }
                }}
                href={`#${item.tab}`}
                onClick={(event) => {
                  event.preventDefault();
                  if (useAppStore.getState().playerOpen) {
                    setPlayerOpen(false);
                  }
                  switchTab(TAB_ROUTES[item.tab]);
                }}
                aria-current={active ? "page" : undefined}
                aria-label={item.label}
                title={item.label}
                className={cn(
                  "flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-full px-2 text-[11px] font-semibold leading-none transition-[color,transform] duration-200 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50",
                  active ? "text-ink" : "text-ink-secondary hover:text-ink",
                )}
              >
                <Icon icon={item.icon} className="h-[19px] w-[19px]" />
                <span>{item.label}</span>
              </a>
            );
          })}
        </div>
      )}
    </nav>
  );
}

function RouteView({ route }: { route: Route }) {
  switch (route.name) {
    case "home":
      return <HomeScreen />;
    case "search":
      return <SearchScreen initialQuery={route.query} />;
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

interface RoutePane {
  key: number;
  route: Route;
}

export default function OmoApp() {
  const initialized = useAppStore((state) => state.initialized);
  const booting = useAppStore((state) => state.booting);
  const bootError = useAppStore((state) => state.bootError);
  const profile = useAppStore((state) => state.profile);
  const route = useAppStore((state) => state.route);
  const routeKey = useAppStore((state) => state.routeKey);
  const routeDirection = useAppStore((state) => state.routeDirection);
  const reduced = useMotionReduced();

  const [panes, setPanes] = useState<RoutePane[]>([{ key: routeKey, route }]);
  const directionRef = useRef<RouteDirection>(routeDirection);
  const paneRefs = useRef(new Map<number, HTMLDivElement>());
  const scrollRef = useRef<HTMLElement | null>(null);
  const shellRef = useRef<HTMLDivElement | null>(null);

  useAppEffects();

  useEffect(() => {
    void useAppStore.getState().init();
  }, []);

  const activeTab = useMemo(() => tabForRoute(route), [route]);
  const hasProfile = Boolean(profile);

  // Keep the outgoing route mounted while the new route enters.
  useIsomorphicLayoutEffect(() => {
    directionRef.current = routeDirection;
    setPanes((current) => {
      const last = current[current.length - 1];
      if (last && last.key === routeKey) {
        return current;
      }
      if (!last) {
        return [{ key: routeKey, route }];
      }
      if (reduced || prefersReducedMotion()) {
        return [{ key: routeKey, route }];
      }
      return [last, { key: routeKey, route }];
    });
  }, [routeKey, route, routeDirection, reduced]);

  useEffect(() => {
    if (reduced) {
      setPanes((current) => (current.length > 1 ? [current[current.length - 1]] : current));
    }
  }, [reduced]);

  // Slide the route stage in the direction of travel.
  useIsomorphicLayoutEffect(() => {
    const scroll = scrollRef.current;
    if (scroll) {
      scroll.scrollTop = 0;
    }
    if (panes.length === 0) {
      return;
    }
    if (panes.length < 2) {
      const only = paneRefs.current.get(panes[0].key);
      if (only) {
        gsap.set(only, { clearProps: "x,opacity,scale" });
      }
      return;
    }
    const [oldPane, newPane] = panes;
    const oldElement = paneRefs.current.get(oldPane.key);
    const newElement = paneRefs.current.get(newPane.key);
    if (!oldElement || !newElement) {
      setPanes([newPane]);
      return;
    }
    if (reduced || prefersReducedMotion()) {
      setPanes([newPane]);
      return;
    }
    gsap.killTweensOf([oldElement, newElement]);
    gsap.set([oldElement, newElement], { clearProps: "x,opacity,scale" });

    const direction = directionRef.current;
    const finish = () => {
      gsap.set(newElement, { clearProps: "x,opacity,scale" });
      setPanes((current) =>
        current.length === 2 && current[1].key === newPane.key ? [current[1]] : current,
      );
    };

    if (direction === "replace") {
      const timeline = gsap.timeline({ onComplete: finish });
      timeline
        .fromTo(
          newElement,
          { opacity: 0.25, scale: 0.992 },
          { opacity: 1, scale: 1, duration: 0.32, ease: "power2.out" },
          0,
        )
        .to(oldElement, { opacity: 0, duration: 0.16, ease: "power1.in" }, 0);
      return () => {
        timeline.kill();
        gsap.set([oldElement, newElement], { clearProps: "x,opacity,scale" });
      };
    }

    const forward = direction !== "back";
    const timeline = gsap.timeline({ onComplete: finish });
    timeline
      .fromTo(
        newElement,
        { x: forward ? 56 : -56, opacity: 0.35 },
        { x: 0, opacity: 1, duration: 0.38, ease: "power3.out" },
        0,
      )
      .to(
        oldElement,
        { x: forward ? -40 : 40, opacity: 0, duration: 0.26, ease: "power2.in" },
        0,
      );
    return () => {
      timeline.kill();
      gsap.set([oldElement, newElement], { clearProps: "x,opacity,scale" });
    };
  }, [panes, reduced]);

  // Shell entrance once the profile is ready.
  useEffect(() => {
    if (!initialized || !hasProfile) {
      return;
    }
    const element = shellRef.current;
    if (!element || reduced || prefersReducedMotion()) {
      return;
    }
    const tween = gsap.fromTo(
      element,
      { opacity: 0, y: 8 },
      { opacity: 1, y: 0, duration: 0.45, ease: "power3.out", clearProps: "opacity,transform" },
    );
    return () => {
      tween.kill();
    };
  }, [initialized, hasProfile, reduced]);

  if (!initialized) {
    return (
      <div className="omo-viewport-min relative overflow-hidden bg-bg">
        <AmbientBackground />
        <SplashScreen
          error={bootError}
          onRetry={() => {
            void useAppStore.getState().init();
          }}
        />
        <ToastHost />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="omo-viewport-min relative overflow-hidden bg-bg">
        <AmbientBackground />
        <AuthScreen />
        <ToastHost />
      </div>
    );
  }

  return (
    <div className="omo-viewport relative overflow-hidden bg-bg text-ink">
      <AmbientBackground />
      <div
        ref={shellRef}
        className="relative z-10 flex h-full min-h-0 flex-col lg:grid lg:grid-cols-[280px_minmax(0,1fr)]"
      >
        <aside className="hidden min-h-0 flex-col gap-5 px-4 pb-4 pt-[max(1rem,env(safe-area-inset-top))] lg:flex">
          <div className="flex items-center gap-3 px-2 pt-1">
            <span className="glass flex h-11 w-11 items-center justify-center rounded-[16px]">
              <OmoMark className="h-6 w-6" />
            </span>
            <div className="min-w-0">
              <p className="text-lg font-bold leading-none tracking-[-0.03em] text-ink">OMO</p>
            </div>
          </div>
          <PrimaryNav variant="sidebar" activeTab={activeTab} />
          <div className="mt-auto">
            <MiniPlayer />
          </div>
        </aside>

        <div className="relative z-10 flex min-h-0 min-w-0 flex-1 flex-col lg:min-h-0">
          <main
            ref={scrollRef}
            className="omo-scroll relative min-h-0 flex-1 overflow-y-auto overflow-x-clip overscroll-contain pt-[max(0.75rem,env(safe-area-inset-top))] lg:pt-6"
          >
            <div className="relative min-h-full overflow-x-clip">
              {panes.map((pane, index) => {
                const incoming = index === panes.length - 1;
                return (
                  <div
                    key={pane.key}
                    ref={(element) => {
                      if (element) {
                        paneRefs.current.set(pane.key, element);
                      } else {
                        paneRefs.current.delete(pane.key);
                      }
                    }}
                    className={cn(incoming ? "relative" : "pointer-events-none absolute inset-x-0 top-0")}
                    aria-hidden={!incoming ? true : undefined}
                    inert={!incoming ? true : undefined}
                  >
                    <RouteView route={pane.route} />
                  </div>
                );
              })}
            </div>
          </main>

          <div className="relative z-20 shrink-0 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 lg:hidden">
            <div className="mx-auto flex w-full max-w-[720px] flex-col gap-2">
              <MiniPlayer />
              <PrimaryNav variant="dock" activeTab={activeTab} />
            </div>
          </div>
        </div>

        <FullPlayer />
        <QueueSheet />
        <PlaylistPicker />
        <ToastHost />
        {booting ? (
          <div className="pointer-events-none fixed inset-x-0 top-2 z-[60] flex justify-center">
            <span className="glass-strong inline-flex min-h-[36px] items-center gap-2 rounded-full px-3 text-xs text-ink-secondary">
              <LoadingDots />
              Refreshing
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
