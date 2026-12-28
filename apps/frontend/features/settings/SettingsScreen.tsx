"use client";

import {
  faArrowLeft,
  faChevronRight,
  faCircleInfo,
  faDatabase,
  faFileShield,
  faHardDrive,
  faPenToSquare,
  faSliders,
  faWaveSquare,
} from "@fortawesome/free-solid-svg-icons";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import { GlassCard, IconButton, SliderRow, Toggle } from "@/components/ui";
import { Icon } from "@/lib/icons";
import { useAppStore } from "@/lib/store";
import type { AppSettings } from "@/lib/types";
import { cn } from "@/lib/utils";

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-5">
      <h2 className="mb-1 px-1 text-xs font-medium uppercase tracking-[0.14em] text-ink-tertiary">{title}</h2>
      {description ? <p className="mb-2 px-1 text-xs leading-relaxed text-ink-tertiary">{description}</p> : null}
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
              "min-h-[44px] rounded-full border px-4 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40",
              value === option.value
                ? "border-transparent bg-ink text-bg"
                : "border-line bg-glass text-ink hover:bg-ink/10",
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
  description,
  onClick,
}: {
  icon: IconDefinition;
  label: string;
  description?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-[60px] w-full items-center gap-3 rounded-medium py-2.5 text-left transition-colors hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-glass text-ink-secondary">
        <Icon icon={icon} className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-ink">{label}</span>
        {description ? <span className="mt-0.5 block text-xs leading-relaxed text-ink-tertiary">{description}</span> : null}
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

  function patch(partial: Partial<AppSettings>) {
    updateSettings(partial);
  }

  const blurDisabled = !settings.blurEnabled || settings.reducedTransparency;

  return (
    <div className="px-4 pb-8">
      <div className="mb-4 flex items-center gap-2">
        <IconButton icon={faArrowLeft} label="Back" onClick={back} />
        <div>
          <h1 className="text-xl font-semibold tracking-[-0.01em] text-ink">Settings</h1>
          <p className="text-xs text-ink-tertiary">Stored on this device</p>
        </div>
      </div>

      <Section title="Account">
        <LinkRow
          icon={faPenToSquare}
          label="Edit profile"
          description="Display name, bio, username, avatar, and banner"
          onClick={() => navigate({ name: "editProfile" })}
        />
      </Section>

      <Section title="Appearance" description="Monochrome glass surfaces follow these controls.">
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
          description="Applies to glass panels and the full player artwork backdrop when supported."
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
          helper={blurDisabled ? "Enable glass blur and turn off reduced transparency to adjust." : undefined}
        />
        <Toggle
          label="Reduced transparency"
          description="Uses opaque surface tokens instead of translucent glass."
          checked={settings.reducedTransparency}
          onChange={(checked) => patch({ reducedTransparency: checked })}
        />
        <Toggle
          label="Reduced motion"
          description="Removes page transitions, animated lyrics, and parallax motion."
          checked={settings.reducedMotion}
          onChange={(checked) => patch({ reducedMotion: checked })}
        />
        <Toggle
          label="Dynamic artwork background"
          description="Blurs the current cover behind the full player on supported devices."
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
        <p className="-mt-1 pb-2 text-xs leading-relaxed text-ink-tertiary">
          Quality is requested from the public stream provider. Unavailable audio formats fall back automatically.
        </p>
        <SliderRow
          label="Crossfade"
          min={0}
          max={6000}
          step={250}
          value={settings.crossfadeMs}
          displayValue={settings.crossfadeMs === 0 ? "Off" : `${(settings.crossfadeMs / 1000).toFixed(2)} s`}
          disabled={!capabilities?.crossfade}
          onChange={(crossfadeMs) => patch({ crossfadeMs })}
          helper={
            capabilities?.crossfade
              ? "Fades the end of a track and fades in the next track when the WebView engine permits it."
              : "Unavailable in this playback engine. Switching tracks remains immediate."
          }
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
          helper="Pitch-preserving speed is requested; some outputs process audio on their own."
        />
        <Toggle
          label="Gapless playback"
          description={
            capabilities?.gapless
              ? "Removes end padding between consecutive tracks."
              : "Unavailable: the WebView audio engine does not provide true gapless decoding."
          }
          checked={settings.gaplessEnabled && Boolean(capabilities?.gapless)}
          disabled={!capabilities?.gapless}
          onChange={(gaplessEnabled) => patch({ gaplessEnabled })}
        />
        <Toggle
          label="Queue persistence"
          description="Restore the queue, current track, shuffle, and repeat after restarting OMO."
          checked={settings.queuePersistenceEnabled}
          onChange={(queuePersistenceEnabled) => patch({ queuePersistenceEnabled })}
        />
        <Toggle
          label="Record listening history"
          description="Feeds recently played, continue listening, and OMO Wrapped. Turning this off stops new history."
          checked={settings.keepListeningHistory}
          onChange={(keepListeningHistory) => patch({ keepListeningHistory })}
        />
      </Section>

      <Section title="Lyrics" description="Synced LRC lines and word timing follow these controls.">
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
          helper="Scales line highlight motion and karaoke emphasis. Reduced motion disables lyric animation."
        />
        <SliderRow
          label="Active line position"
          min={0.2}
          max={0.7}
          step={0.02}
          value={settings.lyricsActivePosition}
          displayValue={`${Math.round(settings.lyricsActivePosition * 100)}%`}
          onChange={(lyricsActivePosition) => patch({ lyricsActivePosition })}
          helper="Where the current line sits vertically inside the lyrics panel."
        />
      </Section>

      <Section title="Audio and output">
        <LinkRow
          icon={faSliders}
          label="Audio effects"
          description="Equalizer, bass boost, visualizer, and capability limits"
          onClick={() => navigate({ name: "audioEffects" })}
        />
        {capabilities ? (
          <p className="flex items-start gap-2 pb-2 text-[11px] leading-relaxed text-ink-tertiary">
            <Icon icon={faCircleInfo} className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Engine: {capabilities.engine}. Background playback: {capabilities.backgroundAudio ? "supported" : "not supported"}.
          </p>
        ) : null}
      </Section>

      <Section title="Data and storage">
        <LinkRow
          icon={faHardDrive}
          label="Storage"
          description="Usage breakdown and cache tools"
          onClick={() => navigate({ name: "storage" })}
        />
        <LinkRow
          icon={faFileShield}
          label="Backup and restore"
          description="Versioned JSON backup with validation before restore"
          onClick={() => navigate({ name: "backup" })}
        />
        <LinkRow
          icon={faWaveSquare}
          label="Local music"
          description="Import and manage files stored inside OMO"
          onClick={() => navigate({ name: "localMusic" })}
        />
      </Section>

      <Section title="About">
        <LinkRow
          icon={faDatabase}
          label="About OMO"
          description="Version, licenses, and playback capabilities"
          onClick={() => navigate({ name: "about" })}
        />
      </Section>
    </div>
  );
}
