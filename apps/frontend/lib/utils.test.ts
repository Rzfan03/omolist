import { describe, expect, it } from "vitest";
import { artworkCandidates, upgradeArtworkUrl } from "./utils";

describe("artworkCandidates", () => {
  it("drops expiring signatures and falls back through stable YouTube sizes", () => {
    const raw = "https://i.ytimg.com/vi/abc123/hqdefault.jpg?sqp=token&rs=abc";
    expect(artworkCandidates(raw)).toEqual([
      "https://i.ytimg.com/vi/abc123/maxresdefault.jpg",
      "https://i.ytimg.com/vi/abc123/sddefault.jpg",
      "https://i.ytimg.com/vi/abc123/hqdefault.jpg",
      "https://i.ytimg.com/vi/abc123/mqdefault.jpg",
      "https://i.ytimg.com/vi/abc123/default.jpg",
    ]);
  });

  it("keeps stored maxres URLs first and falls back to available renditions", () => {
    const raw = "https://i.ytimg.com/vi/abc123/maxresdefault.jpg";
    const candidates = artworkCandidates(raw);
    expect(candidates[0]).toBe(raw);
    expect(candidates).toContain("https://i.ytimg.com/vi/abc123/sddefault.jpg");
    expect(candidates).toContain("https://i.ytimg.com/vi/abc123/hqdefault.jpg");
  });

  it("handles img.youtube.com and webp thumbnail paths", () => {
    expect(
      artworkCandidates("https://img.youtube.com/vi/abc123/hqdefault.jpg?sqp=token"),
    ).toEqual([
      "https://img.youtube.com/vi/abc123/maxresdefault.jpg",
      "https://img.youtube.com/vi/abc123/sddefault.jpg",
      "https://img.youtube.com/vi/abc123/hqdefault.jpg",
      "https://img.youtube.com/vi/abc123/mqdefault.jpg",
      "https://img.youtube.com/vi/abc123/default.jpg",
    ]);
    expect(
      artworkCandidates("https://i.ytimg.com/vi_webp/abc123/mqdefault.webp"),
    ).toEqual([
      "https://i.ytimg.com/vi/abc123/maxresdefault.jpg",
      "https://i.ytimg.com/vi/abc123/sddefault.jpg",
      "https://i.ytimg.com/vi/abc123/hqdefault.jpg",
      "https://i.ytimg.com/vi/abc123/mqdefault.jpg",
      "https://i.ytimg.com/vi/abc123/default.jpg",
    ]);
  });

  it("tries the larger Google artwork size before the original", () => {
    const raw = "https://yt3.googleusercontent.com/abc=w60-h60-l90-rj";
    expect(artworkCandidates(raw)).toEqual([
      "https://yt3.googleusercontent.com/abc=w1200-h1200-l90-rj",
      raw,
    ]);
  });

  it("leaves non-Google and local sources untouched", () => {
    expect(artworkCandidates("https://example.com/cover.jpg")).toEqual(["https://example.com/cover.jpg"]);
    expect(artworkCandidates("data:image/png;base64,abc")).toEqual(["data:image/png;base64,abc"]);
    expect(artworkCandidates("")).toEqual([]);
    expect(artworkCandidates(null)).toEqual([]);
  });
});

describe("upgradeArtworkUrl", () => {
  it("promotes a ytimg thumbnail and removes expiring signature parameters", () => {
    expect(upgradeArtworkUrl("https://i.ytimg.com/vi/abc/hqdefault.jpg?sqp=x&rs=y")).toBe(
      "https://i.ytimg.com/vi/abc/maxresdefault.jpg",
    );
    expect(upgradeArtworkUrl("https://i.ytimg.com/vi/abc/hqdefault.jpg?v=123&sqp=x")).toBe(
      "https://i.ytimg.com/vi/abc/maxresdefault.jpg?v=123",
    );
  });
});
