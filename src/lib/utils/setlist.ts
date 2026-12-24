import { sungWindow, type SungWindow } from "$lib/data/lyrics-sync";
import { SUNG_PART, type PlayRange, type Setlist } from "$lib/data/setlist";
import type { Song } from "$lib/data/song";
import type { VideoLengths } from "./video-length";

/** A song in a setlist: its sung stretch (null when not synced) and the part the run plays. */
export type SetlistEntry = {
  /** Tells apart the times a song appears. Ranges and transitions are stored under it. */
  key: string;
  song: Song;
  window: SungWindow | null;
  range: PlayRange;
};

const REPEAT_SEPARATOR = "#";

// Random rather than counted, so a new repeat never picks up a removed one's settings.
function repeatKey(songId: string): string {
  return `${songId}${REPEAT_SEPARATOR}${crypto.randomUUID()}`;
}

function songIdOf(key: string): string {
  return key.split(REPEAT_SEPARATOR)[0];
}

/** A key for the same song to be in the setlist once more. */
export function anotherKeyFor(key: string): string {
  return repeatKey(songIdOf(key));
}

/** The setlist's songs in order, skipping any deleted from the library since. */
export function setlistEntries(
  songIds: readonly string[],
  songs: readonly Song[],
  ranges: Readonly<Record<string, PlayRange>> = {}
): SetlistEntry[] {
  const byId = new Map(songs.map((song) => [song.id, song]));
  return songIds.flatMap((key) => {
    const song = byId.get(key) ?? byId.get(songIdOf(key));
    if (!song) return [];
    return [{ key, song, window: sungWindow(song.syncEvents), range: ranges[key] ?? SUNG_PART }];
  });
}

/** Seconds into the video a song plays from and to. A null end runs to the end of the video. */
export type Stretch = { from: number; to: number | null };

export function playedStretch({ window, range }: SetlistEntry): Stretch {
  if (range.kind === "custom") return { from: range.start, to: range.end };
  if (range.kind === "sung" && window) return window;
  return { from: 0, to: null };
}

/** The part another entry plays of the same song, and which side of this entry it's on. */
export type OtherPart = { position: number; when: "before" | "after"; stretch: Stretch };

/** What the setlist already plays of the song at `index`, in its other entries. */
export function otherParts(entries: readonly SetlistEntry[], index: number): OtherPart[] {
  return entries.flatMap((other, otherIndex): OtherPart[] => {
    if (otherIndex === index || other.song.id !== entries[index].song.id) return [];
    const when = otherIndex < index ? "before" : "after";
    return [{ position: otherIndex + 1, when, stretch: playedStretch(other) }];
  });
}

/** One line on what the run plays of this song, for the setlist row. */
export function rangeNote(entry: SetlistEntry): string {
  const { range, window, song } = entry;
  if (range.kind === "full") return "Whole song";
  if (range.kind === "custom") {
    const from = formatClock(range.start);
    if (range.end == null) return `From ${from} to the end`;
    return `${from} to ${formatClock(range.end)}`;
  }
  if (window) return `Sung part ${formatDuration(window.to - window.from)}`;
  if (song.lyrics.trim()) return "Not synced, so it plays in full";
  return "No lyrics yet, so it plays in full";
}

/** The ranges with one entry's choice changed. The default is dropped rather than stored. */
export function withRange(
  ranges: Readonly<Record<string, PlayRange>>,
  key: string,
  range: PlayRange
): Record<string, PlayRange> {
  const next = { ...ranges };
  if (range.kind === "sung") delete next[key];
  else next[key] = range;
  return next;
}

/**
 * Reads "1:05", "65" or "1:02:03" as seconds. Null for a blank field or anything
 * that isn't a time.
 */
export function parseClock(text: string): number | null {
  const parts = text.trim().split(":");
  if (parts.length > 3 || parts.some((part) => !/^\d+(\.\d+)?$/.test(part))) return null;
  const [seconds, ...larger] = parts.map(Number).reverse();
  // Past the first colon, every unit but the biggest counts up to 60: "1:75" is a typo.
  const smallerUnits = [seconds, ...larger].slice(0, parts.length - 1);
  if (smallerUnits.some((value) => value >= 60)) return null;
  return larger.reduce((total, value, index) => total + value * 60 ** (index + 1), seconds);
}

