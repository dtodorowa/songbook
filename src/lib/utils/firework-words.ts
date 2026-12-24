// A rocket goes up, bursts, and its sparks settle into glowing words, with fireworks
// going off around them for as long as the screen is up.
import { createLayer, type Painter, type Surface } from "./canvas-stage";
import { clamp01, smoothBetween } from "./easing";
import { fitLines } from "./text-fit";

const COLORS = ["#ff5b5b", "#4be36a", "#ffd23b", "#4fbcff", "#ff66dc"];
const GOLD = "#ffcf5c";
const SPARKS = 1100;

const LAUNCH_SECONDS = 1.2;
/** When the first sparks turn for home, and how long the flight takes. */
const HOMING_FROM = 0.55;
const HOMING_SECONDS = 1.9;
/** The solid words come up under the last sparks to land. */
const WORDS_FROM = LAUNCH_SECONDS + 1.7;
const WORDS_SECONDS = 1.5;
const SPARKS_GONE_AT = WORDS_FROM + WORDS_SECONDS + 0.6;

const BURST_SECONDS = 2.6;

type Point = { x: number; y: number };
type Spark = Point & { angle: number; reach: number; color: number; delay: number; size: number };
type Burst = Point & {
  at: number;
  color: string;
  reach: number;
  rays: { x: number; y: number; reach: number }[];
};

function between(low: number, high: number): number {
  return low + Math.random() * (high - low);
}

/** A soft dot, drawn once and stamped, which is far cheaper than a blur per spark. */
function glowSprite(color: string): HTMLCanvasElement {
  const { canvas, context } = createLayer(64, 64);
  const glow = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, "white");
  glow.addColorStop(0.18, color);
  glow.addColorStop(0.45, `${color}55`);
  glow.addColorStop(1, `${color}00`);
  context.fillStyle = glow;
  context.fillRect(0, 0, 64, 64);
  return canvas;
}

/** The finished words in gold light, and points spread evenly over their letters. */
function drawWords(message: string, family: string, width: number, height: number) {
  const words = createLayer(width, height);
  const { context } = words;
  const fontAt = (size: number) => `400 ${size}px ${family}`;
  context.font = fontAt(100);
  const { lines, size } = fitLines(message, (line) => context.measureText(line).width / 100, {
    width: width * 0.8,
    height: height * 0.56,
    lineHeight: 1.08,
    maxLines: 3,
  });
  const write = (target: CanvasRenderingContext2D) => {
    target.font = fontAt(size);
    target.textAlign = "center";
    target.textBaseline = "middle";
    lines.forEach((line, index) =>
      target.fillText(
        line,
        width / 2,
        height * 0.46 + (index - (lines.length - 1) / 2) * size * 1.08
      )
    );
  };

  context.fillStyle = "#ff9a2e";
  context.shadowColor = "#ff8a1e";
  context.shadowBlur = size * 0.28;
  write(context);
  context.shadowColor = "#ffc64d";
  context.shadowBlur = size * 0.08;
  write(context);
  context.shadowBlur = 0;
  const top = height * 0.46 - (lines.length * size) / 2;
  const gold = context.createLinearGradient(0, top, 0, top + lines.length * size);
  gold.addColorStop(0, "#fff8dc");
  gold.addColorStop(0.5, "#ffdc7a");
  gold.addColorStop(1, "#ffb63d");
  context.fillStyle = gold;
  write(context);

  const SHRINK = 4;
  const mask = createLayer(width / SHRINK, height / SHRINK);
  mask.context.scale(1 / SHRINK, 1 / SHRINK);
  write(mask.context);
  const pixels = mask.context.getImageData(0, 0, mask.width, mask.height).data;
  const inside: Point[] = [];
  for (let index = 0; index < mask.width * mask.height; index++) {
    if (pixels[index * 4 + 3] < 128) continue;
    const x = (index % mask.width) + Math.random();
    inside.push({ x: x * SHRINK, y: (Math.floor(index / mask.width) + Math.random()) * SHRINK });
  }
  return { image: words.canvas, inside };
}

function pick<Item>(items: readonly Item[]): Item {
  return items[Math.floor(Math.random() * items.length)];
}

