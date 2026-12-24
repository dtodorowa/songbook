import {
  DEFAULT_MIX_SECONDS,
  DEFAULT_OPENING,
  DEFAULT_TRANSITION,
  LOOK_LABELS,
  LOOK_SOUNDS,
  SOUND_LABELS,
  TRANSITION_LOOKS,
  TRANSITION_SOUNDS,
  type Transition,
  type TransitionLook,
  type TransitionSound,
} from "$lib/data/transition";

/** How long a handover owns the screen, in milliseconds. Every sprite is done by then. */
export const TRANSITION_MS = 3000;

/**
 * When a handover has the screen covered, in milliseconds. What comes next goes in
 * underneath now, so the handover clears onto it and never onto an empty screen.
 */
export const TRANSITION_COVERED_MS = 1200;

/** What a setlist keeps about its handovers. */
export type TransitionSettings = {
  transition?: Transition;
  transitions?: Readonly<Record<string, Transition>>;
  opening?: Transition;
};

const KNOWN_SOUNDS = new Set<string>([...TRANSITION_SOUNDS, "match"]);
const KNOWN_LOOKS = new Set<string>([...TRANSITION_LOOKS, "surprise"]);

/** A saved sound, or the fallback if it has since been retired (the fanfare). */
export function knownSound(sound: string, fallback: TransitionSound): TransitionSound {
  return TRANSITION_SOUNDS.find((known) => known === sound) ?? fallback;
}

/**
 * A saved handover with anything since retired (church bells, the air horn, the
 * fanfare) put back to a default, so an old setlist still plays something sensible.
 */
export function knownTransition(
  { look, sound, fadeSongs, mixSeconds }: Transition,
  fallbackSound: TransitionSound | "match" = "match"
): Transition {
  return {
    look: KNOWN_LOOKS.has(look) ? look : "none",
    sound: KNOWN_SOUNDS.has(sound) ? sound : fallbackSound,
    ...(fadeSongs && { fadeSongs }),
    ...(mixSeconds != null && { mixSeconds }),
  };
}

/** The handover into a song: its own if it has one, the setlist's otherwise. */
export function transitionInto(settings: TransitionSettings, entryKey: string): Transition {
  return knownTransition(
    settings.transitions?.[entryKey] ?? settings.transition ?? DEFAULT_TRANSITION
  );
}

/** Whether a look can have the songs fade under it. A plain cut that fades is a mix. */
export function canFadeUnder(look: Transition["look"]): boolean {
  return look === "surprise" || !UNDRAWN_LOOKS.includes(look);
}

/** How long a handover fades one song into the other, or null when the sound just cuts. */
export function mixSecondsOf({ look, fadeSongs, mixSeconds }: Transition): number | null {
  const fades = look === "mix" || (fadeSongs && canFadeUnder(look));
  return fades ? (mixSeconds ?? DEFAULT_MIX_SECONDS) : null;
}

/** Seconds a handover takes to hide the screen, so it can start that long before the cut. */
export function coverSecondsOf({ look }: Transition): number {
  return canFadeUnder(look) ? TRANSITION_COVERED_MS / 1000 : 0;
}

/** What plays as the first song starts. */
export function openingOf(settings: TransitionSettings): Transition {
  return knownTransition(settings.opening ?? DEFAULT_OPENING, DEFAULT_OPENING.sound);
}

/** Looks that draw nothing: a plain cut, and a mix that only blends the two songs. */
export const UNDRAWN_LOOKS: readonly TransitionLook[] = ["none", "mix"];

/** The looks a surprise can land on. One with nothing to see would be no surprise. */
export const SURPRISE_LOOKS = TRANSITION_LOOKS.filter((look) => !UNDRAWN_LOOKS.includes(look));

/** A handover with the surprise rolled and the matching sound looked up. */
export type ResolvedTransition = { look: TransitionLook; sound: TransitionSound };

export function resolveTransition(
  transition: Transition,
  random: () => number = Math.random
): ResolvedTransition {
  const look =
    transition.look === "surprise"
      ? SURPRISE_LOOKS[Math.floor(random() * SURPRISE_LOOKS.length)]
      : transition.look;
  const sound = transition.sound === "match" ? LOOK_SOUNDS[look] : transition.sound;
  return { look, sound };
}

