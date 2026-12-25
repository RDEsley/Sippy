/**
 * The will of a king, for everyone to see: black lightning with a burning
 * edge, fire, stones that forget how to fall, and the black shape of a man who
 * only opened his eyes. His entrance, his hobbies and his ultimate use it.
 */
import { ColorMatrixFilter, Container, Graphics, Rectangle } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp, lerp, pick, randomBetween } from "../shared/math";
import type { Character } from "./characters";
import type { Expression } from "./Face";
import { bodyOf, faceOf } from "./petImages";
import type { PetHandle } from "./hobbies";
import { easeOut, overshoot, part, TAU, type Props } from "./showKit";
import { XaksBody, type XaksPose } from "./xaksBody";

export const HAKI = {
  bright: 0xff2a3a,
  red: 0xd0122c,
  deep: 0x6d0814,
  black: 0x0b0206,
  hot: 0xffc2b8,
} as const;

/** From one color to another. */
export function blend(from: number, to: number, t: number): number {
  const channel = (shift: number): number =>
    Math.round(lerp((from >> shift) & 255, (to >> shift) & 255, clamp(t, 0, 1))) << shift;
  return channel(16) | channel(8) | channel(0);
}

/** A light that fades to nothing at its edge, much softer than `glow`. */
export function haze(radius: number, color: number, strength = 0.05, rings = 16): Graphics {
  const g = new Graphics();
  for (let i = rings; i > 0; i--) g.circle(0, 0, (radius * i) / rings).fill({ color, alpha: strength });
  return g;
}

// --- Lightning ------------------------------------------------------------------------

/** A stretch of a bolt: a broken line, thick at its root and gone at its tip. */
interface Limb {
  points: (Point & { w: number })[];
  angle: number;
}

function grow(from: Point, angle: number, length: number, width: number, depth = 0, limbs: Limb[] = []): Limb[] {
  const steps = 5 + Math.floor(Math.random() * 3);
  let at = { x: from.x, y: from.y, w: width };
  const points = [at];
  for (let i = 1; i <= steps; i++) {
    const turn = angle + randomBetween(-0.62, 0.62);
    const step = (length / steps) * randomBetween(0.7, 1.3);
    at = {
      x: at.x + Math.cos(turn) * step,
      y: at.y + Math.sin(turn) * step,
      w: width * (1 - i / steps) ** 0.8 * randomBetween(0.8, 1.3),
    };
    points.push(at);
    if (depth < 2 && i > 1 && i < steps && Math.random() < 0.62) {
      const away = turn + pick([-1, 1]) * randomBetween(0.45, 0.95);
      grow(at, away, length * randomBetween(0.3, 0.5), at.w * 0.75, depth + 1, limbs);
    }
  }
  limbs.push({ points, angle });
  return limbs;
}

/** Black inside, burning at the edge. `floor`: nothing goes below it. */
function drawBolt(limbs: readonly Limb[], edge: number, floor: number): Graphics {
  const g = new Graphics();
  for (const [more, color, alpha] of [
    [9, HAKI.bright, 0.16],
    [5, HAKI.bright, 0.3],
    [2.4, HAKI.bright, 1],
    [0, HAKI.black, 1],
  ] as const) {
    for (const { points, angle } of limbs) {
      const [nx, ny] = [-Math.sin(angle), Math.cos(angle)];
      const side = (s: 1 | -1): Point[] =>
        points.map(({ x, y, w }) => {
          const out = (w / 2 + more * edge * (w > 0 ? 1 : 0.2)) * s;
          return { x: x + nx * out, y: Math.min(floor, y + ny * out) };
        });
      g.poly([...side(1), ...side(-1).reverse()]).fill({ color, alpha });
    }
  }
  return g;
}

/** A storm of black bolts. Each one is there for a blink, and never twice in the same place. */
export class Lightning {
  readonly view = new Container();
  private readonly bolts: { g: Graphics; ms: number; lifeMs: number }[] = [];

