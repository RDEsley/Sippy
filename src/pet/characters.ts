import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import type { FaceLayout } from "./Face";
import { PALETTE } from "./palette";

/**
 * A pet the user can pick. Every character is drawn around its feet at
 * (0, 0), so scaling squashes and stretches it from the ground up, and
 * shares the same face, behaviour and effects: adding one is just a shape,
 * a palette and a few coordinates.
 *
 * These are hand-made vector placeholders until the sprite-sheet pipeline
 * lands (see the roadmap).
 */
export interface Character {
  id: string;
  name: string;
  /** One line for the picker. */
  tagline: string;
  /** Height in CSS pixels at scale 1. */
  height: number;
  /** Where the cursor gets swallowed, relative to the feet. */
  mouth: Point;
  /** Where a swallowed cursor shows up, relative to the feet. */
  belly: Point;
  face: FaceLayout;
  /** Main color, also used for the picker card. */
  color: number;
  drawBody(): Container;
}

const outline = (color: number = PALETTE.outline) => ({ width: 3, color, join: "round" }) as const;

function shine(g: Graphics, x: number, y: number, size = 1): Graphics {
  return g
    .ellipse(x, y, 5 * size, 10 * size)
    .fill({ color: PALETTE.shine, alpha: 0.7 })
    .circle(x + 3 * size, y - 14 * size, 2.5 * size)
    .fill({ color: PALETTE.shine, alpha: 0.7 });
}

const droplet: Character = {
  id: "droplet",
  name: "Drip",
  tagline: "The original. Made of 100% water, 0% patience.",
  height: 96,
  mouth: { x: 0, y: -19 },
  belly: { x: 10, y: -14 },
  face: { eyesY: -36, eyeSpacing: 13, mouthY: -19, cheekX: 24, cheekY: -24, skin: 0x7fd4ff },
  color: 0x7fd4ff,
  drawBody() {
    const g = new Graphics()
      .moveTo(0, -96)
      .bezierCurveTo(14, -72, 40, -56, 40, -34)
      .bezierCurveTo(40, -12, 22, 0, 0, 0)
      .bezierCurveTo(-22, 0, -40, -12, -40, -34)
      .bezierCurveTo(-40, -56, -14, -72, 0, -96)
      .closePath()
      .fill(this.color)
      .stroke(outline());
    return wrap(shine(g, -18, -52));
  },
};

const mochi: Character = {
  id: "mochi",
  name: "Mochi",
  tagline: "A squishy rice cake. Will eat anything, including your cursor.",
  height: 70,
  mouth: { x: 0, y: -20 },
  belly: { x: 14, y: -14 },
  face: { eyesY: -36, eyeSpacing: 15, mouthY: -20, cheekX: 28, cheekY: -26, skin: 0xffe3ec },
  color: 0xffe3ec,
  drawBody() {
    const g = new Graphics()
      .moveTo(-48, -6)
      .bezierCurveTo(-52, -40, -30, -70, 0, -70)
      .bezierCurveTo(30, -70, 52, -40, 48, -6)
      .bezierCurveTo(46, 1, 30, 0, 0, 0)
      .bezierCurveTo(-30, 0, -46, 1, -48, -6)
      .closePath()
      .fill(this.color)
      .stroke(outline(0xd9849f))
      // A little leaf on top, like a sakura mochi.
      .moveTo(4, -70)
      .quadraticCurveTo(16, -86, 28, -78)
      .quadraticCurveTo(18, -66, 4, -70)
      .fill(0x8fd18b)
      .stroke({ width: 2, color: 0x4f9a52, join: "round" });
    return wrap(shine(g, -26, -44, 0.8));
  },
};

