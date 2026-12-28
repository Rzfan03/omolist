"use client";

import { faArrowLeft, faPlay } from "@fortawesome/free-solid-svg-icons";
import { useEffect, useState } from "react";
import { CatalogCard } from "@/components/cards";
import { SongRow } from "@/components/SongRow";
import {
  EmptyState,
  ErrorState,
  GlassButton,
  GlassList,
  IconButton,
  LoadingState,
  MediaArtwork,
  SectionHeader,
} from "@/components/ui";
import { bridge } from "@/lib/bridge";
import { Icon } from "@/lib/icons";
import { useAppStore } from "@/lib/store";
import type { AlbumDetail, ArtistDetail, RemotePlaylistDetail } from "@/lib/types";
import { safeError } from "@/lib/utils";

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
      <div className="glass-strong overflow-hidden rounded-[28px] p-4">
        <div className="flex items-center gap-4">
          <MediaArtwork
            path={artworkUrl}
            alt={title}
            className={
              round
                ? "h-28 w-28 rounded-full border border-line shadow-xl"
                : "h-28 w-28 rounded-[18px] border border-line shadow-xl"
            }
          />
          <div className="min-w-0 flex-1">
            <h1 className="line-clamp-3 text-balance text-[24px] font-bold leading-tight tracking-[-0.03em] text-ink">
              {title}
            </h1>
            {subtitle ? <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-ink-secondary">{subtitle}</p> : null}
          </div>
        </div>
      </div>
    </div>
  );
}

function BackOnly() {
  const back = useAppStore((state) => state.back);
  return <IconButton icon={faArrowLeft} label="Back" onClick={back} />;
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
    return (
      <div className="px-4">
        <BackOnly />
        <ErrorState className="mt-4" message={error} onRetry={() => setRevision((v) => v + 1)} />
      </div>
    );
  }
  if (!data) {
    return (
      <div className="px-4">
        <LoadingState label="Loading album" />
      </div>
    );
  }

  const subtitle = [data.album.artistName, data.album.year, `${data.album.trackCount} tracks`]
    .filter(Boolean)
    .join(" · ");
  return (
    <div className="px-4 pb-4">
      <DetailHeader title={data.album.title} subtitle={subtitle} artworkUrl={data.album.artworkUrl} kind="Album" />
      {data.description ? <p className="mb-4 text-sm leading-relaxed text-ink-secondary">{data.description}</p> : null}
      {data.songs.length > 0 ? (
        <GlassButton className="mb-4 w-full" onClick={() => playContext(data.songs, 0)}>
          <Icon icon={faPlay} className="h-3.5 w-3.5" />
          Play album
        </GlassButton>
      ) : null}
      {data.songs.length === 0 ? (
        <EmptyState
          title="No playable tracks"
          description="Tracks in this album are not available from the music provider."
        />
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
          <div className="omo-scroll -mx-1 flex gap-3 overflow-x-auto px-1 pb-2">
            {data.otherVersions.map((album) => (
              <CatalogCard
                key={album.id}
                title={album.title}
                subtitle={album.artistName}
                artworkUrl={album.artworkUrl}
                kind="album"
                onClick={() => navigate({ name: "album", id: album.id })}
              />
            ))}
          </div>
        </section>
      ) : null}
    </div>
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
    return (
      <div className="px-4">
        <BackOnly />
        <ErrorState className="mt-4" message={error} onRetry={() => setRevision((v) => v + 1)} />
      </div>
    );
  }
  if (!data) {
    return (
      <div className="px-4">
        <LoadingState label="Loading artist" />
      </div>
    );
  }

  return (
    <div className="px-4 pb-4">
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
          <div className="omo-scroll -mx-1 flex gap-3 overflow-x-auto px-1 pb-2">
            {data.albums.map((album) => (
              <CatalogCard
                key={album.id}
                title={album.title}
                subtitle={album.year ? String(album.year) : album.artistName}
                artworkUrl={album.artworkUrl}
                kind="album"
                onClick={() => navigate({ name: "album", id: album.id })}
              />
            ))}
          </div>
        </section>
      ) : null}
      {data.singles.length > 0 ? (
        <section className="mb-6">
          <SectionHeader title="Singles" />
          <div className="omo-scroll -mx-1 flex gap-3 overflow-x-auto px-1 pb-2">
            {data.singles.map((album) => (
              <CatalogCard
                key={album.id}
                title={album.title}
                subtitle={album.year ? String(album.year) : album.artistName}
                artworkUrl={album.artworkUrl}
                kind="album"
                onClick={() => navigate({ name: "album", id: album.id })}
              />
            ))}
          </div>
        </section>
      ) : null}
      {data.playlists.length > 0 ? (
        <section className="mb-6">
          <SectionHeader title="Playlists" />
          <div className="omo-scroll -mx-1 flex gap-3 overflow-x-auto px-1 pb-2">
            {data.playlists.map((playlist) => (
              <CatalogCard
                key={playlist.id}
                title={playlist.name}
                subtitle={playlist.author}
                artworkUrl={playlist.artworkUrl}
                kind="playlist"
                onClick={() => navigate({ name: "remotePlaylist", id: playlist.id })}
              />
            ))}
          </div>
        </section>
      ) : null}
    </div>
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
    return (
      <div className="px-4">
        <BackOnly />
        <ErrorState className="mt-4" message={error} onRetry={() => setRevision((v) => v + 1)} />
      </div>
    );
  }
  if (!data) {
    return (
      <div className="px-4">
        <LoadingState label="Loading playlist" />
      </div>
    );
  }

  const subtitle = [data.playlist.author, data.playlist.trackCount ? `${data.playlist.trackCount} tracks` : null]
    .filter(Boolean)
    .join(" · ");
  return (
    <div className="px-4 pb-4">
      <DetailHeader title={data.playlist.name} subtitle={subtitle} artworkUrl={data.playlist.artworkUrl} kind="Playlist" />
      {data.playlist.description ? (
        <p className="mb-4 text-sm leading-relaxed text-ink-secondary">{data.playlist.description}</p>
      ) : null}
      {data.songs.length > 0 ? (
        <GlassButton className="mb-4 w-full" onClick={() => playContext(data.songs, 0)}>
          <Icon icon={faPlay} className="h-3.5 w-3.5" />
          Play playlist
        </GlassButton>
      ) : null}
      {data.songs.length === 0 ? (
        <EmptyState
          title="No playable tracks"
          description="Tracks in this playlist are not available from the music provider."
        />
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
    </div>
  );
}