  /** `edge` is how thick the red around them is: 1 on a bolt as wide as a finger. */
  constructor(
    private readonly edge = 1,
    private readonly floor = Infinity,
  ) {}

  strike(from: Point, angle: number, length: number, width: number, lifeMs = randomBetween(150, 300)): void {
    const g = drawBolt(grow(from, angle, length, width), this.edge, this.floor);
    this.view.addChild(g);
    this.bolts.push({ g, ms: 0, lifeMs });
  }

  /** Bolts out of whatever stands at `at`, `size` px around it. */
  burst(at: Point, size: Point, count: number, length: number, width: number, lifeMs?: number): void {
    const from = randomBetween(0, TAU);
    for (let i = 0; i < count; i++) {
      const a = from + ((i + randomBetween(-0.3, 0.3)) / count) * TAU;
      const root = { x: at.x + Math.cos(a) * size.x, y: at.y + Math.sin(a) * size.y };
      this.strike(root, a, length * randomBetween(0.6, 1.15), width * randomBetween(0.6, 1.2), lifeMs);
    }
  }

  update(deltaMs: number): void {
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const bolt = this.bolts[i];
      bolt.ms += deltaMs;
      const left = bolt.lifeMs - bolt.ms;
      // It flickers once on its way out.
      bolt.g.alpha = left < 40 ? 0.45 : left < 75 ? 0.15 : 1;
      if (left > 0) continue;
      bolt.g.destroy();
      this.bolts.splice(i, 1);
    }
  }
}

// --- Fire, stones and the rest --------------------------------------------------------------

/** A tongue of fire, `h` px tall, its base centred on (x, y). */
function tongue(g: Graphics, x: number, y: number, h: number, lean: number): void {
  const w = h * 0.2;
  g.moveTo(x - w, y)
    .bezierCurveTo(x - w * 1.7, y - h * 0.4, x + lean * 0.2, y - h * 0.5, x - w * 0.4 + lean, y - h)
    .bezierCurveTo(x + lean + w * 0.5, y - h * 0.72, x + w * 0.6, y - h * 0.62, x + w * 0.8 + lean * 0.4, y - h * 0.7)
    .bezierCurveTo(x + w * 1.3, y - h * 0.45, x + w * 1.6, y - h * 0.3, x + w, y)
    .closePath();
}

/** From the outside in. */
type Fire = readonly [number, number, number];
const FIRE: Fire = [0xa30c1b, HAKI.bright, HAKI.hot];
/** How solid and how tall each layer of a fire is. */
const LAYERS = [
  [0.78, 1],
  [0.86, 0.7],
  [0.92, 0.38],
] as const;

/** A wall of red fire along the floor, taller around the middle, its base on (0, 0). */
export class Blaze {
  readonly view = new Graphics();
  private readonly tongues: { at: number; tall: number; beat: number }[];

  constructor(
    private readonly wide: number,
    private readonly tall: number,
    count = 18,
    private readonly colors: Fire = FIRE,
  ) {
    this.tongues = Array.from({ length: count }, (_, i) => ({
      at: ((i + randomBetween(-0.3, 0.3)) / (count - 1)) * 2 - 1,
      tall: randomBetween(0.55, 1.1),
      beat: randomBetween(0, TAU),
    }));
  }

  burn(ms: number, power: number): void {
    const g = this.view.clear();
    if (power <= 0.01) return;
    LAYERS.forEach(([alpha, k], layer) => {
      for (const { at, tall, beat } of this.tongues) {
        const swell = 1 + 0.16 * Math.sin(ms / 95 + beat) + 0.1 * Math.sin(ms / 41 + beat * 3);
        const h = this.tall * power * tall * k * swell * (1.1 - 0.62 * Math.abs(at));
        // Blown away from him.
        const lean = (at * 0.34 + Math.sin(ms / 130 + beat) * 0.1) * h;
        tongue(g, at * this.wide * 0.5, 4, h, lean);
      }
      g.fill({ color: this.colors[layer], alpha });
    });
  }
}