const cloud: Character = {
  id: "cloud",
  name: "Nimbus",
  tagline: "A tiny rain cloud. Literally made of water vapour, very judgmental.",
  height: 76,
  mouth: { x: 0, y: -22 },
  belly: { x: 16, y: -16 },
  face: { eyesY: -38, eyeSpacing: 14, mouthY: -22, cheekX: 28, cheekY: -27, skin: 0xf7fbff },
  color: 0xf7fbff,
  drawBody() {
    const puffs: [number, number, number][] = [
      [-30, -22, 22],
      [30, -22, 22],
      [-14, -48, 24],
      [16, -52, 24],
      [0, -26, 28],
    ];
    const g = new Graphics();
    for (const [x, y, r] of puffs) g.circle(x, y, r);
    g.fill(this.color).stroke(outline(0x9cb7d6));
    // Paint over the inner outlines so only the silhouette stays.
    for (const [x, y, r] of puffs) g.circle(x, y, r - 1.5);
    g.fill(this.color);
    return wrap(shine(g, -22, -50, 0.7));
  },
};

const boba: Character = {
  id: "boba",
  name: "Boba",
  tagline: "A bubble tea with opinions about your hydration. Straw included.",
  height: 100,
  mouth: { x: 0, y: -30 },
  belly: { x: 12, y: -14 },
  face: { eyesY: -48, eyeSpacing: 13, mouthY: -30, cheekX: 24, cheekY: -36, skin: 0xe9c9a5 },
  color: 0xe9c9a5,
  drawBody() {
    const g = new Graphics()
      // Straw, behind the lid.
      .roundRect(8, -100, 8, 30, 3)
      .fill(0xff8fb1)
      .stroke({ width: 2, color: 0xc9567c })
      // Cup.
      .poly([-34, -72, 34, -72, 27, 0, -27, 0])
      .fill(this.color)
      .stroke(outline(0xa77b55))
      // Lid.
      .roundRect(-38, -78, 76, 9, 4)
      .fill({ color: PALETTE.glass, alpha: 0.95 })
      .stroke({ width: 2.5, color: 0xa77b55 });
    // Tapioca pearls at the bottom.
    for (const [x, y] of [
      [-17, -7],
      [-6, -9],
      [5, -7],
      [16, -8],
      [-11, -16],
      [11, -15],
    ]) {
      g.circle(x, y, 4.5).fill(0x4a2f24);
    }
    return wrap(shine(g, -22, -42, 0.7));
  },
};

const frog: Character = {
  id: "frog",
  name: "Ribbit",
  tagline: "A pond frog. Its tongue is extremely good at catching cursors.",
  height: 74,
  mouth: { x: 0, y: -24 },
  belly: { x: 14, y: -14 },
  face: { eyesY: -56, eyeSpacing: 18, mouthY: -24, cheekX: 30, cheekY: -30, skin: 0x9be27d },
  color: 0x9be27d,
  drawBody() {
    const g = new Graphics()
      // Eye bumps on top of the head.
      .circle(-18, -56, 14)
      .circle(18, -56, 14)
      .fill(this.color)
      .stroke(outline(0x4f9a52))
      .ellipse(0, -30, 44, 32)
      .fill(this.color)
      .stroke(outline(0x4f9a52))
      // Fill over the bumps' lower outlines.
      .circle(-18, -56, 12.5)
      .circle(18, -56, 12.5)
      .fill(this.color)
      // Pale belly.
      .ellipse(0, -14, 26, 13)
      .fill({ color: 0xe8f9c8, alpha: 0.9 })
      // White sclera behind the eyes.
      .circle(-18, -56, 9)
      .circle(18, -56, 9)
      .fill(0xffffff);
    return wrap(shine(g, -28, -36, 0.7));
  },
};

