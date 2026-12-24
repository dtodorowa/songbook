/** The rate a recording is read at to draw it. Far too low to listen to. */
export const SAMPLE_RATE = 8000;
export const PEAKS_PER_SECOND = 100;

const FULL_SCALE = 32768;

/** How loud each hundredth of a second gets, 0 to 255. */
export function peaksOf(samples: Int16Array): number[] {
  const step = SAMPLE_RATE / PEAKS_PER_SECOND;
  return Array.from({ length: Math.ceil(samples.length / step) }, (_, index) => {
    let loudest = 0;
    const end = Math.min(samples.length, (index + 1) * step);
    for (let sample = index * step; sample < end; sample++) {
      loudest = Math.max(loudest, Math.abs(samples[sample]));
    }
    return Math.min(255, Math.round((loudest / FULL_SCALE) * 255));
  });
}

/** The loudest peak between two moments, 0 to 1. Always looks at one peak at least. */
export function loudestBetween(
  peaks: readonly number[],
  peaksPerSecond: number,
  from: number,
  to: number
): number {
  const first = Math.max(0, Math.floor(from * peaksPerSecond));
  const last = Math.max(first + 1, Math.floor(to * peaksPerSecond));
  let loudest = 0;
  for (let index = first; index < Math.min(last, peaks.length); index++) {
    loudest = Math.max(loudest, peaks[index]);
  }
  return loudest / 255;
}
