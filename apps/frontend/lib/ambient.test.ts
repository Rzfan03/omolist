import { describe, expect, it } from "vitest";
import { paletteFromPixels } from "./ambient";

function createPixels(colors: Array<[number, number, number]>, width: number, height: number): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let index = 0; index < width * height; index += 1) {
    const color = colors[index % colors.length];
    const offset = index * 4;
    data[offset] = color[0];
    data[offset + 1] = color[1];
    data[offset + 2] = color[2];
    data[offset + 3] = 255;
  }
  return data;
}

function parseRgb(color: string): [number, number, number] {
  const match = color.match(/rgb\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*\)/);
  if (!match) {
    throw new Error(`Unexpected color format: ${color}`);
  }
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

describe("paletteFromPixels", () => {
  it("returns three distinct colors for a colorful cover", () => {
    const data = createPixels(
      [
        [220, 64, 58],
        [62, 132, 214],
        [220, 182, 60],
      ],
      6,
      6,
    );
    const palette = paletteFromPixels(data, 6, 6);
    expect(palette).not.toBeNull();
    const colors = palette!.map(parseRgb);
    expect(colors).toHaveLength(3);
    expect(new Set(colors.map((color) => color.join(","))).size).toBe(3);
    const reds = colors.filter((color) => color[0] > color[1] && color[0] > color[2]);
    const blues = colors.filter((color) => color[2] > color[0] && color[2] > color[1]);
    expect(reds.length).toBeGreaterThanOrEqual(1);
    expect(blues.length).toBeGreaterThanOrEqual(1);
  });

  it("returns null for transparent or monochrome pixels", () => {
    const transparent = new Uint8ClampedArray(4 * 4 * 4);
    expect(paletteFromPixels(transparent, 4, 4)).toBeNull();
    const grayscale = createPixels([[128, 128, 128]], 4, 4);
    expect(paletteFromPixels(grayscale, 4, 4)).toBeNull();
  });
});
