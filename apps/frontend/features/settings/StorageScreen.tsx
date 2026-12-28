"use client";

import {
  faArrowLeft,
  faBroom,
  faDatabase,
  faFileAudio,
  faImage,
  faRotateRight,
} from "@fortawesome/free-solid-svg-icons";
import { useEffect, useState } from "react";
import { ConfirmDialog, ErrorState, GlassButton, GlassCard, IconButton, LoadingState } from "@/components/ui";
import { bridge } from "@/lib/bridge";
import { Icon } from "@/lib/icons";
import { useAppStore } from "@/lib/store";
import type { StorageSummary } from "@/lib/types";
import { formatBytes, safeError } from "@/lib/utils";

export function StorageScreen() {
  const back = useAppStore((state) => state.back);
  const pushToast = useAppStore((state) => state.pushToast);
  const navigate = useAppStore((state) => state.navigate);

  const [summary, setSummary] = useState<StorageSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [clearOpen, setClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    bridge
      .storageSummary()
      .then((result) => {
        if (!cancelled) {
          setSummary(result);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(safeError(err));
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [revision]);

  async function handleClearCache() {
    if (clearing) {
      return;
    }
    setClearing(true);
    try {
      const freed = await bridge.cacheClear();
      pushToast(freed > 0 ? `Cleared ${formatBytes(freed)} of cache` : "Cache was already empty");
      setClearOpen(false);
      setRevision((value) => value + 1);
    } catch (err) {
      pushToast(safeError(err), "error");
    } finally {
      setClearing(false);
    }
  }

  const rows = summary
    ? [
        { label: "Database", value: summary.databaseBytes, icon: faDatabase, note: "Profile, playlists, history, settings" },
        { label: "Media", value: summary.mediaBytes, icon: faImage, note: "Profile images, playlist covers, Wrapped exports" },
        { label: "Local music", value: summary.musicBytes, icon: faFileAudio, note: "Imported audio files stored inside OMO" },
        { label: "Cache", value: summary.cacheBytes, icon: faBroom, note: "Temporary artwork and cached metadata" },
      ]
    : [];

  return (
    <div className="px-4 pb-8">
      <div className="mb-4 flex items-center gap-2">
        <IconButton icon={faArrowLeft} label="Back" onClick={back} />
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold tracking-[-0.01em] text-ink">Storage</h1>
          <p className="text-xs text-ink-tertiary">App-private data on this device</p>
        </div>
        <IconButton icon={faRotateRight} label="Refresh storage usage" onClick={() => setRevision((value) => value + 1)} />
      </div>

      {loading && !summary ? (
        <LoadingState label="Reading storage" />
      ) : error ? (
        <ErrorState message={error} onRetry={() => setRevision((value) => value + 1)} />
      ) : summary ? (
        <>
          <GlassCard strong className="mb-4 p-4">
            <p className="text-xs uppercase tracking-[0.14em] text-ink-tertiary">Total OMO storage</p>
            <p className="mt-1.5 text-3xl font-semibold tracking-[-0.02em] tabular-nums text-ink">
              {formatBytes(summary.totalBytes)}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-ink-tertiary">
              Streaming audio is not stored. OMO keeps only local files you import and metadata for recent plays.
            </p>
          </GlassCard>

          <GlassCard className="mb-4 divide-y divide-line px-4 py-1">
            {rows.map((row) => (
              <div key={row.label} className="flex items-center gap-3 py-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-glass text-ink-secondary">
                  <Icon icon={row.icon} className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink">{row.label}</p>
                  <p className="mt-0.5 text-xs text-ink-tertiary">{row.note}</p>
                </div>
                <span className="shrink-0 text-sm font-medium tabular-nums text-ink">{formatBytes(row.value)}</span>
              </div>
            ))}
          </GlassCard>

          <div className="space-y-2.5">
            <GlassButton variant="secondary" className="w-full" onClick={() => setClearOpen(true)}>
              <Icon icon={faBroom} className="h-3.5 w-3.5" />
              Clear temporary cache
            </GlassButton>
            <GlassButton variant="secondary" className="w-full" onClick={() => navigate({ name: "localMusic" })}>
              <Icon icon={faFileAudio} className="h-3.5 w-3.5" />
              Manage local music
            </GlassButton>
          </div>
          <p className="mt-4 rounded-medium border border-line bg-glass px-3 py-2.5 text-[11px] leading-relaxed text-ink-tertiary">
            Clearing cache removes cached metadata and temporary files. It does not delete your profile, playlists,
            likes, history, local music files, or backups.
          </p>
        </>
      ) : null}

      <ConfirmDialog
        open={clearOpen}
        title="Clear temporary cache?"
        message="Cached metadata and temporary files will be removed. Profile, library, history, and local music stay intact."
        confirmLabel="Clear cache"
        loading={clearing}
        onConfirm={() => void handleClearCache()}
        onCancel={() => setClearOpen(false)}
      />
    </div>
  );
}
