/** What fills the screen while a setlist cuts from one song to the next. */
export const TRANSITION_LOOKS = [
  "none",
  "mix",
  "sleigh",
  "bells",
  "sparkle",
  "blizzard",
  "present",
  "stampede",
  "candy-cane",
  "disco",
  "santa-slam",
  "tinsel",
] as const;
export type TransitionLook = (typeof TRANSITION_LOOKS)[number];

/** What you hear on the cut. */
export const TRANSITION_SOUNDS = [
  "none",
  "whoosh",
  "sleigh-bells",
  "sparkle-chime",
  "magical-elf",
  "ho-ho-ho",
  "drumroll",
  "slide-whistle",
  "boing",
] as const;
export type TransitionSound = (typeof TRANSITION_SOUNDS)[number];

/**
 * One handover. `surprise` picks a different look at every cut; `match` plays the
 * sound that goes with the look.
 */
export type Transition = {
  look: TransitionLook | "surprise";
  sound: TransitionSound | "match";
  /** Fades one song into the other under the look, the way a mix does. */
  fadeSongs?: boolean;
  /** How long that fade is. Unset is the default. */
  mixSeconds?: number;
};

export const DEFAULT_MIX_SECONDS = 3;
export const MIN_MIX_SECONDS = 0.2;
export const MAX_MIX_SECONDS = 8;

/** What a setlist did before transitions could be chosen: the plain whoosh. */
export const DEFAULT_TRANSITION: Transition = { look: "none", sound: "whoosh" };

/** What plays as the first song starts. */
export const DEFAULT_OPENING: Transition = { look: "none", sound: "magical-elf" };

/** For previewing a handover, where only the cut between the songs should make a sound. */
export const SILENT_OPENING: Transition = { look: "none", sound: "none" };

/** The sounds that make the best entrance, offered first for the opening. */
export const OPENING_SOUNDS: readonly TransitionSound[] = ["magical-elf", "ho-ho-ho"];

export const LOOK_LABELS: Record<TransitionLook | "surprise", string> = {
  none: "Plain cut",
  mix: "Mix",
  sleigh: "Sleigh flyby",
  bells: "Giant bells",
  sparkle: "Sparkle burst",
  blizzard: "Blizzard",
  present: "Exploding present",
  stampede: "Reindeer stampede",
  "candy-cane": "Candy cane wipe",
  disco: "Disco ball drop",
  "santa-slam": "Santa slam",
  tinsel: "Tinsel curtain",
  surprise: "Surprise me",
};

export const LOOK_EMOJI: Record<TransitionLook | "surprise", string> = {
  none: "✂️",
  mix: "🎚️",
  sleigh: "🛷",
  bells: "🔔",
  sparkle: "✨",
  blizzard: "❄️",
  present: "🎁",
  stampede: "🦌",
  "candy-cane": "🍭",
  disco: "🪩",
  "santa-slam": "🎅",
  tinsel: "🎊",
  surprise: "🎲",
};

export const SOUND_LABELS: Record<TransitionSound | "match", string> = {
  none: "Silent",
  whoosh: "Whoosh",
  "sleigh-bells": "Sleigh bells",
  "sparkle-chime": "Sparkle burst",
  "magical-elf": "Magical elf",
  "ho-ho-ho": "Ho ho ho",
  drumroll: "Drum roll",
  "slide-whistle": "Slide whistle",
  boing: "Boing",
  match: "Goes with the look",
};

/** The sound each look plays when the sound is left on `match`. */
export const LOOK_SOUNDS: Record<TransitionLook, TransitionSound> = {
  none: "whoosh",
  mix: "none",
  sleigh: "sleigh-bells",
  bells: "sleigh-bells",
  sparkle: "sparkle-chime",
  blizzard: "whoosh",
  present: "drumroll",
  stampede: "slide-whistle",
  "candy-cane": "boing",
  disco: "drumroll",
  "santa-slam": "ho-ho-ho",
  tinsel: "magical-elf",
};
