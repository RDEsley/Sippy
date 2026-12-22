import { describe, expect, it } from "vitest";

import { isScaryFall } from "./Pet";

describe("fear of falling", () => {
  it("doesn't come with a little toss", () => {
    expect(isScaryFall(200, 120, 0.9)).toBe(false);
  });

  it("comes when dropping from high up", () => {
    expect(isScaryFall(500, 300, 0.9)).toBe(true);
  });

  it("waits for the way down, and is over near the floor", () => {
    expect(isScaryFall(500, 450, -0.5)).toBe(false);
    expect(isScaryFall(500, 30, 1.5)).toBe(false);
  });
});
