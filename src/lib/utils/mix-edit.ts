import type { MixSoundName } from "$lib/data/mix";
import { clampMiddle } from "./mix-levels";
import {
  fitClips,
  MIN_CLIP_SECONDS,
  placeClips,
  placeSounds,
  type MixClip,
  type PlacedClip,
  type Timeline,
} from "./mix-timeline";

// Every edit the mix timeline offers, each returning a new timeline. Moving a clip
// carries the ones after it; trimming leaves everything else where it is.

/** Fades this close to the overlap still count as matching it. */
const LINKED_SECONDS = 0.05;

function overlapOf(clip: MixClip): number {
  return Math.max(0, -clip.gap);
}

/**
 * Fades that span exactly the overlap keep doing so as it changes, and a new overlap
 * starts out as a crossfade. Fades set to anything else are left alone.
 */
function followOverlap(before: readonly MixClip[], after: readonly MixClip[]): MixClip[] {
  const clips = after.map((clip) => ({ ...clip }));
  for (let index = 1; index < clips.length; index++) {
    const was = overlapOf(before[index]);
    const now = overlapOf(clips[index]);
    if (was === now) continue;
    const matched =
      Math.abs(before[index - 1].fadeOut - was) < LINKED_SECONDS &&
      Math.abs(before[index].fadeIn - was) < LINKED_SECONDS;
    if (was > 0 && !matched) continue;
    clips[index - 1].fadeOut = now;
    clips[index].fadeIn = now;
  }
  return clips;
}

function withClips(timeline: Timeline, change: (clips: MixClip[]) => void): Timeline {
  const changed = timeline.clips.map((clip) => ({ ...clip }));
  change(changed);
  const linked = followOverlap(timeline.clips, fitClips(changed));
  return { ...timeline, clips: fitClips(linked) };
}

function indexOf(timeline: Timeline, key: string): number {
  return timeline.clips.findIndex((clip) => clip.key === key);
}

/** Where a clip dragged by `seconds` lands in the order: past a clip once their middles cross. */
export function dropIndex(clips: readonly PlacedClip[], index: number, seconds: number): number {
  const middleOf = (clip: PlacedClip) => clip.at + clip.length / 2;
  const middle = middleOf(clips[index]) + seconds;
  return clips.filter(
    (other, otherIndex) =>
      otherIndex !== index &&
      (otherIndex < index ? middleOf(other) <= middle : middleOf(other) < middle)
  ).length;
}

/** A join left behind by reordering goes back to a plain cut. */
function plainJoin(clips: MixClip[], index: number) {
  const clip = clips.at(index);
  if (index >= clips.length || !clip) return;
  clip.gap = 0;
  clip.fadeIn = 0;
  delete clip.fadeInMiddle;
  if (index === 0) return;
  clips[index - 1].fadeOut = 0;
  delete clips[index - 1].fadeOutMiddle;
}

export function reorderClip(timeline: Timeline, from: number, to: number): Timeline {
  const clips = timeline.clips.map((clip) => ({ ...clip }));
  const [moved] = clips.splice(from, 1);
  plainJoin(clips, from);
  clips.splice(to, 0, moved);
  plainJoin(clips, to);
  plainJoin(clips, to + 1);
  return { ...timeline, clips: fitClips(clips) };
}

/** Slide a clip, and everything after it, or drop it in another place in the order. */
export function moveClip(timeline: Timeline, key: string, seconds: number): Timeline {
  const index = indexOf(timeline, key);
  if (index < 0) return timeline;
  const target = dropIndex(placeClips(timeline.clips), index, seconds);
  if (target !== index) return reorderClip(timeline, index, target);
  return withClips(timeline, (clips) => {
    clips[index].gap =
      index === 0 ? Math.max(0, clips[0].gap + seconds) : clips[index].gap + seconds;
  });
}

/**
 * Move a clip's left edge. The music under it stays put, so only the edge moves. The
 * first clip always starts the timeline, so there everything after it moves instead.
 */
export function trimStart(timeline: Timeline, key: string, seconds: number): Timeline {
  const index = indexOf(timeline, key);
  if (index < 0) return timeline;
  const clip = timeline.clips[index];
  const latest = clip.end - clip.start - MIN_CLIP_SECONDS;
  const moved = Math.max(-clip.start, Math.min(latest, seconds));
  const trimmed = withClips(timeline, (clips) => {
    clips[index].start += moved;
    if (index > 0) clips[index].gap += moved;
  });
  return {
    ...trimmed,
    sounds: trimmed.sounds.map((sound) =>
      sound.clipKey === key ? { ...sound, offset: sound.offset - moved } : sound
    ),
  };
}

/** Move a clip's right edge. The next clip stays put, so stretching over it overlaps them. */
export function trimEnd(timeline: Timeline, key: string, seconds: number): Timeline {
  const index = indexOf(timeline, key);
  if (index < 0) return timeline;
  const clip = timeline.clips[index];
  const shortest = clip.start + MIN_CLIP_SECONDS - clip.end;
  const moved = Math.max(shortest, Math.min(clip.songLength - clip.end, seconds));
  return withClips(timeline, (clips) => {
    clips[index].end += moved;
    if (index + 1 < clips.length) clips[index + 1].gap -= moved;
  });
}

export function setFade(
  timeline: Timeline,
  key: string,
  edge: "fadeIn" | "fadeOut",
  seconds: number
): Timeline {
  const clips = timeline.clips.map((clip) => {
    if (clip.key !== key) return clip;
    const other = edge === "fadeIn" ? clip.fadeOut : clip.fadeIn;
    const room = clip.end - clip.start - other;
    return { ...clip, [edge]: Math.max(0, Math.min(room, seconds)) };
  });
  return { ...timeline, clips: fitClips(clips) };
}

