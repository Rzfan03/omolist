"use client";

import {
  faBackwardStep,
  faChevronDown,
  faChevronUp,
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
import { EmptyState, GlassButton, IconButton, MediaArtwork, Sheet, SliderRow } from "@/components/ui";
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
      title={label}
      className={cn(
        "flex h-12 w-12 items-center justify-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50",
        active
          ? "border-transparent bg-ink text-bg"
          : "border-line bg-glass text-ink hover:bg-ink/10",
      )}
    >
      <Icon icon={icon} className="h-[18px] w-[18px]" />
    </button>
  );
}

export function FullPlayer() {
  const open = useAppStore((state) => state.playerOpen);
  const song = useAppStore(selectCurrentSong);
  const queue = useAppStore((state) => state.queue);
  const currentIndex = useAppStore((state) => state.currentIndex);
  const settings = useAppStore((state) => state.settings);
  const positionMs = useAppStore((state) => state.positionMs);
  const durationMs = useAppStore((state) => state.durationMs);
  const playing = useAppStore((state) => state.playing);
  const loading = useAppStore((state) => state.loadingTrack);
  const shuffle = useAppStore((state) => state.shuffle);
  const repeat = useAppStore((state) => state.repeat);
  const playbackError = useAppStore((state) => state.playbackError);
  const liked = useAppStore((state) => (song ? state.liked.some((item) => item.id === song.id) : false));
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
  const songId = song?.id ?? null;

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
      { y: 36, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.3, ease: "power2.out" },
    );
    return () => {
      tween.kill();
    };
  }, [open, settings.reducedMotion]);

  useEffect(() => {
    if (!open || !songId || !artRef.current || settings.reducedMotion) {
      return;
    }
    const target = artRef.current;
    const tween = gsap.fromTo(
      target,
      { scale: 0.97, opacity: 0.6 },
      { scale: 1, opacity: 1, duration: 0.38, ease: "power2.out" },
    );
    return () => {
      tween.kill();
    };
  }, [open, songId, settings.reducedMotion]);

  if (!open) {
    return null;
  }

  const maxDuration = Math.max(1, durationMs || song?.durationMs || 0);
  const progress = Math.min(positionMs, maxDuration);
  const remaining = Math.max(0, maxDuration - progress);
  const showBackdrop =
    Boolean(song?.artworkUrl) &&
    settings.dynamicArtworkBackground &&
    settings.blurEnabled &&
    !settings.reducedTransparency;
  const nextItem = song ? queue[currentIndex + 1] ?? null : null;

  return (
    <div
      ref={rootRef}
      className="player-stage fixed inset-0 z-40 flex justify-center overflow-hidden bg-bg text-ink"
      role="dialog"
      aria-modal="true"
      aria-label="Now playing"
    >
      <div className="relative flex h-[100dvh] w-full max-w-[440px] flex-col overflow-hidden bg-bg sm:border-x sm:border-line">
        {song && showBackdrop ? (
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <MediaArtwork
              path={song.artworkUrl}
              alt=""
              className="h-full w-full rounded-none border-0"
            />
            <div className="absolute inset-0 bg-bg/30" />
            <div className="absolute inset-0 bg-gradient-to-b from-bg/45 via-bg/10 to-bg" />
          </div>
        ) : null}

        <div className="relative z-10 flex min-h-0 flex-1 flex-col">
          <header className="flex shrink-0 items-center justify-between gap-2 px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
            <IconButton icon={faChevronDown} label="Close player" onClick={() => setPlayerOpen(false)} />
            <p className="min-w-0 truncate text-center text-xs font-medium text-ink-secondary">
              {song?.album || "Now playing"}
            </p>
            <IconButton icon={faListUl} label="Open queue" onClick={() => setQueueOpen(true)} />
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
            <div className="flex min-h-0 flex-1 flex-col">
              {showBackdrop ? (
                <div ref={artRef} className="min-h-0 flex-1" aria-hidden="true" />
              ) : (
                <div ref={artRef} className="mx-auto w-full max-w-[320px] shrink-0 px-5 pt-2">
                  <MediaArtwork
                    path={song.artworkUrl}
                    alt={song.title}
                    className="aspect-square w-full rounded-xl border border-line shadow-2xl"
                  />
                </div>
              )}

              <div
                className={cn(
                  "omo-scroll mt-auto shrink-0 overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5",
                  showBackdrop && "max-h-[66dvh]",
                )}
              >
                <div className="flex items-start gap-1.5">
                  <div className="min-w-0 flex-1 pb-1">
                    <h1 className="text-balance text-[26px] font-bold leading-[1.08] tracking-[-0.03em] text-ink">
                      {song.title}
                    </h1>
                    <p className="mt-1.5 truncate text-base text-ink-secondary">{song.artist}</p>
                    {song.album ? (
                      <p className="mt-0.5 truncate text-xs text-ink-tertiary">{song.album}</p>
                    ) : null}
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

                <div className="mt-4">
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
                  <div className="mt-0.5 flex items-center justify-between text-[11px] tabular-nums text-ink-secondary">
                    <span>{formatDuration(positionMs)}</span>
                    <span>-{formatDuration(remaining)}</span>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between px-1">
                  <button
                    type="button"
                    onClick={toggleShuffle}
                    aria-label={shuffle ? "Shuffle on" : "Shuffle queue"}
                    title={shuffle ? "Shuffle on" : "Shuffle queue"}
                    className={cn(
                      "flex h-12 w-12 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50",
                      shuffle ? "bg-ink text-bg" : "text-ink hover:bg-ink/10",
                    )}
                  >
                    <Icon icon={faShuffle} className="h-[18px] w-[18px]" />
                  </button>
                  <button
                    type="button"
                    onClick={previous}
                    aria-label="Previous track"
                    title="Previous track"
                    className="flex h-12 w-12 items-center justify-center rounded-full text-ink transition-colors hover:bg-ink/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
                  >
                    <Icon icon={faBackwardStep} className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={togglePlay}
                    aria-label={playing ? "Pause" : "Play"}
                    title={playing ? "Pause" : "Play"}
                    className="flex h-16 w-16 items-center justify-center rounded-full bg-ink text-bg shadow-2xl transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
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
                    title="Next track"
                    className="flex h-12 w-12 items-center justify-center rounded-full text-ink transition-colors hover:bg-ink/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
                  >
                    <Icon icon={faForwardStep} className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={cycleRepeat}
                    aria-label={`Repeat ${repeat}`}
                    title={`Repeat ${repeat}`}
                    className={cn(
                      "relative flex h-12 w-12 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50",
                      repeat === "off" ? "text-ink hover:bg-ink/10" : "bg-ink text-bg",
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

                <div className="mt-4 flex items-center justify-between px-2">
                  <PlayerTool icon={faMicrophoneLines} label="Lyrics" onClick={() => setLyricsOpen(true)} />
                  <PlayerTool
                    icon={faListUl}
                    label={queue.length > 0 ? `Queue, ${queue.length} tracks` : "Queue"}
                    onClick={() => setQueueOpen(true)}
                  />
                  <PlayerTool
                    icon={faSliders}
                    label="Playback speed"
                    onClick={() => setSpeedOpen(true)}
                    active={speedOpen}
                  />
                  <PlayerTool icon={faClock} label="Player options" onClick={() => setMoreOpen(true)} />
                </div>

                <button
                  type="button"
                  onClick={() => setQueueOpen(true)}
                  className="glass mt-4 flex min-h-[48px] w-full items-center gap-3 rounded-full px-4 py-2 text-left transition-colors hover:bg-ink/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50"
                >
                  <span className="shrink-0 text-[11px] font-semibold text-ink-secondary">Up Next</span>
                  <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-ink">
                    {nextItem ? `${nextItem.song.title} · ${nextItem.song.artist}` : "End of queue"}
                  </span>
                  <Icon icon={faChevronUp} className="h-3.5 w-3.5 shrink-0 text-ink-secondary" />
                </button>

                {capabilities && !capabilities.backgroundAudio ? (
                  <p className="mt-3 text-center text-[11px] leading-relaxed text-ink-secondary">
                    Audio plays while OMO stays visible. Android may pause playback when the app is suspended.
                  </p>
                ) : null}
              </div>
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
                      Sleep timer active. Playback stops automatically when the timer ends.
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
                  Requested effects depend on the WebView audio engine and output device. Equalizer and visualizer run
                  when the active track is a local file; remote streams stay unprocessed so playback is never silenced.
                </p>
              </div>
            </Sheet>
          </>
        ) : null}
      </div>
    </div>
  );
}
