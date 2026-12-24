import { describe, expect, it } from "vitest";
import { videoFileName } from "./video-file-name";

describe("videoFileName", () => {
  it.each([
    ["Xmas Karaoke at Juliana", "Xmas Karaoke at Juliana.mp4"],
    ['AC/DC: "Live"?', "AC DC Live.mp4"],
    ["  ", "Karaoke.mp4"],
  ])("names %s", (title, fileName) => {
    expect(videoFileName(title)).toBe(fileName);
  });
});
