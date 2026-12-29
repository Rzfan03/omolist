"use client";

import {
  faArrowLeft,
  faChevronLeft,
  faChevronRight,
  faDownload,
  faShareNodes,
  faSliders,
} from "@fortawesome/free-solid-svg-icons";
import { toPng } from "html-to-image";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { OmoWordmark } from "@/components/OmoMark";
import {
  Avatar,
  GlassButton,
  LoadingDots,
  MediaArtwork,
  Sheet,
  ToastHost,
} from "@/components/ui";
import { bridge } from "@/lib/bridge";
import { Icon } from "@/lib/icons";
import {
  useIsomorphicLayoutEffect,
  useMotionReduced,
  prefersReducedMotion,
} from "@/lib/motion";
import { useAppStore } from "@/lib/store";
import type { UserProfile, WrappedStats, WrappedTheme } from "@/lib/types";
import {
  cn,
  formatHours,
  formatLongDuration,
  safeError,
  triggerDownload,
} from "@/lib/utils";

type RangeKind = "weekly" | "monthly" | "yearly" | "custom";

const RANGE_OPTIONS: Array<{ value: RangeKind; label: string }> = [
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
  { value: "custom", label: "Custom" },
];

const RANGE_TAG: Record<RangeKind, string> = {
  weekly: "Weekly",
  monthly: "Monthly",
  yearly: "Yearly",
  custom: "Custom",
};

const CHAPTERS = [
  "Cover",
  "Top songs",
  "Top artists",
  "Top albums",
  "Numbers",
  "Rhythm",
  "Then and now",
  "Personality",
] as const;

const PAGE_COUNT = CHAPTERS.length;

function dateInputToMs(value: string, endOfDay: boolean): number | null {
  if (!value) {
    return null;
  }
  const parts = value.split("-").map((part) => Number(part));
  if (parts.length !== 3 || parts.some((part) => Number.isNaN(part))) {
    return null;
  }
  const date = new Date(
    parts[0],
    parts[1] - 1,
    parts[2],
    endOfDay ? 23 : 0,
    endOfDay ? 59 : 0,
    endOfDay ? 59 : 0,
  );
  return Number.isNaN(date.getTime()) ? null : date.getTime();
}

