import { describe, expect, it } from "vitest";
import type { SyncEvent } from "$lib/data/lyrics-sync";
import {
  chosenFirstLine,
  handoverBoxes,
  linesOfClip,
  MAX_ZOOM,
  rulerTicks,
  soundRows,
  wordsOnClip,
  zoomAt,
  zoomPosition,
  zoomToFit,
} from "./mix-view";

describe("zoom", () => {
  it("fits the whole timeline", () => {
    expect(zoomToFit(500, 1000)).toBe(2);
  });

  it("runs the slider from the whole timeline to the closest zoom and back", () => {
    expect(zoomAt(0, 2)).toBe(2);
    expect(zoomAt(1, 2)).toBeCloseTo(MAX_ZOOM);
    expect(zoomPosition(zoomAt(0.3, 2), 2)).toBeCloseTo(0.3);
  });
});

describe("handoverBoxes", () => {
  it("draws them to scale when there is room", () => {
    const [first, second] = handoverBoxes(
      [
        { at: 0, length: 3 },
        { at: 10, length: 3 },
      ],
      50
    );
    expect(first).toEqual({ left: 0, width: 150, showsName: true });
    expect(second.left).toBe(500);
  });

  it("nudges one along when it would cover the last", () => {
    const boxes = handoverBoxes(
      [
        { at: 0, length: 3 },
        { at: 6, length: 0 },
      ],
      1
    );
    expect(boxes.map(({ left }) => left)).toEqual([0, 34]);
  });
});

describe("rulerTicks", () => {
  it("spaces the ticks out as it zooms out", () => {
    expect(rulerTicks(0, 3, 100)).toEqual([0, 1, 2, 3]);
    expect(rulerTicks(50, 125, 2)).toEqual([60, 120]);
  });
});

describe("wordsOnClip", () => {
  const events: SyncEvent[] = [
    { kind: "line", lineIndex: 0, lineText: "before", t: 5 },
    { kind: "line", lineIndex: 1, lineText: "first", t: 12 },
    { kind: "silence", t: 14 },
    { kind: "line", lineIndex: 2, lineText: "second", t: 16 },
  ];

  it("places the lines inside the clip", () => {
    expect(wordsOnClip(events, { start: 10, end: 20 }, 20)).toEqual([
      { left: 40, width: 80, text: "first" },
      { left: 120, width: 80, text: "second" },
    ]);
  });

  it("drops lines too squeezed to read", () => {
    expect(wordsOnClip(events, { start: 10, end: 20 }, 5)).toEqual([]);
  });
});

describe("linesOfClip", () => {
  const events: SyncEvent[] = [
    { kind: "line", lineIndex: 0, lineText: "under way", t: 5 },
    { kind: "line", lineIndex: 1, lineText: "next", t: 12 },
    { kind: "line", lineIndex: 2, lineText: "after the end", t: 30 },
  ];
  const lines = linesOfClip(events, { start: 10, end: 20 });

  it("includes the line already being sung where the clip starts", () => {
    expect(lines).toEqual([
      { t: 10, text: "under way" },
      { t: 12, text: "next" },
    ]);
  });

  it("finds the line chosen to start on, or falls back to the first", () => {
    expect(chosenFirstLine(lines, undefined)?.text).toBe("under way");
    expect(chosenFirstLine(lines, 12)?.text).toBe("next");
    expect(chosenFirstLine(lines, 99)?.text).toBe("under way");
  });
});

describe("soundRows", () => {
  it("stacks sounds that overlap and reuses a row once it is free", () => {
    const sounds = [
      { at: 12, length: 3 },
      { at: 10, length: 5 },
      { at: 15, length: 2 },
    ];
    expect(soundRows(sounds, 100)).toEqual([1, 0, 0]);
  });

  it("leaves room for a name that doesn't fit inside", () => {
    const sounds = [
      { at: 10, length: 0.2 },
      { at: 10.5, length: 0.2 },
    ];
    expect(soundRows(sounds, 100)).toEqual([0, 1]);
  });
});
