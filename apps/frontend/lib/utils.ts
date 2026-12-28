import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { CatalogItem, Song } from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function formatDuration(ms: number | null | undefined): string {
  if (!ms || ms <= 0 || Number.isNaN(ms)) {
    return "0:00";
  }
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function formatLongDuration(ms: number | null | undefined): string {
  if (!ms || ms <= 0 || Number.isNaN(ms)) {
    return "0 min";
  }
  const totalMinutes = Math.round(ms / 60000);
  if (totalMinutes < 1) {
    const seconds = Math.max(1, Math.round(ms / 1000));
    return `${seconds} sec`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) {
    return minutes > 0 ? `${hours} hr ${minutes} min` : `${hours} hr`;
  }
  return `${totalMinutes} min`;
}

export function formatHours(ms: number | null | undefined): string {
  if (!ms || ms <= 0) {
    return "0";
  }
  return (ms / 3600000).toFixed(1).replace(/\.0$/, "");
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) {
    return "0 B";
  }
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** index;
  return `${value.toFixed(index === 0 ? 0 : value >= 100 ? 0 : 1)} ${units[index]}`;
}

export function formatDate(timestamp: number): string {
  if (!timestamp) {
    return "";
  }
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(timestamp));
}

export function formatDateTime(timestamp: number): string {
  if (!timestamp) {
    return "";
  }
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(timestamp));
}

export function greeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 5) {
    return "Late night";
  }
  if (hour < 12) {
    return "Good morning";
  }
  if (hour < 18) {
    return "Good afternoon";
  }
  return "Good evening";
}

export function safeError(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  if (typeof error === "string" && error.trim()) {
    return error;
  }
  return "Something went wrong. Try again.";
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("The file could not be read."));
      }
    };
    reader.onerror = () => reject(new Error("The file could not be read."));
    reader.readAsDataURL(file);
  });
}

export function fileToText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("The file could not be read."));
      }
    };
    reader.onerror = () => reject(new Error("The file could not be read."));
    reader.readAsText(file);
  });
}

export const MAX_IMAGE_BYTES = 25 * 1024 * 1024;

export function validateImageFile(file: File, kind: "avatar" | "banner" | "playlist"): string | null {
  if (file.size > MAX_IMAGE_BYTES) {
    return "Images must be 25 MB or smaller.";
  }
  const allowed =
    kind === "banner"
      ? ["image/jpeg", "image/png", "image/webp", "image/gif"]
      : ["image/jpeg", "image/png", "image/webp"];
  if (!allowed.includes(file.type)) {
    if (kind === "banner") {
      return "Banners support GIF, JPEG, PNG, or WebP.";
    }
    if (kind === "playlist") {
      return "Playlist covers support JPEG, PNG, or WebP.";
    }
    return "Avatars support JPEG, PNG, or WebP.";
  }
  return null;
}

export function validateUsername(username: string): string | null {
  const trimmed = username.trim();
  if (trimmed.length < 3 || trimmed.length > 24) {
    return "Username must be 3 to 24 characters.";
  }
  if (!/^[A-Za-z0-9._-]+$/.test(trimmed)) {
    return "Use letters, numbers, dots, underscores, or hyphens.";
  }
  return null;
}

export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

export function createUid(): string {
  return `q-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The image could not be loaded."));
    image.src = src;
  });
}

export async function cropImageDataUrl(
  dataUrl: string,
  aspect: number,
  zoom: number,
  offsetX: number,
  offsetY: number,
  maxWidth: number,
): Promise<string> {
  if (dataUrl.startsWith("data:image/gif")) {
    return dataUrl;
  }
  const image = await loadImage(dataUrl);
  const sourceAspect = image.naturalWidth / image.naturalHeight;
  let baseWidth = image.naturalWidth;
  let baseHeight = image.naturalHeight;
  if (sourceAspect > aspect) {
    baseWidth = image.naturalHeight * aspect;
  } else {
    baseHeight = image.naturalWidth / aspect;
  }
  const cropWidth = baseWidth / zoom;
  const cropHeight = baseHeight / zoom;
  const maxOffsetX = (image.naturalWidth - cropWidth) / 2;
  const maxOffsetY = (image.naturalHeight - cropHeight) / 2;
  const sx = clamp((image.naturalWidth - cropWidth) / 2 + offsetX * maxOffsetX, 0, image.naturalWidth - cropWidth);
  const sy = clamp((image.naturalHeight - cropHeight) / 2 + offsetY * maxOffsetY, 0, image.naturalHeight - cropHeight);
  const outputWidth = Math.min(maxWidth, Math.max(64, Math.round(cropWidth)));
  const outputHeight = Math.max(1, Math.round(outputWidth / aspect));
  const canvas = document.createElement("canvas");
  canvas.width = outputWidth;
  canvas.height = outputHeight;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Image cropping is not available on this device.");
  }
  context.drawImage(image, sx, sy, cropWidth, cropHeight, 0, 0, outputWidth, outputHeight);
  return canvas.toDataURL(dataUrl.startsWith("data:image/png") ? "image/png" : "image/jpeg", 0.9);
}

export function parseCatalogSong(item: CatalogItem, fallbackArtwork?: string | null): Song {
  const parts = item.subtitle
    .split(" · ")
    .map((part) => part.trim())
    .filter(Boolean);
  const artist = parts[0] || "Unknown artist";
  const album = parts.length > 1 && !/^\d{4}$/.test(parts[1]) ? parts[1] : null;
  return {
    id: item.id,
    title: item.title,
    artist,
    album,
    albumId: item.kind === "album" ? item.id : null,
    artworkUrl: item.artworkUrl ?? fallbackArtwork ?? null,
    durationMs: item.durationMs ?? 0,
    source: "remote",
    streamUrl: null,
    localPath: null,
    sourceId: item.id,
  };
}

export function songToCatalogItem(song: Song): CatalogItem {
  return {
    kind: "song",
    id: song.id,
    title: song.title,
    subtitle: [song.artist, song.album].filter(Boolean).join(" · "),
    subtitle2: null,
    artworkUrl: song.artworkUrl,
    durationMs: song.durationMs,
  };
}

export function primaryArtist(song: Song): string {
  return song.artist || "Unknown artist";
}

export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName.toLowerCase();
  return tag === "input" || tag === "textarea" || tag === "select" || target.isContentEditable;
}

export function triggerDownload(dataUrl: string, filename: string) {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}
