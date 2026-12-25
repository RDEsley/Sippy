/**
 * Burg's things: his two pistols, his burgers (one for lunch, one as big as a
 * bus), the tins he practises on and the shadows he chases away.
 */
import { Container, Graphics } from "pixi.js";

export const GEAR = {
  line: 0x3a2c36,
  red: 0xe4574f,
  redShade: 0xc23f40,
  seam: 0xc94543,
  grey: 0xb9bdc9,
  greyShade: 0x9499a9,
  greyLight: 0xd9dce5,
  leather: 0x8a5532,
  leatherDark: 0x5f3820,
  pants: 0x3d4054,
  pantsLight: 0x565a72,
  belt: 0x6b4128,
  beltDark: 0x2e2024,
  brass: 0xe8b84a,
  skin: 0xf3c9a5,
  glove: 0x77718a,
  gloveDark: 0x575169,
  steel: 0xc9cfdd,
  grip: 0x4a3a34,
} as const;

/** The light of his shots. */
export const GOLD = [0xffc94d, 0xfff0b8, 0xffffff] as const;

export const pen = (width = 3, color: number = GEAR.line) => ({ width, color, join: "round", cap: "round" }) as const;

/** A pistol in a hand at (0, `y`), its barrel pointing down. `side`: which hand. */
export function drawPistol(g: Graphics, side: number, y = 0): Graphics {
  return g
    .roundRect(side > 0 ? -3 : -6, y - 4, 9, 8, 2)
    .fill(GEAR.grip)
    .stroke(pen(2.2))
    .roundRect(side * 8 - 5, y - 7, 10, 30, 3)
    .fill(GEAR.steel)
    .stroke(pen(2.6))
    .rect(side * 8 - 4, y + 13, 8, 4)
    .fill(GEAR.red)
    .moveTo(side * 10, y - 3)
    .lineTo(side * 10, y + 9)
    .stroke({ width: 1.8, color: 0xffffff, alpha: 0.8, cap: "round" });
}

/** The light at the end of a barrel. */
export function drawFlash(size: number): Graphics {
  return new Graphics()
    .star(0, 0, 8, size, size * 0.42)
    .fill(GOLD[0])
    .star(0, 0, 8, size * 0.55, size * 0.24)
    .fill(0xfffbe6);
}

// --- Burgers -------------------------------------------------------------------

const BUN = 0xf0b05a;
const BUN_LOW = 0xe9a44c;
const MEAT = 0x7a4630;
const CHEESE = 0xffd04a;
const LETTUCE = 0x86c950;
const TOMATO = 0xe0483f;
const SEEDS = 0xfff1cf;

/** How far in from the left each bite goes. The last one takes the rest. */
const BITES = [-20, -7, 3] as const;

/** Lunch, about 34 wide around (0, 0), with some bites taken from its left. */
export function drawBurger(bites = 0): Container {
  const view = new Container();
  if (bites >= BITES.length) return view;
  const g = new Graphics()
    .roundRect(-15, 5, 30, 7, 4)
    .fill(BUN_LOW)
    .stroke(pen(2.4))
    .roundRect(-16, 0, 32, 6, 3)
    .fill(MEAT)
    .stroke(pen(2.2))
    .poly([-14, -1, 14, -1, 9, 3, 5, -0.5, -4, 4, -9, 0])
    .fill(CHEESE)
    .moveTo(-17, -2)
    .quadraticCurveTo(-13, 3, -9, -1)
    .quadraticCurveTo(-4, 3, 0, -1)
    .quadraticCurveTo(5, 3, 9, -1)
    .quadraticCurveTo(13, 3, 17, -2)
    .lineTo(15, -5)
    .lineTo(-15, -5)
    .closePath()
    .fill(LETTUCE)
    .stroke(pen(1.8))
    .moveTo(-15.5, -4)
    .bezierCurveTo(-15, -18, 15, -18, 15.5, -4)
    .closePath()
    .fill(BUN)
    .stroke(pen(2.4));
  for (const [x, y] of [
    [-7, -9],
    [-1, -12],
    [6, -10],
    [2, -7.5],
  ])
    g.ellipse(x, y, 1.5, 1).fill(SEEDS);
  view.addChild(g);
  if (!bites) return view;

  // Teeth marks: a scalloped edge, with nothing left of it.
  const edge: number[] = [];
  for (let y = -20; y <= 15; y += 1) edge.push(BITES[bites] + Math.abs(Math.sin((y / 7) * Math.PI)) * 3, y);
  const left = new Graphics().poly([...edge, 30, 15, 30, -20]).fill(0xffffff);
  const marks = new Graphics();
  for (let i = 0; i < edge.length; i += 2) {
    if (i) marks.lineTo(edge[i], edge[i + 1]);
    else marks.moveTo(edge[i], edge[i + 1]);
  }
  marks.stroke(pen(3));
  // Only where there's burger to bite.
  const inside = new Graphics().roundRect(-17, -15.5, 34, 28.5, 7).fill(0xffffff);
  g.mask = left;
  marks.mask = inside;
  view.addChild(left, marks, inside);
  return view;
}

