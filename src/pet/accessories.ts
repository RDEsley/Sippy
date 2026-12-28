import { Container, Graphics, Rectangle } from "pixi.js";

import type { Accessories } from "../shared/bridge";
import { hasPetImage } from "./petImages";
import type { Character } from "./characters";
import { PALETTE } from "./palette";
import { SideGlasses } from "./sideGlasses";
import { RARITIES, type Rarity } from "../shared/rarity";
import { CHEST_ACCESSORIES } from "./wardrobe";

export type Slot = Exclude<keyof Accessories, "capeless" | "masked">;

/**
 * What it takes to unlock an accessory: a level, a trophy, drops (the core
 * knows the price) or luck with a chest. Chests can bring any but the trophies'.
 */
export type Unlock =
  { chest: true } | { level: number } | { trophy: string; label: string } | { shop: true; description: string };

export interface Accessory {
  id: string;
  name: string;
  slot: Slot;
  /** The same as in the core's list of what chests can bring (chests.rs). */
  rarity: Rarity;
  unlock: Unlock;
  /** Drawn around its anchor: the top of the head, the eyes or the neck. */
  draw(): Graphics;
}

const ink = (width: number, color: number = PALETTE.ink) => ({ width, color, join: "round", cap: "round" }) as const;
const GOLD = 0xf2c14e;
const GOLD_LINE = 0xb4862a;

