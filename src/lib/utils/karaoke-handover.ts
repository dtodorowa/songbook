import { playedStretch, type SetlistEntry } from "./setlist";

// A setlist run hands one song to the next with as little air as possible, the
// way tandabase's party karaoke does: the outgoing song stops when its singing
// does, a transition covers the cut while the next song starts underneath, and its
// first line is waiting when the transition clears.

/** Extra music before the sung part on a plain cut. */
export const KARAOKE_LEAD_SECONDS = 1;
/**
 * The same under a transition: long enough to outlast it, with a moment left to see
 * the first line and its countdown bar before singing.
 */
export const TRANSITION_LEAD_SECONDS = 3.5;
/** How long the player can go on reporting the previous video after a cut. */
export const SETTLE_SECONDS = 1.5;
export const FADE_IN_SECONDS = 0.4;
/** Just enough to take the click off the cut at the end of the singing. */
export const FADE_OUT_SECONDS = 0.6;
/** The handover sound bows out this fast once the next song is audible. */
export const HANDOVER_SOUND_FADE_SECONDS = 0.8;
/** A skip fades out this fast before moving on. */
export const SKIP_FADE_SECONDS = 0.3;

/** Where a song starts and stops in the run. A null end plays to the end of the video. */
export type Segment = { start: number; end: number | null };

/** A custom start is taken as given; the sung part gets some music before it. */
export function segmentOf(entry: SetlistEntry, leadSeconds = KARAOKE_LEAD_SECONDS): Segment {
  const { from, to } = playedStretch(entry);
  const lead = entry.range.kind === "sung" ? leadSeconds : 0;
  return { start: Math.max(0, from - lead), end: to };
}

type Moment = {
  /** Seconds of actual playback since this song took over. */
  playedSeconds: number;
  /** Seconds until the segment's end, or null when it plays to an unknown end. */
  secondsLeft: number | null;
};

/** The new song is only just going, so the reported position may be the last song's. */
export function isSettling(playedSeconds: number): boolean {
  return playedSeconds < SETTLE_SECONDS;
}

/**
 * Volume multiplier (0 to 1): fade in at the start, fade out at the end. The
 * playhead isn't trusted until the new video has settled.
 */
export function fadeLevel({ playedSeconds, secondsLeft }: Moment): number {
  const fadeIn = playedSeconds / FADE_IN_SECONDS;
  const trusted = !isSettling(playedSeconds);
  const fadeOut = trusted && secondsLeft != null ? secondsLeft / FADE_OUT_SECONDS : 1;
  return Math.min(1, Math.max(0, Math.min(fadeIn, fadeOut)));
}

/** The singing is over once the playhead, trusted again, reaches the segment's end. */
export function reachedEnd({ playedSeconds, secondsLeft }: Moment): boolean {
  return !isSettling(playedSeconds) && secondsLeft != null && secondsLeft <= 0;
}

/**
 * Where the new song really is. While it settles, a position nowhere near its start
 * belongs to the previous video, so the song is taken to be waiting at its start.
 */
export function settledPlayhead(currentTime: number, start: number, settling: boolean): number {
  const nearStart = currentTime >= start && currentTime <= start + SETTLE_SECONDS * 2;
  return settling && !nearStart ? start : currentTime;
}
