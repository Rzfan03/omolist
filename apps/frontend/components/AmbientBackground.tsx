"use client";

import gsap from "gsap";
import { useEffect, useRef, useState } from "react";
import { useMediaUrl } from "@/components/ui";
import {
  DEFAULT_AMBIENT_PALETTE,
  loadAmbientPalette,
  type AmbientPalette,
} from "@/lib/ambient";
import { selectCurrentSong, useAppStore } from "@/lib/store";
import { cn } from "@/lib/utils";

const ORB_COUNT = 4;

const ORB_DRIFT = [
  { xPercent: 16, yPercent: 12, scale: 1.18, duration: 18 },
  { xPercent: -14, yPercent: 16, scale: 1.12, duration: 22 },
  { xPercent: 12, yPercent: -14, scale: 1.2, duration: 25 },
  { xPercent: -16, yPercent: -10, scale: 1.1, duration: 20 },
];

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function AmbientBackground({
  className,
  contained = false,
}: {
  className?: string;
  contained?: boolean;
}) {
  const song = useAppStore(selectCurrentSong);
  const enabled = useAppStore((state) => state.settings.dynamicArtworkBackground);
  const reducedMotion = useAppStore((state) => state.settings.reducedMotion);
  const reducedTransparency = useAppStore((state) => state.settings.reducedTransparency);
  const active = enabled && !reducedTransparency;
  const artworkUrl = useMediaUrl(active ? song?.artworkUrl ?? null : null);
  const [palette, setPalette] = useState<AmbientPalette>(DEFAULT_AMBIENT_PALETTE);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const orbRefs = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    let activeFlag = true;
    if (!active || !artworkUrl) {
      setPalette(DEFAULT_AMBIENT_PALETTE);
      return () => {
        activeFlag = false;
      };
    }
    loadAmbientPalette(artworkUrl)
      .then((next) => {
        if (activeFlag) {
          setPalette(next ?? DEFAULT_AMBIENT_PALETTE);
        }
      })
      .catch(() => {
        if (activeFlag) {
          setPalette(DEFAULT_AMBIENT_PALETTE);
        }
      });
    return () => {
      activeFlag = false;
    };
  }, [artworkUrl, active]);

  useEffect(() => {
    const orbs = orbRefs.current.filter((orb): orb is HTMLDivElement => Boolean(orb));
    if (orbs.length === 0) {
      return;
    }
    const still = reducedMotion || prefersReducedMotion();
    if (still) {
      orbs.forEach((orb, index) => {
        orb.style.backgroundColor = palette[index % palette.length];
      });
      return;
    }
    const tweens = orbs.map((orb, index) =>
      gsap.to(orb, {
        backgroundColor: palette[index % palette.length],
        duration: 1.25,
        ease: "sine.out",
        overwrite: "auto",
      }),
    );
    return () => {
      tweens.forEach((tween) => tween.kill());
    };
  }, [palette, reducedMotion]);

  useEffect(() => {
    const orbs = orbRefs.current.filter((orb): orb is HTMLDivElement => Boolean(orb));
    if (orbs.length === 0) {
      return;
    }
    if (!active) {
      gsap.set(orbs, { clearProps: "transform" });
      return;
    }
    const context = gsap.context(() => {
      if (reducedMotion || prefersReducedMotion()) {
        gsap.set(orbs, { clearProps: "transform" });
        return;
      }
      orbs.forEach((orb, index) => {
        const drift = ORB_DRIFT[index % ORB_DRIFT.length];
        gsap.fromTo(
          orb,
          {
            xPercent: -drift.xPercent * 0.45,
            yPercent: -drift.yPercent * 0.45,
            scale: 1,
          },
          {
            xPercent: drift.xPercent,
            yPercent: drift.yPercent,
            scale: drift.scale,
            duration: drift.duration,
            repeat: -1,
            yoyo: true,
            ease: "sine.inOut",
            delay: index * -1.6,
          },
        );
      });
    }, stageRef);
    return () => context.revert();
  }, [active, reducedMotion]);

  return (
    <div
      ref={stageRef}
      aria-hidden="true"
      className={cn(
        "ambient-stage pointer-events-none inset-0 overflow-hidden transition-opacity duration-700",
        contained ? "absolute" : "fixed",
        !active && "opacity-0",
        className,
      )}
    >
      {Array.from({ length: ORB_COUNT }).map((_, index) => (
        <div
          key={index}
          ref={(element) => {
            orbRefs.current[index] = element;
          }}
          className={cn("ambient-orb", `ambient-orb-${index + 1}`)}
        />
      ))}
      <div className="ambient-veil" />
    </div>
  );
}
