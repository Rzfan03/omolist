export interface PlayerCallbacks {
  onTime: (positionMs: number, durationMs: number) => void;
  onPlayState: (playing: boolean) => void;
  onEnded: () => void;
  onError: (message: string) => void;
  onLoading: (loading: boolean) => void;
  onReady: (durationMs: number) => void;
}

export type AudioSourceKind = "local" | "remote";

const BAND_FREQUENCIES = [60, 230, 910, 3600, 14000];

function errorMessageFor(mediaError: MediaError | null): string {
  if (!mediaError) {
    return "This track could not be played.";
  }
  if (mediaError.code === 1) {
    return "Playback was interrupted. Try again.";
  }
  if (mediaError.code === 2) {
    return "The network dropped while loading this track.";
  }
  if (mediaError.code === 3) {
    return "This track could not be decoded.";
  }
  return "This track is unavailable right now. It may be region locked, expired, or unsupported.";
}

class AudioEngine {
  private audio: HTMLAudioElement | null = null;
  private callbacks: PlayerCallbacks | null = null;
  private context: AudioContext | null = null;
  private filters: BiquadFilterNode[] = [];
  private bassFilter: BiquadFilterNode | null = null;
  private analyser: AnalyserNode | null = null;
  private effectsConnected = false;
  private fadeTimer: number | null = null;
  private fadeScheduled = false;
  private pendingFadeIn = false;
  private fadeInOnPlaying = false;
  private volume = 1;
  private speed = 1;
  private crossfadeMs = 0;
  private pendingSeekMs: number | null = null;
  private currentKind: AudioSourceKind | null = null;
  private equalizerEnabled = false;
  private equalizerGains: number[] = [0, 0, 0, 0, 0];
  private bassBoost = 0;

  setCallbacks(callbacks: PlayerCallbacks | null) {
    this.callbacks = callbacks;
  }

  setSpeed(speed: number) {
    this.speed = speed;
    if (this.audio) {
      this.audio.defaultPlaybackRate = speed;
      this.audio.playbackRate = speed;
    }
  }

