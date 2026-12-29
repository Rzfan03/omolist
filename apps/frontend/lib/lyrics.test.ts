import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LyricsData, Song } from "@/lib/types";

const { lyricsGet, lyricsFetch } = vi.hoisted(() => ({
  lyricsGet: vi.fn(),
  lyricsFetch: vi.fn(),
}));

vi.mock("@/lib/bridge", () => ({ bridge: { lyricsGet, lyricsFetch } }));

import { invalidateLyrics, loadLyrics, peekLyrics } from "./lyrics";

function makeSong(id: string): Song {
  return {
    id,
    title: "My Baby",
    artist: "King Kester Emeneya",
    album: null,
    albumId: null,
    artworkUrl: null,
    durationMs: 448000,
    source: "remote",
    streamUrl: null,
    localPath: null,
    sourceId: null,
  };
}

function makeLyrics(songId: string, content: string): LyricsData {
  return {
    songId,
    content,
    language: null,
    isSynced: true,
    source: "LRCLIB",
    updatedAt: 1,
  };
}

describe("loadLyrics", () => {
  beforeEach(() => {
    lyricsGet.mockReset();
    lyricsFetch.mockReset();
  });

  it("deduplicates concurrent loads and reuses the cached result", async () => {
    const song = makeSong("dedupe-song");
    const data = makeLyrics(song.id, "[00:01.00]Hello");
    lyricsGet.mockResolvedValue(null);
    lyricsFetch.mockResolvedValue(data);

    const [first, second] = await Promise.all([loadLyrics(song), loadLyrics(song)]);
    expect(first).toEqual(data);
    expect(second).toEqual(data);
    expect(peekLyrics(song.id)).toEqual({ status: "ready", data });
    expect(lyricsGet).toHaveBeenCalledTimes(1);
    expect(lyricsFetch).toHaveBeenCalledTimes(1);

    await expect(loadLyrics(song)).resolves.toEqual(data);
    expect(lyricsFetch).toHaveBeenCalledTimes(1);
  });

  it("returns local database lyrics without a network fetch", async () => {
    const song = makeSong("local-song");
    const data = makeLyrics(song.id, "Plain lyrics");
    lyricsGet.mockResolvedValue(data);

    await expect(loadLyrics(song)).resolves.toEqual(data);
    expect(lyricsFetch).not.toHaveBeenCalled();
  });

  it("caches failures until invalidated and then retries", async () => {
    const song = makeSong("retry-song");
    const data = makeLyrics(song.id, "[00:02.00]Retry");
    lyricsGet.mockResolvedValue(null);
    lyricsFetch.mockRejectedValueOnce("Lyrics are not available for this track.");

    await expect(loadLyrics(song)).rejects.toThrow("Lyrics are not available for this track.");
    expect(peekLyrics(song.id)).toEqual({
      status: "error",
      message: "Lyrics are not available for this track.",
    });

    invalidateLyrics(song.id);
    expect(peekLyrics(song.id)).toBeNull();
    lyricsFetch.mockResolvedValueOnce(data);
    await expect(loadLyrics(song)).resolves.toEqual(data);
    expect(lyricsFetch).toHaveBeenCalledTimes(2);
  });
});
