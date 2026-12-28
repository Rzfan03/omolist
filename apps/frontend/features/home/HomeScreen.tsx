"use client";

import {
  faArrowDown,
  faArrowUp,
  faCompass,
  faSliders,
} from "@fortawesome/free-solid-svg-icons";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CatalogCard } from "@/components/cards";
import {
  Avatar,
  EmptyState,
  GlassButton,
  GlassCard,
  GlassList,
  IconButton,
  MediaArtwork,
  ScreenHeader,
  SectionHeader,
  Sheet,
  Toggle,
} from "@/components/ui";
import { bridge } from "@/lib/bridge";
import { useAppStore } from "@/lib/store";
import type { CatalogItem, HomeSectionKey, Song } from "@/lib/types";
import { formatDuration, greeting, parseCatalogSong, safeError } from "@/lib/utils";

const SECTION_LABELS: Record<HomeSectionKey, string> = {
  recent: "Recently played",
  continue: "Continue listening",
  quick: "Quick picks",
  songs: "Recommended songs",
  albums: "Recommended albums",
  artists: "Recommended artists",
  added: "Recently added",
};

function uniqueHistorySongs(
  history: Array<{ song: Song; playbackCompleted: boolean; durationPlayedMs: number }>,
  incompleteOnly: boolean,
): Song[] {
  const seen = new Set<string>();
  const songs: Song[] = [];
  for (const entry of history) {
    if (incompleteOnly && (entry.playbackCompleted || entry.durationPlayedMs < 3000)) {
      continue;
    }
    if (!seen.has(entry.song.id)) {
      seen.add(entry.song.id);
      songs.push(entry.song);
      if (songs.length >= 12) {
        break;
      }
    }
  }
  return songs;
}

function ListeningCard({ song, onPlay }: { song: Song; onPlay: () => void }) {
  return (
    <button
      type="button"
      onClick={onPlay}
      className="group w-[152px] shrink-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50 rounded-large"
    >
      <div className="relative mb-5">
        <MediaArtwork
          path={song.artworkUrl}
          alt={song.title}
          className="aspect-square w-full rounded-large transition-transform duration-200 group-active:scale-[0.98]"
        />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-16 rounded-b-large bg-gradient-to-t from-black/80 to-transparent"
          aria-hidden="true"
        />
        <span className="pointer-events-none absolute inset-x-3 bottom-2 truncate text-[11px] font-semibold text-white">
          {song.artist}
        </span>
        <Avatar
          name={song.artist}
          className="absolute -bottom-3 left-3 h-7 w-7 border-2 border-bg bg-elevated text-[10px] shadow-lg"
        />
      </div>
      <span className="block truncate text-sm font-semibold text-ink">{song.title}</span>
      <span className="mt-0.5 block truncate text-xs text-ink-tertiary">{song.artist}</span>
    </button>
  );
}

function LocalSongShelf({
  songs,
  onPlay,
  badge = false,
}: {
  songs: Song[];
  onPlay: (index: number) => void;
  badge?: boolean;
}) {
  return (
    <div className="omo-scroll -mx-4 flex gap-3.5 overflow-x-auto px-4 pb-2">
      {songs.map((song, index) =>
        badge ? (
          <CatalogCard
            key={`${song.id}-${index}`}
            title={song.title}
            subtitle={song.artist}
            artworkUrl={song.artworkUrl}
            kind="song"
            badge={song.artist}
            onClick={() => onPlay(index)}
          />
        ) : (
          <button
            key={`${song.id}-${index}`}
            type="button"
            onClick={() => onPlay(index)}
            className="group flex w-[144px] shrink-0 flex-col text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50 rounded-large"
          >
            <MediaArtwork
              path={song.artworkUrl}
              alt={song.title}
              className="aspect-square w-full rounded-large transition-transform duration-200 group-active:scale-[0.98]"
            />
            <span className="mt-2 line-clamp-1 text-sm font-semibold text-ink">{song.title}</span>
            <span className="mt-0.5 line-clamp-1 text-xs text-ink-tertiary">{song.artist}</span>
          </button>
        ),
      )}
    </div>
  );
}

