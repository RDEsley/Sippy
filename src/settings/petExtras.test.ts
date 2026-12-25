import { describe, expect, it } from "vitest";

import type { Settings } from "../shared/bridge";
import { CHARACTERS } from "../pet/characters";
import { petExtras } from "./petExtras";

const settingsFor = (character: string): Settings =>
  ({ character, accessories: { hat: "crown", face: "", neck: "" } }) as Settings;
const idsFor = (character: string): string[] => petExtras(settingsFor(character)).map(({ id }) => id);

describe("What only some pets have", () => {
  it("shows up just for the pets that have it", () => {
    const own = Object.fromEntries(
      CHARACTERS.map(({ id }) => [id, idsFor(id).filter((extra) => extra !== "throne")]).filter(
        ([, ids]) => ids.length,
      ),
    );
    expect(own).toEqual({ slime: ["cape", "mask"], ghost: ["cape"], fox: ["growth"], knight: ["cape"] });
  });

  it("starts as the pet comes, and keeps the rest of the outfit", () => {
    const [, cape, mask] = petExtras(settingsFor("slime"));
    expect([cape.on, mask.on]).toEqual([true, false]);
    expect(cape.set(false)).toEqual({ accessories: { hat: "crown", face: "", neck: "", capeless: true } });
    expect(mask.set(true)).toEqual({ accessories: { hat: "crown", face: "", neck: "", masked: true } });
  });
});
