import { describe, expect, it } from "vitest";
import { loudestBetween, peaksOf } from "./audio-peaks";

describe("peaksOf", () => {
  it("keeps the loudest sample of each hundredth of a second, either way up", () => {
    const samples = new Int16Array(200);
    samples[10] = -16384;
    samples[90] = 32767;
    expect(peaksOf(samples)).toEqual([128, 255, 0]);
  });
});

describe("loudestBetween", () => {
  it("covers the whole stretch", () => {
    expect(loudestBetween([0, 51, 255, 0], 1, 0, 2)).toBeCloseTo(0.2);
    expect(loudestBetween([0, 51, 255, 0], 1, 0, 3)).toBe(1);
  });

  it("reads one peak when zoomed in closer than that, and none past the end", () => {
    expect(loudestBetween([0, 51, 255], 1, 2.1, 2.2)).toBe(1);
    expect(loudestBetween([255], 1, 5, 6)).toBe(0);
  });
});
