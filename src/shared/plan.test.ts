import { describe, expect, it } from "vitest";

import { dayHours, goalFromWeight, makePlan, servingFor, sipsFor, windowMinutes } from "./plan";

const h = (hours: number) => hours * 60;

const GOALS = [500, 1000, 1500, 2000, 2500, 3000, 3500, 5000, 6000];
const SERVINGS = [25, 100, 150, 200, 250, 300, 500, 1000];
const WINDOWS: [number, number][] = [
  [h(9), h(18)],
  [h(10), h(18)],
  [h(8), h(12)],
  [h(6), h(23)],
  [h(22), h(2)],
  [h(20), h(6)],
  [h(8), h(8)],
  [h(9), h(10)],
];
/** The gaps offered in settings.html. */
const GAPS = [15, 20, 30, 40, 45, 50, 60, 75, 90, 120, 150, 180];

/** Plays the day out like the app: each gap counts from the last drink, answered in `answer` minutes. */
function remindersInDay(minutes: number, interval: number, answer: number): number {
  let count = 0;
  for (let at = interval; at < minutes; at += answer + interval) count += 1;
  return count;
}

describe("water plan", () => {
  it("splits 3 L over 10:00-18:00 into 150 ml drinks", () => {
    const plan = makePlan({ goalMl: 3000, start: h(10), end: h(18), servingMl: 150 });
    expect(plan.drinks).toBe(20);
    expect(plan.interval).toBe(21);
    expect(plan.totalMl).toBe(3000);
    expect(plan.pace).toBe("often");
  });

  it("suggests a serving that gives a comfortable gap", () => {
    const plan = makePlan({ goalMl: 3000, start: h(10), end: h(18), servingMl: 150 });
    const better = makePlan({ goalMl: 3000, start: h(10), end: h(18), servingMl: plan.suggestedServingMl! });
    expect(better.pace).toBe("ok");
    expect(better.interval).toBeGreaterThanOrEqual(40);
  });

  it("flags reminders that are too far apart", () => {
    expect(makePlan({ goalMl: 1000, start: h(8), end: h(20), servingMl: 500 }).pace).toBe("spaced");
  });

  it("handles a window past midnight", () => {
    expect(windowMinutes(h(22), h(2))).toBe(240);
  });

  it("works out the serving for a fixed interval", () => {
    // An eighth hourly reminder would come right when an 8-hour day ends.
    expect(servingFor(2000, h(8), 60)).toBe(290);
  });

  it("fits the default plan in the day", () => {
    const plan = makePlan({ goalMl: 2000, start: h(9), end: h(18), servingMl: 250 });
    expect(plan).toMatchObject({ drinks: 8, fits: 8, interval: 64, totalMl: 2000, pace: "ok" });
    expect(remindersInDay(h(9), plan.interval, 3)).toBeGreaterThanOrEqual(8);
  });

  it("never promises more reminders than the day has room for", () => {
    for (const goalMl of GOALS)
      for (const servingMl of SERVINGS)
        for (const [start, end] of WINDOWS) {
          const plan = makePlan({ goalMl, start, end, servingMl });
          const room = remindersInDay(plan.windowMinutes, plan.interval, 3);
          const where = `${goalMl} ml in ${servingMl} ml, ${start}-${end}`;
          expect(plan.drinks, where).toBe(Math.ceil(goalMl / servingMl));
          expect(room, where).toBeGreaterThanOrEqual(plan.fits);
          if (plan.fits < plan.drinks) expect(plan.interval, where).toBe(15);
          if (plan.suggestedServingMl) {
            const better = makePlan({ goalMl, start, end, servingMl: plan.suggestedServingMl });
            expect(better.fits, where).toBe(better.drinks);
          }
        }
  });

  it("is honest about a goal that doesn't fit, and suggests a serving that does", () => {
    const plan = makePlan({ goalMl: 6000, start: h(9), end: h(18), servingMl: 100 });
    expect(plan).toMatchObject({ drinks: 60, fits: 30, interval: 15, suggestedServingMl: 600 });
  });

  it("suggests nothing when no serving reaches the goal", () => {
    expect(makePlan({ goalMl: 6000, start: h(9), end: h(10), servingMl: 250 }).suggestedServingMl).toBeNull();
    expect(makePlan({ goalMl: 2000, start: h(9), end: h(9) + 10, servingMl: 250 })).toMatchObject({
      fits: 0,
      suggestedServingMl: null,
    });
  });

  it("keeps a fixed gap steady when it's picked again", () => {
    for (const goalMl of GOALS)
      for (const [start, end] of WINDOWS)
        for (const gap of GAPS) {
          const minutes = windowMinutes(start, end);
          const where = `${goalMl} ml, ${start}-${end}, every ${gap}`;
          const servingMl = servingFor(goalMl, minutes, gap);
          const plan = makePlan({ goalMl, start, end, servingMl });
          expect(servingMl, where).toBeLessThanOrEqual(1000);
          // Never more often than asked, unless the gap is longer than the day or the drinks can't get bigger.
          if (servingMl < 1000 && gap + 3 <= minutes) expect(plan.interval, where).toBeGreaterThanOrEqual(gap);
          const again = makePlan({ goalMl, start, end, servingMl: servingFor(goalMl, minutes, plan.interval) });
          expect(again.interval, where).toBe(plan.interval);
        }
  });

  it("takes equal start and end as the whole day", () => {
    const hours = dayHours({ quietHours: true, quietStart: h(8), quietEnd: h(8) });
    expect(hours).toEqual({ start: h(8), end: h(8) });
    const plan = makePlan({ goalMl: 2000, ...hours, servingMl: 250 });
    expect(plan).toMatchObject({ windowMinutes: h(24), drinks: 8, fits: 8, interval: 177 });
  });

  it("reads the chosen hours, or suggests 9 to 18 without any", () => {
    expect(dayHours({ quietHours: true, quietStart: h(2), quietEnd: h(22) })).toEqual({ start: h(22), end: h(2) });
    expect(dayHours({ quietHours: false, quietStart: h(22), quietEnd: h(8) })).toEqual({ start: h(9), end: h(18) });
  });

  it("counts 8 to 12 sips for a 250 ml glass", () => {
    expect(sipsFor(250)).toEqual([8, 12]);
  });

  it("suggests a goal from body weight", () => {
    expect(goalFromWeight(70)).toBe(2500);
    expect(goalFromWeight(10)).toBe(1000);
  });
});
