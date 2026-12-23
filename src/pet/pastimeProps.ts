/** The props of the pets' hobbies in pastimes.ts, each drawn around the point it stands on or hangs from. */
import { Container, Graphics } from "pixi.js";

import { PALETTE } from "./palette";

const INK = PALETTE.ink;
const line = (width: number, color: number = INK) => ({ width, color, cap: "round", join: "round" }) as const;

/** A plant in a clay pot, `grown` from a bare pot (0) to a flower in bloom (1). */
export function drawPlant(g: Graphics, grown: number): Graphics {
  g.clear();
  const tall = 60 * grown;
  const top = -30 - tall;
  if (grown > 0.02) {
    g.moveTo(0, -28)
      .quadraticCurveTo(6 * grown, -28 - tall / 2, 0, top)
      .stroke(line(6, 0x2f7a4a))
      .moveTo(0, -28)
      .quadraticCurveTo(6 * grown, -28 - tall / 2, 0, top)
      .stroke(line(3, 0x6fce7f));
    for (const [side, at] of [
      [1, 0.3],
      [-1, 0.55],
    ]) {
      const size = Math.min(1, Math.max(0, (grown - at * 0.7) * 3));
      if (size === 0) continue;
      const y = -30 - tall * at;
      g.moveTo(2, y)
        .quadraticCurveTo(side * 12 * size, y - 15 * size, side * 25 * size, y - 7 * size)
        .quadraticCurveTo(side * 13 * size, y + 5 * size, 2, y)
        .fill(0x7ed98b)
        .stroke(line(2, 0x2f7a4a));
    }
  }
  const bloom = Math.max(0, (grown - 0.7) / 0.3);
  if (bloom > 0) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.circle(Math.cos(a) * 11 * bloom, top + Math.sin(a) * 11 * bloom, 7.5 * bloom)
        .fill(0xff9fb8)
        .stroke(line(2, 0xb8506e));
    }
    g.circle(0, top, 7.5 * bloom)
      .fill(0xffd35c)
      .stroke(line(2, 0xb07a1e));
  }
  return g
    .poly([-19, -26, 19, -26, 14, 0, -14, 0])
    .fill(0xe08a5b)
    .stroke(line(2.5, 0x7c3f22))
    .roundRect(-23, -34, 46, 10, 4)
    .fill(0xf0a273)
    .stroke(line(2.5, 0x7c3f22));
}

/** A rice dumpling, `color`ed like the ones on a dango skewer. */
export function drawDango(color: number, edge: number): Graphics {
  return new Graphics()
    .circle(0, 0, 12)
    .fill(color)
    .stroke(line(2.2, edge))
    .ellipse(-4, -5, 4, 2.4)
    .fill({ color: 0xffffff, alpha: 0.85 });
}

/** Little clouds in the shape of something: where their puffs go. */
const CLOUD_SHAPES = {
  heart: [
    [-11, -9, 11],
    [11, -9, 11],
    [-8, 2, 11],
    [8, 2, 11],
    [0, 11, 9],
    [0, 20, 4],
    [0, -2, 9],
  ],
  fish: [
    [-12, 0, 10],
    [0, -2, 13],
    [11, 0, 11],
    [-25, -9, 7],
    [-25, 9, 7],
    [-20, 0, 6],
  ],
  star: [
    [0, 0, 13],
    [0, -19, 6.5],
    [18, -6, 6.5],
    [11, 15, 6.5],
    [-11, 15, 6.5],
    [-18, -6, 6.5],
    [0, -11, 8],
    [10, -3, 8],
    [-10, -3, 8],
    [7, 9, 8],
    [-7, 9, 8],
  ],
} as const;
export type CloudShape = keyof typeof CLOUD_SHAPES;

export function drawCloudShape(shape: CloudShape): Graphics {
  const g = new Graphics();
  const puffs = CLOUD_SHAPES[shape];
  for (const [x, y, r] of puffs) g.circle(x, y, r + 2.4).fill(0x7f9cc4);
  for (const [x, y, r] of puffs) g.circle(x, y, r).fill(0xdcebfa);
  for (const [x, y, r] of puffs) g.circle(x - 1, y - 2, r * 0.84).fill(0xffffff);
  if (shape === "fish") g.circle(12, -4, 2.2).fill(INK);
  return g;
}

