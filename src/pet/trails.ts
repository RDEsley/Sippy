/**
 * Stardust, learned at level 50: what a thrown pet leaves behind. Every pet has
 * a trail of its own, and the special ones go all out, with ribbons of light
 * and things that come alive for a moment.
 */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { pick, randomBetween } from "../shared/math";
import type { Effects, Motion } from "./Effects";
import { flame, TAU } from "./showKit";

// --- Ribbons ----------------------------------------------------------------------

interface Layer {
  color: number;
  /** Width at the head, in px. */
  width: number;
  alpha: number;
}

interface RibbonSpec {
  layers: readonly Layer[];
  /** How long each bit of it lasts. */
  lifeMs: number;
  /** Sways this far from the path, in px, `pace` radians per ms. */
  wave?: number;
  pace?: number;
  /** Where in the sway it starts: two half a turn apart braid together. */
  phase?: number;
}

interface Knot {
  x: number;
  y: number;
  age: number;
}

/** A band of light that follows the pet and thins out behind it. */
class Ribbon {
  private knots: Knot[] = [];
  private view: Graphics | null = null;
  private clock = 0;

  constructor(
    private readonly effects: Effects,
    private readonly spec: RibbonSpec,
  ) {}

  add(at: Point, vx: number, vy: number, s: number, deltaMs: number): void {
    const { wave = 0, pace = 0.012, phase = 0 } = this.spec;
    this.clock += deltaMs;
    const speed = Math.hypot(vx, vy) || 1;
    const sway = Math.sin(this.clock * pace + phase) * wave * s;
    const next = { x: at.x - (vy / speed) * sway, y: at.y + (vx / speed) * sway, age: 0 };
    const last = this.knots[this.knots.length - 1];
    // A new throw doesn't join up with the last one.
    if (last && Math.hypot(next.x - last.x, next.y - last.y) > 240) this.knots = [];
    this.knots.push(next);
    if (!this.view || this.view.destroyed) this.show(s);
  }

  private show(s: number): void {
    const view = new Graphics();
    this.view = view;
    this.effects.thing(
      view,
      { x: 0, y: 0 },
      {
        lifeMs: 1000,
        fade: "none",
        tick: (p, deltaMs) => {
          for (const knot of this.knots) knot.age += deltaMs;
          this.knots = this.knots.filter((knot) => knot.age < this.spec.lifeMs);
          // It lasts for as long as there's some of it left.
          p.lifeMs = this.knots.length ? 1000 : 0;
          this.draw(view, s);
        },
      },
    );
  }

  private draw(g: Graphics, s: number): void {
    g.clear();
    const { knots } = this;
    if (knots.length < 3) return;
    for (const { color, width, alpha } of this.spec.layers) {
      const left: number[] = [];
      const right: [number, number][] = [];
      knots.forEach((knot, i) => {
        const a = knots[Math.max(0, i - 1)];
        const b = knots[Math.min(knots.length - 1, i + 1)];
        const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const k = (width * s * Math.max(0, 1 - knot.age / this.spec.lifeMs)) / 2;
        const nx = (-(b.y - a.y) / length) * k;
        const ny = ((b.x - a.x) / length) * k;
        left.push(knot.x + nx, knot.y + ny);
        right.push([knot.x - nx, knot.y - ny]);
      });
      g.poly([...left, ...right.reverse().flat()]).fill({ color, alpha });
    }
  }
}

// --- Shapes -----------------------------------------------------------------------

const INK = 0x2a2440;

const star = (r: number, color: number, points = 4): Graphics =>
  new Graphics().star(0, 0, points, r, r * (points === 4 ? 0.32 : 0.46)).fill(color);

const dot = (r: number, color: number, alpha = 1): Graphics => new Graphics().circle(0, 0, r).fill({ color, alpha });

const glint = (r: number, color: number): Graphics =>
  new Graphics()
    .circle(0, 0, r * 0.9)
    .fill({ color, alpha: 0.22 })
    .star(0, 0, 4, r, r * 0.2)
    .fill(0xffffff);

function blossom(r: number, color: number, heart = 0xffd66b): Graphics {
  const g = new Graphics();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU - Math.PI / 2;
    g.circle(Math.cos(a) * r * 0.75, Math.sin(a) * r * 0.75, r * 0.62).fill(color);
  }
  return g.circle(0, 0, r * 0.42).fill(heart);
}

