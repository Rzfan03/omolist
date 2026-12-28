"use client";

import { faListUl, faPlus } from "@fortawesome/free-solid-svg-icons";
import { useState } from "react";
import { EmptyState, GlassButton, MediaArtwork, Sheet, TextInput } from "@/components/ui";
import { Icon } from "@/lib/icons";
import { useAppStore } from "@/lib/store";
import { formatDuration } from "@/lib/utils";

export function PlaylistPicker() {
  const song = useAppStore((state) => state.addToPlaylistSong);
  const close = useAppStore((state) => state.closeAddToPlaylist);
  const playlists = useAppStore((state) => state.playlists);
  const addSongToPlaylist = useAppStore((state) => state.addSongToPlaylist);
  const createPlaylist = useAppStore((state) => state.createPlaylist);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleCreate() {
    if (!song || !name.trim() || busy) {
      return;
    }
    setBusy(true);
    const playlist = await createPlaylist(name.trim(), null);
    if (playlist) {
      await addSongToPlaylist(playlist.id, song);
      setName("");
      setBusy(false);
      close();
      return;
    }
    setBusy(false);
  }

  return (
    <Sheet open={Boolean(song)} onClose={close} title={song ? `Add to playlist` : "Add to playlist"}>
      {song ? (
        <div className="mb-4 flex items-center gap-3 rounded-medium border border-line bg-glass px-3 py-2.5">
          <MediaArtwork path={song.artworkUrl} alt={song.title} className="h-10 w-10" />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-ink">{song.title}</p>
            <p className="truncate text-xs text-ink-tertiary">
              {song.artist} · {formatDuration(song.durationMs)}
            </p>
          </div>
        </div>
      ) : null}
      <div className="mb-4 flex items-end gap-2">
        <TextInput
          label="New playlist"
          placeholder="Playlist name"
          value={name}
          maxLength={80}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              void handleCreate();
            }
          }}
          className="flex-1"
        />
        <GlassButton onClick={() => void handleCreate()} loading={busy} disabled={!name.trim()} className="mb-[1px]">
          <Icon icon={faPlus} className="h-3.5 w-3.5" />
          Create
        </GlassButton>
      </div>
      {playlists.length === 0 ? (
        <EmptyState
          icon={faListUl}
          title="No playlists yet"
          description="Create a playlist above, then this song will be added to it."
        />
      ) : (
        <div className="space-y-1.5">
          {playlists.map((playlist) => (
            <button
              key={playlist.id}
              type="button"
              onClick={() => {
                if (!song) {
                  return;
                }
                void addSongToPlaylist(playlist.id, song);
                close();
              }}
              className="flex min-h-[56px] w-full items-center gap-3 rounded-medium px-2 py-1.5 text-left transition-colors hover:bg-ink/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
            >
              <MediaArtwork path={playlist.artworkUri} alt={playlist.name} className="h-10 w-10" icon={faListUl} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-ink">{playlist.name}</span>
                <span className="block text-xs text-ink-tertiary">
                  {playlist.trackCount} {playlist.trackCount === 1 ? "track" : "tracks"}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </Sheet>
  );
}
