import Dexie, { type EntityTable } from "dexie";
import type { Setlist } from "$lib/data/setlist";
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
