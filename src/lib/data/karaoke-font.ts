/** The typefaces karaoke lyrics can be set in. All of them cover Cyrillic as well as Latin. */
export const KARAOKE_FONTS = [
  "clean",
  "rounded",
  "poster",
  "elegant",
  "handwritten",
  "retro",
] as const;
export type KaraokeFont = (typeof KARAOKE_FONTS)[number];

/** A song's own font, or `default` to follow the one picked for every song. */
export const KARAOKE_FONT_CHOICES = ["default", ...KARAOKE_FONTS] as const;
export type KaraokeFontChoice = (typeof KARAOKE_FONT_CHOICES)[number];

export const DEFAULT_KARAOKE_FONT: KaraokeFont = "clean";

type FontFace = { label: string; family: string; letterSpacing: string };

/** Script fonts keep their natural spacing: tightening it breaks the joins between letters. */
export const KARAOKE_FONT_FACES: Record<KaraokeFont, FontFace> = {
  clean: {
    label: "Clean",
    family: '"Geist Variable", ui-sans-serif, system-ui, sans-serif',
    letterSpacing: "-0.04em",
  },
  rounded: {
    label: "Rounded",
    family: '"Nunito Variable", ui-rounded, system-ui, sans-serif',
    letterSpacing: "-0.02em",
  },
  poster: {
    label: "Poster",
    family: '"Oswald Variable", Impact, sans-serif',
    letterSpacing: "0",
  },
  elegant: {
    label: "Elegant",
    family: '"Playfair Display Variable", Georgia, serif',
    letterSpacing: "-0.01em",
  },
  handwritten: {
    label: "Handwritten",
    family: '"Caveat Variable", cursive',
    letterSpacing: "0",
  },
  retro: {
    label: "Retro",
    family: '"Lobster", cursive',
    letterSpacing: "0",
  },
};
