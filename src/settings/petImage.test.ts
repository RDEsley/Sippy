import { describe, expect, it } from "vitest";

import { drawingBox } from "./petImage";

describe("drawingBox", () => {
  const square = (x: number, y: number): number => (x >= 10 && x < 30 && y >= 5 && y < 45 ? 255 : 0);

  it("wraps the drawing", () => {
    expect(drawingBox(square, 60, 50)).toEqual({ x: 10, y: 5, width: 20, height: 40 });
  });

  it("ignores stray dots and faint leftovers", () => {
    const messy = (x: number, y: number): number => (x === 55 && y === 20 ? 255 : square(x, y) || 20);
    expect(drawingBox(messy, 60, 50)).toEqual({ x: 10, y: 5, width: 20, height: 40 });
  });

  it("finds nothing in an empty picture", () => {
    expect(drawingBox(() => 0, 20, 20)).toBeNull();
  });
});
