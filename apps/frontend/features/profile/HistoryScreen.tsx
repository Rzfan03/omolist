"use client";

import { faArrowLeft, faClockRotateLeft, faTrash } from "@fortawesome/free-solid-svg-icons";
import { useMemo, useState } from "react";
import {
  ConfirmDialog,
  EmptyState,
  GlassButton,
  IconButton,
  MediaArtwork,
} from "@/components/ui";
import { bridge } from "@/lib/bridge";
import { Icon } from "@/lib/icons";
import { useAppStore } from "@/lib/store";
import { formatDateTime, formatDuration, safeError } from "@/lib/utils";

export function HistoryScreen() {
  const history = useAppStore((state) => state.history);
  const refreshLibrary = useAppStore((state) => state.refreshLibrary);
  const playContext = useAppStore((state) => state.playContext);
  const pushToast = useAppStore((state) => state.pushToast);
  const back = useAppStore((state) => state.back);
  const [clearOpen, setClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);

  const totalMs = useMemo(
    () => history.reduce((total, entry) => total + (entry.durationPlayedMs || 0), 0),
    [history],
  );

  async function handleClear() {
    setClearing(true);
    try {
      await bridge.libraryClearHistory();
      await refreshLibrary();
      pushToast("Listening history cleared");
      setClearOpen(false);
    } catch (error) {
      pushToast(safeError(error), "error");
    } finally {
      setClearing(false);
    }
  }

  return (
    <div className="px-4 pb-6">
      <div className="mb-4 flex items-center gap-2">
        <IconButton icon={faArrowLeft} label="Back" onClick={back} />
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold tracking-[-0.01em] text-ink">Listening history</h1>
          <p className="text-xs text-ink-tertiary">
            {history.length} plays · {formatDuration(totalMs)} listened
          </p>
        </div>
        {history.length > 0 ? (
          <GlassButton size="sm" variant="secondary" onClick={() => setClearOpen(true)}>
            <Icon icon={faTrash} className="h-3.5 w-3.5" />
            Clear
          </GlassButton>
        ) : null}
      </div>

      {history.length === 0 ? (
        <EmptyState
          icon={faClockRotateLeft}
          title="No listening history"
          description="Recorded plays appear here and power OMO Wrapped. You can disable history recording in Settings."
        />
      ) : (
        <div className="space-y-1">
          {history.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => playContext([entry.song], 0)}
              className="flex min-h-[64px] w-full items-center gap-3 rounded-medium px-1.5 py-1 text-left transition-colors hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
            >
              <MediaArtwork path={entry.song.artworkUrl} alt={entry.song.title} className="h-11 w-11" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-ink">{entry.song.title}</span>
                <span className="mt-0.5 block truncate text-xs text-ink-tertiary">{entry.song.artist}</span>
              </span>
              <span className="shrink-0 text-right text-[11px] leading-relaxed text-ink-tertiary">
                <span className="block">{formatDateTime(entry.playedAt)}</span>
                <span className="block">
                  {entry.playbackCompleted ? "Completed" : `${formatDuration(entry.durationPlayedMs)} played`}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={clearOpen}
        title="Clear listening history?"
        message="This removes all recorded plays from OMO Wrapped and history on this device. This cannot be undone."
        confirmLabel="Clear history"
        loading={clearing}
        onConfirm={() => void handleClear()}
        onCancel={() => setClearOpen(false)}
      />
    </div>
  );
}