/** What the big one is made of, from the floor up. */
export const LAYERS = ["heel", "lettuce", "patty", "cheese", "tomato", "patty", "cheese", "crown"] as const;
export type Layer = (typeof LAYERS)[number];

/** How much of the pile's height each layer adds, for one `size` wide. */
export const LAYER_HEIGHT: Readonly<Record<Layer, number>> = {
  heel: 0.13,
  lettuce: 0.05,
  patty: 0.115,
  cheese: 0.035,
  tomato: 0.065,
  crown: 0.34,
};

/** One layer of the big burger, lying on (0, 0). */
export function drawLayer(layer: Layer, size: number): Graphics {
  const g = new Graphics();
  const line = pen(Math.max(3, size * 0.018));
  const [w, h] = [size / 2, size * LAYER_HEIGHT[layer]];
  const shine = { width: size * 0.016, color: 0xffffff, alpha: 0.45, cap: "round" } as const;
  switch (layer) {
    case "heel":
      return g
        .roundRect(-w * 0.94, -h, w * 1.88, h, h * 0.5)
        .fill(BUN_LOW)
        .stroke(line)
        .moveTo(-w * 0.78, -h * 0.68)
        .lineTo(-w * 0.45, -h * 0.68)
        .stroke(shine);
    case "patty":
      g.roundRect(-w * 0.98, -h, w * 1.96, h, h * 0.45)
        .fill(MEAT)
        .stroke(line);
      for (const x of [-0.7, -0.35, 0.02, 0.4, 0.74])
        g.ellipse(x * w, -h * (0.4 + Math.abs(x) * 0.25), size * 0.016, size * 0.009).fill(0x5b3122);
      return g;
    case "tomato":
      for (const x of [-0.5, 0.5])
        g.roundRect(x * w - w * 0.46, -h, w * 0.92, h, h * 0.45)
          .fill(TOMATO)
          .stroke(line)
          .moveTo(x * w - w * 0.3, -h * 0.62)
          .lineTo(x * w + w * 0.05, -h * 0.62)
          .stroke(shine);
      return g;
    case "cheese":
      return g
        .poly([-w, -h, w, -h, w * 0.7, h * 1.1, w * 0.38, 0, -w * 0.1, h * 1.6, -w * 0.5, 0, -w * 0.72, h * 0.8])
        .fill(CHEESE)
        .stroke(line);
    case "lettuce": {
      g.moveTo(-w * 1.05, -h);
      for (let i = 0; i < 7; i++) {
        const from = -w * 1.05 + (i * w * 2.1) / 7;
        g.quadraticCurveTo(from + w * 0.15, h * (i % 2 ? 1.1 : 0.7), from + w * 0.3, -h * 0.4);
      }
      return g.lineTo(w, -h).closePath().fill(LETTUCE).stroke(line);
    }
    case "crown": {
      g.moveTo(-w * 0.97, -h * 0.08)
        .bezierCurveTo(-w * 0.95, -h * 1.3, w * 0.95, -h * 1.3, w * 0.97, -h * 0.08)
        .quadraticCurveTo(w * 0.95, 0, w * 0.85, 0)
        .lineTo(-w * 0.85, 0)
        .quadraticCurveTo(-w * 0.95, 0, -w * 0.97, -h * 0.08)
        .closePath()
        .fill(BUN)
        .stroke(line);
      for (const [x, y] of [
        [-0.5, 0.5],
        [-0.2, 0.74],
        [0.12, 0.56],
        [0.4, 0.68],
        [0.62, 0.36],
        [-0.3, 0.3],
      ])
        g.ellipse(x * w, -h * y, size * 0.026, size * 0.016).fill(SEEDS);
      return g
        .moveTo(-w * 0.78, -h * 0.46)
        .quadraticCurveTo(-w * 0.66, -h * 0.74, -w * 0.45, -h * 0.84)
        .stroke(shine);
    }
  }
}

