import { describe, expect, it } from "vitest";
import { edgeBulbs, wirePath } from "./string-lights";

describe("edgeBulbs", () => {
  it("lines every edge, each bulb pointing into the screen", () => {
    const bulbs = edgeBulbs(1000, 600, 10, 50);
    expect(bulbs.some((bulb) => bulb.y === 10 && bulb.angle === 0)).toBe(true);
    expect(bulbs.some((bulb) => bulb.x === 990 && bulb.angle === 90)).toBe(true);
    expect(bulbs.some((bulb) => bulb.y === 590 && bulb.angle === 180)).toBe(true);
    expect(bulbs.some((bulb) => bulb.x === 10 && bulb.angle === 270)).toBe(true);
  });

  it("spaces bulbs about as asked", () => {
    const top = edgeBulbs(1000, 600, 0, 50).filter((bulb) => bulb.angle === 0);
    expect(top).toHaveLength(20);
    expect(top[1].x - top[0].x).toBe(50);
  });
});

describe("wirePath", () => {
  it("sags into the screen between bulbs on the top edge", () => {
    const path = wirePath(
      [
        { x: 0, y: 10, angle: 0 },
        { x: 100, y: 10, angle: 0 },
      ],
      8
    );
    expect(path.startsWith("M 0 10 Q 50 18 100 10")).toBe(true);
  });

  it("draws nothing without bulbs", () => {
    expect(wirePath([], 8)).toBe("");
  });
});
