import { describe, expect, it } from "vitest";

import { CHARACTERS } from "./characters";
import { GAITS, landsBetween, strideAt } from "./gaits";

/** Gloop walks in its other shape too, with a gait of its own. */
const walkers = CHARACTERS.filter((character) => character.traits.walks).flatMap(({ id, traits, form }) =>
  form?.gait
    ? [
        { id, traits },
        { id: form.gait, traits },
      ]
    : [{ id, traits }],
);

describe("gaits", () => {
  it("every pet that walks has its own way to", () => {
    expect(Object.keys(GAITS).sort()).toEqual(walkers.map((character) => character.id).sort());
  });

  it.each(walkers.map((character) => character.id))("%s keeps its usual speed over a stride", (id) => {
    const steps = 1000;
    let total = 0;
    for (let i = 0; i < steps; i++) total += strideAt(id, (i / steps) * GAITS[id].cycleMs, 1).pace;
    expect(total / steps).toBeCloseTo(1, 1);
  });

  it("never goes backwards or through the floor", () => {
    for (const { id, traits } of walkers) {
      for (let ms = 0; ms < 2000; ms += 10) {
        const { pace, lift } = strideAt(id, ms, -1);
        expect(pace).toBeGreaterThanOrEqual(0);
        expect(lift).toBeGreaterThanOrEqual(-traits.hover);
      }
    }
  });

  it("tells when a stride ends", () => {
    const { cycleMs } = GAITS.frog;
    expect(landsBetween("frog", cycleMs - 5, cycleMs + 5)).toBe(true);
    expect(landsBetween("frog", 10, 20)).toBe(false);
    expect(landsBetween("rock", 0, 99_999)).toBe(false);
  });
});