const petal = (r: number, color: number): Graphics => new Graphics().ellipse(0, 0, r, r * 0.55).fill(color);

const bubble = (r: number, color: number): Graphics =>
  new Graphics()
    .circle(0, 0, r)
    .fill({ color, alpha: 0.18 })
    .stroke({ width: 1.4, color, alpha: 0.95 })
    .circle(-r * 0.35, -r * 0.35, r * 0.24)
    .fill(0xffffff);

const drop = (r: number, color: number, line: number): Graphics =>
  new Graphics()
    .moveTo(0, -r * 1.5)
    .bezierCurveTo(r * 0.5, -r * 0.7, r, -r * 0.2, r, r * 0.2)
    .bezierCurveTo(r, r * 1.2, -r, r * 1.2, -r, r * 0.2)
    .bezierCurveTo(-r, -r * 0.2, -r * 0.5, -r * 0.7, 0, -r * 1.5)
    .fill(color)
    .stroke({ width: 1.2, color: line })
    .circle(-r * 0.35, 0, r * 0.24)
    .fill(0xffffff);

function snowflake(r: number, color: number): Graphics {
  const g = new Graphics();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const x = Math.cos(a);
    const y = Math.sin(a);
    g.moveTo(0, 0)
      .lineTo(x * r, y * r)
      .moveTo(x * r * 0.55, y * r * 0.55)
      .lineTo(Math.cos(a + 0.5) * r * 0.82, Math.sin(a + 0.5) * r * 0.82)
      .moveTo(x * r * 0.55, y * r * 0.55)
      .lineTo(Math.cos(a - 0.5) * r * 0.82, Math.sin(a - 0.5) * r * 0.82);
  }
  return g.stroke({ width: 1.3, color, cap: "round" });
}

const coin = (r: number): Graphics =>
  new Graphics()
    .circle(0, 0, r)
    .fill(0xffc93c)
    .stroke({ width: 1.4, color: 0x9a6a12 })
    .circle(0, 0, r * 0.62)
    .stroke({ width: 1.1, color: 0xfff0a8 })
    .star(0, 0, 4, r * 0.5, r * 0.16)
    .fill(0xfff7d0);

const chip = (r: number, color: number): Graphics =>
  new Graphics()
    .poly([-r, r * 0.3, -r * 0.3, -r * 0.9, r, -r * 0.2, r * 0.4, r * 0.8])
    .fill(color)
    .stroke({ width: 1.3, color: 0x4e5461, join: "round" });

const leaf = (r: number, color: number): Graphics =>
  new Graphics()
    .moveTo(-r, 0)
    .quadraticCurveTo(0, -r * 0.9, r, 0)
    .quadraticCurveTo(0, r * 0.9, -r, 0)
    .fill(color)
    .moveTo(-r, 0)
    .lineTo(r * 0.6, 0)
    .stroke({ width: 1, color: 0xffffff, alpha: 0.7 });

/** A lily pad, with its notch, and a flower on some. */
function lilyPad(r: number): Graphics {
  const g = new Graphics()
    .moveTo(0, 0)
    .arc(0, 0, r, -0.2, TAU - 0.9)
    .closePath()
    .fill(0x5cbf62)
    .stroke({ width: 1.4, color: 0x2f7a43, join: "round" });
  if (Math.random() < 0.45)
    for (let i = 0; i < 5; i++) g.circle((i - 2) * 1.8, -Math.abs(2 - i) - 1, 2.6).fill(0xffb3d1);
  return g.circle(0, -2, 1.8).fill(0xffe27a);
}

function cloudlet(r: number, color: number): Graphics {
  const g = new Graphics();
  const lumps: [number, number, number][] = [
    [-0.7, 0.15, 0.55],
    [0, -0.2, 0.72],
    [0.72, 0.12, 0.55],
    [0, 0.25, 0.6],
  ];
  for (const [x, y, k] of lumps) g.circle(x * r, y * r, k * r + 1.5).fill(0x9db4dc);
  for (const [x, y, k] of lumps) g.circle(x * r, y * r, k * r).fill(color);
  return g;
}

