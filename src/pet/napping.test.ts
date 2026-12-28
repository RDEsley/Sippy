import { describe, expect, it } from "vitest";

import { BUBBLE_MS, bubbleAt } from "./napping";

describe("the nose bubble", () => {
  const { grow, pop, rest } = BUBBLE_MS;

  it("swells, pops and starts again", () => {
    expect(bubbleAt(0).phase).toBe("grow");
    expect(bubbleAt(grow - 1).r).toBeGreaterThan(bubbleAt(0).r);
    expect(bubbleAt(grow).phase).toBe("pop");
    expect(bubbleAt(grow + pop).phase).toBe("rest");
    expect(bubbleAt(grow + pop + rest)).toEqual(bubbleAt(0));
  });
});
