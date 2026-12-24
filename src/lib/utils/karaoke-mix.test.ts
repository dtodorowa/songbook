import { describe, expect, it } from "vitest";
import { MIN_MIX_SECONDS } from "$lib/data/transition";
import { emptyDraft, type Song } from "$lib/data/song";
import {
  fittingFade,
  joinPreview,
  linedUpPosition,
  mixLevels,
  mixPoint,
  playsOn,
  prerollDue,
  singingIsOver,
  steer,
} from "./karaoke-mix";
import type { SetlistEntry } from "./setlist";

const song = {
  ...emptyDraft(),
  id: "a",
  syncEvents: [],
  syncHash: null,
  createdAt: 0,
  updatedAt: 0,
  lastPlayedAt: null,
} satisfies Song;

function entry(start: number, end: number | null): SetlistEntry {
  return { key: `${start}`, song, window: null, range: { kind: "custom", start, end } };
}

describe("fittingFade", () => {
  const room = { outgoingSeconds: 60, incomingSeconds: 17, nextStart: 226 };

  it("is as long as asked when there's room", () => {
    expect(fittingFade(5, room)).toBe(5);
  });

  it("shrinks for a short part or a start near the top of the video", () => {
    expect(fittingFade(5, { ...room, incomingSeconds: 3 })).toBe(3);
    expect(fittingFade(5, { ...room, outgoingSeconds: 2 })).toBe(2);
    expect(fittingFade(5, { ...room, nextStart: 1 })).toBe(2);
    expect(fittingFade(5, { ...room, nextStart: 0 })).toBe(MIN_MIX_SECONDS);
  });
});

describe("mixPoint", () => {
  it("cuts at the chosen end", () => {
    expect(mixPoint(198.2, 280, 0.8)).toBe(198.2);
    expect(mixPoint(198.2, 0, 0.8)).toBe(198.2);
  });

  it("leaves room for the fade at the end of the video", () => {
    expect(mixPoint(null, 280, 4)).toBe(278);
    expect(mixPoint(280, 280, 4)).toBe(278);
    expect(mixPoint(null, 0, 4)).toBeNull();
  });
});

describe("playsOn", () => {
  it("is only for parts of one video that touch", () => {
    const from = { youtubeId: "x", end: 126.3 };
    expect(playsOn(from, { youtubeId: "x", start: 126.3 })).toBe(true);
    expect(playsOn(from, { youtubeId: "x", start: 226 })).toBe(false);
    expect(playsOn(from, { youtubeId: "y", start: 126.3 })).toBe(false);
  });
});

describe("singingIsOver", () => {
  it("is over once no line is left before the cut", () => {
    expect(singingIsOver({ toLine: null, progress: 0, secsLeft: 0 }, 2)).toBe(true);
    expect(singingIsOver({ toLine: 7, progress: 0.5, secsLeft: 6 }, 2)).toBe(true);
  });

  it("isn't during a line, before another one, or while the cut is unknown", () => {
    expect(singingIsOver(null, 2)).toBe(false);
    expect(singingIsOver({ toLine: 7, progress: 0.5, secsLeft: 6 }, 20)).toBe(false);
    expect(singingIsOver({ toLine: null, progress: 0, secsLeft: 0 }, null)).toBe(false);
  });
});

describe("lining up", () => {
  it("reaches the next start exactly on the cut", () => {
    expect(linedUpPosition(5, 226)).toBe(221);
    expect(linedUpPosition(0, 226)).toBe(226);
    expect(linedUpPosition(5, 2)).toBe(0);
  });

  it("starts later when there is little video before the next start", () => {
    expect(prerollDue(8, 226, 0.8)).toBe(true);
    expect(prerollDue(11, 226, 0.8)).toBe(false);
    expect(prerollDue(11, 226, 8)).toBe(true);
    expect(prerollDue(8, 2, 0.8)).toBe(false);
    expect(prerollDue(3, 2, 0.8)).toBe(true);
  });
});

describe("steer", () => {
  it("speeds up a late video, slows an early one, and leaves one in line", () => {
    expect(steer(0.3)).toEqual({ rate: 1.5 });
    expect(steer(-0.3)).toEqual({ rate: 0.5 });
    expect(steer(0.02)).toEqual({ rate: 1 });
  });

  it("jumps when it's too far out", () => {
    expect(steer(4)).toBe("jump");
    expect(steer(-4)).toBe("jump");
  });
});

describe("mixLevels", () => {
  it("swaps one for the other at steady loudness", () => {
    expect(mixLevels(0)).toEqual({ outgoing: 1, incoming: 0 });
    expect(mixLevels(1).outgoing).toBeCloseTo(0);
    expect(mixLevels(1).incoming).toBe(1);
    const { outgoing, incoming } = mixLevels(0.5);
    expect(outgoing ** 2 + incoming ** 2).toBeCloseTo(1);
  });

  it("brings the next song in gently", () => {
    expect(mixLevels(0.1).incoming).toBeLessThan(0.05);
    expect(mixLevels(0.9).outgoing).toBeLessThan(0.05);
  });
});

describe("joinPreview", () => {
  it("keeps the seconds either side of the cut", () => {
    const parts = joinPreview(entry(126, 198), entry(226, 243));
    expect(parts?.map((part) => part.range)).toEqual([
      { kind: "custom", start: 193, end: 198 },
      { kind: "custom", start: 226, end: 231 },
    ]);
  });

  it("leaves a sung part its lead-in", () => {
    const sung: SetlistEntry = {
      key: "sung",
      song,
      window: { from: 30, to: 90 },
      range: { kind: "sung" },
    };
    const opening = joinPreview(entry(126, 198), sung)?.[1];
    expect(opening?.range).toEqual({ kind: "sung" });
    expect(opening?.window).toEqual({ from: 30, to: 35 });
  });

  it("stays inside short parts, and needs a known end", () => {
    const parts = joinPreview(entry(10, 12), entry(20, 23));
    expect(parts?.map((part) => part.range)).toEqual([
      { kind: "custom", start: 10, end: 12 },
      { kind: "custom", start: 20, end: 23 },
    ]);
    expect(joinPreview(entry(10, null), entry(20, 23))).toBeNull();
  });

  it("ends with the video when the part would outlast it", () => {
    const videoLengths = { [song.youtubeId]: 127.5 };
    const lastSeconds = { kind: "custom", start: 122.5, end: 127.5 };
    expect(joinPreview(entry(4, 130), entry(20, 60), videoLengths)?.[0].range).toEqual(lastSeconds);
    expect(joinPreview(entry(4, null), entry(20, 60), videoLengths)?.[0].range).toEqual(
      lastSeconds
    );
  });

  it("leaves room around a long fade", () => {
    const parts = joinPreview(entry(126, 198), entry(226, 243), {}, 8);
    expect(parts?.map((part) => part.range)).toEqual([
      { kind: "custom", start: 189, end: 198 },
      { kind: "custom", start: 226, end: 235 },
    ]);
  });
});
