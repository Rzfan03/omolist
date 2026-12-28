"use client";

import { faCircleInfo } from "@fortawesome/free-solid-svg-icons";
import gsap from "gsap";
import { useRef, useState, type FormEvent } from "react";
import { OmoMark } from "@/components/OmoMark";
import { GlassButton, GlassCard, TextInput } from "@/components/ui";
import { Icon } from "@/lib/icons";
import { useIsomorphicLayoutEffect, useMotionReduced } from "@/lib/motion";
import { useAppStore } from "@/lib/store";
import { safeError, validateUsername } from "@/lib/utils";

export function AuthScreen() {
  const createProfile = useAppStore((state) => state.createProfile);
  const [username, setUsername] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const reduced = useMotionReduced();
  const brandRef = useRef<HTMLDivElement | null>(null);
  const formRef = useRef<HTMLDivElement | null>(null);

  useIsomorphicLayoutEffect(() => {
    const brand = brandRef.current;
    const form = formRef.current;
    if (!brand || !form || reduced) {
      return;
    }
    const timeline = gsap.timeline();
    timeline
      .fromTo(
        brand,
        { y: 18, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.55, ease: "power3.out", clearProps: "opacity,transform" },
        0,
      )
      .fromTo(
        form,
        { y: 24, opacity: 0, scale: 0.985 },
        { y: 0, opacity: 1, scale: 1, duration: 0.6, ease: "power3.out", clearProps: "opacity,transform" },
        0.08,
      );
    return () => {
      timeline.kill();
      gsap.set([brand, form], { clearProps: "opacity,transform" });
    };
  }, [reduced]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) {
      return;
    }
    const validation = validateUsername(username);
    if (validation) {
      setError(validation);
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await createProfile(username, "", "");
    } catch (err) {
      setError(safeError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="omo-viewport-min relative z-10 flex items-center justify-center px-4 py-8 sm:px-6 lg:px-10">
      <div className="w-full max-w-[420px]">
        <div ref={brandRef} className="flex flex-col items-center text-center">
          <span className="glass-strong flex h-20 w-20 items-center justify-center rounded-[26px] shadow-2xl">
            <OmoMark className="h-11 w-11" />
          </span>
          <h1 className="mt-6 max-w-[14ch] text-balance text-[34px] font-bold leading-[1.05] tracking-[-0.04em] text-ink sm:text-5xl">
            Music that stays yours.
          </h1>
          <p className="mt-3 max-w-[36ch] text-sm leading-relaxed text-ink-secondary">
            A local profile keeps your music on this device.
          </p>
        </div>

        <GlassCard strong className="mt-6 p-5 sm:p-7">
          <div ref={formRef}>
            <h2 className="text-xl font-semibold tracking-[-0.02em] text-ink">Create a local profile</h2>

            <form onSubmit={handleSubmit} className="mt-5 space-y-5" noValidate>
              <TextInput
                label="Username"
                value={username}
                onChange={(event) => {
                  setUsername(event.target.value);
                  if (error) {
                    setError(validateUsername(event.target.value));
                  }
                }}
                placeholder="e.g. night_listener"
                autoComplete="off"
                maxLength={24}
                error={error}
                helper="3 to 24 characters: letters, numbers, . _ -"
                disabled={submitting}
              />
              <GlassButton type="submit" size="lg" className="w-full" loading={submitting}>
                Create profile
              </GlassButton>
            </form>

            <div className="mt-5 flex gap-3 rounded-medium glass p-3.5">
              <Icon icon={faCircleInfo} className="mt-0.5 h-4 w-4 shrink-0 text-ink-secondary" />
              <p className="text-xs leading-relaxed text-ink-secondary">
                Local identity only. Not secure authentication or data protection.
              </p>
            </div>
          </div>
        </GlassCard>
      </div>
    </main>
  );
}
