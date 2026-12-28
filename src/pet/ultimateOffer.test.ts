import { beforeEach, describe, expect, it } from "vitest";

import { CHARACTERS } from "./characters";
import { offerQuestion, OFFERS, REFUSED, UltimateOffer } from "./ultimateOffer";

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
      asks += 1;
    }
    return asks;
  };

  beforeEach(() => {
    saved = new Map();
    now = new Date(2026, 11, 24, 6);
  });

  it("asks once a day, early enough for a short one, and never again", () => {
    for (let i = 0; i < 30; i++) {
      saved.clear();
      const pet = offer();
      expect(live(pet, 0.25)).toBe(1);
      expect(live(pet, 15)).toBe(0);
    }
  });

  it("doesn't ask again after a restart, whatever came of the question", () => {
    live(offer(), 1);
    expect(live(offer(), 12)).toBe(0);
  });

  it("takes a no for the whole day, and asks again tomorrow", () => {
    const pet = offer();
    pet.asked();
    pet.refused();
    expect(pet.closed).toBe(true);
    expect(live(pet, 12)).toBe(0);
    expect(offer().closed).toBe(true);
    now = new Date(2026, 11, 25, 9);
    expect(pet.closed).toBe(false);
    expect(live(pet, 1)).toBe(1);
  });

  it("never asks an empty chair, and waits for you to come back", () => {
    const pet = offer();
    expect(live(pet, 12, false)).toBe(0);
    expect(live(pet, 1)).toBe(1);
  });

  it("doesn't ask on a day you've already seen it", () => {
    const pet = offer();
    pet.seen();
    expect(pet.closed).toBe(true);
    expect(live(pet, 12)).toBe(0);
  });

  it("understands yesterday's save format, and survives a broken one", () => {
    saved.set("pdsw.ultimate-offer", JSON.stringify({ day: "2026-12-24", asked: 2, seen: false, open: true }));
    expect(live(offer(), 12)).toBe(0);
    saved.set("pdsw.ultimate-offer", "{oops");
    expect(live(offer(), 1)).toBe(1);
  });

  it("offers it with a plain yes or no", () => {
    expect(offerQuestion("droplet").choices.map(({ label, kind }) => [label, kind])).toEqual([
      ["Yes", "yes"],
      ["No", "no"],
    ]);
  });

  it("has a question of its own for every pet", () => {
    for (const { id } of CHARACTERS) {
      expect(OFFERS[id], id).toBeDefined();
      expect(REFUSED[id], id).toBeDefined();
    }
  });
});
