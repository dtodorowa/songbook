import { MIN_MIX_SECONDS } from "$lib/data/transition";
import type { KaraokeCue } from "./lyrics-reader";
import { playedStretch, type SetlistEntry } from "./setlist";
import type { VideoLengths } from "./video-length";

// A mix joins two parts with no gap: the next one starts silently on a second player,
// is lined up so its start lands exactly on the outgoing part's end, and the sound
// crosses over around that moment.

/** How long before the fade the next part starts running silently, to load and line up. */
const PREROLL_SECONDS = 8;
/** Loading time allowed when the part starts too early in its video to run in. */
const LOAD_SECONDS = 1;
/** Being this far out of line is not heard. */
const ALIGNED_SECONDS = 0.05;
/** Further out than this, catching up by speed would take too long. */
const JUMP_SECONDS = 1.5;
/** Parts of one video this close together just play on. */
const CONTINUOUS_SECONDS = 0.25;
/** How far past the cut to wait for a slow video before cutting without a mix. */
export const MIX_PATIENCE_SECONDS = 2;

/**
 * The longest fade there is room for, up to the one asked for. Half of it falls either
 * side of the cut, so it needs music before the next start, and can't outlast a part.
 */
export function fittingFade(
  wanted: number,
  room: { outgoingSeconds: number; incomingSeconds: number; nextStart: number }
): number {
  const { outgoingSeconds, incomingSeconds, nextStart } = room;
  const fits = Math.min(wanted, outgoingSeconds, incomingSeconds, nextStart * 2);
  return Math.max(MIN_MIX_SECONDS, fits);
}

/** When to cut, in the outgoing video. Null while its end isn't known yet. */
export function mixPoint(end: number | null, duration: number, fadeSeconds: number): number | null {
  // The outgoing part is still heard after the cut, so it can't sit on the last frame.
  const latest = duration > 0 ? duration - fadeSeconds / 2 : null;
  if (end == null) return latest;
  return latest == null ? end : Math.min(end, latest);
}

/** Whether the next part picks up where this one stops, so there is nothing to mix. */
export function playsOn(
  from: { youtubeId: string; end: number },
  to: { youtubeId: string; start: number }
): boolean {
  return from.youtubeId === to.youtubeId && Math.abs(to.start - from.end) < CONTINUOUS_SECONDS;
}

/** Whether a part has no more lines to sing before its cut, only music. */
export function singingIsOver(countdown: KaraokeCue | null, secondsToCut: number | null): boolean {
  if (!countdown || secondsToCut == null) return false;
  return countdown.toLine == null || countdown.secsLeft >= secondsToCut;
}

export function prerollDue(secondsToCut: number, nextStart: number, fadeSeconds: number): boolean {
  return secondsToCut <= Math.min(PREROLL_SECONDS + fadeSeconds / 2, nextStart + LOAD_SECONDS);
}

/** Where the next video should be now to reach its start right on the cut. */
export function linedUpPosition(secondsToCut: number, nextStart: number): number {
  return Math.max(0, nextStart - secondsToCut);
}

/**
 * How to bring a silent video into line: a speed to play at, or a jump. Speed is
 * preferred, since a jump stalls the video for a different time on every try.
 */
export function steer(drift: number): { rate: number } | "jump" {
  if (Math.abs(drift) > JUMP_SECONDS) return "jump";
  if (Math.abs(drift) <= ALIGNED_SECONDS) return { rate: 1 };
  return { rate: drift > 0 ? 1.5 : 0.5 };
}

/** Starts and ends gently, so neither song jumps in or drops out. */
function eased(progress: number): number {
  const clamped = Math.min(1, Math.max(0, progress));
  return clamped * clamped * (3 - 2 * clamped);
}

/** Volumes (0 to 1) at `progress` through the mix, with no dip in loudness halfway. */
export function mixLevels(progress: number): { outgoing: number; incoming: number } {
  const angle = (eased(progress) * Math.PI) / 2;
  return { outgoing: Math.cos(angle), incoming: Math.sin(angle) };
}

const PREVIEW_SECONDS = 5;

/**
 * The last seconds of one entry and the first of the next, to hear just the join.
 * Null when the first plays to the end of an unmeasured video. A sung part stays one, so the run still
 * gives it the music it leads in with.
 */
export function joinPreview(
  from: SetlistEntry,
  to: SetlistEntry,
  videoLengths: VideoLengths = {},
  fadeSeconds = 0
): SetlistEntry[] | null {
  const outgoing = playedStretch(from);
  const incoming = playedStretch(to);
  // A part can be set to end after its video does.
  const outgoingEnd = Math.min(
    outgoing.to ?? Infinity,
    videoLengths[from.song.youtubeId] ?? Infinity
  );
  if (outgoingEnd === Infinity) return null;
  // A long fade gets the same few seconds of each song on its own around it.
  const seconds = PREVIEW_SECONDS + fadeSeconds / 2;
  const start = Math.max(outgoing.from, outgoingEnd - seconds);
  const end = Math.min(incoming.to ?? Infinity, incoming.from + seconds);
  const opening: SetlistEntry =
    to.range.kind === "sung" && to.window
      ? { ...to, window: { from: incoming.from, to: end } }
      : { ...to, range: { kind: "custom", start: incoming.from, end } };
  return [{ ...from, range: { kind: "custom", start, end: outgoingEnd } }, opening];
}
