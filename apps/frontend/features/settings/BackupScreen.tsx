"use client";

import {
  faArrowLeft,
  faCircleInfo,
  faDownload,
  faFileArrowUp,
  faRotateLeft,
} from "@fortawesome/free-solid-svg-icons";
import { useRef, useState } from "react";
import {
  ConfirmDialog,
  ErrorState,
  GlassButton,
  GlassCard,
  IconButton,
  LoadingState,
} from "@/components/ui";
import { bridge } from "@/lib/bridge";
import { Icon } from "@/lib/icons";
import { useAppStore } from "@/lib/store";
import type { BackupInfo } from "@/lib/types";
import { fileToText, formatDateTime, safeError } from "@/lib/utils";

export function BackupScreen() {
  const back = useAppStore((state) => state.back);
  const pushToast = useAppStore((state) => state.pushToast);
  const refreshAll = useAppStore((state) => state.refreshAll);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportSummary, setExportSummary] = useState<{ exportedAt: number; savedPath: string } | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const [reading, setReading] = useState(false);
  const [inspectError, setInspectError] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<{ payload: string; info: BackupInfo } | null>(null);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  async function handleExport() {
    if (exporting) {
      return;
    }
    setExporting(true);
    setExportError(null);
    try {
      const payload = await bridge.backupExport();
      const savedPath = await bridge.backupSave(payload);
      const blob = new Blob([payload], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `omo-backup-${Date.now()}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
      let exportedAt = Date.now();
      try {
        const parsed = JSON.parse(payload) as { exportedAt?: number };
        if (typeof parsed.exportedAt === "number") {
          exportedAt = parsed.exportedAt;
        }
      } catch {
        // Keep current time if parsing fails.
      }
      setExportSummary({ exportedAt, savedPath });
      pushToast("Backup exported");
    } catch (err) {
      setExportError(safeError(err));
    } finally {
      setExporting(false);
    }
  }

  async function handleFile(file: File | null) {
    if (!file) {
      return;
    }
    if (file.size > 80 * 1024 * 1024) {
      setInspectError("Backup files must be 80 MB or smaller.");
      return;
    }
    setReading(true);
    setInspectError(null);
    setPendingImport(null);
    setImportError(null);
    try {
      const payload = await fileToText(file);
      const info = await bridge.backupInspect(payload);
      setPendingImport({ payload, info });
    } catch (err) {
      setInspectError(safeError(err));
    } finally {
      setReading(false);
    }
  }

  async function handleConfirmImport() {
    if (!pendingImport || importing) {
      return;
    }
    setImporting(true);
    setImportError(null);
    try {
      const summary = await bridge.backupImport(pendingImport.payload, true);
      await refreshAll();
      setPendingImport(null);
      pushToast(
        `Restored profile: ${summary.profileRestored ? "yes" : "no"} · ${summary.playlistsRestored} playlists · ${summary.favoritesRestored} likes · ${summary.historyRestored} history entries`,
      );
    } catch (err) {
      setImportError(safeError(err));
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="px-4 pb-8">
      <div className="mb-4 flex items-center gap-2">
        <IconButton icon={faArrowLeft} label="Back" onClick={back} />
        <div>
          <h1 className="text-xl font-semibold tracking-[-0.01em] text-ink">Backup and restore</h1>
          <p className="text-xs text-ink-tertiary">Versioned JSON, validated before restore</p>
        </div>
      </div>

      <GlassCard strong className="mb-4 p-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-large border border-line bg-glass text-ink">
            <Icon icon={faDownload} className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-ink">Export a backup</h2>
            <p className="mt-1 text-xs leading-relaxed text-ink-tertiary">
              Includes your local profile, avatar and banner images, playlists with track order, liked songs, listening
              history, settings, queue, and search history. Imported audio files themselves are not included because
              they stay in local storage.
            </p>
            <GlassButton className="mt-3" loading={exporting} onClick={() => void handleExport()}>
              <Icon icon={faFileArrowUp} className="h-3.5 w-3.5" />
              Export backup file
            </GlassButton>
            {exportSummary ? (
              <div className="mt-3 rounded-medium border border-line bg-glass px-3 py-2.5 text-xs leading-relaxed text-ink-secondary">
                <p className="font-medium text-ink">Backup created · Schema v1</p>
                <p>Exported {formatDateTime(exportSummary.exportedAt)}</p>
                <p className="mt-1 break-all text-ink-tertiary">Copy stored at {exportSummary.savedPath}</p>
              </div>
            ) : null}
            {exportError ? <p className="mt-2 text-sm text-ink" role="alert">{exportError}</p> : null}
          </div>
        </div>
      </GlassCard>

      <GlassCard className="mb-4 p-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-large border border-line bg-glass text-ink">
            <Icon icon={faRotateLeft} className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-ink">Restore from backup</h2>
            <p className="mt-1 text-xs leading-relaxed text-ink-tertiary">
              Choose an OMO backup JSON file. OMO checks the schema version and structure first, then asks for
              confirmation before replacing local data.
            </p>
            <GlassButton variant="secondary" className="mt-3" loading={reading} onClick={() => fileInputRef.current?.click()}>
              Choose backup file
            </GlassButton>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                event.target.value = "";
                void handleFile(file);
              }}
            />
            {reading ? <div className="mt-3"><LoadingState label="Checking backup" /></div> : null}
            {inspectError ? <div className="mt-3"><ErrorState message={inspectError} /></div> : null}
            {pendingImport ? (
              <div className="mt-3 rounded-medium border border-line bg-glass px-3 py-2.5 text-xs leading-relaxed text-ink-secondary">
                <p className="font-medium text-ink">Backup is valid</p>
                <p>Schema version {pendingImport.info.schemaVersion}</p>
                <p>Exported {formatDateTime(pendingImport.info.exportedAt)}</p>
                <p className="mt-1 text-ink-tertiary">Confirm below to replace local data with this backup.</p>
              </div>
            ) : null}
            {importError ? <p className="mt-2 text-sm text-ink" role="alert">{importError}</p> : null}
          </div>
        </div>
      </GlassCard>

      <p className="flex items-start gap-2 rounded-medium border border-line bg-glass px-3 py-2.5 text-[11px] leading-relaxed text-ink-tertiary">
        <Icon icon={faCircleInfo} className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Backups contain your profile and listening history in plain JSON. Store them somewhere you trust. Restoring
        overwrites the current profile, library, history, settings, and queue on this device.
      </p>

      <ConfirmDialog
        open={Boolean(pendingImport)}
        title="Replace local data with this backup?"
        message={`This overwrites your current profile, playlists, liked songs, history, settings, and queue with the backup from ${formatDateTime(pendingImport?.info.exportedAt ?? 0)}. Local audio files that are not in the backup are removed. This cannot be undone.`}
        confirmLabel="Restore backup"
        loading={importing}
        onConfirm={() => void handleConfirmImport()}
        onCancel={() => setPendingImport(null)}
      />
    </div>
  );
}
