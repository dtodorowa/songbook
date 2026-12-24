import type { ResolvedEvent } from "$lib/data/lyrics-sync";

/** Lyric lines sung over one another, in lyric order. Most lines are a group of one. */
export type VoiceGroup = number[];

/** Gather the sung lines into groups: a line marked together joins the one above it. */
export function voiceGroups(
  sungOrder: readonly number[],
  events: readonly Pick<ResolvedEvent, "lineIndex" | "together">[]
): VoiceGroup[] {
  const together = new Set(events.flatMap((event) => (event.together ? event.lineIndex : [])));
  const groups: VoiceGroup[] = [];
  for (const lineIndex of sungOrder) {
    const above = groups.at(-1);
    if (above && together.has(lineIndex)) above.push(lineIndex);
    else groups.push([lineIndex]);
  }
  return groups;
}

export type GroupSpot = "first" | "middle" | "last";

/** Where a line sits in its group, or null when it's sung on its own. */
export function groupSpot(groups: readonly VoiceGroup[], lineIndex: number): GroupSpot | null {
  const group = groups.find((members) => members.includes(lineIndex));
  if (!group || group.length === 1) return null;
  if (group[0] === lineIndex) return "first";
  return group.at(-1) === lineIndex ? "last" : "middle";
}

/**
 * Every line to light at time `t`: the latest one, plus the lines of its group that
 * started just before it. A line coming round again starts the group over, so a
 * repeated chorus doesn't open with its second voice already lit.
 */
export function litLinesAt(
  events: readonly ResolvedEvent[],
  groups: readonly VoiceGroup[],
  t: number
): number[] {
  let lit: number[] = [];
  for (const { t: start, lineIndex } of events) {
    if (start > t + 1e-6) break;
    if (lineIndex == null) {
      lit = [];
      continue;
    }
    const group = groups.find((members) => members.includes(lineIndex)) ?? [];
    const joinsLit = lit.length > 0 && group.includes(lit[0]) && !lit.includes(lineIndex);
    lit = joinsLit ? [...lit, lineIndex] : [lineIndex];
  }
  return lit;
}
