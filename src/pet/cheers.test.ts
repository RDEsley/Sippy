import { describe, expect, it } from "vitest";

import { Recent } from "./chatter";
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

describe("Reactions take turns", () => {
  it("says every line before repeating one, then the oldest ones first", () => {
    const recent = new Recent(50);
    const lines = ["a", "b", "c", "d"];
    for (const line of lines) {
      expect(recent.saidAll(lines)).toBe(false);
      expect(recent.due(lines)).toContain(line);
      recent.add(line);
    }
    expect(recent.saidAll(lines)).toBe(true);
    expect(recent.due(lines)).toEqual(["a", "b"]);
  });
});
