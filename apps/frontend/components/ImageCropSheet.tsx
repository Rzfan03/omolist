"use client";

import { GlassButton, Sheet, SliderRow } from "@/components/ui";

export type ProfileImageKind = "avatar" | "banner";

export interface ImageCropState {
  kind: ProfileImageKind;
  dataUrl: string;
  zoom: number;
  offsetX: number;
  offsetY: number;
}

export function ImageCropSheet({
  crop,
  error,
  applying,
  onChange,
  onCancel,
  onApply,
}: {
  crop: ImageCropState | null;
  error: string | null;
  applying: boolean;
  onChange: (next: ImageCropState) => void;
  onCancel: () => void;
  onApply: () => void;
}) {
  return (
    <Sheet
      open={Boolean(crop)}
      onClose={() => !applying && onCancel()}
      title={crop?.kind === "avatar" ? "Crop profile photo" : "Position banner"}
    >
      {crop ? (
        <div className="space-y-4">
          <div
            className={
              crop.kind === "avatar"
                ? "relative mx-auto aspect-square w-full max-w-[280px] overflow-hidden rounded-full bg-ink/5 shadow-sm"
                : "relative aspect-[16/6] w-full overflow-hidden rounded-large bg-ink/5 shadow-sm"
            }
          >
            <img
              src={crop.dataUrl}
              alt="Selected image preview"
              width={640}
              height={640}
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
                onChange={(value) => onChange({ ...crop, zoom: value })}
              />
              <SliderRow
                label="Horizontal position"
                min={-1}
                max={1}
                step={0.01}
                value={crop.offsetX}
                onChange={(value) => onChange({ ...crop, offsetX: value })}
              />
              <SliderRow
                label="Vertical position"
                min={-1}
                max={1}
                step={0.01}
                value={crop.offsetY}
                onChange={(value) => onChange({ ...crop, offsetY: value })}
              />
            </>
          ) : (
            <p className="text-xs text-ink-tertiary">GIF banners skip cropping.</p>
          )}
          {error ? (
            <p className="text-sm text-ink" role="alert">
              {error}
            </p>
          ) : null}
          <div className="flex gap-2">
            <GlassButton
              variant="secondary"
              className="flex-1"
              disabled={applying}
              onClick={onCancel}
            >
              Cancel
            </GlassButton>
            <GlassButton className="flex-1" loading={applying} onClick={onApply}>
              Apply image
            </GlassButton>
          </div>
        </div>
      ) : null}
    </Sheet>
  );
}
