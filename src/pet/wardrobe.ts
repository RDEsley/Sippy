/** Accessories found in chests: hats, things for the face and the neck, and what goes on the back. */
import { Graphics } from "pixi.js";

import type { Accessory } from "./accessories";
import { PALETTE } from "./palette";

const ink = (width: number, color: number = PALETTE.ink) => ({ width, color, join: "round", cap: "round" }) as const;
const GOLD = 0xf2c14e;
const GOLD_LINE = 0xb4862a;
const CHEST = { chest: true } as const;
const SIDES = [-1, 1] as const;

/** The same shape on both sides of the middle. */
function both(g: Graphics, draw: (g: Graphics, side: -1 | 1) => void): Graphics {
  for (const side of SIDES) draw(g, side);
  return g;
}

/** A lens of galaxy glasses, a piece of night sky. */
function sky(g: Graphics, x: number, radius: number): void {
  g.circle(x, 0, radius).fill(0x2a1f5c);
  g.ellipse(x - 1, 1.5, radius * 0.8, radius * 0.42).fill({ color: 0x8b5cf6, alpha: 0.75 });
  g.ellipse(x + 1.5, -1, radius * 0.5, radius * 0.28).fill({ color: 0xff8fd8, alpha: 0.8 });
  for (const [dx, dy, r] of [
    [-4, -4, 0.9],
    [4, 3.5, 0.8],
    [1, -5, 0.6],
    [-3, 4.5, 0.7],
  ])
    g.circle(x + dx, dy, r).fill(0xffffff);
}

/** One feathered wing, opening to `side`. */
function feathers(g: Graphics, s: -1 | 1, colors: readonly number[], line: number): void {
  const plume = (length: number, angle: number, width: number, color: number): void => {
    const [dx, dy] = [Math.cos(angle) * s, Math.sin(angle)];
    const [nx, ny] = [-dy, dx];
    const [x, y] = [s * 10, -4];
    g.moveTo(x, y)
      .quadraticCurveTo(
        x + dx * length * 0.55 + nx * width * s,
        y + dy * length * 0.55 + ny * width * s,
        x + dx * length,
        y + dy * length,
      )
      .quadraticCurveTo(x + dx * length * 0.55 - nx * width * s, y + dy * length * 0.55 - ny * width * s, x, y)
      .fill(color)
      .stroke(ink(1.6, line));
  };
  for (let i = 0; i < 6; i++) plume(60 - i * 4.5, -0.85 + i * 0.3, 9, colors[0]);
  for (let i = 0; i < 5; i++) plume(42 - i * 3.5, -0.85 + i * 0.32, 8, colors[1]);
  for (let i = 0; i < 4; i++) plume(26 - i * 2, -0.8 + i * 0.36, 7, colors[2]);
}

/** One leathery wing, with its fingers and points. */
function bat(g: Graphics, s: -1 | 1, skin: number, line: number): void {
  g.moveTo(s * 8, 0)
    .quadraticCurveTo(s * 18, -30, s * 44, -40)
    .quadraticCurveTo(s * 62, -26, s * 66, 2)
    .quadraticCurveTo(s * 54, -6, s * 48, 8)
    .quadraticCurveTo(s * 38, -2, s * 31, 13)
    .quadraticCurveTo(s * 22, 3, s * 8, 10)
    .closePath()
    .fill(skin)
    .stroke(ink(2, line));
  g.moveTo(s * 10, 0)
    .quadraticCurveTo(s * 24, -24, s * 44, -38)
    .lineTo(s * 48, 6)
    .moveTo(s * 44, -38)
    .quadraticCurveTo(s * 32, -16, s * 31, 11)
    .stroke(ink(2, line));
  g.poly([s * 42, -38, s * 45, -50, s * 49, -37])
    .fill(0xf6e3c0)
    .stroke(ink(1.6, line));
}

