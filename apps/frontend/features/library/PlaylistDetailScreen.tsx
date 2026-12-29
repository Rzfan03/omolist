"use client";

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  faArrowLeft,
  faCamera,
  faGripVertical,
  faHeart as faHeartSolid,
  faListUl,
  faPen,
  faPlay,
  faShuffle,
  faTrash,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { faHeart } from "@fortawesome/free-regular-svg-icons";
import { useEffect, useRef, useState } from "react";
import {
  ConfirmDialog,
  EmptyState,
  ErrorState,
  GlassButton,
  IconButton,
  MediaArtwork,
  Page,
  Sheet,
  Skeleton,
  TextInput,
} from "@/components/ui";
import { bridge } from "@/lib/bridge";
import { Icon } from "@/lib/icons";
import { useAppStore } from "@/lib/store";
import type { PlaylistDetail, Song } from "@/lib/types";
import {
  cn,
  fileToDataUrl,
  formatDate,
  formatDuration,
  safeError,
  validateImageFile,
} from "@/lib/utils";

function SortablePlaylistRow({
  song,
  index,
  isCurrent,
  onPlay,
  onRemove,
}: {
  song: Song;
  index: number;
  isCurrent: boolean;
  onPlay: () => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `${index}`,
  });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 20 : undefined,
  };
  return (
    <li
      ref={setNodeRef}
      style={style}
      className={cn(
        "flex items-center gap-1 rounded-[16px] pr-1 transition-colors hover:bg-ink/5",
        isCurrent && "bg-ink/10",
        isDragging && "glass-strong shadow-2xl",
      )}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Drag to reorder ${song.title}`}
        className="flex h-12 w-10 shrink-0 cursor-grab touch-none items-center justify-center rounded-medium text-ink-tertiary hover:text-ink active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
      >
        <Icon icon={faGripVertical} className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={onPlay}
        className="flex min-h-[56px] min-w-0 flex-1 items-center gap-3 rounded-medium py-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
        aria-label={`Play ${song.title} by ${song.artist}`}
      >
        <span className="w-5 shrink-0 text-center text-xs tabular-nums text-ink-tertiary">{index + 1}</span>
        <MediaArtwork path={song.artworkUrl} alt={song.title} className="h-10 w-10" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-ink">{song.title}</span>
          <span className="block truncate text-xs text-ink-tertiary">{song.artist}</span>
        </span>
        <span className="shrink-0 pr-1 text-[11px] tabular-nums text-ink-tertiary">
          {formatDuration(song.durationMs)}
        </span>
      </button>
      <button
        type="button"
        aria-label={`Remove ${song.title} from playlist`}
        title="Remove from playlist"
        onClick={onRemove}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-tertiary transition-colors hover:bg-ink/10 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
      >
        <Icon icon={faTrash} className="h-3.5 w-3.5" />
      </button>
    </li>
  );
}

function PlaylistRowsSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="glass divide-y divide-line overflow-hidden rounded-[24px]" aria-hidden="true">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex min-h-[56px] items-center gap-3 px-3 py-1.5">
          <Skeleton className="h-10 w-10 shrink-0 rounded-[12px]" />
          <div className="min-w-0 flex-1">
            <Skeleton className="h-3.5 w-2/5 rounded-full" />
            <Skeleton className="mt-2 h-2.5 w-1/4 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function PlaylistDetailScreen({ playlistId }: { playlistId: number }) {
  const playContext = useAppStore((state) => state.playContext);
  const shuffleQueue = useAppStore((state) => state.shuffleQueue);
  const refreshLibrary = useAppStore((state) => state.refreshLibrary);
  const pushToast = useAppStore((state) => state.pushToast);
  const back = useAppStore((state) => state.back);
  const currentSongId = useAppStore((state) => state.queue[state.currentIndex]?.song.id ?? null);

  const [detail, setDetail] = useState<PlaylistDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  const [editOpen, setEditOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [pendingCover, setPendingCover] = useState<string | null>(null);
  const [coverChanged, setCoverChanged] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 140, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    bridge
      .libraryPlaylistDetail(playlistId)
      .then((result) => {
        if (cancelled) {
          return;
        }
        setDetail(result);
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
  }, [playlistId, revision]);

  async function reload() {
    setRevision((value) => value + 1);
    await refreshLibrary();
  }

  function openEdit() {
    if (!detail) {
      return;
    }
    setName(detail.playlist.name);
    setDescription(detail.playlist.description ?? "");
    setPendingCover(detail.playlist.artworkUri);
    setCoverChanged(false);
    setEditError(null);
    setEditOpen(true);
  }

  async function handleCoverFile(file: File | null) {
    if (!file) {
      return;
    }
    const validation = validateImageFile(file, "playlist");
    if (validation) {
      setEditError(validation);
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      const savedPath = await bridge.saveMedia("playlist", dataUrl);
      setPendingCover(savedPath);
      setCoverChanged(true);
      setEditError(null);
    } catch (err) {
      setEditError(safeError(err));
    }
  }

  async function handleSave() {
    if (!detail || saving) {
      return;
    }
    if (!name.trim()) {
      setEditError("Playlist name is required.");
      return;
    }
    if (name.trim().length > 80) {
      setEditError("Playlist name must be 80 characters or fewer.");
      return;
    }
    setSaving(true);
    setEditError(null);
    const ok = await useAppStore.getState().updatePlaylist({
      playlistId: detail.playlist.id,
      name: name.trim(),
      description: description.trim() || null,
      artworkUri: pendingCover,
      isFavorite: detail.playlist.isFavorite,
    });
    setSaving(false);
    if (ok) {
      setEditOpen(false);
      setCoverChanged(false);
      await reload();
    }
  }

  async function toggleFavorite() {
    if (!detail) {
      return;
    }
    const ok = await useAppStore.getState().updatePlaylist({
      playlistId: detail.playlist.id,
      name: detail.playlist.name,
      description: detail.playlist.description,
      artworkUri: detail.playlist.artworkUri,
      isFavorite: !detail.playlist.isFavorite,
    });
    if (ok) {
      await reload();
    }
  }

  async function handleDelete() {
    if (!detail || deleting) {
      return;
    }
    setDeleting(true);
    await useAppStore.getState().deletePlaylist(detail.playlist.id);
    setDeleting(false);
    setDeleteOpen(false);
  }

  async function handleRemove(song: Song, position: number) {
    if (!detail) {
      return;
    }
    try {
      await bridge.libraryRemoveFromPlaylist(detail.playlist.id, position);
      setDetail({
        playlist: { ...detail.playlist, trackCount: Math.max(0, detail.playlist.trackCount - 1) },
        songs: detail.songs.filter((_, index) => index !== position),
      });
      pushToast(`Removed ${song.title}`);
      await refreshLibrary();
      setRevision((value) => value + 1);
    } catch (err) {
      pushToast(safeError(err), "error");
    }
  }

  async function handleDragEnd(event: DragEndEvent) {
    if (!detail) {
      return;
    }
    const { active, over } = event;
    if (!over || active.id === over.id) {
      return;
    }
    const from = Number(active.id);
    const to = Number(over.id);
    if (!Number.isInteger(from) || !Number.isInteger(to) || from === to) {
      return;
    }
    const previous = detail.songs;
    const nextSongs = [...previous];
    const [moved] = nextSongs.splice(from, 1);
    nextSongs.splice(to, 0, moved);
    setDetail({ ...detail, songs: nextSongs });
    try {
      await bridge.libraryReorderPlaylist(detail.playlist.id, from, to);
      await refreshLibrary();
    } catch (err) {
      setDetail({ ...detail, songs: previous });
      pushToast(safeError(err), "error");
    }
  }

  if (loading) {
    return (
      <Page width="narrow">
        <span className="sr-only" role="status" aria-live="polite">
          Loading playlist
        </span>
        <div className="mb-4 flex items-center justify-between gap-2">
          <IconButton icon={faArrowLeft} label="Back" onClick={back} />
        </div>
        <div className="glass-strong mb-5 overflow-hidden rounded-[28px] p-4 sm:p-6" aria-hidden="true">
          <div className="flex items-center gap-4 sm:gap-6">
            <Skeleton className="h-28 w-28 shrink-0 rounded-[18px] sm:h-36 sm:w-36 sm:rounded-[24px] lg:h-40 lg:w-40" />
            <div className="min-w-0 flex-1">
              <Skeleton className="h-6 w-4/5 rounded-full sm:h-7 lg:h-8" />
              <Skeleton className="mt-2.5 h-3.5 w-3/5 rounded-full" />
            </div>
          </div>
        </div>
        <div className="mb-4 flex gap-2 sm:max-w-[360px]" aria-hidden="true">
          <Skeleton className="h-12 flex-1 rounded-full" />
        </div>
        <PlaylistRowsSkeleton rows={6} />
      </Page>
    );
  }

  if (error || !detail) {
    return (
      <Page width="narrow">
        <IconButton icon={faArrowLeft} label="Back" onClick={back} />
        <ErrorState
          className="mt-4"
          message={error ?? "This playlist no longer exists."}
          onRetry={() => setRevision((value) => value + 1)}
        />
      </Page>
    );
  }

  const { playlist, songs } = detail;

  return (
    <Page width="narrow">
      <div className="mb-4 flex items-center justify-between gap-2">
        <IconButton icon={faArrowLeft} label="Back" onClick={back} />
        <div className="flex items-center gap-2">
          <IconButton
            icon={playlist.isFavorite ? faHeartSolid : faHeart}
            label={playlist.isFavorite ? "Remove from favorite playlists" : "Mark playlist as favorite"}
            active={playlist.isFavorite}
            onClick={() => void toggleFavorite()}
          />
          <IconButton icon={faPen} label="Edit playlist" onClick={openEdit} />
          <IconButton icon={faTrash} label="Delete playlist" onClick={() => setDeleteOpen(true)} />
        </div>
      </div>

      <div className="glass-strong mb-5 overflow-hidden rounded-[28px] p-4 sm:p-6">
        <div className="flex items-center gap-4 sm:gap-6">
          <MediaArtwork
            path={playlist.artworkUri}
            alt={playlist.name}
            icon={faListUl}
            priority
            className="h-28 w-28 shrink-0 rounded-[18px] shadow-xl sm:h-36 sm:w-36 sm:rounded-[24px] lg:h-40 lg:w-40"
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-ink-tertiary">Playlist</p>
            <h1 className="mt-1 line-clamp-3 text-balance text-[24px] font-bold leading-[1.08] tracking-[-0.03em] text-ink sm:text-[30px] lg:text-[34px]">
              {playlist.name}
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-ink-tertiary sm:text-sm">
              {playlist.trackCount} {playlist.trackCount === 1 ? "track" : "tracks"} · Updated {formatDate(playlist.updatedAt)}
            </p>
          </div>
        </div>
      </div>

      {playlist.description ? (
        <p className="mb-4 whitespace-pre-line px-1 text-sm leading-relaxed text-ink-secondary">{playlist.description}</p>
      ) : null}

      {songs.length > 0 ? (
        <div className="mb-4 flex gap-2 sm:max-w-[360px]">
          <GlassButton className="flex-1" onClick={() => playContext(songs, 0)}>
            <Icon icon={faPlay} className="h-3.5 w-3.5" />
            Play
          </GlassButton>
          <GlassButton
            variant="secondary"
            onClick={() => {
              playContext(songs, 0);
              shuffleQueue();
            }}
          >
            <Icon icon={faShuffle} className="h-3.5 w-3.5" />
            Shuffle
          </GlassButton>
        </div>
      ) : null}

      {songs.length === 0 ? (
        <EmptyState icon={faListUl} title="This playlist is empty" />
      ) : (
        <>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={(event) => void handleDragEnd(event)}>
            <SortableContext items={songs.map((_, index) => `${index}`)} strategy={verticalListSortingStrategy}>
              <ul className="glass space-y-0.5 rounded-[24px] p-1.5">
                {songs.map((song, index) => (
                  <SortablePlaylistRow
                    key={`${song.id}-${index}`}
                    song={song}
                    index={index}
                    isCurrent={currentSongId === song.id}
                    onPlay={() => playContext(songs, index)}
                    onRemove={() => void handleRemove(song, index)}
                  />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
          <p className="mt-4 pb-2 text-center text-[11px] leading-relaxed text-ink-tertiary">
            Drag to reorder. Saved to this device.
          </p>
        </>
      )}

      <Sheet open={editOpen} onClose={() => !saving && setEditOpen(false)} title="Edit playlist">
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <MediaArtwork path={pendingCover} alt="Playlist cover" icon={faListUl} className="h-20 w-20 rounded-large" />
            <div className="flex flex-1 flex-col gap-2">
              <GlassButton variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()}>
                <Icon icon={faCamera} className="h-3.5 w-3.5" />
                {pendingCover ? "Change cover" : "Choose cover"}
              </GlassButton>
              {pendingCover ? (
                <GlassButton
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setPendingCover(null);
                    setCoverChanged(true);
                  }}
                >
                  <Icon icon={faXmark} className="h-3.5 w-3.5" />
                  Remove cover
                </GlassButton>
              ) : null}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                event.target.value = "";
                void handleCoverFile(file);
              }}
            />
          </div>
          <TextInput
            label="Name"
            value={name}
            maxLength={80}
            error={editError}
            onChange={(event) => {
              setName(event.target.value);
              if (editError) {
                setEditError(null);
              }
            }}
          />
          <TextInput
            label="Description"
            value={description}
            multiline
            rows={4}
            maxLength={500}
            placeholder="Optional description"
            onChange={(event) => setDescription(event.target.value)}
          />
          <GlassButton className="w-full" onClick={() => void handleSave()} loading={saving}>
            Save changes
          </GlassButton>
        </div>
      </Sheet>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete playlist?"
        message={`"${playlist.name}" will be removed from this device. Songs stay in your library and history.`}
        confirmLabel="Delete playlist"
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteOpen(false)}
      />
    </Page>
  );
}
