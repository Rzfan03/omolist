"use client";

import {
  faChevronRight,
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
  Avatar,
  ConfirmDialog,
  EmptyState,
  GlassButton,
  GlassCard,
  GlassList,
  IconButton,
  MediaArtwork,
  ScreenHeader,
  SectionHeader,
  Sheet,
  TextInput,
} from "@/components/ui";
import { bridge } from "@/lib/bridge";
import { Icon } from "@/lib/icons";
import { useAppStore } from "@/lib/store";
import type { Song } from "@/lib/types";
import { cn, formatDateTime, formatDuration, safeError } from "@/lib/utils";

type LibraryTab = "liked" | "playlists" | "local" | "history";

export function LibraryScreen() {
  const profile = useAppStore((state) => state.profile);
  const liked = useAppStore((state) => state.liked);
  const playlists = useAppStore((state) => state.playlists);
  const localSongs = useAppStore((state) => state.localSongs);
  const history = useAppStore((state) => state.history);
  const navigate = useAppStore((state) => state.navigate);
  const switchTab = useAppStore((state) => state.switchTab);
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

  const recentSongs = useMemo(() => {
    const seen = new Set<string>();
    const songs: Song[] = [];
    for (const entry of history) {
      if (!seen.has(entry.song.id)) {
        seen.add(entry.song.id);
        songs.push(entry.song);
        if (songs.length >= 6) {
          break;
        }
      }
    }
    return songs;
  }, [history]);

  const totalLikedMs = useMemo(() => liked.reduce((total, song) => total + (song.durationMs || 0), 0), [liked]);

  const sectionRows: Array<{
    id: LibraryTab;
    label: string;
    count: number;
    icon: Parameters<typeof Icon>[0]["icon"];
  }> = [
    { id: "liked", label: "Liked Songs", count: liked.length, icon: faHeart },
    { id: "playlists", label: "Playlists", count: playlists.length, icon: faListUl },
    { id: "local", label: "Local Music", count: localSongs.length, icon: faFileAudio },
    { id: "history", label: "History", count: history.length, icon: faClockRotateLeft },
  ];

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
      <ScreenHeader
        title="Library"
        action={
          <>
            <IconButton icon={faPlus} label="New playlist" onClick={() => setCreateOpen(true)} />
            <button
              type="button"
              onClick={() => switchTab({ name: "profile" })}
              aria-label="Open profile"
              title="Profile"
              className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
            >
              <Avatar
                name={profile?.displayName || profile?.username || "Profile"}
                path={profile?.avatarUri}
                className="h-11 w-11 text-sm"
              />
            </button>
          </>
        }
      />

      <GlassList className="mb-5">
        {sectionRows.map((row) => {
          const selected = tab === row.id;
          return (
            <button
              key={row.id}
              type="button"
              aria-pressed={selected}
              onClick={() => setTab(row.id)}
              className={cn(
                "flex min-h-[52px] w-full items-center gap-3 px-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50",
                selected ? "bg-ink/10" : "hover:bg-ink/5",
              )}
            >
              <Icon
                icon={row.icon}
                className={cn("h-4 w-4 shrink-0", selected ? "text-ink" : "text-ink-secondary")}
              />
              <span className="flex-1 text-[15px] font-semibold text-ink">{row.label}</span>
              <span className="text-xs tabular-nums text-ink-tertiary">{row.count}</span>
              <Icon icon={faChevronRight} className="h-3.5 w-3.5 shrink-0 text-ink-tertiary" />
            </button>
          );
        })}
      </GlassList>

      <section className="mb-6">
        <SectionHeader
          title="Recently Played"
          action={
            history.length > 0 ? (
              <button
                type="button"
                onClick={() => navigate({ name: "history" })}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-full px-2 text-xs font-medium text-ink-secondary hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
              >
                See all
                <Icon icon={faChevronRight} className="h-3 w-3" />
              </button>
            ) : undefined
          }
        />
        {recentSongs.length > 0 ? (
          <div className="omo-scroll -mx-4 flex gap-3 overflow-x-auto px-4 pb-2">
            {recentSongs.map((song, index) => (
              <button
                key={song.id}
                type="button"
                onClick={() => playContext(recentSongs, index)}
                className="group relative h-40 w-40 shrink-0 overflow-hidden rounded-[20px] border border-line text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
                aria-label={`Play ${song.title} by ${song.artist}`}
              >
                <MediaArtwork
                  path={song.artworkUrl}
                  alt={song.title}
                  className="h-full w-full rounded-none border-0"
                />
                <span
                  className="pointer-events-none absolute inset-x-0 bottom-0 block h-24 bg-gradient-to-t from-black/85 via-black/35 to-transparent"
                  aria-hidden="true"
                />
                <span className="pointer-events-none absolute inset-x-3 bottom-3 block">
                  <span className="block truncate text-sm font-semibold text-white">{song.title}</span>
                  <span className="mt-0.5 block truncate text-[11px] text-white/80">{song.artist}</span>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="glass rounded-[18px] px-4 py-3.5 text-sm leading-relaxed text-ink-secondary">
            Tracks you play will appear here as large tiles for quick access.
          </p>
        )}
      </section>

      {tab === "liked" ? (
        liked.length === 0 ? (
          <EmptyState
            icon={faHeart}
            title="No liked songs yet"
            description="Tap the heart on any song to keep it here for quick listening."
            action={
              <GlassButton size="sm" variant="secondary" onClick={() => switchTab({ name: "search" })}>
                Find music
              </GlassButton>
            }
          />
        ) : (
          <div className="space-y-3">
            <GlassCard className="flex items-center justify-between gap-3 px-4 py-3.5">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink">
                  {liked.length} {liked.length === 1 ? "liked song" : "liked songs"}
                </p>
                <p className="mt-0.5 text-xs text-ink-tertiary">{formatDuration(totalLikedMs)} total</p>
              </div>
              <div className="flex shrink-0 gap-2">
                <GlassButton size="sm" onClick={() => playLiked(0)}>
                  Play
                </GlassButton>
                <GlassButton
                  size="sm"
                  variant="secondary"
                  aria-label="Shuffle liked songs"
                  title="Shuffle liked songs"
                  onClick={() => {
                    playContext(liked, 0);
                    shuffleQueue();
                  }}
                >
                  <Icon icon={faShuffle} className="h-3.5 w-3.5" />
                </GlassButton>
              </div>
            </GlassCard>
            <GlassList className="px-1 py-1">
              {liked.map((song, index) => (
                <SongRow key={song.id} song={song} index={index} onPlay={() => playLiked(index)} />
              ))}
            </GlassList>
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
            <div className="grid grid-cols-2 gap-x-3 gap-y-5">
              {visiblePlaylists.map((playlist) => (
                <button
                  key={playlist.id}
                  type="button"
                  onClick={() => navigate({ name: "playlist", id: playlist.id })}
                  className="group text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50 rounded-large"
                >
                  <PlaylistCover
                    title={playlist.name}
                    artworkUrl={playlist.artworkUri}
                    className="w-full transition-transform duration-200 group-active:scale-[0.98]"
                  />
                  <div className="mt-2 flex items-start gap-1.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">{playlist.name}</p>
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
          <div className="space-y-3">
            <GlassCard className="flex items-center justify-between gap-3 px-4 py-3.5">
              <div>
                <p className="text-sm font-semibold text-ink">
                  {localSongs.length} local {localSongs.length === 1 ? "track" : "tracks"}
                </p>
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
            <GlassList className="px-1 py-1">
              {localSongs.map((song, index) => (
                <SongRow key={song.id} song={song} index={index} onPlay={() => playContext(localSongs, index)} />
              ))}
            </GlassList>
          </div>
        )
      ) : null}

      {tab === "history" ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[13px] text-ink-secondary">
              {history.length > 0
                ? `${history.length} recent ${history.length === 1 ? "play" : "plays"}`
                : "No listening history"}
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
            <GlassList className="px-1 py-1">
              {history.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => playContext([entry.song], 0)}
                  className="flex min-h-[64px] w-full items-center gap-3 rounded-medium px-2 py-1.5 text-left transition-colors hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
                >
                  <MediaArtwork path={entry.song.artworkUrl} alt={entry.song.title} className="h-11 w-11 rounded-[12px]" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">{entry.song.title}</span>
                    <span className="mt-0.5 block truncate text-xs text-ink-secondary">{entry.song.artist}</span>
                  </span>
                  <span className="shrink-0 text-right text-[11px] leading-relaxed text-ink-tertiary">
                    <span className="block">{formatDateTime(entry.playedAt)}</span>
                    <span className="block">
                      {entry.playbackCompleted ? "Completed" : `${formatDuration(entry.durationPlayedMs)} played`}
                    </span>
                  </span>
                </button>
              ))}
            </GlassList>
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