/** Bits of the floor that float while he's like this, and drop when he stops. */
export class Rubble {
  readonly view = new Container();
  private readonly stones: { g: Graphics; x: number; high: number; spin: number; late: number; beat: number }[];

  constructor(count: number, wide: number, high: number, size: number, edge: number = HAKI.bright) {
    this.stones = Array.from({ length: count }, (_, i) => {
      const r = randomBetween(0.45, 1.3) * size;
      const g = new Graphics()
        .poly([-r, 0, -r * 0.3, -r * 0.9, r * 0.8, -r * 0.5, r, r * 0.4, 0, r * 0.8])
        .fill(pick([0x2a2024, 0x3a2c33, 0x1e161b]))
        .stroke({ width: Math.max(1.2, size * 0.14), color: edge, join: "round" });
      g.visible = false;
      this.view.addChild(g);
      const near = randomBetween(0.12, 0.5) * wide;
      return {
        g,
        x: i % 2 ? near : -near,
        high: randomBetween(0.2, 1) * high,
        spin: randomBetween(-1.4, 1.4),
        late: randomBetween(0, 0.45),
        beat: randomBetween(0, TAU),
      };
    });
  }

  /** `lift` from 0 (on the floor, out of sight) to 1. */
  float(lift: number, ms: number): void {
    for (const { g, x, high, spin, late, beat } of this.stones) {
      const k = clamp((lift - late) / (1 - late), 0, 1);
      const up = 1 - (1 - k) ** 3;
      g.visible = k > 0.01;
      g.position.set(x * (0.8 + 0.2 * up), -high * up + Math.sin(ms / 420 + beat) * 5);
      g.rotation = spin * up + Math.sin(ms / 900 + beat) * 0.3;
    }
  }
}

/** Lines that all point at the same spot, the way a page of a manga shouts. */
export class Focus {
  readonly view = new Graphics();
  private restMs = 0;

  /** Everything outside `clear` px from (0, 0), out to `far` px. */
  shout(deltaMs: number, clear: Point, far: number, color: number, alpha: number, count = 44): void {
    this.restMs -= deltaMs;
    if (this.restMs > 0) return;
    this.restMs = 55;
    const g = this.view.clear();
    if (alpha <= 0.01) return;
    for (let i = 0; i < count; i++) {
      const a = ((i + randomBetween(-0.4, 0.4)) / count) * TAU;
      const half = randomBetween(0.004, 0.022);
      const near = randomBetween(1, 1.5);
      g.poly([
        Math.cos(a) * clear.x * near,
        Math.sin(a) * clear.y * near,
        Math.cos(a - half) * far,
        Math.sin(a - half) * far,
        Math.cos(a + half) * far,
        Math.sin(a + half) * far,
      ]);
    }
    g.fill({ color, alpha });
  }
}

// --- Shock waves ------------------------------------------------------------------------

/**
 * Walls of sound that leave him and don't stop until the edge of the screen.
 * Behind each front the air shivers in broken arcs, and where it passes, it
 * cracks like glass for a moment.
 */
export class Shockwaves {
  readonly view = new Container();
  private readonly fronts = new Graphics();
  private readonly waves: { at: Point; reach: number; ms: number; lifeMs: number; wide: number; seed: number }[] = [];
  private readonly cracks: { g: Graphics; ms: number }[] = [];
  private crackMs = 0;

  /** `floor`: nothing goes below it. */
  constructor(
    private readonly size: number,
    private readonly floor: number,
  ) {
    this.view.addChild(this.fronts);
  }

  release(at: Point, reach: number, lifeMs: number, wide = 1): void {
    this.waves.push({ at, reach, ms: 0, lifeMs, wide, seed: Math.random() * TAU });
  }

  get busy(): boolean {
    return this.waves.length + this.cracks.length > 0;
  }