const elf: Character = {
  id: "elf",
  name: "Lumi",
  tagline: "A sleepy elf mage who has lived a thousand years. Still forgets to drink water.",
  height: 104,
  mouth: { x: 0, y: -50 },
  belly: { x: 6, y: -16 },
  face: { eyesY: -62, eyeSpacing: 14, mouthY: -50, cheekX: 22, cheekY: -54, skin: 0xfff1e6 },
  color: 0xd9d2f2,
  drawBody() {
    const hair = 0xd9d2f2;
    const hairLine = 0x9a8fc4;
    const skin = this.face.skin;
    const g = new Graphics()
      // Twin tails, behind everything.
      .moveTo(-30, -92)
      .bezierCurveTo(-58, -88, -60, -40, -46, -18)
      .bezierCurveTo(-40, -30, -38, -60, -26, -80)
      .closePath()
      .moveTo(30, -92)
      .bezierCurveTo(58, -88, 60, -40, 46, -18)
      .bezierCurveTo(40, -30, 38, -60, 26, -80)
      .closePath()
      .fill(hair)
      .stroke({ width: 2.5, color: hairLine, join: "round" })
      // Robe: white with a teal trim and a gold clasp.
      .moveTo(-24, -34)
      .lineTo(24, -34)
      .lineTo(30, 0)
      .lineTo(-30, 0)
      .closePath()
      .fill(0xfbfbff)
      .stroke({ width: 2.5, color: 0x8d97b5, join: "round" })
      .moveTo(0, -34)
      .lineTo(0, 0)
      .stroke({ width: 4, color: 0x4fb3a9 })
      .circle(0, -28, 3)
      .fill(0xe2b04a)
      // Pointy ears.
      .poly([-34, -64, -58, -74, -36, -54])
      .poly([34, -64, 58, -74, 36, -54])
      .fill(skin)
      .stroke({ width: 2, color: 0xd9a58f, join: "round" })
      // Big chibi head.
      .ellipse(0, -62, 36, 32)
      .fill(skin)
      .stroke({ width: 2.5, color: 0xd9a58f })
      // Bangs.
      .moveTo(-37, -60)
      .bezierCurveTo(-40, -100, 40, -100, 37, -60)
      .lineTo(28, -72)
      .lineTo(18, -66)
      .lineTo(8, -76)
      .lineTo(-4, -68)
      .lineTo(-14, -76)
      .lineTo(-24, -68)
      .lineTo(-30, -74)
      .closePath()
      .fill(hair)
      .stroke({ width: 2.5, color: hairLine, join: "round" })
      // Hair ties.
      .circle(-30, -88, 3.5)
      .circle(30, -88, 3.5)
      .fill(0x4fb3a9)
      // A warm mug held in both hands.
      .roundRect(-12, -26, 18, 16, 4)
      .fill(0xffffff)
      .stroke({ width: 2, color: 0x8d97b5 })
      .circle(10, -18, 4)
      .stroke({ width: 2, color: 0x8d97b5 })
      .circle(-12, -16, 4)
      .circle(6, -14, 4)
      .fill(skin);
    return wrap(g);
  },
};

export const CHARACTERS: readonly Character[] = [droplet, mochi, cloud, boba, frog, elf];

export function characterById(id: string): Character {
  return CHARACTERS.find((character) => character.id === id) ?? droplet;
}

function wrap(...parts: Graphics[]): Container {
  const body = new Container();
  body.addChild(...parts);
  return body;
}

/** The glass of water the pet holds out during a reminder. */
export function createGlass(): Graphics {
  return new Graphics()
    .poly([-13, -36, 13, -36, 10, 0, -10, 0])
    .fill({ color: PALETTE.glass, alpha: 0.9 })
    .poly([-11.5, -24, 11.5, -24, 10, 0, -10, 0])
    .fill(PALETTE.water)
    .poly([-13, -36, 13, -36, 10, 0, -10, 0])
    .stroke({ width: 2, color: PALETTE.outline, join: "round" })
    .ellipse(-6, -14, 1.5, 6)
    .fill({ color: PALETTE.shine, alpha: 0.8 });
}

/** A tiny mouse pointer, shown inside the pet after it swallows the cursor. */
export function createSwallowedCursor(): Graphics {
  return new Graphics()
    .poly([0, 0, 0, 14, 3.5, 10.5, 6, 16, 8, 15, 5.5, 9.5, 10, 9.5])
    .fill({ color: 0xffffff, alpha: 0.9 })
    .stroke({ width: 1.5, color: PALETTE.ink, join: "round", alpha: 0.8 });
}
