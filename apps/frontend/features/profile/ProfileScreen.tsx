"use client";

import {
  faChartSimple,
  faChevronRight,
  faGear,
  faHeart,
  faMusic,
  faPen,
  faPlay,
} from "@fortawesome/free-solid-svg-icons";
import { useMemo } from "react";
import { PlaylistCover } from "@/components/cards";
import {
  Avatar,
  EmptyState,
  GlassButton,
  IconButton,
  MediaArtwork,
  Page,
  ScreenHeader,
  SectionHeader,
} from "@/components/ui";
import { Icon } from "@/lib/icons";
import { useAppStore } from "@/lib/store";
import { formatLongDuration } from "@/lib/utils";

export function ProfileScreen() {
  const profile = useAppStore((state) => state.profile);
  const liked = useAppStore((state) => state.liked);
  const playlists = useAppStore((state) => state.playlists);
  const history = useAppStore((state) => state.history);
  const localSongs = useAppStore((state) => state.localSongs);
  const navigate = useAppStore((state) => state.navigate);
  const switchTab = useAppStore((state) => state.switchTab);
  const playContext = useAppStore((state) => state.playContext);

  const topArtists = useMemo(() => {
    const counts = new Map<string, { name: string; artworkUrl: string | null; plays: number }>();
    for (const entry of history) {
      const name = entry.song.artist || "Unknown artist";
      const existing = counts.get(name);
      if (existing) {
        existing.plays += 1;
      } else {
        counts.set(name, { name, artworkUrl: entry.song.artworkUrl, plays: 1 });
      }
    }
    return [...counts.values()].sort((a, b) => b.plays - a.plays).slice(0, 6);
  }, [history]);

  const showcasePlaylists = useMemo(
    () => [...playlists].sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite)).slice(0, 8),
    [playlists],
  );
  const recentFavorites = useMemo(() => liked.slice(0, 6), [liked]);
  const totalListening = useMemo(
    () => history.reduce((total, entry) => total + (entry.durationPlayedMs || 0), 0),
    [history],
  );

  if (!profile) {
    return null;
  }

  const displayName = profile.displayName || profile.username;
  const showcaseEmpty =
    topArtists.length === 0 && showcasePlaylists.length === 0 && recentFavorites.length === 0;

  const wrappedDetail =
    history.length > 0
      ? `${formatLongDuration(totalListening)} · ${history.length} ${history.length === 1 ? "play" : "plays"}`
      : "No plays yet";

  const stats = [
    { label: "Liked", value: liked.length },
    { label: "Playlists", value: playlists.length },
    { label: "Local", value: localSongs.length },
    { label: "Plays", value: history.length },
  ];

  return (
    <Page width="narrow">
      <ScreenHeader
        title="Profile"
        action={
          <IconButton icon={faGear} label="Settings" onClick={() => navigate({ name: "settings" })} />
        }
      />

      <section aria-label="Profile details" className="mb-6">
        {profile.bannerUri ? (
          <div className="mb-4 overflow-hidden rounded-large">
            <MediaArtwork
              path={profile.bannerUri}
              alt="Profile banner"
              className="aspect-[16/6] max-h-48 w-full rounded-none"
              priority
            />
          </div>
        ) : null}

        <div className="flex items-center gap-3 sm:gap-4">
          <Avatar
            name={displayName}
            path={profile.avatarUri}
            className="h-16 w-16 bg-surface text-base text-ink-secondary shadow-sm sm:h-20 sm:w-20 sm:text-lg"
          />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-xl font-bold tracking-[-0.02em] text-ink sm:text-2xl">
              {displayName}
            </h2>
            <p className="mt-0.5 truncate text-sm text-ink-secondary">@{profile.username}</p>
          </div>
          <GlassButton
            size="sm"
            variant="secondary"
            aria-label="Edit profile"
            className="shrink-0 px-3.5"
            onClick={() => navigate({ name: "editProfile" })}
          >
            <Icon icon={faPen} className="h-3 w-3" />
            Edit
          </GlassButton>
        </div>

        {profile.bio ? (
          <p className="mt-3 max-w-[52ch] whitespace-pre-line text-sm leading-relaxed text-ink-secondary">
            {profile.bio}
          </p>
        ) : null}

        <ul aria-label="Profile stats" className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
          {stats.map((item) => (
            <li key={item.label} className="whitespace-nowrap">
              <span className="font-semibold tabular-nums text-ink">{item.value}</span>{" "}
              <span className="text-ink-secondary">{item.label}</span>
            </li>
          ))}
        </ul>
      </section>

      <button
        type="button"
        onClick={() => navigate({ name: "wrapped" })}
        className="glass omo-press mb-6 flex w-full items-center gap-3 rounded-large p-4 text-left transition-colors hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
      >
        <Icon icon={faChartSimple} className="h-[18px] w-[18px] shrink-0 text-ink-secondary" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink">OMO Wrapped</span>
          <span className="mt-0.5 block truncate text-xs text-ink-tertiary">{wrappedDetail}</span>
        </span>
        <Icon icon={faChevronRight} className="h-3.5 w-3.5 shrink-0 text-ink-tertiary" />
      </button>

      <section className="mb-6">
        <SectionHeader title="Your music" />
        {showcaseEmpty ? (
          <EmptyState
            icon={faMusic}
            title="No saved music yet"
            description="Liked songs, playlists, and top artists show up here."
            action={
              <GlassButton size="sm" variant="secondary" onClick={() => switchTab({ name: "search" })}>
                Find music
              </GlassButton>
            }
          />
        ) : (
          <div className="space-y-5">
            {showcasePlaylists.length > 0 ? (
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-ink">Playlists</h3>
                  <button
                    type="button"
                    onClick={() => navigate({ name: "library" })}
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-full px-2 text-xs font-medium text-ink-secondary hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
                  >
                    See all
                    <Icon icon={faChevronRight} className="h-3 w-3" />
                  </button>
                </div>
                <div className="omo-scroll omo-rail flex gap-3 overflow-x-auto pb-2">
                  {showcasePlaylists.map((playlist) => (
                    <button
                      key={playlist.id}
                      type="button"
                      onClick={() => navigate({ name: "playlist", id: playlist.id })}
                      className="group w-[148px] shrink-0 rounded-large text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
                    >
                      <PlaylistCover
                        title={playlist.name}
                        artworkUrl={playlist.artworkUri}
                        className="w-full transition-transform duration-200 group-active:scale-[0.98]"
                      />
                      <p className="mt-2 truncate text-sm font-semibold text-ink">{playlist.name}</p>
                      <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-ink-tertiary">
                        {playlist.isFavorite ? <Icon icon={faHeart} className="h-2.5 w-2.5" /> : null}
                        {playlist.trackCount} {playlist.trackCount === 1 ? "track" : "tracks"}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {topArtists.length > 0 ? (
              <div>
                <h3 className="mb-2 text-sm font-semibold text-ink">Top artists</h3>
                <div className="omo-scroll omo-rail flex gap-4 overflow-x-auto pb-2">
                  {topArtists.map((artist) => (
                    <div key={artist.name} className="w-[92px] shrink-0 text-center">
                      <MediaArtwork
                        path={artist.artworkUrl}
                        alt={artist.name}
                        className="mx-auto aspect-square w-full rounded-full"
                      />
                      <p className="mt-2 truncate text-xs font-semibold text-ink">{artist.name}</p>
                      <p className="mt-0.5 text-[11px] text-ink-tertiary">
                        {artist.plays} {artist.plays === 1 ? "play" : "plays"}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {recentFavorites.length > 0 ? (
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-ink">Liked songs</h3>
                  <button
                    type="button"
                    onClick={() => playContext(recentFavorites, 0)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-2 text-xs font-medium text-ink-secondary hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
                  >
                    <Icon icon={faPlay} className="h-3 w-3" />
                    Play
                  </button>
                </div>
                <div className="omo-scroll omo-rail flex gap-3 overflow-x-auto pb-2">
                  {recentFavorites.map((song, index) => (
                    <button
                      key={song.id}
                      type="button"
                      onClick={() => playContext(recentFavorites, index)}
                      className="w-[124px] shrink-0 rounded-large text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
                    >
                      <MediaArtwork
                        path={song.artworkUrl}
                        alt={song.title}
                        icon={faHeart}
                        className="aspect-square w-full rounded-large"
                      />
                      <span className="mt-2 block truncate text-xs font-semibold text-ink">
                        {song.title}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-ink-tertiary">
                        {song.artist}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        )}
      </section>

    </Page>
  );
}