function msToDateInput(ms: number): string {
  const date = new Date(ms);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatCount(value: number): string {
  return new Intl.NumberFormat("en-US").format(Math.max(0, value));
}

function countSizeClass(value: string): string {
  if (value.length <= 2) {
    return "text-[90px]";
  }
  if (value.length === 3) {
    return "text-[78px]";
  }
  if (value.length === 4) {
    return "text-[66px]";
  }
  if (value.length === 5) {
    return "text-[54px]";
  }
  return "text-[44px]";
}

function StoryProgress({ index }: { index: number }) {
  return (
    <div className="flex gap-1" aria-hidden="true">
      {Array.from({ length: PAGE_COUNT }).map((_, step) => (
        <span
          key={step}
          className="h-[3px] flex-1 rounded-full"
          style={{
            backgroundColor: step <= index ? "var(--wrapped-text)" : "var--wrapped-line)",
          }}
        />
      ))}
    </div>
  );
}

function StoryCard({
  index,
  tag,
  footer = "Recorded on this device",
  children,
}: {
  index: number;
  tag: string;
  footer?: string;
  children: ReactNode;
}) {
  return (
    <article
      aria-label={`${CHAPTERS[index]}, page ${index + 1} of ${PAGE_COUNT}`}
      className="flex min-h-full w-full flex-col overflow-hidden rounded-[30px] p-5"
      style={{
        backgroundColor: "var(--wrapped-bg)",
        color: "var(--wrapped-text)",
        border: "1px solid var(--wrapped-line)",
      }}
    >
      <StoryProgress index={index} />
      <div className="mt-3 flex items-center justify-between gap-3">
        <OmoWordmark className="h-[18px] w-auto" />
        <span
          className="rounded-full px-2.5 py-1 text-[10px] font-semibold"
          style={{
            backgroundColor: "var(--wrapped-chip)",
            color: "var(--wrapped-secondary)",
          }}
        >
          {tag}
        </span>
      </div>
      <div className="mt-4 flex min-h-0 flex-1 flex-col">{children}</div>
      <div
        className="mt-3 flex items-center justify-between gap-3 text-[10px]"
        style={{ color: "var(--wrapped-secondary)" }}
      >
        <span className="min-w-0 truncate">{footer}</span>
        <span className="shrink-0 font-semibold tabular-nums">
          {String(index + 1).padStart(2, "0")} / {String(PAGE_COUNT).padStart(2, "0")}
        </span>
      </div>
    </article>
  );
}

function StateCard({ children }: { children: ReactNode }) {
  return (
    <div
      className="omo-scroll flex max-h-full w-full max-w-[420px] flex-col overflow-y-auto rounded-[30px] p-5"
      style={{
        backgroundColor: "var(--wrapped-bg)",
        border: "1px solid var(--wrapped-line)",
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <OmoWordmark className="h-[18px] w-auto" />
        <span
          className="rounded-full px-2.5 py-1 text-[10px] font-semibold"
          style={{
            backgroundColor: "var(--wrapped-chip)",
            color: "var(--wrapped-secondary)",
          }}
        >
          Wrapped
        </span>
      </div>
      <div className="mt-5 flex flex-1 flex-col">{children}</div>
    </div>
  );
}

function WrappedCover({
  stats,
  rangeLabel,
  rangeKind,
  profile,
}: {
  stats: WrappedStats;
  rangeLabel: string;
  rangeKind: RangeKind;
  profile: UserProfile | null;
}) {
  const displayName = profile ? profile.displayName || profile.username : "You";
  const handle = profile ? `@${profile.username}` : "";
  const plays = formatCount(stats.totalListens);
  return (
    <StoryCard
      index={0}
      tag={RANGE_TAG[rangeKind]}
      footer={rangeLabel || "Recorded on this device"}
    >
      <div data-story-item className="flex items-center gap-3">
        <Avatar
          name={displayName}
          path={profile?.avatarUri}
          className="h-12 w-12 rounded-[15px] bg-[var(--wrapped-chip)] text-xs text-[var(--wrapped-text)] shadow-none"
        />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[27px] font-black leading-none tracking-[-0.04em]">
            My Wrapped
          </h2>
          <p
            className="mt-1.5 truncate text-[11px] font-semibold"
            style={{ color: "var(--wrapped-secondary)" }}
          >
            {handle ? `${handle} · ` : ""}
            {RANGE_TAG[rangeKind]}
          </p>
        </div>
      </div>

      <div className="mt-4 flex min-h-0 flex-1 flex-col gap-2.5">
        <div
          data-story-item
          className="flex min-h-0 flex-1 flex-col justify-between rounded-[26px] p-4"
          style={{
            backgroundColor: "var(--wrapped-lime)",
            color: "var(--wrapped-on-accent)",
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold">Plays this period</span>
            <span
              className="rounded-full px-2 py-1 text-[10px] font-bold"
              style={{ backgroundColor: "rgb(9 9 9 / 0.1)" }}
            >
              {formatCount(stats.uniqueSongs)} {stats.uniqueSongs === 1 ? "song" : "songs"}
            </span>
          </div>
          <p className="text-[11px] font-bold">Recorded on this device</p>

          <div className="grid grid-cols-2 gap-2.5">
            <div
              data-story-item
              className="rounded-[22px] p-3.5"
              style={{
                backgroundColor: "var(--wrapped-pink)",
                color: "var(--wrapped-on-accent)",
              }}
            >
              <p className="text-[11px] font-bold">Hours listened</p>
              <p className="mt-3 text-[32px] font-black leading-none tracking-[-0.05em] tabular-nums">
                {formatHours(stats.totalListeningMs)}
              </p>
            </div>
            <div
              data-story-item
              className="rounded-[22px] p-3.5"
              style={{
                backgroundColor: "var(--wrapped-blue)",
                color: "var(--wrapped-on-blue)",
              }}
            >
              <p className="text-[11px] font-bold">Artists heard</p>
              <p className="mt-3 text-[32px] font-black leading-none tracking-[-0.05em] tabular-nums">
                {formatCount(stats.uniqueArtists)}
              </p>
            </div>
          </div>
        </div>
      </div>
    </StoryCard>
  );
}

function WrappedSongs({ stats, rangeLabel }: { stats: WrappedStats; rangeLabel: string }) {
  const top = stats.topSongs[0];
  const rest = stats.topSongs.slice(1, 5);
  return (
    <StoryCard
      index={1}
      tag="Top songs"
      footer={rangeLabel || "Recorded on this device"}
    >
      <div data-story-item>
        <h2 className="text-[26px] font-black leading-none tracking-[-0.04em]">Top songs</h2>
        <p
          className="mt-1.5 text-[11px] font-medium"
          style={{ color: "var(--wrapped-secondary)" }}
        >
          {formatCount(stats.uniqueSongs)} {stats.uniqueSongs === 1 ? "song" : "songs"} played
          this period
        </p>
      </div>

      {top ? (
        <>
          <div
            data-story-item
            className="mt-3 rounded-[24px] p-4"
            style={{
              backgroundColor: "var(--wrapped-lime)",
              color: "var(--wrapped-on-accent)",
            }}
          >
            <div className="flex items-center gap-3">
              <MediaArtwork
                path={top.artworkUrl}
                alt={top.title}
                className="h-[84px] w-[84px] shrink-0 rounded-[18px] border-0 shadow-none"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold">Number 1</p>
                <p className="mt-1 line-clamp-2 text-[16px] font-black leading-[1.06] tracking-[-0.02em]">
                  {top.title}
                </p>
                {top.subtitle ? (
                  <p className="mt-1 truncate text-[11px] font-semibold opacity-70">
                    {top.subtitle}
                  </p>
                ) : null}
              </div>
            </div>

            <div
              className="mt-3 flex items-end justify-between gap-2 border-t pt-2.5"
              style={{ borderColor: "rgb(9 9 9 / 0.15)" }}
            >
              <span className="text-[11px] font-bold">
                {formatLongDuration(top.listeningMs)}
              </span>
              <span className="flex items-baseline gap-1">
                <span className="text-[38px] font-black leading-none tracking-[-0.06em] tabular-nums">
                  {formatCount(top.playCount)}
                </span>
                <span className="text-[11px] font-bold">
                  {top.playCount === 1 ? "play" : "plays"}
                </span>
              </span>
            </div>
          </div>

          {rest.length > 0 ? (
            <ul data-story-item className="mt-2.5 flex min-h-0 flex-1 flex-col gap-1.5">
              {rest.map((song, index) => (
                <li
                  key={song.id}
                  className="flex min-h-[42px] items-center gap-2.5 rounded-[16px] px-2.5 py-1.5"
                  style={{ backgroundColor: "var(--wrapped-card)" }}
                >
                  <span
                    className="w-4 shrink-0 text-center text-[11px] font-black tabular-nums"
                    style={{ color: "var(--wrapped-secondary)" }}
                  >
                    {index + 2}
                  </span>
                  <MediaArtwork
                    path={song.artworkUrl}
                    alt={song.title}
                    className="h-8 w-8 rounded-[9px] border-0 shadow-none"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] font-bold leading-tight">
                      {song.title}
                    </span>
                    {song.subtitle ? (
                      <span
                        className="block truncate text-[10px] leading-tight"
                        style={{ color: "var(--wrapped-secondary)" }}
                      >
                        {song.subtitle}
                      </span>
                    ) : null}
                  </span>
                  <span className="shrink-0 text-right text-[10px] font-bold tabular-nums">
                    {formatCount(song.playCount)} {song.playCount === 1 ? "play" : "plays"}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p
              data-story-item
              className="mt-3 text-[11px] leading-relaxed"
              style={{ color: "var(--wrapped-secondary)" }}
            >
              This was the only song played in this period.
            </p>
          )}
        </>
      ) : (
        <div
          data-story-item
          className="mt-3 flex flex-1 items-center justify-center rounded-[24px] p-4 text-center"
          style={{ backgroundColor: "var(--wrapped-card)" }}
        >
          <p className="text-xs" style={{ color: "var(--wrapped-secondary)" }}>
            No songs recorded in this period.
          </p>
        </div>
      )}
    </StoryCard>
  );
}

function WrappedArtists({ stats, rangeLabel }: { stats: WrappedStats; rangeLabel: string }) {
  const top = stats.topArtists[0];
  const rest = stats.topArtists.slice(1, 5);
  return (
    <StoryCard
      index={2}
      tag="Top artists"
      footer={rangeLabel || "Recorded on this device"}
    >
      <div data-story-item>
        <h2 className="text-[26px] font-black leading-none tracking-[-0.04em]">Top artists</h2>
        <p
          className="mt-1.5 text-[11px] font-medium"
          style={{ color: "var(--wrapped-secondary)" }}
        >
          {formatCount(stats.uniqueArtists)}{" "}
          {stats.uniqueArtists === 1 ? "artist" : "artists"} heard this period
        </p>
      </div>

      {top ? (
        <>
          <div
            data-story-item
            className="mt-3 rounded-[24px] p-4"
            style={{
              backgroundColor: "var(--wrapped-pink)",
              color: "var(--wrapped-on-accent)",
            }}
          >
            <div className="flex items-center gap-3">
              <MediaArtwork
                path={top.artworkUrl}
                alt={top.title}
                className="h-[78px] w-[78px] shrink-0 rounded-full border-0 shadow-none"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold">Number 1 artist</p>
                <p className="mt-1 line-clamp-2 text-[19px] font-black leading-[1.02] tracking-[-0.02em]">
                  {top.title}
                </p>
                <p className="mt-1 text-[11px] font-semibold opacity-70">
                  {formatLongDuration(top.listeningMs)}
                </p>
              </div>
            </div>

            <div
              className="mt-3 flex items-end justify-between gap-2 border-t pt-2.5"
              style={{ borderColor: "rgb(9 9 9 / 0.15)" }}
            >
              <span className="text-[11px] font-bold">
                {top.playCount === 1 ? "play" : "plays"}
              </span>
              <span className="text-[38px] font-black leading-none tracking-[-0.06em] tabular-nums">
                {formatCount(top.playCount)}
              </span>
            </div>
          </div>

          {rest.length > 0 ? (
            <ul data-story-item className="mt-2.5 flex min-h-0 flex-1 flex-col gap-1.5">
              {rest.map((artist, index) => (
                <li
                  key={artist.id}
                  className="flex min-h-[42px] items-center gap-2.5 rounded-[16px] px-2.5 py-1.5"
                  style={{ backgroundColor: "var(--wrapped-card)" }}
                >
                  <span
                    className="w-4 shrink-0 text-center text-[11px] font-black tabular-nums"
                    style={{ color: "var(--wrapped-secondary)" }}
                  >
                    {index + 2}
                  </span>
                  <MediaArtwork
                    path={artist.artworkUrl}
                    alt={artist.title}
                    className="h-8 w-8 rounded-full border-0 shadow-none"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] font-bold leading-tight">
                      {artist.title}
                    </span>
                    <span
                      className="block truncate text-[10px] leading-tight"
                      style={{ color: "var(--wrapped-secondary)" }}
                    >
                      {formatLongDuration(artist.listeningMs)}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-[10px] font-bold tabular-nums">
                    {formatCount(artist.playCount)}{" "}
                    {artist.playCount === 1 ? "play" : "plays"}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p
              data-story-item
              className="mt-3 text-[11px] leading-relaxed"
              style={{ color: "var(--wrapped-secondary)" }}
            >
              This was the only artist heard in this period.
            </p>
          )}
        </>
      ) : (
        <div
          data-story-item
          className="mt-3 flex flex-1 items-center justify-center rounded-[24px] p-4 text-center"
          style={{ backgroundColor: "var(--wrapped-card)" }}
        >
          <p className="text-xs" style={{ color: "var(--wrapped-secondary)" }}>
            No artists recorded in this period.
          </p>
        </div>
      )}
    </StoryCard>
  );
}

function WrappedAlbums({ stats, rangeLabel }: { stats: WrappedStats; rangeLabel: string }) {
  const top = stats.topAlbums[0];
  const rest = stats.topAlbums.slice(1, 5);
  return (
    <StoryCard
      index={3}
      tag="Top albums"
      footer={rangeLabel || "Recorded on this device"}
    >
      <div data-story-item>
        <h2 className="text-[26px] font-black leading-none tracking-[-0.04em]">Top albums</h2>
        <p
          className="mt-1.5 text-[11px] font-medium"
          style={{ color: "var(--wrapped-secondary)" }}
        >
          {stats.uniqueAlbums > 0
            ? `${formatCount(stats.uniqueAlbums)} ${stats.uniqueAlbums === 1 ? "album" : "albums"} represented in your history`
            : "Album names were not provided for these plays"}
        </p>
      </div>

      {top ? (
        <>
          <div
            data-story-item
            className="mt-3 rounded-[24px] p-4"
            style={{
              backgroundColor: "var(--wrapped-lilac)",
              color: "var(--wrapped-on-accent)",
            }}
          >
            <div className="flex items-center gap-3">
              <MediaArtwork
                path={top.artworkUrl}
                alt={top.title}
                className="h-[80px] w-[80px] shrink-0 rounded-[16px] border-0 shadow-none"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold">Number 1 album</p>
                <p className="mt-1 line-clamp-2 text-[18px] font-black leading-[1.04] tracking-[-0.02em]">
                  {top.title}
                </p>
                {top.subtitle ? (
                  <p className="mt-1 truncate text-[11px] font-semibold opacity-70">
                    {top.subtitle}
                  </p>
                ) : null}
              </div>
            </div>

            <div
              className="mt-3 flex items-end justify-between gap-2 border-t pt-2.5"
              style={{ borderColor: "rgb(9 9 9 / 0.15)" }}
            >
              <span className="text-[11px] font-bold">
                {top.playCount === 1 ? "play" : "plays"}
              </span>
              <span className="text-[38px] font-black leading-none tracking-[-0.06em] tabular-nums">
                {formatCount(top.playCount)}
              </span>
            </div>
          </div>

          {rest.length > 0 ? (
            <ul data-story-item className="mt-2.5 flex min-h-0 flex-1 flex-col gap-1.5">
              {rest.map((album, index) => (
                <li
                  key={album.id}
                  className="flex min-h-[42px] items-center gap-2.5 rounded-[16px] px-2.5 py-1.5"
                  style={{ backgroundColor: "var(--wrapped-card)" }}
                >
                  <span
                    className="w-4 shrink-0 text-center text-[11px] font-black tabular-nums"
                    style={{ color: "var(--wrapped-secondary)" }}
                  >
                    {index + 2}
                  </span>
                  <MediaArtwork
                    path={album.artworkUrl}
                    alt={album.title}
                    className="h-8 w-8 rounded-[9px] border-0 shadow-none"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] font-bold leading-tight">
                      {album.title}
                    </span>
                    {album.subtitle ? (
                      <span
                        className="block truncate text-[10px] leading-tight"
                        style={{ color: "var(--wrapped-secondary)" }}
                      >
                        {album.subtitle}
                      </span>
                    ) : null}
                  </span>
                  <span className="shrink-0 text-right text-[10px] font-bold tabular-nums">
                    {formatCount(album.playCount)}{" "}
                    {album.playCount === 1 ? "play" : "plays"}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </>
      ) : (
        <div
          data-story-item
          className="mt-3 flex flex-1 flex-col items-center justify-center rounded-[24px] p-5 text-center"
          style={{ backgroundColor: "var(--wrapped-card)" }}
        >
          <p className="text-sm font-black">Album data is limited</p>
          <p
            className="mt-1.5 max-w-[24ch] text-[11px] leading-relaxed"
            style={{ color: "var(--wrapped-secondary)" }}
          >
            Album names were not provided for these plays.
          </p>
        </div>
      )}
    </StoryCard>
  );
}

function StatTile({
  color,
  textColor = "var(--wrapped-on-accent)",
  value,
  label,
  size = "md",
}: {
  color: string;
  textColor?: string;
  value: string;
  label: string;
  size?: "md" | "lg";
}) {
  return (
    <div
      className="flex min-h-0 flex-col justify-between rounded-[22px] p-3.5"
      style={{ backgroundColor: color, color: textColor }}
    >
      <p className="text-[10px] font-bold">{label}</p>
      <p
        className={cn(
          "mt-2 font-black leading-none tracking-[-0.05em] tabular-nums",
          size === "lg" ? "text-[40px]" : "text-[24px]",
        )}
      >
        {value}
      </p>
    </div>
  );
}

function WrappedNumbers({
  stats,
  rangeLabel,
  playlistsCount,
}: {
  stats: WrappedStats;
  rangeLabel: string;
  playlistsCount: number;
}) {
  return (
    <StoryCard
      index={4}
      tag="Numbers"
      footer={rangeLabel || "Recorded on this device"}
    >
      <div data-story-item>
        <h2 className="text-[26px] font-black leading-none tracking-[-0.04em]">
          Your listening in numbers
        </h2>
        <p
          className="mt-1.5 text-[11px] font-medium"
          style={{ color: "var(--wrapped-secondary)" }}
        >
          {rangeLabel}
        </p>
      </div>

      <div className="mt-3 flex min-h-0 flex-1 flex-col gap-2.5">
        <div data-story-item className="grid min-h-0 flex-1 grid-cols-2 gap-2.5">
          <StatTile
            color="var(--wrapped-lime)"
            label="Hours listened"
            value={formatHours(stats.totalListeningMs)}
            size="lg"
          />
          <StatTile
            color="var(--wrapped-pink)"
            label="Plays recorded"
            value={formatCount(stats.totalListens)}
            size="lg"
          />
        </div>
        <div data-story-item className="grid min-h-0 flex-1 grid-cols-3 gap-2.5">
          <StatTile
            color="var(--wrapped-lilac)"
            label="Songs"
            value={formatCount(stats.uniqueSongs)}
          />
          <StatTile
            color="var(--wrapped-orange)"
            label="Artists"
            value={formatCount(stats.uniqueArtists)}
          />
          <StatTile
            color="var(--wrapped-blue)"
            textColor="var(--wrapped-on-blue)"
            label="Albums"
            value={formatCount(stats.uniqueAlbums)}
          />
        </div>
        <div data-story-item className="grid grid-cols-2 gap-2.5">
          <div
            className="rounded-[18px] px-3.5 py-3"
            style={{ backgroundColor: "var(--wrapped-card)" }}
          >
            <p className="text-[10px] font-semibold" style={{ color: "var(--wrapped-secondary)" }}>
              Average per play
            </p>
            <p className="mt-1.5 text-[15px] font-black leading-none tabular-nums">
              {formatLongDuration(stats.averageListeningMs)}
            </p>
          </div>
          <div
            className="rounded-[18px] px-3.5 py-3"
            style={{ backgroundColor: "var(--wrapped-card)" }}
          >
            <p className="text-[10px] font-semibold" style={{ color: "var(--wrapped-secondary)" }}>
              Playlists saved
            </p>
            <p className="mt-1.5 text-[15px] font-black leading-none tabular-nums">
              {formatCount(playlistsCount)}
            </p>
          </div>
        </div>
      </div>
    </StoryCard>
  );
}

function WrappedRhythm({ stats, rangeLabel }: { stats: WrappedStats; rangeLabel: string }) {
  const maxPlays = Math.max(1, ...stats.weekdayActivity.map((day) => day.playCount));
  const activeDay = stats.mostActiveDay;
  const activeHour = stats.mostActiveHour;
  return (
    <StoryCard
      index={5}
      tag="Rhythm"
      footer={rangeLabel || "Recorded on this device"}
    >
      <div data-story-item>
        <h2 className="text-[26px] font-black leading-none tracking-[-0.04em]">
          Listening rhythm
        </h2>
        <p
          className="mt-1.5 text-[11px] font-medium"
          style={{ color: "var(--wrapped-secondary)" }}
        >
          Plays by weekday in {rangeLabel || "this period"}
        </p>
      </div>

      <div className="mt-3 flex min-h-0 flex-1 flex-col gap-2.5">
        <div
          data-story-item
          className="flex min-h-0 flex-1 items-stretch gap-1.5"
        >
          {stats.weekdayActivity.map((day) => {
            const heightPercent =
              day.playCount === 0 ? 4 : Math.max(10, (day.playCount / maxPlays) * 100);
            return (
              <div
                key={day.dayOfWeek}
                className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
              >
                <span
                  className="text-[9px] font-semibold tabular-nums"
                  style={{ color: "var(--wrapped-secondary)" }}
                >
                  {day.playCount}
                </span>
                <div className="flex min-h-0 w-full flex-1 items-end justify-center">
                  <div
                    className="flex h-full w-full rounded-t-[6px]"
                    style={{
                      height: `${heightPercent}%`,
                      backgroundColor:
                        day.playCount === 0
                          ? "var(--wrapped-track)"
                          : "var(--wrapped-bar)",
                    }}
                  />
                  <span
                    className="text-[9px] font-semibold"
                    style={{ color: "var(--wrapped-secondary)" }}
                  >
                    {day.label}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-1 items-center justify-center">
          <p className="text-xs" style={{ color: "var(--wrapped-secondary)" }}>
            No weekday activity recorded.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div
            data-story-item
            className="rounded-[22px] p-3.5"
            style={{
              backgroundColor: "var(--wrapped-lilac)",
              color: "var(--wrapped-on-accent)",
            }}
          >
            <p className="text-[10px] font-bold">Most active day</p>
            <p className="mt-2 text-[24px] font-black leading-none tracking-[-0.04em]">
              {activeDay ? activeDay.label : "None"}
            </p>
            <p className="mt-1.5 text-[10px] font-semibold opacity-75">
              {activeDay
                ? `${formatCount(activeDay.playCount)} ${activeDay.playCount === 1 ? "play" : "plays"} · ${formatLongDuration(activeDay.listeningMs)}`
                : "No plays recorded"}
            </p>
          </div>
          <div
            data-story-item
            className="rounded-[22px] p-3.5"
            style={{
              backgroundColor: "var(--wrapped-orange)",
              color: "var(--wrapped-on-accent)",
            }}
          >
            <p className="text-[10px] font-bold">Peak hour</p>
            <p className="mt-2 text-[24px] font-black leading-none tracking-[-0.04em] tabular-nums">
              {activeHour ? `${String(activeHour.hour).padStart(2, "0")}:00` : "None"}
            </p>
            <p className="mt-1.5 text-[10px] font-semibold opacity-75">
              {activeHour
                ? `${formatCount(activeHour.playCount)} ${activeHour.playCount === 1 ? "play" : "plays"}`
                : "No plays recorded"}
            </p>
          </div>
        </div>
      </div>
    </StoryCard>
  );
}

function WrappedComparison({ stats, rangeLabel }: { stats: WrappedStats; rangeLabel: string }) {
  const comparison = stats.comparison;
  const listenDelta = comparison.listenDeltaPercent;
  const timeDelta = comparison.listeningDeltaPercent;
  const heroText =
    listenDelta !== null
      ? `${listenDelta > 0 ? "+" : ""}${listenDelta}%`
      : formatCount(comparison.currentListens);
  return (
    <StoryCard
      index={6}
      tag="Then and now"
      footer={rangeLabel || "Recorded on this device"}
    >
      <div data-story-item>
        <h2 className="text-[26px] font-black leading-none tracking-[-0.04em]">Then and now</h2>
        <p
          className="mt-1.5 text-[11px] font-medium"
          style={{ color: "var(--wrapped-secondary)" }}
        >
          Against the previous equal period
        </p>
      </div>

      <div className="mt-3 flex min-h-0 flex-1 flex-col gap-2.5">
        <div
          data-story-item
          className="flex min-h-0 flex-1 flex-col justify-between rounded-[26px] p-4"
          style={{
            backgroundColor: "var(--wrapped-blue)",
            color: "var(--wrapped-on-blue)",
          }}
        >
          {listenDelta !== null ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold">Change in plays</span>
                <span
                  className="rounded-full px-2 py-1 text-[10px] font-bold"
                  style={{ backgroundColor: "rgb(255 255 255 / 0.16)" }}
                >
                  vs previous
                </span>
              </div>
              <p
                className={cn(
                  "font-black leading-[0.84] tracking-[-0.06em] tabular-nums",
                  heroText.length <= 3
                    ? "text-[76px]"
                    : heroText.length <= 4
                      ? "text-[64px]"
                      : "text-[50px]",
                )}
              >
                {heroText}
              </p>
              <p className="text-[11px] font-semibold opacity-85">
                {formatCount(comparison.currentListens)} plays,{" "}
                {listenDelta > 0 ? "up from" : listenDelta < 0 ? "down from" : "same as"}{" "}
                {formatCount(comparison.previousListens)}
              </p>
            </>
          ) : (
            <>
              <span className="text-[11px] font-bold">Plays this period</span>
              <p
                className={cn(
                  "font-black leading-[0.84] tracking-[-0.06em] tabular-nums",
                  heroText.length <= 3
                    ? "text-[76px]"
                    : heroText.length <= 4
                      ? "text-[64px]"
                      : "text-[50px]",
                )}
              >
                {heroText}
              </p>
              <p className="text-[11px] font-semibold opacity-85">
                No plays in the previous period to compare
              </p>
            </>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div
            data-story-item
            className="rounded-[22px] p-3.5"
            style={{
              backgroundColor: "var(--wrapped-pink)",
              color: "var(--wrapped-on-accent)",
            }}
          >
            <p className="text-[10px] font-bold">Listening time</p>
            <p className="mt-2 text-[19px] font-black leading-tight tracking-[-0.02em] tabular-nums">
              {formatLongDuration(comparison.currentListeningMs)}
            </p>
            <p className="mt-1.5 text-[10px] font-semibold opacity-75">
              {timeDelta !== null
                ? `${timeDelta > 0 ? "+" : ""}${timeDelta}% vs previous`
                : "This period"}
            </p>
          </div>
          <div
            data-story-item
            className="rounded-[22px] p-3.5"
            style={{
              backgroundColor: "var(--wrapped-lilac)",
              color: "var(--wrapped-on-accent)",
            }}
          >
            <p className="text-[10px] font-bold">Listening before</p>
            <p className="mt-2 text-[19px] font-black leading-tight tracking-[-0.02em] tabular-nums">
              {formatLongDuration(comparison.previousListeningMs)}
            </p>
            <p className="mt-1.5 text-[10px] font-semibold opacity-75">Previous period</p>
          </div>
        </div>
      </div>
    </StoryCard>
  );
}

function WrappedPersonality({ stats, rangeLabel }: { stats: WrappedStats; rangeLabel: string }) {
  const personality = stats.personality;
  return (
    <StoryCard
      index={7}
      tag="Personality"
      footer={rangeLabel || "Recorded on this device"}
    >
      <div data-story-item>
        <h2 className="text-[26px] font-black leading-none tracking-[-0.04em]">
          Listening personality
        </h2>
        <p
          className="mt-1.5 text-[11px] font-medium"
          style={{ color: "var(--wrapped-secondary)" }}
        >
          Based on plays recorded in this period
        </p>
      </div>

      {personality ? (
        <div className="mt-3 flex min-h-0 flex-1 flex-col gap-2.5">
          <div
            data-story-item
            className="flex min-h-0 flex-1 flex-col justify-center rounded-[26px] p-4"
            style={{
              backgroundColor: "var(--wrapped-lime)",
              color: "var(--wrapped-on-accent)",
            }}
          >
            <p className="text-[11px] font-bold">
              From {formatCount(stats.totalListens)}{" "}
              {stats.totalListens === 1 ? "play" : "plays"}
            </p>
            <p className="mt-2 break-words text-[34px] font-black leading-[0.95] tracking-[-0.045em]">
              {personality.title}
            </p>
          </div>
          <div
            data-story-item
            className="rounded-[22px] p-4"
            style={{ backgroundColor: "var(--wrapped-card)" }}
          >
            <p className="text-[12px] font-medium leading-relaxed">
              {personality.description}
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex min-h-0 flex-1 flex-col gap-2.5">
          <div
            data-story-item
            className="flex min-h-0 flex-1 flex-col justify-center rounded-[26px] p-4"
            style={{
              backgroundColor: "var(--wrapped-pink)",
              color: "var(--wrapped-on-accent)",
            }}
          >
            <p className="text-[11px] font-bold">Unlocks at 5 recorded plays</p>
            <p className="mt-2 flex items-baseline gap-1.5 font-black leading-none tracking-[-0.06em] tabular-nums">
              <span className="text-[64px]">{formatCount(stats.totalListens)}</span>
              <span className="text-[22px] opacity-70">/ 5</span>
            </p>
            <p className="mt-2 text-[11px] font-semibold opacity-75">
              plays recorded this period
            </p>
          </div>
          <div
            data-story-item
            className="rounded-[22px] p-4"
            style={{ backgroundColor: "var(--wrapped-card)" }}
          >
            <p className="text-[12px] font-medium leading-relaxed">
              Keep listening in this period to unlock your listening personality.
            </p>
          </div>
        </div>
      )}
    </StoryCard>
  );
}

function WrappedPage({
  page,
  stats,
  rangeLabel,
  rangeKind,
  playlistsCount,
  profile,
}: {
  page: number;
  stats: WrappedStats;
  rangeLabel: string;
  rangeKind: RangeKind;
  playlistsCount: number;
  profile: UserProfile | null;
}) {
  switch (page) {
    case 0:
      return <WrappedCover stats={stats} rangeLabel={rangeLabel} rangeKind={rangeKind} profile={profile} />;
    case 1:
      return <WrappedSongs stats={stats} rangeLabel={rangeLabel} />;
    case 2:
      return <WrappedArtists stats={stats} rangeLabel={rangeLabel} />;
    case 3:
      return <WrappedAlbums stats={stats} rangeLabel={rangeLabel} />;
    case 4:
      return (
        <WrappedNumbers
          stats={stats}
          rangeLabel={rangeLabel}
          playlistsCount={playlistsCount}
        />
      );
    case 5:
      return <WrappedRhythm stats={stats} rangeLabel={rangeLabel} />;
    case 6:
      return <WrappedComparison stats={stats} rangeLabel={rangeLabel} />;
    default:
      return <WrappedPersonality stats={stats} rangeLabel={rangeLabel} />;
  }
}

export function WrappedScreen() {
  const back = useAppStore((state) => state.back);
  const profile = useAppStore((state) => state.profile);
  const settings = useAppStore((state) => state.settings);
  const updateSettings = useAppStore((state) => state.updateSettings);
  const playlistsCount = useAppStore((state) => state.playlists.length);
  const pushToast = useAppStore((state) => state.pushToast);
  const historyLength = useAppStore((state) => state.history.length);

  const [range, setRange] = useState<RangeKind>("monthly");
  const [customStart, setCustomStart] = useState(() => msToDateInput(Date.now() - 29 * 86400000));
  const [customEnd, setCustomEnd] = useState(() => msToDateInput(Date.now()));
  const [stats, setStats] = useState<WrappedStats | null>(null);
  const [rangeLabel, setRangeLabel] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportedBlobs, setExportedBlobs] = useState<File[]>([]);
  const [shareSupported, setShareSupported] = useState(false);
  const [savedPaths, setSavedPaths] = useState<string[]>([]);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const closingRef = useRef(false);
  const exportRefs = useRef<Array<HTMLDivElement | null>>([]);
  const pageStageRef = useRef<HTMLDivElement | null>(null);
  const previousPageRef = useRef(-1);
  const reducedMotion = useMotionReduced();
  const reducedOnMountRef = useRef(reducedMotion);

  const theme: WrappedTheme = settings.wrappedTheme;
  const stageExportBackground = theme === "ink" ? "#090909" : "#F5F5F5";

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setStats(null);
    setRangeLabel("");
    setExportedBlobs([]);
    setSavedPaths([]);
    setShareSupported(false);
    setPage(0);
    previousPageRef.current = -1;
    const startMs = range === "custom" ? dateInputToMs(customStart, false) : null;
    const endMs = range === "custom" ? dateInputToMs(customEnd, true) : null;
    Promise.all([
      bridge.wrappedCompute(range, startMs, endMs),
      bridge.wrappedRangeLabel(range, startMs, endMs),
    ])
      .then(([result, label]) => {
        if (cancelled) {
          return;
        }
        setStats(result);
        setRangeLabel(label);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) {
          return;
        }
        setError(safeError(err));
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [range, customStart, customEnd, revision, historyLength]);

  const hasData = Boolean(stats && stats.totalListens > 0);

  useIsomorphicLayoutEffect(() => {
    closeButtonRef.current?.focus({ preventScroll: true });
    const root = rootRef.current;
    if (!root || reducedOnMountRef.current || prefersReducedMotion()) {
      return;
    }
    const tween = gsap.fromTo(
      root,
      { opacity: 0, y: 24, scale: 0.975 },
      {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: 0.48,
        ease: "power3.out",
        clearProps: "opacity,transform",
      },
    );
    return () => {
      tween.kill();
      gsap.set(root, { clearProps: "opacity,transform" });
    };
  }, []);

  useIsomorphicLayoutEffect(() => {
    const stage = pageStageRef.current;
    if (!stage || loading || error || !stats || !hasData) {
      return;
    }
    const previous = previousPageRef.current;
    if (reducedMotion) {
      previousPageRef.current = page;
      gsap.set(stage, { clearProps: "opacity,transform" });
      return;
    }
    if (previous === page) {
      return;
    }
    const forward = previous < 0 ? true : page > previous;
    previousPageRef.current = page;
    const items = Array.from(stage.querySelectorAll<HTMLElement>("[data-story-item]"));
    const timeline = gsap.timeline();
    timeline.fromTo(
      stage,
      { x: forward ? 44 : -44, opacity: 0.2, scale: 0.985 },
      {
        x: 0,
        opacity: 1,
        scale: 1,
        duration: 0.42,
        ease: "power3.out",
        clearProps: "opacity,transform",
      },
    );
    if (items.length > 0) {
      timeline.fromTo(
        items,
        { y: 12, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.34,
          stagger: 0.05,
          ease: "power3.out",
          clearProps: "opacity,transform",
        },
        0.05,
      );
    }
    return () => {
      timeline.kill();
      gsap.set(stage, { clearProps: "opacity,transform" });
      gsap.set(items, { clearProps: "opacity,transform" });
    };
  }, [page, loading, error, stats, hasData, reducedMotion]);

  const goToPage = useCallback((next: number) => {
    setPage(Math.max(0, Math.min(PAGE_COUNT - 1, next)));
  }, []);

  const closeStory = useCallback(() => {
    if (closingRef.current) {
      return;
    }
    const root = rootRef.current;
    if (!root || reducedMotion || prefersReducedMotion()) {
      back();
      return;
    }
    closingRef.current = true;
    gsap.killTweensOf(root);
    gsap.to(root, {
      opacity: 0,
      y: 18,
      scale: 0.98,
      duration: 0.26,
      ease: "power2.in",
      onComplete: () => {
        back();
      },
    });
  }, [back, reducedMotion]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (settingsOpen) {
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        closeStory();
        return;
      }
      if (loading || !stats || !hasData || error) {
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        setPage((current) => Math.min(PAGE_COUNT - 1, current + 1));
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        setPage((current) => Math.max(0, current - 1));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [settingsOpen, closeStory, loading, stats, hasData, error]);

  // Export only on demand - lazy render html-to-image
  async function exportImages() {
    if (!stats || exporting || !hasData) {
      return;
    }
    setExporting(true);
    setSavedPaths([]);
    setExportedBlobs([]);
    try {
      // Render each page canvas on demand
      const stage = rootRef.current;
      if (!stage) {
        throw new Error("Wrapped export view is not ready.");
      }
      const nodes = exportRefs.current.slice(0, PAGE_COUNT);
      if (nodes.some((node) => !node)) {
        throw new Error("Wrapped pages are still rendering. Try again in a moment.");
      }
      await new Promise((resolve) => window.setTimeout(resolve, 350));
      const dataUrls: string[] = [];
      for (const node of nodes) {
        if (!node) {
          continue;
        }
        let dataUrl: string;
        try {
          dataUrl = await toPng(node, {
            pixelRatio: 3,
            backgroundColor: stageExportBackground,
            cacheBust: true,
          });
        } catch {
          dataUrl = await toPng(node, {
            pixelRatio: 3,
            backgroundColor: stageExportBackground,
            cacheBust: true,
            filter: (domNode) => {
              if (domNode instanceof HTMLImageElement && /^https?:/i.test(domNode.src)) {
                return false;
              }
              return true;
            },
          });
        }
        dataUrls.push(dataUrl);
      }
      const paths = await bridge.wrappedExportPages(dataUrls);
      setSavedPaths(paths);
      const stamp = Date.now();
      const files: File[] = [];
      dataUrls.forEach((dataUrl, index) => {
        triggerDownload(dataUrl, `omo-wrapped-${stamp}-${index + 1}.png`);
        const [header, payload] = dataUrl.split(",");
        const mime = header.match(/data:([^;]+)/)?.[1] ?? "image/png";
        const binary = atob(payload);
        const bytes = new Uint8Array(binary.length);
        for (let offset = 0; offset < binary.length; offset += 1) {
          bytes[offset] = binary.charCodeAt(offset);
        }
        files.push(new File([bytes], `omo-wrapped-${index + 1}.png`, { type: mime }));
      });
      setExportedBlobs(files);
      const canShare =
        typeof navigator !== "undefined" &&
        typeof navigator.share === "function" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files });
      setShareSupported(canShare);
      pushToast(`Exported ${paths.length} Wrapped ${paths.length === 1 ? "image" : "images"}`);
    } catch (err) {
      const message = safeError(err);
      pushToast(
        message.includes("cross-origin") || message.toLowerCase().includes("fetch")
          ? "Image export could not load one of the remote cover images. Try again or use a page without remote artwork."
          : message,
        "error",
      );
    } finally {
      setExporting(false);
    }
  }

  async function shareImages() {
    if (exportedBlobs.length === 0 || !shareSupported) {
      return;
    }
    try {
      await navigator.share({
        files: exportedBlobs.slice(0, 8),
        title: "OMO Wrapped",
        text: `My OMO Wrapped · ${rangeLabel}`,
      });
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
      pushToast("Sharing is unavailable. Use the saved image files.", "error");
    }
  }

  const showPages = Boolean(stats && hasData && !loading && !error);
  const canExport = Boolean(stats && hasData && !loading && !error && !exporting);

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label="OMO Wrapped"
      data-wrapped-theme={theme}
      className="wrapped-scope fixed inset-0 z-[80] flex flex-col overflow-hidden"
    >
      <header className="mx-auto flex w-full max-w-[1120px] shrink-0 items-center gap-2 px-4 pb-1 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6">
        <button
          ref={closeButtonRef}
          type="button"
          onClick={closeStory}
          aria-label="Back"
          title="Back"
          className="wrapped-focus inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition-transform active:scale-95"
          style={{
            backgroundColor: "var(--wrapped-card)",
            borderColor: "var(--wrapped-line)",
            color: "var(--wrapped-text)",
          }}
        >
          <Icon icon={faArrowLeft} className="h-4 w-4" />
        </button>
        <div className="min-w-0 flex-1 px-1">
          <p className="truncate text-sm font-black tracking-[-0.02em]">OMO Wrapped</p>
          <p
            className="truncate text-[11px] font-medium"
            style={{ color: "var(--wrapped-secondary)" }}
          >
            {rangeLabel || "Your listening story"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          aria-label="Story settings"
          title="Story settings"
          className="wrapped-focus inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition-transform active:scale-95"
          style={{
            backgroundColor: "var(--wrapped-card)",
            borderColor: "var(--wrapped-line)",
            color: "var(--wrapped-text)",
          }}
        >
          <Icon icon={faSliders} className="h-4 w-4" />
        </button>
      </header>

      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Page indicator */}
        <div className="mx-auto flex w-full max-w-[1120px] shrink-0 items-center gap-2 px-4 pb-1 text-[11px] font-medium tracking-[-0.02em] text-ink-secondary">
          <span>Page {page + 1} of {PAGE_COUNT}</span>
          {showPages && (
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(PAGE_COUNT - 1, p + 1))}
              aria-label="Next page"
              className="rounded-full px-2 py-1 bg-ink/5 hover:bg-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30"
            >
              →
            </button>
          )}
          {page > 0 && (
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              aria-label="Previous page"
              className="rounded-full px-2 py-1 bg-ink/5 hover:bg-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30"
            >
              ←
            </button>
          )}
        </div>

        {/* Main content area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {showPages ? (
            <WrappedPage
              page={page}
              stats={stats as WrappedStats}
              rangeLabel={rangeLabel}
              rangeKind={range}
              playlistsCount={playlistsCount}
              profile={profile}
            />
          ) : (
            <div className="flex-1 flex items-center justify-center p-8">
              <p className="text-ink-secondary">Select a range to view your wrapped data</p>
            </div>
          )}
        </div>

        {/* Bottom controls */}
        <div className="mx-auto flex w-full max-w-[1120px] shrink-0 items-center gap-2 px-4 pb-3 pt-2 border-t border-ink/5">
          {canExport ? (
            <button
              type="button"
              onClick={exportImages}
              aria-label="Export Wrapped images"
              title="Export Wrapped images"
              className="flex items-center gap-2 rounded-full px-4 py-2 text-[11px] font-medium text-ink hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30 transition-colors"
            >
              <Icon icon={faDownload} className="h-4 w-4" />
              Export
            </button>
          ) : (
            <GlassButton variant="secondary" size="sm" disabled>
              <Icon icon={faDownload} className="h-3.5 w-3.5" /> Export
            </GlassButton>
          )}

          {showPages ? (
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label="Story settings"
                title="Story settings"
                className="flex items-center gap-2 rounded-full px-4 py-2 text-[11px] font-medium text-ink hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30 transition-colors"
              >
                <Icon icon={faSliders} className="h-3.5 w-3.5" />
                Settings
              </button>
              <button
                type="button"
                onClick={() => setRange("custom")}
                aria-label="Custom range"
                title="Custom range"
                className="flex items-center gap-2 rounded-full px-4 py-2 text-[11px] font-medium text-ink hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30 transition-colors"
              >
                <Icon icon={faChevronRight} className="h-3.5 w-3.5" />
                Custom
              </button>
            </div>
          ) : null}

          {showPages ? (
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={shareImages}
                aria-label="Share Wrapped images"
                title="Share Wrapped images"
                className="flex items-center gap-2 rounded-full px-4 py-2 text-[11px] font-medium text-ink hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30 transition-colors"
              >
                <Icon icon={faShareNodes} className="h-3.5 w-3.5" />
                Share
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}