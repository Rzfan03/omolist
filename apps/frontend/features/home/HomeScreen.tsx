"use client";

import { faMagnifyingGlass, faXmark } from "@fortawesome/free-solid-svg-icons";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { SongRow } from "@/components/SongRow";
import {
  EmptyState,
  ErrorState,
  GlassButton,
  GlassList,
  Page,
  ScreenHeader,
  SectionHeader,
  SkeletonRows,
} from "@/components/ui";
import { bridge } from "@/lib/bridge";
import { Icon } from "@/lib/icons";
import { useAppStore } from "@/lib/store";
import type { Song } from "@/lib/types";
import { greeting, parseCatalogSong, safeError } from "@/lib/utils";

const SONG_LIMIT = 8;

export function HomeScreen() {
  const profile = useAppStore((state) => state.profile);
  const history = useAppStore((state) => state.history);
  const localSongs = useAppStore((state) => state.localSongs);
  const liked = useAppStore((state) => state.liked);
  const playContext = useAppStore((state) => state.playContext);
  const navigate = useAppStore((state) => state.navigate);
  const switchTab = useAppStore((state) => state.switchTab);

  const [searchValue, setSearchValue] = useState("");
  const [remoteSongs, setRemoteSongs] = useState<Song[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  const displayName = profile?.displayName || profile?.username || "listener";
  const topArtist = history[0]?.song.artist ?? "";
  const songsQuery = topArtist ? `${topArtist} songs` : "popular songs";

  const personalSongs = useMemo(() => {
    const seen = new Set<string>();
    const list: Song[] = [];
    const push = (song: Song) => {
      if (list.length >= SONG_LIMIT || seen.has(song.id)) {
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

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    bridge
      .providerSearch(songsQuery, "songs")
      .then((result) => {
        if (cancelled) {
          return;
        }
        setRemoteSongs(
          result.items
            .filter((item) => item.kind === "song")
            .map((item) => parseCatalogSong(item)),
        );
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
  }, [songsQuery, revision]);

  const songs = useMemo(() => {
    const seen = new Set(personalSongs.map((song) => song.id));
    const list = [...personalSongs];
    for (const song of remoteSongs) {
      if (list.length >= SONG_LIMIT) {
        break;
      }
      if (!seen.has(song.id)) {
        seen.add(song.id);
        list.push(song);
      }
    }
    return list;
  }, [personalSongs, remoteSongs]);

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = searchValue.trim();
    navigate(trimmed ? { name: "search", query: trimmed } : { name: "search" });
  }

  return (
    <Page>
      <ScreenHeader eyebrow={`${greeting()}, ${displayName}`} title="Listen Now" />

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

      <section>
        <SectionHeader title="Songs" />
        {songs.length > 0 ? (
          <>
            <GlassList>
              {songs.map((song, index) => (
                <SongRow
                  key={`${song.id}-${index}`}
                  song={song}
                  index={index}
                  onPlay={() => playContext(songs, index)}
                />
              ))}
            </GlassList>
            {error ? (
              <p className="mt-3 flex items-center justify-between gap-3 px-1 text-xs text-ink-tertiary">
                <span>Recommendations could not load.</span>
                <button
                  type="button"
                  onClick={() => setRevision((value) => value + 1)}
                  className="rounded-full px-3 py-2 text-xs font-semibold text-ink hover:bg-ink/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
                >
                  Try again
                </button>
              </p>
            ) : null}
          </>
        ) : loading ? (
          <SkeletonRows rows={6} />
        ) : error ? (
          <ErrorState message={error} onRetry={() => setRevision((value) => value + 1)} />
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
      </section>
    </Page>
  );
}
