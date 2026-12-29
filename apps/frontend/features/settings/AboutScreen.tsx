"use client";

import { faArrowLeft, faMusic, faShieldHalved } from "@fortawesome/free-solid-svg-icons";
import { useEffect, useState } from "react";
import { OmoWordmark } from "@/components/OmoMark";
import { GlassCard, IconButton, Page, Skeleton } from "@/components/ui";
import { bridge } from "@/lib/bridge";
import { Icon } from "@/lib/icons";
import { useAppStore } from "@/lib/store";
import type { AppInfo } from "@/lib/types";
import { safeError } from "@/lib/utils";

const DEPENDENCIES = [
  "Tauri 2 · MIT/Apache-2.0",
  "Next.js 16 · MIT",
  "React 19 · MIT",
  "Tailwind CSS 4 · MIT",
  "GSAP 3 · GSAP standard license",
  "Font Awesome Free 7 · CC BY 4.0 / SIL OFL / MIT",
  "Zustand 5 · MIT",
  "dnd-kit · MIT",
  "html-to-image · MIT",
  "Rust: rusqlite, reqwest, serde, chrono, base64, urlencoding",
  "SQLite · Public Domain",
];

export function AboutScreen() {
  const back = useAppStore((state) => state.back);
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
    <Page width="narrow">
      <div className="mb-5 flex items-center gap-2">
        <IconButton icon={faArrowLeft} label="Back" onClick={back} />
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold tracking-[-0.01em] text-ink sm:text-2xl">About OMO</h1>
        </div>
      </div>

      <GlassCard strong className="mb-4 flex flex-col items-center px-5 py-7 text-center sm:py-9">
        <OmoWordmark className="h-20 w-auto" />
        {info ? (
          <p className="mt-3 text-xs text-ink-tertiary">Version {info.version}</p>
        ) : error ? (
          <p className="mt-3 text-xs text-ink-tertiary">{error}</p>
        ) : (
          <Skeleton className="mt-3 h-3 w-44 rounded-full" />
        )}
        {profile ? <p className="mt-1 text-xs text-ink-tertiary">Profile: @{profile.username}</p> : null}
      </GlassCard>

      <div className="grid gap-4">
        <GlassCard className="p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <Icon icon={faMusic} className="mt-0.5 h-4 w-4 shrink-0 text-ink-secondary" />
            <div className="space-y-1.5 text-xs leading-relaxed text-ink-secondary">
              <p className="text-sm font-medium text-ink">What OMO does</p>
              <p>Plays music from YouTube Music and lyrics from LRCLIB. Your library and history stay on this device.</p>
              <p>Not affiliated with YouTube, Google, or LRCLIB.</p>
            </div>
          </div>
        </GlassCard>

        <GlassCard className="p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <Icon icon={faShieldHalved} className="mt-0.5 h-4 w-4 shrink-0 text-ink-secondary" />
            <div className="min-w-0 flex-1 space-y-2 text-xs leading-relaxed text-ink-secondary">
              <p className="text-sm font-medium text-ink">License and open source</p>
              <p>Free software under GNU GPL v3.0. Full license text ships with the repository.</p>
              <details className="rounded-xl border border-line px-3 py-2">
                <summary className="cursor-pointer select-none">Third-party licenses</summary>
                <ul className="mt-2 grid gap-1 text-ink-tertiary sm:grid-cols-2">
                  {DEPENDENCIES.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <p className="mt-2 text-ink-tertiary">Full texts are in THIRD_PARTY_LICENSES.</p>
              </details>
            </div>
          </div>
        </GlassCard>
      </div>

      <p className="mt-5 px-2 text-center text-[11px] leading-relaxed text-ink-tertiary">
        Your profile and library are stored on this device. They are not password protected or encrypted.
      </p>
    </Page>
  );
}
