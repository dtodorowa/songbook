import { sungWindow, type SungWindow } from "$lib/data/lyrics-sync";
import type { Setlist } from "$lib/data/setlist";
import type { Song } from "$lib/data/song";

/** A song in a setlist, with the sung stretch the run plays (null plays it whole). */
export type SetlistEntry = { song: Song; window: SungWindow | null };

/** The setlist's songs in order, skipping any deleted from the library since. */
export function setlistEntries(songIds: readonly string[], songs: readonly Song[]): SetlistEntry[] {
  const byId = new Map(songs.map((song) => [song.id, song]));
  return songIds.flatMap((id) => {
    const song = byId.get(id);
    return song ? [{ song, window: sungWindow(song.syncEvents) }] : [];
  });
}

/** Moves the id at `from` to `to`, leaving the input alone. Out of range is a no-op. */
export function moveSongId(songIds: readonly string[], from: number, to: number): string[] {
  const next = [...songIds];
  if (from < 0 || from >= next.length || to < 0 || to >= next.length) return next;
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

/** Adds songs at the end, skipping any already in the setlist. */
export function appendSongIds(songIds: readonly string[], added: readonly string[]): string[] {
  const present = new Set(songIds);
  const fresh = added.filter((id) => !present.has(id));
  return [...songIds, ...new Set(fresh)];
}

/** Seconds the whole run lasts, or null while any song plays to an unknown end. */
export function runSeconds(entries: readonly SetlistEntry[]): number | null {
  let total = 0;
  for (const { window } of entries) {
    if (!window) return null;
    total += window.to - window.from;
  }
  return total;
}

/** "3:05", or "1:02:09" past the hour. */
export function formatDuration(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds));
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const rest = String(whole % 60).padStart(2, "0");
  if (hours) return `${hours}:${String(minutes).padStart(2, "0")}:${rest}`;
  return `${minutes}:${rest}`;
}

/** Most recently touched first. */
export function sortSetlists(setlists: readonly Setlist[]): Setlist[] {
  return [...setlists].sort((a, b) => b.updatedAt - a.updatedAt);
}
