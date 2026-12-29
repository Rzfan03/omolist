"use client";

import {
  faCompactDisc,
  faListUl,
  faMagnifyingGlass,
  faMusic,
  faUser,
  faVideo,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { MediaCard, MediaCardSkeleton, SongCard } from "@/components/cards";
import { SongListSkeleton, SongRow } from "@/components/SongRow";
import {
  Avatar,
  EmptyState,
  ErrorState,
  GlassButton,
  GlassCard,
  GlassList,
  Page,
  ScreenHeader,
  SectionHeader,
} from "@/components/ui";
import { bridge } from "@/lib/bridge";
import { Icon } from "@/lib/icons";
import { useAppStore } from "@/lib/store";
import { OmoWordmark } from "@/components/OmoMark";
import type { CatalogItem, Song } from "@/lib/types";
import { greeting, parseCatalogSong, safeError } from "@/lib/utils";

const SONG_LIMIT = 10;
const SHELF_LIMIT = 12;
const CARD_RAIL =
  "omo-rail -mx-4 flex gap-3 overflow-x-auto px-4 py-1 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8";

type CatalogFilter = "songs" | "albums" | "artists";

function songsFromItems(items: CatalogItem[]): Song[] {
  return items
    .filter((item) => item.kind === "song")
    .map((item) => parseCatalogSong(item))
    .slice(0, SHELF_LIMIT);
}

function catalogCardMeta(kind: CatalogItem["kind"]): { label: string; icon: IconDefinition } {
  if (kind === "album") {
    return { label: "Album", icon: faCompactDisc };
  }
  if (kind === "artist") {
    return { label: "Artist", icon: faUser };
  }
  if (kind === "playlist") {
    return { label: "Playlist", icon: faListUl };
  }
  if (kind === "video") {
    return { label: "Video", icon: faVideo };
  }
  return { label: "Song", icon: faMusic };
}

function catalogAriaLabel(item: CatalogItem): string {
  const detail = item.subtitle ? `, ${item.subtitle}` : "";
  return item.kind === "song" || item.kind === "video"
    ? `Play ${item.title}${detail}`
    : `Open ${item.kind} ${item.title}${detail}`;
}

function useProviderSearch(query: string, filter: CatalogFilter) {
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setItems([]);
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

  return {
    items,
    loading,
    error,
    retry: () => setRevision((value) => value + 1),
  };
}

function HomeSection({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="mb-7 last:mb-0">
      <SectionHeader title={title} action={action} />
      {children}
    </section>
  );
}

function ShelfLink({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-[44px] rounded-full px-3 text-xs font-medium text-ink-secondary transition-colors hover:bg-ink/5 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
    >
      {label}
    </button>
  );
}

function ShelfSkeleton() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading music</span>
      <div className={CARD_RAIL} aria-hidden="true">
        {[0, 1, 2].map((item) => (
          <MediaCardSkeleton key={item} />
        ))}
      </div>
    </div>
  );
}

function ShelfMessage({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <GlassCard className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <p className="min-w-0 flex-1 text-sm leading-snug text-ink-secondary">{message}</p>
      {onRetry ? (
        <GlassButton variant="secondary" size="sm" onClick={onRetry}>
          Try again
        </GlassButton>
      ) : null}
    </GlassCard>
  );
}

function RemoteSongShelf({ title, query }: { title: string; query: string }) {
  const playContext = useAppStore((state) => state.playContext);
  const { items, loading, error, retry } = useProviderSearch(query, "songs");
  const songs = useMemo(() => songsFromItems(items), [items]);

  return (
    <HomeSection title={title}>
      {loading ? (
        <ShelfSkeleton />
      ) : error ? (
        <ShelfMessage message={error} onRetry={retry} />
      ) : songs.length === 0 ? (
        <ShelfMessage message="No songs found." />
      ) : (
        <div className={CARD_RAIL}>
          {songs.map((song, index) => (
            <SongCard
              key={`${song.id}-${index}`}
              song={song}
              onPlay={() => playContext(songs, index)}
            />
          ))}
        </div>
      )}
    </HomeSection>
  );
}

