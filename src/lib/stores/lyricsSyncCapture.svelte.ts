import { lyricLines, type SyncEvent } from "$lib/data/lyrics-sync";
import {
  eventsWithLineAfter,
  eventsWithoutLine,
  indexAfterInsertion,
  indexAfterRemoval,
  isTogether,
  replaceLine,
  rewordEvents,
  withTogether,
} from "$lib/utils/edit-line";
import {
  buildSyncTimeline,
  finalizeSyncEvents,
  leadInTime,
  untimedLines,
} from "$lib/utils/lyrics-sync-timeline";
import { groupSpot, voiceGroups } from "$lib/utils/voice-groups";
import { indexAfterSplit, splitEvents, splitLyrics } from "$lib/utils/split-line";

/** The usual reaction lag: most people tap about this far behind the singer. */
export const TAPPED_LATE_OFFSET = -0.3;

type CaptureInput = {
  lyrics: string;
  initialEvents: SyncEvent[];
  /** The line to open on. Null opens on the first gap, or the top. */
  openingLine?: number | null;
  currentTime: () => number;
  /** Runs after every change worth saving. Moving the cursor alone is not one. */
  onChange: () => void;
};

/** Everything undo restores. Replaced whole on each edit, never mutated. */
type Take = {
  lyrics: string;
  events: SyncEvent[];
  cursor: number;
  tappedThisPass: ReadonlySet<number>;
  timedBefore: ReadonlySet<number>;
};

const round2 = (n: number) => Number(Math.max(0, n).toFixed(2));

const without = (indices: ReadonlySet<number>, removed: number) =>
  new Set([...indices].filter((index) => index !== removed));

function openingTake(lyrics: string, events: SyncEvent[], openingLine: number | null): Take {
  const firstGap = events.length ? untimedLines(lyricLines(lyrics), events)[0] : undefined;
  return {
    lyrics,
    events,
    // A partly timed song opens on the first line that still needs a timing.
    cursor: openingLine ?? firstGap ?? 0,
    tappedThisPass: new Set(),
    timedBefore: new Set(events.flatMap((event) => (event.kind === "line" ? event.lineIndex : []))),
  };
}

/**
 * Tap-capture state for one sync session (ADR 0014): the lyrics and their stamps, the
 * line the next tap lands on, the take-wide offset, and which lines were tapped in this
 * pass so a re-sync can tell fresh stamps from stale ones.
 */
