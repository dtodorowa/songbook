import { describe, expect, it } from "vitest";
import {
  BURST_EMOJI,
  DEFAULT_DECORATIONS,
  FALLING_EMOJI,
  SANTA_LINES,
  makeBurst,
  makeFlakes,
  nextSantaLine,
  parseDecorations,
  topStripsRem,
} from "./xmas-decorations";

function sequence(...values: number[]) {
  let index = 0;
  return () => values[index++ % values.length];
}

describe("makeFlakes", () => {
  it("spreads flakes across the screen with a head start", () => {
    const flakes = makeFlakes(20, Math.random);
    expect(flakes).toHaveLength(20);
    for (const flake of flakes) {
      expect(FALLING_EMOJI).toContain(flake.emoji);
      expect(flake.left).toBeGreaterThanOrEqual(0);
      expect(flake.left).toBeLessThanOrEqual(100);
      expect(flake.delay).toBeLessThanOrEqual(0);
      expect(-flake.delay).toBeLessThanOrEqual(flake.duration);
    }
  });

  it("never picks past the end of the emoji list", () => {
    const [flake] = makeFlakes(1, sequence(0.9999999999));
    expect(FALLING_EMOJI).toContain(flake.emoji);
  });
});

describe("makeBurst", () => {
  it("throws every spark outward", () => {
    const sparks = makeBurst(8, sequence(0.5));
    expect(sparks).toHaveLength(8);
    for (const spark of sparks) {
      expect(BURST_EMOJI).toContain(spark.emoji);
      expect(Math.hypot(spark.dx, spark.dy)).toBeGreaterThan(50);
    }
  });
});

describe("parseDecorations", () => {
  it("uses the calm defaults when nothing is saved", () => {
    expect(parseDecorations(null)).toEqual(DEFAULT_DECORATIONS);
  });

  it("keeps saved choices and defaults the rest", () => {
    const settings = parseDecorations(JSON.stringify({ falling: true, banner: "nope" }));
    expect(settings.falling).toBe(true);
    expect(settings.banner).toBe(false);
    expect(settings.lights).toBe(true);
  });

  it("shrugs off garbage", () => {
    expect(parseDecorations("{not json")).toEqual(DEFAULT_DECORATIONS);
    expect(parseDecorations("null")).toEqual(DEFAULT_DECORATIONS);
  });
});

describe("nextSantaLine", () => {
  it("never repeats the last line", () => {
    for (const previous of SANTA_LINES) {
      for (const roll of [0, 0.5, 0.9999999]) {
        expect(nextSantaLine(previous, sequence(roll))).not.toBe(previous);
      }
    }
  });

  it("picks from the full list on the first hover", () => {
    expect(SANTA_LINES).toContain(nextSantaLine(null, sequence(0.3)));
  });
});

describe("topStripsRem", () => {
  it("leaves room only for the strips that are on", () => {
    expect(topStripsRem({ ...DEFAULT_DECORATIONS, lights: true, banner: true })).toBe(4.5);
    expect(topStripsRem({ ...DEFAULT_DECORATIONS, lights: true, banner: false })).toBe(2.25);
    expect(topStripsRem({ ...DEFAULT_DECORATIONS, lights: false, banner: false })).toBe(0);
  });
});
