"use client";

import {
  faCamera,
  faCircleExclamation,
  faImage,
  faUser,
} from "@fortawesome/free-solid-svg-icons";
import { useRef, useState } from "react";
import { OmoWordmark } from "@/components/OmoMark";
import {
  ImageCropSheet,
  type ImageCropState,
  type ProfileImageKind,
} from "@/components/ImageCropSheet";
import { GlassButton, MediaArtwork, TextInput } from "@/components/ui";
import { AuthShell } from "@/features/auth/AuthShell";
import { bridge } from "@/lib/bridge";
import { Icon } from "@/lib/icons";
import {
  cropImageDataUrl,
  fileToDataUrl,
  safeError,
  validateImageFile,
} from "@/lib/utils";

export interface ProfileSetupDraft {
  displayName: string;
  avatarUri: string | null;
  bannerUri: string | null;
}

export function ProfileSetupScreen({
  draft,
  onChange,
  onBack,
  onContinue,
}: {
  draft: ProfileSetupDraft;
  onChange: (patch: Partial<ProfileSetupDraft>) => void;
  onBack: () => void;
  onContinue: () => void;
}) {
  const [crop, setCrop] = useState<ImageCropState | null>(null);
  const [cropError, setCropError] = useState<string | null>(null);
  const [applyingCrop, setApplyingCrop] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);

  async function deleteStaged(path: string | null) {
    if (!path) {
      return;
    }
    try {
      await bridge.mediaDelete(path);
    } catch {
      // Best-effort cleanup for staged files that were not committed.
    }
  }

  async function pickImage(file: File | null, kind: ProfileImageKind) {
    if (!file) {
      return;
    }
    setImageError(null);
    const validation = validateImageFile(file, kind);
    if (validation) {
      setImageError(validation);
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      setCrop({
        kind,
        dataUrl,
        zoom: 1,
        offsetX: 0,
        offsetY: 0,
      });
      setCropError(null);
    } catch (error) {
      setImageError(safeError(error));
    }
  }

  async function applyCrop() {
    if (!crop || applyingCrop) {
      return;
    }
    setApplyingCrop(true);
    setCropError(null);
    try {
      const cropped = await cropImageDataUrl(
        crop.dataUrl,
        crop.kind === "avatar" ? 1 : 16 / 6,
        crop.zoom,
        crop.offsetX,
        crop.offsetY,
        crop.kind === "avatar" ? 1024 : 1600,
      );
      const savedPath = await bridge.saveMedia(crop.kind, cropped);
      if (crop.kind === "avatar") {
        await deleteStaged(draft.avatarUri);
        onChange({ avatarUri: savedPath });
      } else {
        await deleteStaged(draft.bannerUri);
        onChange({ bannerUri: savedPath });
      }
      setCrop(null);
    } catch (error) {
      setCropError(safeError(error));
    } finally {
      setApplyingCrop(false);
    }
  }

  async function removeImage(kind: ProfileImageKind) {
    setImageError(null);
    if (kind === "avatar") {
      await deleteStaged(draft.avatarUri);
      onChange({ avatarUri: null });
    } else {
      await deleteStaged(draft.bannerUri);
      onChange({ bannerUri: null });
    }
  }

  return (
    <AuthShell
      step={6}
      title="Set up your profile"
      subtitle="Add a display name and optional photos. You can change these later in Edit profile."
      onBack={onBack}
    >
      <div data-enter className="glass overflow-hidden rounded-[26px]">
        <div className="relative aspect-[16/6] w-full overflow-hidden bg-ink/[0.04]">
          {draft.bannerUri ? (
            <MediaArtwork
              path={draft.bannerUri}
              alt="Banner preview"
              className="h-full w-full rounded-none border-0 shadow-none"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center" aria-hidden="true">
              <OmoWordmark className="h-12 w-auto opacity-20" />
            </div>
          )}
        </div>

        <div className="flex items-end gap-3 px-4 pb-4">
          <div className="-mt-10 flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-bg text-ink-tertiary shadow-sm ring-1 ring-ink/10">
            {draft.avatarUri ? (
              <MediaArtwork
                path={draft.avatarUri}
                alt="Avatar preview"
                className="h-full w-full rounded-full border-0 shadow-none"
                icon={faUser}
              />
            ) : (
              <span aria-hidden="true">
                <Icon icon={faUser} className="h-7 w-7" />
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1 pb-1">
            <p className="truncate text-lg font-bold tracking-[-0.02em] text-ink">
              {draft.displayName.trim() || "Your name"}
            </p>
            <p className="mt-0.5 text-xs text-ink-tertiary">Profile preview</p>
          </div>
        </div>
      </div>

      <div data-enter className="mt-3 grid grid-cols-2 gap-2">
        <GlassButton
          variant="secondary"
          size="sm"
          onClick={() => avatarInputRef.current?.click()}
          disabled={applyingCrop}
          className="w-full min-w-0 px-3"
        >
          <Icon icon={faCamera} className="h-3.5 w-3.5 shrink-0" />
          {draft.avatarUri ? "Change photo" : "Add photo"}
        </GlassButton>
        <GlassButton
          variant="secondary"
          size="sm"
          onClick={() => bannerInputRef.current?.click()}
          disabled={applyingCrop}
          className="w-full min-w-0 px-3"
        >
          <Icon icon={faImage} className="h-3.5 w-3.5 shrink-0" />
          {draft.bannerUri ? "Change banner" : "Add banner"}
        </GlassButton>
      </div>

      {draft.avatarUri || draft.bannerUri ? (
        <div data-enter className="mt-1 flex flex-wrap items-center justify-center gap-x-2">
          {draft.avatarUri ? (
            <button
              type="button"
              onClick={() => void removeImage("avatar")}
              disabled={applyingCrop}
              className="inline-flex min-h-[44px] items-center rounded-full px-3 text-xs font-medium text-ink-secondary transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50 disabled:opacity-45"
            >
              Remove photo
            </button>
          ) : null}
          {draft.bannerUri ? (
            <button
              type="button"
              onClick={() => void removeImage("banner")}
              disabled={applyingCrop}
              className="inline-flex min-h-[44px] items-center rounded-full px-3 text-xs font-medium text-ink-secondary transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/50 disabled:opacity-45"
            >
              Remove banner
            </button>
          ) : null}
        </div>
      ) : null}

      <div data-enter className="mt-4">
        <TextInput
          label="Display name"
          value={draft.displayName}
          maxLength={40}
          placeholder="How your name appears"
          helper="Optional. Defaults to your username."
          disabled={applyingCrop}
          onChange={(event) => onChange({ displayName: event.target.value })}
        />
      </div>

      {imageError ? (
        <p
          role="alert"
          className="mt-3 flex items-start gap-2 text-sm leading-relaxed text-ink"
        >
          <Icon icon={faCircleExclamation} className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{imageError}</span>
        </p>
      ) : null}

      <p data-enter className="mt-3 text-xs leading-relaxed text-ink-tertiary">
        Avatar: JPEG, PNG, or WebP. Banner: GIF, JPEG, PNG, or WebP. Max 25 MB.
      </p>

      <input
        ref={avatarInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0] ?? null;
          event.target.value = "";
          void pickImage(file, "avatar");
        }}
      />
      <input
        ref={bannerInputRef}
        type="file"
        accept="image/gif,image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0] ?? null;
          event.target.value = "";
          void pickImage(file, "banner");
        }}
      />

      <div data-enter className="mt-auto pt-6">
        <GlassButton
          size="lg"
          onClick={onContinue}
          disabled={applyingCrop}
          className="w-full"
        >
          Next: username
        </GlassButton>
      </div>

      <ImageCropSheet
        crop={crop}
        error={cropError}
        applying={applyingCrop}
        onChange={setCrop}
        onCancel={() => setCrop(null)}
        onApply={() => void applyCrop()}
      />
    </AuthShell>
  );
}