const CLASSICS: readonly Accessory[] = [
  // --- Hats ------------------------------------------------------------
  {
    id: "party",
    name: "Party hat",
    slot: "hat",
    rarity: "common",
    unlock: { level: 2 },
    draw: () =>
      new Graphics()
        .poly([-12, 2, 12, 2, 0, -30])
        .fill(0xff8fb1)
        .stroke(ink(2, 0xc9567c))
        .moveTo(-7, -8)
        .lineTo(5, -14)
        .moveTo(-9, -1)
        .lineTo(9, -8)
        .stroke({ width: 2.5, color: 0xffd166 })
        .circle(0, -31, 4.5)
        .fill(0xffd166)
        .stroke(ink(1.5, GOLD_LINE)),
  },
  {
    id: "flower",
    name: "Flower",
    slot: "hat",
    rarity: "common",
    unlock: { level: 3 },
    draw: () => {
      const g = new Graphics();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        g.circle(14 + Math.cos(a) * 6, -4 + Math.sin(a) * 6, 5);
      }
      return g.fill(0xffb3d1).stroke(ink(1.5, 0xd9486b)).circle(14, -4, 3.5).fill(0xffd166);
    },
  },
  {
    id: "beanie",
    name: "Beanie",
    slot: "hat",
    rarity: "common",
    unlock: { level: 4 },
    draw: () =>
      new Graphics()
        .moveTo(-20, 4)
        .bezierCurveTo(-20, -22, 20, -22, 20, 4)
        .closePath()
        .fill(0x4f8cff)
        .stroke(ink(2, 0x2a5bbf))
        .roundRect(-22, -2, 44, 9, 4)
        .fill(0x3a6fe0)
        .stroke(ink(2, 0x2a5bbf))
        .circle(0, -20, 6)
        .fill(0xffffff)
        .stroke(ink(1.5, 0x9cb7d6)),
  },
  {
    id: "bow",
    name: "Bow",
    slot: "hat",
    rarity: "rare",
    unlock: { level: 5 },
    draw: () =>
      new Graphics()
        .poly([12, -2, -2, -12, -2, 8])
        .poly([12, -2, 26, -12, 26, 8])
        .fill(0xff6f9e)
        .stroke(ink(1.8, 0xc9365f))
        .circle(12, -2, 4)
        .fill(0xff8fb1)
        .stroke(ink(1.5, 0xc9365f)),
  },
  {
    id: "tophat",
    name: "Top hat",
    slot: "hat",
    rarity: "rare",
    unlock: { level: 6 },
    draw: () =>
      new Graphics()
        .roundRect(-20, -2, 40, 6, 3)
        .fill(0x2b2b3a)
        .stroke(ink(1.5, 0x111118))
        .rect(-12, -30, 24, 29)
        .fill(0x2b2b3a)
        .stroke(ink(1.5, 0x111118))
        .rect(-12, -9, 24, 5)
        .fill(0xe0475f),
  },
  {
    id: "wizard",
    name: "Wizard hat",
    slot: "hat",
    rarity: "epic",
    unlock: { level: 8 },
    draw: () => {
      const g = new Graphics()
        .ellipse(0, 1, 24, 5)
        .fill(0x6b4fd6)
        .stroke(ink(1.8, 0x3d2a8f))
        .moveTo(-14, 0)
        .quadraticCurveTo(-4, -24, 6, -40)
        .quadraticCurveTo(14, -44, 18, -36)
        .quadraticCurveTo(10, -32, 6, -26)
        .quadraticCurveTo(10, -12, 14, 0)
        .closePath()
        .fill(0x7c5cff)
        .stroke(ink(1.8, 0x3d2a8f));
      g.star(-2, -12, 5, 4, 1.6).fill(0xffd166);
      g.star(6, -24, 5, 2.5, 1).fill(0xffd166);
      return g;
    },
  },
  {
    id: "crown",
    name: "Crown",
    slot: "hat",
    rarity: "epic",
    unlock: { level: 10 },
    draw: () =>
      new Graphics()
        .poly([-16, 2, 16, 2, 18, -18, 9, -8, 0, -22, -9, -8, -18, -18])
        .fill(GOLD)
        .stroke(ink(2, GOLD_LINE))
        .circle(0, -4, 3)
        .fill(0xff5d7a)
        .circle(-10, -2, 2.2)
        .circle(10, -2, 2.2)
        .fill(0x38c6ff),
  },
  {
    id: "halo",
    name: "Halo",
    slot: "hat",
    rarity: "epic",
    unlock: { trophy: "zen", label: "Zen Master trophy" },
    draw: () =>
      new Graphics()
        .ellipse(0, -14, 17, 5)
        .stroke({ width: 6, color: 0xfff3a6, alpha: 0.35 })
        .ellipse(0, -14, 17, 5)
        .stroke({ width: 3, color: GOLD }),
  },

  // --- Face ------------------------------------------------------------
  {
    id: "glasses",
    name: "Round glasses",
    slot: "face",
    rarity: "common",
    unlock: { level: 3 },
    draw: () =>
      new Graphics()
        .circle(-13, 0, 9)
        .circle(13, 0, 9)
        .fill({ color: 0xffffff, alpha: 0.15 })
        .stroke(ink(2))
        .moveTo(-4, -1)
        .quadraticCurveTo(0, -4, 4, -1)
        .stroke(ink(2)),
  },
  {
    id: "sunglasses",
    name: "Sunglasses",
    slot: "face",
    rarity: "rare",
    unlock: { level: 5 },
    draw: () =>
      new Graphics()
        .roundRect(-23, -6, 19, 12, 5)
        .roundRect(4, -6, 19, 12, 5)
        .fill({ color: 0x1b1b2a, alpha: 0.88 })
        .stroke(ink(1.5))
        .moveTo(-4, -2)
        .lineTo(4, -2)
        .stroke(ink(2))
        .moveTo(-19, -3)
        .lineTo(-14, -3)
        .moveTo(8, -3)
        .lineTo(13, -3)
        .stroke({ width: 1.5, color: 0xffffff, alpha: 0.7 }),
  },
  {
    id: "monocle",
    name: "Monocle",
    slot: "face",
    rarity: "epic",
    unlock: { level: 9 },
    draw: () =>
      new Graphics()
        .circle(13, 0, 9)
        .fill({ color: 0xffffff, alpha: 0.15 })
        .stroke(ink(2, GOLD_LINE))
        .moveTo(20, 6)
        .quadraticCurveTo(26, 18, 18, 26)
        .stroke({ width: 1.2, color: GOLD_LINE }),
  },
  {
    id: "heartglasses",
    name: "Heart glasses",
    slot: "face",
    rarity: "epic",
    unlock: { trophy: "best-friends", label: "Best Friends trophy" },
    draw: () => {
      const g = new Graphics();
      for (const x of [-13, 13]) {
        g.moveTo(x, 8)
          .bezierCurveTo(x - 14, -1, x - 7, -13, x, -5)
          .bezierCurveTo(x + 7, -13, x + 14, -1, x, 8);
      }
      return g
        .fill({ color: 0xff5d8f, alpha: 0.7 })
        .stroke(ink(1.6, 0xc9365f))
        .moveTo(-3, -2)
        .lineTo(3, -2)
        .stroke(ink(1.8, 0xc9365f));
    },
  },

  // --- Neck ------------------------------------------------------------
  {
    id: "bowtie",
    name: "Bow tie",
    slot: "neck",
    rarity: "rare",
    unlock: { level: 2 },
    draw: () =>
      new Graphics()
        .poly([0, 0, -12, -7, -12, 7])
        .poly([0, 0, 12, -7, 12, 7])
        .fill(0xe0475f)
        .stroke(ink(1.6, 0x9b2338))
        .circle(0, 0, 3)
        .fill(0xff6f87)
        .stroke(ink(1.4, 0x9b2338)),
  },
  {
    id: "scarf",
    name: "Scarf",
    slot: "neck",
    rarity: "common",
    unlock: { level: 4 },
    draw: () =>
      new Graphics()
        .roundRect(-22, -5, 44, 10, 5)
        .fill(0xff5d5d)
        .stroke(ink(1.6, 0xa82e2e))
        .roundRect(8, 0, 9, 20, 3)
        .fill(0xff5d5d)
        .stroke(ink(1.6, 0xa82e2e))
        .rect(-14, -5, 4, 10)
        .rect(0, -5, 4, 10)
        .rect(9, 10, 7, 3)
        .fill({ color: 0xffffff, alpha: 0.8 }),
  },
  {
    id: "heroscarf",
    name: "Hero's scarf",
    slot: "neck",
    rarity: "epic",
    unlock: {
      shop: true,
      description: "Knitted with a lot of love and a very long thread. It flutters even indoors.",
    },
    draw: () => {
      const line = ink(1.8, 0xb87418);
      const g = new Graphics()
        // The tail, blowing to one side.
        .moveTo(17, -3)
        .quadraticCurveTo(30, -13, 42, -6)
        .quadraticCurveTo(38, -1, 43, 6)
        .quadraticCurveTo(30, 0, 18, 5)
        .closePath()
        .fill(0xf2ad3f)
        .stroke(line)
        .moveTo(-24, -6)
        .quadraticCurveTo(0, 3, 24, -6)
        .quadraticCurveTo(26, 2, 21, 6)
        .quadraticCurveTo(0, 13, -21, 6)
        .quadraticCurveTo(-26, 2, -24, -6)
        .closePath()
        .fill(0xffc45c)
        .stroke(line);
      for (const x of [-14, -5, 5, 14])
        g.moveTo(x, 1.5 - Math.abs(x) * 0.12)
          .lineTo(x * 0.96, 7 - Math.abs(x) * 0.12)
          .stroke({ width: 1.6, color: 0xe09a35, cap: "round" });
      return g;
    },
  },
  {
    id: "bell",
    name: "Bell collar",
    slot: "neck",
    rarity: "rare",
    unlock: { level: 6 },
    draw: () =>
      new Graphics()
        .moveTo(-18, -2)
        .quadraticCurveTo(0, 4, 18, -2)
        .stroke({ width: 4, color: 0x38c6ff, cap: "round" })
        .circle(0, 6, 5.5)
        .fill(GOLD)
        .stroke(ink(1.5, GOLD_LINE))
        .moveTo(-3, 7)
        .lineTo(3, 7)
        .stroke(ink(1.2, GOLD_LINE)),
  },
  {
    id: "medal",
    name: "Gold medal",
    slot: "neck",
    rarity: "rare",
    unlock: { trophy: "streak-7", label: "Unstoppable trophy" },
    draw: () => {
      const g = new Graphics()
        .poly([-8, -6, -2, 8, 2, 8, 8, -6, 3, -6, 0, 2, -3, -6])
        .fill(0x4f8cff)
        .circle(0, 13, 7)
        .fill(GOLD)
        .stroke(ink(1.5, GOLD_LINE));
      g.star(0, 13, 5, 4, 1.8).fill(0xfff3a6);
      return g;
    },
  },
];

