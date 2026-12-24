// A string of fairy lights round the edge of the screen: where each bulb hangs and
// the drooping wire between them. Pure geometry for KaraokeLights.svelte.

export type Bulb = {
  x: number;
  y: number;
  /** Degrees to rotate a bulb drawn pointing down so it points into the screen. */
  angle: number;
};

type Edge = { fromX: number; fromY: number; toX: number; toY: number; angle: number };

/** Bulbs spaced evenly along each edge, clockwise from the top-left corner. */
export function edgeBulbs(width: number, height: number, inset: number, spacing: number): Bulb[] {
  const right = width - inset;
  const bottom = height - inset;
  const edges: Edge[] = [
    { fromX: inset, fromY: inset, toX: right, toY: inset, angle: 0 },
    { fromX: right, fromY: inset, toX: right, toY: bottom, angle: 90 },
    { fromX: right, fromY: bottom, toX: inset, toY: bottom, angle: 180 },
    { fromX: inset, fromY: bottom, toX: inset, toY: inset, angle: 270 },
  ];
  return edges.flatMap(({ fromX, fromY, toX, toY, angle }) => {
    const count = Math.max(2, Math.round(Math.hypot(toX - fromX, toY - fromY) / spacing));
    return Array.from({ length: count }, (_, index) => ({
      x: fromX + ((toX - fromX) * index) / count,
      y: fromY + ((toY - fromY) * index) / count,
      angle,
    }));
  });
}

/** One closed SVG path through every bulb, sagging inward by `sag` between each pair. */
export function wirePath(bulbs: readonly Bulb[], sag: number): string {
  if (bulbs.length === 0) return "";
  const inward = (angle: number) => {
    const radians = (angle * Math.PI) / 180;
    return { x: -Math.sin(radians), y: Math.cos(radians) };
  };
  const segments = bulbs.map((from, index) => {
    const to = bulbs[(index + 1) % bulbs.length];
    const fromIn = inward(from.angle);
    const toIn = inward(to.angle);
    const controlX = (from.x + to.x) / 2 + ((fromIn.x + toIn.x) / 2) * sag;
    const controlY = (from.y + to.y) / 2 + ((fromIn.y + toIn.y) / 2) * sag;
    return `Q ${round(controlX)} ${round(controlY)} ${round(to.x)} ${round(to.y)}`;
  });
  return `M ${round(bulbs[0].x)} ${round(bulbs[0].y)} ${segments.join(" ")}`;
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}
