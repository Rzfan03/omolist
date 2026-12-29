"use client";

import {
  faBackwardStep,
  faChevronDown,
  faChevronUp,
  faClock,
  faForwardStep,
  faHeart as faHeartSolid,
  faListUl,
  faMicrophoneLines,
  faPause,
  faPlay,
  faPlus,
  faRepeat,
  faShuffle,
  faSliders,
} from "@fortawesome/free-solid-svg-icons";
import { faHeart } from "@fortawesome/free-regular-svg-icons";
import gsap from "gsap";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { AmbientBackground } from "@/components/AmbientBackground";
import { LyricsView } from "@/components/LyricsView";
import {
  EmptyState,
  GlassButton,
  IconButton,
  LoadingDots,
  MediaArtwork,
  Sheet,
  SliderRow,
} from "@/components/ui";
import { Icon } from "@/lib/icons";
import { prefetchLyrics } from "@/lib/lyrics";
import { useMotionReduced, useIsomorphicLayoutEffect } from "@/lib/motion";
import { selectCurrentSong, useAppStore } from "@/lib/store";
import { cn, formatDuration } from "@/lib/utils";

function findVisibleMiniSurface(): HTMLElement | null {
  const candidates = document.querySelectorAll<HTMLElement>("[data-mini-surface]");
  for (const candidate of candidates) {
    const rect = candidate.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return candidate;
    }
  }
  return null;
}

function PlayerTool({
  icon,
  label,
  onClick,
  active = false,
  pressed,
}: {
  icon: Parameters<typeof Icon>[0]["icon"];
  label: string;
  onClick: () => void;
  active?: boolean;
  pressed?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className={cn(
        "omo-press flex h-12 w-12 items-center justify-center rounded-full transition-[background-color,color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50",
        active ? "glass-active text-ink" : "glass-button text-ink",
      )}
    >
      <Icon icon={icon} className="h-[18px] w-[18px]" />
    </button>
  );
}

function SeekBar({
  value,
  max,
  onSeek,
}: {
  value: number;
  max: number;
  onSeek: (value: number) => void;
}) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;

  return (
    <div className="omo-seek" style={{ "--omo-seek-ratio": ratio } as CSSProperties}>
      <input
        type="range"
        min={0}
        max={max}
        step={250}
        value={value}
        onChange={(event) => onSeek(Number(event.target.value))}
        aria-label="Seek"
        aria-valuetext={`${formatDuration(value)} of ${formatDuration(max)}`}
        className="omo-seek-input"
      />
    </div>
  );
}

