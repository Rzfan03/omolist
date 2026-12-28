"use client";

import { faCompactDisc, faListUl, faMusic, faUser } from "@fortawesome/free-solid-svg-icons";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import { MediaArtwork } from "@/components/ui";
import { cn } from "@/lib/utils";

export function CatalogCard({
  title,
  subtitle,
  artworkUrl,
  kind,
  onClick,
  className,
  round = false,
}: {
  title: string;
  subtitle?: string | null;
  artworkUrl?: string | null;
  kind: "song" | "album" | "artist" | "playlist";
  onClick: () => void;
  className?: string;
  round?: boolean;
}) {
  const icon: IconDefinition =
    kind === "artist" ? faUser : kind === "album" ? faCompactDisc : kind === "playlist" ? faListUl : faMusic;
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group flex w-[136px] shrink-0 flex-col text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40 rounded-large",
        className,
      )}
    >
      <MediaArtwork
        path={artworkUrl}
        alt={title}
        icon={icon}
        className={cn(
          "aspect-square w-full transition-transform duration-200 group-active:scale-[0.98]",
          round || kind === "artist" ? "rounded-full" : "rounded-large",
        )}
      />
      <span className="mt-2 line-clamp-1 text-sm font-medium text-ink">{title}</span>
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
  return (
    <div className={cn("relative overflow-hidden rounded-large border border-line bg-glass", className)}>
      <MediaArtwork path={artworkUrl} alt={title} icon={faListUl} className="h-full w-full border-0" />
    </div>
  );
}
