import { describe, expect, it } from "vitest";

import { Float } from "./Float";

const FRAME = 16;

function run(float: Float, ms: number): boolean {
  let landed = false;
  for (let t = 0; t < ms; t += FRAME) landed = float.update(FRAME) || landed;
  return landed;
}

describe("Float", () => {
  it("hangs right where it was let go, then sinks all the way down", () => {
    const float = new Float();
    float.hang(600, 12_000);
    expect(run(float, 11_900)).toBe(false);
    expect(float.altitude).toBe(600);
    expect(float.isSinking).toBe(false);

    run(float, 2000);
    expect(float.isSinking).toBe(true);
    expect(float.altitude).toBeLessThan(600);
    expect(float.altitude).toBeGreaterThan(300);

    expect(run(float, 20_000)).toBe(true);
    expect(float.altitude).toBe(0);
    expect(float.isUp).toBe(false);
  });

  it("has nothing to do on the floor", () => {
    const float = new Float();
    float.hang(-5, 1000);
    expect(float.isUp).toBe(false);
    expect(float.update(FRAME)).toBe(false);
  });

  it("forgets its height when picked up again", () => {
    const float = new Float();
    float.hang(200, 5000);
    float.reset();
    expect(float.altitude).toBe(0);
  });
});
