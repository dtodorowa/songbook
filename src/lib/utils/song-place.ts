import { getContext, setContext } from "svelte";
import type { SyncEvent } from "$lib/data/lyrics-sync";
import { untimedLines } from "$lib/utils/lyrics-sync-timeline";

/** A lyric line with its text, so an index gone stale after an edit can be told apart. */
export type AimedLine = { index: number; text: string };

/** Where someone is in a song: the second of the video, and the line the editor aims at. */
export type SongPlace = { seconds: number; aimedLine?: AimedLine };

const START: SongPlace = { seconds: 0 };
const END_TOLERANCE_SECONDS = 1;

/** A finished video opens from the top again rather than on its last frame. */
export function resumeSeconds(currentTime: number, duration: number): number {
  const finished = duration > 0 && currentTime >= duration - END_TOLERANCE_SECONDS;
  return finished ? 0 : currentTime;
}

/** Carries one place between a song's page and its sync editor. */
export function createSongPlaceMemory() {
  let videoId = "";
  let place = START;

  return {
    /** Keyed by video, since a time means nothing in another one. */
    recall(forVideoId: string): SongPlace {
      return forVideoId === videoId ? place : START;
    },
    /** A place with no aimed line keeps the last one, unless the video has moved on. */
    remember(forVideoId: string, next: SongPlace) {
      const previous = this.recall(forVideoId);
      const stayedPut = next.seconds === previous.seconds;
      videoId = forVideoId;
      place = {
        seconds: next.seconds,
        aimedLine: next.aimedLine ?? (stayedPut ? previous.aimedLine : undefined),
      };
    },
  };
}

export type SongPlaceMemory = ReturnType<typeof createSongPlaceMemory>;

/**
 * The line the editor should aim at to pick up from `place`, or null to open as usual.
 * Where the timings run out, that is the next line to time, not the last one timed.
 */
export function lineAtPlace(place: SongPlace, lines: string[], events: SyncEvent[]): number | null {
  const { aimedLine, seconds } = place;
  if (aimedLine && lines[aimedLine.index] === aimedLine.text) return aimedLine.index;
  if (seconds <= 0) return null;

  const sung = events
    .filter((event) => event.kind === "line")
    .filter((event) => event.t <= seconds)
    .sort((a, b) => a.t - b.t)
    .at(-1);
  if (!sung) return null;
  const next = sung.lineIndex + 1;
  return untimedLines(lines, events).includes(next) ? next : sung.lineIndex;
}

const CONTEXT_KEY = Symbol("song-place");

export function provideSongPlace() {
  setContext(CONTEXT_KEY, createSongPlaceMemory());
}

export function useSongPlace(): SongPlaceMemory {
  return getContext<SongPlaceMemory>(CONTEXT_KEY);
}