/** "Giant bells with church bells", for a row that names a handover. */
export function describeTransition(transition: Transition): string {
  const { look, sound } = transition;
  const mixSeconds = mixSecondsOf(transition);
  if (mixSeconds != null) {
    const fade = `${LOOK_LABELS[look]}, ${mixSeconds.toFixed(1)}s fade`;
    return sound === "match" || sound === "none"
      ? fade
      : `${fade} with ${SOUND_LABELS[sound].toLowerCase()}`;
  }
  if (sound === "match") return LOOK_LABELS[look];
  if (look === "none") return SOUND_LABELS[sound];
  return `${LOOK_LABELS[look]} with ${SOUND_LABELS[sound].toLowerCase()}`;
}

/** The per-song handovers with one changed, or dropped back to the setlist's with null. */
export function withTransition(
  transitions: Readonly<Record<string, Transition>>,
  entryKey: string,
  transition: Transition | null
): Record<string, Transition> {
  const next = { ...transitions };
  if (transition) next[entryKey] = transition;
  else delete next[entryKey];
  return next;
}

/**
 * One moving thing in a handover: an emoji, a word or a coloured panel, positioned
 * by its keyframes (Web Animations, so no stylesheet keyframes per look).
 */
export type Sprite = {
  content: string;
  className: string;
  style: string;
  keyframes: Keyframe[];
  duration: number;
  delay: number;
  easing: string;
};

type Random = () => number;

const CENTERED = "translate(-50%, -50%)";

function between(random: Random, low: number, high: number): number {
  return low + random() * (high - low);
}

function pick<T>(random: Random, items: readonly T[]): T {
  return items[Math.floor(random() * items.length)];
}

function sprite(partial: Partial<Sprite> & Pick<Sprite, "keyframes" | "duration">): Sprite {
  return { content: "", className: "", style: "", delay: 0, easing: "ease-out", ...partial };
}

/** Big shouty words that punch in and fade, e.g. "TA-DA!". */
function shout(text: string, delay: number, at = { x: 50, y: 50 }, colour = "#fde68a"): Sprite {
  return sprite({
    content: text,
    className:
      "font-serif text-[12vmin] leading-none font-black whitespace-nowrap [text-shadow:0_0_40px_rgba(0,0,0,0.6)]",
    style: `left: ${at.x}vw; top: ${at.y}vh; color: ${colour};`,
    keyframes: [
      { transform: `${CENTERED} scale(0) rotate(-12deg)`, opacity: 0 },
      { transform: `${CENTERED} scale(1.3) rotate(4deg)`, opacity: 1, offset: 0.25 },
      { transform: `${CENTERED} scale(1) rotate(-2deg)`, opacity: 1, offset: 0.7 },
      { transform: `${CENTERED} scale(1.6)`, opacity: 0 },
    ],
    duration: 1300,
    delay,
    easing: "cubic-bezier(0.2, 0.9, 0.3, 1.3)",
  });
}

/** A full-screen wash that swells and fades, under everything else. */
function glow(background: string, peak = 0.6, duration = TRANSITION_MS): Sprite {
  return sprite({
    className: "inset-0",
    style: `background: ${background};`,
    keyframes: [{ opacity: 0 }, { opacity: peak, offset: 0.35 }, { opacity: 0 }],
    duration,
  });
}

