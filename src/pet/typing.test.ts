import { describe, expect, it } from "vitest";

import { escapeX } from "./typing";

const room = { left: 70, right: 1850 };
const chat = { x: 1200, y: 300, width: 500, height: 700 };

describe("escapeX", () => {
  it("leaves a pet alone when it isn't over the window", () => {
    expect(escapeX({ x: 400, y: 880, width: 100, height: 120 }, chat, 450, room)).toBeNull();
  });

  it("walks out by the nearest side of the window", () => {
    expect(escapeX({ x: 1250, y: 880, width: 100, height: 120 }, chat, 1300, room)).toBe(1200 - 62);
    expect(escapeX({ x: 1600, y: 880, width: 100, height: 120 }, chat, 1650, room)).toBe(1700 + 62);
  });

  it("only goes where there's room", () => {
    const wide = { x: 0, y: 300, width: 1800, height: 700 };
    expect(escapeX({ x: 1600, y: 880, width: 100, height: 120 }, wide, 1650, room)).toBeNull();
    const left = { x: 0, y: 300, width: 600, height: 700 };
    expect(escapeX({ x: 100, y: 880, width: 100, height: 120 }, left, 150, room)).toBe(600 + 62);
  });
});
