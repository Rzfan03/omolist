"use client";

import { faArrowLeft, faPlay } from "@fortawesome/free-solid-svg-icons";
import { useEffect, useState } from "react";
import { CatalogCard } from "@/components/cards";
import { SongListSkeleton, SongRow } from "@/components/SongRow";
import {
  EmptyState,
  ErrorState,
  GlassButton,
  GlassList,
  IconButton,
  MediaArtwork,
  Page,
  SectionHeader,
  Skeleton,
} from "@/components/ui";
import { bridge } from "@/lib/bridge";
import { Icon } from "@/lib/icons";
import { useAppStore } from "@/lib/store";
import type { AlbumDetail, ArtistDetail, RemotePlaylistDetail } from "@/lib/types";
import { cn, safeError } from "@/lib/utils";

const DETAIL_RAIL = "omo-scroll omo-rail flex gap-3 overflow-x-auto pb-2";

function DetailHeader({
  title,
  subtitle,
  artworkUrl,
  round = false,
  kind = "Details",
}: {
  title: string;
  subtitle?: string;
  artworkUrl?: string | null;
  round?: boolean;
  kind?: string;
}) {
  const back = useAppStore((state) => state.back);
  return (
    <div className="mb-5">
      <div className="mb-3 flex items-center gap-2">
        <IconButton icon={faArrowLeft} label="Back" onClick={back} />
        <span className="text-sm font-semibold text-ink-secondary">{kind}</span>
      </div>
      <div className="glass-strong overflow-hidden rounded-[28px] p-4 sm:p-6">
        <div className="flex items-center gap-4 sm:gap-6">
          <MediaArtwork
            path={artworkUrl}
            alt={title}
            priority
            className={cn(
              "h-28 w-28 shrink-0 shadow-xl sm:h-36 sm:w-36 lg:h-40 lg:w-40",
              round ? "rounded-full" : "rounded-[18px] sm:rounded-[24px]",
            )}
          />
          <div className="min-w-0 flex-1">
            <h1 className="line-clamp-3 text-balance text-[24px] font-bold leading-[1.08] tracking-[-0.03em] text-ink sm:text-[30px] lg:text-[34px]">
              {title}
            </h1>
            {subtitle ? (
              <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-ink-secondary sm:text-sm">{subtitle}</p>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

function DetailLoading({ label, kind }: { label: string; kind: string }) {
  const back = useAppStore((state) => state.back);
  const isArtist = kind === "Artist";
  return (
    <Page width="narrow">
      <span className="sr-only" role="status" aria-live="polite">
        {label}
      </span>
      <div className="mb-5">
        <div className="mb-3 flex items-center gap-2">
          <IconButton icon={faArrowLeft} label="Back" onClick={back} />
          <span className="text-sm font-semibold text-ink-secondary">{kind}</span>
        </div>
        <div className="glass-strong overflow-hidden rounded-[28px] p-4 sm:p-6" aria-hidden="true">
          <div className="flex items-center gap-4 sm:gap-6">
            <Skeleton
              className={cn(
                "h-28 w-28 shrink-0 sm:h-36 sm:w-36 lg:h-40 lg:w-40",
                isArtist ? "rounded-full" : "rounded-[18px] sm:rounded-[24px]",
              )}
            />
            <div className="min-w-0 flex-1">
              <Skeleton className="h-6 w-3/4 rounded-full sm:h-7 lg:h-8" />
              <Skeleton className="mt-2.5 h-3.5 w-2/5 rounded-full" />
            </div>
          </div>
        </div>
      </div>
      {isArtist ? (
        <section className="mb-6" aria-hidden="true">
          <Skeleton className="mb-3 h-5 w-28 rounded-full" />
          <SongListSkeleton rows={6} />
        </section>
      ) : (
        <div aria-hidden="true">
          <Skeleton className="mb-4 h-12 w-full rounded-full sm:w-[180px]" />
          <SongListSkeleton rows={6} />
        </div>
      )}
    </Page>
  );
}

function DetailError({
  message,
  onRetry,
  kind,
}: {
  message: string;
  onRetry: () => void;
  kind: string;
}) {
  const back = useAppStore((state) => state.back);
  return (
    <Page width="narrow">
      <div className="mb-3 flex items-center gap-2">
        <IconButton icon={faArrowLeft} label="Back" onClick={back} />
        <span className="text-sm font-semibold text-ink-secondary">{kind}</span>
      </div>
      <ErrorState message={message} onRetry={onRetry} />
    </Page>
  );
}

export function AlbumScreen({ id }: { id: string }) {
  const playContext = useAppStore((state) => state.playContext);
  const navigate = useAppStore((state) => state.navigate);
  const [data, setData] = useState<AlbumDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError(null);
    bridge
      .providerAlbum(id)
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((err) => {
        if (!cancelled) setError(safeError(err));
      });
    return () => {
      cancelled = true;
    };
  }, [id, revision]);

  if (error) {
    return <DetailError message={error} onRetry={() => setRevision((v) => v + 1)} kind="Album" />;
  }
  if (!data) {
    return <DetailLoading label="Loading album" kind="Album" />;
  }

  const subtitle = [data.album.artistName, data.album.year, `${data.album.trackCount} tracks`]
    .filter(Boolean)
    .join(" · ");
  return (
    <Page width="narrow">
      <DetailHeader title={data.album.title} subtitle={subtitle} artworkUrl={data.album.artworkUrl} kind="Album" />
      {data.description ? <p className="mb-4 text-sm leading-relaxed text-ink-secondary">{data.description}</p> : null}
      {data.songs.length > 0 ? (
        <GlassButton className="mb-4 w-full sm:w-auto sm:min-w-[180px]" onClick={() => playContext(data.songs, 0)}>
          <Icon icon={faPlay} className="h-3.5 w-3.5" />
          Play album
        </GlassButton>
      ) : null}
      {data.songs.length === 0 ? (
        <EmptyState title="No playable tracks" />
      ) : (
        <GlassList className="px-1 py-1">
          {data.songs.map((song, index) => (
            <SongRow key={song.id} song={song} index={index} onPlay={() => playContext(data.songs, index)} />
          ))}
        </GlassList>
      )}
      {data.otherVersions.length > 0 ? (
        <section className="mt-7">
          <SectionHeader title="Other versions" />
          <div className={DETAIL_RAIL}>
            {data.otherVersions.map((album) => (
              <CatalogCard
                key={album.id}
                title={album.title}
                subtitle={album.artistName}
                artworkUrl={album.artworkUrl}
                kind="album"
                className="w-[144px] sm:w-[160px]"
                onClick={() => navigate({ name: "album", id: album.id })}
              />
            ))}
          </div>
        </section>
      ) : null}
    </Page>
  );
}

export function ArtistScreen({ id }: { id: string }) {
  const playContext = useAppStore((state) => state.playContext);
  const navigate = useAppStore((state) => state.navigate);
  const [data, setData] = useState<ArtistDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError(null);
    bridge
      .providerArtist(id)
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((err) => {
        if (!cancelled) setError(safeError(err));
      });
    return () => {
      cancelled = true;
    };
  }, [id, revision]);

  if (error) {
    return <DetailError message={error} onRetry={() => setRevision((v) => v + 1)} kind="Artist" />;
  }
  if (!data) {
    return <DetailLoading label="Loading artist" kind="Artist" />;
  }

  return (
    <Page width="narrow">
      <DetailHeader
        title={data.artist.name}
        subtitle={data.artist.description || "Artist"}
        artworkUrl={data.artist.artworkUrl}
        round
        kind="Artist"
      />
      {data.description ? <p className="mb-4 text-sm leading-relaxed text-ink-secondary">{data.description}</p> : null}
      {data.topSongs.length > 0 ? (
        <section className="mb-6">
          <div className="mb-2 flex items-center justify-between gap-2">
            <SectionHeader className="mb-0" title="Popular" />
            <GlassButton size="sm" onClick={() => playContext(data.topSongs, 0)}>
              <Icon icon={faPlay} className="h-3 w-3" />
              Play
            </GlassButton>
          </div>
          <GlassList className="px-1 py-1">
            {data.topSongs.slice(0, 8).map((song, index) => (
              <SongRow
                key={song.id}
                song={song}
                index={index}
                onPlay={() => playContext(data.topSongs, index)}
              />
            ))}
          </GlassList>
        </section>
      ) : null}
      {data.albums.length > 0 ? (
        <section className="mb-6">
          <SectionHeader title="Albums" />
          <div className={DETAIL_RAIL}>
            {data.albums.map((album) => (
              <CatalogCard
                key={album.id}
                title={album.title}
                subtitle={album.year ? String(album.year) : album.artistName}
                artworkUrl={album.artworkUrl}
                kind="album"
                className="w-[144px] sm:w-[160px]"
                onClick={() => navigate({ name: "album", id: album.id })}
              />
            ))}
          </div>
        </section>
      ) : null}
      {data.singles.length > 0 ? (
        <section className="mb-6">
          <SectionHeader title="Singles" />
          <div className={DETAIL_RAIL}>
            {data.singles.map((album) => (
              <CatalogCard
                key={album.id}
                title={album.title}
                subtitle={album.year ? String(album.year) : album.artistName}
                artworkUrl={album.artworkUrl}
                kind="album"
                className="w-[144px] sm:w-[160px]"
                onClick={() => navigate({ name: "album", id: album.id })}
              />
            ))}
          </div>
        </section>
      ) : null}
      {data.playlists.length > 0 ? (
        <section className="mb-6">
          <SectionHeader title="Playlists" />
          <div className={DETAIL_RAIL}>
            {data.playlists.map((playlist) => (
              <CatalogCard
                key={playlist.id}
                title={playlist.name}
                subtitle={playlist.author}
                artworkUrl={playlist.artworkUrl}
                kind="playlist"
                className="w-[144px] sm:w-[160px]"
                onClick={() => navigate({ name: "remotePlaylist", id: playlist.id })}
              />
            ))}
          </div>
        </section>
      ) : null}
    </Page>
  );
}