function RemoteCatalogShelf({
  title,
  query,
  filter,
  emptyMessage,
}: {
  title: string;
  query: string;
  filter: CatalogFilter;
  emptyMessage: string;
}) {
  const navigate = useAppStore((state) => state.navigate);
  const playSong = useAppStore((state) => state.playSong);
  const { items, loading, error, retry } = useProviderSearch(query, filter);
  const visible = items.slice(0, SHELF_LIMIT);

  function openItem(item: CatalogItem) {
    if (item.kind === "album") {
      navigate({ name: "album", id: item.id });
    } else if (item.kind === "artist") {
      navigate({ name: "artist", id: item.id });
    } else if (item.kind === "playlist") {
      navigate({ name: "remotePlaylist", id: item.id });
    } else {
      playSong(parseCatalogSong(item));
    }
  }

  return (
    <HomeSection title={title}>
      {loading ? (
        <ShelfSkeleton />
      ) : error ? (
        <ShelfMessage message={error} onRetry={retry} />
      ) : visible.length === 0 ? (
        <ShelfMessage message={emptyMessage} />
      ) : (
        <div className={CARD_RAIL}>
          {visible.map((item) => {
            const meta = catalogCardMeta(item.kind);
            return (
              <MediaCard
                key={`${item.kind}-${item.id}`}
                title={item.title}
                subtitle={meta.label}
                artwork={item.artworkUrl}
                icon={meta.icon}
                ariaLabel={catalogAriaLabel(item)}
                onClick={() => openItem(item)}
              />
            );
          })}
        </div>
      )}
    </HomeSection>
  );
}

