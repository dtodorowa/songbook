// Christmas mode's falling things and click bursts. Pure so the layout is testable;
// the component passes Math.random.

export const FALLING_EMOJI = [
  "❄️",
  "🎄",
  "🎅",
  "⛄",
  "🎁",
  "🦌",
  "⭐",
  "🔔",
  "🍪",
  "🤶",
  "✨",
  "❄️",
];
export const BURST_EMOJI = ["🎁", "✨", "🎄", "⭐", "🔔", "🍬", "❤️", "💚"];
export const LIGHT_COLORS = ["#ff2d2d", "#2dff5a", "#ffd92d", "#2db4ff", "#ff2df1"];

export type Flake = {
  emoji: string;
  /** Percent across the viewport. */
  left: number;
  /** Seconds; negative so the sky is already full on the first frame. */
  delay: number;
  duration: number;
  /** rem */
  size: number;
  /** px of sideways sway. */
  drift: number;
};

type Random = () => number;

function pick<T>(items: readonly T[], random: Random): T {
  return items[Math.floor(random() * items.length) % items.length];
}

function between(low: number, high: number, random: Random): number {
  return low + random() * (high - low);
}

export function makeFlakes(count: number, random: Random): Flake[] {
  return Array.from({ length: count }, () => {
    const duration = between(7, 16, random);
    return {
      emoji: pick(FALLING_EMOJI, random),
      left: between(0, 100, random),
      delay: -between(0, duration, random),
      duration,
      size: between(1, 2.6, random),
      drift: between(-60, 60, random),
    };
  });
}

export type Spark = { emoji: string; dx: number; dy: number };

/** Emoji flung outward in a ring from a click, each a little off the even spacing. */
export function makeBurst(count: number, random: Random): Spark[] {
  return Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2 + between(-0.3, 0.3, random);
    const distance = between(60, 140, random);
    return {
      emoji: pick(BURST_EMOJI, random),
      dx: Math.round(Math.cos(angle) * distance),
      dy: Math.round(Math.sin(angle) * distance),
    };
  });
}

export const DECORATIONS = [
  { key: "falling", label: "Falling emoji" },
  { key: "bursts", label: "Click bursts" },
  { key: "lights", label: "Fairy lights" },
  { key: "banner", label: "Scrolling banner" },
  { key: "border", label: "Candy cane border" },
] as const;

export type DecorationKey = (typeof DECORATIONS)[number]["key"];
export type DecorationSettings = Record<DecorationKey, boolean>;

export const DEFAULT_DECORATIONS: DecorationSettings = {
  falling: false,
  bursts: true,
  lights: true,
  banner: false,
  border: true,
};

/** Reads saved settings, falling back to the defaults for anything missing or broken. */
export function parseDecorations(saved: string | null): DecorationSettings {
  const settings = { ...DEFAULT_DECORATIONS };
  if (!saved) return settings;
  try {
    const parsed: unknown = JSON.parse(saved);
    if (typeof parsed !== "object" || parsed === null) return settings;
    for (const { key } of DECORATIONS) {
      const value = (parsed as Record<string, unknown>)[key];
      if (typeof value === "boolean") settings[key] = value;
    }
  } catch {
    return settings;
  }
  return settings;
}

/** Each strip across the top (lights, banner) is this tall: Tailwind's h-9. */
const TOP_STRIP_REM = 2.25;

/** How much room the page leaves at the top for the strips that are switched on. */
export function topStripsRem(settings: DecorationSettings): number {
  return [settings.lights, settings.banner].filter(Boolean).length * TOP_STRIP_REM;
}

export const SANTA_LINES = [
  "Ho ho hold the mic!",
  "I've seen your search history. Still on the nice list.",
  "Mariah texted. She wants her song back.",
  "Rudolph requested a key change.",
  "That high note? Elves heard it in Lapland.",
  "Click me. I have settings. Santa is very configurable.",
  "Sing louder, the neighbours deserve this.",
  "I only work one night a year and still hit every chorus.",
  "Tinsel is a lifestyle.",
  "You call it off key, I call it festive jazz.",
  "Mrs Claus says I hog the karaoke.",
  "Too much? Click me and turn some of it off.",
  "Last Christmas I gave you my heart. This Christmas, a setlist.",
  "Cookies first, then the bridge.",
  "The reindeer rated your last song 5 carrots.",
];

/** A random line that is never the one Santa just said. */
export function nextSantaLine(previous: string | null, random: Random): string {
  const choices = SANTA_LINES.filter((line) => line !== previous);
  return pick(choices, random);
}
