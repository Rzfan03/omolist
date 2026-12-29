import { bridge } from "@/lib/bridge";
import type { LyricsData, Song } from "@/lib/types";

type LyricsResult =
  | { status: "ready"; data: LyricsData }
  | { status: "error"; message: string };

const results = new Map<string, LyricsResult>();
const inflight = new Map<string, Promise<LyricsData>>();

function messageFrom(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  if (typeof error === "string" && error.trim()) {
    return error;
  }
  return "Could not load lyrics.";
}

export function peekLyrics(songId: string): LyricsResult | null {
  return results.get(songId) ?? null;
}

export function invalidateLyrics(songId: string): void {
  results.delete(songId);
  inflight.delete(songId);
}

export function loadLyrics(song: Song): Promise<LyricsData> {
  const settled = results.get(song.id);
  if (settled?.status === "ready") {
    return Promise.resolve(settled.data);
  }
  if (settled?.status === "error") {
    return Promise.reject(new Error(settled.message));
  }
  const pending = inflight.get(song.id);
  if (pending) {
    return pending;
  }
  const task = (async () => {
    const cached = await bridge.lyricsGet(song.id);
    if (cached?.content.trim()) {
      return cached;
    }
    return bridge.lyricsFetch(song);
  })();
  inflight.set(song.id, task);
  task
    .then((data) => {
      results.set(song.id, { status: "ready", data });
    })
    .catch((error: unknown) => {
      results.set(song.id, { status: "error", message: messageFrom(error) });
    })
    .finally(() => {
      inflight.delete(song.id);
    });
  return task;
}

export function prefetchLyrics(song: Song): void {
  void loadLyrics(song).catch(() => undefined);
}
