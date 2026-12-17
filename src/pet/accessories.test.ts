import { describe, expect, it } from "vitest";

import { ACCESSORIES, dressUp, NO_ACCESSORIES } from "./accessories";
import { CHARACTERS } from "./characters";

const inSlot = (slot: string) => ACCESSORIES.filter((accessory) => accessory.slot === slot);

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
