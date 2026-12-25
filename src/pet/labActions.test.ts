import { describe, expect, it } from "vitest";

import { CHARACTERS, characterById } from "./characters";
import { fidgetCount, fidgetNames } from "./fidgets";
import { actionsFor, LAB_FACES } from "./labActions";

const idsFor = (pet: string): string[] =>
  actionsFor(characterById(pet)).flatMap(({ actions }) => actions.map(({ id }) => id));

describe("The test lab's actions", () => {
  it("name every small gesture of every pet, in all its shapes", () => {
    for (const { id, act, form } of CHARACTERS)
      for (const whose of [act ?? id, ...(form?.act ? [form.act] : [])]) {
        expect(fidgetCount(whose), whose).toBeGreaterThan(0);
        expect(fidgetNames(whose), whose).toHaveLength(fidgetCount(whose));
      }
  });

  it("only offer a pet what it can do", () => {
    expect(idsFor("rock")).not.toContain("walk");
    expect(idsFor("droplet")).not.toContain("shape");
    expect(idsFor("slime")).toEqual(expect.arrayContaining(["shape", "wallShape", "encore"]));
    expect(idsFor("ghost")).toEqual(expect.arrayContaining(["float", "phase"]));
    expect(idsFor("elf")).toEqual(expect.arrayContaining(["brake", "blink"]));
    expect(idsFor("elf")).not.toContain("wall");
    for (const { id } of CHARACTERS) expect(new Set(idsFor(id)).size, id).toBe(idsFor(id).length);
  });

  it("show every eye, mouth and brow", () => {
    const seen = (part: "eyes" | "mouth" | "brows") =>
      new Set(LAB_FACES.map(({ expression }) => expression[part])).size;
    expect([seen("eyes"), seen("mouth"), seen("brows")]).toEqual([14, 16, 7]);
  });
});
