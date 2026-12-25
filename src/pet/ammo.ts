/**
 * What each pet throws at your cursor when it's ignored for too long. Every
 * piece is drawn around its own center, as wide as `radius`, with a dark
 * outline in its own color so it reads on any wallpaper without a halo.
 */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { pick, randomBetween } from "../shared/math";
import { drawCoin } from "./bunnyArt";
import { drawPickle } from "./burgArt";
import type { Effects } from "./Effects";
import { PALETTE } from "./palette";
import type { Sound } from "./sounds";
import { drawStone, JADE, ROSE, SANDSTONE, SLATE, stoneHalfHeight, type StoneTone } from "./stones";
import { drawBone } from "./zombieArt";

export interface Ammo {
  draw(radius: number): Container;
  /** The trail and the flash of the hit. */
  light: number;
  /** The outline, the target and the word that pops up. */
  line: number;
  /** Falls to the floor after hitting; otherwise it bursts. */
  solid: boolean;
  /** From its center to its bottom, for landing. */
  halfHeight(radius: number): number;
  noise: readonly Sound[];
  /** The word that pops up over the cursor. */
  sounds: readonly string[];
  /** The mess it makes, flying back along (nx, ny). */
  burst(effects: Effects, at: Point, nx: number, ny: number): void;
}

const ball = (radius: number, fill: number, line: number): Graphics =>
  new Graphics()
    .circle(0, 0, radius)
    .fill(fill)
    .stroke({ width: Math.max(2, radius * 0.14), color: line })
    .ellipse(-radius * 0.35, -radius * 0.42, radius * 0.26, radius * 0.16)
    .fill({ color: 0xffffff, alpha: 0.75 });

/** A rubber ball with a yellow stripe. */
const squeakyBall = (radius: number): Graphics =>
  ball(radius, 0x4fc0c4, 0x1f6f78)
    .moveTo(-radius * 0.92, radius * 0.1)
    .quadraticCurveTo(0, radius * 0.5, radius * 0.92, radius * 0.1)
    .stroke({ width: radius * 0.3, color: 0xffd76a });

const round = (radius: number): number => radius;

/** The soft, colourful ones: they stand out on any wallpaper, unlike grey. */
const STONES = [SANDSTONE, SLATE, ROSE, JADE] as const;
let lastTone: StoneTone | null = null;

function stone(): Ammo {
  const tone = pick(STONES.filter((other) => other !== lastTone));
  lastTone = tone;
  return {
    draw: (radius) => drawStone(radius, tone, Math.floor(Math.random() * 3)),
    light: tone.light,
    line: tone.line,
    solid: true,
    halfHeight: stoneHalfHeight,
    noise: ["clack", "thud"],
    sounds: ["BONK!"],
    burst: (effects, at, nx, ny) => effects.chips(at, nx, ny, 7, [tone.light, tone.body, tone.shade]),
  };
}

/** A blob of liquid that splashes. */
const liquid = (fill: number, line: number, sounds: readonly string[]): Ammo => ({
  draw: (radius) =>
    new Graphics()
      .moveTo(0, -radius * 1.15)
      .bezierCurveTo(radius * 0.5, -radius * 0.6, radius * 0.95, -radius * 0.1, radius * 0.9, radius * 0.3)
      .bezierCurveTo(radius * 0.8, radius * 1.1, -radius * 0.8, radius * 1.1, -radius * 0.9, radius * 0.3)
      .bezierCurveTo(-radius * 0.95, -radius * 0.1, -radius * 0.5, -radius * 0.6, 0, -radius * 1.15)
      .closePath()
      .fill(fill)
      .stroke({ width: Math.max(2, radius * 0.14), color: line, join: "round" })
      .ellipse(-radius * 0.35, 0, radius * 0.16, radius * 0.3)
      .fill({ color: 0xffffff, alpha: 0.75 }),
  light: fill,
  line,
  solid: false,
  halfHeight: round,
  noise: ["splash"],
  sounds,
  burst: (effects, at, nx, ny) => effects.splash(at, nx * 0.5, ny * 0.5 - 0.3, fill, 12),
});

