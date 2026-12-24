import { describe, expect, it } from "vitest";
import { parseVideoLengths } from "./video-length";

describe("parseVideoLengths", () => {
  it("reads lengths back and drops anything else", () => {
    expect(parseVideoLengths('{"a":243,"b":0,"c":"12","d":null}')).toEqual({ a: 243 });
  });

  it("starts empty when nothing usable is stored", () => {
    expect(parseVideoLengths(null)).toEqual({});
    expect(parseVideoLengths("null")).toEqual({});
    expect(parseVideoLengths("{broken")).toEqual({});
  });
});
