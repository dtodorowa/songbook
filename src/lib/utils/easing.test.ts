import { describe, expect, it } from "vitest";
import { smooth, smoothBetween } from "./easing";

describe("smooth", () => {
  it("runs from 0 to 1 and stays there", () => {
    expect([-1, 0, 0.5, 1, 2].map(smooth)).toEqual([0, 0, 0.5, 1, 1]);
  });

  it("starts and ends slower than it moves in the middle", () => {
    expect(smooth(0.1)).toBeLessThan(0.02);
    expect(smooth(0.9)).toBeGreaterThan(0.98);
  });
});

describe("smoothBetween", () => {
  it("is halfway in the middle of its stretch", () => {
    expect(smoothBetween(3, 2, 2)).toBe(0.5);
  });
});
