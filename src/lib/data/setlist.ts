import type { FinaleSettings } from "./finale";
import type { KaraokeFont } from "./karaoke-font";
import type { SetlistMix } from "./mix";
import type { PartyCues } from "./party-cues";
import type { StartScreenSettings } from "./start-screen";
import type { Transition } from "./transition";

/**
 * Which part of a song a setlist plays. `sung` is the stretch the lyrics sync covers
 * (the whole song when it isn't synced); `custom` is in seconds, a null end playing
 * to the end of the video.
 */
export type PlayRange =
  { kind: "sung" } | { kind: "full" } | { kind: "custom"; start: number; end: number | null };

export const SUNG_PART: PlayRange = { kind: "sung" };

/** A video that plays quietly, with no lyrics, while people gather or after the last song. */
export type SetlistBackdrop = {
  youtubeId: string;
  label: string;
  /** 0 to 100. Backdrops chosen before this existed have none and play at the default. */
  volume?: number;
  /** Seconds into the video the loop starts from. Unset is the beginning. */
  start?: number;
  /** Seconds into the video the loop goes back from. Unset or null is the end of the video. */
  end?: number | null;
};

/** The font for every song on the device that shared it, since guests have no settings of their own. */
export type SharedLook = { font: KaraokeFont };

const REPEAT_SEPARATOR = "#";

// Random rather than counted, so a new repeat never picks up a removed one's settings.
export function repeatKey(songId: string): string {
  return `${songId}${REPEAT_SEPARATOR}${crypto.randomUUID()}`;
}

export function songIdOf(key: string): string {
  return key.split(REPEAT_SEPARATOR)[0];
}

/** An ordered run of songs to sing one after another, e.g. a Christmas night. */
export type Setlist = {
  id: string;
  title: string;
  /**
   * Entry keys in running order: the song's id, or `<song id>#<suffix>` when the song is
   * in the setlist again. A song deleted from the library is skipped, not removed.
   */
  songIds: string[];
  /** Per entry key. An entry without one plays its sung part. */
  ranges: Record<string, PlayRange>;
  /** The handover between every two songs, unless the incoming song has its own. */
  transition: Transition;
  /** Per incoming entry key: the handover into that song. */
  transitions: Record<string, Transition>;
  /** What plays as the first song starts. */
  opening: Transition;
  /** The screen with the Start button. */
  startScreen: StartScreenSettings;
  /** Words over the music left after a song's last line. */
  partyCues: PartyCues;
  /** How the end screen looks once the last song is done. */
  finale: FinaleSettings;
  /** Loops behind the Start button until the singing begins. */
  lobby: SetlistBackdrop | null;
  /** Loops after the last song until the run is closed. */
  ending: SetlistBackdrop | null;
  /** The songs arranged by hand on a timeline. Unset plays the transitions instead. */
  mix?: SetlistMix | null;
  /** Sung with the Christmas look or without it. Unset follows the app's Christmas mode. */
  christmas?: boolean;
  /** Set while anyone with the link can sing it. Unset keeps it private. */
  shared?: SharedLook | null;
  createdAt: number;
  updatedAt: number;
};
