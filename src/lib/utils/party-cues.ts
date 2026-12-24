import { SUGGESTED_CUES, type PartyCues } from "$lib/data/party-cues";

/** One cue per line, blank lines dropped. */
export function parseCues(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

/** What to show after a last line: nothing while cues are off, the suggested ones until some are typed. */
export function cueWords(cues: PartyCues): string[] {
  if (!cues.on) return [];
  return cues.words.length ? cues.words : SUGGESTED_CUES;
}
