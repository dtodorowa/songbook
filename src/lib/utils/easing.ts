export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** 0 to 1 with no jolt at either end. */
export function smooth(value: number): number {
  const at = clamp01(value);
  return at * at * at * (at * (at * 6 - 15) + 10);
}

/** How far through a stretch of time `seconds` is, eased at both ends. */
export function smoothBetween(seconds: number, from: number, length: number): number {
  return smooth((seconds - from) / length);
}