const dango = (r: number, color: number): Graphics =>
  new Graphics()
    .circle(0, 0, r)
    .fill(color)
    .stroke({ width: 1.3, color: 0xb87a8a })
    .circle(-r * 0.3, -r * 0.35, r * 0.3)
    .fill({ color: 0xffffff, alpha: 0.85 })
    .circle(-r * 0.3, r * 0.15, r * 0.11)
    .circle(r * 0.3, r * 0.15, r * 0.11)
    .fill(INK);

/** A sword's cut left in the air: a thin bright crescent. */
const slash = (r: number): Graphics =>
  new Graphics()
    .moveTo(-r, -r * 0.5)
    .quadraticCurveTo(r * 0.7, 0, -r, r * 0.5)
    .quadraticCurveTo(r * 1.35, 0, -r, -r * 0.5)
    .fill({ color: 0xf1f5fb, alpha: 0.95 })
    .stroke({ width: 1, color: 0x8fa3c8 });

/** A jagged spark, `core` inside a `rim`. */
function crackle(r: number, core: number, rim: number): Graphics {
  const points: number[] = [];
  for (let i = 0; i <= 4; i++) points.push(-r + (i / 4) * r * 2, i % 4 === 0 ? 0 : randomBetween(-r, r) * 0.55);
  const g = new Graphics();
  for (const [width, color] of [
    [5, rim],
    [2, core],
  ] as const) {
    g.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
    g.stroke({ width, color, cap: "round", join: "miter" });
  }
  return g;
}

/** A tiny slime with a face, made to bounce. */
function slimelet(r: number): Graphics {
  return new Graphics()
    .moveTo(-r, r * 0.55)
    .bezierCurveTo(-r * 1.1, -r * 0.5, -r * 0.4, -r, 0, -r)
    .bezierCurveTo(r * 0.4, -r, r * 1.1, -r * 0.5, r, r * 0.55)
    .quadraticCurveTo(0, r * 0.95, -r, r * 0.55)
    .fill({ color: 0xa7c8ec, alpha: 0.96 })
    .stroke({ width: 1.4, color: 0x5f8ec4 })
    .ellipse(-r * 0.35, -r * 0.4, r * 0.22, r * 0.16)
    .fill(0xffffff)
    .circle(-r * 0.3, r * 0.05, r * 0.12)
    .circle(r * 0.3, r * 0.05, r * 0.12)
    .fill(INK);
}

/** A goldfish made of lantern light, facing right. */
function goldfish(r: number): Graphics {
  return new Graphics()
    .circle(0, 0, r * 1.6)
    .fill({ color: 0xffb347, alpha: 0.14 })
    .moveTo(-r * 0.7, 0)
    .bezierCurveTo(-r * 1.5, -r * 1, -r * 1.9, -r * 0.6, -r * 1.6, 0)
    .bezierCurveTo(-r * 1.9, r * 0.6, -r * 1.5, r * 1, -r * 0.7, 0)
    .fill({ color: 0xffd9a0, alpha: 0.9 })
    .ellipse(0, 0, r, r * 0.62)
    .fill(0xff9a4c)
    .ellipse(0, r * 0.2, r * 0.7, r * 0.3)
    .fill({ color: 0xffd9a0, alpha: 0.9 })
    .circle(r * 0.5, -r * 0.12, r * 0.18)
    .fill(INK)
    .circle(r * 0.55, -r * 0.18, r * 0.07)
    .fill(0xffffff);
}

/** A paper seal with its red writing. */
const paperSeal = (r: number): Graphics =>
  new Graphics()
    .rect(-r * 0.5, -r, r, r * 2)
    .fill(0xfff4d6)
    .stroke({ width: 1.1, color: 0x8a7650 })
    .circle(0, -r * 0.45, r * 0.24)
    .stroke({ width: 1.2, color: 0xd0344a })
    .moveTo(0, -r * 0.1)
    .lineTo(0, r * 0.75)
    .moveTo(-r * 0.22, r * 0.2)
    .lineTo(r * 0.22, r * 0.2)
    .moveTo(-r * 0.22, r * 0.5)
    .lineTo(r * 0.22, r * 0.5)
    .stroke({ width: 1.2, color: 0xd0344a });