/** Moves the id at `from` to `to`, leaving the input alone. Out of range is a no-op. */
export function moveSongId(songIds: readonly string[], from: number, to: number): string[] {
  const next = [...songIds];
  if (from < 0 || from >= next.length || to < 0 || to >= next.length) return next;
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

/** Adds songs at the end. One that's already in the setlist goes in again as its own entry. */
export function appendSongIds(songIds: readonly string[], added: readonly string[]): string[] {
  const next = [...songIds];
  for (const songId of added) next.push(next.includes(songId) ? repeatKey(songId) : songId);
  return next;
}

/** Puts a copy of an entry right after it, playing the same part until it's changed. */
export function duplicateEntry(
  songIds: readonly string[],
  ranges: Readonly<Record<string, PlayRange>>,
  key: string
): { songIds: string[]; ranges: Record<string, PlayRange>; copyKey: string } {
  const copyKey = anotherKeyFor(key);
  return {
    songIds: songIds.flatMap((existing) => (existing === key ? [existing, copyKey] : [existing])),
    ranges: withRange(ranges, copyKey, ranges[key] ?? SUNG_PART),
    copyKey,
  };
}

/** The song's title, with the part it plays when the setlist has the song more than once. */
export function entryTitle(entry: SetlistEntry, entries: readonly SetlistEntry[]): string {
  const repeated = entries.some(
    (other) => other.key !== entry.key && other.song.id === entry.song.id
  );
  return repeated ? `${entry.song.title} (${rangeNote(entry)})` : entry.song.title;
}

/** Seconds the run spends on an entry, or null when it plays to the end of an unmeasured video. */
function playedSeconds(entry: SetlistEntry, videoLengths: VideoLengths): number | null {
  const { from, to } = playedStretch(entry);
  const end = to ?? videoLengths[entry.song.youtubeId];
  return end == null ? null : Math.max(0, end - from);
}

/** Seconds the whole run lasts, or null while any song plays to an unknown end. */
export function runSeconds(
  entries: readonly SetlistEntry[],
  videoLengths: VideoLengths = {}
): number | null {
  let total = 0;
  for (const entry of entries) {
    const seconds = playedSeconds(entry, videoLengths);
    if (seconds == null) return null;
    total += seconds;
  }
  return total;
}

/** The videos whose length the total depends on, because a song plays to their end. */
export function openEndedVideos(entries: readonly SetlistEntry[]): string[] {
  const open = entries.filter((entry) => playedStretch(entry).to == null);
  return [...new Set(open.map((entry) => entry.song.youtubeId))];
}

export function songCount(count: number): string {
  return `${count} ${count === 1 ? "song" : "songs"}`;
}

/** One line on the whole setlist: how many songs, and how long the chosen parts take. */
export function runSummary(entries: readonly SetlistEntry[], videoLengths: VideoLengths): string {
  const count = songCount(entries.length);
  const total = runSeconds(entries, videoLengths);
  if (total != null) return `${count}. Total karaoke time ${formatDuration(total)}.`;
  const known = entries.filter((entry) => playedSeconds(entry, videoLengths) != null);
  if (!known.length) return `${count}.`;
  const atLeast = formatDuration(runSeconds(known, videoLengths) ?? 0);
  return `${count}. Total karaoke time at least ${atLeast}, plus songs that play to the end of the video.`;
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

/** A time in a video to the tenth, "0:12.5", or "0:12" on the second. `parseClock` reads it back. */
export function formatClock(seconds: number): string {
  const tenths = Math.max(0, Math.round(seconds * 10));
  const clock = formatDuration(Math.floor(tenths / 10));
  return tenths % 10 ? `${clock}.${tenths % 10}` : clock;
}

/** Most recently touched first. */
export function sortSetlists(setlists: readonly Setlist[]): Setlist[] {
  return [...setlists].sort((a, b) => b.updatedAt - a.updatedAt);
}
