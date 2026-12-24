/** A canvas at its drawn size, in device pixels. */
export type Surface = {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
  width: number;
  height: number;
};

/** Draws one frame. `delta` is the seconds since the last one, capped so a stall never jumps. */
export type Painter = (seconds: number, delta: number) => void;

const LONGEST_FRAME_SECONDS = 0.05;
/** Sharper than this costs smoothness on a big screen and can't be told apart. */
const MAX_WIDTH = 2560;

export function createLayer(width: number, height: number): Surface {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser can't draw on a canvas.");
  return { canvas, context, width: canvas.width, height: canvas.height };
}

/** Runs an animation on a canvas, starting it over whenever the canvas changes size. */
export function animateCanvas(
  canvas: HTMLCanvasElement,
  start: (surface: Surface) => Painter
): () => void {
  const context = canvas.getContext("2d");
  if (!context) return () => {};
  let frame = 0;

  const restart = () => {
    cancelAnimationFrame(frame);
    const { clientWidth, clientHeight } = canvas;
    if (!clientWidth || !clientHeight) return;
    const scale = Math.min(devicePixelRatio, 2, Math.max(1, MAX_WIDTH / clientWidth));
    canvas.width = Math.round(clientWidth * scale);
    canvas.height = Math.round(clientHeight * scale);
    const paint = start({ canvas, context, width: canvas.width, height: canvas.height });

    let seconds = 0;
    let last: number | null = null;
    const step = (now: number) => {
      const delta = last == null ? 0 : Math.min(LONGEST_FRAME_SECONDS, (now - last) / 1000);
      last = now;
      seconds += delta;
      paint(seconds, delta);
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  };

  const observer = new ResizeObserver(restart);
  observer.observe(canvas);
  return () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
  };
}
