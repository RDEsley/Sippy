import { describe, expect, it } from "vitest";

import { goalFromWeight, makePlan, servingFor, sipsFor, windowMinutes } from "./plan";

const h = (hours: number) => hours * 60;

describe("water plan", () => {
  it("splits 3 L over 10:00-18:00 into 150 ml drinks", () => {
    const plan = makePlan({ goalMl: 3000, start: h(10), end: h(18), servingMl: 150 });
    expect(plan.drinks).toBe(20);
    expect(plan.interval).toBe(24);
    expect(plan.totalMl).toBe(3000);
    expect(plan.pace).toBe("often");
  });

  it("suggests a serving that gives a comfortable gap", () => {
    const plan = makePlan({ goalMl: 3000, start: h(10), end: h(18), servingMl: 150 });
    const better = makePlan({ goalMl: 3000, start: h(10), end: h(18), servingMl: plan.suggestedServingMl });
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
    expect(servingFor(2000, h(8), 60)).toBe(250);
  });

  it("counts 8 to 12 sips for a 250 ml glass", () => {
    expect(sipsFor(250)).toEqual([8, 12]);
  });

  it("suggests a goal from body weight", () => {
    expect(goalFromWeight(70)).toBe(2500);
    expect(goalFromWeight(10)).toBe(1000);
  });
});
