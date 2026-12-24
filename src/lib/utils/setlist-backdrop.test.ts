import { describe, expect, it } from "vitest";
import { emptyDraft, type Song } from "$lib/data/song";
import {
  BACKDROP_VOLUME,
  backdropFromLink,
  backdropFromSong,
  backdropStretch,
  backdropVolume,
  fadedVolume,
  LOBBY_FADE_SECONDS,
  withStretch,
  withVolume,
} from "./setlist-backdrop";

function song(title: string, artist: string): Song {
  return {
    ...emptyDraft(),
    id: "a",
    title,
    artist,
    youtubeId: "dQw4w9WgXcQ",
    syncEvents: [],
    syncHash: null,
    createdAt: 1,
    updatedAt: 1,
    lastPlayedAt: null,
  };
}

describe("backdropFromSong", () => {
  it("names the song and its artist", () => {
    expect(backdropFromSong(song("Jingle Bells", "Frank"))).toEqual({
      youtubeId: "dQw4w9WgXcQ",
      label: "Jingle Bells · Frank",
    });
  });

  it("leaves the artist out when there isn't one", () => {
    expect(backdropFromSong(song("Jingle Bells", "")).label).toBe("Jingle Bells");
  });
});

describe("backdropFromLink", () => {
  it("takes the id from a link and the label from the title", () => {
    expect(backdropFromLink("https://youtu.be/dQw4w9WgXcQ", "Fireplace 10 hours")).toEqual({
      youtubeId: "dQw4w9WgXcQ",
      label: "Fireplace 10 hours",
    });
  });

  it("falls back to a plain label while the title is unknown", () => {
    expect(backdropFromLink("dQw4w9WgXcQ", null)?.label).toBe("YouTube video");
  });

  it("refuses anything that isn't a YouTube video", () => {
    expect(backdropFromLink("fireplace", null)).toBeNull();
  });
});

describe("backdrop volume", () => {
  const fireplace = { youtubeId: "dQw4w9WgXcQ", label: "Fireplace" };

  it("plays at the default until one is chosen", () => {
    expect(backdropVolume(fireplace)).toBe(BACKDROP_VOLUME);
    expect(backdropVolume(null)).toBe(BACKDROP_VOLUME);
    expect(backdropVolume(withVolume(fireplace, 70))).toBe(70);
  });

  it("keeps a chosen volume between 0 and 100", () => {
    expect(withVolume(fireplace, 140).volume).toBe(100);
    expect(withVolume(fireplace, -5).volume).toBe(0);
    expect(withVolume(fireplace, 33.4).volume).toBe(33);
  });
});

describe("backdrop stretch", () => {
  const fireplace = { youtubeId: "dQw4w9WgXcQ", label: "Fireplace" };

  it("loops the whole video until a stretch is chosen", () => {
    expect(backdropStretch(fireplace)).toEqual({ start: 0, end: null });
  });

  it("reads the typed start and end", () => {
    const result = withStretch(fireplace, "1:05", "3:20");
    expect(result.ok && backdropStretch(result.backdrop)).toEqual({ start: 65, end: 200 });
  });

  it("treats blanks as the start and end of the video", () => {
    const result = withStretch(fireplace, "", " ");
    expect(result.ok && backdropStretch(result.backdrop)).toEqual({ start: 0, end: null });
  });

  it("explains a typo or an end before the start", () => {
    expect(withStretch(fireplace, "abc", "")).toMatchObject({ ok: false, error: /^Start/ });
    expect(withStretch(fireplace, "0:10", "1:75")).toMatchObject({
      ok: false,
      error: /^End needs/,
    });
    expect(withStretch(fireplace, "2:00", "1:00")).toMatchObject({
      ok: false,
      error: "End has to come after start.",
    });
  });
});

describe("fadedVolume", () => {
  it("fades from the lobby's volume to silence", () => {
    expect(fadedVolume(0, 60)).toBe(60);
    expect(fadedVolume(LOBBY_FADE_SECONDS / 2, 60)).toBe(30);
    expect(fadedVolume(LOBBY_FADE_SECONDS, 60)).toBe(0);
    expect(fadedVolume(LOBBY_FADE_SECONDS * 2, 60)).toBe(0);
  });
});