  update(deltaMs: number): void {
    const { size, floor } = this;
    this.fronts.clear();
    this.crackMs -= deltaMs;
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const wave = this.waves[i];
      wave.ms += deltaMs;
      const t = wave.ms / wave.lifeMs;
      if (t >= 1) {
        this.waves.splice(i, 1);
        continue;
      }
      const r = wave.reach * (1 - (1 - t) ** 2.1);
      const fade = 1 - t ** 3;
      const thick = size * wave.wide * (1 - 0.45 * t);
      this.front(wave.at, r, wave.seed, thick, fade);
      if (this.crackMs <= 0 && r > 90 * size && t < 0.8) {
        this.crackMs = 70;
        const a = randomBetween(Math.PI, TAU);
        const at = { x: wave.at.x + Math.cos(a) * r, y: Math.min(floor, wave.at.y + Math.sin(a) * r) };
        this.crack(at, randomBetween(46, 110) * size);
      }
    }
    for (let i = this.cracks.length - 1; i >= 0; i--) {
      const crack = this.cracks[i];
      crack.ms += deltaMs;
      crack.g.alpha = 1 - (crack.ms / 420) ** 2;
      if (crack.ms < 420) continue;
      crack.g.destroy();
      this.cracks.splice(i, 1);
    }
  }

  private front({ x, y }: Point, r: number, seed: number, thick: number, fade: number): void {
    const g = this.fronts;
    // How far down the circle goes before it meets the floor.
    const dip = Math.asin(clamp((this.floor - y) / Math.max(1, r), 0, 1));
    const [from, to] = [Math.PI - dip, TAU + dip];
    const ring = (radius: number, rough: number, start = from, end = to): void => {
      const steps = Math.max(5, Math.ceil(((end - start) / TAU) * 170));
      for (let i = 0; i <= steps; i++) {
        const a = start + ((end - start) * i) / steps;
        const shiver = Math.sin(a * 23 + seed + radius / 40) * Math.sin(a * 9 - seed) * rough;
        const d = Math.max(1, radius + shiver);
        const [px, py] = [x + Math.cos(a) * d, Math.min(this.floor, y + Math.sin(a) * d)];
        if (i) g.lineTo(px, py);
        else g.moveTo(px, py);
      }
    };
    for (const [back, width, color, alpha] of [
      [0, 54, HAKI.bright, 0.1],
      [0, 26, HAKI.bright, 0.26],
      [9, 13, HAKI.black, 0.85],
      [0, 6, HAKI.bright, 1],
      [-5, 2.4, 0xffffff, 0.95],
    ]) {
      ring(r - back * thick, 7 * thick);
      g.stroke({ width: width * thick, color, alpha: alpha * fade, join: "round", cap: "round" });
    }
    // The sound comes after, in pieces.
    for (let n = 1; n <= 3; n++) {
      const behind = r - (34 + n * 30) * thick;
      if (behind < 40) break;
      for (let i = 0; i < 9; i++) {
        const a = from + ((to - from) * (i + 0.5 + 0.3 * Math.sin(seed + i * 4 + n))) / 9;
        const half = 0.05 + 0.05 * Math.sin(seed * 3 + i * 2.7 + n);
        ring(behind, 12 * thick, a - half, a + half);
      }
      g.stroke({
        width: (6 - n * 1.3) * thick,
        color: n === 2 ? HAKI.hot : HAKI.bright,
        alpha: fade * (0.75 - n * 0.16),
        join: "round",
        cap: "round",
      });
    }
  }

  /** The air, broken: a few lines from one spot, and the shards between them. */
  private crack(at: Point, r: number): void {
    const g = new Graphics();
    const arms = Array.from({ length: 7 }, (_, i) => {
      const a = ((i + randomBetween(-0.3, 0.3)) / 7) * TAU;
      const bend = a + randomBetween(-0.3, 0.3);
      const long = r * randomBetween(0.5, 1);
      const middle = { x: Math.cos(a) * long * 0.45, y: Math.sin(a) * long * 0.45 };
      return {
        middle,
        end: { x: middle.x + Math.cos(bend) * long * 0.55, y: middle.y + Math.sin(bend) * long * 0.55 },
      };
    });
    arms.forEach(({ middle, end }, i) => {
      const next = arms[(i + 1) % arms.length].middle;
      if (i % 2) g.poly([0, 0, middle.x, middle.y, next.x, next.y]).fill({ color: 0xffffff, alpha: 0.16 });
      g.moveTo(0, 0).lineTo(middle.x, middle.y).lineTo(end.x, end.y).moveTo(middle.x, middle.y).lineTo(next.x, next.y);
    });
    g.stroke({ width: Math.max(1.4, r * 0.03), color: 0xffe6e2, alpha: 0.95, join: "round", cap: "round" });
    g.position.copyFrom(at);
    this.view.addChild(g);
    this.cracks.push({ g, ms: 0 });
  }
}

