import type { Transition } from "$lib/data/transition";
import type { FirstLine } from "./karaoke-gaps";
import { carriesOn, type PlacedClip } from "./mix-timeline";
import { coverSecondsOf, TRANSITION_MS, UNDRAWN_LOOKS } from "./transitions";

// Following a mix while it's sung: which song has the screen, and when the next takes it.

/** The lyrics change this long before the middle of a crossfade, so the first line can be read. */
const LYRICS_EARLY_SECONDS = 0.4;

export function overlapInto(clip: PlacedClip): number {
  return Math.max(0, -clip.gap);
}

/** When a clip becomes the current song: as it starts, or partway through a crossfade. */
export function takesOverAt(clip: PlacedClip): number {
  return clip.at + Math.max(0, overlapInto(clip) / 2 - LYRICS_EARLY_SECONDS);
}

/**
 * Where a clip stops being sung, in its own recording: once the next one has the screen,
 * even if its sound is still fading out.
 */
export function lyricsEndAt(clip: PlacedClip, next: PlacedClip | undefined): number {
  if (!next) return clip.end;
  return Math.min(clip.end, clip.start + takesOverAt(next) - clip.at);
}

export function firstLineOf(clip: PlacedClip): FirstLine | null {
  return clip.firstLineAt == null ? null : { at: clip.firstLineAt, partStart: clip.start };
}

export function currentClipIndex(clips: readonly PlacedClip[], time: number): number {
  return Math.max(
    0,
    clips.findLastIndex((clip) => takesOverAt(clip) <= time)
  );
}

/** Whether the handover into a clip should be on screen by now, given how long it takes to cover it. */
export function handoverDue(
  clips: readonly PlacedClip[],
  index: number,
  time: number,
  coverSeconds: number
): boolean {
  const clip = clips.at(index);
  if (!clip || carriesOn(clips[index - 1], clip)) return false;
  return time >= takesOverAt(clip) - coverSeconds;
}

/** A run at one moment: where the song on screen is, and the one coming up. */
export type RunMoment = {
  playhead: number;
  segment: { start: number; end: number | null };
  lyricsEnd: number | null;
  firstLine: FirstLine | null;
  nextStart: number;
  /** Where the next song will be in its recording, counting up to its start. */
  nextPlayhead: number;
  nextLyricsEnd: number | null;
  nextFirstLine: FirstLine | null;
  /** Until the next song takes over, or null while the end isn't known yet. */
  secondsToCut: number | null;
};

export function mixMoment(clips: readonly PlacedClip[], index: number, time: number): RunMoment {
  const clip = clips[index];
  const next = clips.at(index + 1);
  return {
    playhead: clip.start + time - clip.at,
    segment: { start: clip.start, end: clip.end },
    lyricsEnd: lyricsEndAt(clip, next),
    firstLine: firstLineOf(clip),
    nextStart: next?.start ?? 0,
    nextPlayhead: next ? next.start + time - next.at : 0,
    nextLyricsEnd: next ? lyricsEndAt(next, clips.at(index + 2)) : null,
    nextFirstLine: next ? firstLineOf(next) : null,
    // A sound can ring on after the last song is over.
    secondsToCut: next ? takesOverAt(next) - time : Math.max(0, clip.at + clip.length - time),
  };
}

/** Whether the next song's lyrics follow with nothing covering the screen between them. */
export function mixesInto(transition: Transition): boolean {
  return UNDRAWN_LOOKS.some((look) => look === transition.look);
}

/** Seconds a handover plays for once it has started. */
const HANDOVER_SECONDS = TRANSITION_MS / 1000;

/** A handover on the timeline. A plain cut or a mix draws nothing, so it has no length. */
export type HandoverMoment = { index: number; at: number; length: number; coverSeconds: number };

/**
 * Every handover of a mix, in order. The first is the opening, which plays over the first
 * song instead of ahead of a cut. The halves of a split have none between them.
 */
export function handoverMoments(
  clips: readonly PlacedClip[],
  transitions: readonly Transition[]
): HandoverMoment[] {
  return clips.flatMap((clip, index) => {
    if (carriesOn(clips[index - 1], clip)) return [];
    const coverSeconds = coverSecondsOf(transitions[index]);
    const at = index === 0 ? clip.at : takesOverAt(clip) - coverSeconds;
    return [{ index, at, length: coverSeconds > 0 ? HANDOVER_SECONDS : 0, coverSeconds }];
  });
}

/**
 * The handover on screen at a moment, and whether it has yet to cover the screen.
 */
export function handoverAt(
  clips: readonly PlacedClip[],
  transitions: readonly Transition[],
  time: number
): { index: number; covering: boolean } | null {
  const current = handoverMoments(clips, transitions).findLast(
    ({ at, length }) => time >= at && time < at + length
  );
  if (!current) return null;
  return { index: current.index, covering: time < current.at + current.coverSeconds };
}

/** The moment a clip takes the screen, on its own clock and on the clock of the one before. */
export function cutInto(clips: readonly PlacedClip[], index: number) {
  const clip = clips[index];
  const previous = clips[index - 1];
  const at = takesOverAt(clip);
  return {
    outgoingAt: previous.start + at - previous.at,
    incomingAt: clip.start + at - clip.at,
  };
}
