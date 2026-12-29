"use client";

import { faCheck, faFileAudio, faUpload } from "@fortawesome/free-solid-svg-icons";
import { useRef, useState } from "react";
import { GlassButton, GlassCard } from "@/components/ui";
import { AuthShell } from "@/features/auth/AuthShell";
import { Icon } from "@/lib/icons";
import { useAppStore } from "@/lib/store";

export function LibraryStepScreen({
  onContinue,
  onBack,
}: {
  onContinue: () => void;
  onBack: () => void;
}) {
  const localSongs = useAppStore((state) => state.localSongs);
  const importLocalFile = useAppStore((state) => state.importLocalFile);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number; name: string } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0 || importing) {
      return;
    }
    const list = Array.from(files);
    setImporting(true);
    setImportError(null);
    let successCount = 0;
    try {
      for (let index = 0; index < list.length; index += 1) {
        const file = list[index];
        setProgress({ current: index + 1, total: list.length, name: file.name });
        const ok = await importLocalFile(file);
        if (ok) {
          successCount += 1;
        }
      }
    } finally {
      setImporting(false);
      setProgress(null);
      if (successCount < list.length) {
        setImportError(
          successCount === 0
            ? "No files were imported. Check the format and the 200 MB limit."
            : `${list.length - successCount} of ${list.length} files could not be imported.`,
        );
      }
    }
  }

  return (
    <AuthShell
      step={4}
      title="Bring your own files"
      subtitle="Add audio from this device now, or import it later from Library."
      onBack={onBack}
      media={
        <div className="glass-strong flex h-[170px] items-center justify-center overflow-hidden rounded-[28px]">
          <span className="glass flex h-20 w-20 items-center justify-center rounded-full text-ink">
            <Icon icon={faFileAudio} className="h-8 w-8" />
          </span>
        </div>
      }
    >
      <GlassCard className="p-4 sm:p-5">
        <p className="text-sm font-medium text-ink">Import audio files</p>
        <p className="mt-1 text-xs leading-relaxed text-ink-tertiary">
          MP3, M4A, FLAC, WAV, and OGG. Max 200 MB per file. Files are copied into app storage.
        </p>
        <GlassButton
          onClick={() => inputRef.current?.click()}
          loading={importing}
          className="mt-3 w-full"
        >
          <Icon icon={faUpload} className="h-3.5 w-3.5" />
          Choose audio files
        </GlassButton>
        {progress ? (
          <div className="mt-3 space-y-1.5" role="status" aria-live="polite">
            <div className="flex items-center justify-between gap-3 text-xs text-ink-secondary">
              <span>
                Importing {progress.current} of {progress.total}
              </span>
              <span className="min-w-0 truncate text-ink-tertiary">{progress.name}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-ink/10" aria-hidden="true">
              <div
                className="h-full rounded-full bg-ink transition-[width] duration-300 motion-reduce:transition-none"
                style={{ width: `${Math.round((progress.current / progress.total) * 100)}%` }}
              />
            </div>
          </div>
        ) : null}
        {importError ? (
          <p role="alert" className="mt-3 text-xs leading-relaxed text-ink">
            {importError}
          </p>
        ) : null}
        {localSongs.length > 0 ? (
          <p
            className="mt-4 flex items-center gap-2 border-t border-line pt-3 text-sm font-medium text-ink"
            role="status"
            aria-live="polite"
          >
            <Icon icon={faCheck} className="h-3.5 w-3.5 shrink-0" />
            {localSongs.length} {localSongs.length === 1 ? "track" : "tracks"} ready on this device
          </p>
        ) : null}
      </GlassCard>
      <input
        ref={inputRef}
        type="file"
        accept="audio/*,.mp3,.m4a,.flac,.wav,.ogg"
        multiple
        className="hidden"
        onChange={(event) => {
          const files = event.target.files;
          void handleFiles(files);
          event.target.value = "";
        }}
      />
      <div data-enter className="mt-auto pt-6">
        <GlassButton size="lg" onClick={onContinue} disabled={importing} className="w-full">
          Next: review setup
        </GlassButton>
      </div>
    </AuthShell>
  );
}
