"use client";

import { faArrowRotateRight, faMicrophoneSlash } from "@fortawesome/free-solid-svg-icons";
import gsap from "gsap";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EmptyState, ErrorState, GlassButton, LoadingState } from "@/components/ui";
import { bridge } from "@/lib/bridge";
import { Icon } from "@/lib/icons";
import { findActiveLine, findActiveWord, hasWordKaraoke, parseLyrics } from "@/lib/lrc";
import { useIsomorphicLayoutEffect, useMotionReduced } from "@/lib/motion";
import { useAppStore } from "@/lib/store";
import type { LyricsData, Song } from "@/lib/types";
import { cn, safeError } from "@/lib/utils";

export function LyricsView({
  song,
  positionMs,
  onSeek,
  active = true,
}: {
  song: Song;
  positionMs: number;
  onSeek?: (positionMs: number) => void;
  active?: boolean;
}) {
  const settings = useAppStore((state) => state.settings);
  const reduced = useMotionReduced();
  const [lyrics, setLyrics] = useState<LyricsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const plainRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const styledLyricsRef = useRef<LyricsData | null>(null);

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
  const activeWordIndex =
    parsed && parsed.synced && activeIndex >= 0 ? findActiveWord(parsed.lines[activeIndex], positionMs) : -1;

  const scrollToActive = useCallback(
    (index: number) => {
      const container = scrollRef.current;
      const element = lineRefs.current[index];
      if (!container || !element) {
        return;
      }
      const top = Math.max(
        0,
        element.offsetTop - container.clientHeight * settings.lyricsActivePosition + element.offsetHeight / 2,
      );
      if (reduced) {
        container.scrollTop = top;
        return;
      }
      gsap.to(container, {
        scrollTop: top,
        duration: Math.max(0.25, 0.55 * Math.max(0.2, settings.lyricsAnimationIntensity)),
        ease: "power3.out",
        overwrite: "auto",
      });
    },
    [reduced, settings.lyricsActivePosition, settings.lyricsAnimationIntensity],
  );

  useEffect(() => {
    if (parsed?.synced && active && activeIndex >= 0) {
      scrollToActive(activeIndex);
    }
  }, [active, activeIndex, parsed, scrollToActive]);

  // Line highlight and active-line scale.
  useIsomorphicLayoutEffect(() => {
    if (!parsed?.synced) {
      return;
    }
    const lines = lineRefs.current.filter((line): line is HTMLButtonElement => Boolean(line));
    if (lines.length === 0) {
      return;
    }
    const intensity = Math.max(0.2, settings.lyricsAnimationIntensity);
    const activeScale = 1 + 0.025 * intensity;
    const inactiveOpacity = settings.lyricsInactiveOpacity;
    const firstStyle = styledLyricsRef.current !== lyrics;
    styledLyricsRef.current = lyrics;

    lines.forEach((line, index) => {
      const isActive = index === activeIndex;
      const opacity = isActive ? 1 : inactiveOpacity;
      const scale = isActive && active ? activeScale : 1;
      if (reduced || firstStyle) {
        gsap.killTweensOf(line);
        gsap.set(line, { opacity, scale, transformOrigin: "left center" });
        return;
      }
      gsap.to(line, {
        opacity,
        scale,
        transformOrigin: "left center",
        duration: 0.22 * intensity,
        ease: "power2.out",
        overwrite: "auto",
      });
    });
  }, [
    active,
    activeIndex,
    lyrics,
    parsed,
    reduced,
    settings.lyricsAnimationIntensity,
    settings.lyricsInactiveOpacity,
  ]);

  // Word level karaoke emphasis on the active line.
  useIsomorphicLayoutEffect(() => {
    if (!parsed?.synced || activeIndex < 0 || !active) {
      return;
    }
    const line = lineRefs.current[activeIndex];
    if (!line) {
      return;
    }
    const words = line.querySelectorAll<HTMLSpanElement>("[data-word-state]");
    if (words.length === 0) {
      return;
    }
    const intensity = Math.max(0.2, settings.lyricsAnimationIntensity);
    words.forEach((word) => {
      const state = word.dataset.wordState;
      const targetOpacity = state === "future" ? 0.42 : 1;
      const targetScale = state === "active" ? 1.035 : 1;
      if (reduced) {
        gsap.set(word, { opacity: targetOpacity, scale: targetScale, transformOrigin: "left bottom" });
        return;
      }
      gsap.to(word, {
        opacity: targetOpacity,
        scale: targetScale,
        transformOrigin: "left bottom",
        duration: 0.16 * intensity,
        ease: "power2.out",
        overwrite: "auto",
      });
    });
  }, [active, activeIndex, activeWordIndex, parsed, positionMs, reduced, settings.lyricsAnimationIntensity]);

  // Plain lyrics enter with a soft stagger.
  useIsomorphicLayoutEffect(() => {
    if (parsed?.synced || !active) {
      return;
    }
    const container = plainRef.current;
    if (!container) {
      return;
    }
    const paragraphs = Array.from(container.children) as HTMLElement[];
    if (paragraphs.length === 0) {
      return;
    }
    if (reduced) {
      gsap.set(paragraphs, { clearProps: "opacity,transform" });
      return;
    }
    const tween = gsap.fromTo(
      paragraphs,
      { y: 10 },
      {
        y: 0,
        duration: 0.4,
        stagger: 0.025,
        ease: "power2.out",
        clearProps: "transform",
      },
    );
    return () => {
      tween.kill();
    };
  }, [active, lyrics, parsed, reduced]);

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

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-2 pb-2 text-[11px] text-ink-tertiary">
        <span className="rounded-full glass px-2.5 py-1">
          {parsed.synced ? "Synced lyrics" : "Plain lyrics"}
        </span>
        {lyrics?.source ? (
          <span className="rounded-full glass px-2.5 py-1">{lyrics.source}</span>
        ) : null}
        {karaoke ? (
          <span className="rounded-full glass px-2.5 py-1">Word timing</span>
        ) : null}
      </div>

      {parsed.synced ? (
        <div ref={scrollRef} className="omo-scroll relative min-h-0 flex-1 overflow-y-auto">
          <div style={{ paddingTop: "30%", paddingBottom: "48%" }}>
            {parsed.lines.map((line, index) => {
              const isActive = index === activeIndex;
              const wordIndex = isActive ? activeWordIndex : -1;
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
                  }}
                  aria-current={isActive ? "true" : undefined}
                >
                  {line.words.length > 0 && isActive ? (
                    line.words.map((word, wordPosition) => {
                      const state =
                        wordPosition < wordIndex ? "past" : wordPosition === wordIndex ? "active" : "future";
                      return (
                        <span
                          key={`${word.startMs}-${wordPosition}`}
                          data-word-state={state}
                          className="inline-block whitespace-pre-wrap"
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
            ref={plainRef}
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
