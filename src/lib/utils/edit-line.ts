import type { SyncEvent } from "$lib/data/lyrics-sync";

/**
 * Swap one lyric line for the rows `replace` gives back, none to drop it. `lineIndex`
 * counts the way `lyricLines` does, so blank rows between verses stay where they are.
 */
export function replaceLine(
  lyrics: string,
  lineIndex: number,
  replace: (row: string) => string[]
): string {
  let index = -1;
  return lyrics
    .split("\n")
    .flatMap((row) => {
      if (!row.trim()) return [row];
      index++;
      return index === lineIndex ? replace(row) : [row];
    })
    .join("\n");
}

/** Reword the stamps of one line. Every time stays as it was. */
export function rewordEvents(events: SyncEvent[], lineIndex: number, text: string): SyncEvent[] {
  return events.map((event) =>
    event.kind === "line" && event.lineIndex === lineIndex ? { ...event, lineText: text } : event
  );
}

/** Where a line lands once a new one follows `insertedAfter`. */
export const indexAfterInsertion = (lineIndex: number, insertedAfter: number): number =>
  lineIndex > insertedAfter ? lineIndex + 1 : lineIndex;

/** Point the stamps past a new, untimed line. Every time stays as it was. */
export function eventsWithLineAfter(events: SyncEvent[], insertedAfter: number): SyncEvent[] {
  return events.map((event) =>
    event.kind === "line"
      ? { ...event, lineIndex: indexAfterInsertion(event.lineIndex, insertedAfter) }
      : event
  );
}

/** Where a line lands once the one at `removedIndex` is gone. */
export const indexAfterRemoval = (lineIndex: number, removedIndex: number): number =>
  lineIndex > removedIndex ? lineIndex - 1 : lineIndex;

/** Mark a line as another voice over the one above it, or back to a line of its own. */
export function withTogether(
  events: SyncEvent[],
  lineIndex: number,
  together: boolean
): SyncEvent[] {
  return events.map((event) => {
    if (event.kind === "silence" || event.lineIndex !== lineIndex) return event;
    const { together: _previous, ...alone } = event;
    return together ? { ...alone, together } : alone;
  });
}

export const isTogether = (events: readonly SyncEvent[], lineIndex: number): boolean =>
  events.some((event) => event.kind === "line" && event.lineIndex === lineIndex && event.together);

/**
 * Drop one line's stamps and point the rest at the shorter lyrics, times untouched. A
 * line that was sung over the dropped one goes back to being on its own.
 */
export function eventsWithoutLine(events: SyncEvent[], removedIndex: number): SyncEvent[] {
  const kept = isTogether(events, removedIndex)
    ? events
    : withTogether(events, removedIndex + 1, false);
  return kept.flatMap((event): SyncEvent[] => {
    if (event.kind === "silence") return [event];
    if (event.lineIndex === removedIndex) return [];
    return [{ ...event, lineIndex: indexAfterRemoval(event.lineIndex, removedIndex) }];
  });
}
