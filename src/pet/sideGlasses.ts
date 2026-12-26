/**
 * What goes on the face, seen from the side: one lens, over the one eye that
 * shows, and an arm that ends under the hair. Drawn around that eye, looking
 * to the right, as big as the ones in accessories.ts and wardrobe.ts.
 */
import { Container, Graphics } from "pixi.js";

import { PALETTE } from "./palette";

const INK = PALETTE.ink;
const GOLD = 0xf2c14e;
const GOLD_LINE = 0xb4862a;
const ink = (width: number, color: number = INK) => ({ width, color, join: "round", cap: "round" }) as const;

/** From the lens to the hair. */
const arm = (g: Graphics, from: number, y: number, width: number, color: number): Graphics =>
  g
    .moveTo(from, y)
    .lineTo(-7, y + 0.2)
    .stroke(ink(width, color));
/** The bit that rests on the nose. */
const bridge = (g: Graphics, x: number, y: number, width: number, color: number): Graphics =>
  g
    .moveTo(x, y)
    .quadraticCurveTo(x + 1.4, y - 1.8, x + 2.4, y - 0.8)
    .stroke(ink(width, color));

function star(g: Graphics): Graphics {
  const points = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? 6.6 : 12.5;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    return [1.6 + Math.cos(a) * r * 0.74, Math.sin(a) * r];
  });
  return g.poly(points.flat());
}

/** `left`: it's his left side that shows. */
const SIDES: Readonly<Record<string, (g: Graphics, left: boolean) => void>> = {
  glasses: (g) => {
    arm(g, -4.8, -2, 2, INK).ellipse(1.6, 0, 6.6, 9).fill({ color: 0xffffff, alpha: 0.15 }).stroke(ink(2));
    bridge(g, 8, -2, 2, INK);
  },
  sunglasses: (g) => {
    arm(g, -5, -3, 2.2, INK).roundRect(-5.4, -6, 14, 12, 4.6).fill({ color: 0x1b1b2a, alpha: 0.88 }).stroke(ink(1.5));
    bridge(g, 8.4, -2.4, 2, INK).moveTo(-2, -3).lineTo(2, -3).stroke({ width: 1.5, color: 0xffffff, alpha: 0.7 });
  },
  heartglasses: (g) => {
    arm(g, -6, -3, 1.8, 0xc9365f)
      .moveTo(1.6, 8)
      .bezierCurveTo(-8.4, -1, -3.4, -13, 1.6, -5)
      .bezierCurveTo(6.6, -13, 11.6, -1, 1.6, 8)
      .fill({ color: 0xff5d8f, alpha: 0.7 })
      .stroke(ink(1.6, 0xc9365f));
    bridge(g, 8, -3, 1.8, 0xc9365f);
  },
  starglasses: (g) => {
    star(arm(g, -6, -3.4, 2.4, 0xe09a1c))
      .fill({ color: 0xffd23f, alpha: 0.5 })
      .stroke(ink(2.6, 0xe09a1c));
    g.moveTo(-1.4, -3).lineTo(0.8, -5).stroke(ink(1.8, 0xffffff));
  },
  glasses3d: (g, left) => {
    g.poly([-7.4, -6.6, -5, -7, -5, -1, -7.4, -1.4]).fill(0xffffff).stroke(ink(2));
    g.roundRect(-6, -8, 16.4, 16, 3).fill(0xffffff).stroke(ink(2));
    g.roundRect(-3, -5, 10.6, 10, 2)
      .fill({ color: left ? 0x23b7ff : 0xff3b4e, alpha: 0.75 })
      .moveTo(-0.6, 1)
      .lineTo(2.6, -3)
      .stroke({ width: 1.8, color: 0xffffff, alpha: 0.8, cap: "round" });
  },
  // The band goes around his head, over the hair.
  visor: (g) => {
    g.poly([11, -7, -17, -7, -17, 3, -5, 5, 5, 7, 10.4, 3.4])
      .fill({ color: 0x16e0d0, alpha: 0.45 })
      .stroke(ink(2.4, 0x1d2b4a))
      .moveTo(-14, -3.5)
      .lineTo(8.6, -3.5)
      .stroke(ink(1.8, 0xb8fff6))
      .moveTo(-3, 1)
      .lineTo(4, 1)
      .stroke(ink(1.4, 0xff5dc8))
      .roundRect(-22, -9, 7, 12, 2)
      .fill(0x34466e)
      .stroke(ink(1.6, 0x1d2b4a))
      .circle(-18.5, -3.5, 1.5)
      .fill(0xff5dc8);
  },
  galaxyglasses: (g) => {
    arm(g, -5.4, -2.4, 2.6, GOLD).ellipse(1.6, 0, 7, 9.6).fill(0x2a1f5c);
    g.ellipse(0.8, 1.5, 5.4, 4).fill({ color: 0x8b5cf6, alpha: 0.75 });
    g.ellipse(2.6, -1, 3.4, 2.7).fill({ color: 0xff8fd8, alpha: 0.8 });
    for (const [x, y, r] of [
      [-1.4, -4, 0.9],
      [4.4, 3.5, 0.8],
      [2.2, -5.4, 0.6],
      [-0.6, 4.6, 0.7],
    ])
      g.circle(x, y, r).fill(0xffffff);
    g.ellipse(1.6, 0, 7, 9.6).stroke(ink(2.6, GOLD));
    bridge(g, 8.4, -2, 2.6, GOLD).star(-4.6, -8.4, 4, 4.4, 1.3).fill(0xfff6c9);
  },
  // These two are for the left eye: from the other side there's nothing, or only the strap.
  monocle: (g, left) => {
    if (!left) return;
    g.ellipse(1.6, 0, 6.8, 9).fill({ color: 0xffffff, alpha: 0.15 }).stroke(ink(2, GOLD_LINE));
    g.moveTo(-3.4, 6).quadraticCurveTo(-8, 17, -2, 25).stroke({ width: 1.2, color: GOLD_LINE });
  },
  eyepatch: (g, left) => {
    g.moveTo(9, left ? -8 : -15)
      .lineTo(-7, left ? -11 : -13)
      .stroke(ink(2, 0x25233a));
    if (!left) return;
    g.moveTo(-5.4, -8.4)
      .lineTo(8.6, -8)
      .quadraticCurveTo(9.4, 8.6, 2, 10)
      .quadraticCurveTo(-5.6, 9, -5.4, -8.4)
      .fill(0x2f2c49)
      .stroke(ink(2, 0x17152a))
      .moveTo(-2, -4)
      .lineTo(3, -4)
      .stroke(ink(1.6, 0x6a6592));
  },
};

/** Whether there's a drawing of it from the side. */
export const hasSide = (id: string): boolean => id in SIDES;

/** Something for the face as it looks from either side; hidden until it's seen from one. */
export class SideGlasses extends Container {
  private readonly right = new Graphics();
  private readonly left = new Graphics();

  constructor(id: string) {
    super();
    this.label = "side-glasses";
    SIDES[id]?.(this.right, false);
    SIDES[id]?.(this.left, true);
    this.left.scale.x = -1;
    this.addChild(this.right, this.left);
    this.see(0);
  }

  /** Looking left (-1), right (1), or at you (0). */
  see(heading: number): void {
    this.visible = heading !== 0;
    this.right.visible = heading > 0;
    this.left.visible = heading < 0;
  }
}
