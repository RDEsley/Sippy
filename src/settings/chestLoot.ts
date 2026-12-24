/** What a chest shows, in the order it shows it: the same thing only once, and the best for last. */
import type { Found } from "../shared/bridge";
import { RARITIES, type Rarity } from "../shared/rarity";

/** Between two things as rare as each other: money first, a new friend last. */
const ORDER: readonly Found["kind"][] = ["drops", "coin", "firework", "hobby", "ultimate", "accessory", "pet"];

export const rank = (rarity: Rarity): number => RARITIES.indexOf(rarity);

export function arrangeLoot(found: readonly Found[]): Found[] {
  const together = new Map<string, Found>();
  for (const item of found) {
    const key = `${item.kind}:${item.id ?? ""}`;
    const same = together.get(key);
    if (!same) together.set(key, { ...item });
    else {
      same.amount += item.amount;
      if (rank(item.rarity) > rank(same.rarity)) same.rarity = item.rarity;
    }
  }
  return [...together.values()].sort(
    (a, b) => rank(a.rarity) - rank(b.rarity) || ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind),
  );
}
