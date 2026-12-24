import { describe, expect, it } from "vitest";
import { SUGGESTED_CUES } from "$lib/data/party-cues";
import { cueWords, parseCues } from "./party-cues";

describe("parseCues", () => {
  it("reads one cue per line and drops the blank ones", () => {
    expect(parseCues("Dance!\n\n  Clap!  \n")).toEqual(["Dance!", "Clap!"]);
  });
});

describe("cueWords", () => {
  it("shows nothing while cues are off, even with words typed", () => {
    expect(cueWords({ on: false, words: ["Dance!"] })).toEqual([]);
  });

  it("suggests cues until some are typed", () => {
    expect(cueWords({ on: true, words: [] })).toEqual(SUGGESTED_CUES);
    expect(cueWords({ on: true, words: ["Dance!"] })).toEqual(["Dance!"]);
  });
});