/** A starburst flung out from a point. */
function burst(
  random: Random,
  count: number,
  emoji: readonly string[],
  { x = 50, y = 50, delay = 0, reach = [25, 70] } = {}
): Sprite[] {
  return Array.from({ length: count }, () => {
    const angle = random() * Math.PI * 2;
    const distance = between(random, reach[0], reach[1]);
    const dx = Math.cos(angle) * distance;
    const dy = Math.sin(angle) * distance;
    return sprite({
      content: pick(random, emoji),
      className: "leading-none",
      style: `left: ${x}vw; top: ${y}vh; font-size: ${between(random, 3, 9)}vmin;`,
      keyframes: [
        { transform: `${CENTERED} scale(0)`, opacity: 1 },
        {
          transform: `${CENTERED} translate(${dx * 0.8}vmin, ${dy * 0.8}vmin) scale(1.3) rotate(${between(random, -180, 180)}deg)`,
          opacity: 1,
          offset: 0.55,
        },
        {
          transform: `${CENTERED} translate(${dx}vmin, ${dy + 12}vmin) scale(0.4) rotate(${between(random, -360, 360)}deg)`,
          opacity: 0,
        },
      ],
      duration: between(random, 1100, 1600),
      delay: delay + between(random, 0, 250),
      easing: "cubic-bezier(0.1, 0.8, 0.3, 1)",
    });
  });
}

/** Santa's sleigh and its sparkle trail crossing the screen, with nothing behind it. */
export function sleighPass(random: Random = Math.random): Sprite[] {
  const path = [
    { x: 110, y: 34 },
    { x: 70, y: 24 },
    { x: 35, y: 34 },
    { x: 0, y: 22 },
    { x: -70, y: 28 },
  ];
  const trail = Array.from({ length: 34 }, (_, index) => {
    const progress = index / 34;
    return sprite({
      content: pick(random, ["✨", "⭐", "💫"]),
      className: "leading-none",
      style: `left: ${105 - progress * 120}vw; top: ${between(random, 26, 44)}vh; font-size: ${between(random, 3, 6)}vmin;`,
      keyframes: [
        { transform: `${CENTERED} scale(0)`, opacity: 0 },
        { transform: `${CENTERED} scale(1.4) rotate(90deg)`, opacity: 1, offset: 0.2 },
        { transform: `${CENTERED} translateY(14vh) scale(0.2) rotate(240deg)`, opacity: 0 },
      ],
      duration: 1000,
      delay: 250 + progress * 1300,
    });
  });
  return [
    ...trail,
    sprite({
      content: "🦌🦌🦌🛷🎅",
      className:
        "leading-none whitespace-nowrap [filter:drop-shadow(0_0_24px_rgba(253,224,71,0.8))]",
      style: "font-size: 15vmin;",
      keyframes: path.map(({ x, y }, index) => ({
        transform: `translate(${x}vw, ${y}vh) rotate(${index % 2 ? -6 : 6}deg)`,
      })),
      duration: 2200,
      delay: 100,
      easing: "linear",
    }),
  ];
}

function sleigh(random: Random): Sprite[] {
  return [
    glow("radial-gradient(circle at 50% 35%, rgba(253,224,71,0.5), rgba(15,23,42,0.85) 70%)", 0.9),
    ...sleighPass(random),
  ];
}

/** One firework: a white pop, then a ring of sparkles somewhere on the screen. */
export function fireworkSprites(random: Random = Math.random): Sprite[] {
  const x = between(random, 15, 85);
  const y = between(random, 15, 60);
  const colours = [
    ["✨", "⭐", "🌟"],
    ["❤️", "💖", "✨"],
    ["💚", "🎄", "✨"],
    ["💙", "❄️", "✨"],
  ];
  return [
    sprite({
      className: "rounded-full bg-white blur-sm",
      style: `left: ${x}vw; top: ${y}vh; width: 10vmin; height: 10vmin;`,
      keyframes: [
        { transform: `${CENTERED} scale(0)`, opacity: 1 },
        { transform: `${CENTERED} scale(4)`, opacity: 0 },
      ],
      duration: 600,
    }),
    ...burst(random, 40, pick(random, colours), { x, y, reach: [18, 45] }),
  ];
}