/** Drawn around the middle of the back, for a body about 30 px to each side. */
const BACK: readonly Accessory[] = [
  {
    id: "backpack",
    name: "Little backpack",
    slot: "back",
    rarity: "rare",
    unlock: CHEST,
    draw: () => {
      const g = new Graphics()
        .roundRect(-33, -30, 66, 46, 16)
        .fill(0xff8a5c)
        .stroke(ink(2.4, 0x9c4320))
        .moveTo(-9, -30)
        .quadraticCurveTo(0, -42, 9, -30)
        .stroke(ink(4, 0x9c4320));
      return both(g, (g, s) =>
        g
          .roundRect(s > 0 ? 28 : -42, -10, 14, 22, 5)
          .fill(0xffc24d)
          .stroke(ink(2, 0x9c4320))
          .moveTo(s * 30, -4)
          .lineTo(s * 40, -4)
          .stroke(ink(1.6, 0x9c4320)),
      );
    },
  },
  {
    id: "herocape",
    name: "Hero's cape",
    slot: "back",
    rarity: "epic",
    unlock: CHEST,
    draw: () =>
      new Graphics()
        .moveTo(-14, -14)
        .quadraticCurveTo(-34, 6, -50, 36)
        .quadraticCurveTo(-38, 42, -28, 36)
        .quadraticCurveTo(-14, 45, 0, 37)
        .quadraticCurveTo(14, 45, 28, 36)
        .quadraticCurveTo(38, 42, 50, 36)
        .quadraticCurveTo(34, 6, 14, -14)
        .closePath()
        .fill(0xd9344f)
        .stroke(ink(2.4, 0x7d1730))
        .moveTo(-22, 2)
        .quadraticCurveTo(-32, 20, -36, 34)
        .moveTo(22, 2)
        .quadraticCurveTo(32, 20, 36, 34)
        .stroke(ink(2, 0xa82240)),
  },
  {
    id: "butterfly",
    name: "Butterfly wings",
    slot: "back",
    rarity: "epic",
    unlock: CHEST,
    draw: () =>
      both(new Graphics(), (g, s) => {
        g.moveTo(s * 8, 2)
          .bezierCurveTo(s * 18, -46, s * 66, -52, s * 62, -20)
          .bezierCurveTo(s * 60, -4, s * 34, 4, s * 8, 2)
          .fill(0x7cc9ff)
          .stroke(ink(2.4, 0x2b4a8f))
          .moveTo(s * 8, 2)
          .bezierCurveTo(s * 34, 0, s * 56, 8, s * 48, 26)
          .bezierCurveTo(s * 38, 42, s * 16, 24, s * 8, 2)
          .fill(0xb79bff)
          .stroke(ink(2.4, 0x2b4a8f));
        g.ellipse(s * 46, -24, 8, 7).fill(0xfff1c7);
        g.ellipse(s * 46, -24, 4, 3.6).fill(0xff8fb1);
        g.circle(s * 38, 20, 5).fill(0xfff1c7);
        g.circle(s * 56, -34, 1.8)
          .circle(s * 58, -13, 1.8)
          .fill(0xffffff);
      }),
  },
  {
    id: "angelwings",
    name: "Angel wings",
    slot: "back",
    rarity: "legendary",
    unlock: CHEST,
    draw: () => both(new Graphics(), (g, s) => feathers(g, s, [0xdfeaf9, 0xf1f6fe, 0xffffff], 0x8fa6c9)),
  },
  {
    id: "demonwings",
    name: "Demon wings",
    slot: "back",
    rarity: "legendary",
    unlock: CHEST,
    draw: () => both(new Graphics(), (g, s) => bat(g, s, 0x7a3fc4, 0x35165f)),
  },
  {
    id: "jetpack",
    name: "Jetpack",
    slot: "back",
    rarity: "legendary",
    unlock: CHEST,
    draw: () => {
      const g = new Graphics().roundRect(-26, -16, 52, 12, 5).fill(0x5c6885).stroke(ink(2.2));
      return both(g, (g, s) => {
        g.moveTo(s * 27, 18)
          .quadraticCurveTo(s * 25, 34, s * 34, 46)
          .quadraticCurveTo(s * 43, 34, s * 41, 18)
          .fill(0xff7b3c)
          .moveTo(s * 30, 18)
          .quadraticCurveTo(s * 29, 28, s * 34, 36)
          .quadraticCurveTo(s * 39, 28, s * 38, 18)
          .fill(0xffe07a);
        g.roundRect(s > 0 ? 24 : -44, -26, 20, 40, 9)
          .fill(0xdfe6f2)
          .stroke(ink(2.4))
          .rect(s > 0 ? 24 : -44, -8, 20, 7)
          .fill(0xe0475f)
          .poly([s * 27, 13, s * 41, 13, s * 44, 20, s * 24, 20])
          .fill(0x5c6885)
          .stroke(ink(2));
        g.moveTo(s * 30, -18)
          .lineTo(s * 30, -11)
          .stroke(ink(2.4, 0xffffff));
      });
    },
  },
  {
    id: "cosmicwings",
    name: "Cosmic wings",
    slot: "back",
    rarity: "mythic",
    unlock: CHEST,
    draw: () =>
      both(new Graphics(), (g, s) => {
        // Blades of night sky, each with a bright edge and its own stars.
        const blades = [
          [-1.05, 66, 0x3b2a8c],
          [-0.66, 72, 0x5a3cc4],
          [-0.28, 66, 0x8b5cf6],
          [0.1, 54, 0xc06cf0],
          [0.48, 40, 0xff8fd8],
        ] as const;
        for (const [angle, length, color] of blades) {
          const [dx, dy] = [Math.cos(angle) * s, Math.sin(angle)];
          const at = (along: number, across: number): [number, number] => [
            s * 9 + dx * along - dy * across * s,
            -4 + dy * along + dx * across * s,
          ];
          g.poly([...at(0, 0), ...at(length * 0.35, -7), ...at(length, 0), ...at(length * 0.35, 7)])
            .fill(color)
            .stroke(ink(2, 0x1d1550))
            .moveTo(...at(6, 0))
            .lineTo(...at(length - 7, 0))
            .stroke(ink(1.5, 0xfff1c7));
          g.star(...at(length * 0.55, -2.4), 4, 2.6, 0.9).fill(0xffffff);
          g.circle(...at(length * 0.32, 3), 1.1).fill(0xffffff);
          g.star(...at(length + 5, 0), 4, 5, 1.5).fill(0xffe07a);
        }
      }),
  },
];

