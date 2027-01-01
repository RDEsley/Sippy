import { beforeEach, describe, expect, it } from "vitest";

import { DailyPlan, inPetDay } from "./dailyPlan";

const MINUTE = 60_000;

describe("things done so many times a day", () => {
  let saved: Map<string, string>;
  let clock: Date;
  let total: number;
  const store = {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
  };
  const plan = (): DailyPlan =>
    new DailyPlan(
      "test",
      () => total,
      [10, 100],
      store,
      () => clock,
    );
  const set = (hour: number, minute = 0, day = 28): void => void (clock = new Date(2026, 11, day, hour, minute));
  /** Lets the clock run until `hour`; returns the times at which one happened. */
  const live = (it: DailyPlan, hour: number): Date[] => {
    const times: Date[] = [];
    const end = new Date(clock).setHours(hour, 0, 0, 0);
    while (clock.getTime() < end) {
      if (it.due) {
        it.tick();
        times.push(clock);
      }
      // By the second near the end of the day: the last one may come right before 23.
      clock = new Date(clock.getTime() + (clock.getHours() === 22 ? 1000 : MINUTE));
    }
    return times;
  };

  beforeEach(() => {
    saved = new Map();
    total = 12;
    set(7);
  });

  it("spreads them all over the day, from 8 to 23", () => {
    for (let run = 0; run < 40; run++) {
      saved.clear();
      set(7);
      const times = live(plan(), 24);
      expect(times).toHaveLength(12);
      expect(times.every(inPetDay)).toBe(true);
      // Not bunched up: the last isn't before the afternoon.
      expect(times[11].getHours()).toBeGreaterThanOrEqual(14);
      for (let i = 1; i < times.length; i++)
        expect(times[i].getTime() - times[i - 1].getTime()).toBeGreaterThanOrEqual(9 * MINUTE);
    }
  });

  it("doesn't start one the moment the app opens", () => {
    set(12);
    const it = plan();
    expect(it.due).toBe(false);
    set(12, 40);
    expect(it.due).toBe(true);
  });

  it("fits what it can into a day that starts late", () => {
    for (let run = 0; run < 20; run++) {
      saved.clear();
      set(21);
      const times = live(plan(), 24);
      expect(times.length).toBeGreaterThanOrEqual(6);
      expect(times.length).toBeLessThanOrEqual(12);
    }
  });

  it("keeps the count across restarts, and starts over the next day", () => {
    const first = live(plan(), 13).length;
    expect(first).toBeGreaterThan(0);
    expect(first + live(plan(), 23).length).toBe(12);
    expect(plan().done).toBe(12);
    set(7, 0, 29);
    expect(live(plan(), 24)).toHaveLength(12);
  });

  it("follows a change in how many", () => {
    const it = plan();
    live(it, 12);
    total = 0;
    it.retarget();
    expect(live(it, 16)).toHaveLength(0);
    total = 24;
    it.retarget();
    live(it, 23);
    expect(it.done).toBe(24);
  });

  it("survives a broken save", () => {
    saved.set("test", "{oops");
    expect(live(plan(), 24)).toHaveLength(12);
  });
});
