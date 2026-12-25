import { Container } from "pixi.js";
import { describe, expect, it } from "vitest";

import { footAt, GUARD, KnightBody, LANDED, NECK, PLUNGE, STAND, strideFor } from "./knightBody";
import { LIMB } from "./knightArt";
import { ADMIRE, SALUTE } from "./knightPlay";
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

  it("carries the sword on its back facing you, with the tip off the floor", () => {
    const { body, front, run } = build();
    for (const airborne of [false, true]) {
      run({ airborne });
      // The first part of the front view is what goes behind the body.
      expect(front.children[0].children).toHaveLength(2);
      expect(body.tip().y).toBeLessThan(0);
      expect(body.tip().x).toBeLessThan(0);
    }
  });

  it("takes its cape off, from the front and from the side", () => {
    const { body, front, side, run } = build();
    const capes = () => {
      run({ gait: 1, dx: 1 });
      const fromTheSide = side.children[0].children[0].visible;
      run({});
      return [front.children[0].children[0].visible, fromTheSide];
    };
    const worn = { hat: "", face: "", neck: "" };
    body.dress({ ...worn, capeless: true });
    expect(capes()).toEqual([false, false]);
    body.dress(worn);
    expect(capes()).toEqual([true, true]);
  });

  it("moves its shoulder plates with its arms, over the arms and under the fists", () => {
    const { body, front, run } = build();
    // Torso, arms, fists, shoulder plates, head.
    const [, leftArm, rightArm, leftFist, rightFist, leftPlate, rightPlate] = [...front.children[3].children];
    run({});
    expect(leftPlate.rotation).toBeCloseTo(0, 1);
    run({ airborne: true });
    expect(leftPlate.rotation).toBeGreaterThan(0.3);
    expect(rightPlate.rotation).toBeLessThan(-0.3);
    for (const pose of [null, SALUTE, ADMIRE, GUARD]) {
      body.hold(pose, 1, true);
      run({ airborne: !pose });
      for (const arm of [leftArm, rightArm]) expect(arm.zIndex).toBeLessThan(leftPlate.zIndex);
      for (const fist of [leftFist, rightFist]) expect(fist.zIndex).toBeGreaterThan(rightPlate.zIndex);
    }
  });

  it("never stretches an arm, nor puts the pommel in its helmet", () => {
    for (const { hands, sword } of [STAND, GUARD, PLUNGE, LANDED, SALUTE, ADMIRE]) {
      hands.forEach((hand, i) =>
        expect(Math.hypot(hand.x - (i ? 15.5 : -15.5), hand.y + 48)).toBeLessThanOrEqual(LIMB.arm + LIMB.forearm),
      );
      // The pommel ends 19 below the grip, or above it with the blade down.
      if (sword && sword.layer !== "back") expect(sword.y + 19 * Math.cos(sword.turn)).toBeGreaterThan(NECK);
    }
  });

  it("sleeps with its back against the sword, which stands straight behind the cape", () => {
    const { body, front, run } = build();
    run({ asleep: true }, 120);
    const [cape, sword] = [...front.children[0].children].sort((a, b) => b.zIndex - a.zIndex);
    expect(cape.zIndex).toBeGreaterThan(sword.zIndex);
    expect(Math.cos(sword.rotation + front.children[0].rotation)).toBeCloseTo(-1, 4);
    // Off to its left, with the point in the floor.
    expect(body.tip().x).toBeCloseTo(-25, 0);
    expect(body.tip().y).toBeGreaterThan(0);
    run({});
    expect(body.tip().y).toBeLessThan(0);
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