const HATS: readonly Accessory[] = [
  {
    id: "cap",
    name: "Baseball cap",
    slot: "hat",
    rarity: "common",
    unlock: CHEST,
    draw: () =>
      new Graphics()
        .moveTo(-19, 2)
        .bezierCurveTo(-20, -22, 18, -24, 19, 0)
        .closePath()
        .fill(0xff5d5d)
        .stroke(ink(2, 0x9c2438))
        .moveTo(6, 1)
        .quadraticCurveTo(24, -8, 36, 0)
        .quadraticCurveTo(26, 5, 6, 4)
        .closePath()
        .fill(0xe03e4e)
        .stroke(ink(2, 0x9c2438))
        .moveTo(0, -19)
        .quadraticCurveTo(-5, -9, -3, 1)
        .stroke(ink(1.4, 0x9c2438))
        .circle(0, -19, 2.4)
        .fill(0xffffff)
        .stroke(ink(1.2, 0x9c2438))
        .circle(9, -9, 4.6)
        .fill(0xffffff),
  },
  {
    id: "strawhat",
    name: "Straw hat",
    slot: "hat",
    rarity: "common",
    unlock: CHEST,
    draw: () =>
      new Graphics()
        .ellipse(0, 0, 33, 6.5)
        .fill(0xf5cf7a)
        .stroke(ink(2, 0xa8752a))
        .moveTo(-17, -1)
        .bezierCurveTo(-17, -24, 17, -24, 17, -1)
        .quadraticCurveTo(0, 4, -17, -1)
        .fill(0xffdf95)
        .stroke(ink(2, 0xa8752a))
        .moveTo(-17, -4)
        .quadraticCurveTo(0, 1, 17, -4)
        .stroke({ width: 5, color: 0x3f8f6b })
        .moveTo(-11, -13)
        .quadraticCurveTo(0, -9, 11, -13)
        .stroke(ink(1.2, 0xcf9f48)),
  },
  {
    id: "headphones",
    name: "Headphones",
    slot: "hat",
    rarity: "rare",
    unlock: CHEST,
    draw: () =>
      both(
        new Graphics()
          .moveTo(-26, 4)
          .bezierCurveTo(-26, -20, 26, -20, 26, 4)
          .stroke(ink(8, 0x2b2b45))
          .moveTo(-26, 4)
          .bezierCurveTo(-26, -20, 26, -20, 26, 4)
          .stroke(ink(4, 0x7c5cff)),
        (g, s) =>
          g
            .roundRect(s > 0 ? 21 : -33, -5, 12, 15, 5)
            .fill(0x46e0c8)
            .stroke(ink(2, 0x2b2b45)),
      ),
  },
  {
    id: "chefhat",
    name: "Chef's hat",
    slot: "hat",
    rarity: "rare",
    unlock: CHEST,
    draw: () =>
      new Graphics()
        .moveTo(-15, 0)
        .bezierCurveTo(-34, -10, -26, -32, -11, -26)
        .bezierCurveTo(-6, -38, 8, -38, 12, -26)
        .bezierCurveTo(27, -32, 34, -10, 15, 0)
        .closePath()
        .fill(0xffffff)
        .stroke(ink(2, 0x8a95ad))
        .roundRect(-16, -8, 32, 11, 3)
        .fill(0xf3f6fb)
        .stroke(ink(2, 0x8a95ad))
        .moveTo(-6, -12)
        .lineTo(-7, -20)
        .moveTo(6, -12)
        .lineTo(7, -20)
        .stroke(ink(1.4, 0xb6c0d4)),
  },
  {
    id: "catears",
    name: "Cat ears",
    slot: "hat",
    rarity: "epic",
    unlock: CHEST,
    draw: () =>
      both(new Graphics().moveTo(-24, 4).bezierCurveTo(-22, -13, 22, -13, 24, 4).stroke(ink(4, 0x35304f)), (g, s) =>
        g
          .moveTo(s * 6, -7)
          .quadraticCurveTo(s * 12, -22, s * 23, -28)
          .quadraticCurveTo(s * 28, -14, s * 23, 0)
          .closePath()
          .fill(0x4a4368)
          .stroke(ink(2.2, 0x2a2542))
          .moveTo(s * 12, -8)
          .quadraticCurveTo(s * 15, -16, s * 21, -21)
          .quadraticCurveTo(s * 23, -12, s * 20, -5)
          .closePath()
          .fill(0xff9fbd),
      ),
  },
  {
    id: "viking",
    name: "Viking helmet",
    slot: "hat",
    rarity: "epic",
    unlock: CHEST,
    draw: () => {
      const g = both(new Graphics(), (g, s) =>
        g
          .moveTo(s * 15, -4)
          .quadraticCurveTo(s * 32, -4, s * 34, -28)
          .quadraticCurveTo(s * 24, -20, s * 14, -15)
          .closePath()
          .fill(0xfff3d6)
          .stroke(ink(2, 0x8a6a3a)),
      );
      g.moveTo(-20, 3)
        .bezierCurveTo(-20, -28, 20, -28, 20, 3)
        .closePath()
        .fill(0xaab6cc)
        .stroke(ink(2.2, 0x4a556e))
        .roundRect(-22, -3, 44, 8, 3)
        .fill(GOLD)
        .stroke(ink(2, GOLD_LINE))
        .rect(-3.5, -20, 7, 17)
        .fill(GOLD)
        .stroke(ink(1.8, GOLD_LINE));
      return both(g, (g, s) => g.circle(s * 13, 1, 1.6).fill(GOLD_LINE));
    },
  },
  {
    id: "blossomcrown",
    name: "Blossom crown",
    slot: "hat",
    rarity: "legendary",
    unlock: CHEST,
    draw: () => {
      const g = new Graphics().moveTo(-26, 2).quadraticCurveTo(0, -13, 26, 2).stroke(ink(4.5, 0x4d9a5e));
      const petals = [0xffb3d1, 0xffffff, 0x9fd0ff, 0xffe07a, 0xd2b3ff];
      for (let i = 0; i < 7; i++) {
        const x = -24 + i * 8;
        const y = 1 - 7.5 * (1 - (x / 26) ** 2) - (i % 2) * 2;
        const size = i === 3 ? 4.4 : 3.3;
        g.ellipse(x + 4, y + 2.6, 3.4, 1.8).fill(0x7ccf86);
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2 - Math.PI / 2;
          g.circle(x + Math.cos(a) * size, y + Math.sin(a) * size, size * 0.82);
        }
        g.fill(petals[(i * 2) % 5]).stroke(ink(1, 0xb0577f));
        g.circle(x, y, size * 0.6).fill(0xf6a93b);
      }
      return g;
    },
  },
  {
    id: "flamecrown",
    name: "Crown of flames",
    slot: "hat",
    rarity: "mythic",
    unlock: CHEST,
    draw: () => {
      const g = new Graphics();
      const flames = (height: number, width: number, color: number): void => {
        for (const [x, h] of [
          [-16, 0.62],
          [-8, 0.86],
          [0, 1.15],
          [8, 0.86],
          [16, 0.62],
        ]) {
          const top = -6 - height * h;
          g.moveTo(x - width, -3)
            .bezierCurveTo(x - width * 1.5, -3 - height * h * 0.5, x + 1, top * 0.65, x + 2, top)
            .bezierCurveTo(x + width * 1.7, top * 0.55, x + width * 1.5, -8, x + width, -3)
            .fill(color);
        }
      };
      flames(30, 6.4, 0xff4a3d);
      flames(22, 4.8, 0xff9a3c);
      flames(12, 3, 0xffef9e);
      g.moveTo(-21, -5)
        .quadraticCurveTo(0, 1, 21, -5)
        .lineTo(20, 3)
        .quadraticCurveTo(0, 8, -20, 3)
        .closePath()
        .fill(0x3a2740)
        .stroke(ink(2, 0x1c1122));
      g.circle(0, 1.6, 3.4).fill(0xff5d3c).stroke(ink(1.3, GOLD));
      return both(g, (g, s) => g.circle(s * 11, 0.2, 2).fill(GOLD));
    },
  },
];