/** The whole pile, for whoever just wants a big burger standing on (0, 0). */
export function drawBigBurger(size: number): Container {
  const view = new Container();
  let y = 0;
  for (const layer of LAYERS) {
    const part = drawLayer(layer, size);
    part.y = y;
    view.addChild(part);
    y -= size * LAYER_HEIGHT[layer];
  }
  return view;
}

/** Round slice of pickle, his ammunition when it isn't a serious matter. */
export function drawPickle(radius: number): Graphics {
  const g = new Graphics()
    .circle(0, 0, radius)
    .fill(0x6fa83a)
    .stroke({ width: Math.max(2, radius * 0.14), color: 0x37591c })
    .circle(0, 0, radius * 0.7)
    .fill(0xb5d96b);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    g.ellipse(Math.cos(a) * radius * 0.36, Math.sin(a) * radius * 0.36, radius * 0.1, radius * 0.1).fill(0xeaf5c0);
  }
  return g;
}

// --- Targets ---------------------------------------------------------------------

/** A tin, around its middle. */
export function drawTin(color: number): Graphics {
  return new Graphics()
    .roundRect(-10, -14, 20, 28, 4)
    .fill(color)
    .stroke(pen(2.4))
    .rect(-8.8, -4, 17.6, 7)
    .fill(0xffffff)
    .moveTo(-5, -9.5)
    .lineTo(3, -9.5)
    .stroke({ width: 1.8, color: 0xffffff, alpha: 0.6, cap: "round" });
}

export const CRATE = { width: 112, height: 44 } as const;

/** A wooden crate, standing on (0, 0). */
export function drawCrate(): Graphics {
  const { width, height } = CRATE;
  return new Graphics()
    .roundRect(-width / 2, -height, width, height, 4)
    .fill(0xc08a55)
    .stroke(pen())
    .moveTo(-width / 2, -height / 2)
    .lineTo(width / 2, -height / 2)
    .stroke(pen(2))
    .moveTo(-width / 2 + 10, -height + 10)
    .lineTo(-width / 2 + 34, -height + 10)
    .moveTo(width / 2 - 36, -11)
    .lineTo(width / 2 - 12, -11)
    .stroke({ width: 2, color: 0x8f6238, cap: "round" });
}

/** A living shadow, around its middle. All bark. */
export function drawShade(size = 1): Graphics {
  const s = size;
  const g = new Graphics()
    .moveTo(-22 * s, 20 * s)
    .bezierCurveTo(-26 * s, -30 * s, 26 * s, -30 * s, 22 * s, 20 * s)
    .quadraticCurveTo(14 * s, 12 * s, 8 * s, 20 * s)
    .quadraticCurveTo(0, 12 * s, -8 * s, 20 * s)
    .quadraticCurveTo(-14 * s, 12 * s, -22 * s, 20 * s)
    .closePath()
    .fill(0x4b3b78)
    .stroke({ width: 2.5, color: 0x9a86d8, join: "round" });
  for (const k of [-1, 1]) g.poly([k * 3 * s, -2 * s, k * 12 * s, -8 * s, k * 11 * s, s]).fill(0xffe27a);
  return g;
}

/** A paper bag from his favourite place, standing on (0, 0). */
export function drawBag(): Graphics {
  return new Graphics()
    .poly([-13, -30, -8, -33, -3, -30, 3, -33, 8, -30, 13, -33, 11, 0, -11, 0])
    .fill(0xe0b27a)
    .stroke(pen(2.4))
    .circle(0, -14, 5)
    .fill(GEAR.red);
}
