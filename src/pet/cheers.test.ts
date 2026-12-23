import { describe, expect, it } from "vitest";

import { drinkCheer, drinkCheers } from "./cheers";

describe("What the pet says when you drink", () => {
  it("always tells how the day is going", () => {
    for (const line of drinkCheers(3, 8)) expect(line).toContain("3/8");
  });

  it("never repeats itself right away", () => {
    let previous = "";
    for (let i = 0; i < 200; i++) {
      const line = drinkCheer(3, 8);
      expect(line).not.toBe(previous);
      previous = line;
    }
  });
});