export function RemotePlaylistScreen({ id }: { id: string }) {
  const playContext = useAppStore((state) => state.playContext);
  const [data, setData] = useState<RemotePlaylistDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError(null);
    bridge
      .providerPlaylist(id)
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((err) => {
        if (!cancelled) setError(safeError(err));
      });
    return () => {
      cancelled = true;
    };
  }, [id, revision]);

  if (error) {
    return <DetailError message={error} onRetry={() => setRevision((v) => v + 1)} kind="Playlist" />;
  }
  if (!data) {
    return <DetailLoading label="Loading playlist" kind="Playlist" />;
  }

  const subtitle = [data.playlist.author, data.playlist.trackCount ? `${data.playlist.trackCount} tracks` : null]
    .filter(Boolean)
    .join(" · ");
  return (
    <Page width="narrow">
      <DetailHeader title={data.playlist.name} subtitle={subtitle} artworkUrl={data.playlist.artworkUrl} kind="Playlist" />
      {data.playlist.description ? (
        <p className="mb-4 text-sm leading-relaxed text-ink-secondary">{data.playlist.description}</p>
      ) : null}
      {data.songs.length > 0 ? (
        <GlassButton className="mb-4 w-full sm:w-auto sm:min-w-[180px]" onClick={() => playContext(data.songs, 0)}>
          <Icon icon={faPlay} className="h-3.5 w-3.5" />
          Play playlist
        </GlassButton>
      ) : null}
      {data.songs.length === 0 ? (
        <EmptyState title="No playable tracks" />
      ) : (
        <GlassList className="px-1 py-1">
          {data.songs.map((song, index) => (
            <SongRow
              key={`${song.id}-${index}`}
              song={song}
              index={index}
              onPlay={() => playContext(data.songs, index)}
            />
          ))}
        </GlassList>
      )}
    </Page>
  );
}
