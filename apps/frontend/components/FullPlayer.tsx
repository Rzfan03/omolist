"use client";

import {
  faBackwardStep,
  faChevronDown,
  faClock,
  faForwardStep,
  faHeart as faHeartSolid,
  faListUl,
  faMicrophoneLines,
  faPause,
  faPlay,
  faPlus,
  faRepeat,
  faShuffle,
  faSliders,
  faSpinner,
} from "@fortawesome/free-solid-svg-icons";
import { faHeart } from "@fortawesome/free-regular-svg-icons";
import gsap from "gsap";
import { useEffect, useRef, useState } from "react";
import { LyricsView } from "@/components/LyricsView";
import { EmptyState, GlassButton, IconButton, MediaArtwork, Sheet, SliderRow, useMediaUrl } from "@/components/ui";
import { Icon } from "@/lib/icons";
import { selectCurrentSong, useAppStore } from "@/lib/store";
import { cn, formatDuration } from "@/lib/utils";

function PlayerTool({
  icon,
  label,
  onClick,
  active = false,
}: {
  icon: Parameters<typeof Icon>[0]["icon"];
  label: string;
  onClick: () => void;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn(
        "flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-medium border border-line px-1 py-2 text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40",
        active ? "bg-ink text-bg" : "bg-glass text-ink-secondary hover:bg-ink/10 hover:text-ink",
      )}
    >
      <Icon icon={icon} className="h-4 w-4" />
      <span className="max-w-full truncate">{label}</span>
    </button>
  );
}

