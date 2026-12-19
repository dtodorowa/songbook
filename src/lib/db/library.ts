import type { Library } from "$lib/utils/library-sync";
import { db } from "./database";

export async function readLibrary(): Promise<Library> {
  const [songs, setlists] = await Promise.all([db.songs.toArray(), db.setlists.toArray()]);
  return { songs, setlists };
}

/** Swap this browser's whole library for another, in one transaction. */
export async function replaceLibrary(library: Library): Promise<void> {
  await db.transaction("rw", db.songs, db.setlists, async () => {
    await Promise.all([db.songs.clear(), db.setlists.clear()]);
    await Promise.all([db.songs.bulkPut(library.songs), db.setlists.bulkPut(library.setlists)]);
  });
}
