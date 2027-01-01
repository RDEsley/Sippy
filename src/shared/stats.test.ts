import { describe, expect, it } from "vitest";

import {
  activeTimeOn,
  bestStreak,
  drinksToday,
  goalOn,
  goalStreak,
  lastDays,
  responseTimes,
  volumeMl,
  type Goal,
} from "./stats";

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

describe("bestStreak", () => {
  it("finds the longest run of met days", () => {
    const drinks = [at(6), at(5), at(4), at(2), at(1)];
    expect(bestStreak(drinks, 1)).toBe(3);
  });
});

describe("activeTimeOn", () => {
  it("only counts the part of a session that falls on that day", () => {
    const midnight = new Date(2026, 11, 12).getTime();
    const hour = 60 * 60 * 1000;
    expect(
      activeTimeOn(
        [
          [midnight - hour, midnight + hour],
          [at(0, 12), at(0, 14)],
        ],
        NOW,
      ),
    ).toBe(3 * hour);
  });
});

describe("responseTimes", () => {
  it("pairs each reminder with the first drink before the next reminder", () => {
    expect(responseTimes([100, 1000], [400, 2000])).toEqual([300, 1000]);
    expect(responseTimes([100, 200], [500])).toEqual([300]);
  });
});

describe("goalOn", () => {
  const goalAt = (goal: Goal, time: number): number => (typeof goal === "number" ? goal : goal(time));
  const midnight = (daysAgo: number): number => at(daysAgo, 0);

  it("judges a past day by the goal it ended with, and today by the current one", () => {
    const goal = goalOn(
      {
        plans: [
          [0, 5, 250],
          [at(3, 20), 8, 250],
          [midnight(1), 6, 250],
        ],
      },
      9,
      NOW,
    );
    expect(goalAt(goal, at(4))).toBe(5);
    expect(goalAt(goal, at(3, 9))).toBe(8); // Changed later that day.
    expect(goalAt(goal, at(2, 23))).toBe(8); // The next change came right at midnight.
    expect(goalAt(goal, at(1))).toBe(6);
    expect(goalAt(goal, at(0))).toBe(9);
  });

  it("uses the current goal for everything when the plans aren't known", () => {
    expect(goalAt(goalOn({}, 8, NOW), at(30))).toBe(8);
    expect(goalAt(goalOn({ plans: [] }, 8, NOW), at(30))).toBe(8);
  });

  it("keeps the streak when the goal goes up today", () => {
    const drinks = [1, 2, 3].flatMap((day) => [at(day, 9), at(day, 11)]);
    const goal = goalOn(
      {
        plans: [
          [0, 2, 250],
          [at(0, 8), 6, 250],
        ],
      },
      6,
      NOW,
    );
    expect(goalStreak(drinks, goal, NOW)).toBe(3);
    expect(bestStreak(drinks, goal)).toBe(3);
  });
});

describe("volumeMl", () => {
  it("measures each glass by the size it had when it was logged", () => {
    const plans: [number, number, number][] = [
      [0, 8, 250],
      [at(1, 12), 4, 500],
    ];
    expect(volumeMl({ plans }, [at(2), at(1, 11), at(1, 12), at(0)], 100)).toBe(1500);
    expect(volumeMl({}, [at(2), at(0)], 300)).toBe(600);
  });
});
