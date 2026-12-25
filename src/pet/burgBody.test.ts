import { Container, Graphics } from "pixi.js";
import { describe, expect, it } from "vitest";

import { BurgBody } from "./burgBody";
import { characterById } from "./characters";
import { Face } from "./Face";
import type { BodyMotion } from "./spiderBody";

const still: BodyMotion = { deltaMs: 16, dx: 0, dy: 0, gait: 0, lift: 0, airborne: false, asleep: false };

function build() {
  const burg = characterById("guardian");
  const body = burg.drawBody() as BurgBody;
  const face = new Face(burg.face);
  const outfit = new Container();
  body.addChild(face, outfit);
  const run = (motion: Partial<BodyMotion> = {}, frames = 60): void => {
    for (let i = 0; i < frames; i++) body.animate({ ...still, ...motion });
  };
  /** The mouth is the only part of his face that a lifted plate brings out. */
  const shown = (): number => face.children.filter((part) => part.visible).length;
  return { body, face, outfit, run, shown };
}

describe("Burg's body", () => {
  it("has no mouth until his face plate goes up", () => {
    const { body, run, shown } = build();
    run();
    const closed = shown();
    body.lift(true);
    run();
    expect(shown()).toBe(closed + 1);
    body.relax();
    run();
    expect(shown()).toBe(closed);
  });

  it.each([-1, 1])("hits what he aims at (side %i)", (side) => {
    const { body } = build();
    for (const at of [
      { x: side * 240, y: -60 },
      { x: side * 300, y: -260 },
      { x: side * 180, y: 40 },
    ]) {
      const muzzle = body.aimAt(side, at);
      const shoulder = { x: side * 32, y: -57 };
      // The barrel is parallel to the arm, so the spot has to be right in front of it.
      const back = { x: muzzle.x - shoulder.x, y: muzzle.y - shoulder.y };
      const length = Math.hypot(at.x - muzzle.x, at.y - muzzle.y);
      const [ux, uy] = [(at.x - muzzle.x) / length, (at.y - muzzle.y) / length];
      expect(back.x * ux + back.y * uy).toBeCloseTo(52, 0);
    }
  });

  it("holds his burger over his face, whatever he wears, and puts everything away", () => {
    const { body, face, outfit, run } = build();
    const burger = new Graphics();
    body.held.addChild(burger);
    body.hold(true);
    for (const seat of [1, 0]) {
      run({ seat });
      expect(body.children.indexOf(body.held)).toBeGreaterThan(body.children.indexOf(outfit));
    }
    body.relax();
    run();
    expect(burger.destroyed).toBe(true);
    expect(body.children.slice(-2)).toEqual([face, outfit]);
  });
});
