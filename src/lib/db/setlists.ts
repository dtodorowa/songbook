import type { Setlist } from "$lib/data/setlist";
import { libraryFile } from "$lib/stores/libraryFile.svelte";
import { db } from "./database";

/** The cache key every load that reads setlists declares, and every write invalidates. */
export const SETLISTS_DEPENDENCY = "songbook:setlists";

export function listSetlists(): Promise<Setlist[]> {
  return db.setlists.toArray();
}

export async function createSetlist(title: string): Promise<string> {
  const now = Date.now();
  const id = crypto.randomUUID();
  await db.setlists.add({ id, title, songIds: [], createdAt: now, updatedAt: now });
  libraryFile.save();
  return id;
}

export async function renameSetlist(id: string, title: string): Promise<void> {
  await db.setlists.update(id, { title, updatedAt: Date.now() });
  libraryFile.save();
}

export async function saveSetlistSongs(id: string, songIds: string[]): Promise<void> {
  await db.setlists.update(id, { songIds, updatedAt: Date.now() });
  libraryFile.save();
}

export async function deleteSetlist(id: string): Promise<void> {
  await db.setlists.delete(id);
  libraryFile.save();
}

/** Restore a backup. Setlists with the same id are replaced; everything else stays. */
export async function importSetlists(setlists: Setlist[]): Promise<void> {
  await db.setlists.bulkPut(setlists);
  libraryFile.save();
}
