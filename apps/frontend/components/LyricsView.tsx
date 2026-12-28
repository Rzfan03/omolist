"use client";

import { faArrowRotateRight, faMicrophoneSlash } from "@fortawesome/free-solid-svg-icons";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EmptyState, ErrorState, GlassButton, LoadingState } from "@/components/ui";
import { bridge } from "@/lib/bridge";
import { Icon } from "@/lib/icons";
import { findActiveLine, findActiveWord, hasWordKaraoke, parseLyrics } from "@/lib/lrc";
import { useAppStore } from "@/lib/store";
import type { LyricsData, Song } from "@/lib/types";
import { cn, safeError } from "@/lib/utils";

export function LyricsView({
  song,
  positionMs,
  onSeek,
}: {
  song: Song;
  positionMs: number;
  onSeek?: (positionMs: number) => void;
}) {
  const settings = useAppStore((state) => state.settings);
  const [lyrics, setLyrics] = useState<LyricsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setLyrics(null);
    async function load() {
      try {
        const cached = await bridge.lyricsGet(song.id);
        if (cancelled) {
          return;
        }
        if (cached && cached.content.trim()) {
          setLyrics(cached);
          setLoading(false);
          return;
        }
        const fetched = await bridge.lyricsFetch(song);
        if (cancelled) {
          return;
        }
        setLyrics(fetched);
        setLoading(false);
      } catch (err) {
        if (cancelled) {
          return;
        }
        setError(safeError(err));
        setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [song, revision]);

  const parsed = useMemo(() => (lyrics ? parseLyrics(lyrics.content) : null), [lyrics]);
  const activeIndex = parsed && parsed.synced ? findActiveLine(parsed.lines, positionMs) : -1;
  const karaoke = parsed ? hasWordKaraoke(parsed) : false;

  const scrollToActive = useCallback(
    (index: number) => {
      const container = scrollRef.current;
      const element = lineRefs.current[index];
      if (!container || !element) {
        return;
      }
      const top = element.offsetTop - container.clientHeight * settings.lyricsActivePosition + element.offsetHeight / 2;
      container.scrollTo({
        top: Math.max(0, top),
        behavior: settings.reducedMotion ? "auto" : "smooth",
      });
    },
    [settings.lyricsActivePosition, settings.reducedMotion],
  );

  useEffect(() => {
    if (parsed?.synced && activeIndex >= 0) {
      scrollToActive(activeIndex);
    }
  }, [activeIndex, parsed, scrollToActive]);

  if (loading) {
    return <LoadingState label="Finding lyrics" />;
  }

  if (error) {
    return (
      <div className="space-y-3 py-4">
        <ErrorState message={error} onRetry={() => setRevision((value) => value + 1)} />
      </div>
    );
  }

  if (!parsed || parsed.plainLines.length === 0) {
    return (
      <EmptyState
        icon={faMicrophoneSlash}
        title="No lyrics found"
        description="LRCLIB has no lyrics for this track yet. Try again later or play another song."
        action={
          <GlassButton variant="secondary" size="sm" onClick={() => setRevision((value) => value + 1)}>
            <Icon icon={faArrowRotateRight} className="h-3.5 w-3.5" />
            Check again
          </GlassButton>
        }
      />
    );
  }

  const fontWeight = settings.lyricsFontWeight === "bold" ? 700 : settings.lyricsFontWeight === "medium" ? 500 : 400;
  const motionMs = settings.reducedMotion ? 0 : Math.round(220 * Math.max(0.2, settings.lyricsAnimationIntensity));

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-2 pb-2 text-[11px] text-ink-tertiary">
        <span className="rounded-full border border-line bg-glass px-2.5 py-1">
          {parsed.synced ? "Synced lyrics" : "Plain lyrics"}
        </span>
        {lyrics?.source ? (
          <span className="rounded-full border border-line bg-glass px-2.5 py-1">{lyrics.source}</span>
        ) : null}
        {karaoke ? (
          <span className="rounded-full border border-line bg-glass px-2.5 py-1">Word timing</span>
        ) : null}
      </div>

      {parsed.synced ? (
        <div ref={scrollRef} className="omo-scroll relative min-h-0 flex-1 overflow-y-auto">
          <div style={{ paddingTop: "30%", paddingBottom: "48%" }}>
            {parsed.lines.map((line, index) => {
              const isActive = index === activeIndex;
              const activeWordIndex = isActive ? findActiveWord(line, positionMs) : -1;
              return (
                <button
                  key={`${line.timeMs}-${index}`}
                  ref={(element) => {
                    lineRefs.current[index] = element;
                  }}
                  type="button"
                  onClick={() => onSeek?.(line.timeMs)}
                  className={cn(
                    "block w-full rounded-medium px-1 py-2 text-left text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30",
                    !onSeek && "cursor-default",
                  )}
                  style={{
                    fontSize: `${settings.lyricsFontSize}px`,
                    lineHeight: settings.lyricsLineSpacing,
                    fontWeight: isActive ? Math.min(800, fontWeight + 100) : fontWeight,
                    opacity: isActive ? 1 : settings.lyricsInactiveOpacity,
                    transform: isActive
                      ? `scale(${1 + 0.025 * Math.max(0, settings.lyricsAnimationIntensity)})`
                      : "scale(1)",
                    transformOrigin: "left center",
                    transition: motionMs > 0 ? `opacity ${motionMs}ms ease, transform ${motionMs}ms ease` : "none",
                  }}
                  aria-current={isActive ? "true" : undefined}
                >
                  {line.words.length > 0 && isActive ? (
                    line.words.map((word, wordIndex) => {
                      const state = wordIndex < activeWordIndex ? "past" : wordIndex === activeWordIndex ? "active" : "future";
                      return (
                        <span
                          key={`${word.startMs}-${wordIndex}`}
                          className="inline whitespace-pre-wrap"
                          style={{
                            opacity: state === "future" ? 0.42 : 1,
                            textDecoration: state === "past" ? "none" : "none",
                            transition: motionMs > 0 ? `opacity ${motionMs}ms ease` : "none",
                          }}
                        >
                          {word.text}
                        </span>
                      );
                    })
                  ) : (
                    line.text || " "
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="omo-scroll min-h-0 flex-1 overflow-y-auto">
          <div
            className="space-y-4 px-1 pb-10 pt-3 text-ink"
            style={{
              fontSize: `${settings.lyricsFontSize}px`,
              lineHeight: settings.lyricsLineSpacing,
              fontWeight,
            }}
          >
            {parsed.plainLines.map((line, index) => (
              <p key={`${line}-${index}`} style={{ opacity: settings.lyricsInactiveOpacity + 0.3 }}>
                {line}
              </p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
