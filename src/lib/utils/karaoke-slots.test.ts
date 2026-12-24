import { describe, expect, it } from "vitest";
import { karaokeSlots, lineSlots, openingSlot, phraseStarts } from "./karaoke-slots";

const alone = (...lines: number[]) => lines.map((line) => [line]);
const none = new Set<number>();
const plain = lineSlots(alone(0, 1, 2, 3, 4), none);

describe("phraseStarts", () => {
  it("finds the opening line and the ones after a gap", () => {
    const events = [0, 1, null, 2, 3].map((lineIndex, t) => ({ t, lineIndex }));
    expect([...phraseStarts(events)]).toEqual([0, 2]);
  });
});

describe("openingSlot", () => {
  it("takes the slot the last line leaves free when the singing carries on within a breath", () => {
    expect(openingSlot(0, 2)).toBe(1);
    expect(openingSlot(1, 0.5)).toBe(0);
  });

  it("starts at the top after a wait, so the second line shows below it", () => {
    expect(openingSlot(0, 10)).toBe(0);
    expect(openingSlot(1, 10)).toBe(0);
    const slots = lineSlots(alone(16, 17), none, { lineIndex: 16, slot: openingSlot(0, 10) });
    expect(karaokeSlots(slots, 16)).toEqual({ slots: [16, 17], current: 0 });
  });
});

describe("lineSlots", () => {
  it("sings an opening line where it already waits, and alternates from there", () => {
    const slots = lineSlots(alone(0, 1, 2, 3), new Set([0]), { lineIndex: 1, slot: 0 });
    expect([...slots.values()]).toEqual([0, 0, 1, 0]);
  });

  it("alternates top and bottom", () => {
    expect([...plain.values()]).toEqual([0, 1, 0, 1, 0]);
  });

  it("starts over at the top after a gap", () => {
    expect([...lineSlots(alone(0, 1, 2, 3), new Set([0, 1])).values()]).toEqual([0, 0, 1, 0]);
  });

  it("puts every joining voice below, wherever the alternation had got to", () => {
    expect([...lineSlots([[0], [1, 2], [3]], none).values()]).toEqual([0, 0, 1, 0]);
    expect([...lineSlots([[0, 1, 2], [3]], none).values()]).toEqual([0, 1, 1, 0]);
  });
});

describe("karaokeSlots", () => {
  it("starts with the first line on top and the second waiting below", () => {
    expect(karaokeSlots(plain, null)).toEqual({ slots: [0, 1], current: 0 });
  });

  it("lights the bottom line in place and refills the top with the line after", () => {
    expect(karaokeSlots(plain, 1)).toEqual({ slots: [2, 1], current: 1 });
  });

  it("goes back to the top slot on the next line", () => {
    expect(karaokeSlots(plain, 2)).toEqual({ slots: [2, 3], current: 0 });
  });

  it("leaves the other slot empty after the last line", () => {
    expect(karaokeSlots(plain, 4)).toEqual({ slots: [4, null], current: 0 });
  });

  it("follows the order of the sung lines, not the raw indexes", () => {
    expect(karaokeSlots(lineSlots(alone(3, 7, 9), none), 7)).toEqual({
      slots: [9, 7],
      current: 1,
    });
  });

  it("counts down to the top line, with the one after it below", () => {
    const slots = lineSlots(alone(0, 1, 2), new Set([0, 1]));
    expect(karaokeSlots(slots, 1)).toEqual({ slots: [1, 2], current: 0 });
  });

  it("leaves the top empty while counting down to the bottom line", () => {
    const slots = lineSlots(alone(0, 1, 2), none, { lineIndex: 0, slot: 1 });
    expect(karaokeSlots(slots, 0, { countingDown: true }).slots).toEqual([null, 0]);
    expect(karaokeSlots(slots, 0).slots).toEqual([1, 0]);
  });

  it("shows nothing waiting before a break, so the next line never has to move", () => {
    const startsOver = new Set([0, 1]);
    const slots = lineSlots(alone(0, 1, 2), startsOver);
    expect(karaokeSlots(slots, 0, { startsOver })).toEqual({ slots: [0, null], current: 0 });
  });

  it("brings a second voice in below the first", () => {
    const slots = lineSlots([[0], [1, 2], [3]], none);
    expect(karaokeSlots(slots, 1, { litLines: [1] })).toEqual({ slots: [1, 2], current: 0 });
    expect(karaokeSlots(slots, 2, { litLines: [1, 2] })).toEqual({ slots: [1, 2], current: 1 });
  });

  it("shows the latest two of three voices, the newest still below", () => {
    const slots = lineSlots([[0, 1, 2], [3]], none);
    expect(karaokeSlots(slots, 2, { litLines: [0, 1, 2] })).toEqual({ slots: [1, 2], current: 1 });
  });

  it("falls back to the top when the anchor isn't a sung line", () => {
    expect(karaokeSlots(lineSlots(alone(3, 7, 9), none), 5)).toEqual({
      slots: [3, 7],
      current: 0,
    });
  });

  it("is empty with nothing to sing", () => {
    expect(karaokeSlots(new Map(), null)).toEqual({ slots: [null, null], current: 0 });
  });
});
