import { activeLineAt, lyricLines } from "$lib/data/lyrics-sync";
import type { Song } from "$lib/data/song";
import { eventsFrom, holdThroughLead, type FirstLine } from "$lib/utils/karaoke-gaps";
import { karaokeSlots, lineSlots, type OpeningLine } from "$lib/utils/karaoke-slots";
import { adjacentSungLine, karaokeCountdownAt, sungLineStamps } from "$lib/utils/lyrics-reader";
import {
  KARAOKE_LEAD,
  partLyrics,
  shownEvents,
  songEvents,
  sungLines,
} from "$lib/utils/part-lyrics";
import { litLinesAt } from "$lib/utils/voice-groups";

type Input = {
  song: () => Song;
  currentTime: () => number;
  karaoke: () => boolean;
  /** Lines before this many seconds are never sung. Unset is the whole song. */
  startsAt?: () => number;
  /** The line a mix has these lyrics start on, when not the first one sung. */
  firstLine?: () => FirstLine | null;
  /** Lines after this many seconds are never sung. */
  endsAt?: () => number;
  /** The first line, when it was already on screen before this song took over. */
  opening?: () => OpeningLine | null;
};

/**
 * What the song page and karaoke screen read: the lyric lines, the line lit right
 * now, and the countdown through an instrumental gap. With no sync, the lit line is
 * whatever the singer stepped to by hand.
 */
export function createSingAlong({
  song,
  currentTime,
  karaoke,
  startsAt = () => 0,
  firstLine = () => null,
  endsAt = () => Infinity,
  opening = () => null,
}: Input) {
  // Each input on its own, so a clock ticking behind one doesn't redo the work below.
  const current = $derived(song());
  const songId = $derived(current.id);
  const startTime = $derived(startsAt());
  const endTime = $derived(endsAt());
  const firstLineAt = $derived(firstLine()?.at ?? null);
  const partStart = $derived(firstLine()?.partStart ?? 0);
  const openingAt = $derived(opening()?.lineIndex ?? null);
  const openingSlot = $derived(opening()?.slot ?? 0);

  const lines = $derived(lyricLines(current.lyrics));
  const allEvents = $derived(songEvents(current, lines));
  const events = $derived(
    shownEvents(allEvents, firstLineAt == null ? null : { at: firstLineAt, partStart }, endTime)
  );
  const stamps = $derived(sungLineStamps(events));
  const isSynced = $derived(stamps.size > 0);
  const stampedLines = $derived(new Set(stamps.keys()));

  // A writable derived: hand-stepping overrides it, and a new song starts it over.
  let manualLine = $derived.by<number | null>(() => {
    void songId;
    return null;
  });

  const lead = $derived(karaoke() ? KARAOKE_LEAD : 0);
  const litEvents = $derived(eventsFrom(holdThroughLead(events, lead), startTime));
  const part = $derived(
    partLyrics(events, sungLines(lines, events), { startsAt: startTime, lead })
  );
  const activeLine = $derived(
    isSynced ? activeLineAt(part.heldEvents, currentTime() + lead) : manualLine
  );
  const latestLine = $derived(
    isSynced ? activeLineAt(part.lineEvents, currentTime() + lead) : manualLine
  );
  const litLines = $derived.by(() => {
    if (isSynced) return litLinesAt(litEvents, part.groups, currentTime() + lead);
    return manualLine == null ? [] : [manualLine];
  });
  const countdown = $derived(
    isSynced && karaoke() ? karaokeCountdownAt(part.heldEvents, currentTime(), KARAOKE_LEAD) : null
  );

  const slotOf = $derived(
    lineSlots(
      part.groups,
      part.startsOver,
      openingAt == null ? null : { lineIndex: openingAt, slot: openingSlot }
    )
  );
  // While a countdown runs toward a line, that line already waits where it will be
  // sung, just unlit, so lighting it up moves nothing.
  const slotPair = $derived(
    karaokeSlots(slotOf, countdown?.toLine ?? activeLine ?? part.openingLine, {
      litLines,
      startsOver: part.startsOver,
      countingDown: countdown != null,
    })
  );

  function step(direction: 1 | -1) {
    manualLine = adjacentSungLine(manualLine, direction, lines.length, () => true);
  }

  return {
    get lines() {
      return lines;
    },
    get isSynced() {
      return isSynced;
    },
    get stampedLines() {
      return stampedLines;
    },
    get activeLine() {
      return activeLine;
    },
    /** The first and last lines this part sings. Null without a sync. */
    get openingLine() {
      return part.openingLine;
    },
    get finalLine() {
      return part.finalLine;
    },
    /** When the opening line is sung. */
    get openingTime() {
      return part.openingTime;
    },
    /** When the final line is over. Null when it's sung right up to the part's end. */
    get singingEnd() {
      return part.singingEnd;
    },
    /** The active line, or through an instrumental gap the one sung before it. */
    get latestLine() {
      return latestLine;
    },
    /** Every line lit right now: more than one when voices overlap. */
    get litLines() {
      return litLines;
    },
    /** What karaoke's top and bottom slots show. */
    get slotPair() {
      return slotPair;
    },
    get countdown() {
      return countdown;
    },
    slotOf(lineIndex: number) {
      return slotOf.get(lineIndex);
    },
    /** When a line is first sung, for click-to-hear. Undefined for an unsung line. */
    stampOf(lineIndex: number): number | undefined {
      return stamps.get(lineIndex);
    },
    selectLine(lineIndex: number) {
      manualLine = lineIndex;
    },
    step,
  };
}

export type SingAlong = ReturnType<typeof createSingAlong>;
