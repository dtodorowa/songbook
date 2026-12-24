// A window frosting over, with words drawn in the frost by finger. Whatever is behind
// the canvas shows through the words. Pointers can draw in it too.
import { createLayer, type Painter, type Surface } from "./canvas-stage";
import { clamp01, smooth } from "./easing";
import { fitLines } from "./text-fit";

export type FrostWords = { message: string; note: string; family: string };

const FROST_SECONDS = 2.2;
/** Screen widths the finger covers in a second. */
const WRITING_SPEED = 0.42;
const DRIPS = 8;

type Row = {
  text: string;
  size: number;
  y: number;
  left: number;
  width: number;
  from: number;
  length: number;
  letters: HTMLCanvasElement;
  rim: HTMLCanvasElement;
};
type Drip = {
  x: number;
  top: number;
  length: number;
  wait: number;
  radius: number;
  drawnTo: number;
};

function between(low: number, high: number): number {
  return low + Math.random() * (high - low);
}

function paintIce({ context, width, height }: Surface, clearMiddle: boolean) {
  const haze = context.createRadialGradient(
    width / 2,
    height / 2,
    height * 0.12,
    width / 2,
    height / 2,
    width * 0.62
  );
  haze.addColorStop(0, `rgba(196,218,238,${clearMiddle ? 0 : 0.76})`);
  haze.addColorStop(0.55, `rgba(208,227,243,${clearMiddle ? 0.34 : 0.82})`);
  haze.addColorStop(1, "rgba(236,246,255,0.96)");
  context.fillStyle = haze;
  context.fillRect(0, 0, width, height);

  context.fillStyle = "rgba(255,255,255,0.14)";
  for (let index = 0; index < 3000; index++) {
    const x = Math.random();
    const y = Math.random();
    if (clearMiddle && Math.hypot(x - 0.5, y - 0.5) < 0.32) continue;
    context.beginPath();
    context.arc(x * width, y * height, (between(0.3, 2) * height) / 900, 0, Math.PI * 2);
    context.fill();
  }
  paintFerns(context, width, height);
}

// All the twigs of one thickness go into one path: stroking them one at a time would
// hold the screen up for a noticeable moment.
function paintFerns(context: CanvasRenderingContext2D, width: number, height: number) {
  const paths = [new Path2D(), new Path2D(), new Path2D()];
  const JOINTS = 10;
  const grow = (x: number, y: number, angle: number, length: number, depth: number) => {
    const path = paths[depth];
    path.moveTo(x, y);
    for (let joint = 0; joint < JOINTS; joint++) {
      x += (Math.cos(angle) * length) / JOINTS;
      y += (Math.sin(angle) * length) / JOINTS;
      path.lineTo(x, y);
      angle += between(-0.08, 0.08);
      if (depth === 0) continue;
      const twig = length * 0.36 * (1 - (joint + 1) / JOINTS);
      if (twig < height * 0.003) continue;
      grow(x, y, angle - 0.95, twig, depth - 1);
      grow(x, y, angle + 0.95, twig, depth - 1);
      path.moveTo(x, y);
    }
  };
  for (let index = 0; index < 24; index++) {
    const along = Math.random();
    const lean = between(-0.5, 0.5);
    const length = between(0.16, 0.34) * height;
    if (index % 4 === 0) grow(along * width, 0, Math.PI / 2 + lean, length, 2);
    else if (index % 4 === 1) grow(width, along * height, Math.PI + lean, length, 2);
    else if (index % 4 === 2) grow(along * width, height, -Math.PI / 2 + lean, length, 2);
    else grow(0, along * height, lean, length, 2);
  }
  paths.forEach((path, depth) => {
    context.lineWidth = Math.max(0.8, ((depth + 0.9) * height) / 1000);
    context.strokeStyle = `rgba(255,255,255,${0.36 + depth * 0.14})`;
    context.stroke(path);
  });
}

