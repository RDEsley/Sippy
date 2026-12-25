import { describe, expect, it } from "vitest";

import { XaksBody } from "./xaksBody";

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
  it("lets his hand hang loose, and goes back to that after a pose", () => {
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

  it("puts his hand on the hilt when things get serious", () => {
    const body = new XaksBody();
    run(body);
    const loose = body.hand;
    body.hold({ rest: "hilt" });
    run(body);
    expect(body.hand.y).toBeLessThan(loose.y - 8);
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
});