/** A spell circle, small enough to leave by the dozen. */
function sigil(r: number, color: number): Graphics {
  const g = new Graphics()
    .circle(0, 0, r)
    .stroke({ width: 1.6, color })
    .circle(0, 0, r * 0.72)
    .stroke({ width: 1, color, alpha: 0.8 });
  for (const turn of [0, Math.PI]) {
    const points: number[] = [];
    for (let i = 0; i < 3; i++) {
      const a = turn + (i / 3) * TAU - Math.PI / 2;
      points.push(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72);
    }
    g.poly(points).stroke({ width: 1, color, alpha: 0.85 });
  }
  return g;
}

/** A lettuce leaf, a slice of tomato, a pickle or half a bun. */
function burgerBit(r: number): Graphics {
  const kind = Math.floor(Math.random() * 4);
  const g = new Graphics();
  if (kind === 0) {
    g.moveTo(-r, r * 0.4)
      .bezierCurveTo(-r, -r * 0.9, r, -r * 0.9, r, r * 0.4)
      .closePath()
      .fill(0xd9913f)
      .stroke({ width: 1.3, color: 0x7a4a1c });
    for (const x of [-0.4, 0.05, 0.45]) g.ellipse(x * r, -r * 0.2, 1.4, 0.9).fill(0xfff1c8);
  } else if (kind === 1)
    g.circle(0, 0, r * 0.8)
      .fill(0xe5484d)
      .stroke({ width: 1.3, color: 0x8c1d2c })
      .circle(0, 0, r * 0.4)
      .stroke({ width: 1.2, color: 0xffb3ae });
  else if (kind === 2)
    g.circle(0, 0, r * 0.65)
      .fill(0x8fbf4a)
      .stroke({ width: 1.3, color: 0x4f7a22 })
      .circle(0, 0, r * 0.25)
      .fill(0xcfe89a);
  else {
    g.moveTo(-r, 0);
    for (let i = 0; i < 4; i++) g.quadraticCurveTo(-r + (i + 0.5) * (r / 2), -r * 0.8, -r + (i + 1) * (r / 2), 0);
    g.quadraticCurveTo(0, r * 0.8, -r, 0)
      .fill(0x6fcf5f)
      .stroke({ width: 1.2, color: 0x357a2c });
  }
  return g;
}

const bone = (r: number): Graphics => {
  const g = new Graphics().rect(-r, -r * 0.22, r * 2, r * 0.44).fill(0xfdf6e3);
  for (const x of [-r, r]) for (const y of [-r * 0.28, r * 0.28]) g.circle(x, y, r * 0.34);
  return g.fill(0xfdf6e3).stroke({ width: 1, color: 0x8d7f64 });
};

// --- What each pet leaves ---------------------------------------------------------

/** What a bit of the trail knows about the throw it's part of. */
interface Kit {
  /** Somewhere around the middle of the pet. */
  near(spread?: number): Point;
  readonly vx: number;
  readonly vy: number;
  /** The pet's size. */
  readonly s: number;
  add(view: Container, motion: Motion, at?: Point): void;
}

interface Emitter {
  every: number;
  emit(kit: Kit): void;
}

interface TrailStyle {
  ribbons?: readonly RibbonSpec[];
  emitters: readonly Emitter[];
}

const every = (ms: number, emit: Emitter["emit"]): Emitter => ({ every: ms, emit });

/** Left where it was born: it drifts a little, turns and fades. */
const linger =
  (make: (s: number) => Container, lifeMs = 750, extra: Partial<Motion> = {}): Emitter["emit"] =>
  (kit) =>
    kit.add(make(kit.s), {
      vx: randomBetween(-0.03, 0.03),
      vy: randomBetween(-0.03, 0.02),
      spin: randomBetween(-0.006, 0.006),
      lifeMs: lifeMs * randomBetween(0.8, 1.2),
      ...extra,
    });

/** Drops out of it and falls to the floor, bouncing. */
const shed =
  (make: (s: number) => Container, bounce = 0.4, lifeMs = 1300): Emitter["emit"] =>
  (kit) =>
    kit.add(make(kit.s), {
      vx: -kit.vx * 0.12 + randomBetween(-0.09, 0.09),
      vy: -kit.vy * 0.1 + randomBetween(-0.16, 0.02),
      gravity: 0.0012,
      spin: randomBetween(-0.012, 0.012),
      bounce,
      radius: 4,
      lifeMs: lifeMs * randomBetween(0.8, 1.2),
    });

