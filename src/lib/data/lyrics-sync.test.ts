import { describe, expect, it } from "vitest";
import {
  activeLineAt,
  hashLyrics,
  hasLineEvents,
  lyricLines,
  resolveSync,
  sungWindow,
  syncAfterEdit,
  type SyncEvent,
} from "./lyrics-sync";

describe("lyricLines", () => {
  it("drops blank lines and trims each one", () => {
    expect(lyricLines("  one \n\n two\n   \nthree")).toEqual(["one", "two", "three"]);
  });
});

describe("resolveSync", () => {
  const lines = ["Hello there", "General Kenobi"];

  it("trusts indices while the lyrics are unchanged", () => {
    const resolved = resolveSync(
      {
        lyricsHash: hashLyrics(lines),
        events: [
          { kind: "line", lineIndex: 1, lineText: "General Kenobi", t: 4 },
          { kind: "line", lineIndex: 0, lineText: "Hello there", t: 2 },
        ],
      },
      lines
    );
    expect(resolved).toEqual([
      { t: 2, lineIndex: 0 },
      { t: 4, lineIndex: 1 },
    ]);
  });

  it("re-aligns by text after a line is inserted above", () => {
    const edited = ["Intro", "Hello there!", "General Kenobi"];
    const resolved = resolveSync(
      {
        lyricsHash: hashLyrics(lines),
        events: [{ kind: "line", lineIndex: 0, lineText: "Hello there", t: 2 }],
      },
      edited
    );
    expect(resolved).toEqual([{ t: 2, lineIndex: 1 }]);
  });

  it("drops timings left behind by lines past the end of the lyrics", () => {
    const resolved = resolveSync(
      {
        lyricsHash: hashLyrics(lines),
        events: [
          { kind: "line", lineIndex: 1, lineText: "General Kenobi", t: 4 },
          { kind: "line", lineIndex: 2, lineText: "Long gone", t: 6 },
        ],
      },
      lines
    );
    expect(resolved).toEqual([{ t: 4, lineIndex: 1 }]);
  });
});

describe("syncAfterEdit", () => {
  const before = ["Rockin' around the Christmas tree", "At the Christmas party hop", "Mistletoe"];
  const sync = {
    lyricsHash: hashLyrics(before),
    events: before.map((lineText, lineIndex): SyncEvent => ({
      kind: "line",
      lineIndex,
      lineText,
      t: 10 + lineIndex * 5,
    })),
  };

  it("keeps every timing and leaves only the inserted line without one", () => {
    const after = [before[0], "Brand new line", before[1], before[2]];
    const edited = syncAfterEdit(sync, before, after);
    expect(edited.lyricsHash).toBe(hashLyrics(after));
    expect(edited.events).toEqual([
      { kind: "line", lineIndex: 0, lineText: before[0], t: 10 },
      { kind: "line", lineIndex: 2, lineText: before[1], t: 15 },
      { kind: "line", lineIndex: 3, lineText: before[2], t: 20 },
    ]);
  });

  it("keeps instrumental gaps and stays correct over several edits", () => {
    const withGap = { ...sync, events: [...sync.events, { kind: "silence", t: 30 } as const] };
    const split = [before[0], "At the Christmas", "party hop", before[2]];
    const splitAgain = [before[0], "At the", "Christmas", "party hop", before[2]];
    const edited = syncAfterEdit(syncAfterEdit(withGap, before, split), split, splitAgain);
    expect(resolveSync(edited, splitAgain)).toEqual([
      { t: 10, lineIndex: 0 },
      { t: 15, lineIndex: 1 },
      { t: 20, lineIndex: 4 },
      { t: 30, lineIndex: null },
    ]);
  });
});

describe("activeLineAt", () => {
  const events = [
    { t: 2, lineIndex: 0 },
    { t: 5, lineIndex: null },
    { t: 8, lineIndex: 1 },
  ];

  it("is dark before the first stamp and during a gap", () => {
    expect(activeLineAt(events, 1)).toBeNull();
    expect(activeLineAt(events, 6)).toBeNull();
  });

  it("lights the latest stamped line", () => {
    expect(activeLineAt(events, 3)).toBe(0);
    expect(activeLineAt(events, 9)).toBe(1);
  });
});

describe("hasLineEvents", () => {
  it("needs at least one line stamp", () => {
    expect(hasLineEvents([{ kind: "silence", t: 1 }])).toBe(false);
    expect(hasLineEvents(null)).toBe(false);
  });
});

const line = (t: number, lineIndex = 0): SyncEvent => ({
  kind: "line",
  lineIndex,
  lineText: `line ${lineIndex}`,
  t,
});
const silence = (t: number): SyncEvent => ({ kind: "silence", t });

describe("sungWindow", () => {
  it("is null when no line is stamped", () => {
    expect(sungWindow([])).toBeNull();
    expect(sungWindow([silence(10)])).toBeNull();
  });

  it("runs from just before the first line to the silence after the last", () => {
    expect(sungWindow([silence(3), line(40), line(45, 1), line(52, 2), silence(58)])).toEqual({
      from: 38,
      to: 59,
    });
  });

  it("holds the last line a few seconds when nothing follows it", () => {
    expect(sungWindow([line(40), line(50, 1)])).toEqual({ from: 38, to: 57 });
  });

  it("caps a late marker so the coda stays out", () => {
    expect(sungWindow([line(40), line(50, 1), silence(120)])).toEqual({ from: 38, to: 61 });
  });

  it("orders events by time, whatever order they were stored in", () => {
    expect(sungWindow([line(52, 2), line(40), silence(55)])).toEqual({ from: 38, to: 56 });
  });

  it("never starts before zero", () => {
    expect(sungWindow([line(0.5), silence(4)])?.from).toBe(0);
  });
});
