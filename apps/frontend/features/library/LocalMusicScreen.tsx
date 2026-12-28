"use client";

import { faArrowLeft, faFileAudio, faTrash, faUpload } from "@fortawesome/free-solid-svg-icons";
import { useRef, useState } from "react";
import { ConfirmDialog, EmptyState, GlassButton, GlassCard, IconButton, MediaArtwork, Page } from "@/components/ui";
import { Icon } from "@/lib/icons";
import { useAppStore } from "@/lib/store";
import { formatDuration } from "@/lib/utils";

export function LocalMusicScreen() {
  const localSongs = useAppStore((state) => state.localSongs);
  const importLocalFile = useAppStore((state) => state.importLocalFile);
  const removeLocalSong = useAppStore((state) => state.removeLocalSong);
  const playContext = useAppStore((state) => state.playContext);
  const capabilities = useAppStore((state) => state.capabilities);
  const back = useAppStore((state) => state.back);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number; name: string } | null>(null);
  const [removeTarget, setRemoveTarget] = useState<{ id: string; title: string } | null>(null);
  const [removing, setRemoving] = useState(false);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0 || importing) {
      return;
    }
    const list = Array.from(files);
    setImporting(true);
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
      useAppStore.getState().pushToast(
        successCount === list.length
          ? `Imported ${successCount} ${successCount === 1 ? "file" : "files"}`
          : `Imported ${successCount} of ${list.length} files`,
      );
    }
  }

  async function handleRemove() {
    if (!removeTarget || removing) {
      return;
    }
    setRemoving(true);
    await removeLocalSong(removeTarget.id);
    setRemoving(false);
    setRemoveTarget(null);
  }

  return (
    <Page width="narrow">
      <div className="mb-4 flex items-center gap-2">
        <IconButton icon={faArrowLeft} label="Back" onClick={back} />
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold tracking-[-0.01em] text-ink">Local music</h1>
        </div>
      </div>

      <GlassCard strong className="mb-4 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-large glass text-ink">
            <Icon icon={faFileAudio} className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-ink">Import from this device</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-tertiary">
              MP3, M4A, FLAC, WAV, and OGG when supported. Max 200 MB per file. Copied into private app storage.
            </p>
            <GlassButton
              className="mt-3"
              loading={importing}
              onClick={() => inputRef.current?.click()}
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
                    className="h-full rounded-full bg-ink transition-[width] duration-300"
                    style={{ width: `${Math.round((progress.current / progress.total) * 100)}%` }}
                  />
                </div>
              </div>
            ) : null}
          </div>
        </div>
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
      </GlassCard>

      {capabilities && !capabilities.equalizer ? (
        <p className="mb-4 rounded-medium glass px-3 py-2.5 text-[11px] leading-relaxed text-ink-tertiary">
          Equalizer and visualizer are unavailable on this device.
        </p>
      ) : (
        <p className="mb-4 rounded-medium glass px-3 py-2.5 text-[11px] leading-relaxed text-ink-tertiary">
          Audio effects apply to local files only.
        </p>
      )}

      {localSongs.length === 0 ? (
        <EmptyState icon={faFileAudio} title="No local tracks" />
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 px-1">
            <p className="text-xs text-ink-tertiary">
              {localSongs.length} {localSongs.length === 1 ? "track" : "tracks"}
            </p>
            <GlassButton size="sm" onClick={() => playContext(localSongs, 0)}>
              Play all
            </GlassButton>
          </div>
          <ul className="glass space-y-0.5 rounded-large p-1.5">
            {localSongs.map((song, index) => (
              <li
                key={song.id}
                className="flex items-center gap-1 rounded-[16px] pr-1 transition-colors hover:bg-ink/5"
              >
                <button
                  type="button"
                  onClick={() => playContext(localSongs, index)}
                  className="flex min-h-[60px] min-w-0 flex-1 items-center gap-3 rounded-medium px-2 py-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
                  aria-label={`Play ${song.title} by ${song.artist}`}
                >
                  <MediaArtwork path={song.artworkUrl} alt={song.title} className="h-11 w-11" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-ink">{song.title}</span>
                    <span className="block truncate text-xs text-ink-tertiary">
                      {song.artist}
                      {song.album ? ` · ${song.album}` : ""}
                    </span>
                  </span>
                  <span className="shrink-0 text-[11px] tabular-nums text-ink-tertiary">
                    {formatDuration(song.durationMs)}
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${song.title} from local music`}
                  onClick={() => setRemoveTarget({ id: song.id, title: song.title })}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-tertiary transition-colors hover:bg-ink/10 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
                >
                  <Icon icon={faTrash} className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(removeTarget)}
        title="Remove local track?"
        message={`"${removeTarget?.title ?? ""}" will be removed from OMO storage and its file deleted from this app. The original file outside OMO is not affected.`}
        confirmLabel="Remove track"
        loading={removing}
        onConfirm={() => void handleRemove()}
        onCancel={() => setRemoveTarget(null)}
      />
    </Page>
  );
}
