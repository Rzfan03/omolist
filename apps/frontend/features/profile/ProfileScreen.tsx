"use client";

import {
  faArrowRightFromBracket,
  faChartSimple,
  faChevronRight,
  faClockRotateLeft,
  faFileAudio,
  faGear,
  faHeart,
  faListUl,
  faMusic,
  faPen,
  faPlay,
} from "@fortawesome/free-solid-svg-icons";
import { useMemo, useState } from "react";
import { PlaylistCover } from "@/components/cards";
import { OmoMark } from "@/components/OmoMark";
import {
  Avatar,
  ConfirmDialog,
  EmptyState,
  GlassButton,
  GlassList,
  IconButton,
  MediaArtwork,
  Page,
  ScreenHeader,
  SectionHeader,
} from "@/components/ui";
import { Icon } from "@/lib/icons";
import { useAppStore } from "@/lib/store";
import type { Song } from "@/lib/types";
import { formatDuration } from "@/lib/utils";

function ActionRow({
  icon,
  label,
  onClick,
}: {
  icon: Parameters<typeof Icon>[0]["icon"];
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-[56px] w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink/40"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full glass text-ink-secondary">
        <Icon icon={icon} className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-ink">{label}</span>
      </span>
      <Icon icon={faChevronRight} className="h-3.5 w-3.5 shrink-0 text-ink-tertiary" />
    </button>
  );
}