function ShelfSkeleton() {
  return (
    <div className="omo-scroll -mx-4 flex gap-3.5 overflow-hidden px-4 pb-2" aria-hidden="true">
      {[0, 1, 2].map((index) => (
        <div key={index} className="w-[144px] shrink-0 animate-pulse">
          <div className="aspect-square w-full rounded-large border border-line bg-glass" />
          <div className="mt-2.5 h-3.5 w-4/5 rounded-full bg-ink/10" />
          <div className="mt-2 h-3 w-3/5 rounded-full bg-ink/5" />
        </div>
      ))}
    </div>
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

function RemoteShelf({
  title,
  query,
  filter,
  onPlaySong,
  badge = false,
}: {
  title: string;
  query: string;
  filter: "songs" | "albums" | "artists";
  onPlaySong: (songs: Song[], index: number) => void;
  badge?: boolean;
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
      <section className="mb-7">
        <SectionHeader title={title} />
        <ShelfSkeleton />
      </section>
    );
  }
  if (error) {
    return (
      <section className="mb-7">
        <SectionHeader title={title} />
        <CompactNote text={error} onRetry={() => setRevision((value) => value + 1)} />
      </section>
    );
  }
  if (items.length === 0) {
    return (
      <section className="mb-7">
        <SectionHeader title={title} />
        <CompactNote text="Nothing to recommend here yet. Try a search to explore more music." />
      </section>
    );
  }
  return (
    <section className="mb-7">
      <SectionHeader title={title} />
      <div className="omo-scroll -mx-4 flex gap-3.5 overflow-x-auto px-4 pb-2">
        {items.slice(0, 14).map((item, index) => {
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
  const [customizeOpen, setCustomizeOpen] = useState(false);

  const recentSongs = useMemo(() => uniqueHistorySongs(history, false), [history]);
  const continueSongs = useMemo(() => uniqueHistorySongs(history, true), [history]);
  const recentlyAdded = useMemo(() => {
    if (localSongs.length > 0) {
      return localSongs.slice(0, 12);
    }
    return liked.slice(0, 12);
  }, [localSongs, liked]);
  const activeList = useMemo(() => {
    if (history.length === 0) {
      return [];
    }
    const seen = new Set<string>();
    const entries = [];
    for (const entry of history) {
      const key = `${entry.id}-${entry.playedAt}`;
      if (!seen.has(key)) {
        seen.add(key);
        entries.push(entry);
      }
      if (entries.length >= 4) {
        break;
      }
    }
    return entries;
  }, [history]);
  const topArtist = history[0]?.song.artist ?? "";
  const quickQuery = topArtist ? `${topArtist} mix` : "daily mix songs";
  const songsQuery = topArtist ? `${topArtist} songs` : "popular songs";
  const albumsQuery = topArtist ? `${topArtist} albums` : "new albums";
  const artistsQuery = "popular artists";

  const displayName = profile?.displayName || profile?.username || "listener";
  const visibleOrder = settings.homeOrder.filter((key) => !settings.homeHidden.includes(key));

  function moveSection(key: HomeSectionKey, direction: -1 | 1) {
    const order = [...settings.homeOrder];
    const index = order.indexOf(key);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= order.length) {
      return;
    }
    [order[index], order[target]] = [order[target], order[index]];
    updateSettings({ homeOrder: order });
  }

  function toggleSection(key: HomeSectionKey, visible: boolean) {
    const hidden = visible
      ? settings.homeHidden.filter((item) => item !== key)
      : [...settings.homeHidden.filter((item) => item !== key), key];
    updateSettings({ homeHidden: hidden });
  }

  function renderSection(key: HomeSectionKey) {
    const title = SECTION_LABELS[key];
    switch (key) {
      case "recent":
        return (
          <section key={key} className="mb-7">
            <SectionHeader title={title} />
            {recentSongs.length > 0 ? (
              <LocalSongShelf songs={recentSongs} onPlay={(index) => playContext(recentSongs, index)} />
            ) : (
              <CompactNote text="Tracks you play will appear here for quick access." />
            )}
          </section>
        );
      case "continue":
        return (
          <section key={key} className="mb-7">
            <SectionHeader title={title} subtitle="Tracks you started but did not finish" />
            {continueSongs.length > 0 ? (
              <LocalSongShelf songs={continueSongs} onPlay={(index) => playContext(continueSongs, index)} />
            ) : (
              <CompactNote text="Start a track and leave it unfinished to pick it up here." />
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
            badge
          />
        );
      case "albums":
        return <RemoteShelf key={key} title={title} query={albumsQuery} filter="albums" onPlaySong={playContext} />;
      case "artists":
        return <RemoteShelf key={key} title={title} query={artistsQuery} filter="artists" onPlaySong={playContext} />;
      case "added":
        return (
          <section key={key} className="mb-7">
            <SectionHeader
              title={localSongs.length > 0 ? title : "Liked Songs"}
              action={
                <GlassButton variant="ghost" size="sm" onClick={() => navigate({ name: "localMusic" })}>
                  Local music
                </GlassButton>
              }
            />
            {recentlyAdded.length > 0 ? (
              <LocalSongShelf songs={recentlyAdded} onPlay={(index) => playContext(recentlyAdded, index)} />
            ) : (
              <CompactNote text="Import local files or like songs and they will show up here." />
            )}
          </section>
        );
      default:
        return null;
    }
  }

  return (
    <div className="px-4 pb-4">
      <ScreenHeader
        eyebrow={`${greeting()}, ${displayName}`}
        title="Listening Now"
        action={<IconButton icon={faSliders} label="Customize home sections" onClick={() => setCustomizeOpen(true)} />}
      />

      <section className="mb-7">
        <h2 className="sr-only">Listening Now</h2>
        {recentSongs.length > 0 ? (
          <div className="omo-scroll -mx-4 flex gap-3.5 overflow-x-auto px-4 pb-2">
            {recentSongs.slice(0, 8).map((song, index) => (
              <ListeningCard key={song.id} song={song} onPlay={() => playContext(recentSongs, index)} />
            ))}
          </div>
        ) : (
          <GlassCard className="flex flex-col items-start gap-3 px-5 py-5">
            <p className="text-sm leading-relaxed text-ink-secondary">
              Nothing has been played on this device yet. Search the public catalog or import a local file to start
              your listening shelf.
            </p>
            <GlassButton size="sm" onClick={() => switchTab({ name: "search" })}>
              Search music
            </GlassButton>
          </GlassCard>
        )}
      </section>

      {activeList.length > 0 ? (
        <section className="mb-7">
          <SectionHeader
            title="Recently played"
            action={
              <GlassButton variant="ghost" size="sm" onClick={() => navigate({ name: "history" })}>
                See all
              </GlassButton>
            }
          />
          <GlassList>
            {activeList.map((entry) => (
              <div key={`${entry.id}-${entry.playedAt}`} className="flex items-center gap-3 px-3 py-2">
                <button
                  type="button"
                  onClick={() => playContext([entry.song], 0)}
                  className="flex min-h-[52px] min-w-0 flex-1 items-center gap-3 rounded-medium text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
                  aria-label={`Play ${entry.song.title} by ${entry.song.artist}`}
                >
                  <MediaArtwork path={entry.song.artworkUrl} alt={entry.song.title} className="h-11 w-11 rounded-[12px]" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">{entry.song.title}</span>
                    <span className="mt-0.5 block truncate text-xs text-ink-secondary">
                      {entry.song.artist}
                      {entry.durationPlayedMs > 0
                        ? ` · ${entry.playbackCompleted ? "Completed" : `${formatDuration(entry.durationPlayedMs)} played`}`
                        : ""}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => playContext([entry.song], 0)}
                  aria-label={`Play ${entry.song.title}`}
                  title="Play"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink/10 text-ink transition-colors hover:bg-ink/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
                >
                  <span className="ml-0.5 block h-0 w-0 border-y-[6px] border-l-[9px] border-y-transparent border-l-ink" aria-hidden="true" />
                </button>
              </div>
            ))}
          </GlassList>
        </section>
      ) : null}

      {visibleOrder.length === 0 ? (
        <EmptyState
          icon={faCompass}
          title="Home is empty"
          description="Choose which shelves to show, or search for something to play."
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
        <p className="mb-3 text-xs leading-relaxed text-ink-secondary">
          Show or hide shelves and change their order. Recommendations use your local listening history and the music
          provider.
        </p>
        <div className="space-y-2">
          {settings.homeOrder.map((key, index) => (
            <div key={key} className="glass flex items-center gap-1 rounded-medium px-2 py-1">
              <div className="min-w-0 flex-1">
                <Toggle
                  label={SECTION_LABELS[key]}
                  checked={!settings.homeHidden.includes(key)}
                  onChange={(checked) => toggleSection(key, checked)}
                />
              </div>
              <IconButton
                icon={faArrowUp}
                label={`Move ${SECTION_LABELS[key]} up`}
                size="sm"
                disabled={index === 0}
                onClick={() => moveSection(key, -1)}
              />
              <IconButton
                icon={faArrowDown}
                label={`Move ${SECTION_LABELS[key]} down`}
                size="sm"
                disabled={index === settings.homeOrder.length - 1}
                onClick={() => moveSection(key, 1)}
              />
            </div>
          ))}
        </div>
        <div className="mt-4">
          <GlassButton variant="secondary" className="w-full" onClick={() => setCustomizeOpen(false)}>
            Done
          </GlassButton>
        </div>
      </Sheet>
    </div>
  );
}
