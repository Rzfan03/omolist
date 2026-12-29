import { artworkCandidates } from "./utils";

export type AmbientRgb = [number, number, number];
export type AmbientPalette = [string, string, string];

export const DEFAULT_AMBIENT_PALETTE: AmbientPalette = [
  "rgb(96, 106, 126)",
  "rgb(112, 96, 118)",
  "rgb(86, 112, 114)",
];

interface Bucket {
  weight: number;
  r: number;
  g: number;
  b: number;
}

const MAX_PALETTE_CACHE = 16;
const paletteCache = new Map<string, Promise<AmbientPalette | null>>();

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const lightness = (max + min) / 2;
  if (max === min) {
    return [0, 0, lightness];
  }
  const delta = max - min;
  const saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  let hue: number;
  if (max === rn) {
    hue = (gn - bn) / delta + (gn < bn ? 6 : 0);
  } else if (max === gn) {
    hue = (bn - rn) / delta + 2;
  } else {
    hue = (rn - gn) / delta + 4;
  }
  return [hue * 60, saturation, lightness];
}

function hslToRgb(hue: number, saturation: number, lightness: number): AmbientRgb {
  const h = ((hue % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = lightness - c / 2;
  let rp = 0;
  let gp = 0;
  let bp = 0;
  if (h < 60) {
    rp = c;
    gp = x;
  } else if (h < 120) {
    rp = x;
    gp = c;
  } else if (h < 180) {
    gp = c;
    bp = x;
  } else if (h < 240) {
    gp = x;
    bp = c;
  } else if (h < 300) {
    rp = x;
    bp = c;
  } else {
    rp = c;
    bp = x;
  }
  return [
    Math.round((rp + m) * 255),
    Math.round((gp + m) * 255),
    Math.round((bp + m) * 255),
  ];
}

function colorDistance(a: AmbientRgb, b: AmbientRgb): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function tuneColor(color: AmbientRgb, role: number): AmbientRgb {
  const [hue, saturation, lightness] = rgbToHsl(color[0], color[1], color[2]);
  const tunedSaturation = clamp(Math.max(saturation * 1.22, 0.4), 0.34, 0.82);
  const tunedLightness = clamp(lightness * 0.82 + 0.12 - role * 0.015, 0.34, 0.6);
  return hslToRgb(hue, tunedSaturation, tunedLightness);
}

function rgbCss(color: AmbientRgb): string {
  return `rgb(${Math.round(color[0])}, ${Math.round(color[1])}, ${Math.round(color[2])})`;
}

export function paletteFromPixels(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): [AmbientRgb, AmbientRgb, AmbientRgb] | null {
  const buckets = new Map<number, Bucket>();
  const pixelCount = Math.min(width * height, 2304);
  const step = Math.max(1, Math.floor(Math.sqrt((width * height) / pixelCount)));

  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const offset = (y * width + x) * 4;
      const alpha = data[offset + 3];
      if (alpha < 128) {
        continue;
      }
      const r = data[offset];
      const g = data[offset + 1];
      const b = data[offset + 2];
      const [, saturation, lightness] = rgbToHsl(r, g, b);
      if (lightness < 0.05 || lightness > 0.96 || saturation < 0.05) {
        continue;
      }
      const weight =
        (0.25 + saturation * 0.75) * (0.35 + 0.65 * (1 - Math.abs(lightness - 0.5) * 1.4));
      if (weight <= 0.02) {
        continue;
      }
      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      const bucket = buckets.get(key);
      if (bucket) {
        bucket.weight += weight;
        bucket.r += r * weight;
        bucket.g += g * weight;
        bucket.b += b * weight;
      } else {
        buckets.set(key, {
          weight,
          r: r * weight,
          g: g * weight,
          b: b * weight,
        });
      }
    }
  }

  const ranked = Array.from(buckets.values())
    .map((bucket) => ({
      weight: bucket.weight,
      color: [bucket.r / bucket.weight, bucket.g / bucket.weight, bucket.b / bucket.weight] as AmbientRgb,
    }))
    .sort((left, right) => right.weight - left.weight);

  if (ranked.length === 0) {
    return null;
  }

  const picked: AmbientRgb[] = [];
  for (const entry of ranked) {
    const tuned = tuneColor(entry.color, picked.length);
    if (picked.every((existing) => colorDistance(existing, tuned) >= 46)) {
      picked.push(tuned);
    }
    if (picked.length === 3) {
      break;
    }
  }

  const base = picked[0];
  let derivedIndex = 1;
  while (picked.length < 3) {
    const [hue, saturation, lightness] = rgbToHsl(base[0], base[1], base[2]);
    const shift = derivedIndex === 1 ? 34 : -36;
    const variant = hslToRgb(
      hue + shift,
      clamp(saturation * 0.92, 0.32, 0.78),
      clamp(lightness + (derivedIndex === 1 ? 0.05 : -0.04), 0.3, 0.58),
    );
    picked.push(variant);
    derivedIndex += 1;
  }

  return [picked[0], picked[1], picked[2]];
}

function loadArtworkImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    if (/^https?:\/\//i.test(url)) {
      image.crossOrigin = "anonymous";
    }
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Artwork could not be loaded."));
    image.src = url;
  });
}

async function extractAmbientPalette(url: string): Promise<AmbientPalette | null> {
  if (typeof document === "undefined") {
    return null;
  }
  const image = await loadArtworkImage(url);
  if (!image.naturalWidth || !image.naturalHeight) {
    return null;
  }
  const size = 48;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) {
    return null;
  }
  context.drawImage(image, 0, 0, size, size);
  let pixels: Uint8ClampedArray;
  try {
    pixels = context.getImageData(0, 0, size, size).data;
  } catch {
    return null;
  }
  const colors = paletteFromPixels(pixels, size, size);
  if (!colors) {
    return null;
  }
  return [rgbCss(colors[0]), rgbCss(colors[1]), rgbCss(colors[2])];
}

export function loadAmbientPalette(url: string): Promise<AmbientPalette | null> {
  const cached = paletteCache.get(url);
  if (cached) {
    paletteCache.delete(url);
    paletteCache.set(url, cached);
    return cached;
  }
  const task = (async () => {
    for (const candidate of artworkCandidates(url)) {
      const palette = await extractAmbientPalette(candidate).catch(() => null);
      if (palette) {
        return palette;
      }
    }
    return null;
  })();
  paletteCache.set(url, task);
  if (paletteCache.size > MAX_PALETTE_CACHE) {
    const oldest = paletteCache.keys().next().value;
    if (oldest !== undefined) {
      paletteCache.delete(oldest);
    }
  }
  return task;
}
