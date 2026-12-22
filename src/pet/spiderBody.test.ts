import { Container } from "pixi.js";
import { describe, expect, it } from "vitest";

import { characterById } from "./characters";
import type { BodyMotion } from "./spiderBody";

const still: BodyMotion = { deltaMs: 16, dx: 0, dy: 0, gait: 0, lift: 0, airborne: false, asleep: false };
const spider = characterById("spider");

describe("Aracnídeo's legs", () => {
  it("stay in one piece whatever the body does", () => {
    const body = spider.drawBody();
    const motions: BodyMotion[] = [
      { ...still, gait: 1, dx: 4 },
      { ...still, gait: 1, dx: -900 },
      { ...still, airborne: true, dx: 60, dy: -60 },
      { ...still, deltaMs: 2000, asleep: true },
      { ...still, deltaMs: 0 },
      still,
    ];
    for (const motion of motions) {
      for (let i = 0; i < 60; i++) spider.animate!(body, motion);
      const { minX, maxX, minY, maxY } = body.getLocalBounds();
      for (const edge of [minX, maxX, minY, maxY]) expect(Math.abs(edge)).toBeLessThan(180);
    }
  });

  it("are left alone when it wears one of your pictures", () => {
    expect(() => spider.animate!(new Container(), still)).not.toThrow();
  });
});
