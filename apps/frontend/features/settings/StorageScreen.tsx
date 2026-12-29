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
import { ConfirmDialog, ErrorState, GlassButton, GlassCard, IconButton, Page, Skeleton } from "@/components/ui";
import { bridge } from "@/lib/bridge";
import { Icon } from "@/lib/icons";
import { useAppStore } from "@/lib/store";
import type { StorageSummary } from "@/lib/types";
import { formatBytes, safeError } from "@/lib/utils";

function StorageSkeleton() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Reading storage</span>
      <div aria-hidden="true" className="glass-strong mb-4 rounded-large p-4">
        <Skeleton className="h-3 w-24 rounded-full" />
        <Skeleton className="mt-1.5 h-8 w-36 rounded-full" />
      </div>
      <div aria-hidden="true" className="glass mb-4 divide-y divide-line rounded-large px-4 py-1">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="flex items-center py-3">
            <Skeleton className="h-3.5 w-24 rounded-full" />
          </div>
        ))}
      </div>
      <div aria-hidden="true">
        <Skeleton className="h-12 w-full rounded-full" />
      </div>
    </div>
  );
}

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
        { label: "Database", value: summary.databaseBytes, icon: faDatabase },
        { label: "Media", value: summary.mediaBytes, icon: faImage },
        { label: "Local music", value: summary.musicBytes, icon: faFileAudio },
        { label: "Cache", value: summary.cacheBytes, icon: faBroom },
      ]
    : [];

  return (
    <Page width="narrow">
      <div className="mb-5 flex items-center gap-2">
        <IconButton icon={faArrowLeft} label="Back" onClick={back} />
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold tracking-[-0.01em] text-ink sm:text-2xl">Storage</h1>
        </div>
        <IconButton icon={faRotateRight} label="Refresh storage usage" onClick={() => setRevision((value) => value + 1)} />
      </div>

      {loading && !summary ? (
        <StorageSkeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={() => setRevision((value) => value + 1)} />
      ) : summary ? (
        <>
          <GlassCard strong className="mb-4 p-4">
            <p className="text-xs text-ink-tertiary">Total storage</p>
            <p className="mt-1.5 text-3xl font-semibold tracking-[-0.02em] tabular-nums text-ink">
              {formatBytes(summary.totalBytes)}
            </p>
          </GlassCard>

          <GlassCard className="mb-4 divide-y divide-line px-4 py-1">
            {rows.map((row) => (
              <div key={row.label} className="flex items-center gap-3 py-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full glass text-ink-secondary">
                  <Icon icon={row.icon} className="h-4 w-4" />
                </span>
                <p className="min-w-0 flex-1 text-sm font-medium text-ink">{row.label}</p>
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
        </>
      ) : null}

      <ConfirmDialog
        open={clearOpen}
        title="Clear temporary cache?"
        message="Removes cached metadata and temporary files. Profile, library, history, and local music stay."
        confirmLabel="Clear cache"
        loading={clearing}
        onConfirm={() => void handleClearCache()}
        onCancel={() => setClearOpen(false)}
      />
    </Page>
  );
}
