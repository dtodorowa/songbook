import { describe, expect, it } from "vitest";
import { setlistTabFrom } from "./setlist-tabs";

describe("setlistTabFrom", () => {
  it("reads a known tab", () => {
    expect(setlistTabFrom("transitions")).toBe("transitions");
    expect(setlistTabFrom("start-screen")).toBe("start-screen");
    expect(setlistTabFrom("end-screen")).toBe("end-screen");
  });

  it("falls back to songs for a missing or unknown tab", () => {
    expect(setlistTabFrom(null)).toBe("songs");
    expect(setlistTabFrom("nope")).toBe("songs");
  });
});
