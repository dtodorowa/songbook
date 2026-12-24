import type { PlayRange } from "./setlist";
import { TRANSITION_SOUNDS, type TransitionSound } from "./transition";

/** How one entry of a setlist sits on the mix timeline. Which part plays is its range. */
export type ClipMix = {
  /** Seconds after the clip before it ends. Negative overlaps the two. */
  gap: number;
  fadeIn: number;
  fadeOut: number;
  /** How loud it is halfway through each fade, 0 to 1. Unset crosses over evenly. */
  fadeInMiddle?: number;
  fadeOutMiddle?: number;
  /** 1 is the recording's own volume. */
  volume: number;
  /** Seconds into the recording of the first line to show. Unset shows every line. */
  firstLineAt?: number;
};

export type MixSoundName = Exclude<TransitionSound, "none">;

export const MIX_SOUNDS = TRANSITION_SOUNDS.filter(
  (sound): sound is MixSoundName => sound !== "none"
);

/** A sound effect on the timeline. It moves with the clip it's pinned to. */
export type MixSound = {
  id: string;
  sound: MixSoundName;
  /** The entry it's pinned to, and seconds from where that clip starts. */
  clipKey: string;
  offset: number;
  /** Seconds it lasts, repeating once its recording runs out. Unset plays the short cut. */
  length?: number;
  volume: number;
};

/** A setlist arranged by hand on a timeline, played from downloaded audio. */
export type SetlistMix = {
  /** Per entry key. An entry without one follows on from the clip before it. */
  clips: Record<string, ClipMix>;
  sounds: MixSound[];
  /** Each entry's part from before the mix, to put back if the mix is deleted. */
  rangesBefore: Record<string, PlayRange>;
};

export const DEFAULT_CLIP: ClipMix = { gap: 0, fadeIn: 0, fadeOut: 0, volume: 1 };
export const MAX_CLIP_VOLUME = 1.5;
