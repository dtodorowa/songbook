import type { MixSoundName } from "$lib/data/mix";
import type { TransitionSound } from "$lib/data/transition";

/**
 * The recording each sound plays, trimmed and level-matched by
 * scripts/build-transition-sounds.sh. A sound without one is synthesized.
 */
export const SOUND_CLIPS: Partial<Record<TransitionSound, string>> = {
  whoosh: "/sounds/whoosh.mp3",
  "sleigh-bells": "/sounds/sleigh-bells.mp3",
  "sparkle-chime": "/sounds/sparkle-chime.mp3",
  "magical-elf": "/sounds/magical-elf.mp3",
  "ho-ho-ho": "/sounds/ho-ho-ho.mp3",
  drumroll: "/sounds/drumroll.mp3",
  "slide-whistle": "/sounds/slide-whistle.mp3",
  boing: "/sounds/boing.mp3",
};

/** How long each recording is, as cut by scripts/build-transition-sounds.sh. */
export const SOUND_SECONDS: Record<MixSoundName, number> = {
  whoosh: 1,
  "sleigh-bells": 3,
  "sparkle-chime": 2.6,
  "magical-elf": 6,
  "ho-ho-ho": 3,
  drumroll: 1.7,
  "slide-whistle": 3,
  boing: 0.2,
};

export type Recording = { file: string; seconds: number };

/** The originals that run on past the short cut. The rest were already used whole. */
const FULL_RECORDINGS: Partial<Record<MixSoundName, Recording>> = {
  whoosh: { file: "/sounds/full/whoosh.mp3", seconds: 2.3 },
  "sleigh-bells": { file: "/sounds/full/sleigh-bells.mp3", seconds: 42.4 },
  "ho-ho-ho": { file: "/sounds/full/ho-ho-ho.mp3", seconds: 5 },
  "slide-whistle": { file: "/sounds/full/slide-whistle.mp3", seconds: 13 },
};

/** How much of a sound there is before it has to repeat. */
export function longestSeconds(sound: MixSoundName): number {
  return FULL_RECORDINGS[sound]?.seconds ?? SOUND_SECONDS[sound];
}

/** The full original for a sound stretched past its short cut, if there is one. */
export function fullRecordingFor(sound: MixSoundName, length: number): Recording | null {
  return length > SOUND_SECONDS[sound] ? (FULL_RECORDINGS[sound] ?? null) : null;
}
