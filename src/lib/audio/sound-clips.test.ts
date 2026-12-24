import { describe, expect, it } from "vitest";
import { fullRecordingFor, longestSeconds } from "./sound-clips";

describe("fullRecordingFor", () => {
  it("takes the original only once a sound is stretched past its short cut", () => {
    expect(fullRecordingFor("ho-ho-ho", 3)).toBeNull();
    expect(fullRecordingFor("ho-ho-ho", 4)?.seconds).toBe(5);
  });

  it("has none for a sound that was already used whole", () => {
    expect(fullRecordingFor("boing", 4)).toBeNull();
    expect(longestSeconds("boing")).toBe(0.2);
  });
});
