"use client";

import {
  faClockRotateLeft,
  faCompactDisc,
  faListUl,
  faMagnifyingGlass,
  faMusic,
  faUser,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { EmptyState, ErrorState, GlassList, MediaArtwork, Page, ScreenHeader, SegmentedTabs, Skeleton } from "@/components/ui";
import { SongListSkeleton, SongRow } from "@/components/SongRow";
import { bridge } from "@/lib/bridge";
import { Icon } from "@/lib/icons";
import { useAppStore } from "@/lib/store";
import type { CatalogItem, SearchFilter } from "@/lib/types";
import { cn, formatDuration, parseCatalogSong, safeError } from "@/lib/utils";

const FILTERS: Array<{ value: SearchFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "songs", label: "Songs" },
  { value: "albums", label: "Albums" },
  { value: "artists", label: "Artists" },
  { value: "playlists", label: "Playlists" },
];

const CATEGORY_TILES: Array<{ value: Exclude<SearchFilter, "all">; label: string; icon: IconDefinition }> = [
  { value: "songs", label: "Songs", icon: faMusic },
  { value: "albums", label: "Albums", icon: faCompactDisc },
  { value: "artists", label: "Artists", icon: faUser },
  { value: "playlists", label: "Playlists", icon: faListUl },
];

const FILTER_LABELS: Record<SearchFilter, string> = {
  all: "everything",
  songs: "songs",
  albums: "albums",
  artists: "artists",
  playlists: "playlists",
};

function SearchSectionTitleSkeleton({ className }: { className: string }) {
  return (
    <div className="mb-1.5 px-1" aria-hidden="true">
      <Skeleton className={cn("h-4 rounded-full", className)} />
    </div>
  );
}

