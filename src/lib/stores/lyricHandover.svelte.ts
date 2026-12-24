import { createSingAlong } from "$lib/stores/singAlong.svelte";
import { singingIsOver } from "$lib/utils/karaoke-mix";
import type { OpeningLine, UpcomingLine } from "$lib/utils/karaoke-slots";
import type { RunMoment } from "$lib/utils/mix-run";
import { openingAfter } from "$lib/utils/part-lyrics";
import type { SetlistEntry } from "$lib/utils/setlist";

type Input = {
  run: Readonly<RunMoment> & { readonly entry: SetlistEntry; readonly next?: SetlistEntry };
  /** Whether the next song comes in with nothing covering the screen. */
  mixesNext: () => boolean;
  /** Where the current song's first line was waiting when the song took over. */
  opening: () => OpeningLine | null;
};

/**
 * The lyrics on screen as one song hands over to the next. The next song's first line
 * waits under this one's last, and its lyrics go up as soon as the singing stops.
 */
export function createLyricHandover({ run, mixesNext, opening }: Input) {
  const current = createSingAlong({
    song: () => run.entry.song,
    // A mix takes over a moment before the part starts, where an unsung line may still be on.
    currentTime: () => Math.max(run.playhead, run.segment.start),
    karaoke: () => true,
    firstLine: () => run.firstLine,
    endsAt: () => run.lyricsEnd ?? Infinity,
    opening,
  });
  // Runs on the clock the next song will have at the cut, so its countdown carries on
  // unbroken when it takes over.
  const next = createSingAlong({
    song: () => (run.next ?? run.entry).song,
    currentTime: () => run.nextPlayhead,
    karaoke: () => true,
    startsAt: () => run.nextStart,
    firstLine: () => run.nextFirstLine,
    endsAt: () => run.nextLyricsEnd ?? Infinity,
    opening: () => nextOpening,
  });

  const nextOpening = $derived.by<OpeningLine | null>(() => {
    if (!run.next || !mixesNext()) return null;
    const { finalLine, singingEnd } = current;
    const finalSlot = finalLine == null ? null : (current.slotOf(finalLine) ?? 0);
    const secondsToCut = run.secondsToCut ?? 0;
    return openingAfter({ finalSlot, singingEnd }, next, {
      outgoingAt: run.playhead + secondsToCut,
      incomingAt: run.nextPlayhead + secondsToCut,
    });
  });

  const doneSinging = $derived(singingIsOver(current.countdown, run.secondsToCut));
  const showingNext = $derived(doneSinging && run.next != null && mixesNext());
  const upcoming = $derived.by<UpcomingLine | null>(() => {
    if (!run.next || !nextOpening || showingNext) return null;
    if (current.activeLine !== current.finalLine) return null;
    return { ...nextOpening, songKey: run.next.key, text: next.lines[nextOpening.lineIndex] };
  });

  return {
    get current() {
      return current;
    },
    get nextOpening() {
      return nextOpening;
    },
    get doneSinging() {
      return doneSinging;
    },
    get showingNext() {
      return showingNext;
    },
    get upcoming() {
      return upcoming;
    },
    /** The song whose lyrics are up, and its lines. */
    get singAlong() {
      return showingNext ? next : current;
    },
    get shownEntry() {
      return showingNext && run.next ? run.next : run.entry;
    },
  };
}
