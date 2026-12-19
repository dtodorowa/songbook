import { describe, expect, it } from "vitest";
import { emptyDraft, type Song } from "$lib/data/song";
import {
  FADE_IN_SECONDS,
  FADE_OUT_SECONDS,
  KARAOKE_LEAD_SECONDS,
  TITLE_SECONDS,
  fadeLevel,
  reachedEnd,
  segmentOf,
  showsTitle,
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
    expect(segmentOf({ song, window: { from: 30, to: 120 } })).toEqual({
      start: 30 - KARAOKE_LEAD_SECONDS,
      end: 120,
    });
  });

  it("never starts before the video", () => {
    expect(segmentOf({ song, window: { from: 0.5, to: 9 } }).start).toBe(0);
  });

  it("plays an unsynced song whole", () => {
    expect(segmentOf({ song, window: null })).toEqual({ start: 0, end: null });
  });
});

describe("showsTitle", () => {
  it("holds the title while the new song gets going, then clears", () => {
    expect(showsTitle(0)).toBe(true);
    expect(showsTitle(TITLE_SECONDS - 0.1)).toBe(true);
    expect(showsTitle(TITLE_SECONDS)).toBe(false);
  });
});

describe("fadeLevel", () => {
  it("starts silent and rises over the fade-in", () => {
    expect(fadeLevel({ playedSeconds: 0, secondsLeft: 100 })).toBe(0);
    expect(fadeLevel({ playedSeconds: FADE_IN_SECONDS / 2, secondsLeft: 100 })).toBe(0.5);
  });

  it("ignores a stale playhead while the title shows", () => {
    expect(fadeLevel({ playedSeconds: TITLE_SECONDS - 0.1, secondsLeft: 0 })).toBe(1);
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

  it("waits out the title card and an unknown end", () => {
    expect(reachedEnd({ playedSeconds: 0.2, secondsLeft: -50 })).toBe(false);
    expect(reachedEnd({ playedSeconds: 90, secondsLeft: null })).toBe(false);
  });
});
