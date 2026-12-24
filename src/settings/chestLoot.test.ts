import { describe, expect, it } from "vitest";

import type { Found } from "../shared/bridge";
import type { Rarity } from "../shared/rarity";
import { arrangeLoot } from "./chestLoot";

const item = (kind: Found["kind"], amount: number, rarity: Rarity, id: string | null = null): Found => ({
  kind,
  id,
  amount,
  rarity,
});

describe("arrangeLoot", () => {
  it("shows the same thing once, with everything there was of it", () => {
    const loot = arrangeLoot([item("drops", 10, "common"), item("firework", 1, "common"), item("drops", 7, "common")]);
    expect(loot).toEqual([item("drops", 17, "common"), item("firework", 1, "common")]);
  });

  it("keeps the best for last, and money first among equals", () => {
    const loot = arrangeLoot([
      item("ultimate", 1, "rare"),
      item("accessory", 1, "mythic", "cosmicwings"),
      item("drops", 30, "rare"),
      item("hobby", 1, "common"),
    ]);
    expect(loot.map(({ kind }) => kind)).toEqual(["hobby", "drops", "ultimate", "accessory"]);
  });

  it("counts a pile as rare as the rarest thing in it", () => {
    const loot = arrangeLoot([item("drops", 100, "epic"), item("drops", 5, "common"), item("ultimate", 1, "rare")]);
    expect(loot).toEqual([item("ultimate", 1, "rare"), item("drops", 105, "epic")]);
  });

  it("never mixes two accessories, nor touches what it was given", () => {
    const found = [
      item("accessory", 1, "rare", "bow"),
      item("accessory", 1, "rare", "cap"),
      item("drops", 5, "common"),
    ];
    const before = structuredClone(found);
    expect(arrangeLoot(found)).toHaveLength(3);
    expect(found).toEqual(before);
  });
});
