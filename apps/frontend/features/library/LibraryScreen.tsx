"use client";

import {
  faClockRotateLeft,
  faFileAudio,
  faHeart,
  faListUl,
  faPlus,
  faShuffle,
  faTrash,
} from "@fortawesome/free-solid-svg-icons";
import { faHeart as faHeartRegular } from "@fortawesome/free-regular-svg-icons";
import { useMemo, useState } from "react";
import { PlaylistCover } from "@/components/cards";
import { SongRow } from "@/components/SongRow";
import {
  ConfirmDialog,
  EmptyState,
  GlassButton,
  GlassCard,
  MediaArtwork,
  Sheet,
  TextInput,
} from "@/components/ui";
import { bridge } from "@/lib/bridge";
import { Icon } from "@/lib/icons";
import { useAppStore } from "@/lib/store";
import { cn, formatDateTime, formatDuration, safeError } from "@/lib/utils";

type LibraryTab = "liked" | "playlists" | "local" | "history";

const TABS: Array<{ id: LibraryTab; label: string }> = [
  { id: "liked", label: "Liked" },
  { id: "playlists", label: "Playlists" },
  { id: "local", label: "Local" },
  { id: "history", label: "History" },
];

export function LibraryScreen() {
  const liked = useAppStore((state) => state.liked);
  const playlists = useAppStore((state) => state.playlists);
  const localSongs = useAppStore((state) => state.localSongs);
  const history = useAppStore((state) => state.history);
  const navigate = useAppStore((state) => state.navigate);
  const playContext = useAppStore((state) => state.playContext);
  const shuffleQueue = useAppStore((state) => state.shuffleQueue);
  const createPlaylist = useAppStore((state) => state.createPlaylist);
  const refreshLibrary = useAppStore((state) => state.refreshLibrary);
  const pushToast = useAppStore((state) => state.pushToast);

  const [tab, setTab] = useState<LibraryTab>("liked");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [clearHistoryOpen, setClearHistoryOpen] = useState(false);
  const [clearing, setClearing] = useState(false);

  const visiblePlaylists = useMemo(
    () => (favoritesOnly ? playlists.filter((item) => item.isFavorite) : playlists),
    [playlists, favoritesOnly],
  );

  const totalLikedMs = useMemo(() => liked.reduce((total, song) => total + (song.durationMs || 0), 0), [liked]);

  async function handleCreate() {
    if (creating) {
      return;
    }
    if (!name.trim()) {
      setNameError("Playlist name is required.");
      return;
    }
    if (name.trim().length > 80) {
      setNameError("Playlist name must be 80 characters or fewer.");
      return;
    }
    setCreating(true);
    const playlist = await createPlaylist(name.trim(), description.trim() || null);
    setCreating(false);
    if (playlist) {
      setName("");
      setDescription("");
      setNameError(null);
      setCreateOpen(false);
      navigate({ name: "playlist", id: playlist.id });
    }
  }

  async function handleClearHistory() {
    setClearing(true);
    try {
      await bridge.libraryClearHistory();
      await refreshLibrary();
      pushToast("Listening history cleared");
      setClearHistoryOpen(false);
    } catch (error) {
      pushToast(safeError(error), "error");
    } finally {
      setClearing(false);
    }
  }

  function playLiked(startIndex: number) {
    playContext(liked, startIndex);
  }

  return (
    <div className="px-4 pb-4">
      <div className="mb-4 mt-1 flex items-end justify-between gap-3">
        <div>
          <p className="text-xs text-ink-tertiary">Saved on this device</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-[-0.02em] text-ink">Library</h1>
        </div>
        <GlassButton size="sm" onClick={() => setCreateOpen(true)}>
          <Icon icon={faPlus} className="h-3.5 w-3.5" />
          New playlist
        </GlassButton>
      </div>

      <div className="omo-scroll mb-4 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Library sections">
        {TABS.map((entry) => (
          <button
            key={entry.id}
            type="button"
            role="tab"
            aria-selected={tab === entry.id}
            onClick={() => setTab(entry.id)}
            className={cn(
              "min-h-[44px] shrink-0 rounded-full border px-4 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40",
              tab === entry.id
                ? "border-transparent bg-ink text-bg"
                : "border-line bg-glass text-ink hover:bg-ink/10",
            )}
          >
            {entry.label}
          </button>
        ))}
      </div>

      {tab === "liked" ? (
        liked.length === 0 ? (
          <EmptyState
            icon={faHeart}
            title="No liked songs yet"
            description="Tap the heart on any song to keep it here for quick listening."
            action={
              <GlassButton size="sm" variant="secondary" onClick={() => useAppStore.getState().switchTab({ name: "search" })}>
                Find music
              </GlassButton>
            }
          />
        ) : (
          <div className="space-y-4">
            <GlassCard className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink">{liked.length} liked songs</p>
                <p className="mt-0.5 text-xs text-ink-tertiary">{formatDuration(totalLikedMs)} total</p>
              </div>
              <div className="flex shrink-0 gap-2">
                <GlassButton size="sm" onClick={() => playLiked(0)}>
                  Play
                </GlassButton>
                <GlassButton
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    playContext(liked, 0);
                    shuffleQueue();
                  }}
                >
                  <Icon icon={faShuffle} className="h-3.5 w-3.5" />
                  Shuffle
                </GlassButton>
              </div>
            </GlassCard>
            <div className="space-y-0.5">
              {liked.map((song, index) => (
                <SongRow key={song.id} song={song} index={index} onPlay={() => playLiked(index)} />
              ))}
            </div>
          </div>
        )
      ) : null}

      {tab === "playlists" ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <GlassButton
              variant={favoritesOnly ? "primary" : "secondary"}
              size="sm"
              onClick={() => setFavoritesOnly((value) => !value)}
            >
              <Icon icon={favoritesOnly ? faHeart : faHeartRegular} className="h-3.5 w-3.5" />
              Favorites only
            </GlassButton>
            <GlassButton variant="secondary" size="sm" onClick={() => setCreateOpen(true)}>
              <Icon icon={faPlus} className="h-3.5 w-3.5" />
              New
            </GlassButton>
          </div>
          {visiblePlaylists.length === 0 ? (
            <EmptyState
              icon={faListUl}
              title={favoritesOnly ? "No favorite playlists" : "No playlists yet"}
              description={
                favoritesOnly
                  ? "Mark a playlist as a favorite from its detail page to filter it here."
                  : "Create a playlist and add songs from search, your library, or the player."
              }
              action={
                favoritesOnly ? null : (
                  <GlassButton size="sm" onClick={() => setCreateOpen(true)}>
                    Create playlist
                  </GlassButton>
                )
              }
            />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {visiblePlaylists.map((playlist) => (
                <button
                  key={playlist.id}
                  type="button"
                  onClick={() => navigate({ name: "playlist", id: playlist.id })}
                  className="group text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40 rounded-large"
                >
                  <PlaylistCover
                    title={playlist.name}
                    artworkUrl={playlist.artworkUri}
                    className="aspect-square w-full transition-transform duration-200 group-active:scale-[0.98]"
                  />
                  <div className="mt-2 flex items-start gap-1.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">{playlist.name}</p>
                      <p className="mt-0.5 text-xs text-ink-tertiary">
                        {playlist.trackCount} {playlist.trackCount === 1 ? "track" : "tracks"}
                      </p>
                    </div>
                    {playlist.isFavorite ? (
                      <Icon icon={faHeart} className="mt-0.5 h-3 w-3 shrink-0 text-ink-secondary" />
                    ) : null}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {tab === "local" ? (
        localSongs.length === 0 ? (
          <EmptyState
            icon={faFileAudio}
            title="No local music imported"
            description="Import audio files from this device to play them offline with equalizer support."
            action={
              <GlassButton size="sm" onClick={() => navigate({ name: "localMusic" })}>
                Import music
              </GlassButton>
            }
          />
        ) : (
          <div className="space-y-4">
            <GlassCard className="flex items-center justify-between gap-3 px-4 py-3">
              <div>
                <p className="text-sm font-medium text-ink">{localSongs.length} local tracks</p>
                <p className="mt-0.5 text-xs text-ink-tertiary">Stored inside OMO app storage</p>
              </div>
              <div className="flex shrink-0 gap-2">
                <GlassButton size="sm" onClick={() => playContext(localSongs, 0)}>
                  Play
                </GlassButton>
                <GlassButton size="sm" variant="secondary" onClick={() => navigate({ name: "localMusic" })}>
                  Manage
                </GlassButton>
              </div>
            </GlassCard>
            <div className="space-y-0.5">
              {localSongs.map((song, index) => (
                <SongRow key={song.id} song={song} index={index} onPlay={() => playContext(localSongs, index)} />
              ))}
            </div>
          </div>
        )
      ) : null}

      {tab === "history" ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-ink-tertiary">
              {history.length > 0 ? `${history.length} recent plays` : "No listening history"}
            </p>
            {history.length > 0 ? (
              <GlassButton variant="secondary" size="sm" onClick={() => setClearHistoryOpen(true)}>
                <Icon icon={faTrash} className="h-3.5 w-3.5" />
                Clear history
              </GlassButton>
            ) : null}
          </div>
          {history.length === 0 ? (
            <EmptyState
              icon={faClockRotateLeft}
              title="Nothing played yet"
              description="Tracks you listen to are recorded here and feed OMO Wrapped. You can turn history off in settings."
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
        </div>
      ) : null}

      <Sheet
        open={createOpen}
        onClose={() => {
          if (!creating) {
            setCreateOpen(false);
            setNameError(null);
          }
        }}
        title="New playlist"
      >
        <div className="space-y-4">
          <TextInput
            label="Name"
            value={name}
            maxLength={80}
            placeholder="Late night drive"
            error={nameError}
            onChange={(event) => {
              setName(event.target.value);
              if (nameError) {
                setNameError(null);
              }
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                void handleCreate();
              }
            }}
            autoFocus
          />
          <TextInput
            label="Description (optional)"
            value={description}
            multiline
            rows={3}
            maxLength={300}
            placeholder="What belongs in this playlist?"
            onChange={(event) => setDescription(event.target.value)}
          />
          <GlassButton className="w-full" onClick={() => void handleCreate()} loading={creating}>
            Create playlist
          </GlassButton>
        </div>
      </Sheet>

      <ConfirmDialog
        open={clearHistoryOpen}
        title="Clear listening history?"
        message="This removes all recorded plays from OMO Wrapped and history on this device. This cannot be undone."
        confirmLabel="Clear history"
        loading={clearing}
        onConfirm={() => void handleClearHistory()}
        onCancel={() => setClearHistoryOpen(false)}
      />
    </div>
  );
}