/** How loud a clip is halfway through a fade. Undefined goes back to an even crossover. */
export function setFadeMiddle(
  timeline: Timeline,
  key: string,
  edge: "fadeIn" | "fadeOut",
  level: number | undefined
): Timeline {
  const middle = level == null ? undefined : clampMiddle(level);
  const clips = timeline.clips.map((clip) =>
    clip.key === key ? { ...clip, [`${edge}Middle`]: middle } : clip
  );
  return { ...timeline, clips };
}

export function setClipVolume(timeline: Timeline, key: string, volume: number): Timeline {
  const clips = timeline.clips.map((clip) => (clip.key === key ? { ...clip, volume } : clip));
  return { ...timeline, clips };
}

/** Which line a clip's lyrics start on, by when it's sung. Undefined shows them all. */
export function setFirstLine(timeline: Timeline, key: string, at: number | undefined): Timeline {
  const clips = timeline.clips.map((clip) =>
    clip.key === key ? { ...clip, firstLineAt: at } : clip
  );
  return { ...timeline, clips };
}

/** Cut a clip in two at a moment on the timeline. Null when that isn't inside it. */
export function splitClip(
  timeline: Timeline,
  key: string,
  at: number,
  newKey: string
): Timeline | null {
  const clip = placeClips(timeline.clips).find((candidate) => candidate.key === key);
  if (!clip) return null;
  const into = at - clip.at;
  if (into < MIN_CLIP_SECONDS || into > clip.length - MIN_CLIP_SECONDS) return null;
  const clips = timeline.clips.flatMap((original) => {
    if (original.key !== key) return [original];
    const cut = original.start + into;
    return [
      { ...original, end: cut, fadeOut: 0, fadeOutMiddle: undefined },
      { ...original, key: newKey, start: cut, gap: 0, fadeIn: 0, fadeInMiddle: undefined },
    ];
  });
  const sounds = timeline.sounds.map((sound) =>
    sound.clipKey === key && sound.offset >= into
      ? { ...sound, clipKey: newKey, offset: sound.offset - into }
      : sound
  );
  return { clips: fitClips(clips), sounds };
}

/** Take a clip out and close up behind it. */
export function removeClip(timeline: Timeline, key: string): Timeline {
  const index = indexOf(timeline, key);
  if (index < 0) return timeline;
  const clips = timeline.clips.filter((clip) => clip.key !== key).map((clip) => ({ ...clip }));
  plainJoin(clips, index);
  return {
    clips: fitClips(clips),
    sounds: timeline.sounds.filter((sound) => sound.clipKey !== key),
  };
}

/** The clip a sound at this moment moves with: the last one to have started. */
function pinAt(timeline: Timeline, at: number): { clipKey: string; offset: number } | null {
  const clips = placeClips(timeline.clips);
  const clip = clips.findLast((candidate) => candidate.at <= at) ?? clips.at(0);
  return clip ? { clipKey: clip.key, offset: at - clip.at } : null;
}

export function addSound(
  timeline: Timeline,
  sound: MixSoundName,
  at: number,
  id: string
): Timeline {
  const pin = pinAt(timeline, at);
  if (!pin) return timeline;
  return { ...timeline, sounds: [...timeline.sounds, { id, sound, ...pin, volume: 1 }] };
}

export function moveSound(timeline: Timeline, id: string, seconds: number): Timeline {
  const placed = placeSounds(timeline.sounds, placeClips(timeline.clips));
  const moving = placed.find((sound) => sound.id === id);
  const pin = moving && pinAt(timeline, Math.max(0, moving.at + seconds));
  if (!pin) return timeline;
  const sounds = timeline.sounds.map((sound) => (sound.id === id ? { ...sound, ...pin } : sound));
  return { ...timeline, sounds };
}

export function setSoundVolume(timeline: Timeline, id: string, volume: number): Timeline {
  const sounds = timeline.sounds.map((sound) => (sound.id === id ? { ...sound, volume } : sound));
  return { ...timeline, sounds };
}

/** Swap a sound for another, which plays at its own length. */
export function changeSound(timeline: Timeline, id: string, name: MixSoundName): Timeline {
  const sounds = timeline.sounds.map((sound) => {
    if (sound.id !== id) return sound;
    const { length: _, ...kept } = sound;
    return { ...kept, sound: name };
  });
  return { ...timeline, sounds };
}

/** Any shorter and there is nothing to hear, or to take hold of. */
const MIN_SOUND_SECONDS = 0.1;

export function setSoundLength(timeline: Timeline, id: string, seconds: number): Timeline {
  const length = Math.round(Math.max(MIN_SOUND_SECONDS, seconds) * 1000) / 1000;
  const sounds = timeline.sounds.map((sound) => (sound.id === id ? { ...sound, length } : sound));
  return { ...timeline, sounds };
}

/** The whole number of repeats a length is closest to, in seconds. */
export function wholeRepeats(seconds: number, recordingSeconds: number): number {
  return Math.max(1, Math.round(seconds / recordingSeconds)) * recordingSeconds;
}

export function removeSound(timeline: Timeline, id: string): Timeline {
  return { ...timeline, sounds: timeline.sounds.filter((sound) => sound.id !== id) };
}

/** The nearest target within reach, or the value itself. */
export function snapTo(value: number, targets: readonly number[], reach: number): number {
  const nearest = targets
    .filter((target) => Math.abs(target - value) <= reach)
    .sort((a, b) => Math.abs(a - value) - Math.abs(b - value));
  return nearest.at(0) ?? value;
}
