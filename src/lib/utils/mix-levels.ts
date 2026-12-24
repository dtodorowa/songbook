import type { MixClip } from "./mix-timeline";

/** Even a hard cut gets this much fade, or the speaker clicks. */
const DECLICK_SECONDS = 0.005;

/** Halfway up an even fade. Two of these crossing keep the loudness level. */
export const EVEN_MIDDLE = Math.SQRT1_2;
const LOWEST_MIDDLE = 0.03;
const HIGHEST_MIDDLE = 0.99;

/** Short of silent and of full volume, where the fade would turn into a jump. */
export function clampMiddle(level: number): number {
  return Math.min(HIGHEST_MIDDLE, Math.max(LOWEST_MIDDLE, level));
}

/** How far up a fade is at `progress` (0 to 1), bent to pass through `middle` at the halfway mark. */
export function fadeLevel(progress: number, middle = EVEN_MIDDLE): number {
  const clamped = Math.min(1, Math.max(0, progress));
  const bend = Math.log((Math.asin(clampMiddle(middle)) * 2) / Math.PI) / Math.log(0.5);
  return Math.sin((clamped ** bend * Math.PI) / 2);
}

type Fades = Pick<
  MixClip,
  "start" | "end" | "fadeIn" | "fadeOut" | "fadeInMiddle" | "fadeOutMiddle"
>;

export function fadeInLevel(clip: Fades, into: number): number {
  return fadeLevel(into / Math.max(DECLICK_SECONDS, clip.fadeIn), clip.fadeInMiddle);
}

export function fadeOutLevel(clip: Fades, into: number): number {
  const left = clip.end - clip.start - into;
  return fadeLevel(left / Math.max(DECLICK_SECONDS, clip.fadeOut), clip.fadeOutMiddle);
}

const CURVE_POINTS = 64;

/** Samples a fade between two moments of a clip, for Web Audio to follow. */
export function levelCurve(level: (into: number) => number, from: number, to: number) {
  return Float32Array.from({ length: CURVE_POINTS }, (_, index) =>
    level(from + ((to - from) * index) / (CURVE_POINTS - 1))
  );
}

/** When a clip's fade in is over, and when its fade out begins, in seconds into it. */
export function steadyStretch(clip: Fades): { from: number; to: number } {
  return {
    from: Math.max(DECLICK_SECONDS, clip.fadeIn),
    to: clip.end - clip.start - Math.max(DECLICK_SECONDS, clip.fadeOut),
  };
}

const LINE_POINTS = 24;

/** The fades as a line over a clip drawn `width` by `height` pixels, full volume along the top. */
export function fadeLine(clip: Fades, width: number, height: number): string {
  const length = clip.end - clip.start;
  const steps = Array.from({ length: LINE_POINTS + 1 }, (_, index) => index / LINE_POINTS);
  const points = [
    ...steps.map((step) => ({
      into: step * clip.fadeIn,
      level: fadeLevel(step, clip.fadeInMiddle),
    })),
    ...steps.map((step) => ({
      into: length - clip.fadeOut + step * clip.fadeOut,
      level: fadeLevel(1 - step, clip.fadeOutMiddle),
    })),
  ];
  return points
    .map(
      ({ into, level }) =>
        `${((into / length) * width).toFixed(1)},${((1 - level) * height).toFixed(1)}`
    )
    .join(" ");
}
