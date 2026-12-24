// Breaking a few big words into lines that fill a box.

/** Every way to break the words into exactly `count` lines, keeping their order. */
function lineBreaks(words: readonly string[], count: number): string[][] {
  if (count === 1) return [[words.join(" ")]];
  const breaks: string[][] = [];
  for (let taken = 1; taken <= words.length - count + 1; taken++) {
    const first = words.slice(0, taken).join(" ");
    for (const rest of lineBreaks(words.slice(taken), count - 1)) breaks.push([first, ...rest]);
  }
  return breaks;
}

function wordsOf(text: string): string[] {
  return text.trim().split(/\s+/);
}

export function longestLine(lines: readonly string[]): number {
  return Math.max(...lines.map((line) => line.length));
}

/** One line while it's at most `lineLength` characters, otherwise two as even as they go. */
export function oneOrTwoLines(text: string, lineLength: number): string[] {
  const words = wordsOf(text);
  if (words.length === 1 || words.join(" ").length <= lineLength) return [words.join(" ")];
  return lineBreaks(words, 2).reduce((best, lines) =>
    longestLine(lines) < longestLine(best) ? lines : best
  );
}

export type FitBox = {
  width: number;
  height: number;
  /** Distance between lines, as a multiple of the font size. */
  lineHeight: number;
  maxLines: number;
};

/** The line breaks that let the text be biggest in the box. `widthAt1` measures at font size 1. */
export function fitLines(
  text: string,
  widthAt1: (line: string) => number,
  { width, height, lineHeight, maxLines }: FitBox
): { lines: string[]; size: number } {
  const words = wordsOf(text);
  let best = { lines: [words.join(" ")], size: 0 };
  for (let count = 1; count <= Math.min(maxLines, words.length); count++) {
    for (const lines of lineBreaks(words, count)) {
      const widest = Math.max(...lines.map(widthAt1));
      const size = Math.min(width / widest, height / (count * lineHeight));
      if (size > best.size) best = { lines, size };
    }
  }
  return best;
}
