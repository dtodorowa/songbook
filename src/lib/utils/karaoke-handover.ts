import type { SetlistEntry } from "./setlist";

// A setlist run hands one song to the next with as little air as possible, the
// way tandabase's party karaoke does: the outgoing song stops when its singing
// does, a whoosh covers the cut, and the next song starts straight away under a
// short title card.

/** Extra music before the sung part: the new song plays under its title card. */
export const KARAOKE_LEAD_SECONDS = 1;
/** How long the incoming song's title card holds, in seconds of playback. */
export const TITLE_SECONDS = 1.5;
export const FADE_IN_SECONDS = 0.4;
/** Just enough to take the click off the cut at the end of the singing. */
export const FADE_OUT_SECONDS = 0.6;
/** A skip fades out this fast before moving on. */
export const SKIP_FADE_SECONDS = 0.3;

/** Where a song starts and stops in the run. A null end plays to the end of the video. */
export type Segment = { start: number; end: number | null };

export function segmentOf(entry: SetlistEntry): Segment {
  if (!entry.window) return { start: 0, end: null };
  return {
    start: Math.max(0, entry.window.from - KARAOKE_LEAD_SECONDS),
    end: entry.window.to,
  };
}

type Moment = {
  /** Seconds of actual playback since this song took over. */
  playedSeconds: number;
  /** Seconds until the segment's end, or null when it plays to an unknown end. */
  secondsLeft: number | null;
};

/** The title card covers the lyrics while the new song gets going. */
export function showsTitle(playedSeconds: number): boolean {
  return playedSeconds < TITLE_SECONDS;
}

/**
 * Volume multiplier (0 to 1): fade in at the start, fade out at the end. The
 * playhead isn't trusted while the title shows: until the new video has played a
 * moment, the player can still report the previous video's position.
 */
export function fadeLevel({ playedSeconds, secondsLeft }: Moment): number {
  const fadeIn = playedSeconds / FADE_IN_SECONDS;
  const trusted = !showsTitle(playedSeconds);
  const fadeOut = trusted && secondsLeft != null ? secondsLeft / FADE_OUT_SECONDS : 1;
  return Math.min(1, Math.max(0, Math.min(fadeIn, fadeOut)));
}

/** The singing is over once the playhead, trusted again, reaches the segment's end. */
export function reachedEnd({ playedSeconds, secondsLeft }: Moment): boolean {
  return !showsTitle(playedSeconds) && secondsLeft != null && secondsLeft <= 0;
}
