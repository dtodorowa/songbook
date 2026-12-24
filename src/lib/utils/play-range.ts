import {
  LAST_LINE_MAX_SECONDS,
  LAST_LINE_SECONDS,
  SUNG_TAIL_SECONDS,
  lyricLines,
  resolveSync,
} from "$lib/data/lyrics-sync";
import type { Song } from "$lib/data/song";
import type { Stretch } from "$lib/utils/setlist";

/** The two times of a custom range. */
export type RangeEdge = "start" | "end";

/** One time a line is sung: a repeated chorus gives one of these per repeat. */
export type SungLine = { text: string; from: number; to: number };

/** Every line the sync stamps, in the order it's sung, with when it starts and is over. */
export function sungLines(song: Pick<Song, "lyrics" | "syncEvents" | "syncHash">): SungLine[] {
  if (!song.syncHash) return [];
  const lines = lyricLines(song.lyrics);
  const events = resolveSync({ lyricsHash: song.syncHash, events: song.syncEvents }, lines);
  return events.flatMap((event, index) => {
    if (event.lineIndex == null) return [];
    // A second voice joining in doesn't end the first.
    const next = events.slice(index + 1).find((later) => later.t > event.t && !later.together);
    const over = next
      ? Math.min(next.t, event.t + LAST_LINE_MAX_SECONDS)
      : event.t + LAST_LINE_SECONDS;
    // Ring-out only where there's room for it, never into the next line's first word.
    const runsIntoNextLine = next?.lineIndex != null && over === next.t;
    const to = runsIntoNextLine ? over : over + SUNG_TAIL_SECONDS;
    return [{ text: lines[event.lineIndex], from: event.t, to }];
  });
}

/** How far a time can be nudged into a line and still count as that line. */
const EDGE_TOLERANCE_SECONDS = 0.5;

/** Index of the first line sung from its beginning when playback starts at `start`, or -1. */
export function firstLineFrom(lines: readonly SungLine[], start: number): number {
  return lines.findIndex((line) => line.from >= start - EDGE_TOLERANCE_SECONDS);
}

/** Index of the last line sung when playback stops at `end`, or -1. A null end is the last line. */
export function lastLineUntil(lines: readonly SungLine[], end: number | null): number {
  if (end == null) return lines.length - 1;
  return lines.findLastIndex((line) => line.from < end - EDGE_TOLERANCE_SECONDS);
}

export const NUDGE_SECONDS = 0.1;

/** Moves a time by `delta`, kept to tenths and never below zero. */
export function nudgeTime(seconds: number, delta: number): number {
  return Math.max(0, Math.round((seconds + delta) * 10) / 10);
}

const PREVIEW_SECONDS = 5;

export type PreviewClip = { from: number; to: number };

/** The few seconds to loop while tuning one edge: just after the start, or just before the end. */
export function previewClip(
  edge: RangeEdge,
  range: { start: number; end: number | null }
): PreviewClip | null {
  if (edge === "start") return { from: range.start, to: range.start + PREVIEW_SECONDS };
  if (range.end == null) return null;
  return { from: Math.max(0, range.end - PREVIEW_SECONDS), to: range.end };
}

/** The first and last line of a part, as indexes into the sung lines. */
export type LineSpan = { first: number; last: number };

/** The lines a part plays, or null when it falls between them. */
export function lineSpan(lines: readonly SungLine[], { from, to }: Stretch): LineSpan | null {
  const first = firstLineFrom(lines, from);
  const last = lastLineUntil(lines, to);
  return first < 0 || last < first ? null : { first, last };
}

export function inSpan(span: LineSpan | null, index: number): boolean {
  return span != null && index >= span.first && index <= span.last;
}

/** The span between two tapped lines, whichever was tapped first. */
export function spanBetween(anchor: number, index: number): LineSpan {
  return { first: Math.min(anchor, index), last: Math.max(anchor, index) };
}

const VIBE_SECONDS = 20;

/**
 * The middle of a part, to get a feel for the song. A part that plays to the end of the
 * video needs the video's duration, so this is null until that is known.
 */
export function vibeClip({ from, to }: Stretch, duration: number): PreviewClip | null {
  const end = to ?? duration;
  if (end <= from) return null;
  const start = Math.max(from, (from + end - VIBE_SECONDS) / 2);
  return { from: start, to: Math.min(end, start + VIBE_SECONDS) };
}
