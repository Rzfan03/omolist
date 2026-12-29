"use client";

import { faArrowRotateRight, faMicrophoneSlash } from "@fortawesome/free-solid-svg-icons";
import gsap from "gsap";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EmptyState, ErrorState, GlassButton, Skeleton } from "@/components/ui";
import { Icon } from "@/lib/icons";
import { findActiveLine, findActiveWord, parseLyrics, type LrcLine } from "@/lib/lrc";
import { invalidateLyrics, loadLyrics, peekLyrics } from "@/lib/lyrics";
import { useIsomorphicLayoutEffect, useMotionReduced } from "@/lib/motion";
import { useAppStore } from "@/lib/store";
import type { LyricsData, Song } from "@/lib/types";
import { cn, safeError } from "@/lib/utils";

type WordState = "past" | "active" | "future";

interface LyricToken {
  text: string;
  space: boolean;
  state?: WordState;
}

function tokenizeLineText(text: string): LyricToken[] {
  return text
    .split(/(\s+)/)
    .filter((token) => token.length > 0)
    .map((token) => ({ text: token, space: /^\s+$/.test(token) }));
}

function lyricTokens(line: LrcLine, active: boolean, wordIndex: number): LyricToken[] {
  const chunks = line.words.length > 0 ? line.words.map((word) => word.text) : [line.text || " "];
  const karaoke = active && line.words.length > 0;
  const tokens: LyricToken[] = [];
  chunks.forEach((chunk, chunkIndex) => {
    const state: WordState | undefined = karaoke
      ? chunkIndex < wordIndex
        ? "past"
        : chunkIndex === wordIndex
          ? "active"
          : "future"
      : undefined;
    for (const token of tokenizeLineText(chunk)) {
      tokens.push(state ? { ...token, state } : token);
    }
  });
  return tokens;
}

