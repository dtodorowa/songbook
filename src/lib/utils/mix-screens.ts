import { SOUND_SECONDS } from "$lib/audio/sound-clips";
import type { FinaleSettings } from "$lib/data/finale";
import type { SetlistBackdrop } from "$lib/data/setlist";
import type { Song } from "$lib/data/song";
import type { StartScreenSettings } from "$lib/data/start-screen";
import type { Transition } from "$lib/data/transition";
import type { Credit } from "./finale";
import { firstLineOf } from "./mix-run";
import type { MixClip, PlacedClip, PlacedSound } from "./mix-timeline";
import { lyricsOfPart } from "./part-lyrics";
import type { StartFacts } from "./start-screen";
import { openingOf, transitionInto, type TransitionSettings } from "./transitions";

// What a show puts around and between the songs of a mix.

/** Everything the start and end screens are drawn from. */
export type ShowScreens = {
  startScreen: StartScreenSettings;
  facts: StartFacts;
  finale: FinaleSettings;
  credits: Credit[];
  lobby: SetlistBackdrop | null;
  /** The video the night ends on. */
  ending: SetlistBackdrop | null;
};

/** The handover into each clip. The first clip's is the setlist's opening. */
export function transitionsOf(
  clips: readonly Pick<MixClip, "key">[],
  settings: TransitionSettings
): Transition[] {
  return clips.map((clip, index) =>
    index === 0 ? openingOf(settings) : transitionInto(settings, clip.key)
  );
}

export type EndScreenMoment = { at: number; sound: PlacedSound | null };

/** When the end screen comes up: over the last song's outro, or once everything is over. */
export function endScreenMoment(
  lastClip: PlacedClip | undefined,
  lastSong: Song | undefined,
  finale: Pick<FinaleSettings, "overLastSong" | "sound">,
  length: number
): EndScreenMoment {
  if (!lastClip || !lastSong) return { at: length, sound: null };
  const { singingEnd } = lyricsOfPart({
    song: lastSong,
    startsAt: lastClip.start,
    endsAt: lastClip.end,
    firstLine: firstLineOf(lastClip),
  });
  const overSong = finale.overLastSong && singingEnd != null;
  const at = overSong ? Math.min(length, lastClip.at + singingEnd - lastClip.start) : length;
  if (finale.sound === "none") return { at, sound: null };
  const sound: PlacedSound = {
    id: "end-screen",
    sound: finale.sound,
    clipKey: lastClip.key,
    offset: at - lastClip.at,
    volume: 1,
    at,
    length: SOUND_SECONDS[finale.sound],
  };
  return { at, sound };
}
