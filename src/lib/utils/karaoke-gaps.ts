import type { ResolvedEvent } from "$lib/data/lyrics-sync";

/** A gap shorter than this is a breath: no countdown, and the lines stay where they are. */
export const BREATH_MAX_SECONDS = 5;

/** Less of a line than this at the edge of a part is a rounded cut, not singing. */
const SLIVER_SECONDS = 0.3;

/** The events with every breath between two lines taken out, leaving the real breaks. */
export function withoutBreaths(events: readonly ResolvedEvent[]): ResolvedEvent[] {
  return events.filter((event, index) => {
    if (event.lineIndex != null) return true;
    const afterLine = events.slice(0, index).some((earlier) => earlier.lineIndex != null);
    const nextLine = events.slice(index + 1).find((later) => later.lineIndex != null);
    return !afterLine || !nextLine || nextLine.t - event.t >= BREATH_MAX_SECONDS;
  });
}

/**
 * The events a part starting at `start` still has to sing. A line already under way
 * there counts as starting with the part, unless the next one is about to take over.
 */
export function eventsFrom(events: readonly ResolvedEvent[], start: number): ResolvedEvent[] {
  const upcoming = events.filter((event) => event.t > start);
  const underWay = events.filter((event) => event.t <= start).at(-1);
  const nextLine = upcoming.find((event) => event.lineIndex != null);
  const nearlyOver = nextLine != null && nextLine.t - start < SLIVER_SECONDS;
  if (underWay?.lineIndex == null || nearlyOver) return upcoming;
  return [{ ...underWay, t: start }, ...upcoming];
}

/** A part's lyrics starting on a line of your choice instead of the first one sung. */
export type FirstLine = { at: number; partStart: number };

/** Waiting less than this for the chosen line isn't worth a countdown, so it's up at once. */
const FIRST_LINE_WAIT_SECONDS = 1;

/** Drops the lines before the chosen one, leaving silence where they were. */
export function eventsFromLine(
  events: readonly ResolvedEvent[],
  { at, partStart }: FirstLine
): ResolvedEvent[] {
  if (at <= partStart) return [...events];
  const [first, ...rest] = eventsFrom(events, at);
  if (!first) return [];
  if (first.t - partStart < FIRST_LINE_WAIT_SECONDS) return [{ ...first, t: partStart }, ...rest];
  return [{ t: partStart, lineIndex: null }, first, ...rest];
}

/** The events a part ending at `end` gets to. A line cut off as it starts is never sung. */
export function eventsUntil(events: readonly ResolvedEvent[], end: number): ResolvedEvent[] {
  return events.filter((event) => event.t < end - SLIVER_SECONDS);
}

/**
 * Karaoke reads the clock `lead` seconds ahead so lines light early. Silences are put
 * back by as much, or a line would go dark while its last word is still being sung.
 */
export function holdThroughLead(events: readonly ResolvedEvent[], lead: number): ResolvedEvent[] {
  return events.flatMap((event, index) => {
    if (event.lineIndex != null) return [event];
    const t = event.t + lead;
    const next = events[index + 1];
    return next && next.t <= t ? [] : [{ ...event, t }];
  });
}