  setVolume(volume: number) {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.audio && !this.fadeTimer) {
      this.audio.volume = this.volume;
    }
  }

  setCrossfadeMs(ms: number) {
    this.crossfadeMs = Math.max(0, ms);
  }

  setPreservesPitch() {
    if (!this.audio) {
      return;
    }
    const audio = this.audio as HTMLAudioElement & { preservesPitch?: boolean; mozPreservesPitch?: boolean; webkitPreservesPitch?: boolean };
    if ("preservesPitch" in audio) {
      audio.preservesPitch = true;
    }
    if ("mozPreservesPitch" in audio) {
      audio.mozPreservesPitch = true;
    }
    if ("webkitPreservesPitch" in audio) {
      audio.webkitPreservesPitch = true;
    }
  }

  private clearFade() {
    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
  }

  private fadeTo(target: number, durationMs: number): Promise<void> {
    this.clearFade();
    const audio = this.audio;
    if (!audio || durationMs <= 0) {
      if (audio) {
        audio.volume = target;
      }
      return Promise.resolve();
    }
    const start = audio.volume;
    const startedAt = performance.now();
    return new Promise((resolve) => {
      this.fadeTimer = window.setInterval(() => {
        const current = this.audio;
        if (!current) {
          this.clearFade();
          resolve();
          return;
        }
        const progress = Math.min(1, (performance.now() - startedAt) / durationMs);
        current.volume = Math.max(0, Math.min(1, start + (target - start) * progress));
        if (progress >= 1) {
          this.clearFade();
          resolve();
        }
      }, 50);
    });
  }

  private setupEffects(audio: HTMLAudioElement) {
    if (this.effectsConnected) {
      return;
    }
    try {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) {
        return;
      }
      const context = this.context ?? new AudioContextClass();
      this.context = context;
      const source = context.createMediaElementSource(audio);
      const filters = BAND_FREQUENCIES.map((frequency, index) => {
        const filter = context.createBiquadFilter();
        if (index === 0) {
          filter.type = "lowshelf";
        } else if (index === BAND_FREQUENCIES.length - 1) {
          filter.type = "highshelf";
        } else {
          filter.type = "peaking";
          filter.Q.value = 1.0;
        }
        filter.frequency.value = frequency;
        filter.gain.value = 0;
        return filter;
      });
      const bass = context.createBiquadFilter();
      bass.type = "lowshelf";
      bass.frequency.value = 100;
      bass.gain.value = 0;
      const analyser = context.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.8;
      let node: AudioNode = source;
      for (const filter of filters) {
        node.connect(filter);
        node = filter;
      }
      node.connect(bass);
      bass.connect(analyser);
      analyser.connect(context.destination);
      this.filters = filters;
      this.bassFilter = bass;
      this.analyser = analyser;
      this.effectsConnected = true;
    } catch {
      this.effectsConnected = false;
    }
  }

  async load(
    source: { url: string; kind: AudioSourceKind },
    options: { autoplay: boolean; startAtMs?: number },
  ): Promise<void> {
    this.clearFade();
    const shouldFadeIn = this.pendingFadeIn;
    this.pendingFadeIn = false;
    this.pendingSeekMs = options.startAtMs && options.startAtMs > 0 ? options.startAtMs : null;
    if (this.audio) {
      this.audio.onended = null;
      this.audio.ontimeupdate = null;
      this.audio.onerror = null;
      this.audio.onloadedmetadata = null;
      this.audio.onplay = null;
      this.audio.onpause = null;
      this.audio.onwaiting = null;
      this.audio.onplaying = null;
      this.audio.pause();
      this.audio.src = "";
    }
    const audio = new Audio();
    audio.preload = "auto";
    this.audio = audio;
    this.currentKind = source.kind;
    this.effectsConnected = false;
    this.filters = [];
    this.bassFilter = null;
    this.analyser = null;
    this.fadeScheduled = false;
    audio.defaultPlaybackRate = this.speed;
    audio.playbackRate = this.speed;
    this.setPreservesPitch();
    this.fadeInOnPlaying = shouldFadeIn && this.crossfadeMs > 0;
    audio.volume = this.fadeInOnPlaying ? 0 : this.volume;

    if (source.kind === "local" && this.equalizerEnabled) {
      this.setupEffects(audio);
      this.applyEffectGains();
      if (this.context && this.context.state === "suspended") {
        void this.context.resume().catch(() => undefined);
      }
    }

    audio.onloadedmetadata = () => {
      if (this.pendingSeekMs !== null) {
        const maxMs = Number.isFinite(audio.duration) ? audio.duration * 1000 : this.pendingSeekMs;
        audio.currentTime = Math.max(0, Math.min(this.pendingSeekMs, maxMs - 50)) / 1000;
        this.pendingSeekMs = null;
      }
      const durationMs = Number.isFinite(audio.duration) ? Math.round(audio.duration * 1000) : 0;
      this.callbacks?.onReady(durationMs);
      this.callbacks?.onTime(Math.round(audio.currentTime * 1000), durationMs);
    };
    audio.ontimeupdate = () => {
      const durationMs = Number.isFinite(audio.duration) ? Math.round(audio.duration * 1000) : 0;
      const positionMs = Math.round(audio.currentTime * 1000);
      this.callbacks?.onTime(positionMs, durationMs);
      if (
        this.crossfadeMs > 0 &&
        !this.fadeScheduled &&
        durationMs > 4000 &&
        durationMs - positionMs > 120 &&
        durationMs - positionMs <= this.crossfadeMs
      ) {
        this.fadeScheduled = true;
        this.pendingFadeIn = true;
        void this.fadeTo(0, durationMs - positionMs);
      }
    };
    audio.onerror = () => {
      if (!audio.src) {
        return;
      }
      this.callbacks?.onLoading(false);
      this.callbacks?.onPlayState(false);
      this.callbacks?.onError(errorMessageFor(audio.error));
    };
    audio.onplay = () => this.callbacks?.onPlayState(true);
    audio.onpause = () => this.callbacks?.onPlayState(false);
    audio.onwaiting = () => this.callbacks?.onLoading(true);
    audio.onplaying = () => {
      this.callbacks?.onLoading(false);
      if (this.fadeInOnPlaying) {
        this.fadeInOnPlaying = false;
        void this.fadeTo(this.volume, this.crossfadeMs);
      }
    };
    audio.onended = () => {
      this.callbacks?.onEnded();
    };

    audio.src = source.url;
    audio.load();
    this.callbacks?.onLoading(true);
    if (options.autoplay) {
      await this.play();
    }
  }

  async play(): Promise<void> {
    const audio = this.audio;
    if (!audio) {
      return;
    }
    if (
      this.effectsConnected &&
      this.context &&
      this.currentKind === "local" &&
      this.context.state === "suspended"
    ) {
      try {
        await this.context.resume();
      } catch {
        // Ignore; the browser will resume on the next gesture if needed.
      }
    }
    try {
      await audio.play();
    } catch (error) {
      this.callbacks?.onLoading(false);
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      const message =
        error instanceof DOMException && error.name === "NotAllowedError"
          ? "Tap play to start audio."
          : "This track could not be played. Check your connection and try again.";
      this.callbacks?.onError(message);
    }
  }

  pause() {
    this.audio?.pause();
  }

  seekTo(positionMs: number) {
    const audio = this.audio;
    if (!audio) {
      return;
    }
    if (!audio.readyState) {
      this.pendingSeekMs = positionMs;
      return;
    }
    const durationMs = Number.isFinite(audio.duration) ? audio.duration * 1000 : positionMs;
    const clamped = Math.max(0, Math.min(positionMs, Math.max(0, durationMs - 20)));
    audio.currentTime = clamped / 1000;
    this.callbacks?.onTime(Math.round(clamped), Math.round(durationMs));
  }

  private applyEffectGains() {
    this.filters.forEach((filter, index) => {
      filter.gain.value = this.equalizerEnabled ? (this.equalizerGains[index] ?? 0) : 0;
    });
    if (this.bassFilter) {
      this.bassFilter.gain.value = this.equalizerEnabled ? this.bassBoost : 0;
    }
  }

  setEqualizer(enabled: boolean, gains: number[], bassBoost: number) {
    this.equalizerEnabled = enabled;
    this.equalizerGains = gains;
    this.bassBoost = bassBoost;
    if (!this.audio || this.currentKind !== "local") {
      return;
    }
    if (enabled && !this.effectsConnected) {
      this.setupEffects(this.audio);
    }
    if (!this.effectsConnected) {
      return;
    }
    if (this.context && this.context.state === "suspended") {
      void this.context.resume().catch(() => undefined);
    }
    this.applyEffectGains();
  }

  stop() {
    this.clearFade();
    if (this.audio) {
      this.audio.pause();
    }
  }

  reset() {
    this.clearFade();
    this.pendingFadeIn = false;
    this.fadeInOnPlaying = false;
    this.pendingSeekMs = null;
    this.fadeScheduled = false;
    if (this.audio) {
      this.audio.onended = null;
      this.audio.ontimeupdate = null;
      this.audio.onerror = null;
      this.audio.onloadedmetadata = null;
      this.audio.onplay = null;
      this.audio.onpause = null;
      this.audio.onwaiting = null;
      this.audio.onplaying = null;
      this.audio.pause();
      this.audio.src = "";
      this.audio = null;
    }
    this.currentKind = null;
  }

  getAnalyser(): AnalyserNode | null {
    if (this.currentKind !== "local") {
      return null;
    }
    if (!this.equalizerEnabled || !this.analyser) {
      return null;
    }
    return this.analyser;
  }

  getSourceKind(): AudioSourceKind | null {
    return this.currentKind;
  }

  hasSource(): boolean {
    return this.audio !== null;
  }
}

export const playerEngine = new AudioEngine();
