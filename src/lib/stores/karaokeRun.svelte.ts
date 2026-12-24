import type { FirstLine } from "$lib/utils/karaoke-gaps";
import {
  SETTLE_SECONDS,
  SKIP_FADE_SECONDS,
  fadeLevel,
  isSettling,
  reachedEnd,
  segmentOf,
  settledPlayhead,
} from "$lib/utils/karaoke-handover";
import {
  fittingFade,
  linedUpPosition,
  MIX_PATIENCE_SECONDS,
  mixLevels,
  mixPoint,
  playsOn,
  prerollDue,
  steer,
} from "$lib/utils/karaoke-mix";
import type { SetlistEntry } from "$lib/utils/setlist";

const TICK_MS = 50;

/** One YouTube player: its clock and controls. */
export type Deck = {
  currentTime: number;
  /** The time right now, for decisions `currentTime` could be too late for. */
  readTime: () => number;
  duration: number;
  playing: boolean;
  play: () => void;
  pause: () => void;
  /** Jump without changing play/pause. */
  scrub: (seconds: number) => void;
  setRate: (rate: number) => void;
  load: (youtubeId: string, startSeconds: number) => void;
  /** 0 to 100. */
  setVolume: (volume: number) => void;
};

type Input = {
  entries: SetlistEntry[];
  startIndex: number;
  /** Seconds of music before a song's sung part. */
  leadInto: (entry: SetlistEntry) => number;
  /** Seconds a song fades in over the end of the one before it, or null for a cut. */
  mixSecondsInto: (entry: SetlistEntry) => number | null;
  /** Seconds the handover into a song needs to hide the screen. A mix starts it that early. */
  coverSecondsInto: (entry: SetlistEntry) => number;
  /** The first opens the run. The second is only used to mix. */
  decks: readonly [Deck, Deck];
  onFinish: () => void;
  /** The handover into the next song starts: its sound and anything drawn over it. */
  onHandover: (next: SetlistEntry) => void;
  /** Called right before the next song becomes the current one. */
  beforeSongChange?: () => void;
  /** A song's video has actually started playing, the first song's included. */
  onSongStart?: () => void;
};

/** Seconds the incoming video plays, from a load or a jump, before its clock is trusted. */
const TRUST_AFTER_SECONDS = 0.3;
/** It is back at normal speed this long before anyone hears it. */
const STEADY_SECONDS = 0.15;
/** The lyrics change this long before the cut, so the first line can be read in time. */
const LYRICS_EARLY_SECONDS = 0.4;

const otherOf = (deck: 0 | 1) => (deck === 0 ? 1 : 0);

/** The next part, running silently until the cut. */
type Incoming = { playedSeconds: number; rate: number };

/** A fade in progress, 0 to 1. The next song takes over partway, near the cut. */
type Mix = { seconds: number; progress: number; takenOver: boolean };

/**
 * Plays a setlist's sung parts back to back: the fade in and out, the handover on
 * the cut, and moving on when the singing ends. A mix runs the next part on the other
 * deck and crossfades. Call during component init; the run lasts as long as the
 * component, and the volume is put back when it goes.
 */
