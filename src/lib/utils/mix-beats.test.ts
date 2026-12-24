import { describe, expect, it } from "vitest";
import { beatMatchedStarts, beatsApart, onTimeline, splitPoint } from "./mix-beats";
import type { PlacedClip } from "./mix-timeline";

const song = { beats: [10, 10.5, 11, 11.5, 12, 12.5, 13, 13.5, 14], downbeats: [10, 12, 14] };

function placed(change: Partial<PlacedClip> = {}): PlacedClip {
  return {
    key: "a",
    youtubeId: "a",
    songLength: 100,
    start: 10,
    end: 14,
    gap: 0,
    fadeIn: 0,
    fadeOut: 0,
    volume: 1,
    at: 50,
    length: 4,
    ...change,
  };
}

describe("beatsApart", () => {
  it("thins out to downbeats, then to nothing, as there is less room", () => {
    expect(beatsApart(song, 0.2)).toBe(song.beats);
    expect(beatsApart(song, 1)).toBe(song.downbeats);
    expect(beatsApart(song, 3)).toEqual([]);
  });

  it("has nothing for a song without beats", () => {
    expect(beatsApart(undefined, 0.2)).toEqual([]);
    expect(beatsApart({ beats: [], downbeats: [] }, 0.2)).toEqual([]);
  });
});

describe("onTimeline", () => {
  it("follows the clip, including the music trimmed off it", () => {
    expect(onTimeline(placed({ start: 11 }), [10, 12])).toEqual([49, 51]);
  });
});

describe("beatMatchedStarts", () => {
  it("lines the first beat up with the beats still playing", () => {
    const previous = placed({ start: 11, end: 13, length: 2 });
    const starts = beatMatchedStarts(previous, song.downbeats, { start: 4, end: 9 }, [3, 4.25, 5]);
    expect(starts).toEqual([50.75]);
  });

  it("offers nothing when the clip has no beat", () => {
    expect(beatMatchedStarts(placed(), song.beats, { start: 4, end: 9 }, [3, 10])).toEqual([]);
  });
});

describe("splitPoint", () => {
  it("cuts on the nearest beat", () => {
    expect(splitPoint(placed(), song, 51.7)).toBe(51.5);
  });

  it("cuts where asked when no beat is near or known", () => {
    expect(splitPoint(placed(), song, 60)).toBe(60);
    expect(splitPoint(placed(), undefined, 51.7)).toBe(51.7);
  });
});
