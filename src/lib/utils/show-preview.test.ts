import { describe, expect, it } from "vitest";
import type { SyncEvent } from "$lib/data/lyrics-sync";
import { emptyDraft, type Song } from "$lib/data/song";
import { setlistEntries } from "./setlist";
import { previewMoments } from "./show-preview";

function song(id: string, stamps: number[]): Song {
  const syncEvents: SyncEvent[] = stamps.map((t, lineIndex) => ({
    kind: "line",
    lineIndex,
    lineText: `${id} ${t}`,
    t,
  }));
  return {
    ...emptyDraft(),
    id,
    title: id,
    syncEvents,
    syncHash: null,
    createdAt: 0,
    updatedAt: 0,
    lastPlayedAt: null,
  };
}

describe("previewMoments", () => {
  it("takes the first two lines of the part that plays", () => {
    const entries = setlistEntries(["a"], [song("a", [1, 10, 20, 30])], {
      a: { kind: "custom", start: 5, end: 25 },
    });
    expect(previewMoments(entries, ["pine"])[0]).toMatchObject({
      lines: ["a 10", "a 20"],
      palette: "pine",
    });
  });

  it("shows a repeated song once and leaves out unsynced ones", () => {
    const entries = setlistEntries(["a", "a#again", "b"], [song("a", [1]), song("b", [])]);
    const moments = previewMoments(entries, ["pine", "velvet", "midnight"]);
    expect(moments.map((moment) => moment.songId)).toEqual(["a"]);
  });
});
