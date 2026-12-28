"use client";

import { faCompactDisc, faListUl, faMusic, faUser } from "@fortawesome/free-solid-svg-icons";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import { Avatar, MediaArtwork } from "@/components/ui";
import { useMotionReveal } from "@/lib/motion";
import { cn } from "@/lib/utils";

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
