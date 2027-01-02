import { describe, expect, it } from "vitest";

import { CHARACTERS } from "./characters";
import type { Effects } from "./Effects";
import { Trail, TRAIL_PETS } from "./trails";

describe("Stardust", () => {
  it("gives every pet a trail of its own", () => {
    expect([...TRAIL_PETS].sort()).toEqual(CHARACTERS.map(({ id }) => id).sort());
  });

  it.each(TRAIL_PETS)("%s leaves something behind when thrown", (pet) => {
    let left = 0;
    const effects = { thing: () => left++ } as unknown as Effects;
    const trail = new Trail(effects, pet);
    for (let i = 0; i < 60; i++) trail.update(16, { x: 100 + i * 12, y: 300 }, 0.75, -0.2, 40, 1);
    expect(left).toBeGreaterThan(3);
    // Particles are cheap, but not free: a second of flight stays modest.
    expect(left).toBeLessThan(90);
  });
});
