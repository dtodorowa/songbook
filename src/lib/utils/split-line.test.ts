import { describe, expect, it } from "vitest";
import { lyricLines, type SyncEvent } from "$lib/data/lyrics-sync";
import { splitEvents, splitLyrics } from "./split-line";

const lyrics = "one two\n\nthree four five\nsix";

describe("splitLyrics", () => {
  it("splits at the chosen word and keeps blank rows", () => {
    expect(splitLyrics(lyrics, 1, 1)).toBe("one two\n\nthree\nfour five\nsix");
  });

  it("changes nothing when a half would be empty", () => {
    expect(splitLyrics(lyrics, 1, 0)).toBe(lyrics);
    expect(splitLyrics(lyrics, 2, 1)).toBe(lyrics);
  });
});

describe("splitEvents", () => {
  it("keeps every time, with the split line's on its first half", () => {
    const events: SyncEvent[] = [
      { kind: "line", lineIndex: 0, lineText: "one two", t: 1 },
      { kind: "line", lineIndex: 1, lineText: "three four five", t: 2 },
      { kind: "silence", t: 3 },
      { kind: "line", lineIndex: 2, lineText: "six", t: 4 },
    ];
    expect(splitEvents(events, 1, lyricLines(splitLyrics(lyrics, 1, 2)))).toEqual([
      { kind: "line", lineIndex: 0, lineText: "one two", t: 1 },
      { kind: "line", lineIndex: 1, lineText: "three four", t: 2 },
      { kind: "silence", t: 3 },
      { kind: "line", lineIndex: 3, lineText: "six", t: 4 },
    ]);
  });
});
