"use client";

import gsap from "gsap";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { useAppStore } from "./store";

export const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export interface MotionRevealOptions {
  y?: number;
  x?: number;
  scale?: number;
}

let revealBatch: HTMLElement[] = [];
let revealFrame: number | null = null;

function flushRevealBatch() {
  revealFrame = null;
  const batch = revealBatch;
  revealBatch = [];
  batch.forEach((element, index) => {
    const delay = Math.min(index * 0.045, 0.22);
    gsap.to(element, {
      opacity: 1,
      x: 0,
      y: 0,
      scale: 1,
      duration: 0.5,
      delay,
      ease: "power3.out",
      overwrite: "auto",
      clearProps: "opacity,transform",
    });
  });
}

function scheduleReveal(element: HTMLElement) {
  revealBatch.push(element);
  if (revealFrame === null) {
    revealFrame = window.requestAnimationFrame(flushRevealBatch);
  }
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function motionIsReduced(): boolean {
  return useAppStore.getState().settings.reducedMotion || prefersReducedMotion();
}

export function useMotionReduced(): boolean {
  const settingReduced = useAppStore((state) => state.settings.reducedMotion);
  const [systemReduced, setSystemReduced] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setSystemReduced(media.matches);
    update();
    media.addEventListener?.("change", update);
    return () => {
      media.removeEventListener?.("change", update);
    };
  }, []);

  return settingReduced || systemReduced;
}

export function useMotionReveal<T extends HTMLElement>(
  options: MotionRevealOptions = {},
): RefObject<T | null> {
  const ref = useRef<T | null>(null);
  const reduced = useMotionReduced();
  const shownRef = useRef(false);
  const { y = 16, x = 0, scale = 1 } = options;

  useIsomorphicLayoutEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }
    if (reduced) {
      gsap.set(element, { clearProps: "opacity,transform" });
      return;
    }
    if (shownRef.current) {
      return;
    }
    gsap.set(element, { opacity: 0, x, y, scale });
    const revealNow = () => {
      if (shownRef.current) {
        return;
      }
      shownRef.current = true;
      scheduleReveal(element);
    };
    if (typeof IntersectionObserver === "undefined") {
      revealNow();
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) {
          return;
        }
        observer.disconnect();
        revealNow();
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.01 },
    );
    observer.observe(element);
    const fallbackTimer = window.setTimeout(() => {
      observer.disconnect();
      revealNow();
    }, 1200);
    return () => {
      window.clearTimeout(fallbackTimer);
      observer.disconnect();
    };
  }, [reduced, x, y, scale]);

  useEffect(() => {
    const element = ref.current;
    return () => {
      if (element) {
        gsap.killTweensOf(element);
      }
    };
  }, []);

  return ref;
}
