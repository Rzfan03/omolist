"use client";

import { faCompactDisc, faListUl, faMusic, faUser } from "@fortawesome/free-solid-svg-icons";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import { Avatar, MediaArtwork, Skeleton } from "@/components/ui";
import { useMotionReveal } from "@/lib/motion";
import type { Song } from "@/lib/types";
import { cn } from "@/lib/utils";

const MEDIA_CARD_FRAME =
  "relative flex aspect-[10/9] w-[156px] shrink-0 flex-col justify-end overflow-hidden rounded-[20px] bg-[#1a1918] p-3 text-left shadow-sm sm:w-[184px]";

export function MediaCardSkeleton({ className }: { className?: string }) {
  return (
    <Skeleton
      className={cn(
        "aspect-[10/9] w-[156px] shrink-0 rounded-[20px] sm:w-[184px]",
        className,
      )}
    />
  );
}

export function MediaCard({
  title,
  subtitle,
  artwork,
  icon = faMusic,
  onClick,
  ariaLabel,
  playing = false,
  className,
}: {
  title: string;
  subtitle: string;
  artwork?: string | null;
  icon?: IconDefinition;
  onClick: () => void;
  ariaLabel: string;
  playing?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      aria-current={playing ? "true" : undefined}
      className={cn(
        MEDIA_CARD_FRAME,
        "group transition-transform duration-200 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/60 motion-reduce:transition-none motion-reduce:active:scale-100",
        playing && "ring-2 ring-ink/70",
        className,
      )}
    >
      <MediaArtwork
        path={artwork}
        alt=""
        icon={icon}
        iconClassName="h-9 w-9 max-h-9 max-w-9 text-white/45"
        className="absolute inset-0 h-full w-full rounded-none border-0 bg-transparent shadow-none transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
      />
      <span
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent"
        aria-hidden="true"
      />
      <span className="relative z-10 block min-w-0">
        <span className="line-clamp-1 text-[15px] font-bold leading-tight tracking-[-0.01em] text-white sm:text-base">
          {title}
        </span>
        <span className="mt-0.5 block truncate text-[11px] font-medium text-white/80">{subtitle}</span>
      </span>
    </button>
  );
}

export function SongCard({
  song,
  onPlay,
  playing = false,
  className,
}: {
  song: Song;
  onPlay: () => void;
  playing?: boolean;
  className?: string;
}) {
  const subtitle = song.source === "local" ? "Local" : "Song";
  return (
    <MediaCard
      title={song.title}
      subtitle={subtitle}
      artwork={song.artworkUrl}
      icon={faMusic}
      onClick={onPlay}
      ariaLabel={`Play ${song.title} by ${song.artist}`}
      playing={playing}
      className={className}
    />
  );
}

// Ensure SongCard uses the reference-style MediaCard with 20px radius
// The MediaCard already has: rounded-[20px], aspect-[10/9], bottom gradient, etc.

export function CatalogCard({
  title,
  subtitle,
  artworkUrl,
  kind,
  onClick,
  className,
  round = false,
  badge,
}: {
  title: string;
  subtitle?: string | null;
  artworkUrl?: string | null;
  kind: "song" | "album" | "artist" | "playlist";
  onClick: () => void;
  className?: string;
  round?: boolean;
  badge?: string | null;
}) {
  const icon: IconDefinition =
    kind === "artist" ? faUser : kind === "album" ? faCompactDisc : kind === "playlist" ? faListUl : faMusic;
  const ref = useMotionReveal<HTMLButtonElement>({ y: 18, scale: 0.97 });
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      className={cn(
        "group flex shrink-0 flex-col text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50 rounded-large",
        className,
      )}
    >
      <div className="relative w-full">
        <MediaArtwork
          path={artworkUrl}
          alt={title}
          icon={icon}
          className={cn(
            "aspect-square w-full transition-transform duration-200 group-hover:scale-[1.015] group-active:scale-[0.98]",
            round || kind === "artist" ? "rounded-full" : "rounded-large",
          )}
        />
        {badge ? (
          <Avatar
            name={badge}
            className="absolute -bottom-3 left-1/2 h-7 w-7 -translate-x-1/2 glass-strong text-[10px]"
          />
        ) : null}
      </div>
      <span className={cn("mt-2 line-clamp-1 text-sm font-semibold text-ink", badge && "mt-4")}>{title}</span>
      {subtitle ? <span className="mt-0.5 line-clamp-1 text-xs text-ink-tertiary">{subtitle}</span> : null}
    </button>
  );
}

export function PlaylistCover({
  title,
  artworkUrl,
  className,
}: {
  title: string;
  artworkUrl?: string | null;
  className?: string;
}) {
  const ref = useMotionReveal<HTMLDivElement>({ y: 16, scale: 0.98 });
  return (
    <div ref={ref} className={cn("relative aspect-square overflow-hidden rounded-large bg-ink/5 shadow-sm", className)}>
      <MediaArtwork path={artworkUrl} alt={title} icon={faListUl} className="h-full w-full rounded-none border-0" />
    </div>
  );
}