/** A snowman with a carrot nose. */
export function drawSnowman(): Graphics {
  const edge = 0x7f9cc4;
  const g = new Graphics();
  g.moveTo(-15, -42)
    .lineTo(-34, -56)
    .moveTo(-27, -51)
    .lineTo(-29, -60)
    .moveTo(15, -42)
    .lineTo(34, -54)
    .moveTo(27, -50)
    .lineTo(34, -46)
    .stroke(line(3, 0x7a5236));
  g.ellipse(0, -17, 24, 18).fill(0xffffff).stroke(line(2.5, edge));
  g.circle(0, -43, 16.5).fill(0xffffff).stroke(line(2.5, edge));
  g.circle(0, -67, 13.5).fill(0xffffff).stroke(line(2.5, edge));
  g.ellipse(6, -13, 13, 9).fill({ color: 0xdcebfa, alpha: 0.8 });
  g.circle(-5, -70, 2).circle(5, -70, 2).fill(INK);
  g.poly([0, -67, 13, -63.5, 0, -62.5]).fill(0xff9a4a).stroke(line(1.4, 0xa8551a));
  g.circle(0, -48, 2).circle(0, -39, 2).fill(INK);
  return g.roundRect(-13, -57, 26, 6, 3).fill(0x45b4f0).roundRect(5, -55, 6, 15, 3).fill(0x2a8fcf);
}

/** One of the tiny frogs in Ribbit's choir. */
export function drawTinyFrog(color: number): Graphics {
  const edge = 0x35663f;
  return new Graphics()
    .circle(-7, -20, 5.5)
    .circle(7, -20, 5.5)
    .fill(color)
    .stroke(line(2, edge))
    .ellipse(0, -10, 15, 11)
    .fill(color)
    .stroke(line(2, edge))
    .ellipse(0, -5, 9, 5)
    .fill({ color: 0xf2f8d8, alpha: 0.9 })
    .circle(-7, -20.5, 2.6)
    .circle(7, -20.5, 2.6)
    .fill(INK)
    .circle(-7.8, -21.4, 0.9)
    .circle(6.2, -21.4, 0.9)
    .fill(0xffffff)
    .moveTo(-5, -11.5)
    .quadraticCurveTo(0, -8, 5, -11.5)
    .stroke(line(1.6, edge));
}

/** A big leaf held up as an umbrella: the bottom of its stem is at (0, 0). */
export function drawLeafUmbrella(): Graphics {
  const edge = 0x2f7a4a;
  return new Graphics()
    .moveTo(0, 0)
    .quadraticCurveTo(7, -45, -12, -84)
    .stroke(line(7, edge))
    .moveTo(0, 0)
    .quadraticCurveTo(7, -45, -12, -84)
    .stroke(line(3.6, 0x86cf7c))
    .moveTo(-82, -70)
    .bezierCurveTo(-68, -112, 36, -118, 56, -70)
    .quadraticCurveTo(38, -80, 22, -71)
    .quadraticCurveTo(4, -83, -13, -73)
    .quadraticCurveTo(-32, -84, -48, -72)
    .quadraticCurveTo(-64, -80, -82, -70)
    .fill(0x74c878)
    .stroke(line(2.8, edge))
    .moveTo(-12, -104)
    .quadraticCurveTo(-40, -98, -58, -80)
    .moveTo(-12, -104)
    .quadraticCurveTo(-14, -90, -13, -80)
    .moveTo(-12, -104)
    .quadraticCurveTo(18, -98, 34, -80)
    .stroke(line(2, 0x4fa35c));
}

/** A round hole in the ice, with dark water in it. */
export function drawIceHole(): Graphics {
  return new Graphics()
    .ellipse(0, 0, 40, 9)
    .fill(0xe6f6ff)
    .stroke(line(2.4, 0x7fb3d9))
    .ellipse(0, 0, 25, 5)
    .fill(0x2a6f9f)
    .stroke(line(1.6, 0x1d4e75))
    .moveTo(-31, 1)
    .lineTo(-36, 5)
    .moveTo(29, -3)
    .lineTo(36, -5)
    .stroke(line(1.6, 0x7fb3d9));
}