/** His will, let go all over somebody's screen: waves, lightning up to the edges and a red sky. It ends by itself. */
export function unleash(pet: PetHandle, power = 1, lasts = 2600): void {
  const { x, y, width, height } = pet.screens.areaAt(pet.x);
  const s = pet.scale;
  const unit = clamp(height / 1000, 0.6, 1.8);
  const heart = pet.toGlobal({ x: 0, y: -52 });
  const waves = new Shockwaves(unit * 1.5, pet.ground + 2);
  const storm = new Lightning(unit, pet.ground + 3);
  const sky = new Graphics().rect(x, y, width, pet.ground - y + 120).fill(HAKI.deep);
  sky.alpha = 0;
  const view = new Container({
    children: [sky, haze(420 * unit * power, HAKI.bright, 0.022, 22), waves.view, storm.view],
  });
  view.children[1].position.copyFrom(heart);
  const reach = Math.hypot(width, height) * 0.92 * power;
  let last = 0;
  let next = 0;
  let strikeMs = 0;
  pet.effects.shake(17 * power, lasts * 0.85);
  pet.effects.flash(340, 0xffd9d4, 0.42 * power);
  pet.effects.thing(
    view,
    { x: 0, y: 0 },
    {
      lifeMs: lasts,
      fade: "none",
      tick: (p) => {
        const age = p.maxLifeMs - p.lifeMs;
        const t = age / lasts;
        const deltaMs = age - last;
        last = age;
        sky.alpha = 0.5 * power * easeOut(part(t, 0, 0.08)) * (1 - part(t, 0.55, 1));
        view.children[1].alpha = 1 - part(t, 0.5, 0.95);
        if (t < 0.52 && age >= next * 260) {
          waves.release(heart, reach * (0.72 + 0.28 * Math.min(1, next / 2)), lasts * 0.44, next ? 0.8 : 1.25);
          next++;
        }
        strikeMs -= deltaMs;
        if (t < 0.7 && strikeMs <= 0) {
          strikeMs = 95;
          storm.burst(heart, { x: 24 * s, y: 42 * s }, 3, width * (0.2 + 0.3 * part(t, 0, 0.3)) * power, 14 * unit);
          storm.burst(heart, { x: 26 * s, y: 40 * s }, 3, 150 * unit, 6 * unit);
        }
        waves.update(deltaMs);
        storm.update(deltaMs);
      },
    },
  );
}

// --- On somebody's desktop --------------------------------------------------------------------

/** One wave of it: rings along the floor and black lightning out of him, over in less than a second. */
export function pulse(pet: PetHandle, power: number, bolts = 4): void {
  const s = pet.scale;
  const heart = pet.toGlobal({ x: 0, y: -52 });
  const at = { x: pet.x, y: pet.ground - 3 };
  pet.effects.ring(at, HAKI.bright, 170 * power * s, 620, 6, 0.24);
  pet.effects.ring(at, HAKI.black, 260 * power * s, 860, 5, 0.24);
  pet.effects.ring(at, HAKI.hot, 110 * power * s, 420, 3, 0.24);
  const storm = new Lightning(0.62 * s, pet.ground + 3);
  storm.burst(heart, { x: 24 * s, y: 40 * s }, bolts, 135 * power * s, 8 * s, 260);
  let last = 0;
  pet.effects.thing(
    storm.view,
    { x: 0, y: 0 },
    {
      lifeMs: 420,
      fade: "none",
      tick: (p) => {
        const age = p.maxLifeMs - p.lifeMs;
        storm.update(age - last);
        last = age;
      },
    },
  );
}