export function HomeScreen() {
  const profile = useAppStore((state) => state.profile);
  const history = useAppStore((state) => state.history);
  const localSongs = useAppStore((state) => state.localSongs);
  const liked = useAppStore((state) => state.liked);
  const playlists = useAppStore((state) => state.playlists);
  const playContext = useAppStore((state) => state.playContext);
  const navigate = useAppStore((state) => state.navigate);
  const switchTab = useAppStore((state) => state.switchTab);
  const currentSongId = useAppStore((state) => state.queue[state.currentIndex]?.song.id ?? null);
  const playing = useAppStore((state) => state.playing);
  const preferredGenres = useAppStore((state) => state.settings.preferredGenres);

  const [searchValue, setSearchValue] = useState("");

  const displayName = profile?.displayName || profile?.username || "listener";
  const artistCandidate =
    history[0]?.song.artist || liked[0]?.artist || localSongs[0]?.artist || "";
  const favoriteArtist =
    artistCandidate && artistCandidate !== "Unknown artist" ? artistCandidate : "";
  const favoriteGenre = preferredGenres[0] ?? "";
  const forYouQuery = favoriteArtist
    ? `${favoriteArtist} songs`
    : favoriteGenre
      ? `${favoriteGenre} songs`
      : "popular songs";
  const discoverTitle = favoriteArtist ? "Popular songs" : "New songs";
  const discoverQuery = favoriteArtist ? "popular songs" : "new songs";
  const albumsTitle = favoriteArtist ? "Albums for you" : "New albums";
  const albumsQuery = favoriteArtist ? `${favoriteArtist} albums` : "new albums";

  const primary = useProviderSearch(forYouQuery, "songs");
  const primarySongs = useMemo(() => songsFromItems(primary.items), [primary.items]);

  const recentSongs = useMemo(() => {
    const seen = new Set<string>();
    const list: Song[] = [];
    for (const entry of history) {
      if (seen.has(entry.song.id)) {
        continue;
      }
      seen.add(entry.song.id);
      list.push(entry.song);
      if (list.length >= SONG_LIMIT) {
        break;
      }
    }
    return list;
  }, [history]);

  const personalSongs = useMemo(() => {
    const seen = new Set<string>();
    const list: Song[] = [];
    const push = (song: Song) => {
      if (seen.has(song.id) || list.length >= SONG_LIMIT) {
        return;
      }
      seen.add(song.id);
      list.push(song);
    };
    history.forEach((entry) => push(entry.song));
    localSongs.forEach(push);
    liked.forEach(push);
    return list;
  }, [history, localSongs, liked]);

  const songs = useMemo(() => {
    const seen = new Set(personalSongs.map((song) => song.id));
    const list = [...personalSongs];
    for (const song of primarySongs) {
      if (list.length >= SONG_LIMIT) {
        break;
      }
      if (!seen.has(song.id)) {
        seen.add(song.id);
        list.push(song);
      }
    }
    return list;
  }, [personalSongs, primarySongs]);

  const localPreview = localSongs.slice(0, SHELF_LIMIT);
  const playlistPreview = playlists.slice(0, SHELF_LIMIT);

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = searchValue.trim();
    navigate(trimmed ? { name: "search", query: trimmed } : { name: "search" });
  }

  const isPlaying = (song: Song) => playing && currentSongId === song.id;

  return (
    <Page>
      {/* OMO logo at very top, left-aligned */}
      <OmoWordmark className="h-14 w-auto mb-2 block" />

      <ScreenHeader
        eyebrow={`${greeting()}, ${displayName}`}
        title="Listen Now"
        action={
          <button
            type="button"
            onClick={() => switchTab({ name: "profile" })}
            aria-label="Open profile"
            title="Open profile"
            className="shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
          >
            <Avatar
              name={displayName}
              path={profile?.avatarUri}
              className="h-11 w-11 text-sm"
            />
          </button>
        }
      />

      <form onSubmit={handleSearchSubmit} className="relative mb-6" role="search">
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

      {songs.length > 0 || (primary.loading && personalSongs.length === 0) ? (
        <HomeSection title="For you">
          {songs.length > 0 ? (
            <>
              <div className={CARD_RAIL}>
                {songs.map((song, index) => (
                  <SongCard
                    key={`${song.id}-for-you-${index}`}
                    song={song}
                    playing={isPlaying(song)}
                    onPlay={() => playContext(songs, index)}
                  />
                ))}
              </div>
              {primary.error ? (
                <div className="mt-2 flex items-center justify-between gap-3 px-1">
                  <p className="min-w-0 text-xs leading-snug text-ink-tertiary">
                    Recommendations could not load.
                  </p>
                  <button
                    type="button"
                    onClick={primary.retry}
                    className="inline-flex min-h-[44px] shrink-0 items-center rounded-full px-3 text-xs font-semibold text-ink hover:bg-ink/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
                  >
                    Try again
                  </button>
                </div>
              ) : null}
            </>
          ) : (
            <ShelfSkeleton />
          )}
        </HomeSection>
      ) : null}

      {recentSongs.length > 0 ? (
        <HomeSection
          title="Recently played"
          action={<ShelfLink label="History" onClick={() => navigate({ name: "history" })} />}
        >
          <div className={CARD_RAIL}>
            {recentSongs.map((song, index) => (
              <SongCard
                key={`${song.id}-recent-${index}`}
                song={song}
                playing={isPlaying(song)}
                onPlay={() => playContext(recentSongs, index)}
              />
            ))}
          </div>
        </HomeSection>
      ) : null}

      {playlistPreview.length > 0 ? (
        <HomeSection
          title="Your playlists"
          action={<ShelfLink label="Library" onClick={() => switchTab({ name: "library" })} />}
        >
          <div className={CARD_RAIL}>
            {playlistPreview.map((playlist) => (
              <MediaCard
                key={playlist.id}
                title={playlist.name}
                subtitle="Playlist"
                artwork={playlist.artworkUri}
                icon={faListUl}
                ariaLabel={`Open playlist ${playlist.name}, ${playlist.trackCount} ${
                  playlist.trackCount === 1 ? "track" : "tracks"
                }`}
                onClick={() => navigate({ name: "playlist", id: playlist.id })}
              />
            ))}
          </div>
        </HomeSection>
      ) : null}

      {localPreview.length > 0 ? (
        <HomeSection
          title="Local music"
          action={<ShelfLink label="Manage" onClick={() => navigate({ name: "localMusic" })} />}
        >
          <div className={CARD_RAIL}>
            {localPreview.map((song, index) => (
              <SongCard
                key={`${song.id}-local-${index}`}
                song={song}
                playing={isPlaying(song)}
                onPlay={() => playContext(localSongs, index)}
              />
            ))}
          </div>
        </HomeSection>
      ) : null}

      <RemoteSongShelf title={discoverTitle} query={discoverQuery} />
      <RemoteCatalogShelf
        title={albumsTitle}
        query={albumsQuery}
        filter="albums"
        emptyMessage="No albums found."
      />
      <RemoteCatalogShelf
        title="Artists"
        query="popular artists"
        filter="artists"
        emptyMessage="No artists found."
      />

      <HomeSection title="Songs">
        {songs.length > 0 ? (
          <GlassList>
            {songs.map((song, index) => (
              <SongRow
                key={`${song.id}-row-${index}`}
                song={song}
                index={index}
                onPlay={() => playContext(songs, index)}
              />
            ))}
          </GlassList>
        ) : primary.loading ? (
          <SongListSkeleton rows={6} />
        ) : primary.error ? (
          <ErrorState message={primary.error} onRetry={primary.retry} />
        ) : (
          <EmptyState
            title="No songs yet"
            action={
              <GlassButton variant="secondary" size="sm" onClick={() => switchTab({ name: "search" })}>
                Search music
              </GlassButton>
            }
          />
        )}
      </HomeSection>
    </Page>
  );
}
