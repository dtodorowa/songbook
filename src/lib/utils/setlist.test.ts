import { describe, expect, it } from "vitest";
import { emptyDraft, type Song } from "$lib/data/song";
import type { Setlist } from "$lib/data/setlist";
import { DEFAULT_FINALE } from "$lib/data/finale";
import { DEFAULT_PARTY_CUES } from "$lib/data/party-cues";
import { DEFAULT_START_SCREEN } from "$lib/data/start-screen";
import { DEFAULT_OPENING, DEFAULT_TRANSITION } from "$lib/data/transition";
import {
  appendSongIds,
  duplicateEntry,
  entryTitle,
  formatClock,
  formatDuration,
  moveSongId,
  openEndedVideos,
  otherParts,
  parseClock,
  playedStretch,
  rangeNote,
  runSeconds,
  runSummary,
  setlistEntries,
  sortSetlists,
  withRange,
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
  it("adds new songs at the end", () => {
    expect(appendSongIds(["a"], ["b", "c"])).toEqual(["a", "b", "c"]);
  });

  it("adds a song that's already in as an entry of its own", () => {
    const keys = appendSongIds(["a"], ["a", "a"]);
    expect(new Set(keys).size).toBe(3);
    expect(setlistEntries(keys, [song("a")]).map((entry) => entry.song.id)).toEqual([
      "a",
      "a",
      "a",
    ]);
  });
});

describe("duplicateEntry", () => {
  const chorus = { kind: "custom", start: 5, end: 25 } as const;
  const verse = { kind: "custom", start: 40, end: 60 } as const;

  it("copies the part right after the original, then lets the two differ", () => {
    const { songIds, ranges, copyKey } = duplicateEntry(["a", "b"], { a: chorus }, "a");
    expect(songIds).toEqual(["a", copyKey, "b"]);
    const songs = [song("a"), song("b")];
    expect(setlistEntries(songIds, songs, ranges)[1].range).toEqual(chorus);
    const changed = setlistEntries(songIds, songs, withRange(ranges, copyKey, verse));
    expect(changed.slice(0, 2).map((entry) => entry.range)).toEqual([chorus, verse]);
  });

  it("can copy a copy, and outlives the original", () => {
    const first = duplicateEntry(["a"], {}, "a");
    const second = duplicateEntry(first.songIds, first.ranges, first.copyKey);
    const left = second.songIds.filter((key) => key !== "a");
    expect(setlistEntries(left, [song("a")])).toHaveLength(2);
  });
});

describe("otherParts", () => {
  it("finds the same song's other parts, before and after", () => {
    const entries = setlistEntries(["a", "b", "a#2", "a#3"], [song("a"), song("b")], {
      a: { kind: "custom", start: 5, end: 25 },
      "a#3": { kind: "custom", start: 40, end: 60 },
    });
    expect(otherParts(entries, 2)).toEqual([
      { position: 1, when: "before", stretch: { from: 5, to: 25 } },
      { position: 4, when: "after", stretch: { from: 40, to: 60 } },
    ]);
    expect(otherParts(entries, 1)).toEqual([]);
  });
});

