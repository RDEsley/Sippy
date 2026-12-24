import { describe, expect, it } from "vitest";

import { nextShow, SHOWS } from "./fireworks";

describe("the big firework", () => {
  it("has many shows, and goes through all of them before one comes back", () => {
    expect(SHOWS.length).toBeGreaterThanOrEqual(6);
    let last = -1;
    for (let round = 0; round < 30; round++) {
      const seen = SHOWS.map(() => nextShow());
      expect(new Set(seen).size).toBe(SHOWS.length);
      expect(seen[0]).not.toBe(last);
      last = seen[seen.length - 1];
    }
  });
});
