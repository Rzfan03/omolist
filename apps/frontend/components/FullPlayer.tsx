"use client";

import {
  faBackwardStep,
  faChevronDown,
  faChevronUp,
  faClock,
  faForwardStep,
  faHeart as faHeartSolid,
  faImage,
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
import { useEffect, useRef, useState } from "react";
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

const hiddenFace = {
  backfaceVisibility: "hidden" as const,
  WebkitBackfaceVisibility: "hidden" as const,
};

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
  const [speedOpen, setSpeedOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const titleRef = useRef<HTMLHeadingElement | null>(null);
  const spacerRef = useRef<HTMLDivElement | null>(null);
  const artRef = useRef<HTMLDivElement | null>(null);
  const flipRef = useRef<HTMLDivElement | null>(null);
  const metaRef = useRef<HTMLDivElement | null>(null);
  const lastRotationRef = useRef(0);
  const scrollRangeRef = useRef(0);
  const expandedTitleHeightRef = useRef(0);
  const scrollProgressRef = useRef(0);
  const songId = song?.id ?? null;
  const reducedMotion = useMotionReduced();

  useEffect(() => {
    if (!open) {
      setLyricsOpen(false);
      setSpeedOpen(false);
      setMoreOpen(false);
    }
  }, [open]);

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
    if (!open) {
      const element = flipRef.current;
      if (element) {
        gsap.killTweensOf(element);
        gsap.set(element, { rotationY: 0, scale: 1 });
      }
      lastRotationRef.current = 0;
      return;
    }
    const element = flipRef.current;
    if (!element) {
      return;
    }
    const rotation = lyricsOpen ? 180 : 0;
    if (reducedMotion) {
      gsap.killTweensOf(element);
      gsap.set(element, { rotationY: rotation, scale: 1 });
      lastRotationRef.current = rotation;
      return;
    }
    if (lastRotationRef.current === rotation) {
      return;
    }
    lastRotationRef.current = rotation;
    gsap.killTweensOf(element);
    const timeline = gsap.timeline();
    timeline
      .to(element, { rotationY: rotation, scale: 0.94, duration: 0.26, ease: "power2.in" })
      .to(element, { scale: 1, duration: 0.42, ease: "power3.out" }, 0.26);
    return () => {
      timeline.kill();
    };
  }, [lyricsOpen, open, reducedMotion]);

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
        <div className="relative z-10 flex min-h-0 flex-1 flex-col">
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
              <div className="mx-auto flex min-h-0 w-full flex-1 items-center justify-center px-5 py-3 lg:px-0 lg:py-2">
                <div
                  className="omo-player-art relative h-full min-h-0 w-full max-w-[380px] lg:max-w-[460px]"
                  style={{ perspective: "1200px" }}
                >
                  <div
                    ref={flipRef}
                    className="relative h-full w-full"
                    style={{ transformStyle: "preserve-3d" }}
                  >
                    <div
                      className={cn(
                        "absolute inset-0 flex items-center justify-center",
                        lyricsOpen && "pointer-events-none",
                      )}
                      style={hiddenFace}
                      aria-hidden={lyricsOpen}
                      inert={lyricsOpen}
                    >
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
                          className="aspect-auto h-full w-full rounded-[26px] shadow-2xl transition-transform duration-200 group-hover:scale-[1.015] group-active:scale-[0.985]"
                        />
                      </button>
                    </div>

                    <div
                      className={cn(
                        "absolute inset-0",
                        !lyricsOpen && "pointer-events-none",
                      )}
                      style={{ ...hiddenFace, transform: "rotateY(180deg)" }}
                      aria-hidden={!lyricsOpen}
                      inert={!lyricsOpen}
                    >
                      <div className="glass-strong flex h-full w-full flex-col overflow-hidden rounded-[26px] p-3 shadow-2xl">
                        <div className="mb-1 flex shrink-0 items-center justify-between gap-2 pl-2">
                          <p className="text-xs font-semibold text-ink-secondary">Lyrics</p>
                          <IconButton
                            icon={faImage}
                            label="Show cover"
                            size="sm"
                            onClick={() => setLyricsOpen(false)}
                          />
                        </div>
                        <div className="min-h-0 flex-1">
                          <LyricsView song={song} positionMs={positionMs} onSeek={seek} active={lyricsOpen} />
                        </div>
                      </div>
                    </div>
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

                <div className="mt-4">
                  <input
                    type="range"
                    min={0}
                    max={maxDuration}
                    step={250}
                    value={progress}
                    onChange={(event) => seek(Number(event.target.value))}
                    aria-label="Seek"
                    className="h-6 w-full cursor-pointer"
                  />
                  <div className="mt-0.5 flex items-center justify-between text-[11px] tabular-nums text-ink-secondary">
                    <span>{formatDuration(positionMs)}</span>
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

                <div className="mt-4 flex items-center justify-between px-2">
                  <PlayerTool
                    icon={faMicrophoneLines}
                    label={lyricsOpen ? "Show cover" : "Show lyrics"}
                    pressed={lyricsOpen}
                    active={lyricsOpen}
                    onClick={() => setLyricsOpen((value) => !value)}
                  />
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
    </div>
  );
}