/** What bites at the ice hole, around its middle. */
export function drawCatch(what: "fish" | "boot"): Graphics {
  if (what === "boot")
    return new Graphics()
      .moveTo(-9, -17)
      .lineTo(7, -17)
      .lineTo(7, 3)
      .quadraticCurveTo(20, 4, 20, 14)
      .lineTo(-9, 14)
      .closePath()
      .fill(0x9a6b45)
      .stroke(line(2.4, 0x4d3220))
      .roundRect(-11, 12, 33, 5, 2)
      .fill(0x4d3220)
      .roundRect(-11, -20, 20, 6, 3)
      .fill(0xc08c5e)
      .stroke(line(2, 0x4d3220));
  return new Graphics()
    .poly([-12, 0, -25, -10, -21, 0, -25, 10])
    .fill(0x5fb0e6)
    .stroke(line(2.2, 0x235b86))
    .ellipse(0, 0, 17, 10)
    .fill(0x7cc6f2)
    .stroke(line(2.2, 0x235b86))
    .ellipse(1, 4, 12, 4)
    .fill({ color: 0xe8f7ff, alpha: 0.9 })
    .circle(9, -2, 2.2)
    .fill(INK)
    .moveTo(2, -5)
    .quadraticCurveTo(-1, 0, 2, 4)
    .stroke(line(1.5, 0x235b86));
}

/** A cauldron. What's in it is drawn apart, to change its color: see {@link drawBrew}. */
export function drawCauldron(): { view: Container; brew: Graphics } {
  const view = new Container();
  const iron = 0x3f4358;
  const pot = new Graphics()
    .ellipse(-18, -3, 5, 5)
    .ellipse(18, -3, 5, 5)
    .fill(iron)
    .stroke(line(2.2))
    .moveTo(-30, -42)
    .bezierCurveTo(-46, -4, -20, 0, 0, 0)
    .bezierCurveTo(20, 0, 46, -4, 30, -42)
    .closePath()
    .fill(iron)
    .stroke(line(2.6))
    .moveTo(-28, -26)
    .quadraticCurveTo(-31, -14, -22, -8)
    .stroke(line(3.4, 0x7a809c));
  const rim = new Graphics().ellipse(0, -43, 34, 9).fill(0x565b75).stroke(line(2.6));
  const brew = new Graphics();
  view.addChild(pot, rim, brew);
  return { view, brew };
}

export function drawBrew(brew: Graphics, color: number): void {
  if (brew.destroyed) return;
  brew.clear().ellipse(0, -43, 27, 5.8).fill(color).ellipse(-9, -44.5, 8, 1.6).fill({ color: 0xffffff, alpha: 0.55 });
}

export type Treasure = "coin" | "key" | "button";

/** Something Gloop finds worth keeping, for a while. */
export function drawTreasure(what: Treasure): Graphics {
  const g = new Graphics();
  if (what === "coin")
    return g.circle(0, 0, 9.5).fill(0xffcf4d).stroke(line(2.2, 0x8d5f12)).circle(0, 0, 5).stroke(line(1.8, 0xc48b21));
  if (what === "key")
    return g
      .moveTo(0, 0)
      .lineTo(15, 0)
      .moveTo(10, 0)
      .lineTo(10, 6)
      .moveTo(15, 0)
      .lineTo(15, 6)
      .stroke(line(6, 0x565b75))
      .circle(-5, 0, 6)
      .stroke(line(6.4, 0x565b75))
      .moveTo(0, 0)
      .lineTo(15, 0)
      .moveTo(10, 0)
      .lineTo(10, 6)
      .moveTo(15, 0)
      .lineTo(15, 6)
      .stroke(line(2.6, 0xd5dbe8))
      .circle(-5, 0, 6)
      .stroke(line(2.8, 0xd5dbe8));
  g.circle(0, 0, 9).fill(0xff8d7a).stroke(line(2.2, 0x96392a));
  for (const x of [-2.8, 2.8]) for (const y of [-2.8, 2.8]) g.circle(x, y, 1.4);
  return g.fill(0x96392a);
}

export type JellyShape = "cube" | "star" | "heart";

/** Gloop as something else: a jelly shape about 70 px tall, with its calm face. */
export function drawJelly(shape: JellyShape, color: number, edge: number): Graphics {
  const g = new Graphics();
  if (shape === "cube") g.roundRect(-33, -64, 66, 64, 12);
  else if (shape === "star") {
    const points = Array.from({ length: 10 }, (_, i) => {
      const [a, r] = [(i / 10) * Math.PI * 2 - Math.PI / 2, i % 2 ? 26 : 44];
      return { x: Math.cos(a) * r, y: -36 + Math.sin(a) * r };
    });
    g.roundShape(points, 8);
  } else
    g.moveTo(0, 0)
      .bezierCurveTo(-60, -34, -42, -78, -16, -70)
      .quadraticCurveTo(-4, -67, 0, -55)
      .quadraticCurveTo(4, -67, 16, -70)
      .bezierCurveTo(42, -78, 60, -34, 0, 0);
  g.fill({ color, alpha: 0.9 }).stroke(line(3, edge));
  const shine = shape === "star" ? [0, -62] : shape === "heart" ? [-22, -57] : [-20, -52];
  g.ellipse(shine[0], shine[1], shape === "star" ? 4 : 7, 4).fill({ color: 0xffffff, alpha: 0.85 });
  // Two calm, narrow eyes and a small smile.
  return g
    .moveTo(-15, -34)
    .quadraticCurveTo(-10, -30, -5, -34)
    .moveTo(5, -34)
    .quadraticCurveTo(10, -30, 15, -34)
    .stroke(line(2.8))
    .moveTo(-4, -24)
    .quadraticCurveTo(0, -20.5, 4, -24)
    .stroke(line(2.2));
}

