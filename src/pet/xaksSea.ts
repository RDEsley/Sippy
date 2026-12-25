/**
 * The sea, wherever Xaks needs it: a storm that climbs over the taskbar for
 * his ultimate, and a strip of calm water with his ship on it for the days
 * when the only plan is to sail.
 */
import { Container, Graphics } from "pixi.js";

import type { PetHandle, Step } from "./hobbies";
import { overshoot, TAU, type Props } from "./showKit";
import { sounds } from "./sounds";
import { DECK, drawShip, flyFlag } from "./xaksArt";
import { blend } from "./xaksHaki";

const PI = Math.PI;
const SPRAY = [0xffffff, 0xbfeaff, 0x6fc8f5] as const;

/** What the sea is doing. */
export interface Tide {
  /** ms into its waves. */
  ms: number;
  /** How high it is, from 0 to 1. */
  high: number;
  /** Where he stands. It never comes closer to him than `respect`. */
  self: number;
  respect: number;
  /** How rough and how red it is, from 0 to 1. */
  storm: number;
  /** The moon over it, and how bright it is on the water. */
  moon?: { x: number; light: number };
}

/** A whole sea over the bottom of the screen: a dark wave far away and a lighter one up close. */
export class Sea {
  readonly back = new Graphics();
  readonly front = new Graphics();
  private tide: Tide = { ms: 0, high: 0, self: 0, respect: 1, storm: 0 };

  constructor(
    private readonly wide: number,
    private readonly tall: number,
    private readonly unit: number,
  ) {}

  /** The height of the wave up close at `x`, over the floor. */
  level(x: number): number {
    return this.height(x, true);
  }

  paint(tide: Tide): void {
    this.tide = tide;
    const { unit } = this;
    const { high, storm, moon } = tide;
    for (const near of [false, true]) {
      const g = (near ? this.front : this.back).clear();
      if (high <= 0.005) continue;
      const body = near ? blend(0x1b5680, 0x4a1226, storm) : blend(0x0f2f52, 0x2c0a18, storm);
      const edge = blend(0xbfe6ff, 0xffb0b4, storm);
      this.crest(g, near, 0);
      g.lineTo(this.wide * 1.02, 160)
        .lineTo(-this.wide * 0.02, 160)
        .closePath()
        .fill({ color: body, alpha: near ? 0.94 : 1 });
      // Under the crest, the light goes a little way down.
      for (const [down, width, alpha] of [
        [12, 7, 0.42],
        [31, 4, 0.2],
        [54, 3, 0.11],
      ]) {
        this.crest(g, near, down * unit);
        g.stroke({ width: width * unit, color: blend(0x4f9ccc, 0xa83048, storm), alpha, join: "round" });
      }
      if (moon && moon.light > 0.01) this.glitter(g, near, moon.x, moon.light, blend(0xf3f1e2, 0xff7a68, storm));
      this.crest(g, near, 0);
      g.stroke({ width: 4 * unit, color: edge, alpha: 0.88, join: "round" });
    }
  }

  private height(x: number, near: boolean): number {
    const { unit, tide } = this;
    const { ms, high, self, respect, storm } = tide;
    const gap = near ? 1 - 1.12 * Math.exp(-(((x - self) / respect) ** 4)) : 1;
    const wave =
      Math.sin(x / (120 * unit) + ms / (near ? 430 : 620) + (near ? 2.2 : 0)) * (13 + 16 * storm) +
      Math.sin(x / (47 * unit) - ms / 300) * (5 + 7 * storm);
    return gap * high * this.tall * (near ? 0.105 : 0.2) + Math.max(0, gap) * wave * unit * high;
  }

  /** The line of the wave, `down` px under it. */
  private crest(g: Graphics, near: boolean, down: number): void {
    for (let i = -1; i <= 97; i++) {
      const x = (i / 96) * this.wide;
      if (i < 0) g.moveTo(x, down - this.height(x, near));
      else g.lineTo(x, down - this.height(x, near));
    }
  }

  /** The moon on the water, in pieces that never stay still. */
  private glitter(g: Graphics, near: boolean, x: number, light: number, color: number): void {
    const { unit, tide } = this;
    const from = -this.height(x, near);
    for (let i = 0; i < 9; i++) {
      const y = from + (12 + i * (near ? 15 : 11)) * unit;
      const wide = (near ? 26 : 15) * (1 + i * 0.24) * (0.55 + 0.45 * Math.sin(tide.ms / 210 + i * 1.9)) * unit;
      if (wide < 3) continue;
      const at = x + Math.sin(tide.ms / 460 + i * 2.3) * (5 + i * 1.6) * unit;
      g.roundRect(at - wide, y, wide * 2, 3.4 * unit, 1.7 * unit);
    }
    g.fill({ color, alpha: (near ? 0.34 : 0.42) * light });
  }
}

// --- His ship ---------------------------------------------------------------------------

/** His ship on a strip of sea of its own. */
export class Voyage {
  private readonly ship = drawShip();
  private readonly back: Container;
  private readonly front: Container;
  private readonly water: Graphics;
  /** What's under the water line stays out of sight. */
  private readonly masks: readonly Graphics[];
  private readonly size: number;
  private clock = 0;
  private wake = 0;