/** Pops open where it was left and shrinks away. */
const bloom =
  (make: (s: number) => Container, lifeMs = 900, spin = 0.002): Emitter["emit"] =>
  (kit) => {
    const view = make(kit.s);
    view.scale.set(0);
    kit.add(view, {
      vy: randomBetween(-0.015, 0.01),
      spin: pick([-spin, spin]),
      lifeMs: lifeMs * randomBetween(0.85, 1.15),
      fade: "end",
      tick: (p) => {
        const t = 1 - p.lifeMs / p.maxLifeMs;
        view.scale.set(Math.sin(Math.min(1, t * 2.6) * (Math.PI / 2)) * (1 - Math.max(0, t - 0.6) * 1.8));
      },
    });
  };

const glow = (color: number, width: number, alpha = 0.3): Layer => ({ color, width, alpha });

const TRAILS: Readonly<Record<string, TrailStyle>> = {
  // --- Common -------------------------------------------------------------------
  mochi: {
    emitters: [
      every(
        110,
        shed((s) => dango(randomBetween(4.5, 6.5) * s, pick([0xffd1dc, 0xffffff, 0xcdeab0])), 0.6),
      ),
      every(
        55,
        linger((s) => petal(randomBetween(3.5, 5) * s, pick([0xffc2d4, 0xffe3ec])), 900, { vy: 0.03 }),
      ),
    ],
  },
  frog: {
    emitters: [
      every(
        120,
        bloom((s) => lilyPad(randomBetween(7, 10) * s), 900, 0.0015),
      ),
      every(
        60,
        linger((s) => bubble(randomBetween(3, 6) * s, 0x7fd88a), 800, { vy: -0.04, spin: 0 }),
      ),
    ],
  },
  penguin: {
    emitters: [
      every(
        60,
        linger((s) => snowflake(randomBetween(4, 7.5) * s, pick([0xffffff, 0x9fd8ff])), 1100, { vy: 0.035 }),
      ),
      every(
        130,
        shed((s) => chip(randomBetween(3, 4.5) * s, 0xcdeeff), 0.25, 900),
      ),
    ],
  },
  rock: {
    emitters: [
      every(
        75,
        shed((s) => chip(randomBetween(3, 5.5) * s, pick([0xc6ccd6, 0xa8aeba, 0xe0c7a4])), 0.45),
      ),
      every(
        60,
        linger((s) => dot(randomBetween(4, 7) * s, 0xd9d0c0, 0.7), 500, { grow: 0.0014, spin: 0 }),
      ),
    ],
  },
  spider: {
    ribbons: [{ layers: [glow(0xffffff, 2.4, 0.9)], lifeMs: 700, wave: 5, pace: 0.02 }],
    emitters: [
      every(
        75,
        linger((s) => glint(randomBetween(3.5, 6) * s, 0xbfe6ff), 800, { vy: 0.02 }),
      ),
      every(
        190,
        bloom((s) => sigil(randomBetween(5, 8) * s, 0xf4f6ff), 900),
      ),
    ],
  },
  bunny: {
    emitters: [
      every(
        85,
        shed((s) => coin(randomBetween(4.5, 6) * s), 0.55, 1200),
      ),
      every(
        50,
        linger((s) => star(randomBetween(3, 5.5) * s, pick([0xffe08a, 0xffffff])), 600),
      ),
    ],
  },

  // --- Rare ---------------------------------------------------------------------
  droplet: {
    ribbons: [{ layers: [glow(0x7fd4ff, 17, 0.28), glow(0xbfe9ff, 7, 0.75)], lifeMs: 420, wave: 4 }],
    emitters: [
      every(
        60,
        shed((s) => drop(randomBetween(2.8, 4.6) * s, 0x7fd4ff, 0x2a8fd6), 0.15, 900),
      ),
      every(
        120,
        linger((s) => bubble(randomBetween(3.5, 7) * s, 0x9be3ff), 900, { vy: -0.035, spin: 0 }),
      ),
    ],
  },
  cloud: {
    ribbons: [0xff8f8f, 0xffd166, 0x8ef0a8, 0x7cc8ff].map((color, i) => ({
      layers: [glow(color, 4.5, 0.75)],
      lifeMs: 480,
      wave: 7.5 - i * 5,
      pace: 0,
      phase: Math.PI / 2,
    })),
    emitters: [
      every(
        105,
        bloom((s) => cloudlet(randomBetween(6, 10) * s, 0xffffff), 800, 0),
      ),
      every(
        140,
        linger((s) => crackle(randomBetween(6, 9) * s, 0xfff7c2, 0xffc93c), 260),
      ),
    ],
  },
  fox: {
    ribbons: [{ layers: [glow(0xff8a3c, 14, 0.25), glow(0xffd9a0, 5, 0.7)], lifeMs: 400, wave: 6 }],
    emitters: [
      every(
        90,
        linger(
          (s) =>
            flame(
              randomBetween(6, 9.5) * s,
              Math.random() < 0.5 ? [0x4aa8ff, 0x9fe0ff, 0xffffff] : [0xff6a2c, 0xffb347, 0xfff0b0],
            ),
          650,
          { spin: 0, vy: -0.035 },
        ),
      ),
      every(
        140,
        shed((s) => leaf(randomBetween(4, 6) * s, pick([0xff9a4c, 0xffc84a])), 0.1, 1200),
      ),
    ],
  },
  knight: {
    ribbons: [{ layers: [glow(0xc9d6f2, 11, 0.24), glow(0xffffff, 3, 0.85)], lifeMs: 300 }],
    emitters: [
      every(95, (kit) => {
        const view = slash(randomBetween(9, 15) * kit.s);
        view.rotation = Math.atan2(kit.vy, kit.vx) + randomBetween(-0.9, 0.9);
        kit.add(view, { lifeMs: 300, grow: 0.0016, fade: "linear" });
      }),
      every(
        55,
        shed((s) => star(randomBetween(2.6, 4) * s, pick([0xffd166, 0xff8a4c])), 0.3, 700),
      ),
      every(
        190,
        bloom((s) => sigil(randomBetween(6, 8) * s, 0x7cc8ff), 700, 0.006),
      ),
    ],
  },
  zombie: {
    emitters: [
      every(
        70,
        shed((s) => drop(randomBetween(2.8, 4.6) * s, 0x8fe06a, 0x3f7a2c), 0.05, 1100),
      ),
      every(
        210,
        shed((s) => bone(randomBetween(5, 7) * s), 0.5, 1300),
      ),
      every(
        60,
        linger((s) => dot(randomBetween(4, 8) * s, 0xb6e89a, 0.45), 800, { grow: 0.0012, vy: -0.035 }),
      ),
    ],
  },
  guardian: {
    ribbons: [{ layers: [glow(0xe4574f, 13, 0.26), glow(0xffd36b, 4, 0.8)], lifeMs: 320 }],
    emitters: [
      every(
        75,
        shed((s) => burgerBit(randomBetween(5, 7.5) * s), 0.35, 1300),
      ),
      every(
        100,
        linger((s) => star(randomBetween(3, 5) * s, 0xffd36b, 5), 600),
      ),
    ],
  },

  // --- Special ------------------------------------------------------------------
  // Lumi: two braided ribbons of starlight, blue flowers and little circles.
  elf: {
    ribbons: [
      { layers: [glow(0x9fc4ff, 13, 0.24), glow(0xffffff, 3.4, 0.95)], lifeMs: 800, wave: 15, pace: 0.014 },
      {
        layers: [glow(0xc9a8ff, 13, 0.24), glow(0xdfe8ff, 3.4, 0.95)],
        lifeMs: 800,
        wave: 15,
        pace: 0.014,
        phase: Math.PI,
      },
    ],
    emitters: [
      every(
        75,
        bloom((s) => blossom(randomBetween(6, 9.5) * s, pick([0x7fb2ff, 0x9cc4ff, 0xffffff, 0xd9c8ff])), 1500),
      ),
      every(
        45,
        linger((s) => glint(randomBetween(4, 9) * s, 0x9fd8ff), 900),
      ),
      every(
        170,
        bloom((s) => sigil(randomBetween(11, 15) * s, 0xdfe8ff), 1000, 0.004),
      ),
      every(
        85,
        linger((s) => petal(randomBetween(3.5, 5) * s, pick([0x9cc4ff, 0xffffff])), 1400, { vy: 0.035 }),
      ),
    ],
  },
  // Kaboo: a comet of fire that keeps going off along the way.
  mage: {
    ribbons: [
      {
        layers: [glow(0x8c1d2c, 30, 0.22), glow(0xe0402f, 19, 0.55), glow(0xff9a4c, 10, 0.85), glow(0xfff0b0, 4, 1)],
        lifeMs: 520,
        wave: 3,
        pace: 0.03,
      },
    ],
    emitters: [
      every(130, (kit) => {
        const at = kit.near(1.2);
        const boom = new Graphics()
          .star(0, 0, 9, 14 * kit.s, 7 * kit.s)
          .fill(0xffd166)
          .circle(0, 0, 6 * kit.s)
          .fill(0xfff7d8);
        boom.scale.set(0.3);
        kit.add(boom, { lifeMs: 240, grow: 0.0045, spin: 0.006, fade: "linear" }, at);
        const wave = new Graphics().circle(0, 0, 9 * kit.s).stroke({ width: 2.4, color: 0xff6a3c });
        kit.add(wave, { lifeMs: 380, grow: 0.005, fade: "linear" }, at);
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * TAU + Math.random();
          kit.add(
            dot(2 * kit.s, pick([0xffe08a, 0xff7b3d])),
            { vx: Math.cos(a) * 0.14, vy: Math.sin(a) * 0.14, gravity: 0.0006, lifeMs: 550 },
            at,
          );
        }
      }),
      every(
        50,
        linger((s) => dot(randomBetween(5, 9) * s, 0x3a2730, 0.4), 800, { grow: 0.0016, vy: -0.04, spin: 0 }),
      ),
      every(
        40,
        linger((s) => star(randomBetween(3, 5.5) * s, pick([0xff4d3d, 0xffb347, 0xfff0b0])), 550),
      ),
    ],
  },
  // Wisp: a cold veil, paper seals and lantern goldfish swimming after him.
  ghost: {
    ribbons: [
      { layers: [glow(0x4fc4c0, 26, 0.18), glow(0x8df0e4, 12, 0.35), glow(0xeafffb, 3, 0.85)], lifeMs: 900, wave: 10 },
      { layers: [glow(0xb9aaff, 9, 0.35)], lifeMs: 700, wave: 22, pace: 0.009, phase: 2 },
    ],
    emitters: [
      every(125, (kit) => {
        const fish = goldfish(randomBetween(8.5, 12) * kit.s);
        const side = kit.vx < 0 ? -1 : 1;
        const beat = Math.random() * TAU;
        fish.scale.x = side;
        kit.add(fish, {
          vx: side * randomBetween(0.04, 0.09),
          lifeMs: randomBetween(1300, 1900),
          fade: "end",
          tick: (p, deltaMs) => {
            const age = p.maxLifeMs - p.lifeMs;
            fish.y += Math.sin(age / 130 + beat) * 0.04 * deltaMs;
            fish.rotation = Math.sin(age / 130 + beat) * 0.22;
          },
        });
      }),
      every(
        150,
        linger((s) => paperSeal(randomBetween(7.5, 10) * s), 1100, { vy: 0.04 }),
      ),
      every(
        55,
        linger((s) => dot(randomBetween(2, 4) * s, pick([0x8df0e4, 0xd9d2ff]), 0.9), 900, { vy: -0.05 }),
      ),
    ],
  },
  // Gloop: a ribbon of jelly that sheds little ones, who bounce.
  slime: {
    ribbons: [
      { layers: [glow(0x6f9fd0, 19, 0.45), glow(0xa7c8ec, 13, 0.85), glow(0xffffff, 3, 0.75)], lifeMs: 380, wave: 6 },
    ],
    emitters: [
      every(
        120,
        shed((s) => slimelet(randomBetween(8.5, 12.5) * s), 0.72, 1700),
      ),
      every(
        60,
        linger((s) => bubble(randomBetween(4, 8) * s, 0xbfe2ff), 800, { vy: -0.035, spin: 0 }),
      ),
      every(
        100,
        linger((s) => glint(randomBetween(4, 7) * s, 0xa7c8ec), 700),
      ),
    ],
  },
  // Azul: spring goes where he goes. Pink snow, blossoms and candy light.
  reindeer: {
    ribbons: [
      { layers: [glow(0xff8fc0, 13, 0.3), glow(0xffd6e8, 4.5, 0.95)], lifeMs: 700, wave: 12, pace: 0.013 },
      {
        layers: [glow(0x7cc8ff, 11, 0.28), glow(0xdff1ff, 3.5, 0.9)],
        lifeMs: 700,
        wave: 12,
        pace: 0.013,
        phase: Math.PI,
      },
    ],
    emitters: [
      every(
        70,
        bloom((s) => blossom(randomBetween(4.5, 7.5) * s, pick([0xffa8cc, 0xffd0e4, 0xffffff])), 1300),
      ),
      every(
        45,
        linger((s) => petal(randomBetween(3.5, 5.5) * s, pick([0xffa8cc, 0xffd0e4])), 1500, { vy: 0.045 }),
      ),
      every(
        140,
        linger((s) => snowflake(randomBetween(4.5, 7) * s, 0xffc2dd), 1200, { vy: 0.03 }),
      ),
      every(
        190,
        shed((s) => star(randomBetween(5, 7) * s, 0xffd36b, 5), 0.5, 1100),
      ),
    ],
  },
  // Xaks: a dark red wake that cracks with black lightning, and loose gold.
  pirate: {
    ribbons: [
      {
        layers: [glow(0x14020a, 28, 0.35), glow(0xd0122c, 14, 0.7), glow(0xffd9a0, 3.5, 0.95)],
        lifeMs: 480,
        wave: 5,
        pace: 0.02,
      },
    ],
    emitters: [
      every(60, (kit) => {
        const bolt = crackle(randomBetween(11, 20) * kit.s, 0x14020a, 0xff2a44);
        bolt.rotation = randomBetween(0, TAU);
        kit.add(bolt, { lifeMs: 190, fade: "linear" }, kit.near(1.6));
      }),
      every(
        110,
        shed((s) => coin(randomBetween(4.5, 6.5) * s), 0.55, 1300),
      ),
      every(
        75,
        linger((s) => dot(randomBetween(2.5, 4.5) * s, pick([0x7fd4ff, 0xffffff]), 0.9), 600),
      ),
      every(260, (kit) => {
        const wave = new Graphics().circle(0, 0, 15 * kit.s).stroke({ width: 2.4, color: 0xd0122c });
        kit.add(wave, { lifeMs: 420, grow: 0.005, fade: "linear" }, kit.near(0));
      }),
    ],
  },
};

