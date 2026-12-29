"use client";

import {
  faClock,
  faEllipsisVertical,
  faHeart as faHeartSolid,
  faPlus,
  faListUl,
  faPlay,
  faPlusCircle,
} from "@fortawesome/free-solid-svg-icons";
import { faHeart } from "@fortawesome/free-regular-svg-icons";
import { useState } from "react";
import { MediaArtwork, Sheet, Skeleton } from "@/components/ui";
import { Icon } from "@/lib/icons";
import { useAppStore } from "@/lib/store";
import type { Song } from "@/lib/types";
import { cn, formatDuration } from "@/lib/utils";

export function SongRowSkeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("flex min-h-[60px] items-center gap-3 px-2.5 py-1", className)}
    >
      <Skeleton className="h-11 w-11 shrink-0 rounded-[12px]" />
      <div className="min-w-0 flex-1">
        <Skeleton className="h-3.5 w-2/5 rounded-full" />
        <Skeleton className="mt-2 h-2.5 w-1/4 rounded-full" />
      </div>
    </div>
  );
}

export function SongListSkeleton({
  rows = 5,
  className,
}: {
  rows?: number;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn("glass divide-y divide-line overflow-hidden rounded-large", className)}
    >
      {Array.from({ length: rows }).map((_, index) => (
        <SongRowSkeleton key={index} />
      ))}
    </div>
  );
}

export function SongRow({
  song,
  onPlay,
  index,
  showArtwork = true,
  showAlbum = true,
  className,
}: {
  song: Song;
  onPlay?: () => void;
  index?: number;
  showArtwork?: boolean;
  showAlbum?: boolean;
  className?: string;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const liked = useAppStore((state) => state.liked.some((item) => item.id === song.id));
  const currentId = useAppStore((state) => state.queue[state.currentIndex]?.song.id ?? null);
  const playing = useAppStore((state) => state.playing);
  const toggleLike = useAppStore((state) => state.toggleLike);
  const playNext = useAppStore((state) => state.playNext);
  const addToQueue = useAppStore((state) => state.addToQueue);
  const playSong = useAppStore((state) => state.playSong);
  const openAddToPlaylist = useAppStore((state) => state.openAddToPlaylist);
  const isCurrent = currentId === song.id;

  const subtitle = showAlbum && song.album ? `${song.artist} · ${song.album}` : song.artist;

  return (
    <>
      <div
        className={cn(
          "group flex items-center gap-1 rounded-medium px-1 transition-colors",
          isCurrent ? "bg-ink/10" : "hover:bg-ink/5",
          className,
        )}
      >
        <button
          type="button"
          onClick={() => (onPlay ? onPlay() : playSong(song))}
          className="flex min-h-[60px] min-w-0 flex-1 items-center gap-3 rounded-medium px-1.5 py-1 text-left transition-colors active:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
          aria-label={`Play ${song.title} by ${song.artist}`}
        >
          {typeof index === "number" ? (
            <span className="w-5 shrink-0 text-center text-xs tabular-nums text-ink-tertiary">
              {isCurrent && playing ? <Icon icon={faPlay} className="inline h-2.5 w-2.5 text-ink" /> : index + 1}
            </span>
          ) : null}
          {showArtwork ? (
            <MediaArtwork path={song.artworkUrl} alt={song.title} className="h-11 w-11 rounded-[12px]" />
          ) : null}
          <span className="min-w-0 flex-1">
            <span className={cn("block truncate text-sm font-semibold", isCurrent ? "text-ink" : "text-ink")}>
              {song.title}
            </span>
            <span className="mt-0.5 block truncate text-xs text-ink-secondary">{subtitle}</span>
          </span>
        </button>
        <span className="hidden shrink-0 items-center gap-1 text-[11px] tabular-nums text-ink-tertiary sm:flex">
          <Icon icon={faClock} className="h-3 w-3" />
          {formatDuration(song.durationMs)}
        </span>
        <button
          type="button"
          aria-label={liked ? `Remove ${song.title} from Liked Songs` : `Like ${song.title}`}
          aria-pressed={liked}
          title={liked ? "Unlike" : "Like"}
          onClick={() => void toggleLike(song)}
          className={cn(
            "flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-[color,background-color,transform] duration-150 active:scale-95 hover:bg-ink/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50",
            liked ? "text-ink" : "text-ink-secondary hover:text-ink",
          )}
        >
          <Icon icon={liked ? faHeartSolid : faHeart} className="h-4 w-4" />
        </button>
        <button
          type="button"
          aria-label={`More actions for ${song.title}`}
          title="More"
          onClick={() => setMenuOpen(true)}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-secondary transition-[color,background-color,transform] duration-150 active:scale-95 hover:bg-ink/10 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
        >
          <Icon icon={faEllipsisVertical} className="h-4 w-4" />
        </button>
      </div>
      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title={song.title}>
        <p className="-mt-1 pb-3 text-xs text-ink-secondary">{song.artist}</p>
        <div className="space-y-1">
          <MenuAction
            icon={faPlay}
            label="Play now"
            onClick={() => {
              setMenuOpen(false);
              playSong(song);
            }}
          />
          <MenuAction
            icon={faListUl}
            label="Play next"
            onClick={() => {
              setMenuOpen(false);
              playNext(song);
            }}
          />
          <MenuAction
            icon={faPlusCircle}
            label="Add to queue"
            onClick={() => {
              setMenuOpen(false);
              addToQueue(song);
            }}
          />
          <MenuAction
            icon={faPlus}
            label="Add to playlist"
            onClick={() => {
              setMenuOpen(false);
              openAddToPlaylist(song);
            }}
          />
          <MenuAction
            icon={faHeartSolid}
            label={liked ? "Remove from Liked Songs" : "Add to Liked Songs"}
            onClick={() => {
              setMenuOpen(false);
              void toggleLike(song);
            }}
          />
        </div>
      </Sheet>
    </>
  );
}

export function MenuAction({
  icon,
  label,
  onClick,
  disabled = false,
}: {
  icon: Parameters<typeof Icon>[0]["icon"];
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex min-h-[48px] w-full items-center gap-3 rounded-medium px-3 text-left text-sm font-medium text-ink transition-colors hover:bg-ink/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50 disabled:opacity-40"
    >
      <Icon icon={icon} className="h-4 w-4 shrink-0 text-ink-secondary" />
      <span>{label}</span>
    </button>
  );
}
