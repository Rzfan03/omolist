"use client";

import { create } from "zustand";
import { bridge } from "./bridge";
import { inferFromFileName, parseAudioMetadata, readAudioDuration } from "./metadata";
import { playerEngine } from "./player";
import type {
  Album,
  AppSettings,
  Artist,
  ListeningHistoryEntry,
  PlaybackCapabilities,
  Playlist,
  RepeatMode,
  SearchHistoryEntry,
  Song,
  UserProfile,
} from "./types";
import { createUid, fileToDataUrl, safeError, shuffleArray } from "./utils";

export type Route =
  | { name: "home" }
  | { name: "search"; query?: string }
  | { name: "library" }
  | { name: "profile" }
  | { name: "wrapped" }
  | { name: "settings" }
  | { name: "editProfile" }
  | { name: "history" }
  | { name: "localMusic" }
  | { name: "audioEffects" }
  | { name: "storage" }
  | { name: "backup" }
  | { name: "about" }
  | { name: "playlist"; id: number }
  | { name: "album"; id: string }
  | { name: "artist"; id: string }
  | { name: "remotePlaylist"; id: string };

export type TabName = "home" | "search" | "library" | "profile";
export type RouteDirection = "forward" | "back" | "replace";

const TAB_ORDER: Record<TabName, number> = {
  home: 0,
  search: 1,
  library: 2,
  profile: 3,
};

export const ONBOARDING_STEP_ORDER = [
  "welcome",
  "taste",
  "look",
  "library",
  "ready",
  "profile",
  "done",
] as const;

export type OnboardingStep = (typeof ONBOARDING_STEP_ORDER)[number];

export interface QueueItem {
  uid: string;
  song: Song;
}

export interface ToastMessage {
  id: number;
  message: string;
  tone: "info" | "error";
}

export function defaultSettings(): AppSettings {
  return {
    theme: "dark",
    blurEnabled: true,
    blurRadius: 24,
    reducedTransparency: false,
    reducedMotion: false,
    dynamicArtworkBackground: true,
    audioQuality: "high",
    playbackSpeed: 1,
    gaplessEnabled: true,
    crossfadeMs: 0,
    queuePersistenceEnabled: true,
    keepListeningHistory: true,
    lyricsFontSize: 22,
    lyricsFontWeight: "bold",
    lyricsLineSpacing: 1.35,
    lyricsInactiveOpacity: 0.42,
    lyricsAnimationIntensity: 0.6,
    lyricsActivePosition: 0.42,
    wrappedTheme: "ink",
    preferredGenres: [],
    homeOrder: ["recent", "continue", "quick", "songs", "albums", "artists", "added"],
    homeHidden: [],
    equalizerEnabled: false,
    equalizerGains: [0, 0, 0, 0, 0],
    equalizerPreset: "flat",
    bassBoost: 0,
  };
}

interface AppState {
  initialized: boolean;
  booting: boolean;
  bootError: string | null;
  profile: UserProfile | null;
  settings: AppSettings;
  capabilities: PlaybackCapabilities | null;
  liked: Song[];
  playlists: Playlist[];
  albums: Album[];
  artists: Artist[];
  history: ListeningHistoryEntry[];
  localSongs: Song[];
  searchHistory: SearchHistoryEntry[];
  libraryRevision: number;

  queue: QueueItem[];
  currentIndex: number;
  shuffle: boolean;
  repeat: RepeatMode;
  positionMs: number;
  durationMs: number;
  playing: boolean;
  loadingTrack: boolean;
  playbackError: string | null;
  playerOpen: boolean;
  queueOpen: boolean;
  sourceKind: "local" | "remote" | null;
  volume: number;
  sleepTimerEndsAt: number | null;
  currentHistoryId: number;
  historyRecorded: boolean;

  route: Route;
  routeHistory: Route[];
  routeDirection: RouteDirection;
  routeKey: number;
  onboardingStep: OnboardingStep;
  addToPlaylistSong: Song | null;
  toasts: ToastMessage[];

  init: () => Promise<void>;
  refreshAll: () => Promise<void>;
  refreshLibrary: () => Promise<void>;
  refreshHistory: () => Promise<void>;
  refreshSearchHistory: () => Promise<void>;
  createProfile: (
    username: string,
    displayName: string,
    bio: string,
    avatarUri?: string | null,
    bannerUri?: string | null,
  ) => Promise<void>;
  updateProfile: (input: {
    username: string | null;
    displayName: string | null;
    bio: string | null;
    avatarUri: string | null;
    bannerUri: string | null;
  }) => Promise<UserProfile>;
  resetProfile: () => Promise<void>;
  updateSettings: (patch: Partial<AppSettings>) => void;
  toggleLike: (song: Song) => Promise<void>;
  playContext: (songs: Song[], startIndex: number) => void;
  playSong: (song: Song) => void;
  play: () => Promise<void>;
  pause: () => void;
  togglePlay: () => void;
  seek: (positionMs: number) => void;
  next: () => void;
  previous: () => void;
  cycleRepeat: () => void;
  toggleShuffle: () => void;
  shuffleQueue: () => void;
  playNext: (song: Song) => void;
  addToQueue: (song: Song) => void;
  moveInQueue: (from: number, to: number) => void;
  removeFromQueue: (uid: string) => void;
  playQueueIndex: (index: number) => void;
  clearQueue: () => void;
  setPlayerOpen: (open: boolean) => void;
  setQueueOpen: (open: boolean) => void;
  setVolume: (volume: number) => void;
  retryCurrent: () => void;
  setSleepTimer: (minutes: number | null) => void;
  checkSleepTimer: () => void;
  persistQueueNow: () => Promise<void>;

