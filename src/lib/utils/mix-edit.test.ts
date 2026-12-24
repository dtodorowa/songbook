import { describe, expect, it } from "vitest";
import {
  addSound,
  changeSound,
  moveClip,
  moveSound,
  removeClip,
  setFade,
  setFadeMiddle,
  setSoundLength,
  snapTo,
  splitClip,
  trimEnd,
  trimStart,
  wholeRepeats,
} from "./mix-edit";
import { placeClips, type MixClip, type Timeline } from "./mix-timeline";

function clip(key: string, change: Partial<MixClip> = {}): MixClip {
  return {
    key,
    youtubeId: key,
    songLength: 100,
    start: 10,
    end: 30,
    gap: 0,
    fadeIn: 0,
    fadeOut: 0,
    volume: 1,
    ...change,
  };
}

const three: Timeline = { clips: [clip("a"), clip("b"), clip("c")], sounds: [] };
const startsOf = (timeline: Timeline) => placeClips(timeline.clips).map((each) => each.at);
const orderOf = (timeline: Timeline) => timeline.clips.map((each) => each.key);

describe("moveClip", () => {
  it("carries everything after it along", () => {
    expect(startsOf(moveClip(three, "b", 3))).toEqual([0, 23, 43]);
  });

  it("crossfades over a new overlap", () => {
    const [first, second] = moveClip(three, "b", -4).clips;
    expect(first.fadeOut).toBe(4);
    expect(second).toMatchObject({ gap: -4, fadeIn: 4 });
  });

  it("keeps fades set by hand when the overlap changes", () => {
    const uneven = setFade(moveClip(three, "b", -4), "b", "fadeIn", 1);
    const [first, second] = moveClip(uneven, "b", -2).clips;
    expect(first.fadeOut).toBe(4);
    expect(second).toMatchObject({ gap: -6, fadeIn: 1 });
  });

  it("takes the fades away again when the clips come apart", () => {
    const apart = moveClip(moveClip(three, "b", -4), "b", 6);
    expect(apart.clips[0].fadeOut).toBe(0);
    expect(apart.clips[1]).toMatchObject({ gap: 2, fadeIn: 0 });
  });

  it("swaps places once it is dragged past the middle of a neighbour", () => {
    expect(orderOf(moveClip(three, "c", -21))).toEqual(["a", "c", "b"]);
    expect(orderOf(moveClip(three, "a", 45))).toEqual(["b", "c", "a"]);
    expect(orderOf(moveClip(three, "c", -9))).toEqual(["a", "b", "c"]);
  });

  it("leaves plain cuts behind where the order changed", () => {
    const swapped = moveClip(moveClip(three, "b", -4), "c", -25);
    expect(swapped.clips.map(({ gap, fadeIn, fadeOut }) => [gap, fadeIn, fadeOut])).toEqual([
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ]);
  });
});

describe("trimming", () => {
  it("moves only the edge that was dragged", () => {
    const later = trimStart(three, "b", 5);
    expect(later.clips[1]).toMatchObject({ start: 15, gap: 5 });
    expect(startsOf(later)).toEqual([0, 25, 40]);
    const sooner = trimEnd(three, "b", -5);
    expect(sooner.clips[1].end).toBe(25);
    expect(startsOf(sooner)).toEqual([0, 20, 40]);
  });

  it("overlaps the next clip when stretched over it", () => {
    const [, second, third] = trimEnd(three, "b", 3).clips;
    expect(second.fadeOut).toBe(3);
    expect(third).toMatchObject({ gap: -3, fadeIn: 3 });
  });

  it("stops at the ends of the recording", () => {
    expect(trimStart(three, "b", -40).clips[1].start).toBe(0);
    expect(trimEnd(three, "c", 500).clips[2].end).toBe(100);
  });

  it("keeps the first clip at the start of the timeline", () => {
    expect(startsOf(trimStart(three, "a", -5))).toEqual([0, 25, 45]);
    expect(startsOf(trimStart(three, "a", 5))).toEqual([0, 15, 35]);
  });

  it("keeps a sound over the same moment of the music", () => {
    const withSound = addSound(three, "boing", 28, "s");
    expect(trimStart(withSound, "b", 5).sounds[0].offset).toBe(3);
  });
});

describe("splitClip", () => {
  it("cuts a clip in two that play straight on", () => {
    const split = splitClip(addSound(three, "boing", 32, "s"), "b", 28, "b#2")!;
    expect(orderOf(split)).toEqual(["a", "b", "b#2", "c"]);
    expect(split.clips[1]).toMatchObject({ start: 10, end: 18 });
    expect(split.clips[2]).toMatchObject({ start: 18, end: 30, gap: 0 });
    expect(split.sounds[0]).toMatchObject({ clipKey: "b#2", offset: 4 });
  });

  it("does nothing outside the clip", () => {
    expect(splitClip(three, "b", 5, "b#2")).toBeNull();
  });
});

describe("removeClip", () => {
  it("closes the hole and takes the clip's sounds with it", () => {
    const removed = removeClip(addSound(three, "boing", 28, "s"), "b");
    expect(startsOf(removed)).toEqual([0, 20]);
    expect(removed.sounds).toEqual([]);
  });
});

describe("moveSound", () => {
  it("pins to the clip it is dropped on", () => {
    const moved = moveSound(addSound(three, "boing", 5, "s"), "s", 20);
    expect(moved.sounds[0]).toMatchObject({ clipKey: "b", offset: 5 });
  });
});

describe("setSoundLength", () => {
  const withSound = addSound(three, "boing", 5, "s");

  it("sets how long it lasts, never down to nothing", () => {
    expect(setSoundLength(withSound, "s", 4.5).sounds[0].length).toBe(4.5);
    expect(setSoundLength(withSound, "s", -3).sounds[0].length).toBe(0.1);
  });
});

describe("wholeRepeats", () => {
  it("finds the nearest length that doesn't cut a repeat short", () => {
    expect(wholeRepeats(7, 3)).toBe(6);
    expect(wholeRepeats(0.4, 3)).toBe(3);
  });
});

describe("snapTo", () => {
  it("takes the nearest target in reach", () => {
    expect(snapTo(10.2, [10, 10.3, 12], 0.5)).toBe(10.3);
    expect(snapTo(11, [10, 12], 0.5)).toBe(11);
  });
});

describe("setFadeMiddle", () => {
  it("bends one fade, keeps off the extremes, and lets go again", () => {
    expect(setFadeMiddle(three, "b", "fadeOut", 0.3).clips[1].fadeOutMiddle).toBe(0.3);
    expect(setFadeMiddle(three, "b", "fadeOut", 4).clips[1].fadeOutMiddle).toBeLessThan(1);
    const evened = setFadeMiddle(three, "b", "fadeOut", undefined);
    expect(evened.clips[1].fadeOutMiddle).toBeUndefined();
  });
});

describe("changeSound", () => {
  it("swaps the sound where it stands, at its own length", () => {
    const added = setSoundLength(addSound(three, "whoosh", 25, "s"), "s", 2.3);
    const [sound] = changeSound(added, "s", "boing").sounds;
    expect(sound).toEqual({ id: "s", sound: "boing", clipKey: "b", offset: 5, volume: 1 });
  });
});
