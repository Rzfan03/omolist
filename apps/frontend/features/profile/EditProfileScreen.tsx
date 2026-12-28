"use client";

import { faArrowLeft, faCamera, faXmark } from "@fortawesome/free-solid-svg-icons";
import { useRef, useState } from "react";
import {
  ErrorState,
  GlassButton,
  IconButton,
  MediaArtwork,
  Sheet,
  SliderRow,
  TextInput,
} from "@/components/ui";
import { bridge } from "@/lib/bridge";
import { Icon } from "@/lib/icons";
import { useAppStore } from "@/lib/store";
import {
  cropImageDataUrl,
  fileToDataUrl,
  safeError,
  validateImageFile,
  validateUsername,
} from "@/lib/utils";

type ImageKind = "avatar" | "banner";

interface CropState {
  kind: ImageKind;
  dataUrl: string;
  zoom: number;
  offsetX: number;
  offsetY: number;
}

export function EditProfileScreen() {
  const profile = useAppStore((state) => state.profile);
  const updateProfile = useAppStore((state) => state.updateProfile);
  const pushToast = useAppStore((state) => state.pushToast);
  const back = useAppStore((state) => state.back);

  const [displayName, setDisplayName] = useState(profile?.displayName ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [avatarUri, setAvatarUri] = useState<string | null>(profile?.avatarUri ?? null);
  const [bannerUri, setBannerUri] = useState<string | null>(profile?.bannerUri ?? null);
  const [stagedAvatar, setStagedAvatar] = useState<string | null>(null);
  const [stagedBanner, setStagedBanner] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [savingDetails, setSavingDetails] = useState(false);

  const [username, setUsername] = useState(profile?.username ?? "");
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [savingUsername, setSavingUsername] = useState(false);

  const [crop, setCrop] = useState<CropState | null>(null);
  const [cropError, setCropError] = useState<string | null>(null);
  const [applyingCrop, setApplyingCrop] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);

  if (!profile) {
    return null;
  }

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

  async function pickImage(file: File | null, kind: ImageKind) {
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
      setCrop({ kind, dataUrl, zoom: 1, offsetX: 0, offsetY: 0 });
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
        await deleteStaged(stagedAvatar);
        setStagedAvatar(savedPath);
        setAvatarUri(savedPath);
      } else {
        await deleteStaged(stagedBanner);
        setStagedBanner(savedPath);
        setBannerUri(savedPath);
      }
      setCrop(null);
    } catch (error) {
      setCropError(safeError(error));
    } finally {
      setApplyingCrop(false);
    }
  }

  async function removeImage(kind: ImageKind) {
    setImageError(null);
    if (kind === "avatar") {
      await deleteStaged(stagedAvatar);
      setStagedAvatar(null);
      setAvatarUri(null);
    } else {
      await deleteStaged(stagedBanner);
      setStagedBanner(null);
      setBannerUri(null);
    }
  }

  async function saveDetails() {
    if (savingDetails) {
      return;
    }
    if (displayName.trim().length > 40) {
      setFieldError("Display name must be 40 characters or fewer.");
      return;
    }
    if (bio.trim().length > 200) {
      setFieldError("Bio must be 200 characters or fewer.");
      return;
    }
    setFieldError(null);
    setSavingDetails(true);
    try {
      await updateProfile({
        username: profile?.username ?? null,
        displayName: displayName.trim() || null,
        bio: bio.trim() || null,
        avatarUri,
        bannerUri,
      });
      setStagedAvatar(null);
      setStagedBanner(null);
      pushToast("Profile updated");
    } catch (error) {
      const message = safeError(error);
      if (stagedAvatar) {
        await deleteStaged(stagedAvatar);
        setStagedAvatar(null);
        setAvatarUri(profile?.avatarUri ?? null);
      }
      if (stagedBanner) {
        await deleteStaged(stagedBanner);
        setStagedBanner(null);
        setBannerUri(profile?.bannerUri ?? null);
      }
      setFieldError(message);
    } finally {
      setSavingDetails(false);
    }
  }

  async function saveUsername() {
    if (savingUsername) {
      return;
    }
    const validation = validateUsername(username);
    if (validation) {
      setUsernameError(validation);
      return;
    }
    if (username.trim() === profile?.username) {
      setUsernameError("That is already your username.");
      return;
    }
    setUsernameError(null);
    setSavingUsername(true);
    try {
      const updated = await updateProfile({
        username: username.trim(),
        displayName: profile?.displayName ?? null,
        bio: profile?.bio ?? null,
        avatarUri: profile?.avatarUri ?? null,
        bannerUri: profile?.bannerUri ?? null,
      });
      setUsername(updated.username);
      pushToast("Username updated");
    } catch (error) {
      setUsernameError(safeError(error));
    } finally {
      setSavingUsername(false);
    }
  }

  async function cancelEdit() {
    await deleteStaged(stagedAvatar);
    await deleteStaged(stagedBanner);
    back();
  }

  return (
    <div className="px-4 pb-6">
      <div className="mb-4 flex items-center gap-2">
        <IconButton icon={faArrowLeft} label="Back" onClick={() => void cancelEdit()} />
        <h1 className="text-xl font-semibold tracking-[-0.01em] text-ink">Edit profile</h1>
      </div>

      {imageError ? <div className="mb-4"><ErrorState message={imageError} /></div> : null}

      <section className="mb-6 space-y-3">
        <h2 className="text-xs font-medium uppercase tracking-[0.12em] text-ink-tertiary">Images</h2>
        <div className="overflow-hidden rounded-xl border border-line bg-surface">
          <div className="relative h-36 w-full sm:h-44">
            <MediaArtwork path={bannerUri} alt="Banner preview" className="h-full w-full rounded-none border-0" />
            <div className="absolute bottom-3 right-3 flex gap-2">
              <GlassButton size="sm" variant="secondary" onClick={() => bannerInputRef.current?.click()}>
                <Icon icon={faCamera} className="h-3.5 w-3.5" />
                {bannerUri ? "Change" : "Add banner"}
              </GlassButton>
              {bannerUri ? (
                <IconButton icon={faXmark} label="Remove banner" onClick={() => void removeImage("banner")} />
              ) : null}
            </div>
          </div>
          <div className="flex items-center gap-4 p-4">
            <div className="h-20 w-20 overflow-hidden rounded-full border border-line bg-glass">
              <MediaArtwork path={avatarUri} alt="Avatar preview" className="h-full w-full rounded-full border-0" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-ink">Profile photo</p>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-tertiary">
                JPEG, PNG, or WebP. Avatars are cropped square. Banners accept GIF, JPEG, PNG, or WebP.
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <GlassButton size="sm" variant="secondary" onClick={() => avatarInputRef.current?.click()}>
                  <Icon icon={faCamera} className="h-3.5 w-3.5" />
                  {avatarUri ? "Change photo" : "Add photo"}
                </GlassButton>
                {avatarUri ? (
                  <GlassButton size="sm" variant="ghost" onClick={() => void removeImage("avatar")}>
                    Remove
                  </GlassButton>
                ) : null}
              </div>
            </div>
          </div>
        </div>
        <p className="text-xs leading-relaxed text-ink-tertiary">
          Images stay in app-private storage and are only used for your local profile. Changes apply when you save profile details.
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
      </section>

      <section className="mb-6 space-y-4">
        <h2 className="text-xs font-medium uppercase tracking-[0.12em] text-ink-tertiary">Profile details</h2>
        <TextInput
          label="Display name"
          value={displayName}
          maxLength={40}
          placeholder="How your name appears"
          helper="Optional. Leave empty to show your username."
          onChange={(event) => setDisplayName(event.target.value)}
        />
        <TextInput
          label="Bio"
          value={bio}
          multiline
          rows={3}
          maxLength={200}
          placeholder="A short note about your taste"
          onChange={(event) => setBio(event.target.value)}
        />
        {fieldError ? <p className="text-sm text-ink" role="alert">{fieldError}</p> : null}
        <GlassButton className="w-full" onClick={() => void saveDetails()} loading={savingDetails}>
          Save profile details
        </GlassButton>
      </section>

      <section className="mb-6 space-y-3 rounded-xl border border-line bg-glass p-4">
        <h2 className="text-xs font-medium uppercase tracking-[0.12em] text-ink-tertiary">Username</h2>
        <TextInput
          label="Username"
          value={username}
          maxLength={24}
          error={usernameError}
          helper="3 to 24 characters. Letters, numbers, dots, underscores, or hyphens."
          onChange={(event) => {
            setUsername(event.target.value);
            if (usernameError) {
              setUsernameError(validateUsername(event.target.value));
            }
          }}
        />
        <GlassButton
          variant="secondary"
          className="w-full"
          loading={savingUsername}
          onClick={() => void saveUsername()}
        >
          Update username
        </GlassButton>
        <p className="text-xs leading-relaxed text-ink-tertiary">
          Your username is a local identity, not secure authentication. Changing it updates only this device.
        </p>
      </section>

      <Sheet
        open={Boolean(crop)}
        onClose={() => !applyingCrop && setCrop(null)}
        title={crop?.kind === "avatar" ? "Crop profile photo" : "Position banner"}
      >
        {crop ? (
          <div className="space-y-4">
            <div
              className={
                crop.kind === "avatar"
                  ? "relative mx-auto aspect-square w-full max-w-[280px] overflow-hidden rounded-full border border-line bg-surface"
                  : "relative aspect-[16/6] w-full overflow-hidden rounded-large border border-line bg-surface"
              }
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={crop.dataUrl}
                alt="Selected image preview"
                className="h-full w-full object-cover"
                style={{
                  transform: `translate(${crop.offsetX * 18}%, ${crop.offsetY * 18}%) scale(${crop.zoom})`,
                }}
              />
            </div>
            {!crop.dataUrl.startsWith("data:image/gif") ? (
              <>
                <SliderRow
                  label="Zoom"
                  min={1}
                  max={2.5}
                  step={0.01}
                  value={crop.zoom}
                  displayValue={`${crop.zoom.toFixed(2)}x`}
                  onChange={(value) => setCrop({ ...crop, zoom: value })}
                />
                <SliderRow
                  label="Horizontal position"
                  min={-1}
                  max={1}
                  step={0.01}
                  value={crop.offsetX}
                  onChange={(value) => setCrop({ ...crop, offsetX: value })}
                />
                <SliderRow
                  label="Vertical position"
                  min={-1}
                  max={1}
                  step={0.01}
                  value={crop.offsetY}
                  onChange={(value) => setCrop({ ...crop, offsetY: value })}
                />
              </>
            ) : (
              <p className="text-xs leading-relaxed text-ink-tertiary">
                Animated GIF banners are kept as-is so the animation continues to play.
              </p>
            )}
            {cropError ? <p className="text-sm text-ink" role="alert">{cropError}</p> : null}
            <div className="flex gap-2">
              <GlassButton variant="secondary" className="flex-1" disabled={applyingCrop} onClick={() => setCrop(null)}>
                Cancel
              </GlassButton>
              <GlassButton className="flex-1" loading={applyingCrop} onClick={() => void applyCrop()}>
                Apply image
              </GlassButton>
            </div>
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}