/** Every accessory, from the most common to the rarest. */
export const ACCESSORIES: readonly Accessory[] = [...CLASSICS, ...CHEST_ACCESSORIES].sort(
  (a, b) => RARITIES.indexOf(a.rarity) - RARITIES.indexOf(b.rarity),
);

export function accessoryById(id: string): Accessory | undefined {
  return ACCESSORIES.find((accessory) => accessory.id === id);
}

export const NO_ACCESSORIES: Accessories = { hat: "", face: "", neck: "", back: "" };

/** Whether an accessory is unlocked, given the player's level, trophies and what they bought. */
export function isUnlocked(
  { id, unlock }: Accessory,
  level: number,
  trophies: ReadonlySet<string>,
  bought: readonly string[],
): boolean {
  if (bought.includes(id)) return true;
  if ("shop" in unlock || "chest" in unlock) return false;
  return "level" in unlock ? level >= unlock.level : trophies.has(unlock.trophy);
}

export function unlockLabel(accessory: Accessory): string {
  if ("shop" in accessory.unlock) return "Shop";
  if ("chest" in accessory.unlock) return "Chests";
  return "level" in accessory.unlock ? `Level ${accessory.unlock.level}` : accessory.unlock.label;
}

/** The smallest a scarf or medal gets to fit a small pet. */
const MIN_NECK_SCALE = 0.58;

