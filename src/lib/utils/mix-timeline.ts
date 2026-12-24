import { SOUND_SECONDS } from "$lib/audio/sound-clips";
import { DEFAULT_CLIP, type MixSound, type SetlistMix } from "$lib/data/mix";
import type { PlayRange, Setlist } from "$lib/data/setlist";
import { playsOn } from "./karaoke-mix";
import { playedStretch, type SetlistEntry } from "./setlist";
import {
  coverSecondsOf,
  mixSecondsOf,
  openingOf,
  resolveTransition,
  transitionInto,
  type TransitionSettings,
} from "./transitions";

// The mix timeline: a setlist's parts laid end to end, each a gap or an overlap away
// from the one before it, so moving one carries everything after it along.

/** The shortest a clip can be trimmed to. */
export const MIN_CLIP_SECONDS = 0.5;

export type MixClip = {
  key: string;
  youtubeId: string;
  /** The whole recording's length, which is as far as the clip can be stretched. */
  songLength: number;
  /** Seconds into the recording the clip plays from and to. */
  start: number;
  end: number;
  gap: number;
  fadeIn: number;
  fadeOut: number;
  fadeInMiddle?: number;
  fadeOutMiddle?: number;
  volume: number;
  firstLineAt?: number;
};

export type Timeline = { clips: MixClip[]; sounds: MixSound[] };

/** A clip with where it falls on the timeline. */
export type PlacedClip = MixClip & { at: number; length: number };
export type PlacedSound = MixSound & { at: number; length: number };

/** Seconds per YouTube id, measured from the downloaded audio. */
export type SongLengths = Readonly<Record<string, number>>;

function clamp(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(high, value));
}

/** Milliseconds are finer than anyone can hear, and keep the saved file readable. */
function rounded(seconds: number): number {
  return Math.round(seconds * 1000) / 1000;
}

/** Puts every clip back within what its recording and its neighbours allow. */
export function fitClips(clips: readonly MixClip[]): MixClip[] {
  let previousLength: number | null = null;
  return clips.map((clip) => {
    const start = clamp(clip.start, 0, Math.max(0, clip.songLength - MIN_CLIP_SECONDS));
    const end = clamp(clip.end, start + MIN_CLIP_SECONDS, Math.max(clip.songLength, start));
    const length = end - start;
    const lowestGap: number =
      previousLength == null ? 0 : MIN_CLIP_SECONDS - Math.min(previousLength, length);
    previousLength = length;
    const fadeIn = clamp(clip.fadeIn, 0, length);
    return {
      ...clip,
      start: rounded(start),
      end: rounded(end),
      gap: rounded(Math.max(clip.gap, Math.min(0, lowestGap))),
      fadeIn: rounded(fadeIn),
      fadeOut: rounded(clamp(clip.fadeOut, 0, length - fadeIn)),
    };
  });
}

export function placeClips(clips: readonly MixClip[]): PlacedClip[] {
  let endOfPrevious = 0;
  return clips.map((clip) => {
    const at = endOfPrevious + clip.gap;
    const length = clip.end - clip.start;
    endOfPrevious = at + length;
    return { ...clip, at, length };
  });
}

export function placeSounds(
  sounds: readonly MixSound[],
  clips: readonly PlacedClip[]
): PlacedSound[] {
  const starts = new Map(clips.map((clip) => [clip.key, clip.at]));
  return sounds.flatMap((sound) => {
    const clipStart = starts.get(sound.clipKey);
    if (clipStart == null) return [];
    const length = sound.length ?? SOUND_SECONDS[sound.sound];
    return [{ ...sound, at: Math.max(0, clipStart + sound.offset), length }];
  });
}

/** When the last song or sound is over. */
export function timelineLength(
  clips: readonly PlacedClip[],
  sounds: readonly PlacedSound[]
): number {
  return Math.max(0, ...[...clips, ...sounds].map(({ at, length }) => at + length));
}

export function mixSeconds({ clips, sounds }: Timeline): number {
  const placed = placeClips(clips);
  return timelineLength(placed, placeSounds(sounds, placed));
}

/** Whether a clip carries straight on from the one before it, as two halves of a split do. */
export function carriesOn(previous: MixClip | undefined, clip: MixClip): boolean {
  return previous != null && Math.abs(clip.gap) < 0.05 && playsOn(previous, clip);
}

/** The saved mix as a timeline. Null until every recording's length is known. */
export function timelineFrom(
  entries: readonly SetlistEntry[],
  mix: SetlistMix,
  songLengths: SongLengths
): Timeline | null {
  const clips: MixClip[] = [];
  for (const entry of entries) {
    const songLength = songLengths[entry.song.youtubeId];
    if (songLength == null) return null;
    const { from, to } = playedStretch(entry);
    clips.push({
      ...(mix.clips[entry.key] ?? DEFAULT_CLIP),
      key: entry.key,
      youtubeId: entry.song.youtubeId,
      songLength,
      start: from,
      end: to ?? songLength,
    });
  }
  return { clips: fitClips(clips), sounds: mix.sounds };
}