const FACES: readonly Accessory[] = [
  {
    id: "eyepatch",
    name: "Pirate eyepatch",
    slot: "face",
    rarity: "common",
    unlock: CHEST,
    draw: () =>
      new Graphics()
        .moveTo(-23, -9)
        .lineTo(23, -7)
        .stroke(ink(2, 0x25233a))
        .moveTo(4, -8)
        .lineTo(22, -8)
        .quadraticCurveTo(23, 9, 13, 10)
        .quadraticCurveTo(3, 9, 4, -8)
        .fill(0x2f2c49)
        .stroke(ink(2, 0x17152a))
        .moveTo(8, -4)
        .lineTo(14, -4)
        .stroke(ink(1.6, 0x6a6592)),
  },
  {
    id: "starglasses",
    name: "Star glasses",
    slot: "face",
    rarity: "rare",
    unlock: CHEST,
    draw: () =>
      both(new Graphics().moveTo(-5, 0).quadraticCurveTo(0, -3, 5, 0).stroke(ink(2.4, 0xc98a1a)), (g, s) => {
        g.star(s * 13, 0, 5, 12.5, 6.6)
          .fill({ color: 0xffd23f, alpha: 0.5 })
          .stroke(ink(2.6, 0xe09a1c));
        g.moveTo(s * 13 - 4, -3)
          .lineTo(s * 13 - 1, -5)
          .stroke(ink(1.8, 0xffffff));
      }),
  },
  {
    id: "glasses3d",
    name: "3D glasses",
    slot: "face",
    rarity: "epic",
    unlock: CHEST,
    draw: () => {
      const g = new Graphics().roundRect(-25, -8, 50, 16, 3).fill(0xffffff).stroke(ink(2));
      g.roundRect(-21, -5, 17, 10, 2).fill({ color: 0xff3b4e, alpha: 0.75 });
      g.roundRect(4, -5, 17, 10, 2).fill({ color: 0x23b7ff, alpha: 0.75 });
      return both(g, (g, s) =>
        g
          .moveTo(s * 12.5 - 5, 1)
          .lineTo(s * 12.5, -3)
          .stroke({ width: 1.8, color: 0xffffff, alpha: 0.8, cap: "round" }),
      );
    },
  },
  {
    id: "foxmask",
    name: "Festival fox mask",
    slot: "hat",
    rarity: "legendary",
    unlock: CHEST,
    // Worn to the side, up on the head, so the face stays in sight.
    draw: () => {
      const g = new Graphics().moveTo(-25, 3).quadraticCurveTo(0, -12, 25, 1).stroke(ink(2.6, 0xc22f45));
      const [x, y] = [13, -11];
      both(g, (g, s) =>
        g
          .poly([x + s * 4, y - 7, x + s * 13, y - 20, x + s * 14, y - 3])
          .fill(0xffffff)
          .stroke(ink(2, 0x5a4a5e))
          .poly([x + s * 8, y - 8, x + s * 11.5, y - 14.5, x + s * 12, y - 6])
          .fill(0xe0475f),
      );
      g.moveTo(x - 14, y - 5)
        .quadraticCurveTo(x, y - 14, x + 14, y - 5)
        .quadraticCurveTo(x + 11, y + 8, x, y + 13)
        .quadraticCurveTo(x - 11, y + 8, x - 14, y - 5)
        .fill(0xffffff)
        .stroke(ink(2, 0x5a4a5e));
      both(g, (g, s) =>
        g
          .moveTo(x + s * 3, y)
          .quadraticCurveTo(x + s * 7, y - 4, x + s * 10, y - 3)
          .stroke(ink(2, 0x3a2f45))
          .moveTo(x + s * 6, y + 4)
          .lineTo(x + s * 11, y + 2)
          .stroke(ink(1.6, 0xe0475f)),
      );
      return g
        .poly([x, y - 10, x - 2.6, y - 6, x, y - 2.5, x + 2.6, y - 6])
        .fill(0xe0475f)
        .circle(x, y + 8.5, 1.8)
        .fill(0x3a2f45);
    },
  },
  {
    id: "visor",
    name: "Cyber visor",
    slot: "face",
    rarity: "legendary",
    unlock: CHEST,
    draw: () => {
      const g = new Graphics()
        .poly([-27, -7, 27, -7, 24, 5, 6, 7, 0, 3, -6, 7, -24, 5])
        .fill({ color: 0x16e0d0, alpha: 0.45 })
        .stroke(ink(2.4, 0x1d2b4a))
        .moveTo(-22, -3.5)
        .lineTo(22, -3.5)
        .stroke(ink(1.8, 0xb8fff6))
        .moveTo(-19, 1)
        .lineTo(-10, 1)
        .moveTo(12, 1)
        .lineTo(17, 1)
        .stroke(ink(1.4, 0xff5dc8));
      return both(g, (g, s) =>
        g
          .roundRect(s > 0 ? 24 : -30, -9, 6, 11, 2)
          .fill(0x34466e)
          .stroke(ink(1.6, 0x1d2b4a))
          .circle(s * 27, -3.5, 1.4)
          .fill(0xff5dc8),
      );
    },
  },
  {
    id: "galaxyglasses",
    name: "Galaxy glasses",
    slot: "face",
    rarity: "mythic",
    unlock: CHEST,
    draw: () =>
      both(new Graphics().moveTo(-4, -2).quadraticCurveTo(0, -6, 4, -2).stroke(ink(2.6, GOLD)), (g, s) => {
        sky(g, s * 13, 9.6);
        g.circle(s * 13, 0, 9.6).stroke(ink(2.6, GOLD));
        g.star(s * 22, -8, 4, 4.4, 1.3).fill(0xfff6c9);
      }),
  },
];