function LyricTokens({ tokens }: { tokens: LyricToken[] }) {
  return (
    <>
      {tokens.map((token, tokenIndex) => {
        if (token.space) {
          return (
            <span key={`space-${tokenIndex}`} className="omo-lyrics-space">
              {token.text}
            </span>
          );
        }
        return (
          <span
            key={`word-${tokenIndex}`}
            className="omo-lyrics-word"
            data-word-state={token.state}
          >
            {token.text}
          </span>
        );
      })}
    </>
  );
}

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
  const plainScrollRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const styledLyricsRef = useRef<LyricsData | null>(null);

  useEffect(() => {
    let cancelled = false;
    const settled = peekLyrics(song.id);
    if (settled) {
      if (settled.status === "ready") {
        setLyrics(settled.data);
        setError(null);
        setLoading(false);
      } else {
        setLyrics(null);
        setError(settled.message);
        setLoading(false);
      }
      return () => {
        cancelled = true;
      };
    }
    setLoading(true);
    setError(null);
    setLyrics(null);
    loadLyrics(song)
      .then((data) => {
        if (!cancelled) {
          setLyrics(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(safeError(err));
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [song, revision]);

  const retryLyrics = useCallback(() => {
    invalidateLyrics(song.id);
    setRevision((value) => value + 1);
  }, [song.id]);

  const parsed = useMemo(() => (lyrics ? parseLyrics(lyrics.content) : null), [lyrics]);
  const activeIndex = parsed && parsed.synced ? findActiveLine(parsed.lines, positionMs) : -1;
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

  // Active line and nearby lines keep reading context bright, distant lines recede.
  useIsomorphicLayoutEffect(() => {
    if (!parsed?.synced) {
      return;
    }
    const lines = lineRefs.current.filter((line): line is HTMLButtonElement => Boolean(line));
    if (lines.length === 0) {
      return;
    }
    const inactiveOpacity = Math.max(0.2, Math.min(0.9, settings.lyricsInactiveOpacity));
    const firstStyle = styledLyricsRef.current !== lyrics;
    styledLyricsRef.current = lyrics;

    lines.forEach((line, index) => {
      const isActive = index === activeIndex;
      const distance = activeIndex >= 0 ? Math.abs(index - activeIndex) : 99;
      const proximity = Math.max(0, 1 - distance / 4);
      const opacity =
        activeIndex < 0
          ? 0.88
          : isActive
            ? 1
            : Math.min(0.9, inactiveOpacity + (1 - inactiveOpacity) * proximity * 0.55);
      const scale = isActive ? 1.08 : 1;
      if (reduced || firstStyle) {
        gsap.killTweensOf(line);
        gsap.set(line, { opacity, scale, transformOrigin: "left center" });
        return;
      }
      gsap.to(line, {
        opacity,
        scale,
        transformOrigin: "left center",
        duration: 0.45,
        ease: "power3.out",
        overwrite: "auto",
      });
    });
  }, [activeIndex, lyrics, parsed, reduced, settings.lyricsInactiveOpacity]);

  if (loading) {
    return (
      <div className="flex h-full flex-col" role="status" aria-live="polite">
        <span className="sr-only">Finding lyrics</span>
        <div aria-hidden="true" className="min-h-0 flex-1 overflow-hidden px-0.5 pt-4">
          <div className="space-y-4">
            {["w-4/5", "w-11/12", "w-3/5", "w-5/6", "w-2/3", "w-1/2"].map((width, index) => (
              <Skeleton key={index} className={cn("h-6 rounded-full", width)} />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-2">
        <ErrorState message={error} onRetry={retryLyrics} />
      </div>
    );
  }

  if (!parsed || parsed.lines.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-2">
        <EmptyState
          icon={faMicrophoneSlash}
          title="No lyrics found"
          action={
            <GlassButton variant="secondary" size="sm" onClick={retryLyrics}>
              <Icon icon={faArrowRotateRight} className="h-3.5 w-3.5" />
              Check again
            </GlassButton>
          }
        />
      </div>
    );
  }

  const fontWeight = settings.lyricsFontWeight === "bold" ? 700 : settings.lyricsFontWeight === "medium" ? 500 : 400;

  return (
    <div className="flex h-full flex-col">
      {parsed.synced ? (
        <div ref={scrollRef} className="omo-scroll relative min-h-0 flex-1 overflow-y-auto">
          <div className="pr-5" style={{ paddingTop: "clamp(14px, 6vh, 48px)", paddingBottom: "46vh" }}>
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
                  data-lyric-item
                  onClick={() => onSeek?.(line.timeMs)}
                  className={cn(
                    "omo-lyrics-line block w-full rounded-medium px-1 py-1.5 text-left text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30",
                    isActive && "omo-lyrics-line-active",
                    !onSeek && "cursor-default",
                  )}
                  style={{
                    fontSize: `${settings.lyricsFontSize}px`,
                    lineHeight: settings.lyricsLineSpacing,
                    fontWeight,
                  }}
                  aria-label={line.text || " "}
                  aria-current={isActive ? "true" : undefined}
                >
                  <span aria-hidden="true">
                    <LyricTokens tokens={lyricTokens(line, isActive, wordIndex)} />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div ref={plainScrollRef} className="omo-scroll min-h-0 flex-1 overflow-y-auto">
          <div
            className="space-y-4 px-0.5 pb-10 pt-4 text-ink"
            style={{
              fontSize: `${settings.lyricsFontSize}px`,
              lineHeight: settings.lyricsLineSpacing,
              fontWeight,
            }}
          >
            {parsed.plainLines.map((line, index) => (
              <p
                key={`${line}-${index}`}
                data-lyric-item
                className="omo-lyrics-line"
                style={{ opacity: settings.lyricsInactiveOpacity + 0.3 }}
              >
                <span className="sr-only">{line}</span>
                <span aria-hidden="true">
                  <LyricTokens tokens={tokenizeLineText(line)} />
                </span>
              </p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
