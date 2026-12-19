import { describe, expect, it } from "vitest";
import { snapshotName, snapshotsToPrune } from "./library-snapshots";

describe("snapshotName", () => {
  it("names a snapshot by its day", () => {
    expect(snapshotName(new Date("2026-12-19T15:00:00Z"))).toBe("songbook-2026-12-19.json");
  });
});

describe("snapshotsToPrune", () => {
  it("drops the oldest past the limit", () => {
    const names = [
      "songbook-2026-12-03.json",
      "songbook-2026-12-01.json",
      "songbook-2026-12-02.json",
    ];
    expect(snapshotsToPrune(names, 2)).toEqual(["songbook-2026-12-01.json"]);
  });

  it("never touches files that aren't snapshots", () => {
    expect(snapshotsToPrune(["notes.txt", "songbook-2026-12-01.json"], 0)).toEqual([
      "songbook-2026-12-01.json",
    ]);
  });

  it("keeps everything under the limit", () => {
    expect(snapshotsToPrune(["songbook-2026-12-01.json"], 30)).toEqual([]);
  });
});
