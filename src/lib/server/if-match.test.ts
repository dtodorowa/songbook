import { describe, expect, it } from "vitest";
import { revisionFromIfMatch } from "./if-match";

describe("revisionFromIfMatch", () => {
  it("reads a bare or quoted revision", () => {
    expect(revisionFromIfMatch("12")).toBe(12);
    expect(revisionFromIfMatch('"0"')).toBe(0);
  });

  it("is null when there is no usable revision", () => {
    expect(revisionFromIfMatch(null)).toBeNull();
    expect(revisionFromIfMatch("")).toBeNull();
    expect(revisionFromIfMatch("*")).toBeNull();
    expect(revisionFromIfMatch("-1")).toBeNull();
  });
});