export function FullPlayer() {
  const open = useAppStore((state) => state.playerOpen);
  const song = useAppStore(selectCurrentSong);
  const settings = useAppStore((state) => state.settings);
  const positionMs = useAppStore((state) => state.positionMs);
  const durationMs = useAppStore((state) => state.durationMs);
  const playing = useAppStore((state) => state.playing);
  const loading = useAppStore((state) => state.loadingTrack);
  const shuffle = useAppStore((state) => state.shuffle);
  const repeat = useAppStore((state) => state.repeat);
  const playbackError = useAppStore((state) => state.playbackError);
  const liked = useAppStore((state) => (song ? state.liked.some((item) => item.id === song.id) : false));
  const queueLength = useAppStore((state) => state.queue.length);
  const sleepTimerEndsAt = useAppStore((state) => state.sleepTimerEndsAt);
  const capabilities = useAppStore((state) => state.capabilities);

  const setPlayerOpen = useAppStore((state) => state.setPlayerOpen);
  const setQueueOpen = useAppStore((state) => state.setQueueOpen);
  const togglePlay = useAppStore((state) => state.togglePlay);
  const next = useAppStore((state) => state.next);
  const previous = useAppStore((state) => state.previous);
  const seek = useAppStore((state) => state.seek);
  const toggleShuffle = useAppStore((state) => state.toggleShuffle);
  const cycleRepeat = useAppStore((state) => state.cycleRepeat);
  const toggleLike = useAppStore((state) => state.toggleLike);
  const updateSettings = useAppStore((state) => state.updateSettings);
  const retryCurrent = useAppStore((state) => state.retryCurrent);
  const openAddToPlaylist = useAppStore((state) => state.openAddToPlaylist);
  const setSleepTimer = useAppStore((state) => state.setSleepTimer);
  const navigate = useAppStore((state) => state.navigate);
  const switchTab = useAppStore((state) => state.switchTab);

  const [lyricsOpen, setLyricsOpen] = useState(false);
  const [speedOpen, setSpeedOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const artRef = useRef<HTMLDivElement | null>(null);
  const backdropUrl = useMediaUrl(song?.artworkUrl);

  useEffect(() => {
    if (!open) {
      setLyricsOpen(false);
      setSpeedOpen(false);
      setMoreOpen(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open || !rootRef.current || settings.reducedMotion) {
      return;
    }
    const element = rootRef.current;
    const tween = gsap.fromTo(
      element,
      { y: 40, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.32, ease: "power2.out" },
    );
    return () => {
      tween.kill();
    };
  }, [open, settings.reducedMotion]);

  useEffect(() => {
    if (!song || !artRef.current || settings.reducedMotion) {
      return;
    }
    const target = artRef.current;
    const tween = gsap.fromTo(
      target,
      { scale: 0.94, opacity: 0.5 },
      { scale: 1, opacity: 1, duration: 0.38, ease: "power2.out" },
    );
    return () => {
      tween.kill();
    };
  }, [song?.id, settings.reducedMotion, song]);

  if (!open) {
    return null;
  }

  const maxDuration = Math.max(1, durationMs || song?.durationMs || 0);
  const progress = Math.min(positionMs, maxDuration);
  const showBackdrop =
    Boolean(backdropUrl) && settings.dynamicArtworkBackground && settings.blurEnabled && !settings.reducedTransparency;

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 z-40 flex justify-center overflow-hidden bg-bg text-ink"
      role="dialog"
      aria-modal="true"
      aria-label="Now playing"
    >
      {showBackdrop && backdropUrl ? (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <img
            src={backdropUrl}
            alt=""
            className="h-full w-full scale-125 object-cover opacity-35 blur-[var(--omo-blur)]"
          />
          <div className="absolute inset-0 bg-bg/55" />
          <div className="absolute inset-0 bg-gradient-to-b from-bg/20 via-bg/50 to-bg" />
        </div>
      ) : null}

      <div className="relative z-10 flex h-[100dvh] w-full max-w-[520px] flex-col">
        <header className="flex shrink-0 items-center justify-between gap-2 px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <IconButton icon={faChevronDown} label="Close player" onClick={() => setPlayerOpen(false)} />
          <div className="min-w-0 text-center">
            <p className="text-[11px] font-medium text-ink-tertiary">Now playing</p>
            <p className="truncate text-sm font-medium text-ink">{song?.album || "OMO"}</p>
          </div>
          <IconButton
            icon={faListUl}
            label="Open queue"
            onClick={() => setQueueOpen(true)}
            className="relative"
          />
        </header>

        {!song ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6">
            <EmptyState
              icon={faListUl}
              title="Nothing is playing"
              description="Pick a song, album, or playlist and it will appear here."
              action={
                <GlassButton
                  onClick={() => {
                    setPlayerOpen(false);
                    switchTab({ name: "home" });
                  }}
                >
                  Browse music
                </GlassButton>
              }
            />
          </div>
        ) : (
          <div className="omo-scroll flex-1 overflow-y-auto px-5 pb-6">
            <div ref={artRef} className="mx-auto mt-2 flex max-w-[340px] justify-center">
              <MediaArtwork
                path={song.artworkUrl}
                alt={song.title}
                className="aspect-square w-full rounded-xl border border-line shadow-2xl"
              />
            </div>

            <div className="mt-5 flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <h1 className="text-balance text-[22px] font-semibold leading-tight tracking-[-0.01em] text-ink">
                  {song.title}
                </h1>
                <p className="mt-1 truncate text-sm text-ink-secondary">{song.artist}</p>
                {song.album ? <p className="mt-0.5 truncate text-xs text-ink-tertiary">{song.album}</p> : null}
              </div>
              <IconButton
                icon={liked ? faHeartSolid : faHeart}
                label={liked ? "Remove from Liked Songs" : "Add to Liked Songs"}
                active={liked}
                onClick={() => void toggleLike(song)}
              />
              <IconButton icon={faPlus} label="Add to playlist" onClick={() => openAddToPlaylist(song)} />
            </div>

            {playbackError ? (
              <div className="mt-4 rounded-medium border border-line bg-glass px-4 py-3" role="alert">
                <p className="text-sm leading-relaxed text-ink">{playbackError}</p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <GlassButton variant="secondary" size="sm" onClick={retryCurrent}>
                    Try again
                  </GlassButton>
                  <GlassButton
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setPlayerOpen(false);
                      switchTab({ name: "search" });
                    }}
                  >
                    Find another track
                  </GlassButton>
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-ink-tertiary">
                  Streams can expire or be unavailable in some regions. OMO does not bypass access restrictions.
                </p>
              </div>
            ) : null}

            <div className="mt-5">
              <input
                type="range"
                min={0}
                max={maxDuration}
                step={250}
                value={progress}
                onChange={(event) => seek(Number(event.target.value))}
                aria-label="Seek"
                className="h-6 w-full cursor-pointer"
              />
              <div className="mt-1 flex items-center justify-between text-[11px] tabular-nums text-ink-tertiary">
                <span>{formatDuration(positionMs)}</span>
                <span>{formatDuration(durationMs || song.durationMs)}</span>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between gap-2">
              <IconButton
                icon={faShuffle}
                label={shuffle ? "Shuffle on" : "Shuffle queue"}
                active={shuffle}
                onClick={toggleShuffle}
              />
              <button
                type="button"
                onClick={previous}
                aria-label="Previous track"
                className="flex h-14 w-14 items-center justify-center rounded-full text-ink transition-colors hover:bg-ink/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
              >
                <Icon icon={faBackwardStep} className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={togglePlay}
                aria-label={playing ? "Pause" : "Play"}
                className="flex h-[68px] w-[68px] items-center justify-center rounded-full bg-ink text-bg shadow-lg transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
              >
                <Icon
                  icon={loading ? faSpinner : playing ? faPause : faPlay}
                  className={cn("h-6 w-6", loading && "animate-spin")}
                />
              </button>
              <button
                type="button"
                onClick={next}
                aria-label="Next track"
                className="flex h-14 w-14 items-center justify-center rounded-full text-ink transition-colors hover:bg-ink/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
              >
                <Icon icon={faForwardStep} className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={cycleRepeat}
                aria-label={`Repeat ${repeat}`}
                title={`Repeat ${repeat}`}
                className={cn(
                  "relative flex h-11 w-11 items-center justify-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40",
                  repeat === "off"
                    ? "border-line bg-glass text-ink hover:bg-ink/10"
                    : "border-transparent bg-ink text-bg",
                )}
              >
                <Icon icon={faRepeat} className="h-[18px] w-[18px]" />
                {repeat === "one" ? (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-bg text-[9px] font-bold text-ink">
                    1
                  </span>
                ) : null}
              </button>
            </div>

            <div className="mt-5 grid grid-cols-4 gap-2">
              <PlayerTool icon={faMicrophoneLines} label="Lyrics" onClick={() => setLyricsOpen(true)} />
              <PlayerTool
                icon={faListUl}
                label={queueLength > 0 ? `Queue ${queueLength}` : "Queue"}
                onClick={() => setQueueOpen(true)}
              />
              <PlayerTool
                icon={faSliders}
                label={`${settings.playbackSpeed.toFixed(2).replace(/0$/, "").replace(/\.$/, "")}x`}
                onClick={() => setSpeedOpen(true)}
              />
              <PlayerTool icon={faClock} label="Options" onClick={() => setMoreOpen(true)} active={moreOpen} />
            </div>

            {capabilities && !capabilities.backgroundAudio ? (
              <p className="mt-4 text-center text-[11px] leading-relaxed text-ink-tertiary">
                Audio plays while OMO stays visible. Android may pause playback when the app is suspended.
              </p>
            ) : null}
          </div>
        )}
      </div>

      {song ? (
        <>
          <Sheet open={lyricsOpen} onClose={() => setLyricsOpen(false)} title="Lyrics" fullHeight>
            <LyricsView song={song} positionMs={positionMs} onSeek={seek} />
          </Sheet>

          <Sheet open={speedOpen} onClose={() => setSpeedOpen(false)} title="Playback speed">
            <SliderRow
              label="Speed"
              min={0.5}
              max={2}
              step={0.05}
              value={settings.playbackSpeed}
              displayValue={`${settings.playbackSpeed.toFixed(2)}x`}
              onChange={(value) => updateSettings({ playbackSpeed: value })}
              helper="Uses pitch-preserved playback when the device engine supports it. Bluetooth outputs may apply their own processing."
            />
            <div className="mt-3 flex flex-wrap gap-2">
              {[0.75, 1, 1.25, 1.5, 2].map((speed) => (
                <GlassButton
                  key={speed}
                  size="sm"
                  variant={Math.abs(settings.playbackSpeed - speed) < 0.01 ? "primary" : "secondary"}
                  onClick={() => updateSettings({ playbackSpeed: speed })}
                >
                  {speed}x
                </GlassButton>
              ))}
            </div>
          </Sheet>

          <Sheet open={moreOpen} onClose={() => setMoreOpen(false)} title="Player options">
            <div className="space-y-5 pb-2">
              <section>
                <h3 className="mb-2 text-sm font-medium text-ink">Sleep timer</h3>
                {sleepTimerEndsAt !== null ? (
                  <p className="mb-3 text-xs leading-relaxed text-ink-tertiary">
                    Playback pauses when the timer ends. Active timer: {Math.max(1, Math.ceil((sleepTimerEndsAt - Date.now()) / 60000))} min.
                  </p>
                ) : null}
                <div className="grid grid-cols-3 gap-2">
                  {[15, 30, 45, 60, 90].map((minutes) => (
                    <GlassButton
                      key={minutes}
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setSleepTimer(minutes);
                        setMoreOpen(false);
                      }}
                    >
                      {minutes} min
                    </GlassButton>
                  ))}
                  <GlassButton
                    size="sm"
                    variant="secondary"
                    disabled={sleepTimerEndsAt === null}
                    onClick={() => {
                      setSleepTimer(null);
                      setMoreOpen(false);
                    }}
                  >
                    Off
                  </GlassButton>
                </div>
              </section>

              <section className="space-y-1.5">
                <h3 className="mb-2 text-sm font-medium text-ink">Track</h3>
                <GlassButton
                  variant="secondary"
                  className="w-full justify-start"
                  onClick={() => {
                    setMoreOpen(false);
                    openAddToPlaylist(song);
                  }}
                >
                  <Icon icon={faPlus} className="h-3.5 w-3.5" />
                  Add to playlist
                </GlassButton>
                <GlassButton
                  variant="secondary"
                  className="w-full justify-start"
                  onClick={() => {
                    setMoreOpen(false);
                    setPlayerOpen(false);
                    navigate({ name: "audioEffects" });
                  }}
                >
                  <Icon icon={faSliders} className="h-3.5 w-3.5" />
                  Audio effects and output
                </GlassButton>
              </section>

              <p className="rounded-medium border border-line bg-glass px-3 py-2.5 text-[11px] leading-relaxed text-ink-tertiary">
                Requested effects depend on the WebView audio engine and output device. Equalizer and visualizer run when
                the active track is a local file; remote streams stay unprocessed so playback is never silenced.
              </p>
            </div>
          </Sheet>
        </>
      ) : null}
    </div>
  );
}
