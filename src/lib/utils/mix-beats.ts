import type { MixClip, PlacedClip } from "./mix-timeline";

// Where the beats fall on the mix timeline, and which of them an edit catches on.

/** Seconds into a recording. Every downbeat, the first beat of a bar, is a beat too. */
export type SongBeats = { beats: number[]; downbeats: number[] };

/** A split further than this from any beat stays where it was asked for. */
const SPLIT_REACH_SECONDS = 1;

function averageGap(moments: readonly number[]): number {
  const first = moments.at(0);
  const last = moments.at(-1);
  if (first == null || last == null || moments.length < 2) return 0;
  return (last - first) / (moments.length - 1);
}

/**
 * The beats worth using when anything closer than `gap` seconds would run together:
 * all of them, only the downbeats, or none.
 */
export function beatsApart(song: SongBeats | undefined, gap: number): readonly number[] {
  if (!song) return [];
  if (averageGap(song.beats) >= gap) return song.beats;
  if (averageGap(song.downbeats) >= gap) return song.downbeats;
  return [];
}

/** Moments of a recording as moments of the timeline, given where one clip of it sits. */
export function onTimeline(clip: PlacedClip, moments: readonly number[]): number[] {
  return moments.map((moment) => clip.at + moment - clip.start);
}

/**
 * Where a clip can start so its first beat lands on a beat of the clip before it.
 * Only beats the earlier clip still plays count.
 */
export function beatMatchedStarts(
  previous: PlacedClip,
  previousBeats: readonly number[],
  clip: Pick<MixClip, "start" | "end">,
  beats: readonly number[]
): number[] {
  const firstBeat = beats.find((beat) => beat >= clip.start && beat < clip.end);
  if (firstBeat == null) return [];
  const heard = previousBeats.filter((beat) => beat >= previous.start && beat <= previous.end);
  return onTimeline(previous, heard).map((at) => at - (firstBeat - clip.start));
}

/** The beat to cut a clip on, nearest to a moment on the timeline. */
export function splitPoint(clip: PlacedClip, song: SongBeats | undefined, at: number): number {
  const distance = (moment: number) => Math.abs(moment - at);
  const nearest = onTimeline(clip, song?.beats ?? []).reduce<number | null>(
    (best, beat) => (best == null || distance(beat) < distance(best) ? beat : best),
    null
  );
  return nearest != null && distance(nearest) <= SPLIT_REACH_SECONDS ? nearest : at;
}
