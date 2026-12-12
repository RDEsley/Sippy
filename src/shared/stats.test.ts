import { describe, expect, it } from "vitest";

import { drinksToday, goalStreak, lastDays } from "./stats";

const NOW = new Date(2026, 11, 12, 15, 0);
const at = (daysAgo: number, hour = 10): number => new Date(2026, 11, 12 - daysAgo, hour).getTime();

describe("drinksToday", () => {
  it("counts only today's drinks", () => {
    expect(drinksToday([at(0), at(0, 14), at(1)], NOW)).toBe(2);
  });
});

describe("lastDays", () => {
  it("returns one entry per day, oldest first, ending today", () => {
    const days = lastDays([at(0), at(2), at(2)], 3, NOW);
    expect(days.map((day) => day.count)).toEqual([2, 0, 1]);
    expect(days[2].date.getDate()).toBe(12);
  });
});

describe("goalStreak", () => {
  it("counts consecutive days that met the goal", () => {
    expect(goalStreak([at(1), at(1), at(2), at(2)], 2, NOW)).toBe(2);
  });

  it("does not break the streak while today is still in progress", () => {
    expect(goalStreak([at(0), at(1), at(1)], 2, NOW)).toBe(1);
  });

  it("includes today once its goal is met", () => {
    expect(goalStreak([at(0), at(0), at(1), at(1)], 2, NOW)).toBe(2);
  });

  it("stops at the first missed day", () => {
    expect(goalStreak([at(1), at(1), at(3), at(3)], 2, NOW)).toBe(1);
  });
});