/** The air around him when he's done being nice: red light, fire, stones and lightning, no wider than a window. */
export class Aura {
  private readonly light: Graphics;
  private readonly blaze: Blaze;
  private readonly rubble: Rubble;
  private readonly back: Lightning;
  private readonly front: Lightning;
  private ms = 0;
  private restMs = 0;

  constructor(
    private readonly pet: PetHandle,
    private readonly props: Props,
    private readonly size = 1,
  ) {
    const s = pet.scale * size;
    const floor = pet.ground + 4;
    this.light = props.add(haze(215 * s, HAKI.red, 0.034, 22), { x: pet.x, y: pet.ground });
    this.blaze = new Blaze(210 * s, 112 * s, 9);
    this.rubble = new Rubble(9, 290 * s, 120 * s, 5 * s);
    this.back = new Lightning(0.62 * s, floor);
    this.front = new Lightning(0.5 * s, floor);
    props.add(this.back.view);
    props.add(this.blaze.view);
    props.add(this.rubble.view);
    props.add(this.front.view, { x: 0, y: 0 }, { front: true });
    this.update(0, 0);
  }

  /** `power`: from 0 (nothing) to 1 (run). */
  update(power: number, deltaMs: number): void {
    const { pet, light, blaze, rubble, back, front } = this;
    const s = pet.scale * this.size;
    this.ms += deltaMs;
    const feet = { x: pet.x, y: pet.ground - pet.pose.hover };
    const heart = pet.toGlobal({ x: 0, y: -52 });
    light.position.set(heart.x, heart.y);
    light.alpha = power;
    light.scale.set((0.7 + 0.3 * easeOut(power)) * (1 + 0.035 * Math.sin(this.ms / 90)));
    blaze.view.position.set(feet.x, feet.y);
    blaze.burn(this.ms, part(power, 0.35, 1));
    rubble.view.position.set(pet.x, pet.ground);
    rubble.float(part(power, 0, 0.8), this.ms);
    this.restMs -= deltaMs;
    if (power > 0.4 && this.restMs <= 0) {
      this.restMs = 170 - 80 * power;
      back.burst(heart, { x: 22 * s, y: 40 * s }, power > 0.8 ? 3 : 2, 165 * power * s, 9 * s);
      if (Math.random() < 0.5) front.burst(heart, { x: 26 * s, y: 38 * s }, 1, 60 * s, 3.6 * s);
    }
    back.update(deltaMs);
    front.update(deltaMs);
  }

  remove(): void {
    for (const view of [this.light, this.blaze.view, this.rubble.view, this.back.view, this.front.view])
      this.props.remove(view);
  }
}

/** A blade of light that leaves where the saber was. */
export function slash(pet: PetHandle, from: Point, to: Point, wide: number, lifeMs: number, front = true): void {
  const g = new Graphics();
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const long = Math.hypot(dx, dy);
  g.rotation = Math.atan2(dy, dx);
  pet.effects.thing(g, from, {
    lifeMs,
    fade: "none",
    front,
    tick: (p) => {
      const t = 1 - p.lifeMs / p.maxLifeMs;
      const reach = long * easeOut(part(t, 0, 0.3));
      const thick = wide * overshoot(part(t, 0, 0.35)) * (1 - easeOut(part(t, 0.4, 1)));
      g.clear();
      for (const [k, color, alpha] of [
        [2.1, HAKI.bright, 0.35],
        [1.35, HAKI.bright, 1],
        [0.8, 0xffffff, 1],
      ])
        g.poly([0, 0, reach * 0.5, (-thick * k) / 2, reach, 0, reach * 0.5, (thick * k) / 2]).fill({ color, alpha });
    },
  });
}

