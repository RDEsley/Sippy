import { Container, Graphics } from "pixi.js";
import { describe, expect, it } from "vitest";

import { BunnyBody } from "./bunnyBody";
import { characterById } from "./characters";
import type { BodyMotion } from "./spiderBody";
import { VisorFace } from "./VisorFace";

const still: BodyMotion = { deltaMs: 16, dx: 0, dy: 0, gait: 0, lift: 0, airborne: false, asleep: false };

function build() {
  const bunny = characterById("bunny");
  const body = bunny.drawBody() as BunnyBody;
  const face = new VisorFace(bunny.face);
  const outfit = new Container();
  outfit.label = "outfit";
  body.addChild(face, outfit);
  const run = (motion: Partial<BodyMotion>, frames = 60): void => {
    for (let i = 0; i < frames; i++) body.animate({ ...still, ...motion });
  };
  return { body, face, outfit, run };
}

describe("Zip's body", () => {
  it("turns its face to where it's going, and back to you when it stops", () => {
    const { face, run } = build();
    run({ gait: 1, dx: 1 });
    expect(face.x).toBeGreaterThan(8);
    run({ gait: 1, dx: -1 });
    expect(face.x).toBeLessThan(-8);
    run({});
    expect(face.x).toBeCloseTo(0, 0);
  });

  it("keeps its face and clothes on top, whatever it does with its arms", () => {
    const { body, face, outfit, run } = build();
    for (const onTop of [true, false]) {
      body.carry(onTop);
      for (const dx of [2, -2, 0]) {
        run({ gait: dx ? 1 : 0, dx });
        expect(body.children.slice(-2)).toEqual([face, outfit]);
      }
    }
  });

  it("puts everything away when it's done", () => {
    const { body, run } = build();
    const thing = new Graphics();
    body.held.addChild(thing);
    body.lookTo(1);
    body.reach({ left: { x: -50, y: -90 } });
    run({});
    body.relax();
    expect(thing.destroyed).toBe(true);
    expect(body.held.children).toHaveLength(0);
  });
});
