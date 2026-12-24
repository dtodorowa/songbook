import { describe, expect, it } from "vitest";
import { parseByteRange } from "./byte-range";

describe("parseByteRange", () => {
  it.each([
    ["bytes=0-", { start: 0, end: 99 }],
    ["bytes=10-19", { start: 10, end: 19 }],
    ["bytes=90-500", { start: 90, end: 99 }],
    ["bytes=-10", { start: 90, end: 99 }],
    ["bytes=-500", { start: 0, end: 99 }],
  ])("reads %s", (header, range) => {
    expect(parseByteRange(header, 100)).toEqual(range);
  });

  it.each([undefined, "bytes=-", "bytes=0-1,5-6", "lines=1-2"])(
    "sends the whole file for %s",
    (header) => {
      expect(parseByteRange(header, 100)).toBeNull();
    }
  );

  it.each(["bytes=100-", "bytes=20-10", "bytes=-0"])("refuses %s", (header) => {
    expect(parseByteRange(header, 100)).toBe("unsatisfiable");
  });
});
