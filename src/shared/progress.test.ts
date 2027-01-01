import { describe, expect, it } from "vitest";

import { CHARACTERS } from "../pet/characters";
import type { History } from "./bridge";
import {
  achievements,
  dailyQuests,
  experience,
  levelFor,
  suggestedGoal,
  trophyRarity,
  weeklyQuests,
  xpBreakdown,
} from "./progress";
import { UPCOMING_PETS } from "./upcoming";

const empty: History = {
  drinks: [],
  reminders: [],
  swallows: [],
  snoozes: [],
  pets: [],
  throws: [],
  spills: [],
  chats: [],
  tricks: [],
  tasks: [],
  sessions: [],
  petTime: {},
};
const NOW = new Date(2026, 11, 12, 15, 0);
const at = (hour: number, minute = 0): number => new Date(2026, 11, 12, hour, minute).getTime();

describe("levelFor", () => {
  it("starts at level 1 with no XP", () => {
    expect(levelFor(0)).toMatchObject({ level: 1, into: 0, needed: 250, title: "Dry Sponge" });
  });

  it("needs more XP for each level", () => {
    expect(levelFor(249).level).toBe(1);
    expect(levelFor(250)).toMatchObject({ level: 2, into: 0, needed: 500 });
    expect(levelFor(750).level).toBe(3);
  });
});

describe("experience", () => {
  it("rewards glasses, quick answers, goal days and finished quests", () => {
    const history = { ...empty, drinks: [at(9), at(10)], reminders: [at(10) - 60_000] };
    const sources = Object.fromEntries(xpBreakdown(history, 2).map((s) => [s.label, s.xp]));
    // 2 glasses and 1 quick answer, 1 goal day (goal 2).
    expect(sources["Glasses of water"]).toBe(30 + 10);
    expect(sources["Daily goals and streaks"]).toBe(100);
    expect(experience(history, 2)).toBe(Object.values(sources).reduce((a, b) => a + b, 0));
  });

  it("gives 1 XP per active minute", () => {
    const history = { ...empty, sessions: [[at(9), at(10)]] as [number, number][] };
    expect(experience(history, 8)).toBe(60);
  });

  it("gives 10 XP for petting, at most once every two hours", () => {
    const xp = (pets: number[]) => experience({ ...empty, pets }, 8);
    expect(xp([at(12)])).toBe(10);
    // A whole petting session in one hour still counts once.
    expect(xp(Array.from({ length: 40 }, (_, i) => at(12, i)))).toBe(10);
    // 12:00 counts, 13:59 is too soon, 14:00 is two hours after the last one that counted.
    expect(xp([at(12), at(13, 59), at(14)])).toBe(20);
    // Order in the history doesn't matter.
    expect(xp([at(16, 30), at(12), at(14, 30)])).toBe(30);
  });

  it("counts petting in a time window like the total does", () => {
    const history = { ...empty, pets: [at(12), at(13), at(14, 30)] };
    const play = (since: number) => xpBreakdown(history, 8, since).find((s) => s.label === "Playing and reminders")?.xp;
    expect(play(0)).toBe(20);
    // From 13:00 on, only 14:30 earned XP (13:00 was within two hours of 12:00).
    expect(play(at(13))).toBe(10);
  });
});

describe("achievements", () => {
  it("unlocks the first sip after one glass", () => {
    const unlocked = achievements({ ...empty, drinks: [at(7)] }, 8).filter((a) => a.unlocked);
    expect(unlocked.map((a) => a.id)).toEqual(["first-sip", "early-bird"]);
  });

  it("counts playing with the pet", () => {
    const list = achievements({ ...empty, spills: [at(12)] }, 8);
    expect(list.find((a) => a.id === "butterfingers")?.unlocked).toBe(true);
  });
});

