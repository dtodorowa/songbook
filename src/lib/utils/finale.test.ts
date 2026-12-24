import { describe, expect, it } from "vitest";
import { DEFAULT_FINALE, FINALE_INTENSITIES, type FinaleSettings } from "$lib/data/finale";
import { emptyDraft, type Song } from "$lib/data/song";
import {
  creditsFor,
  finaleLevels,
  finaleVideoSeconds,
  knownFinale,
  snowdriftPath,
  snowflakes,
} from "./finale";
import { setlistEntries } from "./setlist";

describe("snowflakes", () => {
  it("makes as many flakes as asked, already mid-fall", () => {
    const flakes = snowflakes(50);
    expect(flakes).toHaveLength(50);
    for (const flake of flakes) {
      expect(flake.delay).toBeLessThanOrEqual(0);
      expect(-flake.delay).toBeLessThanOrEqual(flake.duration);
      expect(flake.left).toBeGreaterThanOrEqual(0);
      expect(flake.left).toBeLessThanOrEqual(100);
    }
  });

  it("makes near flakes bigger and faster than far ones", () => {
    const [far] = snowflakes(1, () => 0);
    const [near] = snowflakes(1, () => 0.99);
    expect(near.size).toBeGreaterThan(far.size);
    expect(near.duration).toBeLessThan(far.duration);
  });
});

describe("snowdriftPath", () => {
  it("closes along the bottom edge", () => {
    const path = snowdriftPath(6, () => 0.5);
    expect(path.startsWith("M 0 100")).toBe(true);
    expect(path.endsWith("L 100 100 Z")).toBe(true);
    expect(path.match(/Q/g)).toHaveLength(6);
  });
});

describe("finaleLevels", () => {
  it("goes harder at every step up", () => {
    const [cosy, festive, bonkers] = FINALE_INTENSITIES.map(finaleLevels);
    for (const [calmer, wilder] of [
      [cosy, festive],
      [festive, bonkers],
    ]) {
      expect(wilder.flakes).toBeGreaterThan(calmer.flakes);
      expect(wilder.bulbSize).toBeGreaterThan(calmer.bulbSize);
      expect(wilder.blinkMs).toBeLessThan(calmer.blinkMs);
      expect(wilder.fireworkMs).toBeLessThan(calmer.fireworkMs);
      expect(wilder.sleighMs).toBeLessThan(calmer.sleighMs);
    }
  });
});

describe("knownFinale", () => {
  it("swaps the retired fanfare for the default end screen sound", () => {
    const saved = { ...DEFAULT_FINALE, sound: "fanfare" } as unknown as FinaleSettings;
    expect(knownFinale(saved).sound).toBe(DEFAULT_FINALE.sound);
  });

  it("fills in settings that came after it was saved", () => {
    const { style: _style, note: _note, ...saved } = DEFAULT_FINALE;
    expect(knownFinale(saved as FinaleSettings)).toEqual(DEFAULT_FINALE);
  });

  it("keeps a sound that still exists", () => {
    expect(knownFinale({ ...DEFAULT_FINALE, sound: "boing" }).sound).toBe("boing");
  });
});

describe("creditsFor", () => {
  it("credits a song sung twice once, in the order first sung", () => {
    const song = (id: string): Song => ({
      ...emptyDraft(),
      id,
      title: id.toUpperCase(),
      artist: "Someone",
      syncEvents: [],
      syncHash: null,
      createdAt: 0,
      updatedAt: 0,
      lastPlayedAt: null,
    });
    const entries = setlistEntries(["b", "a", "b#again"], [song("a"), song("b")]);
    expect(creditsFor(entries).map((credit) => credit.title)).toEqual(["B", "A"]);
  });
});

describe("finaleVideoSeconds", () => {
  it("leaves room for every credit", () => {
    expect(finaleVideoSeconds("credits", 30)).toBeGreaterThan(finaleVideoSeconds("credits", 5));
    expect(finaleVideoSeconds("frost", 30)).toBe(finaleVideoSeconds("frost", 5));
  });

  it("counts what already rolled over the last song", () => {
    const whole = finaleVideoSeconds("credits", 30);
    expect(finaleVideoSeconds("credits", 30, 5)).toBe(whole - 5);
    expect(finaleVideoSeconds("credits", 30, 500)).toBe(10);
  });
});