export function ProfileScreen() {
  const profile = useAppStore((state) => state.profile);
  const liked = useAppStore((state) => state.liked);
  const playlists = useAppStore((state) => state.playlists);
  const history = useAppStore((state) => state.history);
  const localSongs = useAppStore((state) => state.localSongs);
  const navigate = useAppStore((state) => state.navigate);
  const switchTab = useAppStore((state) => state.switchTab);
  const playContext = useAppStore((state) => state.playContext);
  const resetProfile = useAppStore((state) => state.resetProfile);

  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const topTrack = useMemo(() => {
    const counts = new Map<string, { song: Song; plays: number }>();
    for (const entry of history) {
      const existing = counts.get(entry.song.id);
      if (existing) {
        existing.plays += 1;
      } else {
        counts.set(entry.song.id, { song: entry.song, plays: 1 });
      }
    }
    let best: { song: Song; plays: number } | null = null;
    for (const candidate of counts.values()) {
      if (!best || candidate.plays > best.plays) {
        best = candidate;
      }
    }
    return best?.song ?? null;
  }, [history]);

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
  const showcaseEmpty = topArtists.length === 0 && showcasePlaylists.length === 0 && recentFavorites.length === 0;

  async function handleReset() {
    if (resetting) {
      return;
    }
    setResetting(true);
    try {
      await resetProfile();
      setResetOpen(false);
    } finally {
      setResetting(false);
    }
  }

  return (
    <Page width="narrow">
      <ScreenHeader
        title="Profile"
        action={<IconButton icon={faGear} label="Settings" onClick={() => navigate({ name: "settings" })} />}
      />

      <section aria-label="Profile details" className="mb-5">
        <div className="relative h-48 w-full overflow-hidden rounded-[28px] sm:h-60 lg:h-72">
          {profile.bannerUri ? (
            <MediaArtwork
              path={profile.bannerUri}
              alt="Profile banner"
              className="h-full w-full rounded-none"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-ink/[0.04]">
              <OmoMark className="h-24 w-24 opacity-20 sm:h-32 sm:w-32" />
            </div>
          )}
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-bg/35 via-transparent to-transparent"
            aria-hidden="true"
          />
        </div>

        <div className="px-1 sm:px-2">
          <div className="relative z-10 -mt-12 flex items-end justify-between gap-3 sm:-mt-16">
            <Avatar
              name={displayName}
              path={profile.avatarUri}
              className="h-24 w-24 shrink-0 bg-surface text-ink-tertiary shadow-lg ring-4 ring-bg sm:h-32 sm:w-32"
            />
            <GlassButton
              size="sm"
              variant="secondary"
              className="mb-1.5 shrink-0 px-4"
              onClick={() => navigate({ name: "editProfile" })}
            >
              <Icon icon={faPen} className="h-3 w-3" />
              <span>Edit profile</span>
            </GlassButton>
          </div>

          <div className="mt-3 min-w-0">
            <h2 className="truncate text-[22px] font-bold tracking-[-0.03em] text-ink sm:text-2xl">
              {displayName}
            </h2>
            <p className="mt-0.5 truncate text-sm text-ink-tertiary">@{profile.username}</p>
            <p className="mt-2 max-w-[52ch] whitespace-pre-line text-sm leading-relaxed text-ink-secondary">
              {profile.bio || "No bio yet."}
            </p>
          </div>

          {topTrack ? (
            <button
              type="button"
              onClick={() => playContext([topTrack], 0)}
              className="glass-button mt-3 inline-flex min-h-[44px] max-w-full items-center gap-2 rounded-full px-3.5 text-left text-xs font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
            >
              <Icon icon={faPlay} className="h-3 w-3 shrink-0" />
              <span className="truncate">Top track · {topTrack.title}</span>
            </button>
          ) : null}

          <dl className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-1.5 text-sm">
            {[
              { label: "Liked", value: liked.length },
              { label: "Playlists", value: playlists.length },
              { label: "Local", value: localSongs.length },
              { label: "Plays", value: history.length },
            ].map((item) => (
              <div key={item.label} className="inline-flex items-baseline gap-1.5">
                <dd className="font-semibold tabular-nums text-ink">{item.value}</dd>
                <dt className="text-ink-secondary">{item.label}</dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <button
        type="button"
        onClick={() => navigate({ name: "wrapped" })}
        className="glass omo-press mb-6 flex w-full items-center gap-3 rounded-[22px] p-3 text-left transition-colors hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
      >
        <span className="glass-button flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] text-ink">
          <Icon icon={faChartSimple} className="h-[18px] w-[18px]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink">OMO Wrapped</span>
          <span className="mt-0.5 block truncate text-xs text-ink-tertiary">
            {totalListening > 0
              ? `${formatDuration(totalListening)} · ${history.length} plays`
              : "No plays recorded yet"}
          </span>
        </span>
        <Icon icon={faChevronRight} className="h-3.5 w-3.5 shrink-0 text-ink-tertiary" />
      </button>

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start lg:gap-8">
        <section className="mb-6">
          <SectionHeader title="Showcase" />
          {showcaseEmpty ? (
            <EmptyState
              icon={faMusic}
              title="Your showcase is waiting"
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
                        <span className="mt-2 block truncate text-xs font-semibold text-ink">{song.title}</span>
                        <span className="mt-0.5 block truncate text-[11px] text-ink-tertiary">{song.artist}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </section>

        <div className="min-w-0 space-y-4">
          <GlassList>
            <ActionRow icon={faListUl} label="Playlists" onClick={() => navigate({ name: "library" })} />
            <ActionRow icon={faClockRotateLeft} label="Listening history" onClick={() => navigate({ name: "history" })} />
            <ActionRow icon={faFileAudio} label="Local music" onClick={() => navigate({ name: "localMusic" })} />
          </GlassList>

          <GlassList>
            <ActionRow
              icon={faArrowRightFromBracket}
              label="Sign out and reset"
              onClick={() => setResetOpen(true)}
            />
          </GlassList>

          <p className="px-2 text-center text-[11px] leading-relaxed text-ink-tertiary">
            Local profile only. Not secure authentication.
          </p>
        </div>
      </div>

      <ConfirmDialog
        open={resetOpen}
        title="Sign out and reset OMO?"
        message="This deletes your local profile, profile images, playlists, liked songs, listening history, cached lyrics, imported local music, and saved queue from this device. This cannot be undone."
        confirmLabel="Reset everything"
        loading={resetting}
        onConfirm={() => void handleReset()}
        onCancel={() => setResetOpen(false)}
      />
    </Page>
  );
}
