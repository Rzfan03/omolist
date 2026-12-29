"use client";

import { useState, type FormEvent } from "react";
import { GlassButton, TextInput } from "@/components/ui";
import { AuthShell } from "@/features/auth/AuthShell";
import { useAppStore } from "@/lib/store";
import { safeError, validateUsername } from "@/lib/utils";

export function AuthScreen({
  onBack,
  displayName = "",
  avatarUri = null,
  bannerUri = null,
}: {
  onBack?: () => void;
  displayName?: string;
  avatarUri?: string | null;
  bannerUri?: string | null;
}) {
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
    if (displayName.trim().length > 40) {
      setError("Display name must be 40 characters or fewer.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await createProfile(username, displayName, "", avatarUri, bannerUri);
    } catch (err) {
      setError(safeError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      step={7}
      title="Choose your username"
      subtitle="Pick a username for this device. There is no password, email, or account server."
      onBack={onBack}
      footer="Local profile only. It does not protect your data."
    >
      <form onSubmit={handleSubmit} className="flex flex-1 flex-col" noValidate>
        <div data-enter>
          <TextInput
            label="Username"
            value={username}
            onChange={(event) => {
              setUsername(event.target.value);
              if (error) {
                setError(validateUsername(event.target.value));
              }
            }}
            placeholder="username"
            autoComplete="off"
            maxLength={24}
            error={error}
            helper="3 to 24 characters: letters, numbers, . _ -"
            disabled={submitting}
          />
        </div>
        <div data-enter className="mt-auto pt-6">
          <GlassButton type="submit" size="lg" className="w-full" loading={submitting}>
            Create profile
          </GlassButton>
        </div>
      </form>
    </AuthShell>
  );
}
