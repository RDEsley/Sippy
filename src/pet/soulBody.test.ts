import { Container } from "pixi.js";
import { describe, expect, it } from "vitest";

import { characterById } from "./characters";
import { SoulBody } from "./soulBody";
import type { BodyMotion } from "./spiderBody";

const still: BodyMotion = { deltaMs: 16, dx: 0, dy: 0, gait: 0, lift: 0, airborne: false, asleep: false };
const ghost = characterById("ghost");

describe("Wisp's souls", () => {
  it("never change its size, however hard it's thrown", () => {
    const body = new SoulBody(new Container(), [], new Container());
    const { minX, maxX } = body.getLocalBounds();
    const motions: BodyMotion[] = [
      { ...still, airborne: true, dx: 900, dy: -900 },
      { ...still, deltaMs: 2000, asleep: true },
      { ...still, deltaMs: 0 },
      still,
    ];
    for (const motion of motions) {
      for (let i = 0; i < 60; i++) body.animate(motion);
      const bounds = body.getLocalBounds();
      expect(bounds.minX).toBe(minX);
      expect(bounds.maxX).toBe(maxX);
    }
  });

  it("float beside legs that bend in the air and straighten on the ground", () => {
    const legs = [new Container(), new Container()];
    const body = new SoulBody(new Container(), legs, new Container());
    for (let i = 0; i < 60; i++) body.animate({ ...still, airborne: true });
    expect(legs[0].rotation).toBeGreaterThan(0.9);
    for (let i = 0; i < 120; i++) body.animate(still);
    expect(legs[0].rotation).toBeCloseTo(0, 2);
  });

  it("are left alone when it wears one of your pictures", () => {
    expect(() => ghost.animate!(new Container(), still)).not.toThrow();
  });
});
