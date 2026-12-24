import type { ResolvedEvent } from "$lib/data/lyrics-sync";
import { BREATH_MAX_SECONDS } from "./karaoke-gaps";
import type { VoiceGroup } from "./voice-groups";

const TOP = 0;
const BOTTOM = 1;
export type Slot = typeof TOP | typeof BOTTOM;

/** The first line of a part that was already waiting in a slot under the song before it. */
export type OpeningLine = { lineIndex: number; slot: Slot };

/** The next song's opening line, waiting while this one's last line is sung. */
export type UpcomingLine = OpeningLine & { songKey: string; text: string };

export const otherSlot = (slot: Slot): Slot => (slot === TOP ? BOTTOM : TOP);

/**
 * Where the next song's first line goes when no transition covers the change. Coming
 * in within a breath, it waits in the slot the last line leaves free. After a longer
 * wait it starts at the top, like any line after a break.
 */
export function openingSlot(finalLineSlot: Slot, waitSeconds: number): Slot {
  return waitSeconds >= BREATH_MAX_SECONDS ? TOP : otherSlot(finalLineSlot);
}

/**
 * The karaoke teleprompter's two fixed slots, the way karaoke machines lay out
 * lyrics. The line being sung sits in one slot and the next waits in the other; when
 * a line is done, its slot is refilled in place with the line after next. So the sung
 * line alternates top, bottom, top, and the eye only ever hops between two spots.
 */
export type KaraokeSlots = {
  /** Line index shown in the top and bottom slot (null when there is none). */
  slots: [number | null, number | null];
  /** Which slot holds the anchor line: the one being sung, or counted toward. */
  current: Slot;
};

/** The lines that open the song or come in after an instrumental gap. */
export function phraseStarts(events: readonly ResolvedEvent[]): Set<number> {
  const starts = new Set<number>();
  events.forEach(({ lineIndex }, index) => {
    if (lineIndex != null && events[index - 1]?.lineIndex == null) starts.add(lineIndex);
  });
  return starts;
}

/**
 * The slot each line is sung in. They alternate, except where that would read bottom
 * to top: a line after a gap starts over at the top, with its countdown above it, and
 * a voice joining in always comes in below the line it's sung over. An `opening` line
 * is sung where it already waits.
 */
export function lineSlots(
  groups: readonly VoiceGroup[],
  startsOver: ReadonlySet<number>,
  opening: OpeningLine | null = null
): Map<number, Slot> {
  const slots = new Map<number, Slot>();
  let previous: Slot = BOTTOM;
  for (const group of groups) {
    const [first, ...joining] = group;
    const fromTop: boolean = joining.length > 0 || startsOver.has(first) || previous === BOTTOM;
    previous = fromTop ? TOP : BOTTOM;
    if (first === opening?.lineIndex && joining.length === 0) previous = opening.slot;
    slots.set(first, previous);
    for (const lineIndex of joining) {
      previous = BOTTOM;
      slots.set(lineIndex, previous);
    }
  }
  return slots;
}

type OnScreen = {
  litLines?: readonly number[];
  /** Lines that come in after a break, from `phraseStarts`. */
  startsOver?: ReadonlySet<number>;
  /** The anchor line isn't sung yet: a bar is filling above it. */
  countingDown?: boolean;
};

/**
 * What both slots show. Voices sung together fill them both, so nothing waits. Nothing
 * waits before a break either: its next line comes in at the top once the break starts,
 * rather than showing at the bottom first and then having to move. And nothing shows above
 * a line being counted down to, or it would read as the one to sing first.
 */
export function karaokeSlots(
  slotOf: ReadonlyMap<number, Slot>,
  anchorLine: number | null,
  { litLines = [], startsOver = new Set(), countingDown = false }: OnScreen = {}
): KaraokeSlots {
  const sungOrder = [...slotOf.keys()];
  const position = anchorLine == null ? 0 : Math.max(0, sungOrder.indexOf(anchorLine));
  const anchor = sungOrder[position] ?? null;
  const current = (anchor == null ? null : slotOf.get(anchor)) ?? TOP;
  const previous = sungOrder[position - 1];
  const sungOverPrevious = previous != null && litLines.includes(previous);
  const next = sungOrder[position + 1] ?? null;
  const comesAfterBreak = next != null && startsOver.has(next);
  const wouldReadFirst = countingDown && current === BOTTOM;
  const waiting = comesAfterBreak || wouldReadFirst ? null : next;
  const other = sungOverPrevious ? previous : waiting;
  return { slots: current === TOP ? [anchor, other] : [other, anchor], current };
}
