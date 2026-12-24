import { describe, expect, it } from "vitest";
import { DEFAULT_FINALE } from "$lib/data/finale";
import { DEFAULT_PARTY_CUES } from "$lib/data/party-cues";
import { DEFAULT_START_SCREEN } from "$lib/data/start-screen";
import { DEFAULT_OPENING, DEFAULT_TRANSITION } from "$lib/data/transition";
import type { Setlist } from "$lib/data/setlist";
import { emptyDraft, type Song } from "$lib/data/song";
import { mergeLibraries, startupPlan } from "./library-sync";

function song(id: string, updatedAt: number, title = id): Song {
  return {
    ...emptyDraft(),
    id,
    title,
    syncEvents: [],
    syncHash: null,
    createdAt: 0,
    updatedAt,
    lastPlayedAt: null,
  };
}

function setlist(id: string, updatedAt: number): Setlist {
  return {
    id,
    title: id,
    songIds: [],
    ranges: {},
    transition: DEFAULT_TRANSITION,
    transitions: {},
    opening: DEFAULT_OPENING,
    startScreen: DEFAULT_START_SCREEN,
    partyCues: DEFAULT_PARTY_CUES,
    finale: DEFAULT_FINALE,
    lobby: null,
    ending: null,
    createdAt: 0,
    updatedAt,
  };
}

describe("startupPlan", () => {
  it("seeds the file when there isn't one", () => {
    expect(startupPlan({ fileExists: false, linked: true, unsaved: false })).toBe("seed-file");
  });

  it("takes the file as is once this browser follows it", () => {
    expect(startupPlan({ fileExists: true, linked: true, unsaved: false })).toBe("adopt-file");
  });

  it("merges in a browser that has never met the file", () => {
    expect(startupPlan({ fileExists: true, linked: false, unsaved: false })).toBe("merge");
  });

  it("merges after a save that never reached the file", () => {
    expect(startupPlan({ fileExists: true, linked: true, unsaved: true })).toBe("merge");
  });
});

describe("mergeLibraries", () => {
  it("keeps songs that only one side has", () => {
    const merged = mergeLibraries(
      { songs: [song("a", 1)], setlists: [] },
      { songs: [song("b", 1)], setlists: [setlist("s", 1)] }
    );
    expect(merged.songs.map((item) => item.id).sort()).toEqual(["a", "b"]);
    expect(merged.setlists.map((item) => item.id)).toEqual(["s"]);
  });

  it("takes the later edit of a song both sides have", () => {
    const newerInFile = mergeLibraries(
      { songs: [song("a", 1, "old")], setlists: [] },
      { songs: [song("a", 2, "new")], setlists: [] }
    );
    expect(newerInFile.songs[0].title).toBe("new");

    const newerHere = mergeLibraries(
      { songs: [song("a", 3, "mine")], setlists: [] },
      { songs: [song("a", 2, "file")], setlists: [] }
    );
    expect(newerHere.songs[0].title).toBe("mine");
  });
});
