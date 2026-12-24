import { describe, expect, it } from "vitest";
import { libraryVideoIds } from "./offline-videos";

const backdrop = (youtubeId: string) => ({ youtubeId, label: "", volume: 35, start: 0, end: null });

describe("libraryVideoIds", () => {
  it("lists songs and backdrops, each once", () => {
    const songs = [{ youtubeId: "a" }, { youtubeId: "b" }];
    const setlists = [
      { lobby: backdrop("b"), ending: backdrop("c") },
      { lobby: null, ending: null },
    ];
    expect(libraryVideoIds(songs, setlists)).toEqual(["a", "b", "c"]);
  });
});
