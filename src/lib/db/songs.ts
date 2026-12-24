import type { KaraokeFontChoice } from "$lib/data/karaoke-font";
import type { KaraokeLook } from "$lib/data/karaoke-look";
import { hashLyrics, lyricLines, syncAfterEdit, type SyncEvent } from "$lib/data/lyrics-sync";
import type { Song, SongDraft } from "$lib/data/song";
import { libraryFile } from "$lib/stores/libraryFile.svelte";
import { db } from "./database";

/** The cache key every load that reads the library declares, and every write invalidates. */
export const SONGS_DEPENDENCY = "songbook:songs";

export function listSongs(): Promise<Song[]> {
  return db.songs.toArray();
}

export async function createSong(draft: SongDraft): Promise<string> {
  const now = Date.now();
  const id = crypto.randomUUID();
  await db.songs.add({
    ...draft,
    id,
    syncEvents: [],
    syncHash: null,
    createdAt: now,
    updatedAt: now,
    lastPlayedAt: null,
  });
  libraryFile.save();
  return id;
}

function syncForDraft(song: Song, draft: SongDraft): Pick<Song, "syncEvents" | "syncHash"> {
  // The stamps belong to the old upload's clock.
  if (draft.youtubeId !== song.youtubeId) return { syncEvents: [], syncHash: null };
  if (song.syncHash == null) return { syncEvents: song.syncEvents, syncHash: null };
  const { events, lyricsHash } = syncAfterEdit(
    { events: song.syncEvents, lyricsHash: song.syncHash },
    lyricLines(song.lyrics),
    lyricLines(draft.lyrics)
  );
  return { syncEvents: events, syncHash: lyricsHash };
}

/** Changing the video drops the sync. Changing the lyrics carries it over. */
export async function updateSong(song: Song, draft: SongDraft): Promise<void> {
  await db.songs.update(song.id, {
    ...draft,
    ...syncForDraft(song, draft),
    updatedAt: Date.now(),
  });
  libraryFile.save();
}

/** Saves the lyrics too, since lines can be split while syncing. */
export async function saveSync(id: string, events: SyncEvent[], lyrics: string): Promise<void> {
  await db.songs.update(id, {
    lyrics,
    syncEvents: events,
    syncHash: hashLyrics(lyricLines(lyrics)),
    updatedAt: Date.now(),
  });
  libraryFile.save();
}

export async function clearSync(id: string): Promise<void> {
  await db.songs.update(id, { syncEvents: [], syncHash: null, updatedAt: Date.now() });
  libraryFile.save();
}

export async function setKaraokeLook(id: string, karaokeLook: KaraokeLook): Promise<void> {
  await db.songs.update(id, { karaokeLook, updatedAt: Date.now() });
  libraryFile.save();
}

export async function setKaraokeVideo(id: string, karaokeVideo: boolean): Promise<void> {
  await db.songs.update(id, { karaokeVideo, updatedAt: Date.now() });
  libraryFile.save();
}

export async function setKaraokeFont(id: string, karaokeFont: KaraokeFontChoice): Promise<void> {
  await db.songs.update(id, { karaokeFont, updatedAt: Date.now() });
  libraryFile.save();
}

export async function markPlayed(id: string): Promise<void> {
  await db.songs.update(id, { lastPlayedAt: Date.now() });
  libraryFile.save();
}

export async function deleteSong(id: string): Promise<void> {
  await db.songs.delete(id);
  libraryFile.save();
}

/** Restore a backup. Songs with the same id are replaced; everything else stays. */
export async function importSongs(songs: Song[]): Promise<void> {
  await db.songs.bulkPut(songs);
  libraryFile.save();
}
