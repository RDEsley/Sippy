import { describe, expect, it } from "vitest";

import type { History, Wallet } from "./bridge";
import { minutesForLevel } from "./petLevel";
import {
  earnedRewards,
  eventTimeLeft,
  missionFor,
  MISSIONS,
  newRewards,
  ownsPet,
  petRarity,
  sortPets,
  STARTER_PETS,
} from "./wallet";
import { isPetVisible, UPCOMING_PETS } from "./upcoming";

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
const NOW = new Date(2026, 11, 13, 15, 0);
const day = (offset: number, hour = 10): number => new Date(2026, 11, 13 + offset, hour).getTime();
const glasses = (offset: number, count: number): number[] =>
  Array.from({ length: count }, (_, i) => day(offset, 8 + i));
const levelMs = (level: number): number => minutesForLevel(level) * 60_000;

const wallet = (claimed: string[] = [], pets: string[] = [...STARTER_PETS]): Wallet => ({
  drops: 0,
  earned: 0,
  pets,
  prices: [],
  items: [],
  itemPrices: [],
  coinPrices: [],
  petCoinPrices: [],
  bag: {
    ultimate: 0,
    hobby: 0,
    firework: 0,
    coins: 0,
    mostUltimates: 21,
    chests: [],
    opened: 0,
    found: {},
    epicWithin: 10,
    legendaryWithin: 25,
    daily: { fewest: 3, most: 5, best: [0, 0, 0, 0, 0], special: 0 },
    weekly: { fewest: 5, most: 8, best: [0, 0, 0, 0, 0], special: 0 },
  },
  eventPets: ["slime"],
  eventEndsMs: NOW.getTime() + 60_000,
  claimed,
});

describe("event pets", () => {
  const history = { ...empty, throws: Array.from({ length: 25 }, () => day(0)) };

  it("unlock with their challenge only until the event ends", () => {
    expect(newRewards(history, 8, wallet(), NOW)).toContain("unlock:slime");
    expect(newRewards(history, 8, { ...wallet(), eventEndsMs: NOW.getTime() }, NOW)).not.toContain("unlock:slime");
  });

  it("stay with whoever has them after the event", () => {
    const over = { ...wallet([], ["slime"]), eventEndsMs: 0 };
    expect(ownsPet("slime", over, { testerMode: false })).toBe(true);
  });

  it("say how long is left", () => {
    const now = NOW.getTime();
    const left = (hours: number) => eventTimeLeft({ ...wallet(), eventEndsMs: now + hours * 3_600_000 }, now);
    expect(left(24 * 39)).toEqual({ days: 39, hours: 0 });
    expect(left(5)).toEqual({ days: 0, hours: 5 });
    expect(left(0.5)).toEqual({ days: 0, hours: 1 });
  });
});

describe("earnedRewards", () => {
  it("is empty for a brand new user", () => {
    expect(earnedRewards(empty, 8, NOW)).toEqual([]);
  });

  it("pays every goal day, but only today's and yesterday's quests", () => {
    const history = { ...empty, drinks: [...glasses(-10, 3), ...glasses(0, 3)] };
    const ids = earnedRewards(history, 3, NOW);
    expect(ids).toContain("goal:2026-12-03");
    expect(ids).toContain("goal:2026-12-13");
    expect(ids.some((id) => id.startsWith("daily:2026-12-03"))).toBe(false);
    expect(ids).toContain("trophy:first-sip");
  });

  it("pays pet level milestones and unlocks the frog at level 5", () => {
    const history = { ...empty, petTime: { droplet: levelMs(10), mochi: levelMs(4) } };
    const ids = earnedRewards(history, 8, NOW);
    expect(ids).toEqual(expect.arrayContaining(["petlevel:droplet:5", "petlevel:droplet:10", "unlock:frog"]));
    expect(ids).not.toContain("petlevel:mochi:5");
    expect(ids).not.toContain("unlock:elf");
  });

  it("finishes missions from the history", () => {
    const throws = Array.from({ length: 25 }, (_, i) => day(-1, 0) + i * 1000);
    const chats = Array.from({ length: 19 }, (_, i) => day(-1, 0) + i * 1000);
    const ids = earnedRewards({ ...empty, throws, chats }, 8, NOW);
    expect(ids).toContain("unlock:slime");
    expect(ids).not.toContain("unlock:ghost");
  });

  it("unlocks Waddle and Kaboo with goal streaks", () => {
    const streak = (days: number) => Array.from({ length: days }, (_, i) => glasses(-i, 2)).flat();
    expect(earnedRewards({ ...empty, drinks: streak(3) }, 2, NOW)).toContain("unlock:penguin");
    expect(earnedRewards({ ...empty, drinks: streak(9) }, 2, NOW)).not.toContain("unlock:mage");
    expect(earnedRewards({ ...empty, drinks: streak(10) }, 2, NOW)).toContain("unlock:mage");
  });

  it("lists player levels from level 2 up", () => {
    // 30 glasses on goal days is well past level 2.
    const history = { ...empty, drinks: [0, -1, -2, -3, -4].flatMap((offset) => glasses(offset, 6)) };
    const ids = earnedRewards(history, 6, NOW);
    expect(ids).toContain("level:2");
    expect(ids).not.toContain("level:1");
  });
});

