import { describe, expect, it } from "vitest";

import type { History } from "../shared/bridge";
import { bondChangeLine, feel, memoryLine } from "./feelings";
import { awayKind, welcomeBack } from "./welcome";

const NOW = new Date(2026, 11, 18, 15).getTime();
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const empty = (): History => ({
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
});
const times = (count: number, from: number, step = 60_000): number[] =>
  Array.from({ length: count }, (_, i) => from + i * step);

describe("feelings", () => {
  it("start neutral, from saves made before feelings existed", () => {
    const feelings = feel(empty(), NOW);
    expect(feelings.bond).toBe("neutral");
    expect(feelings.score).toBe(0);
  });

  it("grow with pats, chats and water", () => {
    const history = empty();
    for (let day = 0; day < 5; day++) {
      const morning = NOW - day * DAY - 5 * HOUR;
      history.pets.push(...times(10, morning));
      history.chats.push(...times(3, morning));
      history.drinks.push(...times(6, morning, HOUR));
    }
    expect(feel(history, NOW).bond).toBe("devoted");
  });

  it("sour when it keeps getting hurt, and heal with time", () => {
    const history = empty();
    history.hurts = times(15, NOW - 2 * HOUR);
    expect(["hurt", "wary"]).toContain(feel(history, NOW).bond);
    expect(feel(history, NOW + 30 * DAY).bond).toBe("neutral");
  });

  it("count endless pats only so much", () => {
    const some = empty();
    some.pets = times(12, NOW - HOUR, 1000);
    const lots = empty();
    lots.pets = times(500, NOW - HOUR, 1000);
    expect(feel(lots, NOW).score).toBe(feel(some, NOW).score);
  });

  it("don't let any one thing fill the bar on its own", () => {
    const history = empty();
    for (let day = 0; day < 14; day++) history.tricks.push(...times(300, NOW - day * DAY - 9 * HOUR, 1000));
    expect(feel(history, NOW).bond).toBe("neutral");
  });

  it("show how far the next bond is, and what today brought", () => {
    const history = empty();
    history.pets = times(12, NOW - 2 * HOUR);
    const before = feel(history, NOW);
    expect(before.today).toBeGreaterThan(0);
    expect(before.next.bond).toBe("fond");
    history.chats = times(4, NOW - HOUR);
    const after = feel(history, NOW);
    expect(after.next.progress).toBeGreaterThan(before.next.progress);
    expect(after.next.missing).toBeLessThan(before.next.missing);
  });

  it("drop the bond and the bar together on a rough day", () => {
    const history = empty();
    for (let day = 1; day < 8; day++) {
      history.pets.push(...times(12, NOW - day * DAY));
      history.drinks.push(...times(8, NOW - day * DAY));
      history.chats.push(...times(6, NOW - day * DAY));
    }
    expect(feel(history, NOW).bond).toBe("devoted");
    history.hurts = times(6, NOW - HOUR);
    const { bond, next } = feel(history, NOW);
    expect(bond).toBe("fond");
    expect(next.progress).toBeLessThan(1);
  });

  it("remember the day in numbers", () => {
    const history = empty();
    history.throws = times(9, NOW - HOUR);
    const feelings = feel(history, NOW);
    expect(feelings.memory.throwsToday).toBe(9);
    expect(memoryLine(feelings, 8)).toMatch(/9/);
  });

  it("say something when the bond changes", () => {
    expect(bondChangeLine("neutral", "fond")).toBeTruthy();
    expect(bondChangeLine("neutral", "wary")).toBeTruthy();
    expect(bondChangeLine("devoted", "fond")).toBeNull();
  });
});

describe("welcome back", () => {
  it("depends on how long you were away", () => {
    expect(awayKind(5 * 60_000, 15)).toBe("short");
    expect(awayKind(60 * 60_000, 15)).toBe("long");
    expect(awayKind(9 * HOUR, 8)).toBe("overnight");
  });

  it("always offers to log a glass", () => {
    for (const bond of ["hurt", "wary", "neutral", "fond", "devoted"] as const) {
      const question = welcomeBack(2 * HOUR, bond, "Ana", 15);
      expect(question.choices.some((choice) => choice.action === "drink")).toBe(true);
      expect(question.choices.length).toBeLessThanOrEqual(3);
    }
  });
});
