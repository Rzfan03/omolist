import { invoke } from "@tauri-apps/api/core";
import type {
  Album,
  AlbumDetail,
  AppInfo,
  AppSettings,
  Artist,
  ArtistDetail,
  BackupInfo,
  ImportSummary,
  LibrarySnapshot,
  ListeningHistoryEntry,
  LyricsData,
  PlaybackCapabilities,
  Playlist,
  PlaylistDetail,
  QueueSnapshot,
  RemotePlaylistDetail,
  SearchHistoryEntry,
  SearchResults,
  Song,
  StorageSummary,
  StreamInfo,
  UserProfile,
  WrappedStats,
} from "./types";

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

async function call<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  if (!isTauriRuntime()) {
    throw new Error("OMO is running outside its desktop shell. Open the app from the OMO window.");
  }
  try {
    return await invoke<T>(command, args);
  } catch (error) {
    if (typeof error === "string") {
      throw new Error(error);
    }
    if (error instanceof Error) {
      throw error;
    }
    throw new Error("The request could not be completed.");
  }
}

export const bridge = {
  profileGet: () => call<UserProfile | null>("profile_get"),
  profileCreate: (
    username: string,
    displayName: string | null,
    bio: string | null,
    avatarUri: string | null,
    bannerUri: string | null,
  ) =>
    call<UserProfile>("profile_create", {
      username,
      displayName,
      bio,
      avatarUri,
      bannerUri,
    }),
  profileUpdate: (input: {
    username: string | null;
    displayName: string | null;
    bio: string | null;
    avatarUri: string | null;
    bannerUri: string | null;
  }) => call<UserProfile>("profile_update", input),
  profileReset: () => call<void>("profile_reset"),
  saveMedia: (kind: "avatar" | "banner" | "playlist", dataUrl: string) =>
    call<string>("save_media", { kind, dataUrl }),
  mediaRead: (path: string) => call<string>("media_read", { path }),
  mediaDelete: (path: string) => call<void>("media_delete", { path }),
  settingsGet: () => call<AppSettings>("settings_get"),
  settingsUpdate: (settings: AppSettings) => call<AppSettings>("settings_update", { settings }),

  librarySnapshot: () => call<LibrarySnapshot>("library_snapshot"),
  libraryLiked: () => call<Song[]>("library_liked"),
  libraryLike: (song: Song) => call<void>("library_like", { song }),
  libraryUnlike: (songId: string) => call<void>("library_unlike", { songId }),
  libraryPlaylists: () => call<Playlist[]>("library_playlists"),
  libraryPlaylistDetail: (playlistId: number) =>
    call<PlaylistDetail | null>("library_playlist_detail", { playlistId }),
  libraryCreatePlaylist: (name: string, description: string | null) =>
    call<Playlist>("library_create_playlist", { name, description }),
  libraryUpdatePlaylist: (input: {
    playlistId: number;
    name: string;
    description: string | null;
    artworkUri: string | null;
    isFavorite: boolean;
  }) => call<Playlist>("library_update_playlist", input),
  libraryDeletePlaylist: (playlistId: number) =>
    call<void>("library_delete_playlist", { playlistId }),
  libraryAddToPlaylist: (playlistId: number, song: Song) =>
    call<void>("library_add_to_playlist", { playlistId, song }),
  libraryRemoveFromPlaylist: (playlistId: number, position: number) =>
    call<void>("library_remove_from_playlist", { playlistId, position }),
  libraryReorderPlaylist: (playlistId: number, from: number, to: number) =>
    call<void>("library_reorder_playlist", { playlistId, from, to }),
  libraryRecordPlay: (song: Song, source: string) =>
    call<number>("library_record_play", { song, source }),
  libraryRecordPlayEnd: (
    historyId: number,
    durationPlayedMs: number,
    trackDurationMs: number,
    completed: boolean,
  ) =>
    call<void>("library_record_play_end", {
      historyId,
      durationPlayedMs,
      trackDurationMs,
      completed,
    }),
  libraryHistory: (limit?: number) => call<ListeningHistoryEntry[]>("library_history", { limit }),
  libraryClearHistory: () => call<void>("library_clear_history"),
  libraryAlbums: () => call<Album[]>("library_albums"),
  libraryArtists: () => call<Artist[]>("library_artists"),
  libraryLocalSongs: () => call<Song[]>("library_local_songs"),
  libraryLocalImport: (input: {
    fileName: string;
    dataUrl: string;
    title: string;
    artist: string;
    album: string | null;
    durationMs: number;
    artworkUrl: string | null;
  }) => call<Song>("library_local_import", input),
  libraryLocalRemove: (songId: string) => call<void>("library_local_remove", { songId }),
  libraryLocalAudio: (songId: string) => call<string>("library_local_audio", { songId }),

  searchHistoryList: () => call<SearchHistoryEntry[]>("search_history_list"),
  searchHistoryAdd: (query: string) => call<void>("search_history_add", { query }),
  searchHistoryRemove: (id: number) => call<void>("search_history_remove", { id }),
  searchHistoryClear: () => call<void>("search_history_clear"),

  queueGet: () => call<QueueSnapshot | null>("queue_get"),
  queueSave: (snapshot: QueueSnapshot) => call<void>("queue_save", { snapshot }),

  providerSearch: (query: string, filter: string) =>
    call<SearchResults>("provider_search", { query, filter }),
  providerSuggestions: (query: string) =>
    call<string[]>("provider_suggestions", { query }),
  providerAlbum: (id: string) => call<AlbumDetail>("provider_album", { id }),
  providerArtist: (id: string) => call<ArtistDetail>("provider_artist", { id }),
  providerPlaylist: (id: string) => call<RemotePlaylistDetail>("provider_playlist", { id }),
  providerStream: (songId: string, quality: string) =>
    call<StreamInfo>("provider_stream", { songId, quality }),

  lyricsGet: (songId: string) => call<LyricsData | null>("lyrics_get", { songId }),
  lyricsFetch: (song: Song) => call<LyricsData>("lyrics_fetch", { song }),

  appInfo: () => call<AppInfo>("app_info"),
  playbackCapabilities: () => call<PlaybackCapabilities>("playback_capabilities"),
  wrappedCompute: (kind: string, startMs: number | null, endMs: number | null) =>
    call<WrappedStats>("wrapped_compute", { kind, startMs, endMs }),
  wrappedRangeLabel: (kind: string, startMs: number | null, endMs: number | null) =>
    call<string>("wrapped_range_label", { kind, startMs, endMs }),
  wrappedExportPages: (pages: string[]) =>
    call<string[]>("wrapped_export_pages", { pages }),
  backupExport: () => call<string>("backup_export"),
  backupImport: (payload: string, overwrite: boolean) =>
    call<ImportSummary>("backup_import", { payload, overwrite }),
  backupInspect: (payload: string) => call<BackupInfo>("backup_inspect", { payload }),
  backupSave: (payload: string) => call<string>("backup_save", { payload }),
  storageSummary: () => call<StorageSummary>("storage_summary"),
  cacheClear: () => call<number>("cache_clear"),
};
