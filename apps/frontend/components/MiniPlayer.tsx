"use client";

import { faForwardStep, faPause, faPlay } from "@fortawesome/free-solid-svg-icons";
import gsap from "gsap";
import { useEffect, useRef } from "react";
import { Icon } from "@/lib/icons";
import { motionIsReduced } from "@/lib/motion";
import { selectCurrentSong, useAppStore } from "@/lib/store";
import { LoadingDots, MediaArtwork } from "@/components/ui";
import { cn } from "@/lib/utils";

export function MiniPlayer() {
  const song = useAppStore(selectCurrentSong);
  const playing = useAppStore((state) => state.playing);
  const loading = useAppStore((state) => state.loadingTrack);
  const positionMs = useAppStore((state) => state.positionMs);
  const durationMs = useAppStore((state) => state.durationMs);
  const setPlayerOpen = useAppStore((state) => state.setPlayerOpen);
  const togglePlay = useAppStore((state) => state.togglePlay);
  const next = useAppStore((state) => state.next);
  const hasNext = useAppStore((state) => {
    if (state.repeat === "all") {
      return state.queue.length > 0;
    }
    return state.currentIndex < state.queue.length - 1;
  });
  const rootRef = useRef<HTMLDivElement | null>(null);
  const metaRef = useRef<HTMLButtonElement | null>(null);
  const songId = song?.id ?? null;
  const hasSong = Boolean(song);

  useEffect(() => {
    const element = rootRef.current;
    if (!element || !hasSong || motionIsReduced()) {
      return;
    }
    const tween = gsap.fromTo(
      element,
      { y: 24, opacity: 0, scale: 0.97 },
      { y: 0, opacity: 1, scale: 1, duration: 0.42, ease: "power3.out", clearProps: "opacity,transform" },
    );
    return () => {
      tween.kill();
    };
  }, [hasSong]);

  useEffect(() => {
    const element = metaRef.current;
    if (!element || !songId || motionIsReduced()) {
      return;
    }
    const tween = gsap.fromTo(
      element,
      { x: 8, opacity: 0.55 },
      { x: 0, opacity: 1, duration: 0.32, ease: "power2.out", clearProps: "opacity,transform" },
    );
    return () => {
      tween.kill();
    };
  }, [songId]);

  if (!song) {
    return null;
  }
  const progress = durationMs > 0 ? Math.min(100, Math.max(0, (positionMs / durationMs) * 100)) : 0;

  return (
    <div ref={rootRef} className="w-full">
      <div
        data-mini-surface
        className="glass-strong relative flex items-center gap-1.5 overflow-hidden rounded-[22px] p-2"
      >
        <button
          ref={metaRef}
          type="button"
          onClick={() => setPlayerOpen(true)}
          className="flex min-h-[48px] min-w-0 flex-1 items-center gap-3 rounded-medium text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
          aria-label={`Open player for ${song.title}`}
        >
          <MediaArtwork
            path={song.artworkUrl}
            alt={song.title}
            className={cn("h-11 w-11 rounded-medium", playing && "omo-playing-art")}
          />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-semibold text-ink">{song.title}</span>
            <span className="block truncate text-xs text-ink-secondary">{song.artist}</span>
          </span>
        </button>
        <button
          type="button"
          onClick={togglePlay}
          aria-label={loading ? "Loading track" : playing ? "Pause" : "Play"}
          title={loading ? "Loading track" : playing ? "Pause" : "Play"}
          aria-busy={loading || undefined}
          className="omo-press flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
        >
          {loading ? (
            <LoadingDots className="text-ink" />
          ) : (
            <Icon icon={playing ? faPause : faPlay} className="h-4 w-4" />
          )}
        </button>
        <button
          type="button"
          onClick={next}
          disabled={!hasNext}
          aria-label="Next track"
          title="Next track"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink transition-colors hover:bg-ink/10 disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
        >
          <Icon icon={faForwardStep} className="h-4 w-4" />
        </button>
        <div className="pointer-events-none absolute inset-x-4 bottom-0 h-[2px] overflow-hidden rounded-full bg-ink/10" aria-hidden="true">
          <div className="h-full bg-ink transition-[width] duration-300" style={{ width: `${progress}%` }} />
        </div>
      </div>
    </div>
  );
}