export function FullPlayer() {
  const open = useAppStore((state) => state.playerOpen);
  const song = useAppStore(selectCurrentSong);
  const queue = useAppStore((state) => state.queue);
  const currentIndex = useAppStore((state) => state.currentIndex);
  const settings = useAppStore((state) => state.settings);
  const positionMs = useAppStore((state) => state.positionMs);
  const durationMs = useAppStore((state) => state.durationMs);
  const playing = useAppStore((state) => state.playing);
  const loading = useAppStore((state) => state.loadingTrack);
  const shuffle = useAppStore((state) => state.shuffle);
  const repeat = useAppStore((state) => state.repeat);
  const playbackError = useAppStore((state) => state.playbackError);
  const liked = useAppStore((state) => (song ? state.liked.some((item) => item.id === song.id) : false));
  const sleepTimerEndsAt = useAppStore((state) => state.sleepTimerEndsAt);

  const setPlayerOpen = useAppStore((state) => state.setPlayerOpen);
  const setQueueOpen = useAppStore((state) => state.setQueueOpen);
  const togglePlay = useAppStore((state) => state.togglePlay);
  const next = useAppStore((state) => state.next);
  const previous = useAppStore((state) => state.previous);
  const seek = useAppStore((state) => state.seek);
  const toggleShuffle = useAppStore((state) => state.toggleShuffle);
  const cycleRepeat = useAppStore((state) => state.cycleRepeat);
  const toggleLike = useAppStore((state) => state.toggleLike);
  const updateSettings = useAppStore((state) => state.updateSettings);
  const retryCurrent = useAppStore((state) => state.retryCurrent);
  const openAddToPlaylist = useAppStore((state) => state.openAddToPlaylist);
  const setSleepTimer = useAppStore((state) => state.setSleepTimer);
  const navigate = useAppStore((state) => state.navigate);
  const switchTab = useAppStore((state) => state.switchTab);

  const [rendered, setRendered] = useState(open);
  const [lyricsOpen, setLyricsOpen] = useState(false);
  const [lyricsMounted, setLyricsMounted] = useState(false);
  const [speedOpen, setSpeedOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const lyricsCloseRef = useRef<HTMLButtonElement | null>(null);
  const lyricsTriggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const titleRef = useRef<HTMLHeadingElement | null>(null);
  const spacerRef = useRef<HTMLDivElement | null>(null);
  const artRef = useRef<HTMLDivElement | null>(null);
  const metaRef = useRef<HTMLDivElement | null>(null);
  const scrollRangeRef = useRef(0);
  const expandedTitleHeightRef = useRef(0);
  const scrollProgressRef = useRef(0);
  const songId = song?.id ?? null;
  const reducedMotion = useMotionReduced();

  useEffect(() => {
    if (!song) {
      return;
    }
    const timeout = window.setTimeout(() => prefetchLyrics(song), 300);
    return () => window.clearTimeout(timeout);
  }, [song]);

  const closeLyrics = useCallback(() => {
    setLyricsOpen(false);
    window.setTimeout(() => lyricsTriggerRef.current?.focus(), 0);
  }, []);

  useEffect(() => {
    if (!open) {
      setLyricsOpen(false);
      setLyricsMounted(false);
      setSpeedOpen(false);
      setMoreOpen(false);
      return;
    }
    if (lyricsOpen) {
      setLyricsMounted(true);
    }
  }, [open, lyricsOpen]);

  useEffect(() => {
    if (lyricsOpen || !lyricsMounted) {
      return;
    }
    const timeout = window.setTimeout(() => setLyricsMounted(false), reducedMotion ? 0 : 240);
    return () => window.clearTimeout(timeout);
  }, [lyricsOpen, lyricsMounted, reducedMotion]);

  useEffect(() => {
    if (!lyricsOpen || !lyricsMounted) {
      return;
    }
    const frame = requestAnimationFrame(() => lyricsCloseRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [lyricsOpen, lyricsMounted]);

  useEffect(() => {
    if (!lyricsOpen) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") {
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      closeLyrics();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [lyricsOpen, closeLyrics]);

  useEffect(() => {
    if (open) {
      setRendered(true);
      return;
    }
    if (!rendered) {
      return;
    }
    const element = rootRef.current;
    if (!element) {
      setRendered(false);
      return;
    }
    const content = contentRef.current;
    const ambient = element.querySelector<HTMLElement>(".ambient-stage");
    const target = findVisibleMiniSurface();
    if (reducedMotion || !target) {
      if (reducedMotion) {
        gsap.killTweensOf(element);
        gsap.set(element, {
          clearProps: "opacity,transform,backgroundColor,borderRadius,transformOrigin",
        });
        if (content) {
          gsap.set(content, { clearProps: "opacity" });
        }
        if (ambient) {
          gsap.set(ambient, { clearProps: "opacity" });
        }
        setRendered(false);
        return;
      }
      gsap.killTweensOf(element);
      const tween = gsap.to(element, {
        y: 44,
        opacity: 0,
        scale: 0.985,
        duration: 0.22,
        ease: "power2.in",
        onComplete: () => {
          setRendered(false);
        },
      });
      return () => {
        tween.kill();
      };
    }
    const sourceRect = element.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    if (sourceRect.width === 0 || sourceRect.height === 0 || targetRect.width === 0 || targetRect.height === 0) {
      setRendered(false);
      return;
    }
    const targetStyle = getComputedStyle(target);
    const sourceCenterX = sourceRect.left + sourceRect.width / 2;
    const sourceCenterY = sourceRect.top + sourceRect.height / 2;
    const targetCenterX = targetRect.left + targetRect.width / 2;
    const targetCenterY = targetRect.top + targetRect.height / 2;
    gsap.killTweensOf(element);
    if (content) {
      gsap.killTweensOf(content);
    }
    if (ambient) {
      gsap.killTweensOf(ambient);
    }
    target.style.opacity = "0";
    const timeline = gsap.timeline({
      onComplete: () => {
        target.style.opacity = "";
        setRendered(false);
      },
    });
    if (content) {
      timeline.to(content, { opacity: 0, duration: 0.16, ease: "power1.in" }, 0);
    }
    if (ambient) {
      timeline.to(ambient, { opacity: 0, duration: 0.16, ease: "power1.in" }, 0);
    }
    timeline.to(
      element,
      {
        x: targetCenterX - sourceCenterX,
        y: targetCenterY - sourceCenterY,
        scaleX: targetRect.width / sourceRect.width,
        scaleY: targetRect.height / sourceRect.height,
        borderRadius: targetStyle.borderRadius || "22px",
        backgroundColor: targetStyle.backgroundColor,
        transformOrigin: "50% 50%",
        duration: 0.38,
        ease: "power3.inOut",
      },
      0,
    );
    return () => {
      timeline.kill();
      target.style.opacity = "";
      gsap.set(element, {
        clearProps: "opacity,transform,backgroundColor,borderRadius,transformOrigin",
      });
      if (content) {
        gsap.set(content, { clearProps: "opacity" });
      }
      if (ambient) {
        gsap.set(ambient, { clearProps: "opacity" });
      }
    };
  }, [open, rendered, reducedMotion]);

  useEffect(() => {
    if (!open || !rendered) {
      return;
    }
    const element = rootRef.current;
    if (!element) {
      return;
    }
    const content = contentRef.current;
    const ambient = element.querySelector<HTMLElement>(".ambient-stage");
    gsap.killTweensOf(element);
    if (content) {
      gsap.killTweensOf(content);
    }
    if (ambient) {
      gsap.killTweensOf(ambient);
    }
    gsap.set(element, {
      clearProps: "opacity,transform,backgroundColor,borderRadius,transformOrigin",
    });
    if (content) {
      gsap.set(content, { clearProps: "opacity" });
    }
    if (ambient) {
      gsap.set(ambient, { clearProps: "opacity" });
    }
    if (reducedMotion) {
      return;
    }
    const timeline = gsap.timeline();
    timeline.fromTo(
      element,
      { y: 44, opacity: 0, scale: 0.985 },
      { y: 0, opacity: 1, scale: 1, duration: 0.4, ease: "power3.out", clearProps: "opacity,transform" },
    );
    return () => {
      timeline.kill();
    };
  }, [open, rendered, reducedMotion]);

  useIsomorphicLayoutEffect(() => {
    if (!open || !rendered) {
      return;
    }
    const panel = panelRef.current;
    const title = titleRef.current;
    const spacer = spacerRef.current;
    if (!panel || !title || !spacer) {
      return;
    }
    panel.scrollTop = 0;
    spacer.style.height = "0px";
    title.style.fontSize = "";
    title.style.lineHeight = "";
    scrollProgressRef.current = 0;
    if (reducedMotion) {
      scrollRangeRef.current = 0;
      return;
    }
    expandedTitleHeightRef.current = title.offsetHeight;
    scrollRangeRef.current = Math.max(0, panel.scrollHeight - panel.clientHeight);
    const onResize = () => {
      if (panel.scrollTop > 0) {
        return;
      }
      title.style.fontSize = "";
      title.style.lineHeight = "";
      spacer.style.height = "0px";
      expandedTitleHeightRef.current = title.offsetHeight;
      scrollRangeRef.current = Math.max(0, panel.scrollHeight - panel.clientHeight);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
    };
  }, [open, rendered, songId, playbackError, reducedMotion]);

  function handlePanelScroll() {
    const panel = panelRef.current;
    const title = titleRef.current;
    const spacer = spacerRef.current;
    if (!panel || !title || !spacer || reducedMotion) {
      return;
    }
    const range = scrollRangeRef.current;
    if (range <= 0) {
      return;
    }
    const progress = Math.max(0, Math.min(1, panel.scrollTop / range));
    if (Math.abs(progress - scrollProgressRef.current) < 0.002) {
      return;
    }
    scrollProgressRef.current = progress;
    const eased = progress * progress * (3 - 2 * progress);
    title.style.fontSize = `${26 - 10 * eased}px`;
    title.style.lineHeight = `${1.08 + 0.16 * eased}`;
    const collapsedHeight = title.offsetHeight;
    const freed = Math.max(0, expandedTitleHeightRef.current - collapsedHeight);
    spacer.style.height = `${freed}px`;
  }

  useEffect(() => {
    if (!open || !songId) {
      return;
    }
    const targets = [artRef.current, metaRef.current].filter(
      (element): element is HTMLDivElement => Boolean(element),
    );
    if (targets.length === 0 || reducedMotion) {
      return;
    }
    const timeline = gsap.timeline();
    if (artRef.current) {
      timeline.fromTo(
        artRef.current,
        { scale: 0.97, opacity: 0.6 },
        { scale: 1, opacity: 1, duration: 0.38, ease: "power2.out", clearProps: "opacity,transform" },
        0,
      );
    }
    if (metaRef.current) {
      timeline.fromTo(
        metaRef.current,
        { y: 10, opacity: 0.55 },
        { y: 0, opacity: 1, duration: 0.32, ease: "power2.out", clearProps: "opacity,transform" },
        0.04,
      );
    }
    return () => {
      timeline.kill();
    };
  }, [open, songId, reducedMotion]);

  if (!rendered) {
    return null;
  }

  const maxDuration = Math.max(1, durationMs || song?.durationMs || 0);
  const progress = Math.min(positionMs, maxDuration);
  const remaining = Math.max(0, maxDuration - progress);
  const nextItem = song ? queue[currentIndex + 1] ?? null : null;

  return (
    <div
      ref={rootRef}
      className={cn(
        "player-stage fixed inset-0 z-40 flex justify-center overflow-hidden bg-bg text-ink",
        !open && "pointer-events-none",
      )}
      role="dialog"
      aria-modal="true"
      aria-label="Now playing"
    >
      <AmbientBackground contained />
      <div ref={contentRef} className="omo-viewport relative z-10 flex w-full max-w-[560px] flex-col overflow-hidden lg:max-w-[1180px] lg:px-6 lg:py-4">
        <div
          className={cn(
            "relative z-10 flex min-h-0 flex-1 flex-col transition-[opacity,transform] ease-out",
            lyricsOpen ? "pointer-events-none scale-[0.97] opacity-0" : "scale-100 opacity-100",
          )}
          style={{ transitionDuration: reducedMotion ? "0ms" : lyricsOpen ? "180ms" : "320ms" }}
          inert={lyricsOpen}
          aria-hidden={lyricsOpen || undefined}
        >
          <header className="flex shrink-0 items-center justify-between gap-2 px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
            <IconButton icon={faChevronDown} label="Close player" onClick={() => setPlayerOpen(false)} />
            <p className="min-w-0 truncate text-center text-xs font-medium text-ink-secondary">
              {song?.album || "Now playing"}
            </p>
            <IconButton icon={faListUl} label="Open queue" onClick={() => setQueueOpen(true)} />
          </header>

          {!song ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6">
              <EmptyState
                icon={faListUl}
                title="Nothing is playing"
                action={
                  <GlassButton
                    onClick={() => {
                      setPlayerOpen(false);
                      switchTab({ name: "home" });
                    }}
                  >
                    Browse music
                  </GlassButton>
                }
              />
            </div>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(360px,430px)] lg:gap-8 lg:py-1">
              <div className="relative mx-auto min-h-0 w-full flex-1">
                <div className="absolute inset-0 flex items-center justify-center px-5 py-3 lg:px-0 lg:py-2">
                  <div className="omo-player-art relative">
                    <button
                      type="button"
                      onClick={() => setLyricsOpen(true)}
                      aria-label={`Show lyrics for ${song.title}`}
                      title="Show lyrics"
                      className="group flex h-full w-full items-center justify-center rounded-[26px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
                    >
                      <MediaArtwork
                        path={song.artworkUrl}
                        alt={song.title}
                        priority
                        className="h-full w-full rounded-[26px] shadow-2xl transition-transform duration-200 group-hover:scale-[1.015] group-active:scale-[0.985]"
                      />
                    </button>
                  </div>
                </div>
              </div>

              <div
                ref={panelRef}
                onScroll={handlePanelScroll}
                className="player-panel omo-scroll omo-player-panel mt-auto shrink-0 overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 lg:my-auto lg:px-6 lg:pb-6 lg:pt-6"
              >
                <div ref={metaRef} className="flex items-start gap-1.5">
                  <div className="min-w-0 flex-1 pb-1">
                    <h1
                      ref={titleRef}
                      className="text-balance text-[26px] font-bold leading-[1.08] tracking-[-0.03em] text-ink"
                    >
                      {song.title}
                    </h1>
                    <p className="mt-1.5 truncate text-base text-ink-secondary">{song.artist}</p>
                    {song.album ? (
                      <p className="mt-0.5 truncate text-xs text-ink-tertiary">{song.album}</p>
                    ) : null}
                  </div>
                  <IconButton
                    icon={liked ? faHeartSolid : faHeart}
                    label={liked ? "Remove from Liked Songs" : "Add to Liked Songs"}
                    active={liked}
                    onClick={() => void toggleLike(song)}
                  />
                  <IconButton icon={faPlus} label="Add to playlist" onClick={() => openAddToPlaylist(song)} />
                </div>

                {playbackError ? (
                  <div className="mt-4 rounded-medium glass px-4 py-3" role="alert">
                    <p className="text-sm leading-relaxed text-ink">{playbackError}</p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      <GlassButton variant="secondary" size="sm" onClick={retryCurrent}>
                        Try again
                      </GlassButton>
                      <GlassButton
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setPlayerOpen(false);
                          switchTab({ name: "search" });
                        }}
                      >
                        Find another track
                      </GlassButton>
                    </div>
                  </div>
                ) : null}

                <div className="mt-3">
                  <SeekBar value={progress} max={maxDuration} onSeek={seek} />
                  <div className="-mt-2 flex items-center justify-between px-0.5 text-[11px] font-medium tabular-nums text-ink-secondary">
                    <span className="text-ink">{formatDuration(positionMs)}</span>
                    <span>-{formatDuration(remaining)}</span>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between px-1">
                  <button
                    type="button"
                    onClick={toggleShuffle}
                    aria-label={shuffle ? "Shuffle on" : "Shuffle queue"}
                    aria-pressed={shuffle}
                    title={shuffle ? "Shuffle on" : "Shuffle queue"}
                    className={cn(
                      "flex h-12 w-12 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50",
                      shuffle ? "glass-active text-ink" : "text-ink hover:bg-ink/10",
                    )}
                  >
                    <Icon icon={faShuffle} className="h-[18px] w-[18px]" />
                  </button>
                  <button
                    type="button"
                    onClick={previous}
                    aria-label="Previous track"
                    title="Previous track"
                    className="flex h-12 w-12 items-center justify-center rounded-full text-ink transition-colors hover:bg-ink/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
                  >
                    <Icon icon={faBackwardStep} className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={togglePlay}
                    aria-label={loading ? "Loading track" : playing ? "Pause" : "Play"}
                    title={loading ? "Loading track" : playing ? "Pause" : "Play"}
                    aria-busy={loading || undefined}
                    className="glass-active omo-press flex h-16 w-16 items-center justify-center rounded-full text-ink shadow-2xl transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
                  >
                    {loading ? (
                      <LoadingDots className="text-ink" />
                    ) : (
                      <Icon icon={playing ? faPause : faPlay} className="h-6 w-6" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={next}
                    aria-label="Next track"
                    title="Next track"
                    className="flex h-12 w-12 items-center justify-center rounded-full text-ink transition-colors hover:bg-ink/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
                  >
                    <Icon icon={faForwardStep} className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={cycleRepeat}
                    aria-label={`Repeat ${repeat}`}
                    title={`Repeat ${repeat}`}
                    className={cn(
                      "relative flex h-12 w-12 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50",
                      repeat === "off" ? "text-ink hover:bg-ink/10" : "glass-active text-ink",
                    )}
                  >
                    <Icon icon={faRepeat} className="h-[18px] w-[18px]" />
                    {repeat === "one" ? (
                      <span className="glass-strong absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold text-ink">
                        1
                      </span>
                    ) : null}
                  </button>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2">
                  <button
                    ref={lyricsTriggerRef}
                    type="button"
                    onClick={() => setLyricsOpen(true)}
                    aria-label="Show lyrics"
                    title="Show lyrics"
                    className="glass-button omo-press inline-flex h-12 shrink-0 items-center gap-2 rounded-full px-4 text-[13px] font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
                  >
                    <Icon icon={faMicrophoneLines} className="h-4 w-4" />
                    Lyrics
                  </button>
                  <div className="flex items-center gap-1">
                    <PlayerTool
                      icon={faListUl}
                      label={queue.length > 0 ? `Queue, ${queue.length} tracks` : "Queue"}
                      onClick={() => setQueueOpen(true)}
                    />
                    <PlayerTool
                      icon={faSliders}
                      label="Playback speed"
                      onClick={() => setSpeedOpen(true)}
                      active={speedOpen}
                    />
                    <PlayerTool icon={faClock} label="Player options" onClick={() => setMoreOpen(true)} />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setQueueOpen(true)}
                  className="glass-button mt-4 flex min-h-[48px] w-full items-center gap-3 rounded-full px-4 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
                >
                  <span className="shrink-0 text-[11px] font-semibold text-ink-secondary">Up Next</span>
                  <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-ink">
                    {nextItem ? `${nextItem.song.title} · ${nextItem.song.artist}` : "End of queue"}
                  </span>
                  <Icon icon={faChevronUp} className="h-3.5 w-3.5 shrink-0 text-ink-secondary" />
                </button>
                <div ref={spacerRef} aria-hidden="true" className="shrink-0" />
              </div>
            </div>
          )}
        </div>

        {song ? (
          <>
            <Sheet open={speedOpen} onClose={() => setSpeedOpen(false)} title="Playback speed">
              <SliderRow
                label="Speed"
                min={0.5}
                max={2}
                step={0.05}
                value={settings.playbackSpeed}
                displayValue={`${settings.playbackSpeed.toFixed(2)}x`}
                onChange={(value) => updateSettings({ playbackSpeed: value })}
              />
              <div className="mt-3 flex flex-wrap gap-2">
                {[0.75, 1, 1.25, 1.5, 2].map((speed) => (
                  <GlassButton
                    key={speed}
                    size="sm"
                    variant={Math.abs(settings.playbackSpeed - speed) < 0.01 ? "primary" : "secondary"}
                    onClick={() => updateSettings({ playbackSpeed: speed })}
                  >
                    {speed}x
                  </GlassButton>
                ))}
              </div>
            </Sheet>

            <Sheet open={moreOpen} onClose={() => setMoreOpen(false)} title="Player options">
              <div className="space-y-5 pb-2">
                <section>
                  <h3 className="mb-2 text-sm font-medium text-ink">Sleep timer</h3>
                  {sleepTimerEndsAt !== null ? (
                    <p className="mb-3 text-xs text-ink-tertiary">Timer active</p>
                  ) : null}
                  <div className="grid grid-cols-3 gap-2">
                    {[15, 30, 45, 60, 90].map((minutes) => (
                      <GlassButton
                        key={minutes}
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setSleepTimer(minutes);
                          setMoreOpen(false);
                        }}
                      >
                        {minutes} min
                      </GlassButton>
                    ))}
                    <GlassButton
                      size="sm"
                      variant="secondary"
                      disabled={sleepTimerEndsAt === null}
                      onClick={() => {
                        setSleepTimer(null);
                        setMoreOpen(false);
                      }}
                    >
                      Off
                    </GlassButton>
                  </div>
                </section>

                <section className="space-y-1.5">
                  <h3 className="mb-2 text-sm font-medium text-ink">Track</h3>
                  <GlassButton
                    variant="secondary"
                    className="w-full justify-start"
                    onClick={() => {
                      setMoreOpen(false);
                      openAddToPlaylist(song);
                    }}
                  >
                    <Icon icon={faPlus} className="h-3.5 w-3.5" />
                    Add to playlist
                  </GlassButton>
                  <GlassButton
                    variant="secondary"
                    className="w-full justify-start"
                    onClick={() => {
                      setMoreOpen(false);
                      setPlayerOpen(false);
                      navigate({ name: "audioEffects" });
                    }}
                  >
                    <Icon icon={faSliders} className="h-3.5 w-3.5" />
                    Audio effects and output
                  </GlassButton>
                </section>
              </div>
            </Sheet>
          </>
        ) : null}
      </div>

      {song && lyricsMounted ? (
        <div
          className={cn(
            "omo-lyrics-page absolute inset-0 z-20 flex flex-col",
            !lyricsOpen && "omo-lyrics-page-out",
          )}
          role="region"
          aria-label="Lyrics"
          aria-hidden={!lyricsOpen || undefined}
          inert={!lyricsOpen}
        >
          <div className="mx-auto flex h-full min-h-0 w-full max-w-[760px] flex-col px-5 sm:px-8">
            <header className="omo-lyrics-enter flex shrink-0 items-center justify-between gap-3 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
              <button
                ref={lyricsCloseRef}
                type="button"
                onClick={closeLyrics}
                aria-label="Back to player"
                title="Back to player"
                className="glass-button omo-press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
              >
                <Icon icon={faChevronDown} className="h-[18px] w-[18px]" />
              </button>
              <div className="min-w-0 flex-1 text-center">
                <p className="truncate text-[13px] font-semibold text-ink">{song.title}</p>
                <p className="truncate text-[11px] text-ink-secondary">{song.artist}</p>
              </div>
              <span aria-hidden="true" className="h-11 w-11 shrink-0" />
            </header>

            <div className="omo-lyrics-enter omo-lyrics-enter-2 omo-lyrics-mask min-h-0 flex-1">
              <LyricsView song={song} positionMs={positionMs} onSeek={seek} active={lyricsOpen} />
            </div>

            <footer className="omo-lyrics-enter omo-lyrics-enter-3 shrink-0 pb-[max(1.1rem,env(safe-area-inset-bottom))] pt-2">
              <SeekBar value={progress} max={maxDuration} onSeek={seek} />
              <div className="-mt-2 flex items-center justify-between px-0.5 text-[11px] font-medium tabular-nums text-ink-secondary">
                <span className="text-ink">{formatDuration(positionMs)}</span>
                <span>-{formatDuration(remaining)}</span>
              </div>
              <div className="mt-3 flex items-center justify-center">
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={loading ? "Loading track" : playing ? "Pause" : "Play"}
                  title={loading ? "Loading track" : playing ? "Pause" : "Play"}
                  aria-busy={loading || undefined}
                  className="glass-active omo-press flex h-14 w-14 items-center justify-center rounded-full text-ink shadow-2xl transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
                >
                  {loading ? (
                    <LoadingDots className="text-ink" />
                  ) : (
                    <Icon icon={playing ? faPause : faPlay} className="h-5 w-5" />
                  )}
                </button>
              </div>
            </footer>
          </div>
        </div>
      ) : null}
    </div>
  );
}
