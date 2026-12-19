import type { Setlist } from "$lib/data/setlist";
import type { Song } from "$lib/data/song";

// The library file on disk is the real copy; each browser's IndexedDB is a working
// copy of it. These decide how the two meet when the app starts.

export type Library = { songs: Song[]; setlists: Setlist[] };

/**
 * What to do with the file at startup:
 * - `seed-file`: there is no file yet, so this browser's library becomes it.
 * - `adopt-file`: this browser already follows the file and saved everything to
 *   it, so the file wins outright. That is what lets a delete in one browser stick.
 * - `merge`: this browser has never met the file, or a save to it failed, so it may
 *   hold songs the file doesn't. Keep both, newest edit winning.
 */
export type StartupPlan = "seed-file" | "adopt-file" | "merge";

type StartupState = {
  fileExists: boolean;
  /** This browser has synced with the file before. */
  linked: boolean;
  /** A save to the file failed and nothing has caught it up since. */
  unsaved: boolean;
};

export function startupPlan({ fileExists, linked, unsaved }: StartupState): StartupPlan {
  if (!fileExists) return "seed-file";
  if (linked && !unsaved) return "adopt-file";
  return "merge";
}

type Stamped = { id: string; updatedAt: number };

function mergeById<T extends Stamped>(local: readonly T[], file: readonly T[]): T[] {
  const merged = new Map(file.map((item) => [item.id, item]));
  for (const item of local) {
    const other = merged.get(item.id);
    if (!other || item.updatedAt >= other.updatedAt) merged.set(item.id, item);
  }
  return [...merged.values()];
}

/** Everything from both, and where both have the same song or setlist, the later edit. */
export function mergeLibraries(local: Library, file: Library): Library {
  return {
    songs: mergeById(local.songs, file.songs),
    setlists: mergeById(local.setlists, file.setlists),
  };
}
