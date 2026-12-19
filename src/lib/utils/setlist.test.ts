import { describe, expect, it } from "vitest";
import { emptyDraft, type Song } from "$lib/data/song";
import type { Setlist } from "$lib/data/setlist";
import {
  appendSongIds,
  formatDuration,
  moveSongId,
  runSeconds,
  setlistEntries,
  sortSetlists,
} from "./setlist";

function song(id: string, lineTimes: number[] = []): Song {
  return {
    ...emptyDraft(),
    id,
    title: id,
    youtubeId: "x",
    syncEvents: lineTimes.map((t, lineIndex) => ({
      kind: "line",
      lineIndex,
      lineText: `line ${lineIndex}`,
      t,
    })),
    syncHash: lineTimes.length ? "hash" : null,
    createdAt: 1,
    updatedAt: 1,
    lastPlayedAt: null,
  };
}

describe("setlistEntries", () => {
  it("keeps the setlist's order and trims synced songs to the sung part", () => {
    const entries = setlistEntries(["b", "a"], [song("a"), song("b", [30, 40])]);
    expect(entries.map((entry) => entry.song.id)).toEqual(["b", "a"]);
    expect(entries[0].window).toEqual({ from: 28, to: 47 });
    expect(entries[1].window).toBeNull();
  });

  it("skips songs that were deleted from the library", () => {
    expect(setlistEntries(["gone", "a"], [song("a")]).map((entry) => entry.song.id)).toEqual(["a"]);
  });
});

describe("moveSongId", () => {
  it("moves a song up or down", () => {
    expect(moveSongId(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
    expect(moveSongId(["a", "b", "c"], 0, 1)).toEqual(["b", "a", "c"]);
  });

  it("ignores a move off either end", () => {
    expect(moveSongId(["a", "b"], 0, -1)).toEqual(["a", "b"]);
    expect(moveSongId(["a", "b"], 1, 2)).toEqual(["a", "b"]);
  });
});

describe("appendSongIds", () => {
  it("adds new songs at the end once each", () => {
    expect(appendSongIds(["a"], ["b", "a", "c", "b"])).toEqual(["a", "b", "c"]);
  });
});

describe("runSeconds", () => {
  it("adds up the sung parts", () => {
    expect(runSeconds(setlistEntries(["a", "b"], [song("a", [30, 40]), song("b", [10])]))).toBe(
      19 + 9
    );
  });

  it("is unknown while a song plays whole", () => {
    expect(runSeconds(setlistEntries(["a", "b"], [song("a", [30]), song("b")]))).toBeNull();
  });
});

describe("formatDuration", () => {
  it("reads as minutes and seconds", () => {
    expect(formatDuration(185)).toBe("3:05");
    expect(formatDuration(3729)).toBe("1:02:09");
  });
});

describe("sortSetlists", () => {
  it("puts the most recently changed first", () => {
    const setlists = [1, 3, 2].map((updatedAt): Setlist => ({
      id: String(updatedAt),
      title: "",
      songIds: [],
      createdAt: 0,
      updatedAt,
    }));
    expect(sortSetlists(setlists).map((setlist) => setlist.id)).toEqual(["3", "2", "1"]);
  });
});
