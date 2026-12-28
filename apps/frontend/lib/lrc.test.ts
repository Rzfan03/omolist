import { describe, expect, it } from "vitest";
import { findActiveLine, findActiveWord, hasWordKaraoke, parseLyrics } from "./lrc";

describe("parseLyrics", () => {
  it("parses synced lines and metadata", () => {
    const parsed = parseLyrics("[ar:Artist]\n[ti:Title]\n[00:01.50]First line\n[00:05.25][00:20.00]Repeated line");
    expect(parsed.synced).toBe(true);
    expect(parsed.lines).toHaveLength(3);
    expect(parsed.lines[0]).toMatchObject({ timeMs: 1500, text: "First line" });
    expect(parsed.lines[2]).toMatchObject({ timeMs: 20000, text: "Repeated line" });
  });

  it("keeps plain lyrics unsynced", () => {
    const parsed = parseLyrics("First line\nSecond line");
    expect(parsed.synced).toBe(false);
    expect(parsed.plainLines).toEqual(["First line", "Second line"]);
  });

  it("parses word karaoke timestamps", () => {
    const parsed = parseLyrics("[00:01.00]<00:01.00>Hel<00:01.50>lo <00:02.00>world");
    expect(hasWordKaraoke(parsed)).toBe(true);
    const line = parsed.lines[0];
    expect(line.text).toBe("Hello world");
    expect(line.words.map((word) => word.text)).toEqual(["Hel", "lo ", "world"]);
    expect(findActiveWord(line, 1600)).toBe(1);
  });

  it("finds active line with binary search", () => {
    const parsed = parseLyrics("[00:01.00]One\n[00:03.00]Two\n[00:10.00]Three");
    expect(findActiveLine(parsed.lines, 500)).toBe(-1);
    expect(findActiveLine(parsed.lines, 3000)).toBe(1);
    expect(findActiveLine(parsed.lines, 10000)).toBe(2);
  });
});
