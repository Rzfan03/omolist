"use client";

import { faCheck } from "@fortawesome/free-solid-svg-icons";
import { useEffect, useState } from "react";
import { GlassButton } from "@/components/ui";
import { AuthShell } from "@/features/auth/AuthShell";
import { GENRE_OPTIONS, genreLabel } from "@/features/auth/genres";
import { useBackdropMotion } from "@/features/auth/OnboardingStage";
import { bridge } from "@/lib/bridge";
import { Icon } from "@/lib/icons";
import { useAppStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export function TasteScreen({
  onContinue,
  onBack,
}: {
  onContinue: () => void;
  onBack: () => void;
}) {
  const savedGenres = useAppStore((state) => state.settings.preferredGenres);
  const updateSettings = useAppStore((state) => state.updateSettings);
  const { setCovers: setBackdropCovers } = useBackdropMotion();
  const [selected, setSelected] = useState<string[]>(() =>
    GENRE_OPTIONS.filter((genre) => savedGenres.includes(genre.id)).map((genre) => genre.id),
  );

  const activeGenre = selected.length > 0 ? selected[selected.length - 1] : null;
  const coverQuery = activeGenre ? `${genreLabel(activeGenre)} songs` : "popular songs";

  useEffect(() => {
    let cancelled = false;
    bridge
      .providerSearch(coverQuery, "songs")
      .then((result) => {
        if (cancelled) {
          return;
        }
        const covers = result.items
          .filter((item) => Boolean(item.artworkUrl))
          .slice(0, 13)
          .map((item) => ({
            id: item.id,
            title: item.title,
            artist: item.subtitle.split(" · ")[0]?.trim() || "Song",
            artworkUrl: item.artworkUrl as string,
          }));
        if (covers.length > 0) {
          setBackdropCovers(covers);
        }
      })
      .catch(() => {
        // Keep the last loaded covers, or the styled fallback when no fetch has succeeded.
      });
    return () => {
      cancelled = true;
    };
  }, [coverQuery, setBackdropCovers]);

  const orderedSelection = () =>
    GENRE_OPTIONS.filter((genre) => selected.includes(genre.id)).map((genre) => genre.id);

  const toggle = (id: string) => {
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  };

  const persist = (nextStep: () => void) => {
    updateSettings({ preferredGenres: orderedSelection() });
    nextStep();
  };

  const helper =
    selected.length === 0
      ? "Choose at least one genre."
      : `${selected.length} ${selected.length === 1 ? "genre" : "genres"} selected.`;

  return (
    <AuthShell
      step={2}
      title="What sounds like you?"
      subtitle="Pick a few genres. Home builds your For you shelf from them."
      onBack={() => persist(onBack)}
    >
      <div className="grid grid-cols-2 gap-2.5" role="group" aria-label="Music genres">
        {GENRE_OPTIONS.map((genre) => {
          const active = selected.includes(genre.id);
          return (
            <button
              key={genre.id}
              type="button"
              data-enter
              aria-pressed={active}
              onClick={() => toggle(genre.id)}
              className={cn(
                "flex min-h-[50px] items-center justify-between gap-2 rounded-[16px] px-4 text-left text-sm transition-[background-color,box-shadow,color,transform] duration-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50",
                active
                  ? "glass-active font-semibold text-ink"
                  : "glass-button text-ink-secondary hover:text-ink",
              )}
            >
              <span>{genre.label}</span>
              <Icon
                icon={faCheck}
                className={cn(
                  "h-3.5 w-3.5 shrink-0 transition-[opacity,transform] duration-200 ease-out",
                  active ? "scale-100 opacity-100" : "scale-50 opacity-0",
                )}
              />
            </button>
          );
        })}
      </div>
      <div data-enter className="mt-2 flex min-h-[44px] items-center">
        <p className="text-xs text-ink-tertiary" role="status" aria-live="polite">
          {helper}
        </p>
      </div>
      <div data-enter className="mt-auto pt-6">
        <GlassButton
          size="lg"
          onClick={() => persist(onContinue)}
          disabled={selected.length === 0}
          className="w-full"
        >
          Next: appearance
        </GlassButton>
      </div>
    </AuthShell>
  );
}
