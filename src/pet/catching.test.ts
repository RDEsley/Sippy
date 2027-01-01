import { describe, expect, it } from "vitest";

import { catchArea, catches, type Flyer } from "./catching";

const flyer = (vx: number, vy: number): Flyer => ({ x: 500, y: 300, vx, vy, reach: 50 });

describe("catching a thrown pet", () => {
  it("works a little around a slow one, and not far from it", () => {
    expect(catches({ x: 570, y: 300 }, flyer(0, 0))).toBe(true);
    expect(catches({ x: 600, y: 300 }, flyer(0, 0))).toBe(false);
  });

  it("works where a fast one was just seen, and right ahead of it", () => {
    expect(catches({ x: 260, y: 300 }, flyer(3, 0))).toBe(true);
    expect(catches({ x: 660, y: 300 }, flyer(3, 0))).toBe(true);
    expect(catches({ x: 500, y: 420 }, flyer(3, 0))).toBe(false);
  });

  it("has the overlay ready for every click that catches it", () => {
    for (const [vx, vy] of [
      [0, 0],
      [3, 0],
      [-2, 2],
      [0.5, -3],
    ]) {
      const area = catchArea(flyer(vx, vy));
      for (let x = 0; x < 1000; x += 10)
        for (let y = 0; y < 700; y += 10)
          if (catches({ x, y }, flyer(vx, vy))) {
            expect(x >= area.x && x <= area.x + area.width).toBe(true);
            expect(y >= area.y && y <= area.y + area.height).toBe(true);
          }
    }
  });
});
