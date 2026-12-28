"use client";

import { faArrowLeft, faCircleInfo, faMusic, faShieldHalved } from "@fortawesome/free-solid-svg-icons";
import { useEffect, useState } from "react";
import { OmoMark } from "@/components/OmoMark";
import { GlassCard, IconButton } from "@/components/ui";
import { bridge } from "@/lib/bridge";
import { Icon } from "@/lib/icons";
import { useAppStore } from "@/lib/store";
import type { AppInfo } from "@/lib/types";
import { safeError } from "@/lib/utils";

const DEPENDENCIES = [
  "Tauri 2 · MIT/Apache-2.0",
  "Next.js 15 · MIT",
  "React 19 · MIT",
  "Tailwind CSS 3 · MIT",
  "GSAP 3 · GSAP standard license",
  "Font Awesome Free 6 · CC BY 4.0 / SIL OFL / MIT",
  "Zustand 5 · MIT",
  "dnd-kit · MIT",
  "html-to-image · MIT",
  "Rust: rusqlite, reqwest, serde, chrono, base64, urlencoding",
  "SQLite · Public Domain",
];

export function AboutScreen() {
  const back = useAppStore((state) => state.back);
  const capabilities = useAppStore((state) => state.capabilities);
  const profile = useAppStore((state) => state.profile);
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    bridge
      .appInfo()
      .then((result) => {
        if (!cancelled) {
          setInfo(result);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(safeError(err));
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="px-4 pb-8">
      <div className="mb-4 flex items-center gap-2">
        <IconButton icon={faArrowLeft} label="Back" onClick={back} />
        <h1 className="text-xl font-semibold tracking-[-0.01em] text-ink">About OMO</h1>
      </div>

      <GlassCard strong className="mb-4 flex flex-col items-center px-5 py-7 text-center">
        <OmoMark className="h-16 w-16" />
        <p className="mt-4 text-2xl font-semibold tracking-[-0.02em] text-ink">OMO</p>
        <p className="mt-1 text-sm text-ink-secondary">Local-first music player</p>
        {info ? (
          <p className="mt-3 text-xs text-ink-tertiary">
            Version {info.version} · {info.platform} · {info.arch}
          </p>
        ) : error ? (
          <p className="mt-3 text-xs text-ink-tertiary">{error}</p>
        ) : (
          <p className="mt-3 text-xs text-ink-tertiary">Reading app details</p>
        )}
        {profile ? <p className="mt-1 text-xs text-ink-tertiary">Signed in locally as @{profile.username}</p> : null}
      </GlassCard>

      <GlassCard className="mb-4 p-4">
        <div className="flex items-start gap-3">
          <Icon icon={faMusic} className="mt-0.5 h-4 w-4 shrink-0 text-ink-secondary" />
          <div className="space-y-1.5 text-xs leading-relaxed text-ink-secondary">
            <p className="text-sm font-medium text-ink">What OMO does</p>
            <p>
              OMO plays public YouTube Music catalog through unauthenticated InnerTube requests and fetches lyrics from
              LRCLIB. Your profile, library, queue, and listening history live in a local SQLite database.
            </p>
            <p>
              OMO is not affiliated with YouTube, Google, or LRCLIB. No account login, DRM bypass, paywall access, or
              region restriction circumvention is provided. Streams may expire or become unavailable.
            </p>
          </div>
        </div>
      </GlassCard>

      {capabilities ? (
        <GlassCard className="mb-4 p-4">
          <div className="flex items-start gap-3">
            <Icon icon={faCircleInfo} className="mt-0.5 h-4 w-4 shrink-0 text-ink-secondary" />
            <div className="min-w-0 flex-1 space-y-1.5 text-xs leading-relaxed text-ink-secondary">
              <p className="text-sm font-medium text-ink">Playback capabilities</p>
              <p>Engine: {capabilities.engine}</p>
              <ul className="grid grid-cols-2 gap-x-3 gap-y-1">
                {[
                  ["Background audio", capabilities.backgroundAudio],
                  ["MediaSession", capabilities.mediaSession],
                  ["Lock screen controls", capabilities.lockScreenControls],
                  ["Equalizer (local files)", capabilities.equalizer],
                  ["Sleep timer", capabilities.sleepTimer],
                  ["Speed control", capabilities.speedControl],
                  ["Gapless", capabilities.gapless],
                  ["Crossfade", capabilities.crossfade],
                ].map(([label, available]) => (
                  <li key={String(label)}>
                    {label}: {available ? "Yes" : "No"}
                  </li>
                ))}
              </ul>
              {capabilities.notes.map((note) => (
                <p key={note} className="text-ink-tertiary">
                  {note}
                </p>
              ))}
            </div>
          </div>
        </GlassCard>
      ) : null}

      <GlassCard className="mb-4 p-4">
        <div className="flex items-start gap-3">
          <Icon icon={faShieldHalved} className="mt-0.5 h-4 w-4 shrink-0 text-ink-secondary" />
          <div className="space-y-1.5 text-xs leading-relaxed text-ink-secondary">
            <p className="text-sm font-medium text-ink">License and open source</p>
            <p>
              OMO is free software distributed under the GNU General Public License v3.0. The source is available in the
              project repository, and the full license text ships with the repository.
            </p>
            <ul className="space-y-1 text-ink-tertiary">
              {DEPENDENCIES.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <p className="text-ink-tertiary">
              Complete dependency license texts are listed in THIRD_PARTY_LICENSES in the repository.
            </p>
          </div>
        </div>
      </GlassCard>

      <p className="px-2 text-center text-[11px] leading-relaxed text-ink-tertiary">
        Local profiles are not secure authentication and do not encrypt data at rest.
      </p>
    </div>
  );
}
