"use client";

import { faCircleInfo } from "@fortawesome/free-solid-svg-icons";
import { useState, type FormEvent } from "react";
import { OmoMark } from "@/components/OmoMark";
import { GlassButton, GlassCard, TextInput } from "@/components/ui";
import { Icon } from "@/lib/icons";
import { useAppStore } from "@/lib/store";
import { safeError, validateUsername } from "@/lib/utils";

export function AuthScreen() {
  const createProfile = useAppStore((state) => state.createProfile);
  const [username, setUsername] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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
    <main className="flex min-h-[100dvh] items-center justify-center px-5 py-10">
      <div className="w-full max-w-[420px]">
        <div className="mb-8 flex flex-col items-center text-center">
          <OmoMark className="h-16 w-16" />
          <h1 className="mt-5 text-3xl font-semibold tracking-[-0.03em] text-ink">OMO</h1>
          <p className="mt-2 max-w-[30ch] text-sm leading-relaxed text-ink-secondary">
            Your music, your library, kept on this device. Create a local username to begin.
          </p>
        </div>

        <GlassCard strong className="p-5">
          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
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
              autoFocus
              maxLength={24}
              error={error}
              helper="3 to 24 characters. Letters, numbers, dots, underscores, or hyphens."
              disabled={submitting}
            />
            <GlassButton type="submit" size="lg" className="w-full" loading={submitting}>
              Create local profile
            </GlassButton>
          </form>

          <div className="mt-5 flex gap-3 rounded-medium border border-line bg-glass p-3.5">
            <Icon icon={faCircleInfo} className="mt-0.5 h-4 w-4 shrink-0 text-ink-secondary" />
            <p className="text-xs leading-relaxed text-ink-secondary">
              This is a local identity, not secure authentication. It has no password, is not sent to a server, and does
              not protect your data on this device.
            </p>
          </div>
        </GlassCard>
      </div>
    </main>
  );
}
