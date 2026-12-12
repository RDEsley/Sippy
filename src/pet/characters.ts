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

/** Draws a four-pointed sparkle, used for Lumi's crystal and hair clip. */
function sparkle(g: Graphics, x: number, y: number, r: number): Graphics {
  return g.poly([
    x,
    y - r,
    x + r * 0.3,
    y - r * 0.3,
    x + r,
    y,
    x + r * 0.3,
    y + r * 0.3,
    x,
    y + r,
    x - r * 0.3,
    y + r * 0.3,
    x - r,
    y,
    x - r * 0.3,
    y - r * 0.3,
  ]);
}

const elf: Character = {
  id: "elf",
  name: "Lumi",
  tagline: "A sleepy elf mage who has lived a thousand years. Still forgets to drink water.",
  height: 112,
  mouth: { x: 0, y: -50 },
  belly: { x: 6, y: -18 },
  face: { eyesY: -62, eyeSpacing: 14, mouthY: -50, cheekX: 21, cheekY: -54, skin: 0xfff1e6 },
  color: 0xe4def7,
  drawBody() {
    const hair = 0xeeeaff;
    const hairShade = 0xc9c0ec;
    const hairLine = 0x8f84bd;
    const skinLine = 0xd9a58f;
    const robeLine = 0x8d97b5;
    const teal = 0x3fb6a8;
    const gold = 0xf2c14e;
    const skin = this.face.skin;
    const g = new Graphics();

    // Staff, held at her side, with a glowing water crystal.
    g.moveTo(42, -2)
      .lineTo(46, -94)
      .stroke({ width: 5, color: 0x8a5a3b, cap: "round" })
      .moveTo(42, -2)
      .lineTo(46, -94)
      .stroke({ width: 2, color: 0xb98157, cap: "round" })
      .circle(46, -106, 14)
      .fill({ color: 0x7fd4ff, alpha: 0.25 });
    sparkle(g, 46, -106, 10).fill(0xa8e6ff).stroke({ width: 2, color: 0x3a8fd0, join: "round" });
    g.moveTo(38, -96).quadraticCurveTo(46, -90, 54, -96).stroke({ width: 3, color: gold, cap: "round" });

    // Long hair flowing behind her, in a shade darker than the front.
    g.moveTo(-30, -84)
      .bezierCurveTo(-60, -70, -54, -30, -46, -4)
      .quadraticCurveTo(-38, -10, -34, -4)
      .quadraticCurveTo(-30, -30, -24, -60)
      .closePath()
      .moveTo(30, -84)
      .bezierCurveTo(60, -70, 54, -30, 46, -4)
      .quadraticCurveTo(38, -10, 34, -4)
      .quadraticCurveTo(30, -30, 24, -60)
      .closePath()
      .fill(hairShade)
      .stroke({ width: 2.5, color: hairLine, join: "round" });

    // Robe: a flared white dress with a wavy hem and gold trim.
    g.moveTo(-18, -38)
      .lineTo(18, -38)
      .bezierCurveTo(24, -24, 30, -12, 32, -2)
      .quadraticCurveTo(24, 2, 16, -2)
      .quadraticCurveTo(8, 2, 0, -2)
      .quadraticCurveTo(-8, 2, -16, -2)
      .quadraticCurveTo(-24, 2, -32, -2)
      .bezierCurveTo(-30, -12, -24, -24, -18, -38)
      .closePath()
      .fill(0xfbfbff)
      .stroke({ width: 2.5, color: robeLine, join: "round" })
      .moveTo(-29, -6)
      .quadraticCurveTo(0, -1, 29, -6)
      .stroke({ width: 2, color: gold })
      // Teal capelet over the shoulders, with a gold clasp.
      .moveTo(-22, -40)
      .quadraticCurveTo(0, -46, 22, -40)
      .quadraticCurveTo(26, -28, 16, -24)
      .quadraticCurveTo(0, -30, -16, -24)
      .quadraticCurveTo(-26, -28, -22, -40)
      .closePath()
      .fill(teal)
      .stroke({ width: 2, color: 0x23786e, join: "round" })
      .circle(0, -32, 3.5)
      .fill(gold)
      .stroke({ width: 1.5, color: 0xb4862a })
      // Hands: one resting, one on the staff.
      .circle(-14, -18, 4.5)
      .circle(41, -40, 4.5)
      .fill(skin)
      .stroke({ width: 1.5, color: skinLine });

    // Long elf ears, pointing up and out.
    g.poly([-30, -68, -66, -86, -32, -54])
      .poly([30, -68, 66, -86, 32, -54])
      .fill(skin)
      .stroke({ width: 2, color: skinLine, join: "round" })
      .moveTo(-34, -64)
      .lineTo(-56, -80)
      .moveTo(34, -64)
      .lineTo(56, -80)
      .stroke({ width: 1.5, color: 0xf2b8a6, cap: "round" })
      // Tiny gold earrings.
      .circle(-36, -54, 2.5)
      .circle(36, -54, 2.5)
      .fill(gold);

    // Big chibi head.
    g.ellipse(0, -62, 34, 30).fill(skin).stroke({ width: 2.5, color: skinLine });

    // Front hair: soft bangs plus two side locks framing the face.
    g.moveTo(-35, -60)
      .bezierCurveTo(-40, -104, 40, -104, 35, -60)
      .quadraticCurveTo(30, -72, 24, -72)
      .quadraticCurveTo(18, -82, 10, -76)
      .quadraticCurveTo(2, -86, -6, -76)
      .quadraticCurveTo(-14, -84, -20, -72)
      .quadraticCurveTo(-28, -74, -35, -60)
      .closePath()
      .moveTo(-34, -66)
      .quadraticCurveTo(-40, -46, -30, -34)
      .quadraticCurveTo(-28, -48, -26, -62)
      .closePath()
      .moveTo(34, -66)
      .quadraticCurveTo(40, -46, 30, -34)
      .quadraticCurveTo(28, -48, 26, -62)
      .closePath()
      .fill(hair)
      .stroke({ width: 2.5, color: hairLine, join: "round" })
      // A single ahoge strand, because every mage has one.
      .moveTo(2, -92)
      .quadraticCurveTo(10, -108, 0, -112)
      .stroke({ width: 2.5, color: hairLine, cap: "round" });

    // Star hair clip.
    sparkle(g, -22, -84, 6).fill(gold).stroke({ width: 1.5, color: 0xb4862a, join: "round" });

    return wrap(shine(g, -16, -76, 0.45));
  },
};
export const CHARACTERS: readonly Character[] = [droplet, mochi, cloud, boba, elf];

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