// --- Him, up close -------------------------------------------------------------------------

/** Paints everything in one color, whatever it was. */
function solid(color: number): ColorMatrixFilter {
  const paint = new ColorMatrixFilter();
  const [r, g, b] = [16, 8, 0].map((shift) => ((color >> shift) & 255) / 255);
  paint.matrix = [0, 0, 0, 0, r, 0, 0, 0, 0, g, 0, 0, 0, 0, b, 0, 0, 0, 1, 0];
  return paint;
}

const STILL = { dx: 0, dy: 0, gait: 0, lift: 0, airborne: false, asleep: false, casting: false, step: 0 } as const;

/** Another him, for the scenes seen from up close: its feet on (0, 0), as tall as he is. */
export class Portrait {
  readonly view = new Container();
  private readonly body: Container;
  private readonly face;

  constructor(character: Character, pose: XaksPose, look: Expression) {
    this.body = bodyOf(character);
    this.face = faceOf(character);
    this.body.addChild(this.face);
    this.view.addChild(this.body);
    this.show(look);
    this.hold(pose, true);
    // His cape is already moving when we get there.
    for (let i = 0; i < 40; i++) this.update(16);
  }

  show(look: Expression): void {
    this.face.show(look);
  }

  hold(pose: XaksPose, snap = false): void {
    if (this.body instanceof XaksBody) this.body.hold(pose, snap);
  }

  update(deltaMs: number): void {
    if (this.body instanceof XaksBody) this.body.animate({ ...STILL, deltaMs });
    this.face.update(deltaMs);
  }
}

/** Two slits of light. */
function drawSlits(): Graphics {
  const g = new Graphics();
  for (const s of [-1, 1]) {
    const x = s * 10.4;
    for (const [r, alpha] of [
      [8.4, 0.1],
      [5.6, 0.16],
      [3.4, 0.22],
    ])
      g.ellipse(x, 0, r * 1.25, r * 0.8).fill({ color: HAKI.bright, alpha });
    for (const [k, color] of [
      [1.12, HAKI.bright],
      [0.8, 0xffb0b0],
      [0.5, 0xffffff],
    ])
      g.poly([
        x - s * 4.8 * k,
        0.8 * k,
        x - s * k,
        -1.5 * k,
        x + s * 5.1 * k,
        -1.9 * k,
        x + s * 3.2 * k,
        1.1 * k,
        x,
        1.8 * k,
      ]).fill(color);
  }
  return g;
}

/**
 * How everyone remembers him: a black shape wrapped in a cape against a red
 * sky, until it opens its eyes. Its feet on (0, 0), as tall as he is.
 */
export class Shadow {
  readonly view = new Container();
  private readonly shapes: Portrait[];
  private readonly slits = drawSlits();

  constructor(character: Character) {
    const look: Expression = { eyes: "closed", mouth: "flat", brows: "angry" };
    const pose: XaksPose = { cloak: true, will: 0.12 };
    this.shapes = [-1, 1, 0].map(() => new Portrait(character, pose, look));
    const rim = new Container({ children: this.shapes.slice(0, 2).map(({ view }) => view) });
    rim.filters = [solid(0xff6a50)];
    // The light is behind him, a little above.
    this.shapes[0].view.position.set(-0.8, -0.7);
    this.shapes[1].view.position.set(0.8, -0.7);
    rim.filterArea = new Rectangle(-64, -130, 128, 140);
    // Not quite black: the folds and the locks still show.
    this.shapes[2].view.tint = 0x2a0a12;
    this.slits.y = character.face.eyesY + 0.4;
    this.view.addChild(rim, this.shapes[2].view, this.slits);
    this.open(0);
  }

  /** His eyes, from shut (0) to wide awake (1). */
  open(t: number): void {
    this.slits.visible = t > 0;
    this.slits.scale.set(0.7 + 0.3 * t, Math.max(0.02, t));
  }

  update(deltaMs: number): void {
    for (const shape of this.shapes) shape.update(deltaMs);
  }
}
