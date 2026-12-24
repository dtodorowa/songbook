import { describe, expect, it } from "vitest";
import type { PlayRange } from "$lib/data/setlist";
import { emptyDraft, type Song } from "$lib/data/song";
import {
  carriesOn,
  fitClips,
  placeClips,
  placeSounds,
  rangesOf,
  rangesWithoutMix,
  savedTimeline,
  seedTimeline,
  timelineFrom,
  timelineLength,
  type MixClip,
} from "./mix-timeline";
import type { SetlistEntry } from "./setlist";

function entry(key: string, start: number, end: number | null, youtubeId = key): SetlistEntry {
  const song: Song = {
    ...emptyDraft(),
    id: key,
    title: key,
    youtubeId,
    syncEvents: [],
    syncHash: null,
    createdAt: 1,
    updatedAt: 1,
    lastPlayedAt: null,
  };
  return { key, song, window: null, range: { kind: "custom", start, end } };
}

function clip(key: string, change: Partial<MixClip> = {}): MixClip {
  return {
    key,
    youtubeId: key,
    songLength: 100,
    start: 10,
    end: 30,
    gap: 0,
    fadeIn: 0,
    fadeOut: 0,
    volume: 1,
    ...change,
  };
}

const LENGTHS = { a: 100, b: 100 };
const EMPTY_MIX = { clips: {}, sounds: [], rangesBefore: {} };

describe("placeClips", () => {
  it("lays clips end to end, a gap or an overlap apart", () => {
    const placed = placeClips([clip("a"), clip("b", { gap: -5 }), clip("c", { gap: 2 })]);
    expect(placed.map((each) => each.at)).toEqual([0, 15, 37]);
    expect(timelineLength(placed, [])).toBe(57);
  });
});

describe("fitClips", () => {
  it("keeps a clip inside its recording", () => {
    expect(fitClips([clip("a", { start: -3, end: 200 })])[0]).toMatchObject({ start: 0, end: 100 });
  });

  it("stops an overlap before it swallows the shorter clip", () => {
    const [, second] = fitClips([clip("a"), clip("b", { end: 14, gap: -50 })]);
    expect(second.gap).toBe(-3.5);
  });

  it("starts at the beginning, never before it", () => {
    expect(fitClips([clip("a", { gap: -4 })])[0].gap).toBe(0);
  });

  it("keeps the two fades from running into each other", () => {
    const [only] = fitClips([clip("a", { fadeIn: 15, fadeOut: 15 })]);
    expect(only).toMatchObject({ fadeIn: 15, fadeOut: 5 });
  });
});

describe("placeSounds", () => {
  it("moves with the clip it is pinned to, and drops out with it", () => {
    const clips = placeClips([clip("a"), clip("b")]);
    const sound = { id: "s", sound: "boing", clipKey: "b", offset: -1, volume: 1 } as const;
    expect(placeSounds([sound, { ...sound, clipKey: "gone" }], clips)).toEqual([
      { ...sound, at: 19, length: 0.2 },
    ]);
  });

  it("keeps the timeline going until a sound over the end is done", () => {
    const clips = placeClips([clip("a")]);
    const sound = { id: "s", sound: "boing", clipKey: "a", offset: 18, volume: 1 } as const;
    expect(timelineLength(clips, placeSounds([sound], clips))).toBe(20);
    expect(timelineLength(clips, placeSounds([{ ...sound, length: 5 }], clips))).toBe(23);
  });
});

describe("carriesOn", () => {
  it("is true for two halves of a split only", () => {
    const second = clip("a#2", { youtubeId: "a", start: 30, end: 40 });
    expect(carriesOn(clip("a"), second)).toBe(true);
    expect(carriesOn(clip("a"), { ...second, gap: 1 })).toBe(false);
    expect(carriesOn(clip("b"), second)).toBe(false);
    expect(carriesOn(undefined, second)).toBe(false);
  });
});

