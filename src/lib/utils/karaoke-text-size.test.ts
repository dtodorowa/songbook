import { describe, expect, it } from "vitest";
import { parseTextScales, recommendedTextSize, twoRowWidth } from "./karaoke-text-size";

const byLength = (text: string) => text.length;

describe("twoRowWidth", () => {
  it("is the longer half of a line split as evenly as it goes", () => {
    expect(twoRowWidth("I gave you my heart", byLength)).toBe("I gave you".length);
  });

  it("is the whole of a single word", () => {
    expect(twoRowWidth("Hallelujah", byLength)).toBe(10);
  });
});

describe("recommendedTextSize", () => {
  const screen = { width: 1440, height: 900 };

  it("fills the height when the lines are short", () => {
    expect(recommendedTextSize([5, 6], screen)).toBe(104);
    expect(recommendedTextSize([], screen)).toBe(104);
  });

  it("shrinks until long lines fit the width", () => {
    expect(recommendedTextSize([10, 20], screen)).toBe(104);
    expect(recommendedTextSize([20, 20], screen)).toBe(64);
  });

  it("lets one very long line wrap instead of shrinking all the others", () => {
    const lines = Array.from({ length: 40 }, () => 5);
    expect(recommendedTextSize([...lines, 60], screen)).toBe(104);
  });

  it("stays readable on a small screen", () => {
    expect(recommendedTextSize([30], { width: 390, height: 844 })).toBe(24);
  });
});

describe("parseTextScales", () => {
  it("reads saved sizes and drops the ones out of range", () => {
    expect(parseTextScales('{"a":1.2,"b":9,"c":"big"}')).toEqual({ a: 1.2 });
  });

  it("starts empty when nothing usable is saved", () => {
    expect(parseTextScales(null)).toEqual({});
    expect(parseTextScales("oops")).toEqual({});
    expect(parseTextScales("null")).toEqual({});
  });
});
