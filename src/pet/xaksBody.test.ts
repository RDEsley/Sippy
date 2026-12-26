import { describe, expect, it } from "vitest";

import { characterById } from "./characters";
import { XaksBody } from "./xaksBody";
import { XaksFace } from "./XaksFace";

const still: Parameters<XaksBody["animate"]>[0] = {
  deltaMs: 16,
  dx: 0,
  dy: 0,
  gait: 0,
  lift: 0,
  airborne: false,
  asleep: false,
};
const run = (body: XaksBody, frames = 90): void => {
  for (let i = 0; i < frames; i++) body.animate(still);
};

describe("Xaks's body", () => {
  it("rests his hand on the saber, and goes back to it after a pose", () => {
    const body = new XaksBody();
    run(body);
    const rest = { ...body.hand };
    body.hold({ hand: { x: -28, y: -70 }, blade: 0, will: 1 });
    run(body);
    expect(body.hand.y).toBeLessThan(rest.y - 20);
    body.hold(null);
    run(body, 200);
    expect(body.hand.x).toBeCloseTo(rest.x, 0);
    expect(body.hand.y).toBeCloseTo(rest.y, 0);
  });

  it("moves without ever losing a number", () => {
    const body = new XaksBody();
    body.march(true);
    body.setCape(false);
    for (const dx of [1.6, -1.6, 0]) for (let i = 0; i < 60; i++) body.animate({ ...still, dx, gait: 1 });
    body.hold({ cloak: true, will: 1 });
    run(body, 200);
    const { x, y, width, height } = body.getLocalBounds();
    for (const value of [x, y, width, height]) expect(Number.isFinite(value)).toBe(true);
  });

  it("holds things in front of him while he walks, and back at his side when he stops", () => {
    for (const dx of [1.6, -1.6]) {
      const body = new XaksBody();
      body.hold({ hand: { x: -28, y: -50 } }, true);
      for (let i = 0; i < 90; i++) body.animate({ ...still, dx, gait: 1 });
      // Drawn as if he always walked to the right.
      expect(body.hand.x).toBeGreaterThan(10);
      run(body, 200);
      expect(body.hand.x).toBeCloseTo(-28, 0);
    }
  });

  it("turns his face to the side he walks to, and back to you", () => {
    const body = new XaksBody();
    const face = new XaksFace(characterById("pirate").face);
    const seen: number[] = [];
    const see = face.see.bind(face);
    face.see = (profile) => {
      seen.push(profile);
      see(profile);
    };
    body.addChild(face);
    for (const dx of [1.6, -1.6, 0]) {
      for (let i = 0; i < 30; i++) body.animate({ ...still, dx, gait: Math.abs(Math.sign(dx)) });
      expect(seen[seen.length - 1]).toBe(Math.sign(dx));
    }
  });
});