function bells(): Sprite[] {
  const swing = (from: number) => [
    { transform: `${CENTERED} translateY(-70vh) rotate(${from}deg)` },
    { transform: `${CENTERED} translateY(0) rotate(${-from}deg)`, offset: 0.25 },
    { transform: `${CENTERED} rotate(${from}deg)`, offset: 0.45 },
    { transform: `${CENTERED} rotate(${-from}deg)`, offset: 0.65 },
    { transform: `${CENTERED} rotate(${from / 2}deg)`, offset: 0.8 },
    { transform: `${CENTERED} translateY(-80vh) rotate(0deg)` },
  ];
  const bell = (x: number, size: number, from: number, delay: number) =>
    sprite({
      content: "🔔",
      className: "leading-none [filter:drop-shadow(0_0_30px_rgba(250,204,21,0.9))]",
      style: `left: ${x}vw; top: 38vh; font-size: ${size}vmin;`,
      keyframes: swing(from),
      duration: 2300,
      delay,
      easing: "ease-in-out",
    });
  return [
    glow("radial-gradient(circle at 50% 40%, rgba(250,204,21,0.55), rgba(69,26,3,0.9) 75%)", 0.95),
    bell(22, 24, 35, 0),
    bell(50, 34, -40, 80),
    bell(78, 24, 35, 160),
  ];
}

function sparkle(random: Random): Sprite[] {
  return [
    glow("radial-gradient(circle, rgba(255,255,255,0.9), rgba(88,28,135,0.85) 60%)", 0.85),
    sprite({
      className: "rounded-full bg-white",
      style: "left: 50vw; top: 50vh; width: 20vmin; height: 20vmin;",
      keyframes: [
        { transform: `${CENTERED} scale(0)`, opacity: 1 },
        { transform: `${CENTERED} scale(8)`, opacity: 0 },
      ],
      duration: 900,
      delay: 150,
    }),
    ...burst(random, 50, ["✨", "⭐", "🌟", "💫"], { delay: 100 }),
    ...burst(random, 30, ["✨", "💖", "⭐"], { delay: 700, reach: [10, 50] }),
  ];
}

function blizzard(random: Random): Sprite[] {
  const flakes = Array.from({ length: 110 }, () => {
    const y = between(random, -10, 100);
    return sprite({
      content: pick(random, ["❄️", "❄", "❅", "❆"]),
      className: "leading-none text-white",
      style: `left: 0; top: 0; font-size: ${between(random, 2, 10)}vmin;`,
      keyframes: [
        { transform: `translate(-15vw, ${y}vh) rotate(0deg)` },
        {
          transform: `translate(115vw, ${y + between(random, 5, 25)}vh) rotate(${between(random, 180, 720)}deg)`,
        },
      ],
      duration: between(random, 700, 1300),
      delay: between(random, 0, 1300),
      easing: "linear",
    });
  });
  return [
    sprite({
      className: "inset-0",
      style: "background: linear-gradient(100deg, #e0f2fe, #ffffff 50%, #bae6fd);",
      keyframes: [
        { opacity: 0 },
        { opacity: 0.97, offset: 0.35 },
        { opacity: 0.97, offset: 0.6 },
        { opacity: 0 },
      ],
      duration: TRANSITION_MS,
    }),
    ...flakes,
  ];
}

function present(random: Random): Sprite[] {
  return [
    glow("radial-gradient(circle, rgba(220,38,38,0.6), rgba(20,83,45,0.9) 70%)", 0.95),
    sprite({
      content: "🎁",
      className: "leading-none",
      style: "left: 50vw; top: 50vh; font-size: 30vmin;",
      keyframes: [
        { transform: `${CENTERED} scale(0.1)`, opacity: 1 },
        { transform: `${CENTERED} scale(1) rotate(-12deg)`, offset: 0.2 },
        { transform: `${CENTERED} scale(1.05) rotate(12deg)`, offset: 0.3 },
        { transform: `${CENTERED} scale(1.1) rotate(-14deg)`, offset: 0.4 },
        { transform: `${CENTERED} scale(1.15) rotate(14deg)`, offset: 0.5 },
        { transform: `${CENTERED} scale(1.2) rotate(-8deg)`, offset: 0.58, opacity: 1 },
        { transform: `${CENTERED} scale(6) rotate(0deg)`, opacity: 0, offset: 0.68 },
        { transform: `${CENTERED} scale(6)`, opacity: 0 },
      ],
      duration: 2200,
      easing: "ease-in-out",
    }),
    ...burst(random, 70, ["🎉", "🎊", "⭐", "🍬", "🎀"], { delay: 1250, reach: [30, 90] }),
    shout("TA-DA!", 1300),
  ];
}