/** A glowing spell. */
const spell = (core: number, glow: number, line: number, sounds: readonly string[], noise: Sound): Ammo => ({
  draw: (radius) => {
    const g = new Graphics()
      .circle(0, 0, radius * 1.15)
      .fill({ color: glow, alpha: 0.28 })
      .circle(0, 0, radius * 0.78)
      .fill(glow)
      .stroke({ width: 2, color: line, alpha: 0.8 });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      g.circle(Math.cos(a) * radius, Math.sin(a) * radius, radius * 0.16).fill(glow);
    }
    return g.circle(0, 0, radius * 0.42).fill(core);
  },
  light: glow,
  line,
  solid: false,
  halfHeight: round,
  noise: [noise],
  sounds,
  burst: (effects, at) => effects.sparkles(at, 14, 26, [core, glow, line]),
});

const AMMO: Record<string, () => Ammo> = {
  rock: stone,
  droplet: () => liquid(PALETTE.water, PALETTE.outline, ["SPLASH!"]),
  slime: () => liquid(0xa7c8ec, 0x6f9fd0, ["SPLAT!"]),
  // A tiny mochi. It's fine, it has plenty.
  mochi: () => ({
    draw: (radius) =>
      new Graphics()
        .ellipse(0, 0, radius, radius * 0.78)
        .fill(0xffdfe7)
        .stroke({ width: Math.max(2, radius * 0.14), color: 0xe89aae })
        .ellipse(-radius * 0.35, -radius * 0.35, radius * 0.24, radius * 0.13)
        .fill({ color: 0xffffff, alpha: 0.85 }),
    light: 0xffdfe7,
    line: 0xc9708a,
    solid: true,
    halfHeight: (radius) => radius * 0.78,
    noise: ["pop"],
    sounds: ["BOING!"],
    burst: (effects, at) => effects.crumbs(at, 0xfff4f6),
  }),
  // A thundercloud the size of a fist.
  cloud: () => ({
    draw: (radius) => {
      const g = new Graphics();
      const lumps = [
        [-0.6, 0.15, 0.48],
        [0.6, 0.15, 0.48],
        [-0.2, -0.28, 0.56],
        [0.32, -0.18, 0.5],
        [0, 0.25, 0.5],
      ];
      for (const [x, y, r] of lumps) g.circle(x * radius, y * radius, r * radius + 2.5).fill(0x56688c);
      for (const [x, y, r] of lumps) g.circle(x * radius, y * radius, r * radius).fill(0xa9bbd8);
      return g
        .poly([0.1, -0.35, -0.28, 0.2, 0, 0.2, -0.14, 0.72, 0.34, 0.02, 0.06, 0.02, 0.28, -0.35].map((n) => n * radius))
        .fill(0xffd95a)
        .stroke({ width: 1.5, color: 0xb98a1c, join: "round" });
    },
    light: 0xfff0a8,
    line: 0x56688c,
    solid: false,
    halfHeight: round,
    noise: ["zap"],
    sounds: ["ZAP!"],
    burst: (effects, at) => {
      effects.lightning({ x: at.x + randomBetween(-20, 20), y: at.y - 90 }, at);
      effects.sparkles(at, 8, 24, [0xfff3a6, 0xffffff]);
    },
  }),
  // A cannonball full of water.
  pirate: () => ({
    draw: (radius) =>
      new Graphics()
        .circle(0, 0, radius)
        .fill(0x3d4358)
        .stroke({ width: Math.max(1.8, radius * 0.14), color: 0x14151f })
        .ellipse(-radius * 0.36, -radius * 0.4, radius * 0.28, radius * 0.17)
        .fill({ color: 0xffffff, alpha: 0.75 }),
    light: 0x9bd8f7,
    line: 0x2f6fa8,
    solid: true,
    halfHeight: round,
    noise: ["boom"],
    sounds: ["KABOOM!"],
    burst: (effects, at) => effects.splash(at, 0, -1, 0x7fd0f7, 14),
  }),
  elf: () => spell(0xffffff, 0xc9a8ff, 0x7a5cc4, ["PING!"], "sparkle"),
  mage: () => ({
    ...spell(0xfff3c4, 0xff9a4c, 0xc0392b, ["BOOM!"], "boom"),
    burst: (effects, at) => effects.puff(at, 1.5),
  }),
  // It's a fly. It was saving it for later.
  frog: () => ({
    draw: (radius) => {
      const g = new Graphics();
      for (const side of [-1, 1])
        g.ellipse(side * radius * 0.55, -radius * 0.5, radius * 0.5, radius * 0.3)
          .fill({ color: 0xdff3ff, alpha: 0.85 })
          .stroke({ width: 1.5, color: 0x4a5568 });
      g.ellipse(0, 0.1 * radius, radius * 0.62, radius * 0.5)
        .fill(0x4a5568)
        .stroke({ width: 2, color: 0x232a38 });
      for (const side of [-1, 1])
        g.circle(side * radius * 0.26, -radius * 0.08, radius * 0.18)
          .fill(0xffffff)
          .circle(side * radius * 0.26, -radius * 0.06, radius * 0.08)
          .fill(0x232a38);
      return g;
    },
    light: 0xbfe3a0,
    line: 0x3f7a4a,
    solid: true,
    halfHeight: (radius) => radius * 0.6,
    noise: ["pop"],
    sounds: ["BZZT!"],
    burst: (effects, at) => effects.sparkles(at, 8, 22, [0xbfe3a0, 0xffffff]),
  }),
  penguin: () => ({
    draw: (radius) => ball(radius * 0.9, 0xf4fbff, 0x7fb2d6),
    light: 0xe3f4ff,
    line: 0x4b86b4,
    solid: false,
    halfHeight: round,
    noise: ["thud"],
    sounds: ["POFF!"],
    burst: (effects, at) => {
      for (let i = 0; i < 10; i++) effects.snow({ x: at.x + randomBetween(-26, 26), y: at.y + randomBetween(-20, 14) });
      effects.chips(at, 0, -0.6, 6, [0xffffff, 0xe3f4ff, 0xbfdcf0], 0x8fc4ea);
    },
  }),
  // A ball of its own yarn. It'll want that back.
  spider: () => ({
    draw: (radius) => {
      const g = ball(radius * 0.95, 0x7fe3d7, 0x1f8f86);
      for (const bend of [-0.55, 0, 0.55])
        g.moveTo(-radius * 0.65, radius * (bend - 0.1))
          .quadraticCurveTo(0, radius * (bend + 0.35), radius * 0.65, radius * (bend - 0.1))
          .stroke({ width: Math.max(1.4, radius * 0.1), color: 0x1f8f86, alpha: 0.7, cap: "round" });
      return g;
    },
    light: 0x7fe3d7,
    line: 0x1f8f86,
    solid: true,
    halfHeight: round,
    noise: ["pop"],
    sounds: ["FWUMP!"],
    burst: (effects, at) => effects.sparkles(at, 8, 22, [0x7fe3d7, 0xffc45c, 0xffffff]),
  }),
  // Its favorite squeaky ball.
  fox: () => ({
    draw: (radius) => squeakyBall(radius * 0.95),
    light: 0xffd76a,
    line: 0x1f6f78,
    solid: false,
    halfHeight: round,
    noise: ["boing"],
    sounds: ["SQUEAK!"],
    burst: (effects, at) => effects.sparkles(at, 10, 24, [0x4fc0c4, 0xffd76a, 0xffffff]),
  }),
  // The gauntlet. This means a duel.
  knight: () => ({
    draw: (radius) => {
      const r = radius;
      const edge = { width: Math.max(1.6, r * 0.13), color: 0x1d1f2b, join: "round", cap: "round" } as const;
      return new Graphics()
        .poly([-r * 0.95, -r * 0.62, -r * 0.2, -r * 0.42, -r * 0.2, r * 0.42, -r * 0.95, r * 0.62])
        .fill(0x2b2d3b)
        .stroke(edge)
        .roundRect(-r * 0.3, -r * 0.66, r * 1.25, r * 1.32, r * 0.5)
        .fill(0xc2cad8)
        .stroke(edge)
        .moveTo(r * 0.35, -r * 0.22)
        .lineTo(r * 0.9, -r * 0.22)
        .moveTo(r * 0.35, r * 0.2)
        .lineTo(r * 0.9, r * 0.2)
        .stroke({ ...edge, width: edge.width * 0.7 })
        .moveTo(-r * 0.62, -r * 0.44)
        .lineTo(-r * 0.62, r * 0.44)
        .stroke({ ...edge, color: 0xc9283a });
    },
    light: 0xf1f5fb,
    line: 0x5d6579,
    solid: true,
    halfHeight: (radius) => radius * 0.66,
    noise: ["clack", "thud"],
    sounds: ["CLANK!"],
    burst: (effects, at, nx, ny) => effects.chips(at, nx, ny, 6, [0xf1f5fb, 0xffe28a, 0xc2cad8]),
  }),
  // Something he had to spare.
  zombie: () => ({
    draw: (radius) => drawBone(radius),
    light: 0xfffaf0,
    line: 0x7d6c52,
    solid: true,
    halfHeight: (radius) => radius * 0.4,
    noise: ["clack"],
    sounds: ["BONK!"],
    burst: (effects, at, nx, ny) => effects.chips(at, nx, ny, 6, [0xfffaf0, 0xc6e09a, 0xf58a3c]),
  }),
  // Always asks for no pickles. This is why.
  guardian: () => ({
    draw: (radius) => drawPickle(radius),
    light: 0xb5d96b,
    line: 0x37591c,
    solid: false,
    halfHeight: (radius) => radius,
    noise: ["spit"],
    sounds: ["PICKLE!"],
    burst: (effects, at) => effects.sparkles(at, 9, 22, [0x6fa83a, 0xb5d96b, 0xffffff]),
  }),
  // Loose change.
  bunny: () => ({
    draw: (radius) => drawCoin(radius),
    light: 0xffe9a8,
    line: 0x7d5210,
    solid: true,
    halfHeight: (radius) => radius,
    noise: ["clack", "sparkle"],
    sounds: ["CLINK!"],
    burst: (effects, at) => effects.sparkles(at, 9, 22, [0xffcf4d, 0xffe9a8, 0xffffff]),
  }),
  // A puff of cotton candy. The sweetest way to get hit.
  reindeer: () => ({
    draw: (radius) => {
      const g = new Graphics();
      const puffs = [
        [-0.42, 0.18, 0xd8bdf8],
        [0.42, 0.18, 0xffc0de],
        [0, -0.36, 0xffc0de],
      ] as const;
      const edge = Math.max(2, radius * 0.14);
      for (const [x, y] of puffs) g.circle(x * radius, y * radius, radius * 0.56 + edge / 2).fill(0xb0608c);
      for (const [x, y, color] of puffs) g.circle(x * radius, y * radius, radius * 0.56 - edge / 2).fill(color);
      return g;
    },
    light: 0xffc0de,
    line: 0xb0608c,
    solid: false,
    halfHeight: round,
    noise: ["pop"],
    sounds: ["FLOOF!"],
    burst: (effects, at) => effects.sparkles(at, 12, 26, [0xffc0de, 0xd8bdf8, 0xffffff]),
  }),
  ghost: () => spell(0xffffff, 0xb9aaff, 0x6d5ccf, ["BOO!"], "whoosh"),
};

export const ammoFor = (id: string): Ammo => (AMMO[id] ?? AMMO.droplet)();

/** Every word that can pop up over the cursor (translated in pt.ts). */
export const HIT_WORDS: readonly string[] = [...new Set(Object.values(AMMO).flatMap((ammo) => ammo().sounds))];
