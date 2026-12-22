import { Container } from "pixi.js";
import { describe, expect, it } from "vitest";

import { characterById } from "./characters";
import { FoxBody, tailsAt } from "./foxBody";
import type { BodyMotion } from "./spiderBody";

const still: BodyMotion = { deltaMs: 16, dx: 0, dy: 0, gait: 0, lift: 0, airborne: false, asleep: false };
const fox = characterById("fox");

describe("Nix's tail and ears", () => {
  it("stay attached whatever the body does", () => {
    const body = fox.drawBody();
    const motions: BodyMotion[] = [
      { ...still, gait: 1, dx: 4 },
      { ...still, gait: 1, dx: -900 },
      { ...still, airborne: true, dx: 60, dy: -60 },
      { ...still, deltaMs: 2000, asleep: true },
      { ...still, deltaMs: 0 },
      still,
    ];
    for (const motion of motions) {
      for (let i = 0; i < 60; i++) fox.animate!(body, motion);
      const { minX, maxX, minY, maxY } = body.getLocalBounds();
      for (const edge of [minX, maxX, minY, maxY]) expect(Math.abs(edge)).toBeLessThan(170);
    }
  });

  it("are left alone when it wears one of your pictures", () => {
    expect(() => fox.animate!(new Container(), still)).not.toThrow();
  });
});

describe("Nix's nine tails", () => {
  it("come one every 10 levels, up to nine", () => {
    expect([0, 1, 9, 10, 19, 20, 79, 80, 99].map(tailsAt)).toEqual([1, 1, 1, 2, 2, 3, 8, 9, 9]);
  });

  it("are announced only when a new one shows up", () => {
    expect(fox.growth!.line(9, 10)).toContain("2");
    expect(fox.growth!.line(10, 11)).toBeNull();
    expect(fox.growth!.line(79, 80)).toMatch(/nine|nove/i);
  });

  it("sprout and go away without changing the space it takes", () => {
    const body = new FoxBody();
    body.setTails(9);
    for (let i = 0; i < 120; i++) body.animate(still);
    const { width } = body.getLocalBounds();
    body.setTails(1);
    for (let i = 0; i < 120; i++) body.animate(still);
    expect(body.getLocalBounds().width).toBeCloseTo(width, 0);
  });
});
