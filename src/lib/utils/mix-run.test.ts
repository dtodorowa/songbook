import { describe, expect, it } from "vitest";
import {
  currentClipIndex,
  cutInto,
  handoverAt,
  handoverDue,
  handoverMoments,
  lyricsEndAt,
  mixMoment,
  takesOverAt,
} from "./mix-run";
import { placeClips, type MixClip } from "./mix-timeline";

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

describe("takesOverAt", () => {
  it("is where a clip starts, or just before the middle of a crossfade", () => {
    const [, cut] = placeClips([clip("a"), clip("b")]);
    const [, mixed] = placeClips([clip("a"), clip("b", { gap: -4 })]);
    expect(takesOverAt(cut)).toBe(20);
    expect(takesOverAt(mixed)).toBeCloseTo(17.6);
  });
});

describe("lyricsEndAt", () => {
  it("is where the next song takes the screen, not where the sound fades out", () => {
    const [first, second] = placeClips([clip("a"), clip("b", { gap: -4 })]);
    expect(lyricsEndAt(first, second)).toBeCloseTo(27.6);
  });

  it("is the clip's own end before a gap or with nothing after it", () => {
    const [first, second] = placeClips([clip("a"), clip("b", { gap: 5 })]);
    expect(lyricsEndAt(first, second)).toBe(30);
    expect(lyricsEndAt(second, undefined)).toBe(30);
  });
});

describe("currentClipIndex", () => {
  it("holds the last song through a gap", () => {
    const clips = placeClips([clip("a"), clip("b", { gap: 5 })]);
    expect(currentClipIndex(clips, 0)).toBe(0);
    expect(currentClipIndex(clips, 23)).toBe(0);
    expect(currentClipIndex(clips, 25)).toBe(1);
  });
});

describe("handoverDue", () => {
  it("starts early enough to cover the screen", () => {
    const clips = placeClips([clip("a"), clip("b")]);
    expect(handoverDue(clips, 1, 18, 1.2)).toBe(false);
    expect(handoverDue(clips, 1, 19, 1.2)).toBe(true);
  });

  it("leaves the two halves of a split alone", () => {
    const clips = placeClips([clip("a"), clip("a#2", { youtubeId: "a", start: 30, end: 40 })]);
    expect(handoverDue(clips, 1, 25, 1.2)).toBe(false);
  });
});

describe("handoverAt", () => {
  const clips = placeClips([clip("a"), clip("b")]);
  const cut = { look: "none", sound: "none" } as const;
  const sparkle = { look: "sparkle", sound: "none" } as const;

  it("covers the screen before the cut and clears after it", () => {
    expect(handoverAt(clips, [cut, sparkle], 18)).toBeNull();
    expect(handoverAt(clips, [cut, sparkle], 19)).toEqual({ index: 1, covering: true });
    expect(handoverAt(clips, [cut, sparkle], 20.5)).toEqual({ index: 1, covering: false });
    expect(handoverAt(clips, [cut, sparkle], 22)).toBeNull();
  });

  it("is nothing on a plain cut", () => {
    expect(handoverAt(clips, [cut, cut], 19)).toBeNull();
  });
});

describe("handoverMoments", () => {
  const sparkle = { look: "sparkle", sound: "none" } as const;

  it("opens with the first song and covers the screen ahead of every cut", () => {
    const moments = handoverMoments(placeClips([clip("a"), clip("b")]), [sparkle, sparkle]);
    expect(moments.map(({ at }) => at)).toEqual([0, 18.8]);
  });

  it("keeps a plain cut, which has no length, and skips the halves of a split", () => {
    const halves = [clip("a"), clip("a#2", { youtubeId: "a", start: 30, end: 40 }), clip("b")];
    const cut = { look: "none", sound: "none" } as const;
    const moments = handoverMoments(placeClips(halves), [cut, sparkle, cut]);
    expect(moments.map(({ index, length }) => ({ index, length }))).toEqual([
      { index: 0, length: 0 },
      { index: 2, length: 0 },
    ]);
  });
});

describe("mixMoment", () => {
  it("puts both songs on their own clocks, agreeing with the cut between them", () => {
    const clips = placeClips([clip("a"), clip("b", { gap: -4 })]);
    const { outgoingAt, incomingAt } = cutInto(clips, 1);
    const moment = mixMoment(clips, 0, 15);
    expect(moment.playhead).toBe(25);
    expect(moment.playhead + (moment.secondsToCut ?? 0)).toBeCloseTo(outgoingAt);
    expect(moment.nextPlayhead + (moment.secondsToCut ?? 0)).toBeCloseTo(incomingAt);
  });
});