export function createLyricsSyncCapture({
  lyrics,
  initialEvents,
  openingLine = null,
  currentTime,
  onChange,
}: CaptureInput) {
  let take = $state.raw(openingTake(lyrics, initialEvents, openingLine));
  let history = $state.raw<Take[]>([]);
  let offset = $state(0);

  function edit(changes: Partial<Take>) {
    history = [...history, take];
    take = { ...take, ...changes };
    onChange();
  }

  function setOffset(next: number) {
    offset = next;
    onChange();
  }

  const lines = $derived(lyricLines(take.lyrics));
  const timeline = $derived(buildSyncTimeline(lines, take.events, offset));
  const untimed = $derived(untimedLines(lines, take.events));
  const groups = $derived.by(() => {
    const timed = lines.map((_, index) => index).filter((index) => !untimed.includes(index));
    return voiceGroups(
      timed,
      take.events.filter((event) => event.kind === "line")
    );
  });
  // Tapping only new lines fills gaps. Tapping an already timed one starts a new take.
  const retaking = $derived(
    [...take.tappedThisPass].some((lineIndex) => take.timedBefore.has(lineIndex))
  );
  const fillingGaps = $derived(take.timedBefore.size > 0 && !retaking);

  function moveCursor(to: number) {
    // Can rest at lines.length, meaning every line has been passed.
    take = { ...take, cursor: Math.max(0, Math.min(to, lines.length)) };
  }

  function lineAfterTap(tapped: number): number {
    if (retaking || !untimed.includes(tapped)) return tapped + 1;
    return untimed.find((lineIndex) => lineIndex > tapped) ?? lines.length;
  }

  function tapLine() {
    const { cursor, events, tappedThisPass } = take;
    if (cursor >= lines.length) return;
    const tapped: SyncEvent = {
      kind: "line",
      lineIndex: cursor,
      lineText: lines[cursor],
      t: round2(currentTime()),
      ...(isTogether(events, cursor) && { together: true }),
    };
    edit({
      events: [...events, tapped],
      tappedThisPass: new Set([...tappedThisPass, cursor]),
      cursor: lineAfterTap(cursor),
    });
  }

  function markSilence() {
    edit({ events: [...take.events, { kind: "silence", t: round2(currentTime()) }] });
  }

  /** Break a line in two and, if it was already timed, aim at the half that isn't. */
  function splitLine(lineIndex: number, wordIndex: number) {
    const splitText = splitLyrics(take.lyrics, lineIndex, wordIndex);
    if (splitText === take.lyrics) return;
    const shifted = (indices: ReadonlySet<number>) =>
      new Set([...indices].map((index) => indexAfterSplit(index, lineIndex)));
    edit({
      lyrics: splitText,
      events: splitEvents(take.events, lineIndex, lyricLines(splitText)),
      cursor: untimed.includes(lineIndex) ? indexAfterSplit(take.cursor, lineIndex) : lineIndex + 1,
      tappedThisPass: shifted(take.tappedThisPass),
      timedBefore: shifted(take.timedBefore),
    });
  }

  /** Switch a timed line between its own voice and singing over the line above. */
  function toggleTogether(lineIndex: number) {
    edit({ events: withTogether(take.events, lineIndex, !isTogether(take.events, lineIndex)) });
  }

  /** Add a line below another and, if that one was already timed, aim at the new line. */
  function insertLineAfter(lineIndex: number, text: string) {
    const added = text.trim();
    if (!added) return;
    const shifted = (indices: ReadonlySet<number>) =>
      new Set([...indices].map((index) => indexAfterInsertion(index, lineIndex)));
    edit({
      lyrics: replaceLine(take.lyrics, lineIndex, (row) => [row, added]),
      events: eventsWithLineAfter(take.events, lineIndex),
      cursor: untimed.includes(lineIndex)
        ? indexAfterInsertion(take.cursor, lineIndex)
        : lineIndex + 1,
      tappedThisPass: shifted(take.tappedThisPass),
      timedBefore: shifted(take.timedBefore),
    });
  }

  /** Drop a line and its own stamps. Every other line keeps its time. */
  function removeLine(lineIndex: number) {
    const shorter = replaceLine(take.lyrics, lineIndex, () => []);
    const events = eventsWithoutLine(take.events, lineIndex);
    const shifted = (indices: ReadonlySet<number>) =>
      new Set([...without(indices, lineIndex)].map((index) => indexAfterRemoval(index, lineIndex)));
    let cursor = indexAfterRemoval(take.cursor, lineIndex);
    // Aim at the next gap, not at a timed line where a stray tap would start a new take.
    if (take.cursor === lineIndex && fillingGaps) {
      const remaining = lyricLines(shorter);
      cursor =
        untimedLines(remaining, events).find((index) => index >= lineIndex) ?? remaining.length;
    }
    edit({
      lyrics: shorter,
      events,
      cursor,
      tappedThisPass: shifted(take.tappedThisPass),
      timedBefore: shifted(take.timedBefore),
    });
  }

  /** Reword a line in place, keeping its stamps. Clearing it removes it. */
  function rewordLine(lineIndex: number, text: string) {
    const reworded = text.trim();
    if (reworded === lines[lineIndex]) return;
    if (!reworded) {
      removeLine(lineIndex);
      return;
    }
    edit({
      lyrics: replaceLine(take.lyrics, lineIndex, () => [reworded]),
      events: rewordEvents(take.events, lineIndex, reworded),
    });
  }

  function undo() {
    const previous = history.at(-1);
    if (!previous) return;
    history = history.slice(0, -1);
    take = previous;
    onChange();
  }

  function nudge(eventIndex: number, delta: number) {
    edit({
      events: take.events.map((event, index) =>
        index === eventIndex ? { ...event, t: round2(event.t + delta) } : event
      ),
    });
  }

  function remove(eventIndex: number) {
    const removed = take.events[eventIndex];
    edit({
      events: take.events.filter((_, index) => index !== eventIndex),
      tappedThisPass:
        removed?.kind === "line"
          ? without(take.tappedThisPass, removed.lineIndex)
          : take.tappedThisPass,
    });
  }

  function shiftAll(delta: number) {
    setOffset(Number((offset + delta).toFixed(1)));
  }

  function toggleTappedLate() {
    setOffset(offset === TAPPED_LATE_OFFSET ? 0 : TAPPED_LATE_OFFSET);
  }

  return {
    get lyrics() {
      return take.lyrics;
    },
    get lines() {
      return lines;
    },
    get canUndo() {
      return history.length > 0;
    },
    get cursor() {
      return take.cursor;
    },
    get offset() {
      return offset;
    },
    get tappedLate() {
      return offset === TAPPED_LATE_OFFSET;
    },
    get timeline() {
      return timeline;
    },
    get tappedCount() {
      return take.tappedThisPass.size;
    },
    /** Lines left to time in a song that is otherwise synced. Zero during a full take. */
    get gapCount() {
      return fillingGaps ? untimed.length : 0;
    },
    /** Where to play from to hear the aimed line coming. */
    get leadIn() {
      return leadInTime(timeline, take.cursor);
    },
    /** A stamp from an earlier take, once this pass has begun re-tapping. */
    isStale(lineIndex: number) {
      return retaking && !take.tappedThisPass.has(lineIndex);
    },
    finalEvents: () => finalizeSyncEvents(take.events, offset),
    tapLine,
    skip: () => moveCursor(take.cursor + 1),
    back: () => moveCursor(take.cursor - 1),
    aimAt: moveCursor,
    markSilence,
    splitLine,
    isTogether: (lineIndex: number) => isTogether(take.events, lineIndex),
    groupSpot: (lineIndex: number) => groupSpot(groups, lineIndex),
    toggleTogether,
    rewordLine,
    insertLineAfter,
    removeLine,
    undo,
    nudge,
    remove,
    shiftAll,
    toggleTappedLate,
  };
}

export type LyricsSyncCapture = ReturnType<typeof createLyricsSyncCapture>;
