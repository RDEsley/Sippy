import { describe, expect, it } from "vitest";
import { wallSplat } from "./slosh";

describe("wallSplat", () => {
  const LENGTH = 1800;

  it("starts and ends in its usual shape, so nothing jumps", () => {
    for (const age of [0, LENGTH, LENGTH + 50]) {
      expect(wallSplat(age, LENGTH).x).toBeCloseTo(1);
      expect(wallSplat(age, LENGTH).y).toBeCloseTo(1);
    }
  });

  it("bursts out flat against the wall", () => {
    const { x, y } = wallSplat(130, LENGTH);
    expect(x).toBeLessThan(0.55);
    expect(y).toBeGreaterThan(1.3);
  });

  it("never turns inside out", () => {
    for (let age = 0; age <= LENGTH; age += 10) {
      expect(wallSplat(age, LENGTH).x).toBeGreaterThan(0.25);
      expect(wallSplat(age, LENGTH).y).toBeLessThan(1.7);
    }
  });
});
