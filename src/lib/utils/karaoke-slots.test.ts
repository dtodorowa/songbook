import { describe, expect, it } from "vitest";
import { karaokeSlots } from "./karaoke-slots";

const order = [0, 1, 2, 3, 4];

describe("karaokeSlots", () => {
  it("starts with the first line on top and the second waiting below", () => {
    expect(karaokeSlots(order, null)).toEqual({ slots: [0, 1], current: 0 });
  });

  it("lights the bottom line in place and refills the top with the line after", () => {
    expect(karaokeSlots(order, 1)).toEqual({ slots: [2, 1], current: 1 });
  });

  it("goes back to the top slot on the next line", () => {
    expect(karaokeSlots(order, 2)).toEqual({ slots: [2, 3], current: 0 });
  });

  it("leaves the other slot empty after the last line", () => {
    expect(karaokeSlots(order, 4)).toEqual({ slots: [4, null], current: 0 });
  });

  it("follows the order of the sung lines, not the raw indexes", () => {
    expect(karaokeSlots([3, 7, 9], 7)).toEqual({ slots: [9, 7], current: 1 });
  });

  it("falls back to the top when the anchor isn't a sung line", () => {
    expect(karaokeSlots([3, 7, 9], 5)).toEqual({ slots: [3, 7], current: 0 });
  });

  it("is empty with nothing to sing", () => {
    expect(karaokeSlots([], null)).toEqual({ slots: [null, null], current: 0 });
  });
});