function stampede(random: Random): Sprite[] {
  const deer = Array.from({ length: 16 }, (_, index) => {
    const y = between(random, 40, 88);
    const hop = between(random, 4, 9);
    return sprite({
      content: index % 5 === 4 ? "🦌💨" : "🦌",
      className: "leading-none whitespace-nowrap",
      style: `left: 0; top: 0; font-size: ${between(random, 10, 18)}vmin;`,
      keyframes: Array.from({ length: 9 }, (_, step) => ({
        transform: `translate(${115 - step * 18}vw, ${y - (step % 2 ? hop : 0)}vh)`,
      })),
      duration: between(random, 1100, 1500),
      delay: between(random, 0, 900),
      easing: "linear",
    });
  });
  return [
    glow("linear-gradient(180deg, rgba(30,41,59,0.9), rgba(120,53,15,0.85))", 0.9),
    ...deer,
    shout("STAMPEDE!", 200, { x: 50, y: 22 }, "#fca5a5"),
  ];
}

function candyCane(): Sprite[] {
  const stripes =
    "repeating-linear-gradient(45deg, #dc2626 0 7vmin, #ffffff 7vmin 14vmin, #16a34a 14vmin 16vmin, #ffffff 16vmin 21vmin)";
  const glideIn = "cubic-bezier(0.3, 0, 0.15, 1)";
  const glideOut = "cubic-bezier(0.6, 0, 0.4, 1)";
  return [
    sprite({
      className: "top-0 -left-[30vw] h-screen w-[160vw] shadow-[0_0_60px_rgba(0,0,0,0.5)]",
      style: `background: ${stripes};`,
      // Starts far enough out that the slanted edge is off screen too, or it pops in.
      keyframes: [
        { transform: "translateX(170vw) skewX(-18deg)", easing: glideIn },
        { transform: "translateX(0) skewX(-18deg)", offset: 0.42 },
        { transform: "translateX(0) skewX(-18deg)", offset: 0.5, easing: glideOut },
        { transform: "translateX(-170vw) skewX(-18deg)" },
      ],
      duration: TRANSITION_MS - 200,
      easing: "linear",
    }),
  ];
}

function disco(random: Random): Sprite[] {
  return [
    sprite({
      className: "-inset-[50%] mix-blend-screen",
      style:
        "background: conic-gradient(from 0deg, #f43f5e, #f59e0b, #84cc16, #06b6d4, #8b5cf6, #ec4899, #f43f5e);",
      keyframes: [
        { transform: "rotate(0deg)", opacity: 0 },
        { opacity: 0.8, offset: 0.15 },
        { opacity: 0.3, offset: 0.25 },
        { opacity: 0.85, offset: 0.35 },
        { opacity: 0.3, offset: 0.45 },
        { opacity: 0.85, offset: 0.55 },
        { opacity: 0.4, offset: 0.7 },
        { transform: "rotate(540deg)", opacity: 0 },
      ],
      duration: TRANSITION_MS,
      easing: "linear",
    }),
    sprite({
      className: "w-1 bg-white/70",
      style: "left: 50vw; top: 0; height: 30vh;",
      keyframes: [
        { transform: "translateY(-100%)" },
        { transform: "translateY(0)", offset: 0.25 },
        { transform: "translateY(0)", offset: 0.8 },
        { transform: "translateY(-100%)" },
      ],
      duration: TRANSITION_MS,
      easing: "cubic-bezier(0.3, 1.4, 0.5, 1)",
    }),
    sprite({
      content: "🪩",
      className: "leading-none [filter:drop-shadow(0_0_40px_white)]",
      style: "left: 50vw; top: 30vh; font-size: 26vmin;",
      keyframes: [
        { transform: `${CENTERED} translateY(-80vh) rotate(0deg)` },
        { transform: `${CENTERED} translateY(0) rotate(180deg)`, offset: 0.25 },
        { transform: `${CENTERED} rotate(540deg)`, offset: 0.8 },
        { transform: `${CENTERED} translateY(-80vh) rotate(720deg)` },
      ],
      duration: TRANSITION_MS,
      easing: "cubic-bezier(0.3, 1.4, 0.5, 1)",
    }),
    ...burst(random, 24, ["✨", "💜", "💛", "💚"], { y: 30, delay: 600, reach: [20, 60] }),
    shout("PARTY!", 900, { x: 50, y: 72 }, "#f0abfc"),
  ];
}