  constructor(
    private readonly pet: PetHandle,
    props: Props,
    private readonly direction: number,
  ) {
    this.size = pet.scale * 1.2;
    const at = { x: pet.x, y: pet.ground };
    this.back = props.add(this.ship.back, at);
    this.front = props.add(this.ship.front, at, { front: true });
    this.water = props.add(new Graphics(), at, { front: true });
    this.masks = [this.back, this.front].map((half, i) => {
      const mask = new Graphics().rect(-600, -900, 1200, 896).fill(0xffffff);
      half.mask = props.add(mask, at, { front: i === 1 });
      return mask;
    });
    this.sail(0, 0);
  }

  /** `up` is how far out of the water it is, from 0 to 1. */
  sail(up: number, deltaMs: number, speed = 0): void {
    const { pet, size, direction } = this;
    this.clock += deltaMs;
    const bob = Math.sin(this.clock / 420) * 3 * size * up;
    const roll = Math.sin(this.clock / 560) * 0.035 * up - speed * direction * 0.05;
    const sink = (1 - up) * 340 * size;
    for (const part of [this.back, this.front]) {
      part.position.set(pet.x, pet.ground - 8 * size + bob + sink);
      part.scale.set(size * direction, size);
      part.rotation = roll;
      part.visible = up > 0.01;
    }
    for (const mask of this.masks) mask.position.set(pet.x, pet.ground);
    flyFlag(this.ship.flag, this.clock);
    pet.pose.hover = Math.max(0, (DECK + 8) * size * up - bob);
    pet.pose.lean = roll * 0.8;
    this.paint(Math.min(1, up * 3), speed);
    this.wake -= deltaMs * speed;
    if (this.wake <= 0 && speed > 0.2) {
      this.wake = 70;
      const bow = { x: pet.x + direction * 128 * size, y: pet.ground - 16 * size };
      pet.effects.sparkles(bow, 2, 12 * size, SPRAY);
    }
  }

  private paint(tide: number, speed: number): void {
    const g = this.water.clear();
    if (tide <= 0) return;
    const { size, clock } = this;
    this.water.position.set(this.pet.x, this.pet.ground);
    const half = 250 * size;
    for (const [height, color, alpha, shift] of [
      [27, 0x2f8fd0, 0.75, 0],
      [19, 0x55bdf5, 0.9, 1.9],
    ] as const) {
      const top = (k: number): number => {
        const fade = 1 - k * k;
        return -tide * size * fade * (height + Math.sin(k * 11 + clock / (230 - speed * 90) + shift) * 4.4);
      };
      const crest = (): void => {
        for (let i = -20; i <= 20; i++) {
          if (i === -20) g.moveTo(-half, 0);
          else g.lineTo((i / 20) * half, top(i / 20));
        }
      };
      crest();
      g.lineTo(half, 14).lineTo(-half, 14).closePath().fill({ color, alpha });
      crest();
      g.stroke({ width: 2.4 * size, color: 0xffffff, alpha: 0.85, join: "round" });
    }
  }
}

/** The sea comes up from the floor with a ship on it. */
export function launch(pet: PetHandle, start: () => Voyage, enter: () => void): Step {
  let ship: Voyage;
  return {
    ms: 1500,
    enter: () => {
      ship = start();
      enter();
      sounds.play("splash");
      pet.effects.splash({ x: pet.x, y: pet.ground }, 0, -1, 0x7fd0f7, 16);
    },
    tick: (t, deltaMs) => ship.sail(overshoot(t), deltaMs),
  };
}

// --- The moon and the night ------------------------------------------------------------

const CRATERS = [
  [-0.36, -0.42, 0.18],
  [0.3, -0.5, 0.12],
  [0.18, 0.42, 0.24],
  [-0.44, 0.36, 0.11],
  [0.6, -0.2, 0.09],
  [-0.66, -0.14, 0.08],
] as const;

/** The moon, or only the half of it above (-1) or below (1) a line through its middle. */
export function drawMoon(r: number, half: -1 | 0 | 1 = 0): Graphics {
  const g = new Graphics();
  if (half === 0) g.circle(0, 0, r);
  else
    g.moveTo(-r, 0)
      .arc(0, 0, r, half < 0 ? PI : 0, half < 0 ? TAU : PI)
      .closePath();
  g.fill(0xf3f1e2);
  for (const [x, y, size] of CRATERS)
    if (half === 0 || Math.sign(y) === half) g.circle(x * r, y * r, size * r).fill({ color: 0xcfcdbd, alpha: 0.75 });
  return g;
}

/** Half of the night, above (-1) or below (1) the cut, with its half of the moon on it. */
export function drawHalfNight(half: 1 | -1, reach: number, moon: number, edge: number): Container {
  const sky = new Graphics().rect(-reach, half < 0 ? -reach : 0, reach * 2, reach).fill(0x12050d);
  const stars = new Graphics();
  for (let i = 0; i < 70; i++)
    stars
      .circle((Math.random() - 0.5) * reach * 1.6, half * Math.random() * reach * 0.6, 0.8 + Math.random() * 1.8)
      .fill({ color: 0xffffff, alpha: 0.2 + Math.random() * 0.6 });
  const light = new Graphics().rect(-reach, half < 0 ? -edge : 0, reach * 2, edge).fill(0xffe9c0);
  return new Container({ children: [sky, stars, drawMoon(moon, half), light] });
}
