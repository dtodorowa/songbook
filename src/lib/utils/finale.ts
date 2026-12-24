// The end-of-night screens: pure numbers for SetlistFinale.svelte and its styles.

import {
  DEFAULT_FINALE,
  type FinaleIntensity,
  type FinaleSettings,
  type FinaleStyle,
} from "$lib/data/finale";
import type { SetlistEntry } from "./setlist";
import { knownSound } from "./transitions";

/** How hard each part of the end screen goes at an intensity. */
export type FinaleLevels = {
  flakes: number;
  /** Bulb size, 1 being the karaoke string. */
  bulbSize: number;
  /** How often the lights trade places. */
  blinkMs: number;
  /** How often a firework goes off. */
  fireworkMs: number;
  /** How often Santa flies past. */
  sleighMs: number;
  /** How long the snow takes to pile all the way up. */
  driftSeconds: number;
};

const LEVELS: Record<FinaleIntensity, FinaleLevels> = {
  cosy: {
    flakes: 70,
    bulbSize: 1.6,
    blinkMs: 2500,
    fireworkMs: 3000,
    sleighMs: 20000,
    driftSeconds: 90,
  },
  festive: {
    flakes: 170,
    bulbSize: 2.6,
    blinkMs: 450,
    fireworkMs: 800,
    sleighMs: 9000,
    driftSeconds: 40,
  },
  bonkers: {
    flakes: 320,
    bulbSize: 3.6,
    blinkMs: 160,
    fireworkMs: 300,
    sleighMs: 3500,
    driftSeconds: 15,
  },
};

export function finaleLevels(intensity: FinaleIntensity): FinaleLevels {
  return LEVELS[intensity] ?? LEVELS.festive;
}

type Random = () => number;

/** One falling flake. Positions in vw, sizes in px, times in seconds. */
export type Snowflake = {
  left: number;
  size: number;
  duration: number;
  /** Negative, so the screen starts full of snow instead of filling from the top. */
  delay: number;
  /** Sideways sway at the middle of the fall, in vw. */
  drift: number;
  /** Near flakes are big, fast and soft; far ones small, slow and sharp. */
  blur: number;
  opacity: number;
  /** The nearest flakes are drawn as crystals, the rest as soft dots. */
  crystal: boolean;
};

export function snowflakes(count: number, random: Random = Math.random): Snowflake[] {
  return Array.from({ length: count }, () => {
    const depth = random();
    const duration = 14 - depth * 9;
    return {
      left: random() * 100,
      size: 4 + depth * depth * 34,
      duration,
      delay: -random() * duration,
      drift: (random() - 0.5) * 16,
      blur: depth > 0.85 ? 3 : 0,
      opacity: 0.55 + depth * 0.45,
      crystal: depth > 0.8,
    };
  });
}

/**
 * The top edge of the snow piling up along the bottom, as an SVG path in a 100 by
 * 100 box: lumpy, so it reads as drifts rather than a white bar.
 */
export function snowdriftPath(bumps: number, random: Random = Math.random): string {
  const step = 100 / bumps;
  let path = "M 0 100 L 0 50";
  for (let index = 0; index < bumps; index++) {
    const x = (index + 1) * step;
    const crest = 10 + random() * 40;
    path += ` Q ${x - step / 2} ${crest} ${x} ${40 + random() * 20}`;
  }
  return `${path} L 100 100 Z`;
}

/** One line of the credits. */
export type Credit = { songId: string; title: string; artist: string };

/** Every song sung, once each however many parts of it the setlist plays. */
export function creditsFor(entries: readonly SetlistEntry[]): Credit[] {
  const songs = new Map(entries.map(({ song }) => [song.id, song]));
  return [...songs.values()].map(({ id, title, artist }) => ({ songId: id, title, artist }));
}

/** How long the credits take to roll past, slow enough to read every song. */
export function creditsSeconds(songs: number): number {
  return 13 + songs * 0.9;
}

/** How long the credits' opening words stay put before they roll. */
export const CREDITS_HOLD_SECONDS = 3;

const SHORTEST_ENDING_SECONDS = 10;

/**
 * Seconds a downloaded video goes on after the last song. An end screen that came in
 * over that song's music has already been up for `shownSeconds`.
 */
export function finaleVideoSeconds(style: FinaleStyle, songs: number, shownSeconds = 0): number {
  if (style !== "credits") return SHORTEST_ENDING_SECONDS;
  const credits = CREDITS_HOLD_SECONDS + creditsSeconds(songs) + 3;
  return Math.max(SHORTEST_ENDING_SECONDS, credits - shownSeconds);
}

/** A saved end screen with newer settings filled in and a retired sound put back to the default. */
export function knownFinale(finale: FinaleSettings): FinaleSettings {
  return { ...DEFAULT_FINALE, ...finale, sound: knownSound(finale.sound, DEFAULT_FINALE.sound) };
}
