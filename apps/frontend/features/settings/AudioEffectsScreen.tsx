"use client";

import { faArrowLeft, faCircleInfo, faSliders, faVolumeHigh } from "@fortawesome/free-solid-svg-icons";
import { useEffect, useRef } from "react";
import { GlassCard, IconButton, SliderRow, Toggle } from "@/components/ui";
import { Icon } from "@/lib/icons";
import { playerEngine } from "@/lib/player";
import { useAppStore } from "@/lib/store";
import type { EqualizerPreset } from "@/lib/types";
import { cn } from "@/lib/utils";

const BANDS = [
  { label: "60 Hz", frequency: 60 },
  { label: "230 Hz", frequency: 230 },
  { label: "910 Hz", frequency: 910 },
  { label: "3.6 kHz", frequency: 3600 },
  { label: "14 kHz", frequency: 14000 },
];

const PRESETS: Array<{ id: EqualizerPreset; label: string; gains: number[]; bass: number }> = [
  { id: "flat", label: "Flat", gains: [0, 0, 0, 0, 0], bass: 0 },
  { id: "bass", label: "Bass", gains: [5, 3, 0, -1, -2], bass: 5 },
  { id: "vocal", label: "Vocal", gains: [-2, 0, 4, 3, 1], bass: 0 },
  { id: "treble", label: "Treble", gains: [-2, -1, 1, 4, 5], bass: 0 },
];