/**
 * Draws what a character wears, each item placed and scaled for that
 * character. Returns one container per slot, to add on top of the body.
 */
export function dressUp(character: Character, worn: Accessories): Container {
  const outfit = new Container();
  outfit.label = "outfit";
  // Hats and glasses are placed for the drawn pet, not for a picture.
  if (hasPetImage(character.id)) return outfit;
  for (const slot of ["neck", "face", "hat"] as const) {
    const accessory = accessoryById(worn[slot]);
    if (!accessory || accessory.slot !== slot) continue;
    const item = accessory.draw();
    if (slot === "hat") {
      item.label = "hat";
      item.position.set(character.head.x, character.head.y);
      item.scale.set(character.hatScale);
    } else if (slot === "face") {
      item.label = "glasses";
      item.position.set(character.face.facing ?? 0, character.face.eyesY);
      item.scale.set(character.face.eyeSpacing / 13);
      // Xaks turns his face all the way to the side (see xaksBody.ts).
      if (character.face.captain) {
        const side = new SideGlasses(accessory.id);
        side.position.copyFrom(item.position);
        side.scale.copyFrom(item.scale);
        outfit.addChild(side);
      }
    } else {
      // Round pets have little room under the chin: what hangs there is made
      // smaller and lifted until it ends at their feet, not below the floor.
      item.label = "neck";
      const { minY, maxY } = item.getLocalBounds();
      const room = -character.face.mouthY - 4;
      const scale = Math.min(1, character.hatScale + 0.1, Math.max(MIN_NECK_SCALE, room / (maxY - minY)));
      item.scale.set(scale);
      item.position.set(character.neck.x, Math.min(character.neck.y, -maxY * scale));
    }
    outfit.addChild(item);
  }
  // Its own hat comes off when it's given another one.
  if (character.ownHat && !accessoryById(worn.hat)) {
    const hat = character.ownHat();
    hat.label = "hat";
    outfit.addChild(hat);
  }
  return outfit;
}

/** What a pet has on its back, to go behind everything else in its body. */
export function wearBack(character: Character, worn: Accessories, bodyWidth: number): Container {
  const back = new Container();
  back.label = "back";
  const accessory = accessoryById(worn.back ?? "");
  if (accessory?.slot !== "back" || hasPetImage(character.id)) return back;
  const half = character.halfWidth ?? bodyWidth / 2;
  const item = accessory.draw();
  const shoulders = character.neck.y < -30;
  const scale = Math.max(0.85, Math.min(shoulders ? 1 : 1.5, half / 31));
  item.scale.set(scale);
  // Round pets carry it at the middle; the others, at the shoulders. Nothing goes below the floor.
  const { maxY } = item.getLocalBounds();
  const y = shoulders ? character.neck.y + 10 : -character.height * 0.42;
  item.position.set(character.neck.x, Math.min(y, -maxY * scale));
  back.addChild(item);
  // Wings don't bump into walls: the pet is as wide as its body.
  back.boundsArea = new Rectangle(item.x, item.y, 1, 1);
  return back;
}