describe("entryTitle", () => {
  it("names the part only for a song that's in more than once", () => {
    const entries = setlistEntries(["a", "a#2", "b"], [song("a"), song("b")], {
      "a#2": { kind: "full" },
    });
    expect(entryTitle(entries[1], entries)).toBe("a (Whole song)");
    expect(entryTitle(entries[2], entries)).toBe("b");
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

describe("songs that play to the end of the video", () => {
  const entries = setlistEntries(
    ["a", "b", "b#2"],
    [song("a", [30, 40]), { ...song("b"), youtubeId: "long" }],
    { b: { kind: "custom", start: 8, end: null } }
  );

  it("asks for each video's length once", () => {
    expect(openEndedVideos(entries)).toEqual(["long"]);
  });

  it("counts them once the video's length is known", () => {
    expect(runSeconds(entries, { long: 100 })).toBe(19 + 92 + 100);
    expect(runSummary(entries, { long: 100 })).toBe("3 songs. Total karaoke time 3:31.");
  });

  it("gives the time known so far until then", () => {
    expect(runSummary(entries, {})).toContain("at least 0:19");
    expect(runSummary(entries.slice(1, 2), {})).toBe("1 song.");
  });
});

describe("formatDuration", () => {
  it("reads as minutes and seconds", () => {
    expect(formatDuration(185)).toBe("3:05");
    expect(formatDuration(3729)).toBe("1:02:09");
  });
});

describe("formatClock", () => {
  it("shows tenths only when there are some, and reads back the same", () => {
    expect(formatClock(12)).toBe("0:12");
    expect(formatClock(72.5)).toBe("1:12.5");
    expect(formatClock(59.96)).toBe("1:00");
    expect(parseClock(formatClock(72.5))).toBe(72.5);
  });
});

describe("sortSetlists", () => {
  it("puts the most recently changed first", () => {
    const setlists = [1, 3, 2].map((updatedAt): Setlist => ({
      id: String(updatedAt),
      title: "",
      songIds: [],
      ranges: {},
      transition: DEFAULT_TRANSITION,
      transitions: {},
      opening: DEFAULT_OPENING,
      startScreen: DEFAULT_START_SCREEN,
      partyCues: DEFAULT_PARTY_CUES,
      finale: DEFAULT_FINALE,
      lobby: null,
      ending: null,
      createdAt: 0,
      updatedAt,
    }));
    expect(sortSetlists(setlists).map((setlist) => setlist.id)).toEqual(["3", "2", "1"]);
  });
});

describe("play ranges", () => {
  const synced = song("a", [30, 40]);

  it("plays the sung part unless the setlist says otherwise", () => {
    const [entry] = setlistEntries(["a"], [synced]);
    expect(entry.range).toEqual({ kind: "sung" });
    expect(playedStretch(entry).to).not.toBeNull();
  });

  it("uses the setlist's choice for the song", () => {
    const [entry] = setlistEntries(["a"], [synced], { a: { kind: "custom", start: 5, end: 25 } });
    expect(playedStretch(entry)).toEqual({ from: 5, to: 25 });
  });

  it("can't time a whole song or a custom range with no end", () => {
    const entries = setlistEntries(["a"], [synced], { a: { kind: "full" } });
    expect(runSeconds(entries)).toBeNull();
    const open = setlistEntries(["a"], [synced], { a: { kind: "custom", start: 5, end: null } });
    expect(runSeconds(open)).toBeNull();
  });

  it("times a custom range", () => {
    const entries = setlistEntries(["a"], [synced], { a: { kind: "custom", start: 5, end: 65 } });
    expect(runSeconds(entries)).toBe(60);
  });

  it("stores only songs that differ from the default", () => {
    const ranges = withRange({}, "a", { kind: "full" });
    expect(ranges).toEqual({ a: { kind: "full" } });
    expect(withRange(ranges, "a", { kind: "sung" })).toEqual({});
  });
});

describe("parseClock", () => {
  it("reads minutes and seconds, plain seconds and hours", () => {
    expect(parseClock("1:05")).toBe(65);
    expect(parseClock(" 90 ")).toBe(90);
    expect(parseClock("1:02:03")).toBe(3723);
    expect(parseClock("0:12.5")).toBe(12.5);
  });

  it("refuses blanks and typos", () => {
    expect(parseClock("")).toBeNull();
    expect(parseClock("1:75")).toBeNull();
    expect(parseClock("1:60:00")).toBeNull();
    expect(parseClock("abc")).toBeNull();
    expect(parseClock("1::2")).toBeNull();
  });
});

describe("rangeNote", () => {
  const synced = song("a", [30, 40]);

  it("describes each choice", () => {
    const note = (range: Setlist["ranges"][string]) =>
      rangeNote(setlistEntries(["a"], [synced], { a: range })[0]);
    expect(note({ kind: "sung" })).toMatch(/^Sung part \d+:\d\d$/);
    expect(note({ kind: "full" })).toBe("Whole song");
    expect(note({ kind: "custom", start: 45, end: 130 })).toBe("0:45 to 2:10");
    expect(note({ kind: "custom", start: 45, end: null })).toBe("From 0:45 to the end");
  });

  it("says why an unsynced song plays in full", () => {
    expect(rangeNote(setlistEntries(["a"], [song("a")])[0])).toBe(
      "No lyrics yet, so it plays in full"
    );
  });
});
