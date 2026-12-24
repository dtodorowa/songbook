import { describe, expect, it } from "vitest";
import type { Setlist } from "$lib/data/setlist";
import { DEFAULT_FINALE } from "$lib/data/finale";
import { DEFAULT_PARTY_CUES } from "$lib/data/party-cues";
import { DEFAULT_START_SCREEN } from "$lib/data/start-screen";
import { DEFAULT_OPENING, DEFAULT_TRANSITION } from "$lib/data/transition";
import { emptyDraft, type Song } from "$lib/data/song";
import { buildBackup, parseBackup } from "./backup";

const song: Song = {
  ...emptyDraft(),
  id: "a",
  title: "Jolene",
  youtubeId: "dQw4w9WgXcQ",
  syncEvents: [{ kind: "silence", t: 1 }],
  syncHash: "abc",
  createdAt: 1,
  updatedAt: 2,
  lastPlayedAt: null,
};

const setlist: Setlist = {
  id: "s",
  title: "Christmas",
  songIds: ["a"],
  ranges: { a: { kind: "custom", start: 12, end: null } },
  transition: DEFAULT_TRANSITION,
  transitions: {},
  opening: DEFAULT_OPENING,
  startScreen: DEFAULT_START_SCREEN,
  partyCues: DEFAULT_PARTY_CUES,
  finale: DEFAULT_FINALE,
  lobby: { youtubeId: "lobbyVideo1", label: "Fireplace" },
  ending: null,
  createdAt: 1,
  updatedAt: 2,
};

describe("parseBackup", () => {
  it("round-trips a backup", () => {
    const parsed = parseBackup(JSON.stringify(buildBackup([song], [setlist], 5)));
    expect(parsed).toEqual({ ok: true, songs: [song], setlists: [setlist] });
  });

  it("remembers which lines are sung over the one above", () => {
    const second = { kind: "line", lineIndex: 1, lineText: "ooh", t: 3, together: true } as const;
    const parsed = parseBackup(
      JSON.stringify(buildBackup([{ ...song, syncEvents: [second] }], [], 5))
    );
    expect(parsed.ok && parsed.songs[0].syncEvents).toEqual([second]);
  });

  it("fills in fields an older backup doesn't have", () => {
    const old = {
      app: "songbook",
      version: 1,
      exportedAt: 5,
      songs: [{ id: "a", title: "Jolene", youtubeId: "x", createdAt: 1, updatedAt: 1 }],
    };
    const parsed = parseBackup(JSON.stringify(old));
    expect(parsed.ok && parsed.songs[0].categories).toEqual([]);
    expect(parsed.ok && parsed.setlists).toEqual([]);
  });

  it("puts a song back on the shared karaoke font when its own is missing or gone", () => {
    const { karaokeFont: _, ...withoutFont } = song;
    const songs = [withoutFont, { ...song, karaokeFont: "comic-sans" }];
    const parsed = parseBackup(JSON.stringify({ ...buildBackup([], [], 5), songs }));
    expect(parsed.ok && parsed.songs.map((each) => each.karaokeFont)).toEqual([
      "default",
      "default",
    ]);
  });

  it("explains a file that isn't a backup", () => {
    expect(parseBackup("nope")).toEqual({ ok: false, error: "That file isn't valid JSON." });
    expect(parseBackup("{}")).toEqual({ ok: false, error: "That file isn't a songbook backup." });
  });

  it("gives a setlist from before the start and end screens their defaults", () => {
    const { startScreen: _start, partyCues: _cues, finale, ...rest } = setlist;
    const { style: _style, note: _note, ...oldFinale } = finale;
    const old = { ...buildBackup([], [], 5), setlists: [{ ...rest, finale: oldFinale }] };
    const parsed = parseBackup(JSON.stringify(old));
    expect(parsed.ok && parsed.setlists).toEqual([setlist]);
  });
});
