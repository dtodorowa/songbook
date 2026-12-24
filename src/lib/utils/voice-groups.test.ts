import { describe, expect, it } from "vitest";
import type { ResolvedEvent } from "$lib/data/lyrics-sync";
import { groupSpot, litLinesAt, voiceGroups } from "./voice-groups";

const events: ResolvedEvent[] = [
  { t: 10, lineIndex: 0 },
  { t: 12, lineIndex: 1, together: true },
  { t: 15, lineIndex: 2 },
  { t: 20, lineIndex: 0 },
  { t: 22, lineIndex: 1, together: true },
  { t: 25, lineIndex: null },
];
const groups = voiceGroups([0, 1, 2], events);

describe("voiceGroups", () => {
  it("joins a line to the one above it", () => {
    expect(groups).toEqual([[0, 1], [2]]);
  });

  it("leaves the first line on its own even when marked", () => {
    expect(voiceGroups([1, 2], events)).toEqual([[1], [2]]);
  });
});

describe("groupSpot", () => {
  it("says where each line sits in its group", () => {
    const spots = [0, 1, 2, 3, 4].map((line) => groupSpot([[0, 1, 2], [3]], line));
    expect(spots).toEqual(["first", "middle", "last", null, null]);
  });
});

describe("litLinesAt", () => {
  it("lights the second voice at its own time and keeps the first lit", () => {
    expect(litLinesAt(events, groups, 11)).toEqual([0]);
    expect(litLinesAt(events, groups, 13)).toEqual([0, 1]);
    expect(litLinesAt(events, groups, 16)).toEqual([2]);
  });

  it("starts over when the lines come round again", () => {
    expect(litLinesAt(events, groups, 21)).toEqual([0]);
    expect(litLinesAt(events, groups, 23)).toEqual([0, 1]);
  });

  it("starts over even when the group repeats straight away", () => {
    const loop = events.filter((event) => event.lineIndex !== 2);
    expect(litLinesAt(loop, groups, 21)).toEqual([0]);
  });

  it("is dark before the singing and in a silence", () => {
    expect(litLinesAt(events, groups, 5)).toEqual([]);
    expect(litLinesAt(events, groups, 26)).toEqual([]);
  });
});