function SearchOtherRowsSkeleton({
  rows = 4,
  roundArtwork = false,
}: {
  rows?: number;
  roundArtwork?: boolean;
}) {
  return (
    <div aria-hidden="true" className="glass divide-y divide-line overflow-hidden rounded-large">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex min-h-[64px] items-center gap-3 px-2.5 py-1.5">
          <Skeleton
            className={cn(
              "h-12 w-12 shrink-0",
              roundArtwork ? "rounded-full" : "rounded-[12px]",
            )}
          />
          <div className="min-w-0 flex-1">
            <Skeleton className="h-3.5 w-2/5 rounded-full" />
            <Skeleton className="mt-2 h-2.5 w-1/4 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

function SearchResultsSkeleton({ filter }: { filter: SearchFilter }) {
  if (filter === "songs") {
    return (
      <section aria-hidden="true">
        <SearchSectionTitleSkeleton className="w-14" />
        <SongListSkeleton rows={5} />
      </section>
    );
  }
  if (filter !== "all") {
    return (
      <section aria-hidden="true">
        <SearchSectionTitleSkeleton className="w-16" />
        <SearchOtherRowsSkeleton rows={5} roundArtwork={filter === "artists"} />
      </section>
    );
  }
  return (
    <>
      <section aria-hidden="true">
        <SearchSectionTitleSkeleton className="w-14" />
        <SongListSkeleton rows={3} />
      </section>
      <section aria-hidden="true">
        <SearchSectionTitleSkeleton className="w-24" />
        <SearchOtherRowsSkeleton rows={2} />
      </section>
    </>
  );
}

export function SearchScreen({ initialQuery = "" }: { initialQuery?: string }) {
  const navigate = useAppStore((state) => state.navigate);
  const playContext = useAppStore((state) => state.playContext);
  const searchHistory = useAppStore((state) => state.searchHistory);
  const addSearchHistory = useAppStore((state) => state.addSearchHistory);
  const removeSearchHistory = useAppStore((state) => state.removeSearchHistory);
  const clearSearchHistory = useAppStore((state) => state.clearSearchHistory);

  const seededQuery = initialQuery.trim();
  const [query, setQuery] = useState(seededQuery);
  const [submittedQuery, setSubmittedQuery] = useState(seededQuery.length >= 2 ? seededQuery : "");
  const [filter, setFilter] = useState<SearchFilter>("all");
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(seededQuery.length >= 2);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const requestRef = useRef(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const trimmed = initialQuery.trim();
    if (trimmed.length >= 2) {
      void addSearchHistory(trimmed);
    }
  }, [initialQuery, addSearchHistory]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSubmittedQuery("");
      setItems([]);
      setLoading(false);
      setError(null);
      return;
    }
    const timer = window.setTimeout(() => {
      setSubmittedQuery(trimmed);
    }, 380);
    return () => window.clearTimeout(timer);
  }, [query, revision]);

  useEffect(() => {
    if (!submittedQuery) {
      return;
    }
    const token = ++requestRef.current;
    setLoading(true);
    setError(null);
    bridge
      .providerSearch(submittedQuery, filter)
      .then((result) => {
        if (token !== requestRef.current) {
          return;
        }
        setItems(result.items);
        setLoading(false);
      })
      .catch((err) => {
        if (token !== requestRef.current) {
          return;
        }
        setError(safeError(err));
        setItems([]);
        setLoading(false);
      });
  }, [submittedQuery, filter, revision]);

  const songs = useMemo(
    () => items.filter((item) => item.kind === "song").map((item) => parseCatalogSong(item)),
    [items],
  );
  const videos = useMemo(
    () => items.filter((item) => item.kind === "video").map((item) => parseCatalogSong(item)),
    [items],
  );
  const others = useMemo(
    () => items.filter((item) => item.kind !== "song" && item.kind !== "video"),
    [items],
  );

  function runSearch(value: string) {
    const trimmed = value.trim();
    setQuery(trimmed);
    if (trimmed.length < 2) {
      return;
    }
    setSubmittedQuery(trimmed);
    void addSearchHistory(trimmed);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    runSearch(query);
  }

  function openItem(item: CatalogItem) {
    if (item.kind === "album") {
      navigate({ name: "album", id: item.id });
    } else if (item.kind === "artist") {
      navigate({ name: "artist", id: item.id });
    } else if (item.kind === "playlist") {
      navigate({ name: "remotePlaylist", id: item.id });
    }
  }

  const activeQuery = query.trim().length >= 2;

  return (
    <Page width="narrow">
      <ScreenHeader title="Search" />

      <form onSubmit={handleSubmit} className="relative mb-4">
        <label htmlFor="omo-search-input" className="sr-only">
          Search music
        </label>
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-secondary">
          <Icon icon={faMagnifyingGlass} className="h-4 w-4" />
        </span>
        <input
          ref={inputRef}
          id="omo-search-input"
          type="search"
          inputMode="search"
          autoComplete="off"
          enterKeyHint="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            if (event.target.value.trim().length < 2) {
              setSubmittedQuery("");
              setItems([]);
              setError(null);
              setLoading(false);
            }
          }}
          placeholder={`Search ${FILTER_LABELS[filter]}`}
          className="glass h-12 w-full rounded-large pl-11 pr-12 text-[15px] text-ink placeholder:text-ink-tertiary focus:outline-none focus:ring-2 focus:ring-ink/30"
        />
        {query ? (
          <button
            type="button"
            aria-label="Clear search"
            title="Clear search"
            onClick={() => {
              setQuery("");
              setSubmittedQuery("");
              setItems([]);
              setError(null);
              setLoading(false);
              inputRef.current?.focus();
            }}
            className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-ink-secondary hover:bg-ink/10 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
          >
            <Icon icon={faXmark} className="h-4 w-4" />
          </button>
        ) : null}
      </form>

      {activeQuery ? (
        <SegmentedTabs
          label="Search filters"
          value={filter}
          onChange={setFilter}
          items={FILTERS.map((entry) => ({ id: entry.value, label: entry.label }))}
          className="mb-4"
        />
      ) : null}

      {!activeQuery ? (
        <div className="space-y-6">
          <section aria-label="Browse by category" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {CATEGORY_TILES.map((tile) => (
              <button
                key={tile.value}
                type="button"
                onClick={() => {
                  setFilter(tile.value);
                  inputRef.current?.focus();
                }}
                className={cn(
                  "group relative flex min-h-[104px] flex-col justify-between overflow-hidden rounded-large p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50 sm:min-h-[120px]",
                  filter === tile.value ? "glass-active" : "glass omo-lift",
                )}
                aria-pressed={filter === tile.value}
              >
                <span className="text-[15px] font-semibold text-ink">{tile.label}</span>
                <span className="flex items-end justify-end text-ink-secondary" aria-hidden="true">
                  <Icon
                    icon={tile.icon}
                    className="h-8 w-8 opacity-55 transition-transform duration-200 group-hover:scale-110 group-hover:opacity-80 group-active:scale-95"
                  />
                </span>
              </button>
            ))}
          </section>

          <section>
            <div className="mb-2 flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink">
                <Icon icon={faClockRotateLeft} className="h-3.5 w-3.5 text-ink-secondary" />
                Recent searches
              </h2>
              {searchHistory.length > 0 ? (
                <button
                  type="button"
                  onClick={() => void clearSearchHistory()}
                  className="min-h-[44px] rounded-full px-3 text-xs font-medium text-ink-secondary transition-colors hover:bg-ink/5 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
                >
                  Clear all
                </button>
              ) : null}
            </div>
            {searchHistory.length === 0 ? (
              <p className="glass rounded-large px-4 py-3.5 text-sm text-ink-secondary">
                No recent searches
              </p>
            ) : (
              <GlassList>
                {searchHistory.map((entry) => (
                  <div key={entry.id} className="flex items-center gap-1 pl-2 pr-1">
                    <button
                      type="button"
                      onClick={() => runSearch(entry.query)}
                      className="flex min-h-[52px] min-w-0 flex-1 items-center gap-3 rounded-medium px-2 text-left text-sm text-ink hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
                    >
                      <Icon icon={faMagnifyingGlass} className="h-4 w-4 shrink-0 text-ink-secondary" />
                      <span className="truncate">{entry.query}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${entry.query} from search history`}
                      title="Remove"
                      onClick={() => void removeSearchHistory(entry.id)}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-secondary hover:bg-ink/10 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
                    >
                      <Icon icon={faXmark} className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </GlassList>
            )}
          </section>
        </div>
      ) : loading ? (
        <div className="space-y-6 pb-2" role="status" aria-live="polite">
          <span className="sr-only">Searching</span>
          <SearchResultsSkeleton filter={filter} />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={() => setRevision((value) => value + 1)} />
      ) : items.length === 0 && submittedQuery ? (
        <EmptyState
          icon={faMagnifyingGlass}
          title="No results"
          description={`No matches for "${submittedQuery}".`}
        />
      ) : !submittedQuery ? (
        <p className="glass rounded-large px-4 py-3.5 text-sm leading-relaxed text-ink-secondary" role="status">
          Searching for {`"${query.trim()}"`}.
        </p>
      ) : (
        <div className="space-y-6 pb-2">
          {songs.length > 0 ? (
            <section>
              <h2 className="mb-1.5 px-1 text-[15px] font-semibold text-ink">Songs</h2>
              <GlassList className="px-1 py-1">
                {songs.map((song, index) => (
                  <SongRow
                    key={song.id}
                    song={song}
                    showArtwork
                    className=""
                    onPlay={() => playContext(songs, index)}
                  />
                ))}
              </GlassList>
            </section>
          ) : null}

          {videos.length > 0 ? (
            <section>
              <h2 className="mb-1.5 px-1 text-[15px] font-semibold text-ink">Videos</h2>
              <GlassList className="px-1 py-1">
                {videos.map((song, index) => (
                  <SongRow
                    key={song.id}
                    song={song}
                    showArtwork
                    className=""
                    onPlay={() => playContext(videos, index)}
                  />
                ))}
              </GlassList>
            </section>
          ) : null}

          {others.length > 0 ? (
            <section>
              <h2 className="mb-1.5 px-1 text-[15px] font-semibold text-ink">
                {filter === "all" ? "More results" : "Results"}
              </h2>
              <GlassList className="px-1 py-1">
                {others.map((item) => (
                  <button
                    key={`${item.kind}-${item.id}`}
                    type="button"
                    onClick={() => openItem(item)}
                    className="flex min-h-[64px] w-full items-center gap-3 rounded-medium px-2 py-1.5 text-left transition-colors hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
                  >
                    <MediaArtwork
                      path={item.artworkUrl}
                      alt={item.title}
                      className={cn("h-12 w-12 rounded-[12px]", item.kind === "artist" && "rounded-full")}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-ink">{item.title}</span>
                      <span className="mt-0.5 block truncate text-xs text-ink-secondary">
                        {item.subtitle}
                        {item.subtitle2 ? ` · ${item.subtitle2}` : ""}
                        {item.durationMs ? ` · ${formatDuration(item.durationMs)}` : ""}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-full bg-ink/10 px-2.5 py-1 text-[11px] font-medium text-ink-secondary">
                      {item.kind}
                    </span>
                  </button>
                ))}
              </GlassList>
            </section>
          ) : null}
        </div>
      )}
    </Page>
  );
}
