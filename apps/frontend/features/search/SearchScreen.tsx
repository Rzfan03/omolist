"use client";

import { faClockRotateLeft, faMagnifyingGlass, faXmark } from "@fortawesome/free-solid-svg-icons";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { EmptyState, ErrorState, IconButton, LoadingState, MediaArtwork } from "@/components/ui";
import { SongRow } from "@/components/SongRow";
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

export function SearchScreen() {
  const navigate = useAppStore((state) => state.navigate);
  const playContext = useAppStore((state) => state.playContext);
  const searchHistory = useAppStore((state) => state.searchHistory);
  const addSearchHistory = useAppStore((state) => state.addSearchHistory);
  const removeSearchHistory = useAppStore((state) => state.removeSearchHistory);
  const clearSearchHistory = useAppStore((state) => state.clearSearchHistory);

  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [filter, setFilter] = useState<SearchFilter>("all");
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const requestRef = useRef(0);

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
  const others = useMemo(() => items.filter((item) => item.kind !== "song"), [items]);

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
    <div className="px-4 pb-4">
      <div className="mb-4 mt-1">
        <p className="text-xs text-ink-tertiary">Find songs, albums, artists, and playlists</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-[-0.02em] text-ink">Search</h1>
      </div>

      <form onSubmit={handleSubmit} className="relative mb-3">
        <label htmlFor="omo-search-input" className="sr-only">
          Search music
        </label>
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-tertiary">
          <Icon icon={faMagnifyingGlass} className="h-4 w-4" />
        </span>
        <input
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
          placeholder="Search music"
          className="glass h-12 w-full rounded-full border-line pl-11 pr-12 text-[15px] text-ink placeholder:text-ink-tertiary focus:outline-none focus:ring-2 focus:ring-ink/25"
        />
        {query ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setQuery("");
              setSubmittedQuery("");
              setItems([]);
              setError(null);
              setLoading(false);
            }}
            className="absolute right-1.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-ink-secondary hover:bg-ink/10 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
          >
            <Icon icon={faXmark} className="h-4 w-4" />
          </button>
        ) : null}
      </form>

      {activeQuery ? (
        <div className="omo-scroll mb-4 flex gap-2 overflow-x-auto pb-1">
          {FILTERS.map((entry) => (
            <button
              key={entry.value}
              type="button"
              onClick={() => setFilter(entry.value)}
              className={cn(
                "min-h-[44px] shrink-0 rounded-full border px-4 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40",
                filter === entry.value
                  ? "border-transparent bg-ink text-bg"
                  : "border-line bg-glass text-ink hover:bg-ink/10",
              )}
              aria-pressed={filter === entry.value}
            >
              {entry.label}
            </button>
          ))}
        </div>
      ) : null}

      {!activeQuery ? (
        <div className="space-y-5">
          {searchHistory.length > 0 ? (
            <section>
              <div className="mb-2 flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-sm font-medium text-ink">
                  <Icon icon={faClockRotateLeft} className="h-3.5 w-3.5 text-ink-secondary" />
                  Recent searches
                </h2>
                <button
                  type="button"
                  onClick={() => void clearSearchHistory()}
                  className="min-h-[44px] rounded-full px-2 text-xs text-ink-secondary hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
                >
                  Clear all
                </button>
              </div>
              <div className="space-y-1.5">
                {searchHistory.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center gap-1 rounded-medium border border-line bg-glass px-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => runSearch(entry.query)}
                      className="flex min-h-[48px] min-w-0 flex-1 items-center gap-3 rounded-medium px-2 text-left text-sm text-ink hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
                    >
                      <Icon icon={faMagnifyingGlass} className="h-3.5 w-3.5 shrink-0 text-ink-tertiary" />
                      <span className="truncate">{entry.query}</span>
                    </button>
                    <IconButton
                      icon={faXmark}
                      label={`Remove ${entry.query} from search history`}
                      size="sm"
                      onClick={() => void removeSearchHistory(entry.id)}
                    />
                  </div>
                ))}
              </div>
            </section>
          ) : (
            <EmptyState
              icon={faMagnifyingGlass}
              title="Search music"
              description="Type at least two characters to search public YouTube Music catalog and play available tracks."
            />
          )}

          <section className="grid grid-cols-2 gap-2">
            {["Lo-fi focus", "Night drive", "New releases", "Acoustic morning"].map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => runSearch(suggestion)}
                className="glass flex min-h-[64px] items-center rounded-large px-3.5 text-left text-sm font-medium text-ink transition-colors hover:bg-ink/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
              >
                {suggestion}
              </button>
            ))}
          </section>
        </div>
      ) : loading ? (
        <LoadingState label="Searching" />
      ) : error ? (
        <ErrorState message={error} onRetry={() => setRevision((value) => value + 1)} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={faMagnifyingGlass}
          title="No results"
          description={`Nothing matched "${submittedQuery}" in this filter. Try a different spelling or filter.`}
        />
      ) : (
        <div className="space-y-5 pb-2">
          {songs.length > 0 ? (
            <section>
              <h2 className="mb-1.5 px-1 text-sm font-medium text-ink-secondary">Songs</h2>
              <div className="space-y-0.5">
                {songs.map((song, index) => (
                  <SongRow
                    key={song.id}
                    song={song}
                    showArtwork
                    onPlay={() => playContext(songs, index)}
                  />
                ))}
              </div>
            </section>
          ) : null}

          {others.length > 0 ? (
            <section>
              <h2 className="mb-1.5 px-1 text-sm font-medium text-ink-secondary">More results</h2>
              <div className="space-y-1">
                {others.map((item) => (
                  <button
                    key={`${item.kind}-${item.id}`}
                    type="button"
                    onClick={() => openItem(item)}
                    className="flex min-h-[64px] w-full items-center gap-3 rounded-medium px-1.5 py-1 text-left transition-colors hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
                  >
                    <MediaArtwork
                      path={item.artworkUrl}
                      alt={item.title}
                      className={cn("h-12 w-12", item.kind === "artist" && "rounded-full")}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-ink">{item.title}</span>
                      <span className="mt-0.5 block truncate text-xs text-ink-tertiary">
                        {item.subtitle}
                        {item.subtitle2 ? ` · ${item.subtitle2}` : ""}
                        {item.durationMs ? ` · ${formatDuration(item.durationMs)}` : ""}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-full border border-line bg-glass px-2.5 py-1 text-[10px] uppercase tracking-[0.1em] text-ink-tertiary">
                      {item.kind}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}