/** The words laid out in lines, each drawn once up front so writing them is only copying. */
function layOutRows({ context, width, height }: Surface, words: FrostWords): Row[] {
  const { message, note, family } = words;
  const fontAt = (size: number) => `700 ${size}px ${family}`;
  context.font = fontAt(100);
  const widthAt1 = (line: string) => context.measureText(line).width / 100;

  const lines: { text: string; size: number; y: number }[] = [];
  if (message) {
    const box = { width: width * 0.78, height: height * (note ? 0.5 : 0.6), lineHeight: 0.95 };
    const { lines: broken, size } = fitLines(message, widthAt1, { ...box, maxLines: 3 });
    const middle = height * (note ? 0.42 : 0.5);
    broken.forEach((text, index) => {
      const y = middle + (index - (broken.length - 1) / 2) * size * 0.95;
      lines.push({ text, size, y });
    });
  }
  if (note) {
    const size = Math.min(height * 0.1, (width * 0.66) / widthAt1(note));
    lines.push({ text: note, size, y: height * (message ? 0.8 : 0.5) });
  }

  let from = FROST_SECONDS;
  return lines.map(({ text, size, y }) => {
    const rowWidth = widthAt1(text) * size + size;
    const draw = (paint: (context: CanvasRenderingContext2D) => void) => {
      const layer = createLayer(rowWidth, size * 2);
      layer.context.font = fontAt(size);
      layer.context.textAlign = "center";
      layer.context.textBaseline = "middle";
      layer.context.lineJoin = "round";
      layer.context.lineWidth = size * 0.03;
      paint(layer.context);
      return layer.canvas;
    };
    const write = (target: CanvasRenderingContext2D) => {
      target.fillText(text, rowWidth / 2, size);
      target.strokeText(text, rowWidth / 2, size);
    };
    const letters = draw(write);
    // Frost the finger pushed aside, in a soft bright edge round each stroke.
    const rim = draw((target) => {
      target.fillStyle = target.strokeStyle = "rgba(255,255,255,0.55)";
      target.shadowColor = "white";
      target.shadowBlur = size * 0.09;
      write(target);
    });
    const length = Math.max(0.8, rowWidth / (width * WRITING_SPEED));
    const row = { text, size, y, left: (width - rowWidth) / 2, width: rowWidth, from, length };
    from += length * 0.88;
    return { ...row, letters, rim };
  });
}

/** Where water runs from: the lowest point of the writing at a few places along it. */
function placeDrips(rows: readonly Row[], { width, height }: Surface): Drip[] {
  if (!rows.length) return [];
  const SHRINK = 4;
  const mask = createLayer(width / SHRINK, height / SHRINK);
  mask.context.scale(1 / SHRINK, 1 / SHRINK);
  for (const row of rows) mask.context.drawImage(row.letters, row.left, row.y - row.size);
  const pixels = mask.context.getImageData(0, 0, mask.width, mask.height).data;
  const drips: Drip[] = [];
  for (let attempt = 0; attempt < 120 && drips.length < DRIPS; attempt++) {
    const column = Math.floor(between(0.12, 0.88) * mask.width);
    let line = mask.height - 1;
    while (line > 0 && pixels[(line * mask.width + column) * 4 + 3] < 200) line--;
    const x = column * SHRINK;
    if (line === 0 || drips.some((drip) => Math.abs(drip.x - x) < width * 0.05)) continue;
    const top = (line - 1) * SHRINK;
    const length = between(0.04, 0.15) * height;
    const radius = between(0.0013, 0.0024) * height;
    drips.push({ x, top, length, wait: between(0, 6), radius, drawnTo: top });
  }
  return drips;
}

