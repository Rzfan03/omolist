"use client";

import { faForwardStep, faPause, faPlay, faSpinner } from "@fortawesome/free-solid-svg-icons";
import { Icon } from "@/lib/icons";
import { selectCurrentSong, useAppStore } from "@/lib/store";
import { MediaArtwork } from "@/components/ui";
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

  if (!song) {
    return null;
  }
  const progress = durationMs > 0 ? Math.min(100, Math.max(0, (positionMs / durationMs) * 100)) : 0;

  return (
    <div className="px-3 pb-2">
      <div className="glass-strong relative mx-auto flex max-w-[496px] items-center gap-2 overflow-hidden rounded-large p-2 shadow-xl">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-ink/10"
          aria-hidden="true"
        >
          <div className="h-full bg-ink transition-[width] duration-300" style={{ width: `${progress}%` }} />
        </div>
        <button
          type="button"
          onClick={() => setPlayerOpen(true)}
          className="flex min-h-[48px] min-w-0 flex-1 items-center gap-3 rounded-medium text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
          aria-label={`Open player for ${song.title}`}
        >
          <MediaArtwork path={song.artworkUrl} alt={song.title} className="h-12 w-12" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-ink">{song.title}</span>
            <span className="block truncate text-xs text-ink-tertiary">{song.artist}</span>
          </span>
        </button>
        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? "Pause" : "Play"}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink text-bg transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
        >
          <Icon icon={loading ? faSpinner : playing ? faPause : faPlay} className={cn("h-4 w-4", loading && "animate-spin")} />
        </button>
        <button
          type="button"
          onClick={next}
          disabled={!hasNext}
          aria-label="Next track"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink transition-colors hover:bg-ink/10 disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
        >
          <Icon icon={faForwardStep} className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
