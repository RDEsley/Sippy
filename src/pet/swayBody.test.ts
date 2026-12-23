import { Container } from "pixi.js";
import { describe, expect, it } from "vitest";

import { characterById } from "./characters";
import type { BodyMotion } from "./spiderBody";
import { hinge, SwayBody } from "./swayBody";

const still: BodyMotion = { deltaMs: 16, dx: 0, dy: 0, gait: 0, lift: 0, airborne: false, asleep: false };

const build = () => {
  const part = () => hinge(new Container(), 0, -40);
  const hair = part();
  const legs = [part(), part()] as const;
  const [arm, staff, staffArm] = [part(), part(), part()];
  const body = new SwayBody({
    layers: [hair, ...legs, arm, staffArm, staff],
    loose: [{ view: hair, reach: 0.3, side: 0 }],
    legs,
    arm,
    staff,
    staffArm,
    step: { ms: 1000, stride: 0.3 },
  });
  const run = (motion: Partial<BodyMotion>, frames = 60) => {
    for (let i = 0; i < frames; i++) body.animate({ ...still, ...motion });
  };
  return { hair, legs, staff, run };
};

describe("Loose parts", () => {
  it("trail behind a move, then settle", () => {
    const { hair, run } = build();
    run({ dx: 30 });
    expect(hair.rotation).toBeGreaterThan(0.2);
    run({ dx: -30 });
    expect(hair.rotation).toBeLessThan(-0.2);
    run({}, 300);
    expect(Math.abs(hair.rotation)).toBeLessThan(0.05);
  });

  it("stay steady after a long pause", () => {
    const { hair, run } = build();
    for (let i = 0; i < 100; i++) run({ deltaMs: i % 2 ? 16 : 3000, dx: 900 }, 1);
    expect(Math.abs(hair.rotation)).toBeLessThan(0.6);
  });

  it("raise the staff for a spell and put it down after", () => {
    const { staff, run } = build();
    const rest = staff.y;
    run({ casting: true });
    expect(staff.y).toBeLessThan(rest - 4);
    run({}, 120);
    expect(staff.y).toBeCloseTo(rest, 1);
  });

  it.each(["elf", "mage"])("never change the size of the %s, however hard it's thrown", (id) => {
    const character = characterById(id);
    const body = character.drawBody();
    const { minX, maxX, minY } = body.getLocalBounds();
    for (let i = 0; i < 60; i++) character.animate!(body, { ...still, airborne: true, dx: 900, dy: -900 });
    const after = body.getLocalBounds();
    expect([after.minX, after.maxX, after.minY]).toEqual([minX, maxX, minY]);
  });

  it("are left alone when the pet wears one of your pictures", () => {
    expect(() => characterById("mage").animate!(new Container(), still)).not.toThrow();
  });
});
