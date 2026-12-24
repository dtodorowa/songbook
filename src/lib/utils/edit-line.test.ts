import { describe, expect, it } from "vitest";
import type { SyncEvent } from "$lib/data/lyrics-sync";
import {
  eventsWithLineAfter,
  eventsWithoutLine,
  isTogether,
  replaceLine,
  rewordEvents,
  withTogether,
} from "./edit-line";

const lyrics = "one\n\ntwo\nthree";

const events: SyncEvent[] = [
  { kind: "line", lineIndex: 0, lineText: "one", t: 1 },
  { kind: "line", lineIndex: 1, lineText: "two", t: 2 },
  { kind: "silence", t: 3 },
  { kind: "line", lineIndex: 2, lineText: "three", t: 4 },
];

describe("replaceLine", () => {
  it("rewords a line and keeps blank rows", () => {
    expect(replaceLine(lyrics, 1, () => ["deux"])).toBe("one\n\ndeux\nthree");
  });

  it("adds a line below", () => {
    expect(replaceLine(lyrics, 0, (row) => [row, "new"])).toBe("one\nnew\n\ntwo\nthree");
  });

  it("drops a line when nothing replaces it", () => {
    expect(replaceLine(lyrics, 1, () => [])).toBe("one\n\nthree");
  });
});

describe("rewordEvents", () => {
  it("changes only that line's text, never a time", () => {
    const reworded = rewordEvents(events, 1, "deux");
    expect(reworded[1]).toEqual({ kind: "line", lineIndex: 1, lineText: "deux", t: 2 });
    expect(reworded.map((event) => event.t)).toEqual([1, 2, 3, 4]);
  });
});

describe("eventsWithLineAfter", () => {
  it("leaves the new line untimed and every other line on its own time", () => {
    expect(eventsWithLineAfter(events, 0)).toEqual([
      { kind: "line", lineIndex: 0, lineText: "one", t: 1 },
      { kind: "line", lineIndex: 2, lineText: "two", t: 2 },
      { kind: "silence", t: 3 },
      { kind: "line", lineIndex: 3, lineText: "three", t: 4 },
    ]);
  });
});

describe("withTogether", () => {
  it("marks one line and leaves nothing behind when unmarked", () => {
    const marked = withTogether(events, 1, true);
    expect(marked.map((_, index) => isTogether(marked, index))).toEqual([
      false,
      true,
      false,
      false,
    ]);
    expect(withTogether(marked, 1, false)).toEqual(events);
  });

  it("goes when the line it was sung over is removed", () => {
    expect(isTogether(eventsWithoutLine(withTogether(events, 1, true), 0), 0)).toBe(false);
  });

  it("stays when another voice of the same group is removed", () => {
    const three = withTogether(withTogether(events, 1, true), 2, true);
    expect(isTogether(eventsWithoutLine(three, 1), 1)).toBe(true);
  });
});

describe("eventsWithoutLine", () => {
  it("keeps every other line on its own time", () => {
    expect(eventsWithoutLine(events, 1)).toEqual([
      { kind: "line", lineIndex: 0, lineText: "one", t: 1 },
      { kind: "silence", t: 3 },
      { kind: "line", lineIndex: 1, lineText: "three", t: 4 },
    ]);
  });
});
