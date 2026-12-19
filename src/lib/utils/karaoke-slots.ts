/**
 * The karaoke teleprompter's two fixed slots, the way karaoke machines lay out
 * lyrics: lines never move. The line being sung sits in one slot and the next
 * waits in the other; when a line is done, its slot is refilled in place with the
 * line after next. So the sung line alternates top, bottom, top, and the eye only
 * ever hops between two spots.
 */
export type KaraokeSlots = {
  /** Line index shown in the top and bottom slot (null when there is none). */
  slots: [number | null, number | null];
  /** Which slot holds the anchor line: the one being sung, or counted toward. */
  current: 0 | 1;
};

export function karaokeSlots(
  sungOrder: readonly number[],
  anchorLine: number | null
): KaraokeSlots {
  const position = anchorLine == null ? 0 : Math.max(0, sungOrder.indexOf(anchorLine));
  const current: 0 | 1 = position % 2 === 0 ? 0 : 1;
  const slots: [number | null, number | null] = [null, null];
  slots[current] = sungOrder[position] ?? null;
  slots[current === 0 ? 1 : 0] = sungOrder[position + 1] ?? null;
  return { slots, current };
}
