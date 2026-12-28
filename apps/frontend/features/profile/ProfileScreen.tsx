"use client";

import {
  faArrowRightFromBracket,
  faChartSimple,
  faChevronRight,
  faClockRotateLeft,
  faFileAudio,
  faGear,
  faHeart,
  faHistory,
  faListUl,
  faPen,
  faPlay,
  faMusic,
} from "@fortawesome/free-solid-svg-icons";
import { useMemo, useState } from "react";
import { OmoMark } from "@/components/OmoMark";
import {
  ConfirmDialog,
  EmptyState,
  GlassCard,
  MediaArtwork,
  SectionHeader,
} from "@/components/ui";
import { Icon } from "@/lib/icons";
import { useAppStore } from "@/lib/store";
import { formatDuration } from "@/lib/utils";

function ActionRow({
  icon,
  label,
  description,
  onClick,
  tone = "default",
}: {
  icon: Parameters<typeof Icon>[0]["icon"];
  label: string;
  description?: string;
  onClick: () => void;
  tone?: "default" | "danger";
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-[56px] w-full items-center gap-3 rounded-medium px-3 py-2.5 text-left transition-colors hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-glass text-ink-secondary">
        <Icon icon={icon} className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={tone === "danger" ? "block text-sm font-medium text-ink" : "block text-sm font-medium text-ink"}>
          {label}
        </span>
        {description ? <span className="mt-0.5 block text-xs text-ink-tertiary">{description}</span> : null}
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
  const playContext = useAppStore((state) => state.playContext);
  const resetProfile = useAppStore((state) => state.resetProfile);

  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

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

  const favoritePlaylists = useMemo(() => playlists.filter((item) => item.isFavorite).slice(0, 4), [playlists]);
  const recentFavorites = useMemo(() => liked.slice(0, 6), [liked]);
  const totalListening = useMemo(
    () => history.reduce((total, entry) => total + (entry.durationPlayedMs || 0), 0),
    [history],
  );

  if (!profile) {
    return null;
  }

  const displayName = profile.displayName || profile.username;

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
    <div className="px-4 pb-4">
      <div className="relative mb-4 mt-1 overflow-hidden rounded-xl border border-line bg-surface">
        <div className="relative h-36 w-full sm:h-44">
          <MediaArtwork
            path={profile.bannerUri}
            alt="Profile banner"
            className="h-full w-full rounded-none border-0"
          />
          {!profile.bannerUri ? (
            <div className="absolute inset-0 flex items-center justify-center">
              <OmoMark className="h-20 w-20 opacity-25" />
            </div>
          ) : null}
        </div>
        <div className="relative px-4 pb-4">
          <div className="-mt-10 mb-3 flex items-end justify-between gap-3">
            <div className="h-[84px] w-[84px] overflow-hidden rounded-full border-4 border-surface bg-surface">
              <MediaArtwork
                path={profile.avatarUri}
                alt={`${displayName} avatar`}
                className="h-full w-full rounded-full border-0 text-ink-tertiary"
              />
            </div>
            <button
              type="button"
              onClick={() => navigate({ name: "editProfile" })}
              className="glass mb-1 inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-sm font-medium text-ink transition-colors hover:bg-ink/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
            >
              <Icon icon={faPen} className="h-3.5 w-3.5" />
              Edit profile
            </button>
          </div>
          <h1 className="truncate text-xl font-semibold tracking-[-0.01em] text-ink">{displayName}</h1>
          <p className="mt-0.5 text-sm text-ink-tertiary">@{profile.username}</p>
          {profile.bio ? (
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-secondary">{profile.bio}</p>
          ) : (
            <p className="mt-2 text-sm text-ink-tertiary">No bio yet. Add one from Edit profile.</p>
          )}
        </div>
      </div>

      <div className="mb-5 grid grid-cols-4 gap-2">
        {[
          { label: "Liked", value: liked.length },
          { label: "Playlists", value: playlists.length },
          { label: "Local", value: localSongs.length },
          { label: "Plays", value: history.length },
        ].map((stat) => (
          <GlassCard key={stat.label} className="px-2 py-3 text-center">
            <p className="text-lg font-semibold tabular-nums text-ink">{stat.value}</p>
            <p className="mt-0.5 text-[11px] text-ink-tertiary">{stat.label}</p>
          </GlassCard>
        ))}
      </div>

      <GlassCard strong className="mb-5 flex items-center gap-4 p-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-large border border-line bg-glass text-ink">
          <Icon icon={faChartSimple} className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">OMO Wrapped</p>
          <p className="mt-0.5 text-xs leading-relaxed text-ink-tertiary">
            {totalListening > 0
              ? `${formatDuration(totalListening)} listened across ${history.length} plays on this device.`
              : "Build your story from real listening history on this device."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate({ name: "wrapped" })}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-medium text-bg transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
        >
          Open
        </button>
      </GlassCard>

      <section className="mb-6">
        <SectionHeader title="Showcase" subtitle="Pinned from your local library" />
        {topArtists.length === 0 && favoritePlaylists.length === 0 && recentFavorites.length === 0 ? (
          <EmptyState
            icon={faMusic}
            title="Your showcase is waiting"
            description="Play tracks, like songs, and mark favorite playlists to fill this space."
          />
        ) : (
          <div className="space-y-4">
            {topArtists.length > 0 ? (
              <div>
                <p className="mb-2 text-xs font-medium uppercase tracking-[0.12em] text-ink-tertiary">Top artists</p>
                <div className="omo-scroll -mx-1 flex gap-3 overflow-x-auto px-1 pb-1">
                  {topArtists.map((artist) => (
                    <div key={artist.name} className="w-[84px] shrink-0 text-center">
                      <MediaArtwork
                        path={artist.artworkUrl}
                        alt={artist.name}
                        className="mx-auto aspect-square w-full rounded-full"
                      />
                      <p className="mt-1.5 truncate text-xs font-medium text-ink">{artist.name}</p>
                      <p className="text-[10px] text-ink-tertiary">{artist.plays} plays</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {favoritePlaylists.length > 0 ? (
              <div>
                <p className="mb-2 text-xs font-medium uppercase tracking-[0.12em] text-ink-tertiary">
                  Favorite playlists
                </p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {favoritePlaylists.map((playlist) => (
                    <button
                      key={playlist.id}
                      type="button"
                      onClick={() => navigate({ name: "playlist", id: playlist.id })}
                      className="flex items-center gap-3 rounded-large border border-line bg-glass p-2 text-left transition-colors hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
                    >
                      <MediaArtwork
                        path={playlist.artworkUri}
                        alt={playlist.name}
                        icon={faListUl}
                        className="h-11 w-11 rounded-medium"
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-ink">{playlist.name}</span>
                        <span className="block text-[11px] text-ink-tertiary">{playlist.trackCount} tracks</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {recentFavorites.length > 0 ? (
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-xs font-medium uppercase tracking-[0.12em] text-ink-tertiary">Liked songs</p>
                  <button
                    type="button"
                    onClick={() => {
                      playContext(recentFavorites, 0);
                    }}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-2 text-xs text-ink-secondary hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
                  >
                    <Icon icon={faPlay} className="h-3 w-3" />
                    Play
                  </button>
                </div>
                <div className="omo-scroll -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                  {recentFavorites.map((song, index) => (
                    <button
                      key={song.id}
                      type="button"
                      onClick={() => playContext(recentFavorites, index)}
                      className="w-[112px] shrink-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40 rounded-large"
                    >
                      <MediaArtwork
                        path={song.artworkUrl}
                        alt={song.title}
                        icon={faHeart}
                        className="aspect-square w-full rounded-large"
                      />
                      <span className="mt-1.5 block truncate text-xs font-medium text-ink">{song.title}</span>
                      <span className="block truncate text-[11px] text-ink-tertiary">{song.artist}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        )}
      </section>

      <section className="mb-6">
        <SectionHeader title="Profile" />
        <GlassCard className="divide-y divide-line px-1 py-1">
          <ActionRow
            icon={faGear}
            label="Settings"
            description="Appearance, playback, audio, data, and about"
            onClick={() => navigate({ name: "settings" })}
          />
          <ActionRow
            icon={faClockRotateLeft}
            label="Listening history"
            description="Recent plays recorded on this device"
            onClick={() => navigate({ name: "history" })}
          />
          <ActionRow
            icon={faFileAudio}
            label="Local music"
            description="Import and manage audio files from this device"
            onClick={() => navigate({ name: "localMusic" })}
          />
          <ActionRow
            icon={faHistory}
            label="OMO Wrapped"
            description="Weekly, monthly, yearly, and custom recaps"
            onClick={() => navigate({ name: "wrapped" })}
          />
        </GlassCard>
      </section>

      <section className="mb-4">
        <GlassCard className="px-1 py-1">
          <ActionRow
            icon={faArrowRightFromBracket}
            label="Sign out and reset"
            description="Deletes profile, playlists, likes, history, and imported music"
            onClick={() => setResetOpen(true)}
            tone="danger"
          />
        </GlassCard>
      </section>

      <p className="px-2 text-center text-[11px] leading-relaxed text-ink-tertiary">
        This local profile is not secure authentication and does not protect your data on this device.
      </p>

      <ConfirmDialog
        open={resetOpen}
        title="Sign out and reset OMO?"
        message="This deletes your local profile, profile images, playlists, liked songs, listening history, cached lyrics, imported local music, and saved queue from this device. This cannot be undone."
        confirmLabel="Reset everything"
        loading={resetting}
        onConfirm={() => void handleReset()}
        onCancel={() => setResetOpen(false)}
      />
    </div>
  );
}
