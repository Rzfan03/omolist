"use client";

import gsap from "gsap";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppearanceScreen } from "@/features/auth/AppearanceScreen";
import { AuthScreen } from "@/features/auth/AuthScreen";
import { LibraryStepScreen } from "@/features/auth/LibraryStepScreen";
import { OnboardingStage } from "@/features/auth/OnboardingStage";
import {
  ProfileSetupScreen,
  type ProfileSetupDraft,
} from "@/features/auth/ProfileSetupScreen";
import { ReadyScreen } from "@/features/auth/ReadyScreen";
import { TasteScreen } from "@/features/auth/TasteScreen";
import { WelcomeScreen } from "@/features/auth/WelcomeScreen";
import { prefersReducedMotion, useIsomorphicLayoutEffect, useMotionReduced } from "@/lib/motion";
import { ONBOARDING_STEP_ORDER, useAppStore, type OnboardingStep } from "@/lib/store";
import { cn } from "@/lib/utils";

const STEP_INDEX = new Map<OnboardingStep, number>(
  ONBOARDING_STEP_ORDER.map((step, index) => [step, index]),
);

interface StepPane {
  key: number;
  step: OnboardingStep;
}

function normalizeStep(step: OnboardingStep): OnboardingStep {
  return STEP_INDEX.has(step) ? step : "welcome";
}

export function OnboardingFlow() {
  const onboardingStep = useAppStore((state) => state.onboardingStep);
  const setOnboardingStep = useAppStore((state) => state.setOnboardingStep);
  const reduced = useMotionReduced();
  const step = normalizeStep(onboardingStep);

  const [panes, setPanes] = useState<StepPane[]>([{ key: 0, step }]);
  const [profileDraft, setProfileDraft] = useState<ProfileSetupDraft>({
    displayName: "",
    avatarUri: null,
    bannerUri: null,
  });
  const keyRef = useRef(1);
  const lastStepRef = useRef(step);
  const directionRef = useRef<"forward" | "back">("forward");
  const paneRefs = useRef(new Map<number, HTMLDivElement>());

  const updateProfileDraft = useCallback((patch: Partial<ProfileSetupDraft>) => {
    setProfileDraft((current) => ({ ...current, ...patch }));
  }, []);

  useIsomorphicLayoutEffect(() => {
    const previous = lastStepRef.current;
    if (previous === step) {
      return;
    }
    const previousIndex = STEP_INDEX.get(previous) ?? 0;
    const nextIndex = STEP_INDEX.get(step) ?? 0;
    directionRef.current = nextIndex >= previousIndex ? "forward" : "back";
    lastStepRef.current = step;
    if (typeof window !== "undefined") {
      window.scrollTo(0, 0);
    }
    const nextPane: StepPane = { key: keyRef.current, step };
    keyRef.current += 1;
    setPanes((current) => {
      const last = current[current.length - 1];
      if (!last) {
        return [nextPane];
      }
      if (reduced || prefersReducedMotion()) {
        return [nextPane];
      }
      return [last, nextPane];
    });
  }, [step, reduced]);

  useEffect(() => {
    if (reduced) {
      setPanes((current) => (current.length > 1 ? [current[current.length - 1]] : current));
    }
  }, [reduced]);

  useIsomorphicLayoutEffect(() => {
    if (panes.length === 0) {
      return;
    }
    if (panes.length < 2) {
      const only = paneRefs.current.get(panes[0].key);
      if (only) {
        gsap.set(only, { clearProps: "x,opacity,scale" });
      }
      return;
    }
    const [oldPane, newPane] = panes;
    const oldElement = paneRefs.current.get(oldPane.key);
    const newElement = paneRefs.current.get(newPane.key);
    if (!oldElement || !newElement) {
      setPanes([newPane]);
      return;
    }
    if (reduced || prefersReducedMotion()) {
      setPanes([newPane]);
      return;
    }
    gsap.killTweensOf([oldElement, newElement]);
    gsap.set([oldElement, newElement], { clearProps: "x,opacity,scale" });
    const forward = directionRef.current === "forward";
    const timeline = gsap.timeline({
      onComplete: () => {
        setPanes((current) =>
          current.length === 2 && current[1].key === newPane.key ? [current[1]] : current,
        );
      },
    });
    timeline
      .fromTo(
        newElement,
        { x: forward ? 48 : -48, opacity: 0.25, scale: 0.992 },
        { x: 0, opacity: 1, scale: 1, duration: 0.38, ease: "power3.out" },
        0,
      )
      .to(
        oldElement,
        { x: forward ? -30 : 30, opacity: 0, duration: 0.24, ease: "power2.in" },
        0,
      );
    return () => {
      timeline.kill();
      gsap.set([oldElement, newElement], { clearProps: "x,opacity,scale" });
    };
  }, [panes, reduced]);

  function renderStep(current: OnboardingStep) {
    switch (current) {
      case "taste":
        return (
          <TasteScreen
            onBack={() => setOnboardingStep("welcome")}
            onContinue={() => setOnboardingStep("look")}
          />
        );
      case "look":
        return (
          <AppearanceScreen
            onBack={() => setOnboardingStep("taste")}
            onContinue={() => setOnboardingStep("library")}
          />
        );
      case "library":
        return (
          <LibraryStepScreen
            onBack={() => setOnboardingStep("look")}
            onContinue={() => setOnboardingStep("ready")}
          />
        );
      case "ready":
        return (
          <ReadyScreen
            onBack={() => setOnboardingStep("library")}
            onContinue={() => setOnboardingStep("profile")}
          />
        );
      case "profile":
        return (
          <ProfileSetupScreen
            draft={profileDraft}
            onChange={updateProfileDraft}
            onBack={() => setOnboardingStep("ready")}
            onContinue={() => setOnboardingStep("done")}
          />
        );
      case "done":
        return (
          <AuthScreen
            onBack={() => setOnboardingStep("profile")}
            displayName={profileDraft.displayName}
            avatarUri={profileDraft.avatarUri}
            bannerUri={profileDraft.bannerUri}
          />
        );
      default:
        return <WelcomeScreen onContinue={() => setOnboardingStep("taste")} />;
    }
  }

  return (
    <OnboardingStage>
      <div className="relative z-10">
        {panes.map((pane, index) => {
          const incoming = index === panes.length - 1;
          return (
            <div
              key={pane.key}
              ref={(element) => {
                if (element) {
                  paneRefs.current.set(pane.key, element);
                } else {
                  paneRefs.current.delete(pane.key);
                }
              }}
              className={cn(incoming ? "relative" : "pointer-events-none absolute inset-x-0 top-0")}
              aria-hidden={!incoming ? true : undefined}
              inert={!incoming ? true : undefined}
            >
              {renderStep(pane.step)}
            </div>
          );
        })}
      </div>
    </OnboardingStage>
  );
}
