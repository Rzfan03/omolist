export type ThemeMode = "dark" | "light" | "system";
export type RepeatMode = "off" | "one" | "all";
export type WrappedTheme = "ink" | "paper";
export type SearchFilter = "all" | "songs" | "albums" | "artists" | "playlists";
export type CatalogKind = "song" | "video" | "album" | "artist" | "playlist";

export interface UserProfile {
  id: number;
  username: string;
  displayName: string | null;
  bio: string | null;
  avatarUri: string | null;
  bannerUri: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface Song {
  id: string;
  title: string;
  artist: string;
  album: string | null;
  albumId: string | null;
  artworkUrl: string | null;
  durationMs: number;
  source: "remote" | "local";
  streamUrl: string | null;
  localPath: string | null;
  sourceId: string | null;
}

export interface Album {
  id: string;
  title: string;
  artistId: string | null;
  artistName: string;
  artworkUrl: string | null;
  year: number | null;
  trackCount: number;
  description?: string | null;
}

export interface AlbumDetail {
  album: Album;
  songs: Song[];
  otherVersions: Album[];
  description: string | null;
}

export interface Artist {
  id: string;
  name: string;
  artworkUrl: string | null;
  description: string | null;
}

export interface ArtistDetail {
  artist: Artist;
  description: string | null;
  topSongs: Song[];
  albums: Album[];
  singles: Album[];
  playlists: RemotePlaylist[];
}

export interface CatalogItem {
  kind: CatalogKind;
  id: string;
  title: string;
  subtitle: string;
  subtitle2: string | null;
  artworkUrl: string | null;
  durationMs: number | null;
}

export interface SearchResults {
  items: CatalogItem[];
  continuation: string | null;
}

export interface RemotePlaylist {
  id: string;
  name: string;
  author: string;
  artworkUrl: string | null;
  trackCount: number | null;
  description: string | null;
}

export interface RemotePlaylistDetail {
  playlist: RemotePlaylist;
  songs: Song[];
}

export interface Playlist {
  id: number;
  name: string;
  description: string | null;
  artworkUri: string | null;
  isFavorite: boolean;
  trackCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface PlaylistDetail {
  playlist: Playlist;
  songs: Song[];
}

export interface ListeningHistoryEntry {
  id: number;
  song: Song;
  playedAt: number;
  durationPlayedMs: number;
  trackDurationMs: number;
  playbackCompleted: boolean;
  source: string | null;
}

export interface SearchHistoryEntry {
  id: number;
  query: string;
  searchedAt: number;
}

export interface HomeSection {
  title: string;
  kind: string;
  items: CatalogItem[];
}

export interface QueueSnapshot {
  items: Song[];
  currentIndex: number;
  positionMs: number;
  shuffle: boolean;
  repeat: RepeatMode;
  updatedAt: number;
}

export interface AppSettings {
  theme: ThemeMode;
  blurEnabled: boolean;
  blurRadius: number;
  reducedTransparency: boolean;
  reducedMotion: boolean;
  dynamicArtworkBackground: boolean;
  audioQuality: "low" | "normal" | "high";
  playbackSpeed: number;
  gaplessEnabled: boolean;
  crossfadeMs: number;
  queuePersistenceEnabled: boolean;
  keepListeningHistory: boolean;
  lyricsFontSize: number;
  lyricsFontWeight: "normal" | "medium" | "bold";
  lyricsLineSpacing: number;
  lyricsInactiveOpacity: number;
  lyricsAnimationIntensity: number;
  lyricsActivePosition: number;
  wrappedTheme: WrappedTheme;
  preferredGenres: string[];
  homeOrder: HomeSectionKey[];
  homeHidden: HomeSectionKey[];
  equalizerEnabled: boolean;
  equalizerGains: number[];
  equalizerPreset: EqualizerPreset;
  bassBoost: number;
}

export type HomeSectionKey =
  | "recent"
  | "continue"
  | "quick"
  | "songs"
  | "albums"
  | "artists"
  | "added";

export type EqualizerPreset = "flat" | "bass" | "vocal" | "treble" | "custom";

export interface PlaybackCapabilities {
  engine: string;
  backgroundAudio: boolean;
  mediaSession: boolean;
  lockScreenControls: boolean;
  equalizer: boolean;
  sleepTimer: boolean;
  speedControl: boolean;
  gapless: boolean;
  crossfade: boolean;
  nativeOutputInfo: boolean;
  notes: string[];
}

export interface AppInfo {
  name: string;
  version: string;
  platform: string;
  arch: string;
}

export interface StreamInfo {
  url: string | null;
  localPath: string | null;
  mimeType: string | null;
  expiresAt: number | null;
  track?: Song | null;
}

export interface LyricsData {
  songId: string;
  content: string;
  language: string | null;
  isSynced: boolean;
  source: string;
  updatedAt: number;
}

export interface WrappedRange {
  startMs: number;
  endMs: number;
}

export interface WrappedTopItem {
  id: string;
  title: string;
  subtitle: string | null;
  artworkUrl: string | null;
  playCount: number;
  listeningMs: number;
}

export interface WrappedDayActivity {
  dayOfWeek: string;
  label: string;
  playCount: number;
  listeningMs: number;
}

export interface WrappedHourActivity {
  hour: number;
  playCount: number;
  listeningMs: number;
}

export interface WrappedActiveDay {
  isoDate: string;
  label: string;
  playCount: number;
  listeningMs: number;
}

export interface WrappedPeriodSummary {
  label: string;
  playCount: number;
  listeningMs: number;
}

export interface WrappedComparison {
  currentListens: number;
  previousListens: number;
  currentListeningMs: number;
  previousListeningMs: number;
  listenDeltaPercent: number | null;
  listeningDeltaPercent: number | null;
}

export interface WrappedPersonality {
  title: string;
  description: string;
}

export interface WrappedStats {
  range: WrappedRange;
  totalListens: number;
  totalListeningMs: number;
  uniqueSongs: number;
  uniqueArtists: number;
  uniqueAlbums: number;
  averageListeningMs: number;
  topSongs: WrappedTopItem[];
  topArtists: WrappedTopItem[];
  topAlbums: WrappedTopItem[];
  weekdayActivity: WrappedDayActivity[];
  hourActivity: WrappedHourActivity[];
  mostActiveDay: WrappedActiveDay | null;
  mostActiveHour: WrappedHourActivity | null;
  weekRecaps: WrappedPeriodSummary[];
  monthRecaps: WrappedPeriodSummary[];
  comparison: WrappedComparison;
  personality: WrappedPersonality | null;
}

export interface StorageSummary {
  databaseBytes: number;
  cacheBytes: number;
  mediaBytes: number;
  musicBytes: number;
  totalBytes: number;
}

export interface ImportSummary {
  profileRestored: boolean;
  playlistsRestored: number;
  favoritesRestored: number;
  historyRestored: number;
}

export interface LibrarySnapshot {
  liked: Song[];
  playlists: Playlist[];
  albums: Album[];
  artists: Artist[];
  history: ListeningHistoryEntry[];
  localSongs: Song[];
}

export interface BackupInfo {
  schemaVersion: number;
  exportedAt: number;
}
