"use client";

import { faCheck, faFileAudio, faMusic, faSliders } from "@fortawesome/free-solid-svg-icons";
import { GlassButton, GlassCard } from "@/components/ui";
import { AuthShell } from "@/features/auth/AuthShell";
import { genreLabel } from "@/features/auth/genres";
import { Icon, type IconDefinition } from "@/lib/icons";
import { useAppStore } from "@/lib/store";

const THEME_LABELS = { dark: "Dark", light: "Light", system: "System" } as const;

function SummaryRow({
  icon,
  label,
  value,
}: {
  icon: IconDefinition;
  label: string;
  value: string;
}) {
  return (
    <div data-enter className="flex items-center justify-between gap-4 py-3">
      <dt className="flex shrink-0 items-center gap-2.5 text-sm text-ink-secondary">
        <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-ink/10 text-ink">
          <Icon icon={icon} className="h-3.5 w-3.5" />
        </span>
        {label}
      </dt>
      <dd className="min-w-0 break-words text-right text-sm font-medium text-ink">{value}</dd>
    </div>
  );
}

export function ReadyScreen({
  onContinue,
  onBack,
}: {
  onContinue: () => void;
  onBack: () => void;
}) {
  const settings = useAppStore((state) => state.settings);
  const localSongs = useAppStore((state) => state.localSongs);

  const genres =
    settings.preferredGenres.length > 0
      ? settings.preferredGenres.map(genreLabel).join(", ")
      : "None selected";
  const tracks = `${localSongs.length} ${localSongs.length === 1 ? "track" : "tracks"}`;

  return (
    <AuthShell
      step={5}
      title="Ready when you are"
      subtitle="Your choices are saved. Next, set up your profile."
      onBack={onBack}
      media={
        <div className="glass-strong flex h-[150px] items-center justify-center overflow-hidden rounded-[28px]">
          <span className="glass-active flex h-16 w-16 items-center justify-center rounded-full text-ink">
            <Icon icon={faCheck} className="h-6 w-6" />
          </span>
        </div>
      }
    >
      <GlassCard className="px-4">
        <dl className="divide-y divide-line">
          <SummaryRow icon={faMusic} label="Genres" value={genres} />
          <SummaryRow icon={faSliders} label="Theme" value={THEME_LABELS[settings.theme]} />
          <SummaryRow icon={faFileAudio} label="Local music" value={tracks} />
        </dl>
      </GlassCard>
      <div data-enter className="mt-auto pt-6">
        <GlassButton size="lg" onClick={onContinue} className="w-full">
          Next: profile setup
        </GlassButton>
      </div>
    </AuthShell>
  );
}
