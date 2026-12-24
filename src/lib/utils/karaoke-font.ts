import {
  DEFAULT_KARAOKE_FONT,
  KARAOKE_FONT_FACES,
  KARAOKE_FONTS,
  type KaraokeFont,
  type KaraokeFontChoice,
} from "$lib/data/karaoke-font";

/** The font a song is sung in: its own, or the one picked for every song. */
export function resolveKaraokeFont(choice: KaraokeFontChoice, everySong: KaraokeFont): KaraokeFont {
  return choice === "default" ? everySong : choice;
}

/** Read the saved font, falling back when nothing is saved or that font is gone. */
export function parseKaraokeFont(saved: string | null): KaraokeFont {
  return KARAOKE_FONTS.find((font) => font === saved) ?? DEFAULT_KARAOKE_FONT;
}

/**
 * An inline style, because Christmas mode's Comic Sans rule outranks utility classes.
 * Lobster has no bold, so synthesis is off to stop the browser smearing a fake one.
 */
export function karaokeFontStyle(font: KaraokeFont): string {
  const { family, letterSpacing } = KARAOKE_FONT_FACES[font];
  return `font-family: ${family}; letter-spacing: ${letterSpacing}; font-synthesis: none;`;
}