function santaSlam(): Sprite[] {
  const ho = (x: number, y: number, delay: number, colour: string) =>
    shout("HO!", delay, { x, y }, colour);
  return [
    glow("radial-gradient(circle, rgba(239,68,68,0.7), rgba(127,29,29,0.95) 70%)", 0.95),
    sprite({
      content: "🎅",
      className: "leading-none",
      style: "left: 50vw; top: 50vh; font-size: 20vmin;",
      keyframes: [
        { transform: `${CENTERED} scale(0.05) rotate(-720deg)`, opacity: 1 },
        { transform: `${CENTERED} scale(1.4) rotate(10deg)`, offset: 0.35 },
        { transform: `${CENTERED} scale(1.2) rotate(-6deg)`, offset: 0.5 },
        { transform: `${CENTERED} scale(14) rotate(0deg)`, opacity: 1, offset: 0.85 },
        { transform: `${CENTERED} scale(18)`, opacity: 0 },
      ],
      duration: 2300,
      easing: "cubic-bezier(0.5, 0, 0.5, 1)",
    }),
    ho(22, 25, 250, "#ffffff"),
    ho(78, 30, 550, "#fde68a"),
    ho(30, 78, 850, "#bbf7d0"),
  ];
}

function tinsel(): Sprite[] {
  const curtain =
    "repeating-linear-gradient(90deg, #facc15 0 1.2vw, #fde68a 1.2vw 1.8vw, #ca8a04 1.8vw 2.6vw, #fef9c3 2.6vw 3vw)";
  const half = (side: "left" | "right") =>
    sprite({
      className: `top-0 h-screen w-[52vw] ${side === "left" ? "left-0" : "right-0"} shadow-[0_0_40px_rgba(0,0,0,0.6)]`,
      style: `background: ${curtain};`,
      keyframes: [
        { transform: `translateX(${side === "left" ? -100 : 100}%)` },
        { transform: "translateX(0)", offset: 0.35 },
        { transform: "translateX(0)", offset: 0.62 },
        { transform: `translateX(${side === "left" ? -100 : 100}%)` },
      ],
      duration: TRANSITION_MS - 100,
      easing: "cubic-bezier(0.7, 0, 0.3, 1)",
    });
  return [
    half("left"),
    half("right"),
    sprite({
      content: "⭐",
      className: "leading-none [filter:drop-shadow(0_0_50px_white)]",
      style: "left: 50vw; top: 50vh; font-size: 30vmin;",
      keyframes: [
        { transform: `${CENTERED} scale(0) rotate(-180deg)`, opacity: 0 },
        { transform: `${CENTERED} scale(1.3) rotate(15deg)`, opacity: 1, offset: 0.4 },
        { transform: `${CENTERED} scale(1) rotate(0deg)`, opacity: 1, offset: 0.7 },
        { transform: `${CENTERED} scale(3)`, opacity: 0 },
      ],
      duration: 1200,
      delay: 700,
      easing: "cubic-bezier(0.2, 0.9, 0.3, 1.4)",
    }),
  ];
}

/** The choreography for a look. A plain cut has none. */
export function lookSprites(look: TransitionLook, random: Random = Math.random): Sprite[] {
  switch (look) {
    case "none":
    case "mix":
      return [];
    case "sleigh":
      return sleigh(random);
    case "bells":
      return bells();
    case "sparkle":
      return sparkle(random);
    case "blizzard":
      return blizzard(random);
    case "present":
      return present(random);
    case "stampede":
      return stampede(random);
    case "candy-cane":
      return candyCane();
    case "disco":
      return disco(random);
    case "santa-slam":
      return santaSlam();
    case "tinsel":
      return tinsel();
  }
}
