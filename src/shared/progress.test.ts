import { describe, expect, it } from "vitest";

import type { History } from "./bridge";
import { achievements, dailyQuests, experience, levelFor } from "./progress";

const empty: History = { drinks: [], reminders: [], swallows: [], snoozes: [], sessions: [] };
const NOW = new Date(2026, 11, 12, 15, 0);
const at = (hour: number): number => new Date(2026, 11, 12, hour).getTime();

describe("levelFor", () => {
  it("starts at level 1 with no XP", () => {
    expect(levelFor(0)).toMatchObject({ level: 1, into: 0, needed: 60, title: "Dry Sponge" });
  });

  it("needs more XP for each level", () => {
    expect(levelFor(59).level).toBe(1);
    expect(levelFor(60)).toMatchObject({ level: 2, into: 0, needed: 120 });
    expect(levelFor(180).level).toBe(3);
  });
});

describe("experience", () => {
  it("rewards glasses, quick answers and goal days", () => {
    const history = { ...empty, drinks: [at(9), at(10)], reminders: [at(10) - 60_000] };
    // 2 glasses, 1 quick answer, 1 goal day (goal 2).
    expect(experience(history, 2)).toBe(20 + 5 + 25);
  });
});

describe("achievements", () => {
  it("unlocks the first sip after one glass", () => {
    const unlocked = achievements({ ...empty, drinks: [at(7)] }, 8).filter((a) => a.unlocked);
    expect(unlocked.map((a) => a.id)).toEqual(["first-sip", "early-bird"]);
  });
});

describe("dailyQuests", () => {
  it("tracks today's progress", () => {
    const quests = dailyQuests({ ...empty, drinks: [at(9), at(12)] }, 8, NOW);
    expect(quests[0]).toMatchObject({ value: 2, target: 8 });
    expect(quests[2].value).toBe(1); // glass before 10 AM
    expect(quests[3].value).toBe(1); // no panic button
  });
});
