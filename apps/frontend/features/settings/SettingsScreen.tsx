"use client";

import {
  faArrowLeft,
  faArrowRightFromBracket,
  faChevronRight,
  faDatabase,
  faFileShield,
  faHardDrive,
  faPenToSquare,
  faSliders,
  faWaveSquare,
} from "@fortawesome/free-solid-svg-icons";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import { useState } from "react";
import { ConfirmDialog, GlassCard, IconButton, Page, SliderRow, Toggle } from "@/components/ui";
import { Icon } from "@/lib/icons";
import { useAppStore } from "@/lib/store";
import type { AppSettings } from "@/lib/types";
import { cn } from "@/lib/utils";

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-5">
      <h2 className="mb-1.5 px-2 text-[13px] font-semibold text-ink-secondary">{title}</h2>
      <GlassCard className="space-y-1 px-4 py-2">{children}</GlassCard>
    </section>
  );
}

function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="py-2.5">
      <p className="mb-2 text-sm font-medium text-ink">{label}</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            aria-pressed={value === option.value}
            className={cn(
              "min-h-[44px] rounded-full px-4 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40",
              value === option.value ? "glass-active text-ink" : "glass-button text-ink",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function LinkRow({
  icon,
  label,
  onClick,
}: {
  icon: IconDefinition;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-[60px] w-full items-center gap-3 rounded-medium py-2.5 text-left transition-colors hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full glass text-ink-secondary">
        <Icon icon={icon} className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-ink">{label}</span>
      </span>
      <Icon icon={faChevronRight} className="h-3.5 w-3.5 shrink-0 text-ink-tertiary" />
    </button>
  );
}

export function SettingsScreen() {
  const settings = useAppStore((state) => state.settings);
  const capabilities = useAppStore((state) => state.capabilities);
  const updateSettings = useAppStore((state) => state.updateSettings);
  const navigate = useAppStore((state) => state.navigate);
  const back = useAppStore((state) => state.back);
  const resetProfile = useAppStore((state) => state.resetProfile);

  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  function patch(partial: Partial<AppSettings>) {
    updateSettings(partial);
  }

  async function handleReset() {
    if (resetting) {
      return;
    }
    setResetting(true);
    try {
      await resetProfile();
      setResetOpen(false);
    } finally {
      setResetting(false);
    }
  }

  const blurDisabled = !settings.blurEnabled || settings.reducedTransparency;

  return (
    <Page width="narrow">
      <div className="mb-5 flex items-center gap-2">
        <IconButton icon={faArrowLeft} label="Back" onClick={back} />
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold tracking-[-0.01em] text-ink sm:text-2xl">Settings</h1>
        </div>
      </div>

      <Section title="Account">
        <LinkRow
          icon={faPenToSquare}
          label="Edit profile"
          onClick={() => navigate({ name: "editProfile" })}
        />
      </Section>

      <Section title="Appearance">
        <Segmented
          label="Theme"
          value={settings.theme}
          onChange={(theme) => patch({ theme })}
          options={[
            { value: "dark", label: "Dark" },
            { value: "light", label: "Light" },
            { value: "system", label: "System" },
          ]}
        />
        <Toggle
          label="Glass blur"
          checked={settings.blurEnabled}
          onChange={(checked) => patch({ blurEnabled: checked })}
        />
        <SliderRow
          label="Blur radius"
          min={8}
          max={40}
          step={1}
          value={settings.blurRadius}
          displayValue={`${settings.blurRadius}px`}
          disabled={blurDisabled}
          onChange={(value) => patch({ blurRadius: value })}
        />
        <Toggle
          label="Reduced transparency"
          checked={settings.reducedTransparency}
          onChange={(checked) => patch({ reducedTransparency: checked })}
        />
        <Toggle
          label="Reduced motion"
          checked={settings.reducedMotion}
          onChange={(checked) => patch({ reducedMotion: checked })}
        />
        <Toggle
          label="Dynamic artwork background"
          checked={settings.dynamicArtworkBackground}
          onChange={(checked) => patch({ dynamicArtworkBackground: checked })}
        />
      </Section>

      <Section title="Playback">
        <Segmented
          label="Stream quality preference"
          value={settings.audioQuality}
          onChange={(audioQuality) => patch({ audioQuality })}
          options={[
            { value: "low", label: "Low" },
            { value: "normal", label: "Normal" },
            { value: "high", label: "High" },
          ]}
        />
        <SliderRow
          label="Crossfade"
          min={0}
          max={6000}
          step={250}
          value={settings.crossfadeMs}
          displayValue={settings.crossfadeMs === 0 ? "Off" : `${(settings.crossfadeMs / 1000).toFixed(2)} s`}
          disabled={!capabilities?.crossfade}
          onChange={(crossfadeMs) => patch({ crossfadeMs })}
          helper={capabilities?.crossfade ? undefined : "Unavailable on this engine."}
        />
        <SliderRow
          label="Playback speed"
          min={0.5}
          max={2}
          step={0.05}
          value={settings.playbackSpeed}
          displayValue={`${settings.playbackSpeed.toFixed(2)}x`}
          disabled={!capabilities?.speedControl}
          onChange={(playbackSpeed) => patch({ playbackSpeed })}
          helper={capabilities?.speedControl ? undefined : "Unavailable on this engine."}
        />
        <Toggle
          label="Gapless playback"
          description={capabilities?.gapless ? undefined : "Unavailable on this engine."}
          checked={settings.gaplessEnabled && Boolean(capabilities?.gapless)}
          disabled={!capabilities?.gapless}
          onChange={(gaplessEnabled) => patch({ gaplessEnabled })}
        />
        <Toggle
          label="Queue persistence"
          checked={settings.queuePersistenceEnabled}
          onChange={(queuePersistenceEnabled) => patch({ queuePersistenceEnabled })}
        />
        <Toggle
          label="Record listening history"
          checked={settings.keepListeningHistory}
          onChange={(keepListeningHistory) => patch({ keepListeningHistory })}
        />
      </Section>

      <Section title="Lyrics">
        <SliderRow
          label="Font size"
          min={16}
          max={36}
          step={1}
          value={settings.lyricsFontSize}
          displayValue={`${settings.lyricsFontSize}px`}
          onChange={(lyricsFontSize) => patch({ lyricsFontSize })}
        />
        <Segmented
          label="Font weight"
          value={settings.lyricsFontWeight}
          onChange={(lyricsFontWeight) => patch({ lyricsFontWeight })}
          options={[
            { value: "normal", label: "Normal" },
            { value: "medium", label: "Medium" },
            { value: "bold", label: "Bold" },
          ]}
        />
        <SliderRow
          label="Line spacing"
          min={1.1}
          max={2}
          step={0.05}
          value={settings.lyricsLineSpacing}
          displayValue={settings.lyricsLineSpacing.toFixed(2)}
          onChange={(lyricsLineSpacing) => patch({ lyricsLineSpacing })}
        />
        <SliderRow
          label="Inactive line opacity"
          min={0.2}
          max={0.9}
          step={0.02}
          value={settings.lyricsInactiveOpacity}
          displayValue={settings.lyricsInactiveOpacity.toFixed(2)}
          onChange={(lyricsInactiveOpacity) => patch({ lyricsInactiveOpacity })}
        />
        <SliderRow
          label="Animation intensity"
          min={0}
          max={1}
          step={0.05}
          value={settings.lyricsAnimationIntensity}
          displayValue={settings.lyricsAnimationIntensity.toFixed(2)}
          onChange={(lyricsAnimationIntensity) => patch({ lyricsAnimationIntensity })}
        />
        <SliderRow
          label="Active line position"
          min={0.2}
          max={0.7}
          step={0.02}
          value={settings.lyricsActivePosition}
          displayValue={`${Math.round(settings.lyricsActivePosition * 100)}%`}
          onChange={(lyricsActivePosition) => patch({ lyricsActivePosition })}
        />
      </Section>

      <Section title="Audio and output">
        <LinkRow
          icon={faSliders}
          label="Audio effects"
          onClick={() => navigate({ name: "audioEffects" })}
        />
      </Section>

      <Section title="Data and storage">
        <LinkRow
          icon={faHardDrive}
          label="Storage"
          onClick={() => navigate({ name: "storage" })}
        />
        <LinkRow
          icon={faFileShield}
          label="Backup and restore"
          onClick={() => navigate({ name: "backup" })}
        />
        <LinkRow
          icon={faWaveSquare}
          label="Local music"
          onClick={() => navigate({ name: "localMusic" })}
        />
      </Section>

      <Section title="About">
        <LinkRow
          icon={faDatabase}
          label="About OMO"
          onClick={() => navigate({ name: "about" })}
        />
      </Section>

      <section className="mb-5">
        <h2 className="mb-1.5 px-2 text-[13px] font-semibold text-ink-secondary">Session</h2>
        <GlassCard className="px-4 py-2">
          <button
            type="button"
            onClick={() => setResetOpen(true)}
            className="flex min-h-[60px] w-full items-center gap-3 rounded-medium py-2.5 text-left transition-colors hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full glass text-ink-secondary">
              <Icon icon={faArrowRightFromBracket} className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1 text-sm font-medium text-ink">
              Sign out and reset
            </span>
          </button>
        </GlassCard>
        <p className="mt-2 px-2 text-[11px] leading-relaxed text-ink-tertiary">
          Local profile only. Not secure authentication.
        </p>
      </section>

      <ConfirmDialog
        open={resetOpen}
        title="Sign out and reset OMO?"
        message="This deletes your local profile, profile images, playlists, liked songs, listening history, cached lyrics, imported local music, and saved queue from this device. This cannot be undone."
        confirmLabel="Reset everything"
        loading={resetting}
        onConfirm={() => void handleReset()}
        onCancel={() => setResetOpen(false)}
      />
    </Page>
  );
}
