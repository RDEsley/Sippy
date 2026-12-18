import { describe, expect, it } from "vitest";
import { menuArc } from "./PetMenu";

const BUTTON = 21;

/** Button centers for an arc, relative to the middle of the pet. */
function centers(count: number, room?: { left: number; right: number }) {
  const { angles, radius } = menuArc(count, 96, room, BUTTON);
  return angles.map((angle) => ({ x: Math.cos(angle) * radius, y: Math.sin(angle) * radius }));
}

function overlaps(points: { x: number; y: number }[]): boolean {
  return points.some((p, i) => i > 0 && Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y) < BUTTON * 2);
}

describe("menuArc", () => {
  it("fans the buttons over the pet, from left to right", () => {
    const points = centers(8);
    expect(points[0].x).toBeLessThan(0);
    expect(points[7].x).toBeGreaterThan(0);
    for (const p of points) expect(p.y).toBeLessThan(BUTTON); // Above the middle of the pet (or level with it).
    expect(overlaps(points)).toBe(false);
  });

  it("swings away from a screen edge and keeps every button on screen", () => {
    for (const room of [
      { left: 40, right: 1500 },
      { left: 1500, right: 55 },
      { left: 0, right: 900 },
    ]) {
      const points = centers(8, room);
      for (const p of points) {
        expect(p.x - BUTTON).toBeGreaterThanOrEqual(-room.left - 0.001);
        expect(p.x + BUTTON).toBeLessThanOrEqual(room.right + 0.001);
      }
      expect(overlaps(points)).toBe(false);
    }
  });

  it("fits a full menu of ten without overlaps, even by an edge", () => {
    expect(overlaps(centers(10))).toBe(false);
    expect(overlaps(centers(10, { left: 40, right: 1500 }))).toBe(false);
  });

  it("puts a single button straight up", () => {
    const { angles } = menuArc(1, 96);
    expect(angles).toEqual([Math.PI * 1.5]);
  });

  it("never loops forever when there is no room at all", () => {
    const { angles, radius } = menuArc(8, 96, { left: 5, right: 5 });
    expect(angles).toHaveLength(8);
    expect(radius).toBeLessThanOrEqual(320);
  });
});
