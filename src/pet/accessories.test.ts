import { describe, expect, it } from "vitest";

import { accessoryById, ACCESSORIES, dressUp, isUnlocked, NO_ACCESSORIES } from "./accessories";
import { CHARACTERS } from "./characters";

const inSlot = (slot: string) => ACCESSORIES.filter((accessory) => accessory.slot === slot);

describe("the hero's scarf", () => {
  it("has to be bought, whatever the level", () => {
    const scarf = accessoryById("heroscarf")!;
    expect(isUnlocked(scarf, 999, new Set(), [])).toBe(false);
    expect(isUnlocked(scarf, 1, new Set(), ["heroscarf"])).toBe(true);
  });
});

describe("accessories on every pet", () => {
  it.each(CHARACTERS.map((character) => [character.name, character] as const))(
    "%s's scarves and medals end above the floor",
    (_name, character) => {
      for (const { id } of inSlot("neck")) {
        const { maxY } = dressUp(character, { ...NO_ACCESSORIES, neck: id }).getBounds();
        expect(maxY, id).toBeLessThanOrEqual(0.5);
      }
    },
  );

  it.each(CHARACTERS.map((character) => [character.name, character] as const))(
    "%s's hats stay clear of the eyes",
    (_name, character) => {
      for (const { id } of inSlot("hat")) {
        const { maxY } = dressUp(character, { ...NO_ACCESSORIES, hat: id }).getBounds();
        expect(maxY, id).toBeLessThan(character.face.eyesY);
      }
    },
  );
});
