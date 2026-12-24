import { describe, expect, it } from "vitest";
import {
  DEFAULT_MIX_SECONDS,
  DEFAULT_OPENING,
  DEFAULT_TRANSITION,
  TRANSITION_LOOKS,
  type Transition,
} from "$lib/data/transition";
import {
  describeTransition,
  lookSprites,
  knownTransition,
  mixSecondsOf,
  openingOf,
  resolveTransition,
  SURPRISE_LOOKS,
  TRANSITION_MS,
  UNDRAWN_LOOKS,
  transitionInto,
  withTransition,
} from "./transitions";

describe("transitionInto", () => {
  it("falls back to the plain whoosh for a setlist saved before transitions", () => {
    expect(transitionInto({}, "a")).toEqual(DEFAULT_TRANSITION);
  });

  it("uses the setlist's handover unless the song has its own", () => {
    const settings = {
      transition: { look: "bells", sound: "match" },
      transitions: { b: { look: "disco", sound: "drumroll" } },
    } as const;
    expect(transitionInto(settings, "a")).toEqual({ look: "bells", sound: "match" });
    expect(transitionInto(settings, "b")).toEqual({ look: "disco", sound: "drumroll" });
  });
});

describe("retired choices", () => {
  it("plays the look's own sound where church bells or the air horn were saved", () => {
    const saved = { look: "bells", sound: "church-bells" } as unknown as Transition;
    expect(transitionInto({ transition: saved }, "a")).toEqual({ look: "bells", sound: "match" });
  });
});

describe("openingOf", () => {
  it("swaps the retired fanfare for the default opening sound", () => {
    const saved = { look: "sparkle", sound: "fanfare" } as unknown as Transition;
    expect(openingOf({ opening: saved })).toEqual({ look: "sparkle", sound: "magical-elf" });
  });

  it("opens with the magical elf unless the setlist chose otherwise", () => {
    expect(openingOf({})).toEqual(DEFAULT_OPENING);
    const elf: Transition = { look: "sparkle", sound: "magical-elf" };
    expect(openingOf({ opening: elf })).toEqual(elf);
  });
});

describe("resolveTransition", () => {
  it("looks up the sound that goes with the look", () => {
    expect(resolveTransition({ look: "sleigh", sound: "match" })).toEqual({
      look: "sleigh",
      sound: "sleigh-bells",
    });
  });

  it("mixes without a sound of its own", () => {
    expect(resolveTransition({ look: "mix", sound: "match" }).sound).toBe("none");
  });

  it("keeps a chosen sound", () => {
    expect(resolveTransition({ look: "sleigh", sound: "boing" }).sound).toBe("boing");
  });

  it("never rolls a plain cut for a surprise", () => {
    expect(resolveTransition({ look: "surprise", sound: "none" }, () => 0).look).toBe(
      SURPRISE_LOOKS[0]
    );
    expect(resolveTransition({ look: "surprise", sound: "none" }, () => 0.999).look).toBe(
      SURPRISE_LOOKS.at(-1)
    );
    expect(SURPRISE_LOOKS).not.toContain("none");
    expect(SURPRISE_LOOKS).not.toContain("mix");
  });
});

describe("withTransition", () => {
  it("sets one song's handover without touching the input", () => {
    const before = { a: DEFAULT_TRANSITION };
    const after = withTransition(before, "b", { look: "tinsel", sound: "drumroll" });
    expect(after).toEqual({ a: DEFAULT_TRANSITION, b: { look: "tinsel", sound: "drumroll" } });
    expect(before).toEqual({ a: DEFAULT_TRANSITION });
  });

  it("drops a song back to the setlist's handover with null", () => {
    expect(withTransition({ a: DEFAULT_TRANSITION }, "a", null)).toEqual({});
  });
});

describe("lookSprites", () => {
  it("draws nothing for a plain cut", () => {
    expect(lookSprites("none")).toEqual([]);
    expect(lookSprites("mix")).toEqual([]);
  });

  it.each(TRANSITION_LOOKS.filter((look) => !UNDRAWN_LOOKS.includes(look)))(
    "%s draws something and is gone before the handover ends",
    (look) => {
      const sprites = lookSprites(look, () => 0.5);
      expect(sprites.length).toBeGreaterThan(0);
      for (const sprite of sprites) {
        expect(sprite.delay + sprite.duration).toBeLessThanOrEqual(TRANSITION_MS);
      }
    }
  );
});

describe("mix length", () => {
  it("is kept per song, with a default for a mix that never chose one", () => {
    const settings = {
      transition: { look: "mix", sound: "match" },
      transitions: { b: { look: "mix", sound: "match", mixSeconds: 4 } },
    } as const;
    expect(mixSecondsOf(transitionInto(settings, "a"))).toBe(DEFAULT_MIX_SECONDS);
    expect(mixSecondsOf(transitionInto(settings, "b"))).toBe(4);
    expect(mixSecondsOf({ look: "bells", sound: "match", mixSeconds: 4 })).toBeNull();
  });

  it("applies to any drawn look that fades the songs, but not to a plain cut", () => {
    const fading = { sound: "match", fadeSongs: true, mixSeconds: 4 } as const;
    expect(mixSecondsOf(knownTransition({ ...fading, look: "bells" }))).toBe(4);
    expect(mixSecondsOf({ ...fading, look: "surprise" })).toBe(4);
    expect(mixSecondsOf({ ...fading, look: "none" })).toBeNull();
  });
});

describe("describeTransition", () => {
  it("says how long a mix fades", () => {
    expect(describeTransition({ look: "mix", sound: "match", mixSeconds: 3 })).toBe(
      "Mix, 3.0s fade"
    );
    expect(describeTransition({ look: "mix", sound: "boing" })).toBe("Mix, 3.0s fade with boing");
  });

  it("adds the fade under a look", () => {
    expect(describeTransition({ look: "bells", sound: "match", fadeSongs: true })).toBe(
      "Giant bells, 3.0s fade"
    );
  });

  it("names the look alone when the sound goes with it", () => {
    expect(describeTransition({ look: "bells", sound: "match" })).toBe("Giant bells");
  });

  it("names the sound alone on a plain cut", () => {
    expect(describeTransition({ look: "none", sound: "whoosh" })).toBe("Whoosh");
  });

  it("names both when they were picked apart", () => {
    expect(describeTransition({ look: "disco", sound: "ho-ho-ho" })).toBe(
      "Disco ball drop with ho ho ho"
    );
  });
});
