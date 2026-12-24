import { describe, expect, it } from "vitest";
import { hashLyrics } from "$lib/data/lyrics-sync";
import { emptyDraft, type Song } from "$lib/data/song";
import { endScreenMoment, transitionsOf } from "./mix-screens";
import type { PlacedClip } from "./mix-timeline";

const song: Song = {
  ...emptyDraft(),
  id: "a",
  lyrics: "one\ntwo",
  syncHash: hashLyrics(["one", "two"]),
  syncEvents: [
    { kind: "line", t: 10, lineIndex: 0, lineText: "one" },
    { kind: "line", t: 20, lineIndex: 1, lineText: "two" },
    { kind: "silence", t: 25 },
  ],
  createdAt: 0,
  updatedAt: 0,
  lastPlayedAt: null,
};

const clip: PlacedClip = {
  key: "a",
  youtubeId: "a",
  songLength: 60,
  start: 5,
  end: 45,
  gap: 0,
  fadeIn: 0,
  fadeOut: 0,
  volume: 1,
  at: 100,
  length: 40,
};

describe("endScreenMoment", () => {
  it("comes up as the last line ends, with its sound", () => {
    const { at, sound } = endScreenMoment(clip, song, { overLastSong: true, sound: "boing" }, 140);
    expect(at).toBe(120);
    expect(sound).toMatchObject({ sound: "boing", at: 120 });
  });

  it("waits for the end of the mix when it shouldn't cover the last song", () => {
    const finale = { overLastSong: false, sound: "none" } as const;
    expect(endScreenMoment(clip, song, finale, 142)).toEqual({ at: 142, sound: null });
  });

  it("waits for the end when the last song is sung right up to it, or has no sync", () => {
    const finale = { overLastSong: true, sound: "none" } as const;
    expect(endScreenMoment({ ...clip, end: 24, length: 19 }, song, finale, 119).at).toBe(119);
    expect(endScreenMoment(clip, { ...song, syncHash: null }, finale, 140).at).toBe(140);
  });
});

describe("transitionsOf", () => {
  it("opens on the setlist's opening, then follows each song's own", () => {
    const opening = { look: "disco", sound: "none" } as const;
    const transition = { look: "bells", sound: "none" } as const;
    const settings = { opening, transition };
    expect(transitionsOf([{ key: "a" }, { key: "b" }], settings)).toEqual([opening, transition]);
  });
});
