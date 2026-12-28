"use client";

import {
  faArrowLeft,
  faChevronLeft,
  faChevronRight,
  faDownload,
  faShareNodes,
  faSpinner,
} from "@fortawesome/free-solid-svg-icons";
import { toPng } from "html-to-image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MediaArtwork } from "@/components/ui";
import { OmoMark } from "@/components/OmoMark";
import { bridge } from "@/lib/bridge";
import { Icon } from "@/lib/icons";
import { useAppStore } from "@/lib/store";
import type { WrappedStats, WrappedTheme } from "@/lib/types";
import {
  cn,
  formatDuration,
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

const PAGE_COUNT = 8;

interface PageTheme {
  bg: string;
  surface: string;
  text: string;
  secondary: string;
  border: string;
}

function pageTheme(theme: WrappedTheme): PageTheme {
  if (theme === "paper") {
    return {
      bg: "#f5f5f5",
      surface: "rgba(0, 0, 0, 0.04)",
      text: "#111111",
      secondary: "#525252",
      border: "rgba(0, 0, 0, 0.12)",
    };
  }
  return {
    bg: "#090909",
    surface: "rgba(255, 255, 255, 0.06)",
    text: "#ffffff",
    secondary: "#a3a3a3",
    border: "rgba(255, 255, 255, 0.16)",
  };
}

function dateInputToMs(value: string, endOfDay: boolean): number | null {
  if (!value) {
    return null;
  }
  const parts = value.split("-").map((part) => Number(part));
  if (parts.length !== 3 || parts.some((part) => Number.isNaN(part))) {
    return null;
  }
  const date = new Date(parts[0], parts[1] - 1, parts[2], endOfDay ? 23 : 0, endOfDay ? 59 : 0, endOfDay ? 59 : 0);
  return Number.isNaN(date.getTime()) ? null : date.getTime();
}

function msToDateInput(ms: number): string {
  const date = new Date(ms);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function PageShell({
  theme,
  index,
  children,
  pageRef,
}: {
  theme: PageTheme;
  index: number;
  children: React.ReactNode;
  pageRef?: React.Ref<HTMLDivElement>;
}) {
  return (
    <div
      ref={pageRef}
      className="relative flex h-full w-full flex-col overflow-hidden rounded-xl p-6"
      style={{ backgroundColor: theme.bg, color: theme.text, border: `1px solid ${theme.border}` }}
    >
      <div className="mb-4 flex items-center justify-between">
        <span className="text-[11px] font-medium uppercase tracking-[0.18em]" style={{ color: theme.secondary }}>
          OMO Wrapped
        </span>
        <span className="text-[11px] font-medium tabular-nums" style={{ color: theme.secondary }}>
          {String(index + 1).padStart(2, "0")} / {String(PAGE_COUNT).padStart(2, "0")}
        </span>
      </div>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      <div className="mt-4 flex items-center gap-2 pt-3" style={{ borderTop: `1px solid ${theme.border}` }}>
        <OmoMark className="h-4 w-4" />
        <span className="text-[10px] font-medium uppercase tracking-[0.16em]" style={{ color: theme.secondary }}>
          OMO · Local music, monochrome
        </span>
      </div>
    </div>
  );
}

function WrappedPage({
  stats,
  rangeLabel,
  page,
  theme,
  pageRef,
  playlistsCount,
}: {
  stats: WrappedStats;
  rangeLabel: string;
  page: number;
  theme: PageTheme;
  pageRef?: React.Ref<HTMLDivElement>;
  playlistsCount: number;
}) {
  const hours = formatHours(stats.totalListeningMs);

  if (page === 0) {
    return (
      <PageShell theme={theme} index={page} pageRef={pageRef}>
        <div className="flex flex-1 flex-col justify-center">
          <p className="text-xs uppercase tracking-[0.2em]" style={{ color: theme.secondary }}>
            {rangeLabel}
          </p>
          <h2 className="mt-3 text-4xl font-semibold leading-[1.05] tracking-[-0.03em]">Your listening, in eight frames.</h2>
          <p className="mt-3 text-sm leading-relaxed" style={{ color: theme.secondary }}>
            Built only from plays recorded on this device. No estimates, no imported trends.
          </p>
          <div className="mt-8 grid grid-cols-2 gap-2.5">
            <div className="rounded-large p-3.5" style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}>
              <p className="text-2xl font-semibold tabular-nums">{stats.totalListens}</p>
              <p className="mt-1 text-[11px]" style={{ color: theme.secondary }}>
                plays
              </p>
            </div>
            <div className="rounded-large p-3.5" style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}>
              <p className="text-2xl font-semibold tabular-nums">{hours}</p>
              <p className="mt-1 text-[11px]" style={{ color: theme.secondary }}>
                hours listened
              </p>
            </div>
          </div>
        </div>
      </PageShell>
    );
  }

  if (page === 1) {
    return (
      <PageShell theme={theme} index={page} pageRef={pageRef}>
        <h2 className="text-2xl font-semibold tracking-[-0.02em]">Top songs</h2>
        <p className="mt-1 text-xs" style={{ color: theme.secondary }}>
          Ranked by play count in this period
        </p>
        <ol className="mt-4 flex flex-1 flex-col gap-2">
          {stats.topSongs.slice(0, 6).map((song, index) => (
            <li
              key={song.id}
              className="flex items-center gap-3 rounded-large p-2"
              style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
            >
              <span className="w-5 shrink-0 text-center text-sm font-semibold tabular-nums" style={{ color: theme.secondary }}>
                {index + 1}
              </span>
              <MediaArtwork path={song.artworkUrl} alt={song.title} className="h-10 w-10 rounded-medium border-0" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{song.title}</span>
                <span className="block truncate text-[11px]" style={{ color: theme.secondary }}>
                  {song.subtitle}
                </span>
              </span>
              <span className="shrink-0 text-right text-[11px] tabular-nums" style={{ color: theme.secondary }}>
                <span className="block font-medium">{song.playCount} plays</span>
                <span className="block">{formatLongDuration(song.listeningMs)}</span>
              </span>
            </li>
          ))}
        </ol>
      </PageShell>
    );
  }

  if (page === 2) {
    return (
      <PageShell theme={theme} index={page} pageRef={pageRef}>
        <h2 className="text-2xl font-semibold tracking-[-0.02em]">Top artists</h2>
        <p className="mt-1 text-xs" style={{ color: theme.secondary }}>
          {stats.uniqueArtists} {stats.uniqueArtists === 1 ? "artist" : "artists"} heard this period
        </p>
        <ol className="mt-4 flex flex-1 flex-col gap-2">
          {stats.topArtists.slice(0, 6).map((artist, index) => (
            <li
              key={artist.id}
              className="flex items-center gap-3 rounded-large p-2"
              style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
            >
              <span className="w-5 shrink-0 text-center text-sm font-semibold tabular-nums" style={{ color: theme.secondary }}>
                {index + 1}
              </span>
              <MediaArtwork path={artist.artworkUrl} alt={artist.title} className="h-10 w-10 rounded-full border-0" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{artist.title}</span>
                <span className="block text-[11px]" style={{ color: theme.secondary }}>
                  {artist.playCount} {artist.playCount === 1 ? "play" : "plays"}
                </span>
              </span>
              <span className="shrink-0 text-[11px] tabular-nums" style={{ color: theme.secondary }}>
                {formatLongDuration(artist.listeningMs)}
              </span>
            </li>
          ))}
        </ol>
      </PageShell>
    );
  }

  if (page === 3) {
    return (
      <PageShell theme={theme} index={page} pageRef={pageRef}>
        <h2 className="text-2xl font-semibold tracking-[-0.02em]">Top albums</h2>
        <p className="mt-1 text-xs" style={{ color: theme.secondary }}>
          {stats.uniqueAlbums} {stats.uniqueAlbums === 1 ? "album" : "albums"} represented in your history
        </p>
        {stats.topAlbums.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <p className="text-sm font-medium">Album data is limited</p>
            <p className="mt-1 max-w-[26ch] text-xs leading-relaxed" style={{ color: theme.secondary }}>
              Tracks played in this period did not include album names, so this page stays honest instead of guessing.
            </p>
          </div>
        ) : (
          <ol className="mt-4 flex flex-1 flex-col gap-2">
            {stats.topAlbums.slice(0, 5).map((album, index) => (
              <li
                key={album.id}
                className="flex items-center gap-3 rounded-large p-2"
                style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
              >
                <span className="w-5 shrink-0 text-center text-sm font-semibold tabular-nums" style={{ color: theme.secondary }}>
                  {index + 1}
                </span>
                <MediaArtwork path={album.artworkUrl} alt={album.title} className="h-11 w-11 rounded-medium border-0" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{album.title}</span>
                  <span className="block truncate text-[11px]" style={{ color: theme.secondary }}>
                    {album.subtitle}
                  </span>
                </span>
                <span className="shrink-0 text-[11px] tabular-nums" style={{ color: theme.secondary }}>
                  {album.playCount} plays
                </span>
              </li>
            ))}
          </ol>
        )}
      </PageShell>
    );
  }

  if (page === 4) {
    return (
      <PageShell theme={theme} index={page} pageRef={pageRef}>
        <h2 className="text-2xl font-semibold tracking-[-0.02em]">Time well spent</h2>
        <div className="mt-4 grid flex-1 grid-cols-2 gap-2.5">
          {[
            { label: "Total listening", value: formatLongDuration(stats.totalListeningMs) },
            { label: "Average per play", value: formatLongDuration(stats.averageListeningMs) },
            { label: "Unique songs", value: String(stats.uniqueSongs) },
            { label: "Unique artists", value: String(stats.uniqueArtists) },
            { label: "Unique albums", value: String(stats.uniqueAlbums) },
            { label: "Playlists saved", value: String(playlistsCount) },
          ].map((item) => (
            <div
              key={item.label}
              className="flex flex-col justify-center rounded-large p-3.5"
              style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
            >
              <p className="text-xl font-semibold tracking-[-0.01em] tabular-nums">{item.value}</p>
              <p className="mt-1 text-[11px]" style={{ color: theme.secondary }}>
                {item.label}
              </p>
            </div>
          ))}
        </div>
        {stats.weekRecaps.length > 0 ? (
          <p className="mt-3 text-[11px] leading-relaxed" style={{ color: theme.secondary }}>
            Latest week: {stats.weekRecaps[0].label} · {stats.weekRecaps[0].playCount} plays ·{" "}
            {formatLongDuration(stats.weekRecaps[0].listeningMs)}
          </p>
        ) : null}
      </PageShell>
    );
  }

  if (page === 5) {
    const maxPlays = Math.max(1, ...stats.weekdayActivity.map((day) => day.playCount));
    return (
      <PageShell theme={theme} index={page} pageRef={pageRef}>
        <h2 className="text-2xl font-semibold tracking-[-0.02em]">Listening rhythm</h2>
        <p className="mt-1 text-xs" style={{ color: theme.secondary }}>
          When your plays happen on this device
        </p>
        <div className="mt-5 flex flex-1 flex-col justify-center">
          <div className="flex h-32 items-end justify-between gap-2">
            {stats.weekdayActivity.map((day) => (
              <div key={day.dayOfWeek} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
                <span className="text-[10px] tabular-nums" style={{ color: theme.secondary }}>
                  {day.playCount}
                </span>
                <div
                  className="w-full rounded-t-small"
                  style={{
                    height: `${Math.max(4, (day.playCount / maxPlays) * 100)}%`,
                    backgroundColor: theme.text,
                    opacity: day.playCount === 0 ? 0.16 : 0.9,
                  }}
                />
                <span className="text-[10px]" style={{ color: theme.secondary }}>
                  {day.label}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-6 space-y-2">
            <div
              className="rounded-large p-3"
              style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
            >
              <p className="text-[11px]" style={{ color: theme.secondary }}>
                Most active day
              </p>
              <p className="mt-0.5 text-sm font-medium">
                {stats.mostActiveDay ? `${stats.mostActiveDay.label} · ${stats.mostActiveDay.playCount} plays` : "No plays yet"}
              </p>
            </div>
            <div
              className="rounded-large p-3"
              style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
            >
              <p className="text-[11px]" style={{ color: theme.secondary }}>
                Peak hour
              </p>
              <p className="mt-0.5 text-sm font-medium">
                {stats.mostActiveHour
                  ? `${String(stats.mostActiveHour.hour).padStart(2, "0")}:00 · ${stats.mostActiveHour.playCount} plays`
                  : "No plays yet"}
              </p>
            </div>
          </div>
        </div>
      </PageShell>
    );
  }

  if (page === 6) {
    const comparison = stats.comparison;
    const hasDelta =
      comparison.listenDeltaPercent !== null || comparison.listeningDeltaPercent !== null;
    return (
      <PageShell theme={theme} index={page} pageRef={pageRef}>
        <h2 className="text-2xl font-semibold tracking-[-0.02em]">Then and now</h2>
        <p className="mt-1 text-xs" style={{ color: theme.secondary }}>
          Compared with the previous period of equal length
        </p>
        {!hasDelta ? (
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <p className="text-sm font-medium">No previous period to compare</p>
            <p className="mt-1.5 max-w-[28ch] text-xs leading-relaxed" style={{ color: theme.secondary }}>
              There were no recorded plays in the preceding period, so OMO does not invent a percentage change.
            </p>
            <div
              className="mt-5 w-full rounded-large p-3.5"
              style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
            >
              <p className="text-3xl font-semibold tabular-nums">{comparison.currentListens}</p>
              <p className="mt-1 text-[11px]" style={{ color: theme.secondary }}>
                plays this period
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-5 flex flex-1 flex-col justify-center gap-3">
            <div
              className="rounded-large p-4"
              style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
            >
              <p className="text-[11px]" style={{ color: theme.secondary }}>
                Plays
              </p>
              <p className="mt-1 text-3xl font-semibold tabular-nums">
                {comparison.currentListens}
                <span className="ml-2 text-sm font-medium" style={{ color: theme.secondary }}>
                  vs {comparison.previousListens}
                </span>
              </p>
              {comparison.listenDeltaPercent !== null ? (
                <p className="mt-1.5 text-xs" style={{ color: theme.secondary }}>
                  {comparison.listenDeltaPercent > 0 ? "+" : ""}
                  {comparison.listenDeltaPercent}% change in plays
                </p>
              ) : null}
            </div>
            <div
              className="rounded-large p-4"
              style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
            >
              <p className="text-[11px]" style={{ color: theme.secondary }}>
                Listening time
              </p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">
                {formatLongDuration(comparison.currentListeningMs)}
                <span className="ml-2 text-sm font-medium" style={{ color: theme.secondary }}>
                  vs {formatLongDuration(comparison.previousListeningMs)}
                </span>
              </p>
              {comparison.listeningDeltaPercent !== null ? (
                <p className="mt-1.5 text-xs" style={{ color: theme.secondary }}>
                  {comparison.listeningDeltaPercent > 0 ? "+" : ""}
                  {comparison.listeningDeltaPercent}% change in listening time
                </p>
              ) : null}
            </div>
          </div>
        )}
      </PageShell>
    );
  }

  const personality = stats.personality;
  return (
    <PageShell theme={theme} index={page} pageRef={pageRef}>
      <h2 className="text-2xl font-semibold tracking-[-0.02em]">Listening personality</h2>
      {personality ? (
        <div className="flex flex-1 flex-col justify-center">
          <div
            className="rounded-large p-4"
            style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
          >
            <p className="text-[11px] uppercase tracking-[0.16em]" style={{ color: theme.secondary }}>
              Based on your plays
            </p>
            <p className="mt-2 text-2xl font-semibold leading-tight tracking-[-0.02em]">{personality.title}</p>
            <p className="mt-2.5 text-sm leading-relaxed" style={{ color: theme.secondary }}>
              {personality.description}
            </p>
          </div>
          <p className="mt-4 text-xs leading-relaxed" style={{ color: theme.secondary }}>
            Personality is computed from real listening patterns and only appears once there are enough plays.
          </p>
        </div>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <p className="text-sm font-medium">Personality is still locked</p>
          <p className="mt-1.5 max-w-[28ch] text-xs leading-relaxed" style={{ color: theme.secondary }}>
            OMO needs at least 5 recorded plays in this period before assigning a listening personality. Keep listening
            and check back after your next session.
          </p>
          <div
            className="mt-5 w-full rounded-large p-3.5"
            style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
          >
            <p className="text-2xl font-semibold tabular-nums">
              {stats.totalListens} / 5
            </p>
            <p className="mt-1 text-[11px]" style={{ color: theme.secondary }}>
              plays recorded this period
            </p>
          </div>
        </div>
      )}
    </PageShell>
  );
}

export function WrappedScreen() {
  const back = useAppStore((state) => state.back);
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
  const [exporting, setExporting] = useState(false);
  const [exportedBlobs, setExportedBlobs] = useState<File[]>([]);
  const [shareSupported, setShareSupported] = useState(false);
  const [savedPaths, setSavedPaths] = useState<string[]>([]);

  const exportRefs = useRef<Array<HTMLDivElement | null>>([]);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const exportResetRef = useRef<number | null>(null);

  const theme: WrappedTheme = settings.wrappedTheme;
  const palette = useMemo(() => pageTheme(theme), [theme]);

  useEffect(() => {
    return () => {
      if (exportResetRef.current !== null) {
        window.clearTimeout(exportResetRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setExportedBlobs([]);
    setSavedPaths([]);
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
        setPage(0);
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

  const goToPage = useCallback(
    (next: number) => {
      setPage(Math.max(0, Math.min(PAGE_COUNT - 1, next)));
    },
    [],
  );

  async function exportImages() {
    if (!stats || exporting) {
      return;
    }
    setExporting(true);
    setSavedPaths([]);
    setExportedBlobs([]);
    try {
      const stage = stageRef.current;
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
            backgroundColor: palette.bg,
            cacheBust: true,
          });
        } catch {
          dataUrl = await toPng(node, {
            pixelRatio: 3,
            backgroundColor: palette.bg,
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
      pushToast("The share sheet is not available on this device. Use the exported image files instead.", "error");
    }
  }

  return (
    <div className="px-4 pb-8">
      <div className="mb-4 flex items-center gap-2">
        <button
          type="button"
          onClick={back}
          aria-label="Back"
          title="Back"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-glass text-ink transition-colors hover:bg-ink/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
        >
          <Icon icon={faArrowLeft} className="h-[18px] w-[18px]" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold tracking-[-0.01em] text-ink">OMO Wrapped</h1>
          <p className="text-xs text-ink-tertiary">Real listening history, eight pages</p>
        </div>
        <div className="flex rounded-full border border-line bg-glass p-0.5" role="group" aria-label="Wrapped theme">
          {(["ink", "paper"] as WrappedTheme[]).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => updateSettings({ wrappedTheme: option })}
              className={cn(
                "min-h-[40px] rounded-full px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40",
                theme === option ? "bg-ink text-bg" : "text-ink-secondary hover:text-ink",
              )}
              aria-pressed={theme === option}
            >
              {option === "ink" ? "Ink" : "Paper"}
            </button>
          ))}
        </div>
      </div>

      <div className="omo-scroll mb-3 flex gap-2 overflow-x-auto pb-1">
        {RANGE_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => setRange(option.value)}
            className={cn(
              "min-h-[44px] shrink-0 rounded-full border px-4 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40",
              range === option.value
                ? "border-transparent bg-ink text-bg"
                : "border-line bg-glass text-ink hover:bg-ink/10",
            )}
            aria-pressed={range === option.value}
          >
            {option.label}
          </button>
        ))}
      </div>

      {range === "custom" ? (
        <div className="mb-4 grid grid-cols-2 gap-3">
          <label className="space-y-1.5 text-xs text-ink-secondary">
            <span className="block font-medium uppercase tracking-[0.12em]">Start date</span>
            <input
              type="date"
              value={customStart}
              max={customEnd}
              onChange={(event) => setCustomStart(event.target.value)}
              className="min-h-[48px] w-full rounded-medium border border-line bg-glass px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ink/25"
            />
          </label>
          <label className="space-y-1.5 text-xs text-ink-secondary">
            <span className="block font-medium uppercase tracking-[0.12em]">End date</span>
            <input
              type="date"
              value={customEnd}
              min={customStart}
              onChange={(event) => setCustomEnd(event.target.value)}
              className="min-h-[48px] w-full rounded-medium border border-line bg-glass px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ink/25"
            />
          </label>
        </div>
      ) : null}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-ink-secondary" role="status">
          <Icon icon={faSpinner} className="h-4 w-4 animate-spin" />
          Building your Wrapped
        </div>
      ) : error ? (
        <div className="glass rounded-xl px-5 py-6 text-center">
          <p className="text-sm leading-relaxed text-ink-secondary">{error}</p>
          <button
            type="button"
            onClick={() => setRevision((value) => value + 1)}
            className="mt-3 inline-flex min-h-[44px] items-center rounded-full border border-line bg-glass px-4 text-sm text-ink hover:bg-ink/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
          >
            Try again
          </button>
        </div>
      ) : !stats || !hasData ? (
        <div className="glass flex flex-col items-center rounded-xl px-6 py-10 text-center">
          <OmoMark className="h-12 w-12 opacity-60" />
          <h2 className="mt-4 text-base font-semibold text-ink">No plays in this period</h2>
          <p className="mt-1.5 max-w-[34ch] text-sm leading-relaxed text-ink-secondary">
            OMO Wrapped only uses listening history recorded on this device. Nothing is fabricated. Play a few tracks,
            then check this range again.
          </p>
        </div>
      ) : (
        <>
          <div className="mx-auto w-full max-w-[400px]">
            <div className="relative aspect-[9/15] w-full overflow-hidden rounded-xl border border-line bg-bg shadow-2xl">
              <WrappedPage
                stats={stats}
                rangeLabel={rangeLabel}
                page={page}
                theme={palette}
                playlistsCount={playlistsCount}
              />
            </div>

            <div className="mt-4 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => goToPage(page - 1)}
                disabled={page === 0}
                aria-label="Previous Wrapped page"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-line bg-glass text-ink transition-colors hover:bg-ink/10 disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
              >
                <Icon icon={faChevronLeft} className="h-4 w-4" />
              </button>
              <div className="flex flex-1 items-center justify-center gap-1.5">
                {Array.from({ length: PAGE_COUNT }).map((_, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => goToPage(index)}
                    aria-label={`Go to page ${index + 1}`}
                    aria-current={index === page ? "page" : undefined}
                    className={cn(
                      "h-2 rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40",
                      index === page ? "w-6 bg-ink" : "w-2 bg-ink/25",
                    )}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => goToPage(page + 1)}
                disabled={page === PAGE_COUNT - 1}
                aria-label="Next Wrapped page"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-line bg-glass text-ink transition-colors hover:bg-ink/10 disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
              >
                <Icon icon={faChevronRight} className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                onClick={() => void exportImages()}
                disabled={exporting}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-ink px-5 text-sm font-medium text-bg transition-opacity hover:opacity-90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
              >
                <Icon icon={exporting ? faSpinner : faDownload} className={cn("h-4 w-4", exporting && "animate-spin")} />
                {exporting ? "Rendering pages" : "Export all 8 pages as images"}
              </button>
              {shareSupported && exportedBlobs.length > 0 ? (
                <button
                  type="button"
                  onClick={() => void shareImages()}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-line bg-glass px-5 text-sm font-medium text-ink transition-colors hover:bg-ink/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
                >
                  <Icon icon={faShareNodes} className="h-3.5 w-3.5" />
                  Share images
                </button>
              ) : null}
              {savedPaths.length > 0 ? (
                <p className="px-2 text-center text-[11px] leading-relaxed text-ink-tertiary">
                  Saved {savedPaths.length} images to this device and to OMO app storage. OMO branding is included on every page.
                </p>
              ) : (
                <p className="px-2 text-center text-[11px] leading-relaxed text-ink-tertiary">
                  Export renders each page at 1080 × 1800 PNG. Images are saved on this device and shared through the
                  platform share sheet when available.
                </p>
              )}
              {stats.weekRecaps.length > 0 || stats.monthRecaps.length > 0 ? (
                <div className="glass mt-4 rounded-xl p-4">
                  <h3 className="text-sm font-semibold text-ink">Recap history</h3>
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <div>
                      <p className="mb-1.5 text-[11px] uppercase tracking-[0.12em] text-ink-tertiary">Recent weeks</p>
                      <ul className="space-y-1.5">
                        {stats.weekRecaps.slice(0, 4).map((item) => (
                          <li key={item.label} className="text-xs leading-relaxed text-ink-secondary">
                            <span className="block font-medium text-ink">{item.label}</span>
                            {item.playCount} plays · {formatLongDuration(item.listeningMs)}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="mb-1.5 text-[11px] uppercase tracking-[0.12em] text-ink-tertiary">Recent months</p>
                      <ul className="space-y-1.5">
                        {stats.monthRecaps.slice(0, 4).map((item) => (
                          <li key={item.label} className="text-xs leading-relaxed text-ink-secondary">
                            <span className="block font-medium text-ink">{item.label}</span>
                            {item.playCount} plays · {formatLongDuration(item.listeningMs)}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          <div
            ref={stageRef}
            aria-hidden="true"
            style={{
              position: "fixed",
              left: "-2000px",
              top: 0,
              width: 360,
              pointerEvents: "none",
              opacity: 0.01,
            }}
          >
            {Array.from({ length: PAGE_COUNT }).map((_, index) => (
              <div
                key={index}
                ref={(element) => {
                  exportRefs.current[index] = element;
                }}
                style={{ width: 360, height: 600, marginBottom: 12 }}
              >
                <WrappedPage
                  stats={stats}
                  rangeLabel={rangeLabel}
                  page={index}
                  theme={palette}
                  playlistsCount={playlistsCount}
                />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
