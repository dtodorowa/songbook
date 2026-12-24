import { describe, expect, it } from "vitest";
import { lookForSong, nextLook, resolveLooks } from "./karaoke-look";

describe("resolveLooks", () => {
  it("rotates auto songs so neighbours differ", () => {
    expect(resolveLooks(["auto", "auto", "auto", "auto"])).toEqual([
      "midnight",
      "velvet",
      "pine",
      "midnight",
    ]);
  });

  it("keeps chosen palettes and steps auto songs around them", () => {
    const looks = resolveLooks(["auto", "midnight", "auto", "velvet"]);
    expect(looks[1]).toBe("midnight");
    expect(looks[3]).toBe("velvet");
    for (let index = 1; index < looks.length; index++) {
      expect(looks[index]).not.toBe(looks[index - 1]);
    }
  });

  it("carries a colour over to auto songs only", () => {
    const looks = resolveLooks(["pine", "auto", "auto", "velvet"], [true, true, false, true]);
    expect(looks.slice(0, 2)).toEqual(["pine", "pine"]);
    expect(looks[2]).toBe("midnight");
    expect(looks[3]).toBe("velvet");
  });

  it("lets two chosen palettes in a row match", () => {
    expect(resolveLooks(["pine", "pine"])).toEqual(["pine", "pine"]);
  });
});

describe("lookForSong", () => {
  it("is stable for a song left on auto", () => {
    expect(lookForSong("song-1", "auto")).toBe(lookForSong("song-1", "auto"));
  });

  it("uses the chosen palette", () => {
    expect(lookForSong("song-1", "velvet")).toBe("velvet");
  });
});

describe("nextLook", () => {
  it("cycles through auto and every palette", () => {
    expect(nextLook("auto")).toBe("midnight");
    expect(nextLook("pine")).toBe("auto");
  });
});
