/// <reference types="vite/client" />
import { describe, expect, it } from "vitest";

import chestsSource from "../../src-tauri/src/chests.rs?raw";
import { accessoryById, ACCESSORIES, dressUp, isUnlocked, NO_ACCESSORIES, wearBack } from "./accessories";
import { CHARACTERS } from "./characters";

const inSlot = (slot: string) => ACCESSORIES.filter((accessory) => accessory.slot === slot);

describe("the hero's scarf", () => {
  it("has to be bought, whatever the level", () => {
    const scarf = accessoryById("heroscarf")!;
    expect(isUnlocked(scarf, 999, new Set(), [])).toBe(false);
    expect(isUnlocked(scarf, 1, new Set(), ["heroscarf"])).toBe(true);
  });
});

describe("what chests can bring", () => {
  it("is every accessory but the trophies' ones, as rare as the core says", () => {
    const list = /pub const LOOT[^=]*= \[([\s\S]*?)\n\];/.exec(chestsSource)![1];
    const loot = [...list.matchAll(/\("(\w+)", (\w+)\)/g)].map(([, id, rarity]) => [id, rarity.toLowerCase()]);
    const mine = ACCESSORIES.filter(({ unlock }) => !("trophy" in unlock)).map(({ id, rarity }) => [id, rarity]);
    expect(mine.sort()).toEqual(loot.sort());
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
    "%s's capes and wings stay off the floor",
    (_name, character) => {
      for (const { id } of inSlot("back")) {
        const item = wearBack(character, { ...NO_ACCESSORIES, back: id }, (character.halfWidth ?? 30) * 2).children[0];
        expect(item.y + item.getLocalBounds().maxY * item.scale.y, id).toBeLessThanOrEqual(0.5);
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
