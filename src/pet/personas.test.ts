import { describe, expect, it } from "vitest";

import { dayPart, PERSONAS } from "./personas";

describe("Lumi and Kaboo's own voice", () => {
  it("still tells you how to get a swallowed cursor back", () => {
    for (const persona of Object.values(PERSONAS)) {
      for (const line of [...persona.lines.swallow, ...persona.lines.heavy]) expect(line).toMatch(/Click me/);
    }
  });

  it("still says where to click after drinking", () => {
    for (const persona of Object.values(PERSONAS)) {
      expect(persona.moods.reminding.some((line) => line.includes("Click my glass"))).toBe(true);
    }
  });

  it("has something to say at every hour", () => {
    for (const persona of Object.values(PERSONAS)) {
      for (let hour = 0; hour < 24; hour++) expect(persona.times(new Date(2026, 0, 5, hour)).length).toBeGreaterThan(0);
    }
    expect(dayPart(new Date(2026, 0, 5, 7))).toBe("morning");
    expect(dayPart(new Date(2026, 0, 5, 23))).toBe("night");
  });

  it("brakes with lines for walls, the floor, floating and landing", () => {
    const brake = PERSONAS.elf.brake!;
    expect(brake.wall.length).toBeGreaterThanOrEqual(6);
    expect(brake.floor.length).toBeGreaterThanOrEqual(6);
    expect(brake.ceiling.length).toBeGreaterThanOrEqual(5);
    expect(brake.smug.length).toBeGreaterThanOrEqual(10);
    expect(brake.landed.length).toBeGreaterThanOrEqual(3);
  });
});
