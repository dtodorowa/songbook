import type { KaraokeFontChoice } from "$lib/data/karaoke-font";
import type { KaraokePalette } from "$lib/data/karaoke-look";
import { playedStretch, type SetlistEntry } from "./setlist";

/** Two lines of one song, as they would stand on the karaoke screen. */
export type PreviewMoment = {
  songId: string;
  title: string;
  lines: string[];
  font: KaraokeFontChoice;
  palette: KaraokePalette;
};

const LINES_SHOWN = 2;

/** The first lines the setlist sings of each song, once per song. Unsynced songs have none. */
export function previewMoments(
  entries: readonly SetlistEntry[],
  palettes: readonly KaraokePalette[]
): PreviewMoment[] {
  const moments = new Map<string, PreviewMoment>();
  entries.forEach((entry, index) => {
    const { song } = entry;
    if (moments.has(song.id)) return;
    const { from, to } = playedStretch(entry);
    const lines = song.syncEvents
      .flatMap((event) => (event.kind === "line" ? [event] : []))
      .filter(({ t }) => t >= from && (to == null || t < to))
      .slice(0, LINES_SHOWN)
      .map((event) => event.lineText);
    if (!lines.length) return;
    moments.set(song.id, {
      songId: song.id,
      title: song.title,
      lines,
      font: song.karaokeFont,
      palette: palettes[index],
    });
  });
  return [...moments.values()];
}
