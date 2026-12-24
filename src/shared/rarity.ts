/** How rare something is, from the most common to the hardest to get. */
import { L } from "./i18n";

export const RARITIES = ["common", "rare", "epic", "legendary", "mythic"] as const;
export type Rarity = (typeof RARITIES)[number];

export const rarityName = (rarity: Rarity): string =>
  ({
    common: L("Common", "Comum"),
    rare: L("Rare", "Raro"),
    epic: L("Epic", "Épico"),
    legendary: L("Legendary", "Lendário"),
    mythic: L("Mythic", "Mítico"),
  })[rarity];

/** Their colours on the desktop; the app window has the same ones in CSS. */
export const RARITY_COLORS: Readonly<Record<Rarity, number>> = {
  common: 0x8fa3bd,
  rare: 0x45b4f0,
  epic: 0xa98dff,
  legendary: 0xffb52e,
  mythic: 0xff5d8f,
};
