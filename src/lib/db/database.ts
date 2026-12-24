import Dexie, { type EntityTable } from "dexie";
import { DEFAULT_FINALE } from "$lib/data/finale";
import { DEFAULT_PARTY_CUES } from "$lib/data/party-cues";
import { DEFAULT_START_SCREEN } from "$lib/data/start-screen";
import type { Setlist } from "$lib/data/setlist";
import { DEFAULT_OPENING, DEFAULT_TRANSITION } from "$lib/data/transition";
import type { Song } from "$lib/data/song";

export const db = new Dexie("songbook") as Dexie & {
  songs: EntityTable<Song, "id">;
  setlists: EntityTable<Setlist, "id">;
};
db.version(1).stores({ songs: "id, title, artist, *categories, createdAt" });
db.version(2).stores({
  songs: "id, title, artist, *categories, createdAt",
  setlists: "id, updatedAt",
});
// Songs saved before the karaoke look and video settings existed get their defaults.
db.version(3)
  .stores({
    songs: "id, title, artist, *categories, createdAt",
    setlists: "id, updatedAt",
  })
  .upgrade((transaction) =>
    transaction
      .table("songs")
      .toCollection()
      .modify((song) => {
        song.karaokeLook ??= "auto";
        song.karaokeVideo ??= false;
      })
  );
// Setlists saved before songs could play a chosen part of themselves.
db.version(4)
  .stores({
    songs: "id, title, artist, *categories, createdAt",
    setlists: "id, updatedAt",
  })
  .upgrade((transaction) =>
    transaction
      .table("setlists")
      .toCollection()
      .modify((setlist) => {
        setlist.ranges ??= {};
      })
  );
// Setlists saved before the handover between songs could be chosen keep the whoosh.
db.version(5)
  .stores({
    songs: "id, title, artist, *categories, createdAt",
    setlists: "id, updatedAt",
  })
  .upgrade((transaction) =>
    transaction
      .table("setlists")
      .toCollection()
      .modify((setlist) => {
        setlist.transition ??= DEFAULT_TRANSITION;
        setlist.transitions ??= {};
      })
  );
// Setlists saved before a lobby and ending video could be chosen have neither.
db.version(6)
  .stores({
    songs: "id, title, artist, *categories, createdAt",
    setlists: "id, updatedAt",
  })
  .upgrade((transaction) =>
    transaction
      .table("setlists")
      .toCollection()
      .modify((setlist) => {
        setlist.lobby ??= null;
        setlist.ending ??= null;
      })
  );
// Setlists saved before the start of the night had a sound of its own open with the fanfare.
db.version(7)
  .stores({
    songs: "id, title, artist, *categories, createdAt",
    setlists: "id, updatedAt",
  })
  .upgrade((transaction) =>
    transaction
      .table("setlists")
      .toCollection()
      .modify((setlist) => {
        setlist.opening ??= DEFAULT_OPENING;
      })
  );
// Setlists saved before the end screen could be set up get the festive one.
db.version(8)
  .stores({
    songs: "id, title, artist, *categories, createdAt",
    setlists: "id, updatedAt",
  })
  .upgrade((transaction) =>
    transaction
      .table("setlists")
      .toCollection()
      .modify((setlist) => {
        setlist.finale ??= DEFAULT_FINALE;
      })
  );
// Songs saved before the karaoke font could be chosen follow the one for every song.
db.version(9)
  .stores({
    songs: "id, title, artist, *categories, createdAt",
    setlists: "id, updatedAt",
  })
  .upgrade((transaction) =>
    transaction
      .table("songs")
      .toCollection()
      .modify((song) => {
        song.karaokeFont ??= "default";
      })
  );
// Setlists saved before the start screen, party cues and end screen style could be picked.
db.version(10)
  .stores({
    songs: "id, title, artist, *categories, createdAt",
    setlists: "id, updatedAt",
  })
  .upgrade((transaction) =>
    transaction
      .table("setlists")
      .toCollection()
      .modify((setlist) => {
        setlist.startScreen ??= DEFAULT_START_SCREEN;
        setlist.partyCues ??= DEFAULT_PARTY_CUES;
        setlist.finale = { ...DEFAULT_FINALE, ...setlist.finale };
      })
  );
