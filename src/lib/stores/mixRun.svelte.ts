import { onDestroy } from "svelte";
import { createMixPlayer } from "$lib/audio/mix-player";
import type { KaraokeRun } from "$lib/stores/karaokeRun.svelte";
import { currentClipIndex, handoverDue, mixMoment, takesOverAt } from "$lib/utils/mix-run";
import { placeClips, placeSounds, type Timeline } from "$lib/utils/mix-timeline";
import type { SetlistEntry } from "$lib/utils/setlist";

const TICK_MS = 50;

type Input = {
  /** One per clip of the timeline, in the same order. */
  entries: SetlistEntry[];
  timeline: Timeline;
  startIndex: number;
  /** Seconds the handover into a song needs to hide the screen. */
  coverSecondsInto: (entry: SetlistEntry) => number;
  onFinish: () => void;
  onHandover: (next: SetlistEntry) => void;
  /** Called right before the next song becomes the current one. */
  beforeSongChange?: () => void;
};

/**
 * Sings a mix timeline: the same run a setlist does on YouTube players, but on the
 * mix's own audio, so the lyrics follow exactly what was arranged. Call during
 * component init, then `play` to start; it stops with the component.
 */
export function createMixRun({
  entries,
  timeline,
  startIndex,
  coverSecondsInto,
  onFinish,
  onHandover,
  beforeSongChange,
}: Input): KaraokeRun {
  const clips = placeClips(timeline.clips);
  let index = $state(startIndex);
  let time = $state(clips[startIndex].at);
  let playing = $state(false);
  /** The last song a handover was played into. The first song's opening is the screen's own. */
  let handedOverTo = startIndex;

  const clip = $derived(clips[index]);
  const nextClip = $derived(clips.at(index + 1));
  const moment = $derived(mixMoment(clips, index, time));

  const player = createMixPlayer({
    onEnd: () => {
      playing = false;
      onFinish();
    },
  });
  player.setTracks({ clips, sounds: placeSounds(timeline.sounds, clips) });

  function follow() {
    // Holds still while a song loads, so the lyrics don't run ahead of the music.
    playing = player.playing;
    if (!playing) return;
    const now = player.position();
    const upcoming = index + 1;
    if (
      handedOverTo < upcoming &&
      upcoming < clips.length &&
      handoverDue(clips, upcoming, now, coverSecondsInto(entries[upcoming]))
    ) {
      handedOverTo = upcoming;
      onHandover(entries[upcoming]);
    }
    // Never back: a song that starts early in a long fade already has the screen.
    const current = Math.max(index, currentClipIndex(clips, now));
    if (current !== index) {
      beforeSongChange?.();
      index = current;
    }
    time = now;
  }

  function moveTo(at: number, play: boolean) {
    handedOverTo = index;
    time = at;
    if (play) player.play(at);
    else player.rest(at);
  }

  /** A moment of the current song as a moment of the mix, no earlier than it took over. */
  function mixTimeOf(seconds: number): number {
    const at = clip.at + seconds - clip.start;
    return Math.max(takesOverAt(clip), Math.min(clip.at + clip.length, at));
  }

  player.rest(time);
  player.load(time);
  const interval = setInterval(follow, TICK_MS);
  onDestroy(() => {
    clearInterval(interval);
    player.pause();
  });

  return {
    get entry() {
      return entries[index];
    },
    get next() {
      return entries.at(index + 1);
    },
    get nextStart() {
      return moment.nextStart;
    },
    get nextPlayhead() {
      return moment.nextPlayhead;
    },
    get nextLyricsEnd() {
      return moment.nextLyricsEnd;
    },
    get firstLine() {
      return moment.firstLine;
    },
    get nextFirstLine() {
      return moment.nextFirstLine;
    },
    get lyricsEnd() {
      return moment.lyricsEnd;
    },
    get secondsToCut() {
      return moment.secondsToCut;
    },
    get segment() {
      return moment.segment;
    },
    get position() {
      return index + 1;
    },
    get isLast() {
      return index >= clips.length - 1;
    },
    get playhead() {
      return moment.playhead;
    },
    get rolling() {
      return playing;
    },
    get playing() {
      return playing;
    },
    get duration() {
      return clip.songLength;
    },
    get activeDeck(): 0 | 1 {
      return 0;
    },
    get fadingIn() {
      return null;
    },
    play() {
      player.play();
    },
    pause() {
      player.pause();
      playing = false;
    },
    seek(seconds: number) {
      moveTo(mixTimeOf(seconds), playing);
    },
    jumpTo(seconds: number) {
      moveTo(mixTimeOf(seconds), true);
    },
    skip() {
      if (nextClip) player.play(takesOverAt(nextClip));
    },
    videoEnded() {},
  };
}