export function fireworkWords(
  { context, width, height }: Surface,
  { message, family }: { message: string; family: string },
  still: boolean
): Painter {
  const unit = height / 900;
  const center = { x: width / 2, y: height * 0.46 };
  const colored = COLORS.map(glowSprite);
  const gold = glowSprite(GOLD);
  const words = message ? drawWords(message, family, width, height) : null;
  const inside = words?.inside.length ? words.inside : null;

  const sparks: Spark[] = inside
    ? Array.from({ length: SPARKS }, () => {
        const home = pick(inside);
        return {
          ...home,
          angle: Math.random() * Math.PI * 2,
          reach: Math.sqrt(Math.random()) * between(0.3, 0.62) * height,
          color: Math.floor(Math.random() * COLORS.length),
          // The words fill in from left to right.
          delay: (home.x / width) * 0.5 + Math.random() * 0.15,
          size: between(8, 15) * unit,
        };
      })
    : [];

  const twinkles = inside
    ? Array.from({ length: 16 }, () => ({ ...pick(inside), from: between(0, 3), length: 1 }))
    : [];

  function stamp(sprite: HTMLCanvasElement, x: number, y: number, size: number, alpha: number) {
    if (alpha <= 0) return;
    context.globalAlpha = Math.min(1, alpha);
    context.drawImage(sprite, x - size / 2, y - size / 2, size, size);
  }

  function paintRocket(seconds: number) {
    if (seconds > LAUNCH_SECONDS + 0.5) return;
    const heightAt = (at: number) => height - (height - center.y) * (1 - (1 - clamp01(at)) ** 2.4);
    for (let index = 0; index < 26; index++) {
      const at = seconds / LAUNCH_SECONDS - index * 0.014;
      if (at <= 0 || at > 1) continue;
      stamp(gold, center.x, heightAt(at), (20 - index * 0.6) * unit, (1 - index / 26) * 0.8);
    }
    const flash = seconds - LAUNCH_SECONDS;
    if (flash > 0) stamp(gold, center.x, center.y, height * 0.9, (1 - flash / 0.5) ** 2 * 0.7);
  }

  function paintSparks(seconds: number) {
    if (seconds > SPARKS_GONE_AT) return;
    const landed = smoothBetween(seconds, WORDS_FROM + 0.4, WORDS_SECONDS);
    for (const spark of sparks) {
      const age = seconds - LAUNCH_SECONDS;
      if (age <= 0) return;
      const out = spark.reach * (1 - Math.exp(-2.8 * age));
      const burstX = center.x + Math.cos(spark.angle) * out * 1.4;
      const burstY = center.y + Math.sin(spark.angle) * out + age * age * 26 * unit;
      const home = smoothBetween(age, HOMING_FROM + spark.delay, HOMING_SECONDS);
      const x = burstX + (spark.x - burstX) * home;
      const y = burstY + (spark.y - burstY) * home;
      const size = spark.size * (1.5 - 0.7 * home);
      stamp(colored[spark.color], x, y, size, (1 - home) * 0.95);
      stamp(gold, x, y, size, home * (1 - landed));
    }
  }

  function paintWords(seconds: number) {
    if (!words) return;
    const shown = smoothBetween(seconds, WORDS_FROM, WORDS_SECONDS);
    if (shown === 0) return;
    context.globalCompositeOperation = "source-over";
    context.globalAlpha = shown;
    context.drawImage(words.image, 0, 0);
    context.globalCompositeOperation = "lighter";
    // A slow breath of extra light keeps the words alive without moving them.
    context.globalAlpha = shown * (0.09 + 0.09 * Math.sin(seconds * 1.6));
    context.drawImage(words.image, 0, 0);
  }

  function paintTwinkles(seconds: number) {
    if (!inside) return;
    for (const twinkle of twinkles) {
      const at = (seconds - SPARKS_GONE_AT - twinkle.from) / twinkle.length;
      if (at < 0) continue;
      if (at > 1) {
        const from = seconds - SPARKS_GONE_AT + between(0, 2);
        Object.assign(twinkle, pick(inside), { from, length: between(0.9, 1.6) });
        continue;
      }
      stamp(gold, twinkle.x, twinkle.y, 46 * unit, Math.sin(at * Math.PI) ** 2);
    }
  }

  const bursts: Burst[] = [];
  let nextBurst = words ? SPARKS_GONE_AT - 1 : 0.3;

  function launchBurst(seconds: number) {
    // Round the words when there are any, across the sky when there aren't.
    const above = Math.random() < 0.55;
    const wordsY = above ? between(0.1, 0.22) : between(0.74, 0.86);
    const reach = (words ? between(0.12, 0.2) : between(0.2, 0.4)) * height;
    const rays = Array.from({ length: words ? 70 : 130 }, () => {
      const angle = Math.random() * Math.PI * 2;
      const spread = Math.random() < 0.6 ? between(0.85, 1) : between(0.3, 0.85);
      return { x: Math.cos(angle), y: Math.sin(angle), reach: spread };
    });
    bursts.push({
      x: between(0.1, 0.9) * width,
      y: (words ? wordsY : between(0.18, 0.55)) * height,
      at: seconds,
      color: pick(COLORS),
      reach,
      rays,
    });
    nextBurst = seconds + (words ? between(1, 2.2) : between(0.5, 1.1));
  }

  function paintBurst(burst: Burst, seconds: number) {
    const age = seconds - burst.at;
    const fade = clamp01(1 - age / BURST_SECONDS) ** 1.6;
    const outAt = (at: number) => burst.reach * (1 - Math.exp(-3 * Math.max(0, at)));
    const head = outAt(age);
    const tail = outAt(age - 0.16 - age * 0.12);
    const fall = age * age * 24 * unit;
    context.beginPath();
    for (const ray of burst.rays) {
      context.moveTo(
        burst.x + ray.x * ray.reach * tail,
        burst.y + ray.y * ray.reach * tail + fall * 0.8
      );
      context.lineTo(burst.x + ray.x * ray.reach * head, burst.y + ray.y * ray.reach * head + fall);
    }
    context.strokeStyle = burst.color;
    context.globalAlpha = fade * 0.3;
    context.lineWidth = 7 * unit;
    context.stroke();
    context.globalAlpha = fade;
    context.lineWidth = 2.2 * unit;
    context.stroke();
    if (age < 0.5) {
      stamp(gold, burst.x, burst.y, burst.reach * 1.6, (1 - age / 0.5) ** 2 * 0.6);
    }
  }

  return (seconds) => {
    context.globalCompositeOperation = "source-over";
    context.globalAlpha = 1;
    context.clearRect(0, 0, width, height);
    context.globalCompositeOperation = "lighter";
    context.lineCap = "round";
    if (still) return paintWords(WORDS_FROM + WORDS_SECONDS);
    if (seconds > nextBurst) launchBurst(seconds);
    for (let index = bursts.length - 1; index >= 0; index--) {
      if (seconds - bursts[index].at > BURST_SECONDS) bursts.splice(index, 1);
      else paintBurst(bursts[index], seconds);
    }
    paintWords(seconds);
    if (!inside) return;
    paintRocket(seconds);
    paintSparks(seconds);
    paintTwinkles(seconds);
  };
}
