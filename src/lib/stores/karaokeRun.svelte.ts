import { playWhoosh } from "$lib/audio/whoosh";
import {
  SKIP_FADE_SECONDS,
  fadeLevel,
  reachedEnd,
  segmentOf,
  showsTitle,
} from "$lib/utils/karaoke-handover";
import type { SetlistEntry } from "$lib/utils/setlist";

const TICK_MS = 100;

type PlayerControls = {
  load: (youtubeId: string, startSeconds: number) => void;
  /** 0 to 100. */
  setVolume: (volume: number) => void;
};

type Input = {
  entries: SetlistEntry[];
  startIndex: number;
  currentTime: () => number;
  playing: () => boolean;
  player: () => PlayerControls;
  onFinish: () => void;
};

/**
 * Plays a setlist's sung parts back to back off one player: the title card while
 * a song gets going, the fade in and out, the whoosh on the cut, and moving on
 * when the singing ends. Call during component init; the run lasts as long as
 * the component, and the volume is put back when it goes.
 */
export function createKaraokeRun({
  entries,
  startIndex,
  currentTime,
  playing,
  player,
  onFinish,
}: Input) {
  let index = $state(startIndex);
  let titleShowing = $state(true);
  let playedSeconds = 0;
  let skipping = false;
  let skipLevel = 1;

  const entry = $derived(entries[index]);
  const segment = $derived(segmentOf(entry));
  const isLast = $derived(index >= entries.length - 1);

  function advance() {
    if (isLast) {
      onFinish();
      return;
    }
    index += 1;
    playedSeconds = 0;
    skipping = false;
    titleShowing = true;
    player().setVolume(0);
    playWhoosh();
    player().load(entry.song.youtubeId, segment.start);
  }

  function tick(deltaSeconds: number) {
    if (playing()) playedSeconds += deltaSeconds;

    if (skipping) {
      skipLevel = Math.max(0, skipLevel - deltaSeconds / SKIP_FADE_SECONDS);
      player().setVolume(skipLevel * 100);
      if (skipLevel === 0) advance();
      return;
    }

    const moment = {
      playedSeconds,
      secondsLeft: segment.end != null ? segment.end - currentTime() : null,
    };
    titleShowing = showsTitle(playedSeconds);
    player().setVolume(fadeLevel(moment) * 100);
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
      player().setVolume(100);
    };
  });

  return {
    get entry() {
      return entry;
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
    get titleShowing() {
      return titleShowing;
    },
    /** Fade the current song out quickly, then move to the next one. */
    skip() {
      if (skipping || isLast) return;
      skipping = true;
      skipLevel = 1;
    },
    /** A song with no known end hands over when its video ends. */
    videoEnded() {
      if (segment.end == null) advance();
    },
  };
}
