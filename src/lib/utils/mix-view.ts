import type { SyncEvent } from "$lib/data/lyrics-sync";
import { eventsFrom } from "./karaoke-gaps";
import type { MixClip } from "./mix-timeline";

// How the mix timeline is drawn: zoom, ruler ticks, colours and the words on a clip.

export const MAX_ZOOM = 200;
export const DEFAULT_ZOOM = 12;

/** The zoom, in pixels a second, that shows the whole timeline. */
export function zoomToFit(seconds: number, width: number): number {
  if (seconds <= 0 || width <= 0) return DEFAULT_ZOOM;
  return Math.min(MAX_ZOOM, width / seconds);
}

/** Zoom steps feel even when each multiplies, so the slider runs on a log scale from 0 to 1. */
export function zoomAt(position: number, lowest: number): number {
  return lowest * (MAX_ZOOM / lowest) ** position;
}

export function zoomPosition(zoom: number, lowest: number): number {
  if (lowest >= MAX_ZOOM) return 0;
  return Math.log(zoom / lowest) / Math.log(MAX_ZOOM / lowest);
}

const TICK_STEPS = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300];
const MIN_TICK_GAP_PX = 70;

/** The labelled moments between two times, spaced so the labels never touch. */
export function rulerTicks(from: number, to: number, zoom: number): number[] {
  const step = TICK_STEPS.find((candidate) => candidate * zoom >= MIN_TICK_GAP_PX) ?? 600;
  const first = Math.max(0, Math.ceil(from / step));
  const count = Math.max(0, Math.floor(to / step) - first + 1);
  return Array.from({ length: count }, (_, index) => (first + index) * step);
}

/** Golden-angle steps, so songs next to each other never look alike. */
const HUE_STEP = 137.5;

/** A hue per recording, the same for every part of it. */
export function songHues(clips: readonly MixClip[]): Record<string, number> {
  const ids = [...new Set(clips.map((clip) => clip.youtubeId))].sort();
  return Object.fromEntries(ids.map((id, index) => [id, (200 + index * HUE_STEP) % 360]));
}

export type ClipLine = { t: number; text: string };

/** Every line a clip sings, in order. One already under way counts as starting with it. */
export function linesOfClip(
  events: readonly SyncEvent[],
  { start, end }: Pick<MixClip, "start" | "end">
): ClipLine[] {
  const texts = new Map<number, string>();
  const inOrder = [...events].sort((a, b) => a.t - b.t);
  const resolved = inOrder.map((event) => {
    if (event.kind === "silence") return { t: event.t, lineIndex: null };
    texts.set(event.lineIndex, event.lineText);
    return { t: event.t, lineIndex: event.lineIndex };
  });
  return eventsFrom(resolved, start).flatMap(({ t, lineIndex }) =>
    lineIndex != null && t < end ? [{ t, text: texts.get(lineIndex) ?? "" }] : []
  );
}

/** The line chosen to start on, or the clip's own first one when none after it was. */
export function chosenFirstLine(
  lines: readonly ClipLine[],
  firstLineAt: number | undefined
): ClipLine | undefined {
  if (firstLineAt == null) return lines.at(0);
  return lines.find((line) => line.t >= firstLineAt) ?? lines.at(0);
}

const MIN_WORDS_PX = 64;

/** A clip's sung lines with where they start, thinned out until they are readable. */
export function wordsOnClip(
  events: readonly SyncEvent[],
  { start, end }: Pick<MixClip, "start" | "end">,
  zoom: number
): { left: number; width: number; text: string }[] {
  const lines = events
    .flatMap((event) => (event.kind === "line" ? [event] : []))
    .filter((line) => line.t >= start && line.t < end)
    .sort((a, b) => a.t - b.t);
  return lines.flatMap((line, index) => {
    const until = lines.at(index + 1)?.t ?? end;
    const width = (until - line.t) * zoom;
    if (width < MIN_WORDS_PX) return [];
    return [{ left: (line.t - start) * zoom, width, text: line.lineText }];
  });
}

/** Room for a handover's emoji, however far out the zoom. */
const MIN_HANDOVER_PX = 32;
const HANDOVER_GAP_PX = 2;
const HANDOVER_NAME_MIN_PX = 140;

/** Where each handover is drawn. One that would cover the last is nudged along past it. */
export function handoverBoxes(
  handovers: readonly { at: number; length: number }[],
  zoom: number
): { left: number; width: number; showsName: boolean }[] {
  let free = 0;
  return handovers.map(({ at, length }) => {
    const left = Math.max(at * zoom, free);
    const width = Math.max(MIN_HANDOVER_PX, length * zoom);
    free = left + width + HANDOVER_GAP_PX;
    return { left, width, showsName: width >= HANDOVER_NAME_MIN_PX };
  });
}

/** Room to take hold of a sound, however short it is or far out the zoom. */
const MIN_SOUND_PX = 20;
/** Any narrower and a sound's name goes beside it. */
const NAME_INSIDE_MIN_PX = 120;
/** The most a name beside a sound takes up. */
const NAME_BESIDE_PX = 100;

/** How wide a sound is drawn, and whether its name fits in it. */
export function soundBox(seconds: number, zoom: number): { width: number; nameInside: boolean } {
  const width = Math.max(MIN_SOUND_PX, seconds * zoom);
  return { width, nameInside: width >= NAME_INSIDE_MIN_PX };
}

/** A row per sound, in the order given, so that none is drawn over another. */
export function soundRows(
  sounds: readonly { at: number; length: number }[],
  zoom: number
): number[] {
  const rowEnds: number[] = [];
  const rows = new Array<number>(sounds.length).fill(0);
  const inTime = sounds.map((sound, index) => ({ sound, index }));
  inTime.sort((a, b) => a.sound.at - b.sound.at);
  for (const { sound, index } of inTime) {
    const left = sound.at * zoom;
    const { width, nameInside } = soundBox(sound.length, zoom);
    const free = rowEnds.findIndex((end) => end <= left);
    const row = free < 0 ? rowEnds.length : free;
    rowEnds[row] = left + width + (nameInside ? 0 : NAME_BESIDE_PX);
    rows[index] = row;
  }
  return rows;
}
