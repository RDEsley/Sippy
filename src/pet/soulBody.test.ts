import { Container } from "pixi.js";
import { describe, expect, it } from "vitest";

import { characterById } from "./characters";
import { SoulBody, type Leg, type SoulBodyParts } from "./soulBody";
import type { BodyMotion } from "./spiderBody";

const still: BodyMotion = { deltaMs: 16, dx: 0, dy: 0, gait: 0, lift: 0, airborne: false, asleep: false };
const parts = (legs: Leg[] = []): SoulBodyParts => ({
  back: new Container(),
  legs,
  arm: new Container(),
  front: new Container(),
  lantern: new Container(),
  seal: new Container(),
  mantle: [new Container()],
});
const ghost = characterById("ghost");

describe("Wisp's souls", () => {
  it("never change its size, however hard it's thrown", () => {
    const body = new SoulBody(parts());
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
    const legs = [0, 1].map((): Leg => ({ hip: new Container(), knee: new Container() }));
    const body = new SoulBody(parts(legs));
    for (let i = 0; i < 60; i++) body.animate({ ...still, airborne: true });
    // Both to the same side, and never far enough to look broken.
    for (const { hip, knee } of legs) {
      expect(knee.rotation).toBeGreaterThan(0.1);
      expect(hip.rotation + knee.rotation).toBeLessThan(0.8);
    }
    for (let i = 0; i < 120; i++) body.animate(still);
    expect(legs[0].knee.rotation).toBeCloseTo(0, 2);
  });

  it("comes with a lantern that settles down, even after a long pause", () => {
    const all = parts();
    const body = new SoulBody(all);
    for (let i = 0; i < 200; i++) body.animate({ ...still, deltaMs: i % 2 ? 16 : 2000, dx: 300, airborne: true });
    expect(Math.abs(all.lantern.rotation)).toBeLessThan(1.5);
    for (let i = 0; i < 400; i++) body.animate(still);
    expect(Math.abs(all.lantern.rotation)).toBeLessThan(0.1);
  });

  it("share the back with a cape that comes off", () => {
    const all = parts();
    const body = new SoulBody(all);
    body.setCape(false);
    body.animate({ ...still, airborne: true });
    expect(all.mantle[0].visible).toBe(false);
    body.setCape(true);
    expect(all.mantle[0].visible).toBe(true);
    expect(() => ghost.dress!(new Container(), { hat: "", face: "", neck: "" })).not.toThrow();
  });

  it("are left alone when it wears one of your pictures", () => {
    expect(() => ghost.animate!(new Container(), still)).not.toThrow();
  });
});
