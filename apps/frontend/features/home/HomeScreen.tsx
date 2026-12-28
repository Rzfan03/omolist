"use client";

import {
  faCompass,
  faFileAudio,
  faGripVertical,
  faMagnifyingGlass,
  faPause,
  faPlay,
  faSliders,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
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
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { CatalogCard } from "@/components/cards";
import { OmoMark } from "@/components/OmoMark";
import { SongRow } from "@/components/SongRow";
import {
  EmptyState,
  GlassButton,
  GlassCard,
  GlassList,
  IconButton,
  MediaArtwork,
  Page,
  ScreenHeader,
  SectionHeader,
  Sheet,
  Skeleton,
  SkeletonCards,
  SkeletonRows,
  Toggle,
} from "@/components/ui";
import { bridge } from "@/lib/bridge";
import { Icon } from "@/lib/icons";
import { selectCurrentSong, useAppStore } from "@/lib/store";
import type { CatalogItem, HomeSectionKey, ListeningHistoryEntry, Song } from "@/lib/types";
import { formatDuration, greeting, parseCatalogSong, safeError } from "@/lib/utils";

const RAIL_CLASS =
  "omo-scroll omo-rail -mx-4 flex gap-3.5 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8";

const SECTION_LABELS: Record<HomeSectionKey, string> = {
  recent: "Recently played",
  continue: "Continue listening",
  quick: "Quick picks",
  songs: "Recommended songs",
  albums: "Recommended albums",
  artists: "Recommended artists",
  added: "Recently added",
};

function HomeSectionRow({
  id,
  label,
  checked,
  onToggle,
}: {
  id: string;
  label: string;
  checked: boolean;
  onToggle: (checked: boolean) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 20 : undefined,
  };
  return (
    <li
      ref={setNodeRef}
      style={style}
      className={"glass rounded-medium px-2 py-1" + (isDragging ? " glass-strong shadow-2xl" : "")}
    >
      <div className="flex items-center gap-1">
        <div className="min-w-0 flex-1">
          <Toggle label={label} checked={checked} onChange={onToggle} />
        </div>
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Drag to reorder ${label}`}
          className="flex h-9 w-9 shrink-0 cursor-grab touch-none items-center justify-center rounded-medium text-ink-tertiary hover:text-ink active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
        >
          <Icon icon={faGripVertical} className="h-4 w-4" />
        </button>
      </div>
    </li>
  );
}

function uniqueHistoryEntries(
  history: ListeningHistoryEntry[],
  incompleteOnly: boolean,
): ListeningHistoryEntry[] {
  const seen = new Set<string>();
  const entries: ListeningHistoryEntry[] = [];
  for (const entry of history) {
    if (incompleteOnly && (entry.playbackCompleted || entry.durationPlayedMs < 3000)) {
      continue;
    }
    if (!seen.has(entry.song.id)) {
      seen.add(entry.song.id);
      entries.push(entry);
      if (entries.length >= 12) {
        break;
      }
    }
  }
  return entries;
}

function ShelfEmpty({ text }: { text: string }) {
  return (
    <p className="glass rounded-medium px-4 py-3.5 text-sm leading-relaxed text-ink-secondary">{text}</p>
  );
}

function CompactNote({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <GlassCard className="flex min-h-[76px] items-center justify-between gap-3 px-4 py-3.5">
      <p className="text-sm leading-relaxed text-ink-secondary">{text}</p>
      {onRetry ? (
        <GlassButton variant="secondary" size="sm" onClick={onRetry}>
          Retry
        </GlassButton>
      ) : null}
    </GlassCard>
  );
}

function ContinueCard({ entry, onPlay }: { entry: ListeningHistoryEntry; onPlay: () => void }) {
  const hasProgress = entry.trackDurationMs > 0;
  const progress = hasProgress
    ? Math.min(100, Math.max(0, Math.round((entry.durationPlayedMs / entry.trackDurationMs) * 100)))
    : 0;
  const remainingMs = hasProgress ? Math.max(0, entry.trackDurationMs - entry.durationPlayedMs) : 0;

  return (
    <button
      type="button"
      onClick={onPlay}
      className="group w-[188px] shrink-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50 rounded-large"
      aria-label={`Continue ${entry.song.title} by ${entry.song.artist}`}
    >
      <MediaArtwork
        path={entry.song.artworkUrl}
        alt={entry.song.title}
        className="aspect-square w-full rounded-large transition-transform duration-200 group-hover:scale-[1.015] group-active:scale-[0.98]"
      />
      <span className="mt-2.5 block truncate text-sm font-semibold text-ink">{entry.song.title}</span>
      <span className="mt-0.5 block truncate text-xs text-ink-tertiary">{entry.song.artist}</span>
      {hasProgress ? (
        <span className="mt-2 flex items-center gap-2" aria-hidden="true">
          <span className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-ink/10">
            <span className="block h-full rounded-full bg-ink/70" style={{ width: `${progress}%` }} />
          </span>
          <span className="shrink-0 text-[10px] tabular-nums text-ink-tertiary">
            {formatDuration(remainingMs)} left
          </span>
        </span>
      ) : null}
    </button>
  );
}

function RecentActivity({ entries }: { entries: ListeningHistoryEntry[] }) {
  const playContext = useAppStore((state) => state.playContext);

  return (
    <GlassList>
      {entries.map((entry) => {
        const meta = entry.playbackCompleted
          ? "Completed"
          : entry.durationPlayedMs > 0
            ? `${formatDuration(entry.durationPlayedMs)} played`
            : "Started";
        return (
          <button
            key={`${entry.id}-${entry.playedAt}`}
            type="button"
            onClick={() => playContext([entry.song], 0)}
            aria-label={`Play ${entry.song.title} by ${entry.song.artist}`}
            className="flex min-h-[64px] w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
          >
            <MediaArtwork
              path={entry.song.artworkUrl}
              alt={entry.song.title}
              className="h-12 w-12 rounded-[14px]"
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-ink">{entry.song.title}</span>
              <span className="mt-0.5 block truncate text-xs text-ink-secondary">
                {entry.song.artist} · {meta}
              </span>
            </span>
            <span
              aria-hidden="true"
              className="glass-button flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink"
            >
              <Icon icon={faPlay} className="h-3 w-3" />
            </span>
          </button>
        );
      })}
    </GlassList>
  );
}

function LocalSongShelf({ songs, onPlay }: { songs: Song[]; onPlay: (index: number) => void }) {
  return (
    <div className={RAIL_CLASS}>
      {songs.map((song, index) => (
        <CatalogCard
          key={`${song.id}-${index}`}
          title={song.title}
          subtitle={song.artist}
          artworkUrl={song.artworkUrl}
          kind="song"
          className="w-[144px]"
          onClick={() => onPlay(index)}
        />
      ))}
    </div>
  );
}

function ShelfSkeleton({ layout }: { layout: "rail" | "grid" | "list" }) {
  if (layout === "list") {
    return <SkeletonRows rows={4} />;
  }

  if (layout === "grid") {
    return <SkeletonCards count={4} />;
  }

  return (
    <div className={`omo-rail -mx-4 flex gap-3.5 overflow-hidden px-4 pb-2 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8`} aria-hidden="true">
      {[0, 1, 2].map((index) => (
        <div key={index} className="w-[144px] shrink-0">
          <Skeleton className="aspect-square w-full rounded-large" />
          <Skeleton className="mt-2.5 h-3.5 w-4/5" />
          <Skeleton className="mt-2 h-3 w-3/5" />
        </div>
      ))}
    </div>
  );
}

function RemoteShelf({
  title,
  query,
  filter,
  onPlaySong,
  badge = false,
  layout = "rail",
  limit,
}: {
  title: string;
  query: string;
  filter: "songs" | "albums" | "artists";
  onPlaySong: (songs: Song[], index: number) => void;
  badge?: boolean;
  layout?: "rail" | "grid" | "list";
  limit?: number;
}) {
  const navigate = useAppStore((state) => state.navigate);
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    bridge
      .providerSearch(query, filter)
      .then((result) => {
        if (cancelled) {
          return;
        }
        setItems(result.items);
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
  }, [query, filter, revision]);

  const songs = useMemo(
    () => items.filter((item) => item.kind === "song").map((item) => parseCatalogSong(item)),
    [items],
  );

  if (loading) {
    return (
      <section className="mb-8">
        <SectionHeader title={title} />
        <ShelfSkeleton layout={layout} />
      </section>
    );
  }

  if (error) {
    return (
      <section className="mb-8">
        <SectionHeader title={title} />
        <CompactNote text={error} onRetry={() => setRevision((value) => value + 1)} />
      </section>
    );
  }

  if (items.length === 0) {
    return (
      <section className="mb-8">
        <SectionHeader title={title} />
        <ShelfEmpty text="No results" />
      </section>
    );
  }

  if (layout === "list") {
    const listSongs = songs.slice(0, limit ?? 5);
    return (
      <section className="mb-8">
        <SectionHeader title={title} />
        {listSongs.length > 0 ? (
          <GlassList>
            {listSongs.map((song, index) => (
              <SongRow
                key={`${song.id}-${index}`}
                song={song}
                onPlay={() => onPlaySong(songs, index)}
              />
            ))}
          </GlassList>
        ) : (
          <ShelfEmpty text="No songs found" />
        )}
      </section>
    );
  }

  if (layout === "grid") {
    return (
      <section className="mb-8">
        <SectionHeader title={title} />
        <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 xl:grid-cols-4">
          {items.slice(0, limit ?? 8).map((item, index) => {
            const song = item.kind === "song" ? parseCatalogSong(item) : null;
            const songIndex =
              item.kind === "song" ? songs.findIndex((candidate) => candidate.id === item.id) : -1;
            return (
              <CatalogCard
                key={`${item.kind}-${item.id}`}
                title={song?.title ?? item.title}
                subtitle={song?.artist ?? item.subtitle}
                artworkUrl={item.artworkUrl}
                kind={item.kind}
                className="w-full"
                onClick={() => {
                  if (item.kind === "song") {
                    onPlaySong(songs, songIndex >= 0 ? songIndex : index);
                  } else if (item.kind === "album") {
                    navigate({ name: "album", id: item.id });
                  } else if (item.kind === "artist") {
                    navigate({ name: "artist", id: item.id });
                  } else if (item.kind === "playlist") {
                    navigate({ name: "remotePlaylist", id: item.id });
                  }
                }}
              />
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <section className="mb-8">
      <SectionHeader title={title} />
      <div className={RAIL_CLASS}>
        {items.slice(0, limit ?? 14).map((item, index) => {
          if (item.kind === "song") {
            const song = parseCatalogSong(item);
            const songIndex = songs.findIndex((candidate) => candidate.id === item.id);
            return (
              <CatalogCard
                key={`${item.kind}-${item.id}`}
                title={song.title}
                subtitle={song.artist}
                artworkUrl={song.artworkUrl}
                kind="song"
                badge={badge ? song.artist : undefined}
                className="w-[144px]"
                onClick={() => onPlaySong(songs, songIndex >= 0 ? songIndex : index)}
              />
            );
          }
          return (
            <CatalogCard
              key={`${item.kind}-${item.id}`}
              title={item.title}
              subtitle={item.subtitle}
              artworkUrl={item.artworkUrl}
              kind={item.kind}
              className="w-[144px]"
              onClick={() => {
                if (item.kind === "album") {
                  navigate({ name: "album", id: item.id });
                } else if (item.kind === "artist") {
                  navigate({ name: "artist", id: item.id });
                } else if (item.kind === "playlist") {
                  navigate({ name: "remotePlaylist", id: item.id });
                }
              }}
            />
          );
        })}
      </div>
    </section>
  );
}

export function HomeScreen() {
  const profile = useAppStore((state) => state.profile);
  const history = useAppStore((state) => state.history);
  const localSongs = useAppStore((state) => state.localSongs);
  const liked = useAppStore((state) => state.liked);
  const settings = useAppStore((state) => state.settings);
  const updateSettings = useAppStore((state) => state.updateSettings);
  const playContext = useAppStore((state) => state.playContext);
  const navigate = useAppStore((state) => state.navigate);
  const switchTab = useAppStore((state) => state.switchTab);
  const currentSong = useAppStore(selectCurrentSong);
  const playing = useAppStore((state) => state.playing);
  const loadingTrack = useAppStore((state) => state.loadingTrack);
  const togglePlay = useAppStore((state) => state.togglePlay);
  const setPlayerOpen = useAppStore((state) => state.setPlayerOpen);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");

  const recentEntries = useMemo(() => uniqueHistoryEntries(history, false), [history]);
  const continueEntries = useMemo(() => uniqueHistoryEntries(history, true), [history]);
  const recentActivity = useMemo(() => history.slice(0, 4), [history]);
  const recentlyAdded = useMemo(() => {
    if (localSongs.length > 0) {
      return localSongs.slice(0, 12);
    }
    return liked.slice(0, 12);
  }, [localSongs, liked]);

  const topArtist = history[0]?.song.artist ?? "";
  const quickQuery = topArtist ? `${topArtist} mix` : "daily mix songs";
  const songsQuery = topArtist ? `${topArtist} songs` : "popular songs";
  const albumsQuery = topArtist ? `${topArtist} albums` : "new albums";
  const artistsQuery = "popular artists";

  const displayName = profile?.displayName || profile?.username || "listener";
  const visibleOrder = settings.homeOrder.filter((key) => !settings.homeHidden.includes(key));
  const heroSong = currentSong ?? recentEntries[0]?.song ?? null;
  const heroIsCurrent = Boolean(currentSong);
  const heroLabel = heroIsCurrent ? (playing ? "Playing now" : "Paused") : "Last played";

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 140, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function handleHomeDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) {
      return;
    }
    const order = [...settings.homeOrder];
    const from = order.indexOf(String(active.id));
    const to = order.indexOf(String(over.id));
    if (from < 0 || to < 0 || from === to) {
      return;
    }
    const nextOrder = [...order];
    const [moved] = nextOrder.splice(from, 1);
    nextOrder.splice(to, 0, moved);
    updateSettings({ homeOrder: nextOrder });
  }

  function toggleSection(key: HomeSectionKey, visible: boolean) {
    const hidden = visible
      ? settings.homeHidden.filter((item) => item !== key)
      : [...settings.homeHidden.filter((item) => item !== key), key];
    updateSettings({ homeHidden: hidden });
  }

  function handleHeroPlay() {
    if (!heroSong) {
      return;
    }
    if (heroIsCurrent) {
      togglePlay();
      return;
    }
    playContext([heroSong], 0);
  }

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = searchValue.trim();
    navigate(trimmed ? { name: "search", query: trimmed } : { name: "search" });
  }

  function renderSection(key: HomeSectionKey) {
    const title = SECTION_LABELS[key];
    switch (key) {
      case "recent":
        return (
          <section key={key} className="mb-8">
            <SectionHeader
              title={title}
              action={
                history.length > 0 ? (
                  <GlassButton variant="ghost" size="sm" onClick={() => navigate({ name: "history" })}>
                    See all
                  </GlassButton>
                ) : undefined
              }
            />
            {recentActivity.length > 0 ? (
              <RecentActivity entries={recentActivity} />
            ) : (
              <ShelfEmpty text="No plays yet" />
            )}
          </section>
        );
      case "continue":
        return (
          <section key={key} className="mb-8">
            <SectionHeader title={title} />
            {continueEntries.length > 0 ? (
              <div className={RAIL_CLASS}>
                {continueEntries.map((entry) => (
                  <ContinueCard
                    key={entry.song.id}
                    entry={entry}
                    onPlay={() => playContext([entry.song], 0)}
                  />
                ))}
              </div>
            ) : (
              <ShelfEmpty text="Nothing to continue" />
            )}
          </section>
        );
      case "quick":
        return (
          <RemoteShelf
            key={key}
            title={title}
            query={quickQuery}
            filter="songs"
            onPlaySong={playContext}
            badge
          />
        );
      case "songs":
        return (
          <RemoteShelf
            key={key}
            title={title}
            query={songsQuery}
            filter="songs"
            onPlaySong={playContext}
            layout="list"
            limit={5}
          />
        );
      case "albums":
        return (
          <RemoteShelf
            key={key}
            title={title}
            query={albumsQuery}
            filter="albums"
            onPlaySong={playContext}
            layout="grid"
            limit={8}
          />
        );
      case "artists":
        return (
          <RemoteShelf
            key={key}
            title={title}
            query={artistsQuery}
            filter="artists"
            onPlaySong={playContext}
          />
        );
      case "added": {
        const hasLocalSongs = localSongs.length > 0;
        const addedTitle = hasLocalSongs ? title : "Liked Songs";
        const addedAction = hasLocalSongs ? (
          <GlassButton variant="ghost" size="sm" onClick={() => navigate({ name: "localMusic" })}>
            Local music
          </GlassButton>
        ) : liked.length > 0 ? (
          <GlassButton variant="ghost" size="sm" onClick={() => switchTab({ name: "library" })}>
            Open library
          </GlassButton>
        ) : (
          <GlassButton variant="ghost" size="sm" onClick={() => navigate({ name: "localMusic" })}>
            Local music
          </GlassButton>
        );
        return (
          <section key={key} className="mb-8">
            <SectionHeader title={addedTitle} action={addedAction} />
            {recentlyAdded.length > 0 ? (
              <LocalSongShelf songs={recentlyAdded} onPlay={(index) => playContext(recentlyAdded, index)} />
            ) : (
              <ShelfEmpty text="No songs yet" />
            )}
          </section>
        );
      }
      default:
        return null;
    }
  }

  return (
    <Page>
      <ScreenHeader
        eyebrow={`${greeting()}, ${displayName}`}
        title="Listen Now"
        action={
          <IconButton
            icon={faSliders}
            label="Customize home sections"
            onClick={() => setCustomizeOpen(true)}
          />
        }
      />

      <form onSubmit={handleSearchSubmit} className="relative mb-5" role="search">
        <label htmlFor="home-search-input" className="sr-only">
          Search music
        </label>
        <input
          id="home-search-input"
          type="search"
          inputMode="search"
          autoComplete="off"
          enterKeyHint="search"
          value={searchValue}
          onChange={(event) => setSearchValue(event.target.value)}
          placeholder="Search music"
          className="glass h-12 w-full rounded-large pl-4 pr-24 text-[15px] text-ink placeholder:text-ink-tertiary focus:outline-none focus:ring-2 focus:ring-ink/30"
        />
        {searchValue ? (
          <button
            type="button"
            aria-label="Clear search"
            title="Clear search"
            onClick={() => setSearchValue("")}
            className="absolute right-12 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-ink-secondary hover:bg-ink/10 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
          >
            <Icon icon={faXmark} className="h-4 w-4" />
          </button>
        ) : null}
        <button
          type="submit"
          aria-label="Search"
          title="Search"
          className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-ink hover:bg-ink/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
        >
          <Icon icon={faMagnifyingGlass} className="h-4 w-4" />
        </button>
      </form>

      <section className="mb-8 md:mb-10" aria-labelledby="home-focus-title">
        {heroSong ? (
          <GlassCard strong className="rounded-[28px] p-4 md:p-6">
            <div className="flex items-center gap-4 md:gap-6">
              <MediaArtwork
                path={heroSong.artworkUrl}
                alt={heroSong.title}
                priority
                className="h-24 w-24 rounded-[20px] shadow-lg sm:h-28 sm:w-28 md:h-40 md:w-40 md:rounded-[26px]"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-ink-secondary">{heroLabel}</p>
                <h2
                  id="home-focus-title"
                  className="mt-1 line-clamp-2 text-balance text-[22px] font-bold leading-tight tracking-[-0.03em] text-ink md:text-[30px]"
                >
                  {heroSong.title}
                </h2>
                <p className="mt-1.5 truncate text-sm text-ink-secondary md:text-base">
                  {heroSong.artist}
                  {heroSong.album ? ` · ${heroSong.album}` : ""}
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <GlassButton
                    onClick={handleHeroPlay}
                    disabled={loadingTrack}
                    loading={loadingTrack}
                    aria-label={
                      heroIsCurrent
                        ? playing
                          ? `Pause ${heroSong.title}`
                          : `Play ${heroSong.title}`
                        : `Play ${heroSong.title} by ${heroSong.artist}`
                    }
                  >
                    {loadingTrack ? null : (
                      <Icon
                        icon={heroIsCurrent && playing ? faPause : faPlay}
                        className="h-3.5 w-3.5"
                      />
                    )}
                    {loadingTrack ? "Loading" : heroIsCurrent && playing ? "Pause" : "Play"}
                  </GlassButton>
                  {heroIsCurrent ? (
                    <GlassButton variant="secondary" onClick={() => setPlayerOpen(true)}>
                      Open player
                    </GlassButton>
                  ) : null}
                </div>
              </div>
            </div>
          </GlassCard>
        ) : (
          <GlassCard strong className="relative overflow-hidden rounded-[28px] p-5 md:p-7">
            <div className="flex items-center gap-6">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-ink-secondary">Start here</p>
                <h2
                  id="home-focus-title"
                  className="mt-1 text-[26px] font-bold leading-tight tracking-[-0.03em] text-ink md:text-[32px]"
                >
                  Start listening
                </h2>
                <div className="mt-5 flex flex-wrap gap-2">
                  <GlassButton onClick={() => switchTab({ name: "search" })}>
                    <Icon icon={faMagnifyingGlass} className="h-3.5 w-3.5" />
                    Search music
                  </GlassButton>
                  <GlassButton variant="secondary" onClick={() => navigate({ name: "localMusic" })}>
                    <Icon icon={faFileAudio} className="h-3.5 w-3.5" />
                    Import local files
                  </GlassButton>
                </div>
              </div>
              <span
                aria-hidden="true"
                className="glass-active hidden h-32 w-32 shrink-0 items-center justify-center rounded-[34px] text-ink md:flex"
              >
                <OmoMark className="h-16 w-16" />
              </span>
            </div>
          </GlassCard>
        )}
      </section>

      {visibleOrder.length === 0 ? (
        <EmptyState
          icon={faCompass}
          title="Home is empty"
          action={
            <GlassButton variant="secondary" size="sm" onClick={() => setCustomizeOpen(true)}>
              Customize home
            </GlassButton>
          }
        />
      ) : (
        visibleOrder.map((key) => renderSection(key))
      )}

      <Sheet open={customizeOpen} onClose={() => setCustomizeOpen(false)} title="Home sections">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={(event) => void handleHomeDragEnd(event)}
        >
          <SortableContext items={settings.homeOrder} strategy={verticalListSortingStrategy}>
            {settings.homeOrder.map((key) => (
              <HomeSectionRow
                key={key}
                id={key}
                label={SECTION_LABELS[key]}
                checked={!settings.homeHidden.includes(key)}
                onToggle={(checked) => toggleSection(key, checked)}
              />
            ))}
          </SortableContext>
        </DndContext>
        <div className="mt-4">
          <GlassButton variant="secondary" className="w-full" onClick={() => setCustomizeOpen(false)}>
            Done
          </GlassButton>
        </div>
      </Sheet>
    </Page>
  );
}
