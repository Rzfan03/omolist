"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { OnboardingBackdrop } from "@/features/auth/OnboardingBackdrop";
import type { BackdropCover } from "@/features/auth/FloatingCovers";
import { useMotionReduced } from "@/lib/motion";

interface BackdropMotion {
  canPause: boolean;
  paused: boolean;
  toggle: () => void;
  setCovers: (covers: BackdropCover[]) => void;
}

const BackdropMotionContext = createContext<BackdropMotion>({
  canPause: false,
  paused: true,
  toggle: () => {},
  setCovers: () => {},
});

export function useBackdropMotion(): BackdropMotion {
  return useContext(BackdropMotionContext);
}

export function OnboardingStage({ children }: { children: ReactNode }) {
  const reducedMotion = useMotionReduced();
  const [pausedByUser, setPausedByUser] = useState(false);
  const [covers, setCovers] = useState<BackdropCover[] | null>(null);
  const paused = pausedByUser || reducedMotion;

  return (
    <BackdropMotionContext.Provider
      value={{
        canPause: !reducedMotion,
        paused,
        toggle: () => setPausedByUser((value) => !value),
        setCovers,
      }}
    >
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <OnboardingBackdrop paused={paused} covers={covers} />
        <div aria-hidden="true" className="absolute inset-0 bg-bg/55" />
      </div>
      {children}
    </BackdropMotionContext.Provider>
  );
}