describe("newRewards", () => {
  it("skips what was already paid", () => {
    const history = { ...empty, drinks: glasses(0, 3) };
    const all = earnedRewards(history, 3, NOW);
    expect(newRewards(history, 3, wallet(all), NOW)).toEqual([]);
    expect(newRewards(history, 3, wallet([]), NOW)).toEqual(all);
  });
});

describe("earnedRewards after a change of goal", () => {
  it("neither pays old days again nor takes their rewards back", () => {
    const drinks = [-4, -3, -2, -1].flatMap((offset) => glasses(offset, 4));
    const before: History = { ...empty, drinks, plans: [[0, 4, 250]] };
    const rewards = earnedRewards(before, 4, NOW);
    expect(rewards).toEqual(expect.arrayContaining(["goal:2026-12-09", "unlock:penguin"]));
    for (const goal of [3, 8]) {
      const after: History = { ...before, plans: [...before.plans!, [day(0, 9), goal, 250]] };
      expect(earnedRewards(after, goal, NOW)).toEqual(rewards);
    }
  });
});

describe("years of history", () => {
  it("are read quickly: this runs every minute while the pet is on screen", () => {
    const spread = (perDay: number): number[] =>
      Array.from({ length: 1095 }, (_, i) =>
        Array.from({ length: perDay }, (_, n) => day(i - 1094, 8) + n * 50 * 60_000),
      ).flat();
    const history: History = {
      ...empty,
      drinks: spread(8),
      reminders: spread(8).map((time) => time - 120_000),
      pets: spread(4),
      throws: spread(4),
      chats: spread(2),
      tricks: spread(2),
      sessions: spread(3).map((time) => [time, time + 3_600_000]),
      plans: [[0, 6, 250]],
    };
    const times = Array.from({ length: 4 }, () => {
      const start = performance.now();
      newRewards(history, 8, wallet(), NOW);
      return performance.now() - start;
    });
    // About 10 ms on a desktop; it took seconds when each day went through the whole history.
    expect(Math.min(...times)).toBeLessThan(500);
  });
});

describe("ownsPet", () => {
  it("knows the starters, the pets bought and tester mode", () => {
    expect(ownsPet("droplet", null, { testerMode: false })).toBe(true);
    expect(ownsPet("elf", wallet(), { testerMode: false })).toBe(false);
    expect(ownsPet("elf", wallet([], [...STARTER_PETS, "elf"]), { testerMode: false })).toBe(true);
    expect(ownsPet("mage", null, { testerMode: true })).toBe(true);
  });

  it("has a mission for every pet that isn't a starter or only for sale", () => {
    const locked = ["frog", "mochi", "penguin", "slime", "ghost", "fox", "reindeer", "spider", "elf", "mage", "pirate"];
    expect(MISSIONS.map((mission) => mission.pet).sort()).toEqual([...locked].sort());
    for (const pet of [...STARTER_PETS, "knight", "bunny", "guardian"]) expect(missionFor(pet)).toBeUndefined();
  });
});

describe("sortPets", () => {
  const wallet = {
    prices: [
      { id: "mochi", price: 300 },
      { id: "spider", price: 800 },
      { id: "slime", price: 500 },
    ],
  } as Wallet;
  const pets = ["droplet", "slime", "mochi", "spider", "rock"];

  it("goes from the common ones to the Special ones by rarity, whatever their price", () => {
    const up = sortPets(pets, { by: "rarity", descending: false }, wallet, {});
    expect(up).toEqual(["rock", "mochi", "spider", "droplet", "slime"]);
    const down = sortPets(pets, { by: "rarity", descending: true }, wallet, {});
    expect(down).toEqual(["slime", "droplet", "spider", "mochi", "rock"]);
  });

  it("goes by the time together for the level, and new pets count as zero", () => {
    const time = { mochi: 9000, rock: 500 };
    const down = sortPets(pets, { by: "level", descending: true }, wallet, time);
    expect(down).toEqual(["mochi", "rock", "droplet", "slime", "spider"]);
    const up = sortPets(pets, { by: "level", descending: false }, wallet, undefined);
    expect(up).toEqual(pets);
  });
});

describe("pets that aren't out yet", () => {
  it("shows them to testers only, and nobody can unlock one", () => {
    expect(UPCOMING_PETS).toContain("zombie");
    for (const pet of UPCOMING_PETS) {
      expect(isPetVisible(pet, { testerMode: false })).toBe(false);
      expect(isPetVisible(pet, { testerMode: true })).toBe(true);
      expect(missionFor(pet)).toBeUndefined();
    }
    expect(petRarity("zombie")).toBe("rare");
    expect(isPetVisible("droplet", { testerMode: false })).toBe(true);
  });
});