/** The trail of one pet. Feed it every frame it's in the air; what's left behind fades by itself. */
export class Trail {
  private readonly style: TrailStyle;
  private readonly ribbons: Ribbon[];
  private readonly waits: number[];

  constructor(
    private readonly effects: Effects,
    readonly pet: string,
  ) {
    this.style = TRAILS[pet] ?? TRAILS.droplet;
    this.ribbons = (this.style.ribbons ?? []).map((spec) => new Ribbon(effects, spec));
    this.waits = this.style.emitters.map(() => 0);
  }

  /** `at` is the middle of the pet, `half` half its width, `s` its size. */
  update(deltaMs: number, at: Point, vx: number, vy: number, half: number, s: number): void {
    for (const ribbon of this.ribbons) ribbon.add(at, vx, vy, s, deltaMs);
    const kit: Kit = {
      vx,
      vy,
      s,
      near: (spread = 0.7) => ({
        x: at.x + randomBetween(-half, half) * spread,
        y: at.y + randomBetween(-half, half) * spread,
      }),
      add: (view, motion, where) => this.effects.thing(view, where ?? kit.near(), motion),
    };
    // Barely moving, it only lets a little fall.
    const pace = Math.min(1, 0.3 + Math.hypot(vx, vy));
    this.style.emitters.forEach((emitter, i) => {
      this.waits[i] -= deltaMs * pace;
      if (this.waits[i] > 0) return;
      this.waits[i] = emitter.every;
      emitter.emit(kit);
    });
  }
}

/** The pets with a trail of their own. */
export const TRAIL_PETS: readonly string[] = Object.keys(TRAILS);
