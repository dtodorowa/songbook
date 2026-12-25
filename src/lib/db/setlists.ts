import { DEFAULT_FINALE } from "$lib/data/finale";
import { DEFAULT_PARTY_CUES } from "$lib/data/party-cues";
import { DEFAULT_START_SCREEN } from "$lib/data/start-screen";
import type { PlayRange, Setlist, SetlistBackdrop, SharedLook } from "$lib/data/setlist";
import { DEFAULT_OPENING, DEFAULT_TRANSITION, type Transition } from "$lib/data/transition";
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
  await db.setlists.add({
    id,
    title,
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
    createdAt: now,
    updatedAt: now,
  });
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

/** Songs and ranges in one write, so a copied entry never exists without its part. */
export async function saveSetlistEntries(
  id: string,
  { songIds, ranges }: Pick<Setlist, "songIds" | "ranges">
): Promise<void> {
  await db.setlists.update(id, { songIds, ranges, updatedAt: Date.now() });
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

export async function saveSetlistRanges(
  id: string,
  ranges: Record<string, PlayRange>
): Promise<void> {
  await db.setlists.update(id, { ranges, updatedAt: Date.now() });
  libraryFile.save();
}

export type SetlistTransitionChoices = Pick<Setlist, "transition" | "transitions" | "opening">;

export async function saveSetlistTransitions(
  id: string,
  choices: SetlistTransitionChoices
): Promise<void> {
  await db.setlists.update(id, { ...choices, updatedAt: Date.now() });
  libraryFile.save();
}

export async function saveSetlistBackdrop(
  id: string,
  moment: "lobby" | "ending",
  backdrop: SetlistBackdrop | null
): Promise<void> {
  await db.setlists.update(id, (setlist) => {
    setlist[moment] = backdrop;
    setlist.updatedAt = Date.now();
  });
  libraryFile.save();
}

/** What frames the singing: how the night starts, what fills an outro, how it ends. */
export type SetlistScreens = Pick<Setlist, "startScreen" | "partyCues" | "finale">;

export async function saveSetlistScreens(
  id: string,
  screens: Partial<SetlistScreens>
): Promise<void> {
  await db.setlists.update(id, { ...screens, updatedAt: Date.now() });
  libraryFile.save();
}

/** The timeline and the parts it trims, in one write so they never disagree. */
export async function saveSetlistMix(
  id: string,
  saved: Pick<Setlist, "songIds" | "ranges" | "mix">
): Promise<void> {
  await db.setlists.update(id, { ...saved, updatedAt: Date.now() });
  libraryFile.save();
}

export async function saveSetlistChristmas(id: string, christmas: boolean): Promise<void> {
  await db.setlists.update(id, { christmas, updatedAt: Date.now() });
  libraryFile.save();
}

/**
 * Opens the setlist's public link. The Christmas look is settled with it, since a guest has
 * no Christmas mode for an undecided setlist to follow.
 */
export async function shareSetlist(
  id: string,
  shared: SharedLook,
  christmas: boolean
): Promise<void> {
  await db.setlists.update(id, { shared, christmas, updatedAt: Date.now() });
  libraryFile.save();
}

export async function stopSharingSetlist(id: string): Promise<void> {
  await db.setlists.update(id, { shared: null, updatedAt: Date.now() });
  libraryFile.save();
}