/**
 * A first timeline that sounds like the setlist's transitions do: a fade becomes an
 * overlap centred on the same moment, and each transition's sound goes on its cut.
 */
export function seedTimeline(
  entries: readonly SetlistEntry[],
  settings: TransitionSettings,
  songLengths: SongLengths,
  newId: () => string = () => crypto.randomUUID()
): Timeline | null {
  const blank = timelineFrom(entries, { clips: {}, sounds: [], rangesBefore: {} }, songLengths);
  if (!blank) return null;
  const clips = blank.clips.map((clip) => ({ ...clip }));
  const sounds: MixSound[] = [];

  blank.clips.forEach((original, index) => {
    const clip = clips[index];
    const transition = index === 0 ? openingOf(settings) : transitionInto(settings, original.key);
    const fadeSeconds = index === 0 ? null : mixSecondsOf(transition);
    let offset = 0;

    if (fadeSeconds != null && !playsOn(blank.clips[index - 1], original)) {
      const outgoing = clips[index - 1];
      const half = fadeSeconds / 2;
      const runOn = Math.min(half, outgoing.songLength - outgoing.end);
      const runIn = Math.min(half, clip.start);
      outgoing.end += runOn;
      clip.start -= runIn;
      clip.gap = -(runOn + runIn);
      clip.fadeIn = runOn + runIn;
      outgoing.fadeOut = runOn + runIn;
      offset = runIn - coverSecondsOf(transition);
    }

    const { sound } = resolveTransition(transition);
    if (sound !== "none") {
      sounds.push({ id: newId(), sound, clipKey: clip.key, offset: rounded(offset), volume: 1 });
    }
  });
  return { clips: fitClips(clips), sounds };
}

export type SavedTimeline = Pick<Setlist, "songIds" | "ranges"> & { mix: SetlistMix };

/** Each entry's part as it is now, to keep from before a mix. */
export function rangesOf(entries: readonly SetlistEntry[]): Record<string, PlayRange> {
  return Object.fromEntries(entries.map((entry) => [entry.key, entry.range]));
}

/**
 * The entries cut in two since `entries` was read: the nearest one already there,
 * going back from each new clip of the same recording.
 */
function splitKeys(clips: readonly MixClip[], entryKeys: ReadonlySet<string>): Set<string> {
  const split = new Set<string>();
  clips.forEach((clip, index) => {
    if (entryKeys.has(clip.key)) return;
    const source = clips
      .slice(0, index)
      .findLast((other) => other.youtubeId === clip.youtubeId && entryKeys.has(other.key));
    if (source) split.add(source.key);
  });
  return split;
}

/** What a setlist stores of a timeline. A part that wasn't trimmed keeps its range as it was. */
export function savedTimeline(
  { clips, sounds }: Timeline,
  entries: readonly SetlistEntry[],
  rangesBefore: Readonly<Record<string, PlayRange>>
): SavedTimeline {
  const entriesByKey = new Map(entries.map((entry) => [entry.key, entry]));
  const split = splitKeys(clips, new Set(entriesByKey.keys()));
  const keptRanges = Object.entries(rangesBefore).filter(([key]) => !split.has(key));
  const saved: SavedTimeline = {
    songIds: clips.map((clip) => clip.key),
    ranges: {},
    mix: { clips: {}, sounds, rangesBefore: Object.fromEntries(keptRanges) },
  };
  for (const { key, start, end, songLength, youtubeId: _, ...settings } of clips) {
    saved.mix.clips[key] = settings;
    const entry = entriesByKey.get(key);
    const stretch = entry && playedStretch(entry);
    const untouched =
      stretch &&
      Math.abs(stretch.from - start) < 0.002 &&
      Math.abs((stretch.to ?? songLength) - end) < 0.002;
    if (!untouched) saved.ranges[key] = { kind: "custom", start, end };
    else if (entry.range.kind !== "sung") saved.ranges[key] = entry.range;
  }
  return saved;
}

/**
 * The parts to go back to when a mix is deleted. An entry the mix added or split
 * keeps the part it plays now, since the old one would sing its other half twice.
 */
export function rangesWithoutMix(
  ranges: Readonly<Record<string, PlayRange>>,
  mix: SetlistMix
): Record<string, PlayRange> {
  const restored = { ...ranges };
  for (const [key, range] of Object.entries(mix.rangesBefore)) {
    if (range.kind === "sung") delete restored[key];
    else restored[key] = range;
  }
  return restored;
}
