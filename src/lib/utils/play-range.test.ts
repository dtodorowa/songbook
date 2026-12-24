import { describe, expect, it } from "vitest";
import { hashLyrics, type SyncEvent } from "$lib/data/lyrics-sync";
import {
  firstLineFrom,
  inSpan,
  lastLineUntil,
  lineSpan,
  nudgeTime,
  previewClip,
  spanBetween,
  sungLines,
  vibeClip,
} from "./play-range";

const LYRICS = ["verse", "chorus", "outro"];

const line = (lineIndex: number, t: number): SyncEvent => ({
  kind: "line",
  lineIndex,
  lineText: LYRICS[lineIndex],
  t,
});

function synced(syncEvents: SyncEvent[]) {
  return { lyrics: LYRICS.join("\n"), syncEvents, syncHash: hashLyrics(LYRICS) };
}

describe("sungLines", () => {
  it("lists a repeated line every time it's sung, each ending where the next begins", () => {
    const lines = sungLines(synced([line(0, 10), line(1, 14.5), line(0, 18), line(1, 22)]));
    expect(lines.map(({ text, from }) => [text, from])).toEqual([
      ["verse", 10],
      ["chorus", 14.5],
      ["verse", 18],
      ["chorus", 22],
    ]);
    expect(lines[0].to).toBe(14.5);
    expect(lines[3].to).toBe(29);
  });

  it("lets a line ring out into an instrumental gap", () => {
    const lines = sungLines(synced([line(0, 10), { kind: "silence", t: 13 }, line(1, 30)]));
    expect(lines[0].to).toBe(14);
  });

  it("doesn't hold a line through a long gap nobody marked", () => {
    expect(sungLines(synced([line(0, 10), line(1, 60)]))[0].to).toBe(21);
  });

  it("keeps a line going while another voice joins it", () => {
    const second: SyncEvent = {
      kind: "line",
      lineIndex: 1,
      lineText: "chorus",
      t: 12,
      together: true,
    };
    const lines = sungLines(synced([line(0, 10), second, line(2, 15)]));
    expect(lines.map(({ to }) => to).slice(0, 2)).toEqual([15, 15]);
  });

  it("is empty for a song that isn't synced", () => {
    expect(sungLines({ lyrics: "verse", syncEvents: [], syncHash: null })).toEqual([]);
  });
});

describe("the line at each edge", () => {
  const lines = sungLines(synced([line(0, 10), line(1, 14), line(2, 18)]));

  it("finds the line that was picked", () => {
    lines.forEach((picked, index) => {
      expect(firstLineFrom(lines, picked.from)).toBe(index);
      expect(lastLineUntil(lines, picked.to)).toBe(index);
    });
  });

  it("stays on that line through small nudges", () => {
    expect(firstLineFrom(lines, 13)).toBe(1);
    expect(firstLineFrom(lines, 14.3)).toBe(1);
    expect(lastLineUntil(lines, 18.3)).toBe(1);
  });

  it("knows when no line is left", () => {
    expect(firstLineFrom(lines, 60)).toBe(-1);
    expect(lastLineUntil(lines, 5)).toBe(-1);
    expect(lastLineUntil(lines, null)).toBe(2);
  });
});

describe("lineSpan", () => {
  const lines = sungLines(synced([line(0, 10), line(1, 14), line(2, 18)]));

  it("covers the lines a part plays", () => {
    const span = lineSpan(lines, { from: 14, to: lines[2].to });
    expect(span).toEqual({ first: 1, last: 2 });
    expect([0, 1, 2].map((index) => inSpan(span, index))).toEqual([false, true, true]);
  });

  it("covers every line of a whole song, and none past the last", () => {
    expect(lineSpan(lines, { from: 0, to: null })).toEqual({ first: 0, last: 2 });
    expect(lineSpan(lines, { from: 60, to: 90 })).toBeNull();
    expect(inSpan(null, 0)).toBe(false);
  });

  it("runs between two taps in either order", () => {
    expect(spanBetween(1, 2)).toEqual({ first: 1, last: 2 });
    expect(spanBetween(2, 0)).toEqual({ first: 0, last: 2 });
  });
});

describe("nudgeTime", () => {
  it("steps in clean tenths and stops at zero", () => {
    expect(nudgeTime(0.2, 0.1)).toBe(0.3);
    expect(nudgeTime(0, -0.1)).toBe(0);
  });
});

describe("previewClip", () => {
  it("plays into the start and up to the end", () => {
    expect(previewClip("start", { start: 12.5, end: 60 })).toEqual({ from: 12.5, to: 17.5 });
    expect(previewClip("end", { start: 12.5, end: 60 })).toEqual({ from: 55, to: 60 });
    expect(previewClip("end", { start: 12.5, end: null })).toBeNull();
  });
});

describe("vibeClip", () => {
  it("takes 20 seconds from the middle of the part", () => {
    expect(vibeClip({ from: 60, to: 180 }, 0)).toEqual({ from: 110, to: 130 });
  });

  it("plays all of a part shorter than that", () => {
    expect(vibeClip({ from: 60, to: 72 }, 0)).toEqual({ from: 60, to: 72 });
  });

  it("waits for the duration when the part plays to the end of the video", () => {
    expect(vibeClip({ from: 8, to: null }, 0)).toBeNull();
    expect(vibeClip({ from: 8, to: null }, 248)).toEqual({ from: 118, to: 138 });
  });
});
