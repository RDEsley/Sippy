import { beforeEach, describe, expect, it } from "vitest";

import { CHARACTERS } from "./characters";
import { OFFERS, REFUSED, UltimateOffer } from "./ultimateOffer";

const HOUR = 3_600_000;
const STEP = 10_000;

describe("offering the ultimate", () => {
  let saved: Map<string, string>;
  let now: Date;
  const offer = (): UltimateOffer =>
    new UltimateOffer(
      { getItem: (key) => saved.get(key) ?? null, setItem: (key, value) => void saved.set(key, value) },
      () => now,
    );
  /** Lives through some hours; returns how many times it asked. */
  const live = (it: UltimateOffer, hours: number, present = true): number => {
    let asks = 0;
    for (let ms = 0; ms < hours * HOUR; ms += STEP) {
      if (!it.due(STEP, present)) continue;
      it.asked();
      it.answered();
      asks += 1;
    }
    return asks;
  };

  beforeEach(() => {
    saved = new Map();
    now = new Date(2026, 11, 24, 9);
  });

  it("asks at least twice within an hour together", () => {
    for (let i = 0; i < 30; i++) {
      saved.clear();
      expect(live(offer(), 0.9)).toBeGreaterThanOrEqual(2);
    }
  });

  it("stays open until it gets an answer, and only then counts the time to the next one", () => {
    const pet = offer();
    let waited = 0;
    while (!pet.due(STEP, true)) expect((waited += STEP)).toBeLessThan(HOUR);
    pet.asked();
    // Something more urgent put it away: it comes back, without counting as another question.
    for (let i = 0; i < 9; i++) {
      expect(pet.due(STEP, true)).toBe(true);
      expect(pet.due(STEP, false)).toBe(false);
      pet.asked();
    }
    pet.answered();
    expect(pet.due(STEP, true)).toBe(false);
    expect(live(pet, 1)).toBeGreaterThanOrEqual(1);
  });

  it("doesn't nag: a few times a day at most", () => {
    expect(live(offer(), 20)).toBe(4);
  });

  it("never asks an empty chair, and waits for you to come back", () => {
    const pet = offer();
    expect(live(pet, 12, false)).toBe(0);
    expect(live(pet, 0.9)).toBeGreaterThanOrEqual(2);
  });

  it("stops for the day once you've seen it, even after a restart, and asks again tomorrow", () => {
    const pet = offer();
    pet.asked();
    pet.seen();
    expect(live(pet, 12)).toBe(0);
    expect(live(offer(), 12)).toBe(0);
    now = new Date(2026, 11, 25, 9);
    expect(pet.seenToday).toBe(false);
    expect(live(pet, 0.9)).toBeGreaterThanOrEqual(2);
    expect(offer().seenToday).toBe(false);
  });

  it("keeps count of the questions across restarts, and survives a broken save", () => {
    live(offer(), 0.9);
    expect(live(offer(), 20)).toBeLessThanOrEqual(2);
    saved.set("pdsw.ultimate-offer", "{oops");
    expect(live(offer(), 0.9)).toBeGreaterThanOrEqual(2);
  });

  it("has a question of its own for every pet", () => {
    for (const { id } of CHARACTERS) {
      expect(OFFERS[id], id).toBeDefined();
      expect(REFUSED[id], id).toBeDefined();
    }
  });
});
