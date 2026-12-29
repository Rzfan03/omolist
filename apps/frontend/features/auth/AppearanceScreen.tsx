"use client";

import { faCheck } from "@fortawesome/free-solid-svg-icons";
import { OmoWordmark } from "@/components/OmoMark";
import { GlassButton, Toggle } from "@/components/ui";
import { AuthShell } from "@/features/auth/AuthShell";
import { Icon } from "@/lib/icons";
import { useAppStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { ThemeMode } from "@/lib/types";

const THEMES: Array<{ id: ThemeMode; label: string }> = [
  { id: "dark", label: "Dark" },
  { id: "light", label: "Light" },
  { id: "system", label: "System" },
];

function ThemeSwatch({ mode }: { mode: ThemeMode }) {
  if (mode === "system") {
    return (
      <span
        aria-hidden="true"
        className="relative h-6 w-10 overflow-hidden rounded-md border border-ink/20"
      >
        <span className="absolute inset-y-0 left-0 w-1/2 bg-neutral-900" />
        <span className="absolute inset-y-0 right-0 w-1/2 bg-neutral-100" />
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        "h-6 w-10 rounded-md border transition-colors duration-200",
        mode === "dark" ? "border-white/20 bg-neutral-900" : "border-black/10 bg-neutral-100",
      )}
    />
  );
}

export function AppearanceScreen({
  onContinue,
  onBack,
}: {
  onContinue: () => void;
  onBack: () => void;
}) {
  const settings = useAppStore((state) => state.settings);
  const updateSettings = useAppStore((state) => state.updateSettings);

  return (
    <AuthShell
      step={3}
      title="Make it yours"
      subtitle="Pick how OMO looks. Changes apply now."
      onBack={onBack}
      media={
        <div className="glass-strong flex h-[170px] items-center justify-center overflow-hidden rounded-[28px]">
          <div className="flex flex-col items-center gap-4">
            <OmoWordmark className="h-11 w-auto" />
            <div aria-hidden="true" className="flex h-7 items-end gap-1.5">
              {[14, 24, 10, 20, 16].map((height, index) => (
                <span
                  key={index}
                  className="w-1.5 rounded-full bg-ink/35"
                  style={{ height: `${height}px` }}
                />
              ))}
            </div>
          </div>
        </div>
      }
    >
      <fieldset>
        <legend data-enter className="text-[13px] font-medium text-ink-secondary">
          Theme
        </legend>
        <div className="mt-2 grid grid-cols-3 gap-2.5">
          {THEMES.map((theme) => {
            const active = settings.theme === theme.id;
            return (
              <label
                key={theme.id}
                data-enter
                className={cn(
                  "flex min-h-[68px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[18px] px-2 text-xs font-medium transition-[background-color,box-shadow,color,transform] duration-200 focus-within:ring-2 focus-within:ring-ink/50",
                  active
                    ? "glass-active font-semibold text-ink"
                    : "glass-button text-ink-secondary hover:text-ink",
                )}
              >
                <input
                  type="radio"
                  name="onboarding-theme"
                  value={theme.id}
                  checked={active}
                  onChange={() => updateSettings({ theme: theme.id })}
                  className="sr-only"
                />
                <ThemeSwatch mode={theme.id} />
                <span className="flex items-center gap-1">
                  <Icon
                    icon={faCheck}
                    className={cn(
                      "h-3 w-3 transition-[opacity,transform] duration-200 ease-out",
                      active ? "scale-100 opacity-100" : "scale-50 opacity-0",
                    )}
                  />
                  {theme.label}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="glass mt-4 divide-y divide-line rounded-[20px] px-4">
        <div data-enter>
          <Toggle
            label="Ambient artwork color"
            description="Tint the background from the current cover."
            checked={settings.dynamicArtworkBackground}
            onChange={(checked) => updateSettings({ dynamicArtworkBackground: checked })}
          />
        </div>
        <div data-enter>
          <Toggle
            label="Reduce motion"
            description="Turn off background drift and transitions."
            checked={settings.reducedMotion}
            onChange={(checked) => updateSettings({ reducedMotion: checked })}
          />
        </div>
        <div data-enter>
          <Toggle
            label="Reduce transparency"
            description="Use solid backgrounds instead of blurred glass."
            checked={settings.reducedTransparency}
            onChange={(checked) => updateSettings({ reducedTransparency: checked })}
          />
        </div>
      </div>

      <div data-enter className="mt-auto pt-6">
        <GlassButton size="lg" onClick={onContinue} className="w-full">
          Next: local files
        </GlassButton>
      </div>
    </AuthShell>
  );
}