  createPlaylist: (name: string, description: string | null) => Promise<Playlist | null>;
  updatePlaylist: (input: {
    playlistId: number;
    name: string;
    description: string | null;
    artworkUri: string | null;
    isFavorite: boolean;
  }) => Promise<boolean>;
  deletePlaylist: (playlistId: number) => Promise<void>;
  removeFromPlaylist: (playlistId: number, position: number) => Promise<void>;
  reorderPlaylist: (playlistId: number, from: number, to: number) => Promise<void>;
  importLocalFile: (file: File) => Promise<boolean>;
  removeLocalSong: (songId: string) => Promise<void>;

  addSearchHistory: (query: string) => Promise<void>;
  removeSearchHistory: (id: number) => Promise<void>;
  clearSearchHistory: () => Promise<void>;

  setOnboardingStep: (step: OnboardingStep) => void;
  navigate: (route: Route) => void;
  switchTab: (route: Route) => void;
  back: () => void;
  openAddToPlaylist: (song: Song) => void;
  closeAddToPlaylist: () => void;
  addSongToPlaylist: (playlistId: number, song: Song) => Promise<void>;
  pushToast: (message: string, tone?: "info" | "error") => void;
  dismissToast: (id: number) => void;
}

let toastCounter = 0;
let loadToken = 0;
let historyRecordToken = 0;
let playerWired = false;
let autoRetryAvailable = true;
let queuePersistTimer: number | null = null;
let queuePersistWarned = false;
let settingsSaveTimer: number | null = null;
let settingsRevision = 0;

function withUids(songs: Song[]): QueueItem[] {
  return songs.map((song) => ({ uid: createUid(), song }));
}

function scheduleSettingsSave(settings: AppSettings) {
  if (typeof window === "undefined") {
    return;
  }
  if (settingsSaveTimer !== null) {
    window.clearTimeout(settingsSaveTimer);
  }
  const revision = ++settingsRevision;
  settingsSaveTimer = window.setTimeout(() => {
    settingsSaveTimer = null;
    void bridge
      .settingsUpdate(settings)
      .then((saved) => {
        if (revision === settingsRevision) {
          useAppStore.setState({ settings: { ...saved, homeOrder: saved.homeOrder ?? settings.homeOrder } });
        }
      })
      .catch((error) => {
        if (revision === settingsRevision) {
          useAppStore.getState().pushToast(safeError(error), "error");
        }
      });
  }, 280);
}

function applyAudioSettings(settings: AppSettings) {
  playerEngine.setSpeed(settings.playbackSpeed);
  playerEngine.setCrossfadeMs(settings.crossfadeMs);
  playerEngine.setEqualizer(settings.equalizerEnabled, settings.equalizerGains, settings.bassBoost);
}

function ensurePlayerWired() {
  if (playerWired) {
    return;
  }
  playerWired = true;
  playerEngine.setCallbacks({
    onReady: (durationMs) => {
      const state = useAppStore.getState();
      useAppStore.setState({
        durationMs: durationMs > 0 ? durationMs : state.durationMs,
        loadingTrack: false,
      });
    },
    onTime: (positionMs, durationMs) => {
      const patch: Partial<AppState> = { positionMs };
      if (durationMs > 0) {
        patch.durationMs = durationMs;
      }
      useAppStore.setState(patch);
    },
    onPlayState: (playing) => {
      if (playing) {
        useAppStore.setState({ playing: true });
        void recordCurrentIfNeeded();
      } else {
        useAppStore.setState({ playing: false, loadingTrack: false });
      }
    },
    onEnded: () => {
      handleTrackEnded();
    },
    onError: (message) => {
      const state = useAppStore.getState();
      const item = state.queue[state.currentIndex];
      if (state.sourceKind === "remote" && autoRetryAvailable && item) {
        autoRetryAvailable = false;
        useAppStore.setState({ loadingTrack: true, playbackError: null, playing: false });
        void loadCurrent(state.currentIndex, {
          autoplay: true,
          startAtMs: state.positionMs,
          skipFinalize: true,
          isRetry: true,
        });
        return;
      }
      useAppStore.setState({ playbackError: message, playing: false, loadingTrack: false });
    },
    onLoading: (loading) => {
      useAppStore.setState({ loadingTrack: loading });
    },
  });
}

async function recordCurrentIfNeeded() {
  const state = useAppStore.getState();
  if (state.historyRecorded) {
    return;
  }
  const item = state.queue[state.currentIndex];
  if (!item) {
    return;
  }
  if (state.currentHistoryId > 0) {
    return;
  }
  const token = ++historyRecordToken;
  useAppStore.setState({ historyRecorded: true });
  try {
    const id = await bridge.libraryRecordPlay(item.song, state.sourceKind === "local" ? "local" : "remote");
    if (token === historyRecordToken) {
      useAppStore.setState({ currentHistoryId: id });
    } else if (id > 0) {
      void bridge.libraryRecordPlayEnd(id, 0, item.song.durationMs, false).catch(() => undefined);
    }
  } catch {
    // History recording is best-effort and never blocks playback.
  }
}

