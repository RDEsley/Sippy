import { describe, expect, it } from "vitest";

import { clampPage, pageOf, pagesFor } from "./pager";

describe("pages", () => {
  it("are as many as the list needs, and at least one", () => {
    expect(pagesFor(0, 6)).toBe(1);
    expect(pagesFor(6, 6)).toBe(1);
    expect(pagesFor(7, 6)).toBe(2);
    expect(pagesFor(13, 6)).toBe(3);
  });

  it("find the one an item is on", () => {
    expect(pageOf(5, 6)).toBe(0);
    expect(pageOf(6, 6)).toBe(1);
    expect(pageOf(-1, 6)).toBe(0);
  });

  it("never go past the ends", () => {
    expect(clampPage(-1, 3)).toBe(0);
    expect(clampPage(3, 3)).toBe(2);
    expect(clampPage(4, 1)).toBe(0);
  });
});
