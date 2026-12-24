import { describe, expect, it } from "vitest";
import { karaokeFontStyle, parseKaraokeFont, resolveKaraokeFont } from "./karaoke-font";

describe("resolveKaraokeFont", () => {
  it("follows the font for every song until the song has its own", () => {
    expect(resolveKaraokeFont("default", "elegant")).toBe("elegant");
    expect(resolveKaraokeFont("poster", "elegant")).toBe("poster");
  });
});

describe("parseKaraokeFont", () => {
  it("reads a saved font", () => {
    expect(parseKaraokeFont("retro")).toBe("retro");
  });

  it("falls back when nothing usable is saved", () => {
    expect(parseKaraokeFont(null)).toBe("clean");
    expect(parseKaraokeFont("comic-sans")).toBe("clean");
  });
});

describe("karaokeFontStyle", () => {
  it("sets the font family", () => {
    expect(karaokeFontStyle("handwritten")).toContain('font-family: "Caveat Variable"');
  });
});
