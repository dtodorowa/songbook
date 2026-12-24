import { lyricLines, resolveSync, type ResolvedEvent } from "$lib/data/lyrics-sync";
import type { Song } from "$lib/data/song";
import {
  eventsFrom,
  eventsFromLine,
  eventsUntil,
  holdThroughLead,
  withoutBreaths,
  type FirstLine,
} from "./karaoke-gaps";
import { lineSlots, openingSlot, phraseStarts, type OpeningLine } from "./karaoke-slots";
import { voiceGroups } from "./voice-groups";

/**
 * Karaoke lights a line this far ahead of its stamp, so you see it before you sing it.
 * The inline reader stays exactly on time.
 */
export const KARAOKE_LEAD = 0.7;

export function songEvents(song: Song, lines: string[]): ResolvedEvent[] {
  if (!song.syncHash) return [];
  return resolveSync({ lyricsHash: song.syncHash, events: song.syncEvents }, lines);
}

/** The events a part shows: from its chosen first line, up to where it stops being sung. */
export function shownEvents(
  events: readonly ResolvedEvent[],
  firstLine: FirstLine | null,
  endsAt: number
): ResolvedEvent[] {
  return eventsUntil(firstLine ? eventsFromLine(events, firstLine) : events, endsAt);
}

/** The lines a part sings and what they are, read once instead of on every tick. */
export function partLyrics(
  events: readonly ResolvedEvent[],
  sungOrder: readonly number[],
  { startsAt, lead }: { startsAt: number; lead: number }
) {
  // Breaths put a line out but leave it as the current one.
  const breaks = withoutBreaths(events);
  const heldEvents = eventsFrom(holdThroughLead(breaks, lead), startsAt);
  const lineEvents = heldEvents.filter((event) => event.lineIndex != null);
  const finalIndex = breaks.findLastIndex((event) => event.lineIndex != null);
  return {
    groups: voiceGroups(sungOrder, events),
    startsOver: phraseStarts(breaks),
    heldEvents,
    lineEvents,
    openingLine: lineEvents.at(0)?.lineIndex ?? null,
    /** When the opening line is sung. */
    openingTime: lineEvents.at(0)?.t ?? null,
    finalLine: lineEvents.at(-1)?.lineIndex ?? null,
    /** When the final line is over. Null when it's sung right up to the part's end. */
    singingEnd: breaks.at(finalIndex + 1)?.t ?? null,
  };
}

export type PartLyrics = ReturnType<typeof partLyrics>;

/** The cut from one part to the next, on each part's own clock. */
export type Cut = { outgoingAt: number; incomingAt: number };

/** Seconds without singing between one part's last line and the next one's first. */
function waitAcross(
  outgoing: Pick<PartLyrics, "singingEnd">,
  incoming: Pick<PartLyrics, "openingTime">,
  { outgoingAt, incomingAt }: Cut
): number {
  if (incoming.openingTime == null) return 0;
  const stopsAt = Math.min(outgoing.singingEnd ?? outgoingAt, outgoingAt);
  return outgoingAt - stopsAt + incoming.openingTime - incomingAt;
}

/** Where the next part's first line goes, given the slot this one's last line is sung in. */
export function openingAfter(
  outgoing: Pick<PartLyrics, "singingEnd"> & { finalSlot: 0 | 1 | null },
  incoming: Pick<PartLyrics, "openingLine" | "openingTime">,
  cut: Cut
): OpeningLine | null {
  if (outgoing.finalSlot == null || incoming.openingLine == null) return null;
  const slot = openingSlot(outgoing.finalSlot, waitAcross(outgoing, incoming, cut));
  return { lineIndex: incoming.openingLine, slot };
}

/** Lines a song sings, in order. All of them without a sync. */
export function sungLines(lines: readonly string[], events: readonly ResolvedEvent[]): number[] {
  const stamped = new Set(events.flatMap(({ lineIndex }) => lineIndex ?? []));
  const all = lines.map((_, index) => index);
  return stamped.size ? all.filter((index) => stamped.has(index)) : all;
}

export type ChainedPart = {
  song: Song;
  startsAt: number;
  endsAt: number;
  firstLine: FirstLine | null;
  /** The cut into this part when its lyrics mix into the one before. Null starts afresh. */
  cutIn: Cut | null;
};

/** The lyrics of a stretch of a song, as karaoke sings them. */
export function lyricsOfPart({
  song,
  startsAt,
  endsAt,
  firstLine,
}: Omit<ChainedPart, "cutIn">): PartLyrics {
  const lines = lyricLines(song.lyrics);
  const events = shownEvents(songEvents(song, lines), firstLine, endsAt);
  return partLyrics(events, sungLines(lines, events), { startsAt, lead: KARAOKE_LEAD });
}

/**
 * Where each part's first line waits when the parts are sung in a row. Each depends on
 * the slot the one before it ended in, so jumping to the middle still has to count from
 * the start.
 */
export function chainedOpenings(parts: readonly ChainedPart[]): (OpeningLine | null)[] {
  let previous: { singingEnd: number | null; finalSlot: 0 | 1 | null } | null = null;
  return parts.map(({ cutIn, ...part }) => {
    const lyrics = lyricsOfPart(part);
    const opening = previous && cutIn ? openingAfter(previous, lyrics, cutIn) : null;
    const slots = lineSlots(lyrics.groups, lyrics.startsOver, opening);
    const finalSlot = lyrics.finalLine == null ? null : (slots.get(lyrics.finalLine) ?? null);
    previous = { singingEnd: lyrics.singingEnd, finalSlot };
    return opening;
  });
}
