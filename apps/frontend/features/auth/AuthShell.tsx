"use client";

import { faArrowLeft, faPause, faPlay } from "@fortawesome/free-solid-svg-icons";
import gsap from "gsap";
import { useRef, type ReactNode } from "react";
import { OmoWordmark } from "@/components/OmoMark";
import { IconButton } from "@/components/ui";
import { useBackdropMotion } from "@/features/auth/OnboardingStage";
import { useIsomorphicLayoutEffect, useMotionReduced } from "@/lib/motion";

const STEPS = [
  "Welcome",
  "Music taste",
  "Appearance",
  "Local files",
  "Ready",
  "Profile setup",
  "Username",
] as const;

export function AuthShell({
  step,
  title,
  subtitle,
  media,
  onBack,
  children,
  footer,
}: {
  step: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  title: string;
  subtitle: string;
  media?: ReactNode;
  onBack?: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const total = STEPS.length;
  const rootRef = useRef<HTMLElement | null>(null);
  const reduced = useMotionReduced();
  const reducedOnMountRef = useRef(reduced);
  const backdropMotion = useBackdropMotion();

  useIsomorphicLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || reducedOnMountRef.current) {
      return;
    }
    const items = Array.from(root.querySelectorAll<HTMLElement>("[data-enter]"));
    if (items.length === 0) {
      return;
    }
    const context = gsap.context(() => {
      gsap.fromTo(
        items,
        { opacity: 0, y: 14 },
        {
          opacity: 1,
          y: 0,
          duration: 0.45,
          delay: 0.06,
          stagger: 0.055,
          ease: "power3.out",
          overwrite: "auto",
          clearProps: "opacity,transform",
        },
      );
    }, root);
    return () => context.revert();
  }, []);

  return (
    <main
      ref={rootRef}
      className="relative z-10 mx-auto flex min-h-screen w-full max-w-[430px] flex-col px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6"
    >
      <header data-enter className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <div className="flex items-center justify-start">
          {onBack ? (
            <IconButton icon={faArrowLeft} label="Back" onClick={onBack} />
          ) : (
            <span className="glass flex h-11 w-11 items-center justify-center rounded-[14px]">
              <OmoWordmark className="h-5 w-auto" />
            </span>
          )}
        </div>
        <p className="truncate text-center text-[13px] font-semibold text-ink">{STEPS[step - 1]}</p>
        <div className="flex items-center justify-end gap-1.5">
          <p className="text-xs font-medium tabular-nums text-ink-secondary">
            {step} / {total}
          </p>
          {backdropMotion.canPause ? (
            <IconButton
              icon={backdropMotion.paused ? faPlay : faPause}
              label={backdropMotion.paused ? "Play background motion" : "Pause background motion"}
              active={backdropMotion.paused}
              onClick={backdropMotion.toggle}
            />
          ) : null}
        </div>
      </header>

      <div
        data-enter
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-ink/10"
        role="progressbar"
        aria-label="Setup progress"
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={step}
        aria-valuetext={`Step ${step} of ${total}: ${STEPS[step - 1]}`}
      >
        <div
          className="h-full rounded-full bg-ink transition-[width] duration-300 motion-reduce:transition-none"
          style={{ width: `${(step / total) * 100}%` }}
        />
      </div>

      {media ? (
        <div data-enter className="mt-5">
          {media}
        </div>
      ) : null}

      <div data-enter className={media ? "mt-5" : "mt-7"}>
        <h1 className="text-[30px] font-bold leading-[1.08] tracking-[-0.03em] text-ink sm:text-[34px]">
          {title}
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-ink-secondary">{subtitle}</p>
      </div>

      <div className="mt-5 flex flex-1 flex-col">{children}</div>

      {footer ? (
        <footer data-enter className="mt-4 text-center text-xs leading-relaxed text-ink-secondary">
          {footer}
        </footer>
      ) : null}
    </main>
  );
}