export function createKaraokeRun({
  entries,
  startIndex,
  leadInto,
  mixSecondsInto,
  coverSecondsInto,
  decks,
  onFinish,
  onHandover,
  beforeSongChange,
  onSongStart,
}: Input) {
  let index = $state(startIndex);
  let activeDeck = $state<0 | 1>(0);
  let settling = $state(true);
  let mix = $state.raw<Mix | null>(null);
  let incoming: Incoming | null = null;
  let playedSeconds = 0;
  let handoverStarted = false;
  let skipping = false;
  let skipLevel = 1;

  const entry = $derived(entries[index]);
  const next = $derived(entries.at(index + 1));
  const segment = $derived(segmentOf(entry, leadInto(entry)));
  const nextSegment = $derived(next ? segmentOf(next, leadInto(next)) : null);
  const deck = $derived(decks[activeDeck]);
  const otherDeck = $derived(decks[otherOf(activeDeck)]);
  const playhead = $derived(settledPlayhead(deck.currentTime, segment.start, settling));
  /** The new song is really moving, not just loading. */
  const rolling = $derived(deck.playing && (!settling || playhead > segment.start));
  const isLast = $derived(index >= entries.length - 1);

  /** How long the fade into the next song is, or null when it's a cut. */
  const fadeSeconds = $derived.by(() => {
    const wantedSeconds = next ? mixSecondsInto(next) : null;
    if (wantedSeconds == null || !nextSegment) return null;
    const outgoingEnd = Math.min(segment.end ?? Infinity, deck.duration || Infinity);
    return fittingFade(wantedSeconds, {
      outgoingSeconds: outgoingEnd - segment.start,
      incomingSeconds: (nextSegment.end ?? Infinity) - nextSegment.start,
      nextStart: nextSegment.start,
    });
  });
  const cutAt = $derived(mixPoint(segment.end, deck.duration, fadeSeconds ?? 0));
  const secondsToCut = $derived(cutAt == null ? null : cutAt - playhead);

  function advance() {
    dropIncoming();
    if (isLast) {
      onFinish();
      return;
    }
    beforeSongChange?.();
    index += 1;
    playedSeconds = 0;
    skipping = false;
    settling = true;
    deck.setVolume(0);
    if (!handoverStarted) onHandover(entry);
    handoverStarted = false;
    deck.load(entry.song.youtubeId, segment.start);
  }

  function dropIncoming() {
    if (!incoming) return;
    setIncomingRate(incoming, 1);
    incoming = null;
    otherDeck.pause();
  }

  /** Move on without loading anything: the next part is already playing. */
  function takeOver() {
    beforeSongChange?.();
    index += 1;
    playedSeconds = SETTLE_SECONDS;
    settling = false;
    if (!handoverStarted) onHandover(entry);
    handoverStarted = false;
  }

  /** Start the handover early enough to have the screen hidden when the next song takes over. */
  function prepareHandover(upcoming: SetlistEntry, secondsToTakeOver: number) {
    // Still far off, or someone jumped back to an earlier line.
    if (secondsToTakeOver > coverSecondsInto(upcoming)) {
      handoverStarted = false;
      return;
    }
    if (handoverStarted) return;
    handoverStarted = true;
    onHandover(upcoming);
  }

  function setIncomingRate(waiting: Incoming, rate: number) {
    if (waiting.rate === rate) return;
    waiting.rate = rate;
    otherDeck.setRate(rate);
  }

  /** Keep the silent video on course for its start to land on the cut. */
  function lineUp(waiting: Incoming, secondsToCut: number, nextStart: number, fadeSeconds: number) {
    if (secondsToCut < fadeSeconds / 2 + STEADY_SECONDS) {
      setIncomingRate(waiting, 1);
      return;
    }
    if (waiting.playedSeconds < TRUST_AFTER_SECONDS) return;
    const target = linedUpPosition(secondsToCut, nextStart);
    const correction = steer(target - otherDeck.readTime());
    if (correction !== "jump") {
      setIncomingRate(waiting, correction.rate);
      return;
    }
    waiting.playedSeconds = 0;
    otherDeck.scrub(target);
  }

  /** Runs the end of a part that mixes into the next. False leaves it to a plain cut. */
  function tickTowardsMix(
    upcoming: SetlistEntry,
    nextStart: number,
    fadeSeconds: number,
    deltaSeconds: number
  ): boolean {
    if (cutAt == null) return true;
    const secondsLeft = cutAt - deck.readTime();
    prepareHandover(upcoming, secondsLeft - Math.min(LYRICS_EARLY_SECONDS, fadeSeconds / 2));

    if (
      playsOn(
        { youtubeId: entry.song.youtubeId, end: cutAt },
        { youtubeId: upcoming.song.youtubeId, start: nextStart }
      )
    ) {
      if (secondsLeft <= 0) takeOver();
      return true;
    }

    if (!prerollDue(secondsLeft, nextStart, fadeSeconds)) {
      // Someone jumped back to an earlier line.
      dropIncoming();
      return true;
    }
    if (!incoming) {
      incoming = { playedSeconds: 0, rate: 1 };
      otherDeck.setVolume(0);
      otherDeck.load(upcoming.song.youtubeId, linedUpPosition(secondsLeft, nextStart));
      return true;
    }
    if (otherDeck.playing && deck.playing) incoming.playedSeconds += deltaSeconds;
    lineUp(incoming, secondsLeft, nextStart, fadeSeconds);

    if (secondsLeft > fadeSeconds / 2) return true;
    if (!otherDeck.playing) return secondsLeft > -MIX_PATIENCE_SECONDS;
    incoming = null;
    mix = { seconds: fadeSeconds, progress: 0, takenOver: false };
    return true;
  }

  function tickMix({ seconds, progress, takenOver }: Mix, deltaSeconds: number) {
    const reached = deck.playing ? progress + deltaSeconds / seconds : progress;
    const levels = mixLevels(reached);
    const [outgoingDeck, incomingDeck] = takenOver ? [otherDeck, deck] : [deck, otherDeck];
    outgoingDeck.setVolume(levels.outgoing * 100);
    incomingDeck.setVolume(levels.incoming * 100);

    const secondsToCut = (0.5 - reached) * seconds;
    if (!takenOver && next) prepareHandover(next, secondsToCut - LYRICS_EARLY_SECONDS);
    const takesOver = !takenOver && secondsToCut <= LYRICS_EARLY_SECONDS;
    mix = { seconds, progress: reached, takenOver: takenOver || takesOver };
    if (takesOver) {
      takeOver();
      activeDeck = otherOf(activeDeck);
    }
    if (reached >= 1) endMix();
  }

  function endMix() {
    mix = null;
    otherDeck.setVolume(0);
    otherDeck.pause();
  }

  function tick(deltaSeconds: number) {
    if (deck.playing) {
      if (playedSeconds === 0) onSongStart?.();
      playedSeconds += deltaSeconds;
    }

    if (skipping) {
      skipLevel = Math.max(0, skipLevel - deltaSeconds / SKIP_FADE_SECONDS);
      deck.setVolume(skipLevel * 100);
      if (skipLevel === 0) advance();
      return;
    }

    if (mix) {
      tickMix(mix, deltaSeconds);
      return;
    }

    settling = isSettling(playedSeconds);
    // Once it's rolling its clock is right, and a short part has no time to spare.
    if (next && nextSegment && fadeSeconds != null && rolling) {
      deck.setVolume(fadeLevel({ playedSeconds, secondsLeft: null }) * 100);
      if (!tickTowardsMix(next, nextSegment.start, fadeSeconds, deltaSeconds)) advance();
      return;
    }

    const moment = {
      playedSeconds,
      secondsLeft: segment.end != null ? segment.end - deck.readTime() : null,
    };
    deck.setVolume(fadeLevel(moment) * 100);
    if (reachedEnd(moment)) advance();
  }

  $effect(() => {
    let last = performance.now();
    const interval = setInterval(() => {
      const now = performance.now();
      tick((now - last) / 1000);
      last = now;
    }, TICK_MS);
    return () => {
      clearInterval(interval);
      decks.forEach((each) => each.setVolume(100));
    };
  });

  return {
    get entry() {
      return entry;
    },
    get next() {
      return next;
    },
    get nextStart() {
      return nextSegment?.start ?? 0;
    },
    /** Where the next song will be in its video, counting up to its start at the cut. */
    get nextPlayhead() {
      return (nextSegment?.start ?? 0) - (secondsToCut ?? 0);
    },
    get nextLyricsEnd() {
      return nextSegment?.end ?? null;
    },
    /** Only a mix picks the line a song's lyrics start on. */
    get firstLine(): FirstLine | null {
      return null;
    },
    get nextFirstLine(): FirstLine | null {
      return null;
    },
    /** Lines from here on are never sung. Null when the part plays to the end of the video. */
    get lyricsEnd() {
      return segment.end;
    },
    /** Until the next song takes over, or null while the end isn't known yet. */
    get secondsToCut() {
      return secondsToCut;
    },
    get segment() {
      return segment;
    },
    get position() {
      return index + 1;
    },
    get isLast() {
      return isLast;
    },
    get playhead() {
      return playhead;
    },
    get rolling() {
      return rolling;
    },
    get playing() {
      return deck.playing;
    },
    /** How long the current song's video is, or 0 until that's known. */
    get duration() {
      return deck.duration;
    },
    get activeDeck() {
      return activeDeck;
    },
    /** How far the next song has faded in, 0 to 1, and the deck it's on. */
    get fadingIn() {
      if (!mix) return null;
      return { progress: mix.progress, deck: mix.takenOver ? activeDeck : otherOf(activeDeck) };
    },
    play() {
      deck.play();
      if (incoming || mix) otherDeck.play();
    },
    pause() {
      deck.pause();
      if (incoming || mix) otherDeck.pause();
    },
    /** Jump within the current song. Moving away from a fade calls it off. */
    seek(seconds: number) {
      if (mix) endMix();
      deck.scrub(seconds);
    },
    /** Jump to a line and play from there. */
    jumpTo(seconds: number) {
      deck.scrub(seconds);
      deck.play();
    },
    /** Fade the current song out quickly, then move to the next one. */
    skip() {
      if (skipping || isLast) return;
      if (mix) endMix();
      dropIncoming();
      skipping = true;
      skipLevel = 1;
    },
    /**
     * Hands over when the video runs out, which can be before the segment's end: the
     * last line is given time to ring out that the video may not have. While a song
     * settles, the end reported may still be the previous video's.
     */
    videoEnded(endedDeck: 0 | 1) {
      if (endedDeck !== activeDeck || mix) return;
      if (segment.end == null || !isSettling(playedSeconds)) advance();
    },
  };
}

export type KaraokeRun = ReturnType<typeof createKaraokeRun>;