function finalizeCurrentHistory(completed: boolean) {
  const state = useAppStore.getState();
  const historyId = state.currentHistoryId;
  const position = state.positionMs;
  const duration = state.durationMs || state.queue[state.currentIndex]?.song.durationMs || 0;
  historyRecordToken += 1;
  useAppStore.setState({ currentHistoryId: 0, historyRecorded: false });
  if (historyId > 0) {
    const played = completed ? Math.max(position, duration) : position;
    void bridge
      .libraryRecordPlayEnd(historyId, played, duration, completed)
      .then(() => useAppStore.getState().refreshHistory())
      .catch(() => undefined);
  }
}

async function persistQueueSnapshot() {
  const state = useAppStore.getState();
  if (!state.settings.queuePersistenceEnabled) {
    return;
  }
  try {
    await bridge.queueSave({
      items: state.queue.map((item) => item.song),
      currentIndex: state.currentIndex,
      positionMs: state.positionMs,
      shuffle: state.shuffle,
      repeat: state.repeat,
      updatedAt: Date.now(),
    });
  } catch (error) {
    if (!queuePersistWarned) {
      queuePersistWarned = true;
      state.pushToast(`Could not save the queue. ${safeError(error)}`, "error");
    }
  }
}

function scheduleQueuePersist() {
  const state = useAppStore.getState();
  if (!state.settings.queuePersistenceEnabled || typeof window === "undefined") {
    return;
  }
  if (queuePersistTimer !== null) {
    window.clearTimeout(queuePersistTimer);
  }
  queuePersistTimer = window.setTimeout(() => {
    queuePersistTimer = null;
    void persistQueueSnapshot();
  }, 320);
}

function applyQueueState(queue: QueueItem[], currentIndex: number, shuffle: boolean, repeat: RepeatMode) {
  useAppStore.setState({ queue, currentIndex, shuffle, repeat });
  scheduleQueuePersist();
}

async function loadCurrent(
  index: number,
  options: { autoplay: boolean; startAtMs?: number; skipFinalize?: boolean; isRetry?: boolean },
) {
  const state = useAppStore.getState();
  const item = state.queue[index];
  if (!item) {
    return;
  }
  if (!options.skipFinalize) {
    finalizeCurrentHistory(false);
  }
  if (!options.isRetry) {
    autoRetryAvailable = true;
  }
  const token = ++loadToken;
  historyRecordToken += 1;
  useAppStore.setState({
    currentIndex: index,
    positionMs: options.startAtMs ?? 0,
    durationMs: item.song.durationMs,
    playbackError: null,
    loadingTrack: true,
    historyRecorded: false,
    currentHistoryId: 0,
    sourceKind: item.song.source === "local" ? "local" : "remote",
  });
  scheduleQueuePersist();
  try {
    let url: string;
    let kind: "local" | "remote";
    let refreshedTrack: Song | null = null;
    if (item.song.source === "local") {
      kind = "local";
      url = await bridge.libraryLocalAudio(item.song.id);
    } else {
      kind = "remote";
      const quality = useAppStore.getState().settings.audioQuality;
      const info = await bridge.providerStream(item.song.id, quality);
      if (!info.url) {
        throw new Error("No playable stream was returned for this track.");
      }
      url = info.url;
      refreshedTrack = info.track ?? null;
    }
    if (token !== loadToken) {
      return;
    }
    if (refreshedTrack) {
      const queueState = useAppStore.getState();
      const updatedQueue = queueState.queue.map((entry, entryIndex) =>
        entryIndex === index && entry.song.id === refreshedTrack?.id
          ? { ...entry, song: { ...entry.song, ...refreshedTrack } }
          : entry,
      );
      useAppStore.setState({ queue: updatedQueue });
      scheduleQueuePersist();
    }
    const current = useAppStore.getState();
    playerEngine.setSpeed(current.settings.playbackSpeed);
    playerEngine.setCrossfadeMs(current.settings.crossfadeMs);
    playerEngine.setVolume(current.volume);
    useAppStore.setState({ sourceKind: kind });
    await playerEngine.load({ url, kind }, { autoplay: options.autoplay, startAtMs: options.startAtMs });
    if (token !== loadToken) {
      return;
    }
    playerEngine.setEqualizer(
      current.settings.equalizerEnabled,
      current.settings.equalizerGains,
      current.settings.bassBoost,
    );
    if (!options.autoplay) {
      useAppStore.setState({ loadingTrack: false });
    }
  } catch (error) {
    if (token !== loadToken) {
      return;
    }
    useAppStore.setState({
      loadingTrack: false,
      playing: false,
      playbackError: safeError(error),
    });
  }
}

function handleTrackEnded() {
  const state = useAppStore.getState();
  finalizeCurrentHistory(true);
  if (state.queue.length === 0) {
    return;
  }
  if (state.repeat === "one") {
    void loadCurrent(state.currentIndex, { autoplay: true, skipFinalize: true, startAtMs: 0 });
    return;
  }
  if (state.currentIndex < state.queue.length - 1) {
    void loadCurrent(state.currentIndex + 1, { autoplay: true, skipFinalize: true });
    return;
  }
  if (state.repeat === "all") {
    void loadCurrent(0, { autoplay: true, skipFinalize: true });
    return;
  }
  playerEngine.pause();
  playerEngine.seekTo(0);
  useAppStore.setState({ playing: false, positionMs: 0, loadingTrack: false });
  scheduleQueuePersist();
}

