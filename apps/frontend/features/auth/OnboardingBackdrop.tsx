"use client";

import { BackgroundDecor } from "@/features/auth/BackgroundDecor";
import { FloatingCovers, type BackdropCover } from "@/features/auth/FloatingCovers";

export function OnboardingBackdrop({
  paused,
  covers,
}: {
  paused: boolean;
  covers: BackdropCover[] | null;
}) {
  return (
    <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
      <FloatingCovers paused={paused} covers={covers} />
      <BackgroundDecor paused={paused} />
    </div>
  );
}
