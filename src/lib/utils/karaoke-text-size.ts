import { oneOrTwoLines } from "./text-fit";

/** How far the size slider goes, as a share of the recommended size. */
export const MIN_TEXT_SCALE = 0.5;
export const MAX_TEXT_SCALE = 1.6;
export const RECOMMENDED_TEXT_SCALE = 1;

/** Room at the sides of the lyrics, matching their padding in KaraokeStage. */
const SIDE_ROOM = 160;
const PHONE_SIDE_ROOM = 80;
const PHONE_BELOW = 768;

/** Two lyric lines of two rows each, and one row spare for the odd line that needs three. */
const ROWS = 5;
const ROW_HEIGHT = 1.25;
/** The share of the screen lyrics may fill, leaving the title and controls clear. */
const LYRICS_HEIGHT = 0.72;
/** One very long line shouldn't make every other line small. */
const LINES_THAT_FIT = 0.95;
const MIN_PIXELS = 24;

export type Screen = { width: number; height: number };

/** The width a lyric line needs to fit on two rows. `widthAt1` measures at font size 1. */
export function twoRowWidth(line: string, widthAt1: (text: string) => number): number {
  return Math.max(...oneOrTwoLines(line, 0).map(widthAt1));
}

/** The biggest size, in pixels, at which nearly every line fits on two rows of the screen. */
export function recommendedTextSize(twoRowWidths: readonly number[], screen: Screen): number {
  const tallest = (screen.height * LYRICS_HEIGHT) / (ROWS * ROW_HEIGHT);
  const sorted = [...twoRowWidths].sort((a, b) => a - b);
  const widest = sorted[Math.floor((sorted.length - 1) * LINES_THAT_FIT)];
  const sideRoom = screen.width < PHONE_BELOW ? PHONE_SIDE_ROOM : SIDE_ROOM;
  const size = widest ? Math.min(tallest, (screen.width - sideRoom) / widest) : tallest;
  return Math.round(Math.max(MIN_PIXELS, size));
}

/** Reads the saved sizes, dropping anything the slider couldn't have set. */
export function parseTextScales(saved: string | null): Record<string, number> {
  try {
    const parsed: unknown = JSON.parse(saved ?? "{}");
    if (typeof parsed !== "object" || parsed == null) return {};
    return Object.fromEntries(
      Object.entries(parsed).filter(
        ([, scale]) =>
          typeof scale === "number" && scale >= MIN_TEXT_SCALE && scale <= MAX_TEXT_SCALE
      )
    );
  } catch {
    return {};
  }
}