async function stopAndUnload(resetEngine: boolean) {
  loadToken += 1;
  historyRecordToken += 1;
  finalizeCurrentHistory(false);
  if (resetEngine) {
    playerEngine.reset();
  } else {
    playerEngine.stop();
  }
  useAppStore.setState({
    playing: false,
    loadingTrack: false,
    playbackError: null,
    positionMs: 0,
    durationMs: 0,
    sourceKind: null,
    currentHistoryId: 0,
    historyRecorded: false,
  });
}

export const useAppStore = create<AppState>((set, get) => ({
  initialized: false,
  onboardingStep: "welcome",
  booting: false,
  bootError: null,
  profile: null,
  settings: defaultSettings(),
  capabilities: null,
  liked: [],
  playlists: [],
  albums: [],
  artists: [],
  history: [],
  localSongs: [],
  searchHistory: [],
  libraryRevision: 0,

  queue: [],
  currentIndex: 0,
  shuffle: false,
  repeat: "off",
  positionMs: 0,
  durationMs: 0,
  playing: false,
  loadingTrack: false,
  playbackError: null,
  playerOpen: false,
  queueOpen: false,
  sourceKind: null,
  volume: 1,
  sleepTimerEndsAt: null,
  currentHistoryId: 0,
  historyRecorded: false,

  route: { name: "home" },
  routeHistory: [],
  routeDirection: "replace",
  routeKey: 0,
  addToPlaylistSong: null,
  toasts: [],

  init: async () => {
    if (get().booting || get().initialized) {
      return;
    }
    set({ booting: true, bootError: null });
    ensurePlayerWired();
    try {
      const [profile, settings, capabilities, snapshot, queueSnapshot, searchHistory] = await Promise.all([
        bridge.profileGet(),
        bridge.settingsGet(),
        bridge.playbackCapabilities(),
        bridge.librarySnapshot(),
        bridge.queueGet(),
        bridge.searchHistoryList(),
      ]);
      const restoredQueue =
        settings.queuePersistenceEnabled && queueSnapshot ? withUids(queueSnapshot.items) : [];
      const restoredIndex = restoredQueue.length
        ? Math.max(0, Math.min(queueSnapshot?.currentIndex ?? 0, restoredQueue.length - 1))
        : 0;
      playerEngine.setSpeed(settings.playbackSpeed);
      playerEngine.setCrossfadeMs(settings.crossfadeMs);
      playerEngine.setVolume(get().volume);
      set({
        profile,
        settings,
        capabilities,
        liked: snapshot.liked,
        playlists: snapshot.playlists,
        albums: snapshot.albums,
        artists: snapshot.artists,
        history: snapshot.history,
        localSongs: snapshot.localSongs,
        searchHistory,
        queue: restoredQueue,
        currentIndex: restoredIndex,
        shuffle: Boolean(queueSnapshot?.shuffle),
        repeat: (queueSnapshot?.repeat as RepeatMode) || "off",
        positionMs: queueSnapshot?.positionMs ?? 0,
        durationMs: restoredQueue[restoredIndex]?.song.durationMs ?? 0,
        booting: false,
        initialized: true,
      });
    } catch (error) {
      set({ booting: false, bootError: safeError(error), initialized: false });
    }
  },

  refreshAll: async () => {
    const [profile, settings, snapshot, searchHistory, queueSnapshot] = await Promise.all([
      bridge.profileGet(),
      bridge.settingsGet(),
      bridge.librarySnapshot(),
      bridge.searchHistoryList(),
      bridge.queueGet(),
    ]);
    const restoredQueue = settings.queuePersistenceEnabled && queueSnapshot ? withUids(queueSnapshot.items) : [];
    const restoredIndex = restoredQueue.length
      ? Math.max(0, Math.min(queueSnapshot?.currentIndex ?? 0, restoredQueue.length - 1))
      : 0;
    set((state) => ({
      profile,
      settings,
      liked: snapshot.liked,
      playlists: snapshot.playlists,
      albums: snapshot.albums,
      artists: snapshot.artists,
      history: snapshot.history,
      localSongs: snapshot.localSongs,
      searchHistory,
      queue: restoredQueue,
      currentIndex: restoredIndex,
      shuffle: Boolean(queueSnapshot?.shuffle),
      repeat: (queueSnapshot?.repeat as RepeatMode) || "off",
      positionMs: queueSnapshot?.positionMs ?? 0,
      durationMs: restoredQueue[restoredIndex]?.song.durationMs ?? 0,
      currentHistoryId: 0,
      historyRecorded: false,
      libraryRevision: state.libraryRevision + 1,
    }));
    applyAudioSettings(settings);
  },

  refreshLibrary: async () => {
    try {
      const [snapshot, history] = await Promise.all([
        bridge.librarySnapshot(),
        bridge.libraryHistory(200),
      ]);
      set((state) => ({
        liked: snapshot.liked,
        playlists: snapshot.playlists,
        albums: snapshot.albums,
        artists: snapshot.artists,
        localSongs: snapshot.localSongs,
        history,
        libraryRevision: state.libraryRevision + 1,
      }));
    } catch (error) {
      get().pushToast(safeError(error), "error");
    }
  },

  refreshHistory: async () => {
    try {
      const history = await bridge.libraryHistory(300);
      set((state) => ({ history, libraryRevision: state.libraryRevision + 1 }));
    } catch {
      // Keep the last known history if refresh fails.
    }
  },

  refreshSearchHistory: async () => {
    try {
      const searchHistory = await bridge.searchHistoryList();
      set({ searchHistory });
    } catch {
      // Keep existing suggestions if refresh fails.
    }
  },

  createProfile: async (username, displayName, bio, avatarUri = null, bannerUri = null) => {
    const profile = await bridge.profileCreate(
      username,
      displayName.trim() ? displayName.trim() : null,
      bio.trim() ? bio.trim() : null,
      avatarUri,
      bannerUri,
    );
    set((state) => ({
      profile,
      route: { name: "home" },
      routeHistory: [],
      routeDirection: "replace",
      routeKey: state.routeKey + 1,
    }));
  },

  updateProfile: async (input) => {
    const profile = await bridge.profileUpdate(input);
    set({ profile });
    return profile;
  },

  resetProfile: async () => {
    await bridge.profileReset();
    await stopAndUnload(true);
    playerEngine.reset();
    historyRecordToken += 1;
    loadToken += 1;
    queuePersistTimer = null;
    queuePersistWarned = false;
    set({
      profile: null,
      liked: [],
      playlists: [],
      albums: [],
      artists: [],
      history: [],
      localSongs: [],
      searchHistory: [],
      queue: [],
      currentIndex: 0,
      shuffle: false,
      repeat: "off",
      positionMs: 0,
      durationMs: 0,
      playing: false,
      playerOpen: false,
      queueOpen: false,
      route: { name: "home" },
      routeHistory: [],
      routeDirection: "replace",
      routeKey: get().routeKey + 1,
      onboardingStep: "welcome",
      addToPlaylistSong: null,
      sleepTimerEndsAt: null,
      libraryRevision: get().libraryRevision + 1,
    });
  },

  updateSettings: (patch) => {
    const previous = get().settings;
    const next: AppSettings = { ...previous, ...patch };
    set({ settings: next });
    settingsRevision += 1;
    scheduleSettingsSave(next);
    if (patch.playbackSpeed !== undefined || patch.crossfadeMs !== undefined || patch.audioQuality !== undefined) {
      applyAudioSettings(next);
    }
    if (
      patch.equalizerEnabled !== undefined ||
      patch.equalizerGains !== undefined ||
      patch.bassBoost !== undefined ||
      patch.equalizerPreset !== undefined
    ) {
      applyAudioSettings(next);
    }
    if (patch.queuePersistenceEnabled === false) {
      if (queuePersistTimer !== null) {
        window.clearTimeout(queuePersistTimer);
        queuePersistTimer = null;
      }
      void bridge
        .queueSave({
          items: [],
          currentIndex: 0,
          positionMs: 0,
          shuffle: false,
          repeat: "off",
          updatedAt: Date.now(),
        })
        .catch(() => undefined);
    }
  },

  toggleLike: async (song) => {
    const liked = get().liked.some((item) => item.id === song.id);
    try {
      if (liked) {
        await bridge.libraryUnlike(song.id);
        set((state) => ({
          liked: state.liked.filter((item) => item.id !== song.id),
          libraryRevision: state.libraryRevision + 1,
        }));
        get().pushToast("Removed from Liked Songs");
      } else {
        await bridge.libraryLike(song);
        set((state) => ({
          liked: [song, ...state.liked.filter((item) => item.id !== song.id)],
          libraryRevision: state.libraryRevision + 1,
        }));
        get().pushToast("Added to Liked Songs");
      }
    } catch (error) {
      get().pushToast(safeError(error), "error");
    }
  },

  playContext: (songs, startIndex) => {
    if (songs.length === 0) {
      return;
    }
    const index = Math.max(0, Math.min(startIndex, songs.length - 1));
    finalizeCurrentHistory(false);
    const queue = withUids(songs);
    set({ queue, currentIndex: index, shuffle: false });
    scheduleQueuePersist();
    void loadCurrent(index, { autoplay: true, skipFinalize: true });
  },

  playSong: (song) => {
    finalizeCurrentHistory(false);
    const queue = withUids([song]);
    set({ queue, currentIndex: 0, shuffle: false });
    scheduleQueuePersist();
    void loadCurrent(0, { autoplay: true, skipFinalize: true });
  },

  play: async () => {
    const state = get();
    if (state.queue.length === 0) {
      return;
    }
    if (!playerEngine.hasSource() && !state.loadingTrack) {
      await loadCurrent(state.currentIndex, { autoplay: true, startAtMs: state.positionMs, skipFinalize: true });
      return;
    }
    if (state.playbackError) {
      set({ playbackError: null });
      await loadCurrent(state.currentIndex, { autoplay: true, startAtMs: state.positionMs, skipFinalize: true });
      return;
    }
    await playerEngine.play();
  },

  pause: () => {
    playerEngine.pause();
    set({ playing: false });
    scheduleQueuePersist();
  },

  togglePlay: () => {
    if (get().playing) {
      get().pause();
    } else {
      void get().play();
    }
  },

  seek: (positionMs) => {
    const state = get();
    const max = state.durationMs > 0 ? state.durationMs : positionMs;
    const clamped = Math.max(0, Math.min(positionMs, max));
    playerEngine.seekTo(clamped);
    set({ positionMs: clamped });
  },

  next: () => {
    const state = get();
    if (state.queue.length === 0) {
      return;
    }
    if (state.currentIndex < state.queue.length - 1) {
      void loadCurrent(state.currentIndex + 1, { autoplay: true });
    } else if (state.repeat === "all") {
      void loadCurrent(0, { autoplay: true });
    } else {
      playerEngine.seekTo(0);
      set({ positionMs: 0 });
    }
  },

  previous: () => {
    const state = get();
    if (state.queue.length === 0) {
      return;
    }
    if (state.positionMs > 3000) {
      playerEngine.seekTo(0);
      set({ positionMs: 0 });
      return;
    }
    if (state.currentIndex > 0) {
      void loadCurrent(state.currentIndex - 1, { autoplay: true });
    } else {
      playerEngine.seekTo(0);
      set({ positionMs: 0 });
    }
  },

  cycleRepeat: () => {
    const order: RepeatMode[] = ["off", "all", "one"];
    const next = order[(order.indexOf(get().repeat) + 1) % order.length];
    set({ repeat: next });
    scheduleQueuePersist();
    get().pushToast(
      next === "off" ? "Repeat off" : next === "all" ? "Repeat queue" : "Repeat one track",
    );
  },

  toggleShuffle: () => {
    const state = get();
    if (state.shuffle) {
      set({ shuffle: false });
      scheduleQueuePersist();
      return;
    }
    if (state.queue.length <= 1) {
      set({ shuffle: true });
      scheduleQueuePersist();
      return;
    }
    const current = state.queue[state.currentIndex];
    const rest = state.queue.filter((item) => item.uid !== current.uid);
    const shuffled = shuffleArray(rest);
    const nextQueue = [...state.queue];
    let restIndex = 0;
    for (let index = 0; index < nextQueue.length; index += 1) {
      if (index === state.currentIndex) {
        nextQueue[index] = current;
      } else {
        nextQueue[index] = shuffled[restIndex++];
      }
    }
    applyQueueState(nextQueue, state.currentIndex, true, state.repeat);
    get().pushToast("Shuffle on");
  },

  shuffleQueue: () => {
    const state = get();
    if (state.queue.length <= 1) {
      get().pushToast("Add more tracks to shuffle the queue", "info");
      return;
    }
    const current = state.queue[state.currentIndex];
    const rest = shuffleArray(state.queue.filter((item) => item.uid !== current.uid));
    const nextQueue = [...state.queue];
    let restIndex = 0;
    for (let index = 0; index < nextQueue.length; index += 1) {
      if (index === state.currentIndex) {
        nextQueue[index] = current;
      } else {
        nextQueue[index] = rest[restIndex++];
      }
    }
    applyQueueState(nextQueue, state.currentIndex, state.shuffle, state.repeat);
    get().pushToast("Queue shuffled");
  },

  playNext: (song) => {
    const state = get();
    if (state.queue.length === 0) {
      get().playSong(song);
      return;
    }
    const item = { uid: createUid(), song };
    const nextQueue = [...state.queue];
    nextQueue.splice(state.currentIndex + 1, 0, item);
    applyQueueState(nextQueue, state.currentIndex, state.shuffle, state.repeat);
    get().pushToast("Playing next");
  },

  addToQueue: (song) => {
    const state = get();
    const item = { uid: createUid(), song };
    if (state.queue.length === 0) {
      applyQueueState([item], 0, false, state.repeat);
      void loadCurrent(0, { autoplay: true, skipFinalize: true });
    } else {
      applyQueueState([...state.queue, item], state.currentIndex, state.shuffle, state.repeat);
    }
    get().pushToast("Added to queue");
  },

  moveInQueue: (from, to) => {
    const state = get();
    if (from === to || from < 0 || to < 0 || from >= state.queue.length || to >= state.queue.length) {
      return;
    }
    const currentUid = state.queue[state.currentIndex]?.uid;
    const nextQueue = [...state.queue];
    const [moved] = nextQueue.splice(from, 1);
    nextQueue.splice(to, 0, moved);
    let nextIndex = state.currentIndex;
    if (currentUid) {
      nextIndex = nextQueue.findIndex((item) => item.uid === currentUid);
      if (nextIndex < 0) {
        nextIndex = 0;
      }
    }
    applyQueueState(nextQueue, nextIndex, state.shuffle, state.repeat);
  },

  removeFromQueue: (uid) => {
    const state = get();
    const index = state.queue.findIndex((item) => item.uid === uid);
    if (index < 0) {
      return;
    }
    const wasCurrent = index === state.currentIndex;
    const nextQueue = state.queue.filter((item) => item.uid !== uid);
    if (nextQueue.length === 0) {
      void stopAndUnload(true);
      applyQueueState([], 0, state.shuffle, state.repeat);
      return;
    }
    if (wasCurrent) {
      const nextIndex = Math.min(index, nextQueue.length - 1);
      set({ queue: nextQueue, currentIndex: nextIndex, positionMs: 0 });
      scheduleQueuePersist();
      void loadCurrent(nextIndex, { autoplay: state.playing, skipFinalize: false });
      return;
    }
    const nextIndex = index < state.currentIndex ? state.currentIndex - 1 : state.currentIndex;
    applyQueueState(nextQueue, nextIndex, state.shuffle, state.repeat);
  },

  playQueueIndex: (index) => {
    const state = get();
    if (index < 0 || index >= state.queue.length) {
      return;
    }
    if (index === state.currentIndex && playerEngine.hasSource()) {
      if (state.playing) {
        state.pause();
      } else {
        void state.play();
      }
      return;
    }
    void loadCurrent(index, { autoplay: true });
  },

  clearQueue: () => {
    if (get().queue.length === 0) {
      return;
    }
    const repeat = get().repeat;
    const shuffle = get().shuffle;
    set({ queue: [], currentIndex: 0, repeat, shuffle });
    void stopAndUnload(true);
    applyQueueState([], 0, shuffle, repeat);
    get().pushToast("Queue cleared");
  },

  setPlayerOpen: (open) => set({ playerOpen: open }),
  setQueueOpen: (open) => set({ queueOpen: open }),

  setVolume: (volume) => {
    const clamped = Math.max(0, Math.min(1, volume));
    playerEngine.setVolume(clamped);
    set({ volume: clamped });
  },

  retryCurrent: () => {
    const state = get();
    if (state.queue.length === 0) {
      return;
    }
    set({ playbackError: null });
    void loadCurrent(state.currentIndex, { autoplay: true, startAtMs: state.positionMs, skipFinalize: true });
  },

  setSleepTimer: (minutes) => {
    if (minutes === null) {
      set({ sleepTimerEndsAt: null });
      get().pushToast("Sleep timer off");
      return;
    }
    set({ sleepTimerEndsAt: Date.now() + minutes * 60000 });
    get().pushToast(`Sleep timer set for ${minutes} minutes`);
  },

  checkSleepTimer: () => {
    const state = get();
    if (state.sleepTimerEndsAt !== null && Date.now() >= state.sleepTimerEndsAt) {
      if (state.playing) {
        get().pause();
      }
      set({ sleepTimerEndsAt: null });
      get().pushToast("Sleep timer ended playback");
    }
  },

  persistQueueNow: async () => {
    await persistQueueSnapshot();
  },

  createPlaylist: async (name, description) => {
    try {
      const playlist = await bridge.libraryCreatePlaylist(name, description);
      set((state) => ({
        playlists: [playlist, ...state.playlists],
        libraryRevision: state.libraryRevision + 1,
      }));
      get().pushToast("Playlist created");
      return playlist;
    } catch (error) {
      get().pushToast(safeError(error), "error");
      return null;
    }
  },

  updatePlaylist: async (input) => {
    try {
      const updated = await bridge.libraryUpdatePlaylist(input);
      set((state) => ({
        playlists: state.playlists.map((item) => (item.id === updated.id ? updated : item)),
        libraryRevision: state.libraryRevision + 1,
      }));
      get().pushToast("Playlist updated");
      return true;
    } catch (error) {
      get().pushToast(safeError(error), "error");
      return false;
    }
  },

  deletePlaylist: async (playlistId) => {
    try {
      await bridge.libraryDeletePlaylist(playlistId);
      set((state) => {
        const leaving = state.route.name === "playlist" && state.route.id === playlistId;
        return {
          playlists: state.playlists.filter((item) => item.id !== playlistId),
          libraryRevision: state.libraryRevision + 1,
          route: leaving ? { name: "library" } : state.route,
          routeHistory: leaving
            ? state.routeHistory.filter((route) => !(route.name === "playlist" && route.id === playlistId))
            : state.routeHistory,
          routeDirection: leaving ? "back" : state.routeDirection,
          routeKey: leaving ? state.routeKey + 1 : state.routeKey,
        };
      });
      get().pushToast("Playlist deleted");
    } catch (error) {
      get().pushToast(safeError(error), "error");
    }
  },

  removeFromPlaylist: async (playlistId, position) => {
    try {
      await bridge.libraryRemoveFromPlaylist(playlistId, position);
      set((state) => ({ libraryRevision: state.libraryRevision + 1 }));
      void get().refreshLibrary();
    } catch (error) {
      get().pushToast(safeError(error), "error");
    }
  },

  reorderPlaylist: async (playlistId, from, to) => {
    if (from === to) {
      return;
    }
    try {
      await bridge.libraryReorderPlaylist(playlistId, from, to);
      set((state) => ({ libraryRevision: state.libraryRevision + 1 }));
    } catch (error) {
      get().pushToast(safeError(error), "error");
    }
  },

  importLocalFile: async (file) => {
    if (file.size > 200 * 1024 * 1024) {
      get().pushToast("Local audio files must be 200 MB or smaller.", "error");
      return false;
    }
    try {
      const inferred = inferFromFileName(file.name);
      const tags = await parseAudioMetadata(file).catch(() => ({
        title: null,
        artist: null,
        album: null,
        artworkDataUrl: null,
      }));
      const durationUrl = URL.createObjectURL(file);
      let durationMs = 0;
      try {
        durationMs = await readAudioDuration(durationUrl);
      } finally {
        URL.revokeObjectURL(durationUrl);
      }
      let artworkUrl = tags.artworkDataUrl;
      if (artworkUrl) {
        try {
          artworkUrl = await bridge.saveMedia("playlist", artworkUrl);
        } catch {
          artworkUrl = null;
        }
      }
      const dataUrl = await fileToDataUrl(file);
      const song = await bridge.libraryLocalImport({
        fileName: file.name,
        dataUrl,
        title: tags.title || inferred.title,
        artist: tags.artist || inferred.artist,
        album: tags.album || inferred.album,
        durationMs,
        artworkUrl,
      });
      set((state) => ({
        localSongs: [song, ...state.localSongs.filter((item) => item.id !== song.id)],
        libraryRevision: state.libraryRevision + 1,
      }));
      get().pushToast(`Imported ${song.title}`);
      return true;
    } catch (error) {
      get().pushToast(safeError(error), "error");
      return false;
    }
  },

  removeLocalSong: async (songId) => {
    const state = get();
    try {
      await bridge.libraryLocalRemove(songId);
      const wasCurrent = state.queue[state.currentIndex]?.song.id === songId;
      const nextQueue = state.queue.filter((item) => item.song.id !== songId);
      set((current) => ({
        localSongs: current.localSongs.filter((song) => song.id !== songId),
        queue: nextQueue,
        libraryRevision: current.libraryRevision + 1,
      }));
      if (wasCurrent) {
        if (nextQueue.length === 0) {
          await stopAndUnload(true);
          applyQueueState([], 0, state.shuffle, state.repeat);
        } else {
          const nextIndex = Math.min(state.currentIndex, nextQueue.length - 1);
          set({ currentIndex: nextIndex });
          void loadCurrent(nextIndex, { autoplay: state.playing, skipFinalize: false });
        }
      } else {
        const removedBefore = state.queue.slice(0, state.currentIndex).some((item) => item.song.id === songId);
        const nextIndex = removedBefore ? Math.max(0, state.currentIndex - 1) : state.currentIndex;
        applyQueueState(nextQueue, nextIndex, state.shuffle, state.repeat);
      }
      get().pushToast("Local track removed");
    } catch (error) {
      get().pushToast(safeError(error), "error");
    }
  },

  addSearchHistory: async (query) => {
    const trimmed = query.trim();
    if (!trimmed) {
      return;
    }
    try {
      await bridge.searchHistoryAdd(trimmed);
      await get().refreshSearchHistory();
    } catch {
      // Search still works even if history cannot be saved.
    }
  },

  removeSearchHistory: async (id) => {
    set((state) => ({ searchHistory: state.searchHistory.filter((item) => item.id !== id) }));
    try {
      await bridge.searchHistoryRemove(id);
    } catch (error) {
      get().pushToast(safeError(error), "error");
      void get().refreshSearchHistory();
    }
  },

  clearSearchHistory: async () => {
    set({ searchHistory: [] });
    try {
      await bridge.searchHistoryClear();
      get().pushToast("Search history cleared");
    } catch (error) {
      get().pushToast(safeError(error), "error");
      void get().refreshSearchHistory();
    }
  },

  setOnboardingStep: (step) => {
    set({ onboardingStep: step });
  },

  navigate: (route) => {
    set((state) => ({
      route,
      routeHistory: [...state.routeHistory, state.route],
      routeDirection: "forward",
      routeKey: state.routeKey + 1,
    }));
  },

  switchTab: (route) => {
    set((state) => {
      const currentTab = tabForRoute(state.route);
      const targetTab = tabForRoute(route);
      const samePage = state.route.name === route.name && state.routeHistory.length === 0;
      const direction: RouteDirection =
        samePage || TAB_ORDER[targetTab] === TAB_ORDER[currentTab]
          ? "replace"
          : TAB_ORDER[targetTab] > TAB_ORDER[currentTab]
            ? "forward"
            : "back";
      return {
        route,
        routeHistory: [],
        routeDirection: direction,
        routeKey: state.routeKey + 1,
      };
    });
  },

  back: () => {
    set((state) => {
      if (state.routeHistory.length === 0) {
        if (state.route.name === "home") {
          return {};
        }
        return {
          route: { name: "home" },
          routeDirection: "back",
          routeKey: state.routeKey + 1,
        };
      }
      const previous = state.routeHistory[state.routeHistory.length - 1];
      return {
        route: previous,
        routeHistory: state.routeHistory.slice(0, -1),
        routeDirection: "back",
        routeKey: state.routeKey + 1,
      };
    });
  },

  openAddToPlaylist: (song) => set({ addToPlaylistSong: song }),
  closeAddToPlaylist: () => set({ addToPlaylistSong: null }),

  addSongToPlaylist: async (playlistId, song) => {
    try {
      await bridge.libraryAddToPlaylist(playlistId, song);
      set((state) => ({ libraryRevision: state.libraryRevision + 1 }));
      const playlist = get().playlists.find((item) => item.id === playlistId);
      get().pushToast(playlist ? `Added to ${playlist.name}` : "Added to playlist");
      void get().refreshLibrary();
    } catch (error) {
      get().pushToast(safeError(error), "error");
    }
  },

  pushToast: (message, tone = "info") => {
    const id = ++toastCounter;
    set((state) => ({ toasts: [...state.toasts.slice(-2), { id, message, tone }] }));
    if (typeof window !== "undefined") {
      window.setTimeout(() => {
        get().dismissToast(id);
      }, 3400);
    }
  },

  dismissToast: (id) => {
    set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }));
  },
}));

export function selectCurrentSong(state: AppState): Song | null {
  return state.queue[state.currentIndex]?.song ?? null;
}

export function selectIsLiked(songId: string) {
  return (state: AppState) => state.liked.some((song) => song.id === songId);
}

export function isTabRoute(route: Route): TabName | null {
  if (route.name === "home" || route.name === "search" || route.name === "library" || route.name === "profile") {
    return route.name;
  }
  return null;
}

export function tabForRoute(route: Route): TabName {
  switch (route.name) {
    case "search":
    case "album":
    case "artist":
    case "remotePlaylist":
      return "search";
    case "library":
    case "playlist":
    case "history":
    case "localMusic":
      return "library";
    case "profile":
    case "editProfile":
    case "settings":
    case "wrapped":
    case "audioEffects":
    case "storage":
    case "backup":
    case "about":
      return "profile";
    default:
      return "home";
  }
}

export type { AppState };
