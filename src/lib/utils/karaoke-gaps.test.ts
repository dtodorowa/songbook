import { describe, expect, it } from "vitest";
import type { ResolvedEvent } from "$lib/data/lyrics-sync";
import {
  eventsFrom,
  eventsFromLine,
  eventsUntil,
  holdThroughLead,
  withoutBreaths,
} from "./karaoke-gaps";

const line = (lineIndex: number, t: number): ResolvedEvent => ({ lineIndex, t });
const silence = (t: number): ResolvedEvent => ({ lineIndex: null, t });

describe("withoutBreaths", () => {
  it("drops a short gap and keeps a long one", () => {
    const events = [line(0, 1), silence(3), line(1, 5), silence(7), line(2, 12)];
    expect(withoutBreaths(events)).toEqual([line(0, 1), line(1, 5), silence(7), line(2, 12)]);
  });

  it("keeps the silence before the first line and after the last", () => {
    const events = [silence(0), line(0, 2), silence(4)];
    expect(withoutBreaths(events)).toEqual(events);
  });
});

describe("eventsFrom", () => {
  it("drops what was sung before the part", () => {
    const events = [line(0, 1), silence(3), line(1, 9)];
    expect(eventsFrom(events, 5)).toEqual([line(1, 9)]);
    expect(eventsFrom(events, 0)).toEqual(events);
  });

  it("starts a line already under way with the part", () => {
    expect(eventsFrom([line(0, 1), line(1, 4), line(2, 9)], 5)).toEqual([line(1, 5), line(2, 9)]);
  });

  it("skips a line that is over as soon as the part starts", () => {
    expect(eventsFrom([line(0, 30), line(1, 36.63)], 36.6)).toEqual([line(1, 36.63)]);
  });
});

describe("eventsFromLine", () => {
  const events = [line(5, 36.63), line(6, 40.69), line(7, 45.39)];

  it("skips the tail of a line, and has the chosen one up at once when it's close", () => {
    expect(eventsFromLine(events, { at: 40.69, partStart: 39.805 })).toEqual([
      line(6, 39.805),
      line(7, 45.39),
    ]);
  });

  it("leaves silence to count down through when the chosen line is further in", () => {
    expect(eventsFromLine(events, { at: 45.39, partStart: 36 })).toEqual([
      silence(36),
      line(7, 45.39),
    ]);
  });

  it("changes nothing once the part is trimmed past the chosen line", () => {
    expect(eventsFromLine(events, { at: 40.69, partStart: 42 })).toEqual(events);
  });
});

describe("eventsUntil", () => {
  it("drops the lines after the cut, and one that only just starts before it", () => {
    const events = [line(0, 94.4), line(1, 96.65), line(2, 99)];
    expect(eventsUntil(events, 96.6)).toEqual([line(0, 94.4)]);
    expect(eventsUntil(events, 96.8)).toEqual([line(0, 94.4)]);
    expect(eventsUntil(events, 98)).toEqual([line(0, 94.4), line(1, 96.65)]);
  });

  it("keeps everything in a part with no end", () => {
    expect(eventsUntil([line(0, 1), silence(5)], Infinity)).toEqual([line(0, 1), silence(5)]);
  });
});

describe("holdThroughLead", () => {
  it("puts silences back by the lead and leaves lines alone", () => {
    expect(holdThroughLead([line(0, 1), silence(3), line(1, 5)], 0.5)).toEqual([
      line(0, 1),
      silence(3.5),
      line(1, 5),
    ]);
  });

  it("drops a silence the next line would light before", () => {
    expect(holdThroughLead([line(0, 1), silence(3), line(1, 3.4)], 0.5)).toEqual([
      line(0, 1),
      line(1, 3.4),
    ]);
  });
});
