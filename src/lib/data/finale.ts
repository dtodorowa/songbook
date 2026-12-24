import type { TransitionSound } from "./transition";

/** The end screens to pick from. Each works with or without words. */
export const FINALE_STYLES = ["party", "credits", "frost", "fireworks"] as const;
export type FinaleStyle = (typeof FINALE_STYLES)[number];

export const FINALE_STYLE_LABELS: Record<FinaleStyle, { label: string; hint: string }> = {
  party: { label: "Christmas party", hint: "Snow, fireworks, giant lights and Santa flying past." },
  credits: { label: "Credits", hint: "Every song you sang rolls by, like the end of a film." },
  frost: {
    label: "Frosted window",
    hint: "The screen frosts over and your words are drawn in it.",
  },
  fireworks: {
    label: "Firework words",
    hint: "A rocket bursts and the sparks settle into your words.",
  },
};

/** How much is going on at once at the Christmas party. */
export const FINALE_INTENSITIES = ["cosy", "festive", "bonkers"] as const;
export type FinaleIntensity = (typeof FINALE_INTENSITIES)[number];

/** The things the Christmas party can show, each on or off. */
export const FINALE_PARTS = ["lights", "snow", "snowdrift", "fireworks", "sleigh"] as const;
export type FinalePart = (typeof FINALE_PARTS)[number];

/** A setlist's end screen. */
export type FinaleSettings = {
  style: FinaleStyle;
  intensity: FinaleIntensity;
  parts: Record<FinalePart, boolean>;
  /** Big words in the middle. Empty shows none. */
  message: string;
  /** A smaller line under them. Empty shows none. */
  note: string;
  /** Come in as the last song's singing stops, over its music, instead of after it. */
  overLastSong: boolean;
  /** Plays as the end screen opens. */
  sound: TransitionSound;
};

export const DEFAULT_FINALE: FinaleSettings = {
  style: "party",
  intensity: "festive",
  parts: { lights: true, snow: true, snowdrift: true, fireworks: true, sleigh: true },
  message: "",
  note: "",
  overLastSong: true,
  sound: "ho-ho-ho",
};

export const INTENSITY_LABELS: Record<FinaleIntensity, string> = {
  cosy: "Cosy",
  festive: "Festive",
  bonkers: "Bonkers",
};

export const PART_LABELS: Record<FinalePart, string> = {
  lights: "Giant lights",
  snow: "Blizzard",
  snowdrift: "Snow piling up",
  fireworks: "Fireworks",
  sleigh: "Santa's sleigh",
};
