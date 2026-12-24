import { describe, expect, it } from "vitest";
import {
  fadeInLevel,
  fadeLevel,
  fadeLine,
  fadeOutLevel,
  levelCurve,
  steadyStretch,
} from "./mix-levels";

const clip = { start: 10, end: 30, fadeIn: 4, fadeOut: 4 };

describe("fades", () => {
  it("rise from silence and fall back to it", () => {
    expect(fadeInLevel(clip, 0)).toBe(0);
    expect(fadeInLevel(clip, 4)).toBe(1);
    expect(fadeOutLevel(clip, 16)).toBe(1);
    expect(fadeOutLevel(clip, 20)).toBe(0);
  });

  it("keep the loudness level where two of them cross", () => {
    for (const into of [0.5, 2, 3.5]) {
      const power = fadeInLevel(clip, into) ** 2 + fadeOutLevel(clip, 16 + into) ** 2;
      expect(power).toBeCloseTo(1);
    }
  });

  it("can be picked up halfway", () => {
    const curve = levelCurve((into) => fadeInLevel(clip, into), 2, 4);
    expect(curve[0]).toBeCloseTo(Math.SQRT1_2);
    expect(curve.at(-1)).toBeCloseTo(1);
  });
});

describe("steadyStretch", () => {
  it("is the middle, with a sliver of fade even on a hard cut", () => {
    expect(steadyStretch(clip)).toEqual({ from: 4, to: 16 });
    const cut = steadyStretch({ ...clip, fadeIn: 0, fadeOut: 0 });
    expect(cut.from).toBeGreaterThan(0);
    expect(cut.to).toBeLessThan(20);
  });
});

describe("a bent fade", () => {
  it("passes through the level it was dragged to and still ends where it should", () => {
    for (const middle of [0.1, 0.5, 0.95]) {
      expect(fadeLevel(0, middle)).toBe(0);
      expect(fadeLevel(0.5, middle)).toBeCloseTo(middle);
      expect(fadeLevel(1, middle)).toBeCloseTo(1);
    }
  });

  it("bends each end of a clip on its own", () => {
    const bent = { ...clip, fadeOutMiddle: 0.2 };
    expect(fadeInLevel(bent, 2)).toBeCloseTo(Math.SQRT1_2);
    expect(fadeOutLevel(bent, 18)).toBeCloseTo(0.2);
  });
});

describe("fadeLine", () => {
  it("runs from silent, along the top, and back to silent", () => {
    const points = fadeLine(clip, 200, 50).split(" ");
    expect(points[0]).toBe("0.0,50.0");
    expect(points).toContain("40.0,0.0");
    expect(points).toContain("160.0,0.0");
    expect(points.at(-1)).toBe("200.0,50.0");
  });
});
