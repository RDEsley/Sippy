import { Container } from "pixi.js";
import { describe, expect, it } from "vitest";

import { footAt, KnightBody, NECK, strideFor } from "./knightBody";
import { characterById } from "./characters";
import type { BodyMotion } from "./spiderBody";
import { VisorFace } from "./VisorFace";

const still: BodyMotion = { deltaMs: 16, dx: 0, dy: 0, gait: 0, lift: 0, airborne: false, asleep: false };

function build() {
  const knight = characterById("knight");
  const body = knight.drawBody() as KnightBody;
  const face = new VisorFace(knight.face);
  const outfit = new Container();
  outfit.label = "outfit";
  body.addChild(face, outfit);
  const run = (motion: Partial<BodyMotion>, frames = 40): void => {
    for (let i = 0; i < frames; i++) body.animate({ ...still, ...motion });
  };
  const [front, side] = body.children;
  return { body, face, outfit, front, side, run };
}

describe("Ferris's body", () => {
  it("faces you standing, and turns to the side it's walking to", () => {
    const { body, front, side, run } = build();
    run({});
    expect([front.visible, side.visible]).toEqual([true, false]);
    run({ gait: 1, dx: -1 });
    expect([front.visible, side.visible]).toEqual([false, true]);
    expect(side.scale.x).toBeLessThan(0);
    run({ gait: 1, dx: 1 });
    expect(side.scale.x).toBeGreaterThan(0);
    expect(body.heading).toBe(1);
    run({});
    expect([front.visible, side.visible]).toEqual([true, false]);
  });

  it("keeps the foot on the floor still while the body goes over it", () => {
    for (const speed of [0.06, 0.13, 0.3]) {
      const { planted, length } = strideFor(speed);
      const [before, after] = [0.2, 0.3].map((share) => footAt(share * planted, speed));
      // In a tenth of the planted phase the body goes this far, and the foot goes back as much.
      expect(before.x - after.x).toBeCloseTo(0.1 * planted * length, 5);
      expect(before.y).toBeCloseTo(-5, 5);
    }
  });

  it("never puts a foot through the floor", () => {
    for (let phase = 0; phase < 1; phase += 0.01) {
      const { y, turn } = footAt(phase, 0.1);
      for (const corner of [-5.6, 11.6])
        expect(y + corner * Math.sin(turn) + 5 * Math.cos(turn)).toBeLessThanOrEqual(1e-6);
    }
  });

  it("takes the eyes and the hat along with the helmet", () => {
    const { face, outfit, run } = build();
    run({});
    expect(face.position.y).toBeCloseTo(NECK, 0);
    run({ gait: 1, dx: 4 });
    // Leaning into a run, the head goes ahead of the feet.
    expect(face.position.x).toBeGreaterThan(2);
    expect(outfit.position.x).toBeCloseTo(face.position.x);
  });

  it("holds the pose of a hobby until it's let go", () => {
    const { body, side, run } = build();
    body.march("walk");
    run({ dx: 1 });
    expect(side.visible).toBe(true);
    body.hold(null);
    run({});
    expect(side.visible).toBe(false);
  });
});
