"use client";

import { faCheck } from "@fortawesome/free-solid-svg-icons";
import { OmoWordmark } from "@/components/OmoMark";
import { GlassButton } from "@/components/ui";
import { AuthShell } from "@/features/auth/AuthShell";
import { Icon } from "@/lib/icons";

const CAPABILITIES = [
  "Play MP3, M4A, FLAC, WAV, and OGG files",
  "Search and stream public YouTube Music",
  "Keep playlists, history, and likes on this device",
];

export function WelcomeScreen({ onContinue }: { onContinue: () => void }) {
  return (
    <AuthShell
      step={1}
      title="Music that stays yours"
      subtitle="OMO plays files stored on this device and public YouTube Music streams. Your library stays local."
      media={
        <div className="glass-strong relative flex h-[200px] items-center justify-center overflow-hidden rounded-[28px]">
          <div aria-hidden="true" className="absolute h-44 w-44 rounded-full border border-ink/10" />
          <div aria-hidden="true" className="absolute h-32 w-32 rounded-full border border-ink/10" />
          <div
            aria-hidden="true"
            className="absolute h-24 w-24 rounded-full border border-ink/10"
          />
          <OmoWordmark className="relative h-16 w-auto" />
        </div>
      }
    >
      <ul className="space-y-3">
        {CAPABILITIES.map((item) => (
          <li
            key={item}
            data-enter
            className="flex items-start gap-3 text-sm leading-relaxed text-ink-secondary"
          >
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink/10 text-ink">
              <Icon icon={faCheck} className="h-3 w-3" />
            </span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
      <div data-enter className="mt-auto pt-6">
        <GlassButton size="lg" onClick={onContinue} className="w-full">
          Set up my music
        </GlassButton>
      </div>
    </AuthShell>
  );
}