function letPointersDraw({ canvas, context, width, height }: Surface) {
  let last: { x: number; y: number } | null = null;
  const place = (event: PointerEvent) => ({
    x: (event.offsetX * width) / canvas.clientWidth,
    y: (event.offsetY * height) / canvas.clientHeight,
  });
  canvas.onpointerdown = (event) => {
    canvas.setPointerCapture(event.pointerId);
    last = place(event);
  };
  canvas.onpointerup = canvas.onpointercancel = () => (last = null);
  canvas.onpointermove = (event) => {
    if (!last) return;
    const next = place(event);
    const middle = { x: (last.x + next.x) / 2, y: (last.y + next.y) / 2 };
    context.save();
    context.globalCompositeOperation = "destination-out";
    context.lineCap = "round";
    context.lineWidth = height * 0.04;
    context.beginPath();
    context.moveTo(last.x, last.y);
    context.quadraticCurveTo(middle.x, middle.y, next.x, next.y);
    context.stroke();
    context.restore();
    last = next;
  };
}

export function frostWindow(surface: Surface, words: FrostWords, still: boolean): Painter {
  const { canvas, context, width, height } = surface;
  const ice = createLayer(width, height);
  const rows = layOutRows(ice, words);
  paintIce(ice, rows.length === 0);
  const drips = placeDrips(rows, surface);
  const stroke = createLayer(Math.max(1, ...rows.map((row) => row.width)), height);
  const lastRow = rows.at(-1);
  const writtenAt = lastRow ? lastRow.from + lastRow.length : 0;

  /** The part of a row written so far, its leading edge soft like melting frost. */
  function written(image: HTMLCanvasElement, row: Row, progress: number): HTMLCanvasElement {
    const pen = stroke.context;
    pen.globalCompositeOperation = "source-over";
    pen.clearRect(0, 0, stroke.width, stroke.height);
    pen.drawImage(image, 0, 0);
    if (progress >= 1) return stroke.canvas;
    const edge = row.size * 0.7;
    const at = progress * (row.width + edge);
    const gradient = pen.createLinearGradient(at - edge, 0, at, 0);
    gradient.addColorStop(0, "black");
    gradient.addColorStop(1, "transparent");
    pen.globalCompositeOperation = "destination-in";
    pen.fillStyle = gradient;
    pen.fillRect(0, 0, stroke.width, stroke.height);
    return stroke.canvas;
  }

  function paintWriting(seconds: number) {
    context.globalCompositeOperation = "source-over";
    context.clearRect(0, 0, width, height);
    context.drawImage(ice.canvas, 0, 0);
    const started = rows.filter((row) => seconds > row.from);
    for (const layer of ["rim", "letters"] as const) {
      context.globalCompositeOperation = layer === "rim" ? "source-over" : "destination-out";
      for (const row of started) {
        // Nearly even, like a hand: eased only a little at each end.
        const at = clamp01((seconds - row.from) / row.length);
        const progress = at * 0.7 + smooth(at) * 0.3;
        context.drawImage(written(row[layer], row, progress), row.left, row.y - row.size);
      }
    }
  }

  function paintDrips(seconds: number) {
    context.globalCompositeOperation = "destination-out";
    context.lineCap = "round";
    for (const drip of drips) {
      const to = drip.top + drip.length * smooth((seconds - writtenAt - drip.wait) / 7);
      if (to - drip.drawnTo < 0.1) continue;
      context.lineWidth = drip.radius * 2;
      context.beginPath();
      context.moveTo(drip.x, drip.drawnTo);
      context.lineTo(drip.x, to);
      context.stroke();
      drip.drawnTo = to;
    }
  }

  let doneWriting = false;
  paintWriting(still ? Infinity : 0);
  if (still) {
    doneWriting = true;
  } else {
    canvas.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: FROST_SECONDS * 1000,
      easing: "ease-in-out",
    });
  }
  letPointersDraw(surface);

  // Once written, the picture stays on the canvas and only the drips add to it.
  return (seconds) => {
    if (still) return;
    if (!doneWriting && seconds > FROST_SECONDS) {
      paintWriting(seconds);
      doneWriting = seconds >= writtenAt;
    } else if (doneWriting) {
      paintDrips(seconds);
    }
  };
}
