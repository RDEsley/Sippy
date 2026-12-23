import { describe, expect, it } from "vitest";
import { nextIndex } from "./roving";

describe("arrow keys", () => {
  it("move one step and wrap around", () => {
    expect(nextIndex("ArrowDown", 0, 3)).toBe(1);
    expect(nextIndex("ArrowRight", 2, 3)).toBe(0);
    expect(nextIndex("ArrowUp", 0, 3)).toBe(2);
  });

  it("jump to the ends, and leave other keys alone", () => {
    expect(nextIndex("Home", 2, 3)).toBe(0);
    expect(nextIndex("End", 0, 3)).toBe(2);
    expect(nextIndex("Enter", 0, 3)).toBeNull();
  });
});