function Visualizer({ available }: { available: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reducedMotion = useAppStore((state) => state.settings.reducedMotion);

  useEffect(() => {
    if (!available) {
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }
    let raf = 0;
    const draw = () => {
      const analyser = playerEngine.getAnalyser();
      const width = canvas.width;
      const height = canvas.height;
      context.clearRect(0, 0, width, height);
      const styles = getComputedStyle(document.documentElement);
      const ink = styles.getPropertyValue("--omo-text").trim() || "255 255 255";
      if (!analyser) {
        context.fillStyle = `rgb(${ink} / 0.25)`;
        context.font = "12px sans-serif";
        context.textAlign = "center";
        context.fillText("Play a local track to see live bars", width / 2, height / 2);
      } else {
        const data = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(data);
        const bars = 32;
        const step = Math.floor(data.length / bars);
        const barWidth = width / bars;
        for (let index = 0; index < bars; index += 1) {
          let sum = 0;
          for (let offset = 0; offset < step; offset += 1) {
            sum += data[index * step + offset] ?? 0;
          }
          const value = sum / Math.max(1, step) / 255;
          const barHeight = Math.max(2, value * height);
          context.fillStyle = `rgb(${ink} / ${0.35 + value * 0.6})`;
          context.fillRect(index * barWidth + 1, height - barHeight, Math.max(1, barWidth - 2), barHeight);
        }
      }
      if (!reducedMotion) {
        raf = window.requestAnimationFrame(draw);
      }
    };
    draw();
    return () => {
      window.cancelAnimationFrame(raf);
    };
  }, [available, reducedMotion]);

  if (reducedMotion) {
    return (
      <p className="text-xs leading-relaxed text-ink-tertiary">
        Visualizer animation is paused because reduced motion is enabled.
      </p>
    );
  }

  return (
    <div className="overflow-hidden rounded-large border border-line bg-surface">
      <canvas ref={canvasRef} width={640} height={140} className="h-24 w-full" aria-label="Audio visualizer" />
    </div>
  );
}

export function AudioEffectsScreen() {
  const settings = useAppStore((state) => state.settings);
  const capabilities = useAppStore((state) => state.capabilities);
  const sourceKind = useAppStore((state) => state.sourceKind);
  const updateSettings = useAppStore((state) => state.updateSettings);
  const back = useAppStore((state) => state.back);

  const supported = Boolean(capabilities?.equalizer);

  function applyPreset(preset: EqualizerPreset) {
    if (preset === "custom") {
      updateSettings({ equalizerPreset: "custom" });
      return;
    }
    const found = PRESETS.find((item) => item.id === preset);
    if (!found) {
      return;
    }
    updateSettings({
      equalizerPreset: found.id,
      equalizerGains: found.gains,
      bassBoost: found.bass,
      equalizerEnabled: true,
    });
  }

  function setBand(index: number, value: number) {
    const gains = [...settings.equalizerGains];
    while (gains.length < BANDS.length) {
      gains.push(0);
    }
    gains[index] = value;
    updateSettings({ equalizerGains: gains.slice(0, BANDS.length), equalizerPreset: "custom", equalizerEnabled: true });
  }

  return (
    <div className="px-4 pb-8">
      <div className="mb-4 flex items-center gap-2">
        <IconButton icon={faArrowLeft} label="Back" onClick={back} />
        <div>
          <h1 className="text-xl font-semibold tracking-[-0.01em] text-ink">Audio effects</h1>
          <p className="text-xs text-ink-tertiary">Equalizer, bass boost, and visualizer</p>
        </div>
      </div>

      <GlassCard strong className="mb-5 flex gap-3 p-4">
        <Icon icon={faCircleInfo} className="mt-0.5 h-4 w-4 shrink-0 text-ink-secondary" />
        <div className="space-y-1.5 text-xs leading-relaxed text-ink-secondary">
          <p className="font-medium text-ink">Capability limits on this build</p>
          <p>
            Audio effects run through the WebView Web Audio engine and apply only to local files imported into OMO.
            Remote streams bypass effects so cross-origin audio is never silenced.
          </p>
          {sourceKind === "remote" ? (
            <p>Current track is a remote stream, so effects will not change its sound.</p>
          ) : null}
          {capabilities?.notes.map((note) => (
            <p key={note} className="text-ink-tertiary">
              {note}
            </p>
          ))}
          {!supported ? <p>This device build reports equalizer processing as unavailable.</p> : null}
        </div>
      </GlassCard>

      <GlassCard className="mb-5 px-4 py-2">
        <Toggle
          label="Enable equalizer"
          description={supported ? "Applies to local playback immediately." : "Unavailable on this build."}
          checked={settings.equalizerEnabled && supported}
          disabled={!supported}
          onChange={(equalizerEnabled) => updateSettings({ equalizerEnabled })}
        />
      </GlassCard>

      <section className="mb-5">
        <h2 className="mb-2 px-1 text-xs font-medium uppercase tracking-[0.14em] text-ink-tertiary">Presets</h2>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              disabled={!supported}
              onClick={() => applyPreset(preset.id)}
              aria-pressed={settings.equalizerPreset === preset.id}
              className={cn(
                "min-h-[44px] rounded-full border px-4 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40 disabled:opacity-45",
                settings.equalizerPreset === preset.id
                  ? "border-transparent bg-ink text-bg"
                  : "border-line bg-glass text-ink hover:bg-ink/10",
              )}
            >
              {preset.label}
            </button>
          ))}
          <span
            className={cn(
              "inline-flex min-h-[44px] items-center rounded-full border px-4 text-sm",
              settings.equalizerPreset === "custom"
                ? "border-transparent bg-ink text-bg"
                : "border-line bg-glass text-ink-tertiary",
            )}
          >
            Custom
          </span>
        </div>
      </section>

      <GlassCard className="mb-5 px-4 py-3">
        <div className="mb-1 flex items-center gap-2 text-sm font-medium text-ink">
          <Icon icon={faSliders} className="h-4 w-4 text-ink-secondary" />
          5-band equalizer
        </div>
        {BANDS.map((band, index) => (
          <SliderRow
            key={band.frequency}
            label={band.label}
            min={-12}
            max={12}
            step={1}
            value={settings.equalizerGains[index] ?? 0}
            displayValue={`${(settings.equalizerGains[index] ?? 0) > 0 ? "+" : ""}${settings.equalizerGains[index] ?? 0} dB`}
            disabled={!supported}
            onChange={(value) => setBand(index, value)}
          />
        ))}
      </GlassCard>

      <GlassCard className="mb-5 px-4 py-3">
        <div className="flex items-center gap-2 text-sm font-medium text-ink">
          <Icon icon={faVolumeHigh} className="h-4 w-4 text-ink-secondary" />
          Bass boost
        </div>
        <SliderRow
          label="Low frequency boost"
          min={0}
          max={12}
          step={1}
          value={settings.bassBoost}
          displayValue={`+${settings.bassBoost} dB`}
          disabled={!supported}
          onChange={(bassBoost) => updateSettings({ bassBoost, equalizerPreset: "custom", equalizerEnabled: true })}
          helper="Adds low-shelf gain below 100 Hz. High boost can clip loud tracks."
        />
      </GlassCard>

      <section>
        <h2 className="mb-2 px-1 text-xs font-medium uppercase tracking-[0.14em] text-ink-tertiary">Visualizer</h2>
        <Visualizer available={supported} />
        <p className="mt-3 text-[11px] leading-relaxed text-ink-tertiary">
          Bars respond to a live frequency analyser while a local track is playing. Remote streams show an inactive state.
        </p>
      </section>
    </div>
  );
}
