// Lyrics sync, ported from tandabase (its ADR 0014). A sync is an ordered stream of
// timestamps pointing into a song's lyric lines, captured against one YouTube video.
// Skipped lines are never stamped, a repeated chorus appears twice, and an
// instrumental gap is a `silence` event. Each line event also carries its text, so a
// sync survives the lyrics being edited afterwards (see `resolveSync`).

import { alignLines } from "$lib/utils/align-lines";
import { hashLines } from "$lib/utils/fold";

/** `t` is absolute video seconds, the same clock the YouTube player reports. */
export type SyncEvent =
  | {
      kind: "line";
      lineIndex: number;
      lineText: string;
      t: number;
      /** Another voice over the line above, which stays lit when this one starts. */
      together?: boolean;
    }
  | { kind: "silence"; t: number };

export type LyricsSync = {
  /** Hash of the lyric lines the sync was captured against. */
  lyricsHash: string;
  events: SyncEvent[];
};

/** The one way lyrics text becomes indexable lines. The editor and the reader share it. */
export function lyricLines(lyrics: string): string[] {
  return lyrics
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function hashLyrics(lines: string[]): string {
  return hashLines(lines);
}

/** An event resolved against the current lyrics: null means silence. */
export type ResolvedEvent = { t: number; lineIndex: number | null; together?: boolean };

/** Move each timing to where its line is now. Timings of deleted lines are dropped. */
export function realignEvents(
  events: SyncEvent[],
  previousLines: string[],
  lines: string[]
): SyncEvent[] {
  const aligned = alignLines(previousLines, lines);
  return events.flatMap((event): SyncEvent[] => {
    if (event.kind === "silence") return [event];
    const lineIndex = aligned[event.lineIndex];
    if (lineIndex == null) return [];
    return [{ ...event, lineIndex, lineText: lines[lineIndex] }];
  });
}

/** The lines a sync was captured against, as far as its events remember them. */
function capturedLines(events: SyncEvent[]): string[] {
  const lines: string[] = [];
  for (const event of events) {
    if (event.kind === "line") lines[event.lineIndex] = event.lineText;
  }
  return Array.from(lines, (text) => text ?? "");
}

/**
 * A stored sync's events, pointing into the lyrics as they are now. While the hash
 * matches, the stored indices are trusted over the stored text.
 */
export function currentEvents(sync: LyricsSync, lines: string[]): SyncEvent[] {
  const unchanged = hashLyrics(lines) === sync.lyricsHash;
  return realignEvents(sync.events, unchanged ? lines : capturedLines(sync.events), lines);
}

/** Carry a sync over a lyrics edit, so only new lines are left without a timing. */
export function syncAfterEdit(
  sync: LyricsSync,
  previousLines: string[],
  lines: string[]
): LyricsSync {
  return {
    lyricsHash: hashLyrics(lines),
    events: realignEvents(currentEvents(sync, previousLines), previousLines, lines),
  };
}

export function resolveSync(sync: LyricsSync, lines: string[]): ResolvedEvent[] {
  return currentEvents(sync, lines)
    .map((event): ResolvedEvent => {
      if (event.kind === "silence") return { t: event.t, lineIndex: null };
      return { t: event.t, lineIndex: event.lineIndex, together: event.together };
    })
    .sort((a, b) => a.t - b.t);
}

/**
 * The line to light at time `t`: the line of the latest event at or before it. A
 * silence clears the spotlight, which is how intros and instrumental breaks go dark.
 */
export function activeLineAt(events: ResolvedEvent[], t: number): number | null {
  let active: number | null = null;
  for (const event of events) {
    if (event.t <= t + 1e-6) active = event.lineIndex;
    else break;
  }
  return active;
}

export function hasLineEvents(events: SyncEvent[] | null | undefined): boolean {
  return !!events && events.some((event) => event.kind === "line");
}

/** Absolute video seconds bracketing the lines a sync stamps. */
export type SungWindow = { from: number; to: number };

// A beat of run-up so the pickup into the first line isn't clipped, and a little
// ring-out after the last one.
const SUNG_LEAD_SECONDS = 2;
export const SUNG_TAIL_SECONDS = 1;
// How long the last line is held when nothing is stamped after it, and the most a
// late silence marker may stretch it.
export const LAST_LINE_SECONDS = 6;
export const LAST_LINE_MAX_SECONDS = 10;

/**
 * The part of a video the stamped lines cover, padded a touch either side: the
 * sung bit, without the instrumental intro and outro. Ported from tandabase. The
 * last line ends at whatever event follows it (usually a silence), capped so a
 * stray late stamp can't drag the whole coda in. Null when nothing is stamped.
 */
export function sungWindow(events: readonly SyncEvent[]): SungWindow | null {
  const lineTimes = events
    .filter((event) => event.kind === "line")
    .map((event) => event.t)
    .sort((a, b) => a - b);
  if (!lineTimes.length) return null;
  const first = lineTimes[0];
  const last = lineTimes[lineTimes.length - 1];
  const later = events.map((event) => event.t).filter((t) => t > last);
  const lastLineEnd = later.length
    ? Math.min(Math.min(...later), last + LAST_LINE_MAX_SECONDS)
    : last + LAST_LINE_SECONDS;
  return {
    from: Math.max(0, Math.floor(first - SUNG_LEAD_SECONDS)),
    to: Math.ceil(lastLineEnd + SUNG_TAIL_SECONDS),
  };
}