describe("timelineFrom", () => {
  it("waits for every recording's length", () => {
    expect(timelineFrom([entry("a", 0, 5), entry("b", 0, 5)], EMPTY_MIX, { a: 100 })).toBeNull();
  });

  it("plays an open end to the end of the recording", () => {
    const timeline = timelineFrom([entry("a", 8, null)], EMPTY_MIX, LENGTHS);
    expect(timeline?.clips[0]).toMatchObject({ start: 8, end: 100, gap: 0 });
  });
});

describe("seedTimeline", () => {
  const silent = { look: "none", sound: "none" } as const;

  it("turns a fade into an overlap centred on the cut that was picked", () => {
    const timeline = seedTimeline(
      [entry("a", 10, 30), entry("b", 50, 70)],
      { opening: silent, transition: { look: "mix", sound: "match", mixSeconds: 4 } },
      LENGTHS
    );
    expect(timeline?.clips).toMatchObject([
      { start: 10, end: 32, fadeOut: 4 },
      { start: 48, end: 70, gap: -4, fadeIn: 4 },
    ]);
    expect(timeline?.sounds).toEqual([]);
  });

  it("fades for less when there is no music left to fade with", () => {
    const timeline = seedTimeline(
      [entry("a", 10, 100), entry("b", 1, 70)],
      { opening: silent, transition: { look: "mix", sound: "match", mixSeconds: 4 } },
      LENGTHS
    );
    expect(timeline?.clips[1]).toMatchObject({ start: 0, gap: -1, fadeIn: 1 });
  });

  it("leaves parts of one recording that play straight on alone", () => {
    const timeline = seedTimeline(
      [entry("a", 10, 30), entry("a2", 30, 40, "a")],
      { opening: silent, transition: { look: "mix", sound: "match" } },
      LENGTHS
    );
    expect(timeline?.clips).toMatchObject([
      { end: 30, fadeOut: 0 },
      { start: 30, gap: 0 },
    ]);
  });

  it("puts each transition's sound on its cut", () => {
    const timeline = seedTimeline(
      [entry("a", 10, 30), entry("b", 50, 70)],
      {
        opening: { look: "none", sound: "magical-elf" },
        transition: { look: "none", sound: "boing" },
      },
      LENGTHS,
      () => "id"
    );
    expect(timeline?.sounds).toMatchObject([
      { sound: "magical-elf", clipKey: "a", offset: 0 },
      { sound: "boing", clipKey: "b", offset: 0 },
    ]);
  });
});

describe("savedTimeline", () => {
  const entries = [entry("a", 10, null), entry("b", 50, 70)];
  const before = rangesOf(entries);

  it("reads back as the same timeline", () => {
    const timeline = {
      clips: [clip("b", { start: 50, end: 65 }), clip("a", { gap: -2 })],
      sounds: [],
    };
    const saved = savedTimeline(timeline, entries, before);
    const reordered = saved.songIds.map((key): SetlistEntry => {
      const original = entries.find((candidate) => candidate.key === key)!;
      return { ...original, range: saved.ranges[key] };
    });
    expect(timelineFrom(reordered, saved.mix, LENGTHS)).toEqual(timeline);
  });

  it("keeps the range of a part nobody trimmed", () => {
    const timeline = timelineFrom(entries, EMPTY_MIX, LENGTHS)!;
    expect(savedTimeline(timeline, entries, before).ranges.a).toEqual(entries[0].range);
  });

  it("puts the old parts back without singing a split one twice", () => {
    const halves = [
      clip("a", { end: 40 }),
      clip("a#2", { youtubeId: "a", start: 40, end: 100 }),
      clip("b", { start: 52, end: 60 }),
    ];
    const saved = savedTimeline({ clips: halves, sounds: [] }, entries, before);
    const restored: Record<string, PlayRange> = rangesWithoutMix(saved.ranges, saved.mix);
    expect(restored).toEqual({
      a: { kind: "custom", start: 10, end: 40 },
      "a#2": { kind: "custom", start: 40, end: 100 },
      b: { kind: "custom", start: 50, end: 70 },
    });
  });
});