describe("changing the water plan", () => {
  const day = (ago: number, hour: number): number => new Date(2026, 11, 12 - ago, hour).getTime();
  const drinks = Array.from({ length: 30 }, (_, i) => [9, 11, 13, 15, 17].map((hour) => day(30 - i, hour))).flat();
  const before: History = { ...empty, drinks, plans: [[0, 5, 250]] };
  const after = (goal: number, glassMl: number): History => ({
    ...before,
    plans: [...before.plans!, [day(0, 8), goal, glassMl]],
  });
  const won = (history: History, goal: number) =>
    achievements(history, goal, null, 250, NOW)
      .filter((trophy) => trophy.unlocked)
      .map(({ id }) => id);

  it("keeps the level and the trophies of past days, whichever way the goal goes", () => {
    expect(won(before, 5)).toContain("streak-30");
    for (const goal of [2, 8]) {
      expect(experience(after(goal, 250), goal, NOW)).toBe(experience(before, 5, NOW));
      expect(won(after(goal, 250), goal)).toEqual(won(before, 5));
    }
  });

  it("shows a past day's quests with the goal of that day", () => {
    const quests = (date: Date) => dailyQuests(after(8, 250), 8, date, NOW)[0];
    expect(quests(new Date(day(1, 12)))).toMatchObject({ value: 5, target: 5 });
    expect(quests(NOW)).toMatchObject({ value: 0, target: 8 });
  });

  it("counts the litres of the Small Lake trophy by the size of each glass", () => {
    const litres = (history: History) =>
      achievements(history, 5, null, 250, NOW).find(({ id }) => id === "litres-50")!.progress;
    expect(litres(before)).toBeCloseTo((150 * 0.25) / 50);
    expect(litres(after(5, 1000))).toBeCloseTo((150 * 0.25) / 50);
    expect(litres({ ...before, plans: [[0, 5, 100]] })).toBeCloseTo((150 * 0.1) / 50);
  });
});

describe("the Zen Master trophy", () => {
  const day = (ago: number, hour: number): number => new Date(2026, 11, 12 - ago, hour).getTime();
  const zen = (history: History) => achievements(history, 2, null, 250, NOW).find(({ id }) => id === "zen")!.unlocked;

  it("stays won however long ago the calm day was", () => {
    const drinks = [day(400, 9), day(400, 10), day(1, 9), day(1, 10)];
    expect(zen({ ...empty, drinks, snoozes: [day(1, 12)] })).toBe(true);
    expect(zen({ ...empty, drinks, snoozes: [day(400, 12), day(1, 12)] })).toBe(false);
  });
});

describe("dailyQuests", () => {
  it("always starts with the daily goal, plus three rotating quests", () => {
    const quests = dailyQuests({ ...empty, drinks: [at(9), at(12)] }, 8, NOW);
    expect(quests).toHaveLength(4);
    expect(quests[0]).toMatchObject({ id: "goal", value: 2, target: 8 });
    expect(new Set(quests.map((quest) => quest.id)).size).toBe(4);
  });

  it("keeps the same quests all day and changes them the next day", () => {
    const ids = (date: Date) => dailyQuests(empty, 8, date).map((quest) => quest.id);
    expect(ids(new Date(2026, 11, 12, 8))).toEqual(ids(new Date(2026, 11, 12, 22)));
    const week = Array.from({ length: 7 }, (_, i) => ids(new Date(2026, 11, 12 + i)).join());
    expect(new Set(week).size).toBeGreaterThan(1);
  });
});

describe("trophies about every pet and about chests", () => {
  const at99 = 10 ** 10;
  const released = CHARACTERS.filter(({ id }) => !UPCOMING_PETS.includes(id));
  const all = (ms: number, howMany = released.length) => ({
    ...empty,
    petTime: Object.fromEntries(released.slice(0, howMany).map(({ id }) => [id, ms])),
  });
  const won = (history: History) =>
    achievements(history, 8)
      .filter((trophy) => trophy.unlocked)
      .map(({ id }) => id);

  it("asks for three pets, or for all of them", () => {
    expect(won(all(at99, 2))).not.toContain("pets-50-3");
    expect(won(all(at99, 3))).toEqual(expect.arrayContaining(["pets-50-3", "pets-75-3", "pets-99-3"]));
    expect(won(all(at99, released.length - 1))).not.toContain("pets-25-all");
    expect(won(all(at99))).toEqual(expect.arrayContaining(["pets-25-all", "pets-99-all"]));
  });

  it("calls exactly one of them impossible", () => {
    const hardest = achievements(empty, 8).filter(({ rate }) => trophyRarity(rate) === "impossible");
    expect(hardest.map(({ id }) => id)).toEqual(["pets-99-all"]);
  });

  it("keeps the chest ones locked while the wallet isn't known", () => {
    expect(won(empty)).toEqual([]);
  });
});

describe("weeklyQuests", () => {
  it("offers three quests that last the whole week", () => {
    const monday = weeklyQuests(empty, 8, new Date(2026, 11, 7, 9)).map((quest) => quest.id);
    const sunday = weeklyQuests(empty, 8, new Date(2026, 11, 13, 21)).map((quest) => quest.id);
    expect(monday).toHaveLength(3);
    expect(sunday).toEqual(monday);
  });
});

describe("suggestedGoal", () => {
  it("suggests about 35 ml per kg", () => {
    expect(suggestedGoal(70, 250)).toBe(10);
    expect(suggestedGoal(0, 250)).toBeNull();
  });
});
