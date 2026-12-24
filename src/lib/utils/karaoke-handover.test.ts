import { describe, expect, it } from "vitest";
import { SUNG_PART } from "$lib/data/setlist";
import { emptyDraft, type Song } from "$lib/data/song";
import {
  FADE_IN_SECONDS,
  FADE_OUT_SECONDS,
  KARAOKE_LEAD_SECONDS,
  SETTLE_SECONDS,
  fadeLevel,
  reachedEnd,
  segmentOf,
  settledPlayhead,
  TRANSITION_LEAD_SECONDS,
  isSettling,
} from "./karaoke-handover";

const song = {
  ...emptyDraft(),
  id: "a",
  syncEvents: [],
  syncHash: null,
  createdAt: 0,
  updatedAt: 0,
  lastPlayedAt: null,
} satisfies Song;

describe("segmentOf", () => {
  it("starts a moment before the sung part and stops at its end", () => {
    expect(segmentOf({ key: "a", song, window: { from: 30, to: 120 }, range: SUNG_PART })).toEqual({
      start: 30 - KARAOKE_LEAD_SECONDS,
      end: 120,
    });
  });

  it("takes a longer lead under a transition", () => {
    const entry = { key: "a", song, window: { from: 30, to: 120 }, range: SUNG_PART };
    expect(segmentOf(entry, TRANSITION_LEAD_SECONDS).start).toBe(30 - TRANSITION_LEAD_SECONDS);
  });

  it("never starts before the video", () => {
    expect(
      segmentOf({ key: "a", song, window: { from: 0.5, to: 9 }, range: SUNG_PART }).start
    ).toBe(0);
  });

  it("plays an unsynced song whole", () => {
    expect(segmentOf({ key: "a", song, window: null, range: SUNG_PART })).toEqual({
      start: 0,
      end: null,
    });
  });

  it("plays the whole video when asked, even when synced", () => {
    const window = { from: 30, to: 120 };
    expect(segmentOf({ key: "a", song, window, range: { kind: "full" } })).toEqual({
      start: 0,
      end: null,
    });
  });

  it("plays a custom range exactly, with no lead", () => {
    const window = { from: 30, to: 120 };
    const range = { kind: "custom", start: 45, end: 90 } as const;
    expect(segmentOf({ key: "a", song, window, range })).toEqual({ start: 45, end: 90 });
  });
});

describe("isSettling", () => {
  it("lasts while the new song gets going", () => {
    expect(isSettling(0)).toBe(true);
    expect(isSettling(SETTLE_SECONDS - 0.1)).toBe(true);
    expect(isSettling(SETTLE_SECONDS)).toBe(false);
  });
});

describe("fadeLevel", () => {
  it("starts silent and rises over the fade-in", () => {
    expect(fadeLevel({ playedSeconds: 0, secondsLeft: 100 })).toBe(0);
    expect(fadeLevel({ playedSeconds: FADE_IN_SECONDS / 2, secondsLeft: 100 })).toBe(0.5);
  });

  it("ignores a stale playhead while the song settles", () => {
    expect(fadeLevel({ playedSeconds: SETTLE_SECONDS - 0.1, secondsLeft: 0 })).toBe(1);
  });

  it("falls to silence at the end", () => {
    expect(fadeLevel({ playedSeconds: 90, secondsLeft: FADE_OUT_SECONDS / 2 })).toBe(0.5);
    expect(fadeLevel({ playedSeconds: 90, secondsLeft: -1 })).toBe(0);
  });

  it("stays full when the end is unknown", () => {
    expect(fadeLevel({ playedSeconds: 90, secondsLeft: null })).toBe(1);
  });
});

describe("reachedEnd", () => {
  it("is over once the trusted playhead passes the end", () => {
    expect(reachedEnd({ playedSeconds: 90, secondsLeft: 0 })).toBe(true);
    expect(reachedEnd({ playedSeconds: 90, secondsLeft: 0.2 })).toBe(false);
  });

  it("waits out the settling and an unknown end", () => {
    expect(reachedEnd({ playedSeconds: 0.2, secondsLeft: -50 })).toBe(false);
    expect(reachedEnd({ playedSeconds: 90, secondsLeft: null })).toBe(false);
  });
});

describe("settledPlayhead", () => {
  it("waits at the start while the last video's position is still reported", () => {
    expect(settledPlayhead(140, 30, true)).toBe(30);
    expect(settledPlayhead(0, 30, true)).toBe(30);
  });

  it("follows the new song as soon as it plays", () => {
    expect(settledPlayhead(30.4, 30, true)).toBe(30.4);
  });

  it("trusts any position once settled, such as a jump to another line", () => {
    expect(settledPlayhead(90, 30, false)).toBe(90);
    expect(settledPlayhead(12, 30, false)).toBe(12);
  });
});
