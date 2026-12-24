import type { SetlistBackdrop } from "$lib/data/setlist";
import type { Song } from "$lib/data/song";
import { parseClock } from "./setlist";
import { parseYouTubeId } from "./youtube-id";

/** Loud enough to fill a quiet room, quiet enough to talk over. 0 to 100. */
export const BACKDROP_VOLUME = 25;

/** How long the lobby takes to fade out once Start is pressed. */
export const LOBBY_FADE_SECONDS = 1.5;

/** The lobby video's volume this far into its fade out, from its own volume down to silence. */
export function fadedVolume(elapsedSeconds: number, fromVolume: number): number {
  const left = 1 - Math.min(1, Math.max(0, elapsedSeconds) / LOBBY_FADE_SECONDS);
  return Math.round(fromVolume * left);
}

export function backdropVolume(backdrop: SetlistBackdrop | null): number {
  return backdrop?.volume ?? BACKDROP_VOLUME;
}

/** The same video at another volume, kept within 0 to 100. */
export function withVolume(backdrop: SetlistBackdrop, volume: number): SetlistBackdrop {
  return { ...backdrop, volume: Math.round(Math.min(100, Math.max(0, volume))) };
}

/** The stretch of the video that loops: from `start`, back again at `end` (null at the video's end). */
export function backdropStretch(backdrop: SetlistBackdrop): { start: number; end: number | null } {
  return { start: backdrop.start ?? 0, end: backdrop.end ?? null };
}

export type StretchResult = { ok: true; backdrop: SetlistBackdrop } | { ok: false; error: string };

/**
 * The backdrop with the start and end typed into the picker, e.g. "1:05" and "3:20".
 * A blank start is the beginning, a blank end the end of the video.
 */
export function withStretch(
  backdrop: SetlistBackdrop,
  startText: string,
  endText: string
): StretchResult {
  const start = startText.trim() ? parseClock(startText) : 0;
  const end = endText.trim() ? parseClock(endText) : null;
  if (start == null) return { ok: false, error: "Start needs a time like 0:45." };
  if (endText.trim() && end == null) {
    return {
      ok: false,
      error: "End needs a time like 2:10, or leave it empty for the whole video.",
    };
  }
  if (end != null && end <= start) return { ok: false, error: "End has to come after start." };
  return { ok: true, backdrop: { ...backdrop, start, end } };
}

export function backdropFromSong(song: Song): SetlistBackdrop {
  const label = song.artist ? `${song.title} · ${song.artist}` : song.title;
  return { youtubeId: song.youtubeId, label };
}

/** A pasted YouTube link as a backdrop, labelled with the video title once it's known. */
export function backdropFromLink(text: string, title: string | null): SetlistBackdrop | null {
  const youtubeId = parseYouTubeId(text);
  if (!youtubeId) return null;
  return { youtubeId, label: title?.trim() || "YouTube video" };
}
