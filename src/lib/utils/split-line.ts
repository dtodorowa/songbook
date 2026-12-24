import type { SyncEvent } from "$lib/data/lyrics-sync";
import { replaceLine } from "./edit-line";

export const lineWords = (line: string): string[] => line.trim().split(/\s+/).filter(Boolean);

/** Break one lyric line in two, the second half starting at `wordIndex`. */
export function splitLyrics(lyrics: string, lineIndex: number, wordIndex: number): string {
  return replaceLine(lyrics, lineIndex, (row) => {
    const words = lineWords(row);
    if (wordIndex <= 0 || wordIndex >= words.length) return [row];
    return [words.slice(0, wordIndex).join(" "), words.slice(wordIndex).join(" ")];
  });
}

/** Where a line lands once `splitIndex` has become two lines. Its first half stays put. */
export const indexAfterSplit = (lineIndex: number, splitIndex: number): number =>
  lineIndex > splitIndex ? lineIndex + 1 : lineIndex;

/** Point the stamps at the split lyrics. The split line's stamps stay on its first half. */
export function splitEvents(events: SyncEvent[], splitIndex: number, lines: string[]): SyncEvent[] {
  return events.map((event) => {
    if (event.kind === "silence") return event;
    const lineIndex = indexAfterSplit(event.lineIndex, splitIndex);
    return { ...event, lineIndex, lineText: lines[lineIndex] };
  });
}
