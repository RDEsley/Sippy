import { Container, Graphics } from "pixi.js";
import { describe, expect, it } from "vitest";

import { characterById } from "./characters";
import { Face } from "./Face";
import type { BodyMotion } from "./spiderBody";
import { ZombieBody, zombieFriend } from "./zombieBody";

const still: BodyMotion = { deltaMs: 16, dx: 0, dy: 0, gait: 0, lift: 0, airborne: false, asleep: false };

function build() {
  const remi = characterById("zombie");
  const body = remi.drawBody() as ZombieBody;
  const face = new Face(remi.face);
  const outfit = new Container();
  outfit.label = "outfit";
  body.addChild(face, outfit);
  const [front, right, left] = body.children;
  const run = (motion: Partial<BodyMotion>, frames = 40): void => {
    for (let i = 0; i < frames; i++) body.animate({ ...still, ...motion });
  };
  const seen = (): boolean[] => [front, right, left].map(({ visible }) => visible);
  return { body, face, run, seen };
}

describe("Remi's body", () => {
  it("faces you standing, and shows the side of him that goes with the way he walks", () => {
    const { body, face, run, seen } = build();
    run({});
    expect(seen()).toEqual([true, false, false]);
    expect(face.renderable).toBe(true);
    run({ gait: 1, dx: 1 });
    expect(seen()).toEqual([false, true, false]);
    expect(face.renderable).toBe(false);
    expect(body.heading).toBe(1);
    run({ gait: 1, dx: -1 });
    expect(seen()).toEqual([false, false, true]);
    expect(body.heading).toBe(-1);
    run({});
    expect(seen()).toEqual([true, false, false]);
    expect(face.renderable).toBe(true);
  });

  it("comes all the way out of the ground again", () => {
    const { body } = build();
    body.bury(60);
    expect(body.mask).toBeTruthy();
    body.bury(0);
    expect(body.mask).toBeFalsy();
  });

  it("only ever holds one thing", () => {
    const { body } = build();
    const [first, second] = [new Graphics(), new Graphics()];
    body.give(first);
    expect(first.parent).toBeTruthy();
    body.give(second, "left");
    expect(first.destroyed).toBe(true);
    body.give(null);
    expect(second.destroyed).toBe(true);
  });

  it("can be taken away in the middle of anything", () => {
    for (const depth of [0, 40]) {
      const { body } = build();
      body.give(new Graphics());
      body.bury(depth);
      expect(() => body.destroy({ children: true })).not.toThrow();
    }
  });

  it("has friends that don't look like him", () => {
    const { body } = build();
    const colors = [0, 1, 2, 3].map((i) => zombieFriend(i).body.colors);
    expect(new Set([body.colors, ...colors]).size).toBe(5);
  });
});
