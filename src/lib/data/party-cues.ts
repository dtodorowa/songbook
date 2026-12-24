/** Big words that bounce over the music left after a song's last line. */
export type PartyCues = {
  on: boolean;
  /** Empty follows the suggested ones. */
  words: string[];
};

export const DEFAULT_PARTY_CUES: PartyCues = { on: false, words: [] };

export const SUGGESTED_CUES = [
  "Dance break!",
  "Air guitar!",
  "Clink your glasses!",
  "Hands in the air!",
  "Big finish!",
];
