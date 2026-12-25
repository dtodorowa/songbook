// Relative, not $lib: vite.config.ts loads this file before $lib exists.
import { songIdOf, type Setlist, type SharedLook } from "../data/setlist";
import type { Song } from "$lib/data/song";
import type { Library } from "./library-sync";

/** What a guest's browser gets: one setlist and the songs in it, nothing else. */
export type SharedShow = { setlist: Setlist; songs: Song[] };

const SHARE_PATH = "/share";

export function sharePath(setlistId: string): string {
  return `${SHARE_PATH}/${setlistId}`;
}

/** Whether this page is for people without the library, so it shows none of the app around it. */
export function isGuestRoute(routeId: string | null): boolean {
  return routeId?.startsWith(`${SHARE_PATH}/`) ?? false;
}

/** The song without your own notes on it, in the font it's sung in on your device. */
function songForGuests(song: Song, look: SharedLook): Song {
  return {
    ...song,
    karaokeFont: song.karaokeFont === "default" ? look.font : song.karaokeFont,
    categories: [],
    musicalKey: "",
    capo: null,
    tempo: null,
    chords: "",
    notes: "",
    lastPlayedAt: null,
  };
}

/** Null unless the setlist is there and has been shared. */
export function sharedShowFrom(library: Library, setlistId: string): SharedShow | null {
  const setlist = library.setlists.find((candidate) => candidate.id === setlistId);
  if (!setlist?.shared) return null;
  const look = setlist.shared;
  const songIds = new Set(setlist.songIds.map(songIdOf));
  return {
    // A mix plays audio files that only exist on your computer.
    setlist: { ...setlist, mix: null },
    songs: library.songs
      .filter((song) => songIds.has(song.id))
      .map((song) => songForGuests(song, look)),
  };
}
