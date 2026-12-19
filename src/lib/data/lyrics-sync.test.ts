import { describe, expect, it } from "vitest";
import {
  activeLineAt,
  hashLyrics,
  hasLineEvents,
  lyricLines,
  resolveSync,
  sungWindow,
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
    expect(resolved).toEqual({
      events: [
        { t: 2, lineIndex: 0 },
        { t: 4, lineIndex: 1 },
      ],
      stale: 0,
    });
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
    expect(resolved.events).toEqual([{ t: 2, lineIndex: 1 }]);
  });

  it("counts a line that no longer exists as stale", () => {
    const resolved = resolveSync(
      {
        lyricsHash: hashLyrics(lines),
        events: [{ kind: "line", lineIndex: 0, lineText: "Hello there", t: 2 }],
      },
      ["Something else"]
    );
    expect(resolved).toEqual({ events: [{ t: 2, lineIndex: null }], stale: 1 });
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