/** A small round bird facing right, its feet at (0, 0). The wing flaps on its own. */
export function drawBird(): { view: Container; wing: Graphics } {
  const edge = 0x274f7a;
  const view = new Container();
  const body = new Graphics()
    .poly([-10, -10, -24, -15, -22, -7])
    .fill(0x4f94cf)
    .stroke(line(2, edge))
    .moveTo(-3, -2)
    .lineTo(-3, 0)
    .moveTo(3, -2)
    .lineTo(3, 0)
    .stroke(line(2, 0xb8782a))
    .circle(0, -12, 11)
    .fill(0x6fb4ea)
    .stroke(line(2.2, edge))
    .ellipse(4, -8, 6, 5.5)
    .fill(0xffe9d0)
    .poly([10, -15, 18, -12, 10, -10])
    .fill(0xffb347)
    .stroke(line(1.6, 0x9a5f17))
    .circle(5, -15, 1.9)
    .fill(INK)
    .circle(4.4, -15.7, 0.7)
    .fill(0xffffff);
  const wing = new Graphics()
    .moveTo(3, 0)
    .quadraticCurveTo(-4, 9, -16, 3)
    .quadraticCurveTo(-8, -4, 3, 0)
    .fill(0x4f94cf)
    .stroke(line(1.8, edge));
  wing.position.set(-1, -13);
  view.addChild(body, wing);
  return { view, wing };
}

/** A butterfly seen from above: squeezing it sideways flaps it. */
export function drawButterfly(): Graphics {
  const edge = 0x4b3a8c;
  const g = new Graphics();
  for (const side of [-1, 1])
    g.moveTo(0, 1)
      .bezierCurveTo(side * 6, -16, side * 21, -14, side * 16, -2)
      .quadraticCurveTo(side * 12, 2, 0, 1)
      .fill(0xa98dff)
      .stroke(line(1.8, edge))
      .moveTo(0, 1)
      .bezierCurveTo(side * 16, 1, side * 14, 14, side * 7, 12)
      .quadraticCurveTo(side * 2, 9, 0, 1)
      .fill(0xffb3dc)
      .stroke(line(1.8, edge))
      .circle(side * 11, -6, 2)
      .fill(0xffffff);
  return g
    .moveTo(0, -5)
    .quadraticCurveTo(-3, -11, -6, -12)
    .moveTo(0, -5)
    .quadraticCurveTo(3, -11, 6, -12)
    .stroke(line(1.4, edge))
    .ellipse(0, 1, 2.2, 7)
    .fill(INK);
}

const AUTUMN = [
  [0xf28a3c, 0x8f431a],
  [0xe0553d, 0x7c261a],
  [0xf6bd4a, 0x94621a],
  [0xc7703a, 0x6d3516],
] as const;

/** An autumn leaf, around its middle. */
export function drawLeaf(tone: number): Graphics {
  const [color, edge] = AUTUMN[tone % AUTUMN.length];
  return new Graphics()
    .moveTo(-11, 0)
    .quadraticCurveTo(-2, -10, 11, 0)
    .quadraticCurveTo(-2, 10, -11, 0)
    .fill(color)
    .stroke(line(1.8, edge))
    .moveTo(-15, 1)
    .lineTo(5, 0)
    .stroke(line(1.6, edge));
}

/** A heap of autumn leaves, about 130 px wide and 44 tall. */
export function drawLeafPile(): Container {
  const pile = new Container();
  for (let row = 0; row < 4; row++) {
    const width = 58 - row * 14;
    const count = 9 - row * 2;
    for (let i = 0; i < count; i++) {
      const leaf = drawLeaf(i * 3 + row);
      leaf.position.set(-width + (i / (count - 1)) * width * 2, -6 - row * 11 - (i % 2) * 3);
      leaf.rotation = ((i * 37 + row * 53) % 100) / 32 - 1.5;
      leaf.scale.set(1.25);
      pile.addChild(leaf);
    }
  }
  return pile;
}