const NECKS: readonly Accessory[] = [
  {
    id: "bandana",
    name: "Bandana",
    slot: "neck",
    rarity: "common",
    unlock: CHEST,
    draw: () =>
      new Graphics()
        .moveTo(-19, -5)
        .quadraticCurveTo(0, 2, 19, -5)
        .quadraticCurveTo(10, 8, 0, 14)
        .quadraticCurveTo(-10, 8, -19, -5)
        .fill(0x3f7fe0)
        .stroke(ink(2, 0x1f427f))
        .circle(-7, 2, 1.5)
        .circle(7, 2, 1.5)
        .circle(0, 5, 1.5)
        .circle(0, 10, 1.2)
        .fill(0xffffff),
  },
  {
    id: "pearls",
    name: "Pearl necklace",
    slot: "neck",
    rarity: "rare",
    unlock: CHEST,
    draw: () => {
      const g = new Graphics();
      for (let i = -4; i <= 4; i++) {
        const [x, y] = [i * 4.4, 6 - (i * i) / 1.7];
        const r = 3.2 - Math.abs(i) * 0.18;
        g.circle(x, y, r).fill(0xfdf6ee).stroke(ink(1.2, 0xa99bb5));
        g.circle(x - 0.9, y - 1, 0.8).fill(0xffffff);
      }
      return g;
    },
  },
  {
    id: "lei",
    name: "Flower necklace",
    slot: "neck",
    rarity: "epic",
    unlock: CHEST,
    draw: () => {
      const g = new Graphics();
      const colors = [0xff7bab, 0xffc24d, 0xff8a5c, 0xc58bff];
      for (let i = -3; i <= 3; i++) {
        const [x, y] = [i * 6, 7 - i * i * 1.1];
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2 + i;
          g.circle(x + Math.cos(a) * 2.7, y + Math.sin(a) * 2.7, 2.3);
        }
        g.fill(colors[(i + 4) % 4]).stroke(ink(0.8, 0x8f3f63));
        g.circle(x, y, 1.6).fill(0xfff1c7);
      }
      return g;
    },
  },
  {
    id: "moonamulet",
    name: "Moon amulet",
    slot: "neck",
    rarity: "legendary",
    unlock: CHEST,
    draw: () => {
      const g = new Graphics()
        .moveTo(-17, -5)
        .quadraticCurveTo(-8, 4, 0, 4)
        .quadraticCurveTo(8, 4, 17, -5)
        .stroke(ink(2, GOLD_LINE))
        .moveTo(3, 3.5)
        .bezierCurveTo(-11, 3, -11, 21, 3, 20.5)
        .bezierCurveTo(-4, 17, -4, 7, 3, 3.5)
        .fill(0xfff0a8)
        .stroke(ink(1.6, GOLD_LINE))
        .circle(3.4, 12, 3.1)
        .fill(0x6fb7ff)
        .stroke(ink(1.4, 0x2b4a8f));
      g.circle(2.4, 11, 0.9).fill(0xffffff);
      return g;
    },
  },
  {
    id: "starheart",
    name: "Heart of a star",
    slot: "neck",
    rarity: "mythic",
    unlock: CHEST,
    draw: () => {
      const g = new Graphics();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const far = i % 2 ? 12 : 15;
        g.poly([
          Math.cos(a - 0.2) * 6,
          10 + Math.sin(a - 0.2) * 6,
          Math.cos(a) * far,
          10 + Math.sin(a) * far * 0.85,
          Math.cos(a + 0.2) * 6,
          10 + Math.sin(a + 0.2) * 6,
        ]).fill({ color: 0xffe07a, alpha: 0.7 });
      }
      g.moveTo(-17, -6).quadraticCurveTo(0, 5, 17, -6).stroke(ink(2.4, GOLD));
      g.star(0, 10, 5, 9.5, 5).fill(0xff9ad8).stroke(ink(1.8, 0x7a2f8f));
      g.star(0, 10, 5, 5.6, 2.9).fill(0xfff6c9);
      g.circle(-2.4, 7.4, 1.1).fill(0xffffff);
      return g;
    },
  },
];

export const CHEST_ACCESSORIES: readonly Accessory[] = [...HATS, ...FACES, ...NECKS, ...BACK];
