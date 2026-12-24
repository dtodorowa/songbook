import { describe, expect, it } from "vitest";
import type { SyncEvent } from "$lib/data/lyrics-sync";
import { createSongPlaceMemory, lineAtPlace, resumeSeconds } from "./song-place";

const lines = ["one", "two", "three", "four"];
const stamp = (lineIndex: number, t: number): SyncEvent => ({
  kind: "line",
  lineIndex,
  lineText: lines[lineIndex],
  t,
});

describe("createSongPlaceMemory", () => {
  it("starts from the top until something is remembered", () => {
    expect(createSongPlaceMemory().recall("a")).toEqual({ seconds: 0 });
  });

  it("forgets the place when the video changes", () => {
    const memory = createSongPlaceMemory();
    memory.remember("a", { seconds: 42 });
    expect(memory.recall("a").seconds).toBe(42);
    expect(memory.recall("b").seconds).toBe(0);
  });

  it("keeps the aimed line only while the video stays where it was", () => {
    const memory = createSongPlaceMemory();
    const aimedLine = { index: 2, text: "three" };
    memory.remember("a", { seconds: 42, aimedLine });
    memory.remember("a", { seconds: 42 });
    expect(memory.recall("a").aimedLine).toEqual(aimedLine);
    memory.remember("a", { seconds: 50 });
    expect(memory.recall("a").aimedLine).toBeUndefined();
  });
});

describe("resumeSeconds", () => {
  it("resumes mid-song and starts over once finished", () => {
    expect(resumeSeconds(42.5, 180)).toBe(42.5);
    expect(resumeSeconds(179.8, 180)).toBe(0);
  });

  it("keeps the time while the duration is still unknown", () => {
    expect(resumeSeconds(42.5, 0)).toBe(42.5);
  });
});

describe("lineAtPlace", () => {
  const synced = lines.map((_, index) => stamp(index, 10 * (index + 1)));

  it("opens as usual at the top or before the first line", () => {
    expect(lineAtPlace({ seconds: 0 }, lines, synced)).toBeNull();
    expect(lineAtPlace({ seconds: 5 }, lines, synced)).toBeNull();
  });

  it("aims at the line being sung, also through an instrumental gap", () => {
    expect(lineAtPlace({ seconds: 25 }, lines, synced)).toBe(1);
    const withGap: SyncEvent[] = [...synced, { kind: "silence", t: 24 }];
    expect(lineAtPlace({ seconds: 25 }, lines, withGap)).toBe(1);
  });

  it("aims at the next line where the timings run out", () => {
    expect(lineAtPlace({ seconds: 60 }, lines, synced.slice(0, 2))).toBe(2);
  });

  it("goes back to the aimed line, unless the lyrics changed under it", () => {
    const place = { seconds: 25, aimedLine: { index: 3, text: "four" } };
    expect(lineAtPlace(place, lines, synced)).toBe(3);
    expect(lineAtPlace(place, ["zero", ...lines], synced)).toBe(1);
  });
});
