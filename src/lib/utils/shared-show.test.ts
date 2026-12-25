import { describe, expect, it } from "vitest";
import { DEFAULT_FINALE } from "$lib/data/finale";
import { DEFAULT_PARTY_CUES } from "$lib/data/party-cues";
import type { Setlist } from "$lib/data/setlist";
import { emptyDraft, type Song } from "$lib/data/song";
import { DEFAULT_START_SCREEN } from "$lib/data/start-screen";
import { DEFAULT_OPENING, DEFAULT_TRANSITION } from "$lib/data/transition";
import { buildBackup, parseBackup } from "./backup";
import { isGuestRoute, sharedShowFrom, sharePath } from "./shared-show";

function song(id: string, changes: Partial<Song> = {}): Song {
  return {
    ...emptyDraft(),
    id,
    title: id,
    syncEvents: [],
    syncHash: null,
    createdAt: 0,
    updatedAt: 0,
    lastPlayedAt: null,
    ...changes,
  };
}

const setlist: Setlist = {
  id: "xmas",
  title: "Xmas",
  songIds: ["a", "a#again", "b"],
  ranges: {},
  transition: DEFAULT_TRANSITION,
  transitions: {},
  opening: DEFAULT_OPENING,
  startScreen: DEFAULT_START_SCREEN,
  partyCues: DEFAULT_PARTY_CUES,
  finale: DEFAULT_FINALE,
  lobby: null,
  ending: null,
  mix: { clips: {}, sounds: [], rangesBefore: {} },
  christmas: true,
  shared: { font: "retro" },
  createdAt: 0,
  updatedAt: 0,
};

const library = {
  songs: [
    song("a", { notes: "private", chords: "Am", lastPlayedAt: 5 }),
    song("b", { karaokeFont: "poster" }),
    song("secret"),
  ],
  setlists: [setlist, { ...setlist, id: "private", shared: null }],
};

describe("sharedShowFrom", () => {
  it("gives nothing for a setlist that isn't shared or isn't there", () => {
    expect(sharedShowFrom(library, "private")).toBeNull();
    expect(sharedShowFrom(library, "missing")).toBeNull();
  });

  it("gives only the setlist's own songs, once each", () => {
    expect(sharedShowFrom(library, "xmas")?.songs.map((each) => each.id)).toEqual(["a", "b"]);
  });

  it("leaves out your notes and the mix", () => {
    const show = sharedShowFrom(library, "xmas");
    expect(show?.songs[0]).toMatchObject({ notes: "", chords: "", lastPlayedAt: null });
    expect(show?.setlist.mix).toBeNull();
  });

  it("sets songs without a font of their own in the one you use for every song", () => {
    const fonts = sharedShowFrom(library, "xmas")?.songs.map((each) => each.karaokeFont);
    expect(fonts).toEqual(["retro", "poster"]);
  });

  it("still works once the library has been saved and read back", () => {
    const parsed = parseBackup(JSON.stringify(buildBackup(library.songs, library.setlists, 1)));
    expect(parsed.ok && sharedShowFrom(parsed, "xmas")?.setlist.christmas).toBe(true);
    expect(parsed.ok && sharedShowFrom(parsed, "private")).toBeNull();
  });
});

describe("isGuestRoute", () => {
  it("is only the shared page", () => {
    expect(isGuestRoute("/share/[id]")).toBe(true);
    expect(isGuestRoute("/setlists/[id]")).toBe(false);
    expect(isGuestRoute(null)).toBe(false);
    expect(sharePath("xmas")).toBe("/share/xmas");
  });
});
