"use client";

import gsap from "gsap";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const EQ_BAR_COUNT = 5;

function EqualizerBars() {
  return (
    <span className="flex h-5 items-end gap-1">
      {Array.from({ length: EQ_BAR_COUNT }).map((_, index) => (
        <span
          key={index}
          data-eq-bar
          className="h-5 w-1 origin-bottom rounded-full bg-ink/45"
        />
      ))}
    </span>
  );
}

function EqualizerCapsule({
  className,
  label,
}: {
  className: string;
  label: string;
}) {
  return (
    <div
      data-eq
      className={cn(
        "glass-strong absolute flex items-center gap-2.5 rounded-full px-3 py-2",
        className,
      )}
    >
      <EqualizerBars />
      <span className="hidden text-[10px] font-semibold text-ink sm:inline">{label}</span>
    </div>
  );
}

export function BackgroundDecor({ paused }: { paused: boolean }) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const tweensRef = useRef<Array<ReturnType<typeof gsap.to>>>([]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) {
      return;
    }
    const context = gsap.context(() => {
      const discs = gsap.utils.toArray<HTMLElement>("[data-disc]");
      const eqs = gsap.utils.toArray<HTMLElement>("[data-eq]");
      const bars = gsap.utils.toArray<HTMLElement>("[data-eq-bar]");
      const tweens: Array<ReturnType<typeof gsap.to>> = [];

      discs.forEach((disc, index) => {
        gsap.set(disc, { transformOrigin: "50% 50%" });
        tweens.push(
          gsap.to(disc, {
            rotation: index % 2 === 0 ? 360 : -360,
            duration: 54 + index * 16,
            repeat: -1,
            ease: "none",
          }),
        );
      });

      eqs.forEach((eq, index) => {
        tweens.push(
          gsap.to(eq, {
            y: index % 2 === 0 ? 10 : -10,
            duration: 5.5 + index * 1.4,
            repeat: -1,
            yoyo: true,
            ease: "sine.inOut",
            delay: index * 0.6,
          }),
        );
      });

      gsap.set(bars, { transformOrigin: "50% 100%" });
      bars.forEach((bar, index) => {
        tweens.push(
          gsap.to(bar, {
            scaleY: gsap.utils.random(0.35, 1),
            duration: gsap.utils.random(0.55, 1.05),
            repeat: -1,
            yoyo: true,
            repeatRefresh: true,
            ease: "sine.inOut",
            delay: (index % EQ_BAR_COUNT) * 0.08,
          }),
        );
      });

      tweensRef.current = tweens;
    }, stage);

    return () => {
      context.revert();
      tweensRef.current = [];
    };
  }, []);

  useEffect(() => {
    for (const tween of tweensRef.current) {
      if (paused) {
        tween.pause();
      } else {
        tween.resume();
      }
    }
  }, [paused]);

  return (
    <div
      ref={stageRef}
      className="pointer-events-none absolute inset-0 overflow-hidden"
      aria-hidden="true"
    >
      <div
        data-disc
        className="absolute -left-24 bottom-[14%] h-56 w-56 rounded-full border border-ink/10 opacity-70 lg:left-[10%] lg:bottom-[22%] lg:h-72 lg:w-72"
      >
        <span className="absolute inset-7 rounded-full border border-ink/10" />
        <span className="absolute inset-14 rounded-full border border-ink/10" />
        <span className="absolute inset-0 m-auto h-16 w-16 rounded-full border border-ink/15 bg-ink/5" />
        <span className="absolute left-1/2 top-5 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-ink/30" />
        <span className="absolute inset-0 m-auto h-3 w-3 rounded-full bg-ink/25" />
      </div>

      <div
        data-disc
        className="absolute -right-20 top-[30%] hidden h-48 w-48 rounded-full border border-ink/10 opacity-60 sm:block lg:right-[9%] lg:top-[30%] lg:h-64 lg:w-64"
      >
        <span className="absolute inset-6 rounded-full border border-ink/10" />
        <span className="absolute inset-12 rounded-full border border-ink/10" />
        <span className="absolute inset-0 m-auto h-12 w-12 rounded-full border border-ink/15 bg-ink/5" />
        <span className="absolute left-1/2 top-4 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-ink/30" />
        <span className="absolute inset-0 m-auto h-2.5 w-2.5 rounded-full bg-ink/25" />
      </div>

      <EqualizerCapsule
        label="Bass"
        className="left-[-18px] top-[58%] flex md:bottom-[26%] md:left-[2%] md:top-auto lg:bottom-[8%] lg:left-[3%]"
      />
      <EqualizerCapsule
        label="Tempo"
        className="right-[2%] top-[38%] hidden md:flex lg:right-[3%]"
      />
    </div>
  );
}
