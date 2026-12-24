/**
 * Aracnídeo's body: a fluffy ball carried by eight jointed legs. Each leg
 * bends at the knee to reach its foot, and each foot takes its own steps: it
 * stays planted while the body moves over it, then swings ahead. In the air
 * they trail behind and paddle.
 */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp, randomBetween } from "../shared/math";

/** What the body is doing right now, in the pet's own units. */
export interface BodyMotion {
  deltaMs: number;
  /** How far it moved since the last frame. */
  dx: number;
  dy: number;
  /** 0: standing, 1: walking, in between while it starts or stops. */
  gait: number;
  /** How high the gait lifts the body, so planted feet can stay on the floor. */
  lift: number;
  airborne: boolean;
  asleep: boolean;
  /** Where it is in its stride, from 0 to 1. */
  step?: number;
  /** Its face has something to show, so nothing should cover it. */
  feeling?: boolean;
  /** Concentrating on a spell. */
  casting?: boolean;
  /** 0: up, 1: sitting on its cushion. */
  seat?: number;
}

export const FLUFF = 0xa58be8;
const LINE = 0x53389a;
/** The back legs are darker, so each one reads against the next. */
const LEGS = [0x6a4fba, 0x7a5dc9, 0x8a6dd8, 0x9a7fe4] as const;
const TOE = 0x5f43ab;
const EYE = 0x261a45;

/** Hip and resting foot of each pair, from the back one to the front one. */
const PAIRS: readonly (readonly [hip: Point, foot: Point])[] = [
  [
    { x: 31, y: -53 },
    { x: 74, y: -13 },
  ],
  [
    { x: 33, y: -46 },
    { x: 60, y: -9 },
  ],
  [
    { x: 30, y: -38 },
    { x: 43, y: -6 },
  ],
  [
    { x: 19, y: -30 },
    { x: 26, y: -5 },
  ],
];
/** Share of a step the foot spends on the floor. */
const PLANTED = 0.6;
const SAMPLES = 9;

interface Leg {
  side: -1 | 1;
  color: number;
  hip: Point;
  rest: Point;
  foot: Point;
  /** Length of the thigh and of the shin. */
  thigh: number;
  shin: number;
  /** Where in the step it starts: neighbours alternate, with a ripple from back to front. */
  phase: number;
}

const ease = (t: number): number => t * t * (3 - 2 * t);

export class SpiderBody extends Container {
  private readonly legs: Leg[] = [];
  private readonly limbs = new Graphics();
  private clockMs = randomBetween(0, 5000);
  private step = 0;
  private direction = 1;
  /** Smoothed speed, for how far the legs trail in the air. */
  private speed = { x: 0, y: 0 };
  /** A foot that taps the floor now and then while it stands. */
  private tap = { leg: 0, ms: 0, waitMs: 1500 };

  constructor() {
    super();
    PAIRS.forEach(([hip, foot], pair) => {
      for (const side of [-1, 1] as const) {
        const reach = Math.hypot(foot.x - hip.x, foot.y - hip.y) * 1.24;
        const rest = { x: foot.x * side, y: foot.y };
        this.legs.push({
          side,
          color: LEGS[pair],
          hip: { x: hip.x * side, y: hip.y },
          rest,
          foot: { ...rest },
          thigh: reach * 0.46,
          shin: reach * 0.54,
          phase: ((pair + (side > 0 ? 1 : 0)) % 2) * 0.5 + pair * 0.07,
        });
      }
    });
    this.addChild(this.limbs, drawFluff());
    this.drawLegs();
  }

  animate(motion: BodyMotion): void {
    const { deltaMs, gait, airborne } = motion;
    if (deltaMs <= 0) return;
    this.clockMs += deltaMs;
    const dx = clamp(motion.dx, -20, 20);
    const settle = 1 - Math.exp(-deltaMs / 90);
    this.speed.x += (clamp(motion.dx / deltaMs, -2.5, 2.5) - this.speed.x) * settle;
    this.speed.y += (clamp(motion.dy / deltaMs, -2.5, 2.5) - this.speed.y) * settle;

    // Steps follow the distance covered, not the clock, so feet never skate.
    const stride = 36 + Math.min(0.3, Math.abs(this.speed.x)) * 60;
    if (gait > 0) {
      this.step = (this.step + Math.abs(dx) / stride) % 1;
      if (Math.abs(dx) > 0.01) this.direction = Math.sign(dx);
    }
    this.updateTap(deltaMs, gait === 0 && !airborne && !motion.asleep);

    // Loose in the air, quick on the floor.
    const follow = 1 - Math.exp(-deltaMs / (airborne ? 85 : 32));
    this.legs.forEach((leg, i) => {
      const goal = airborne ? this.floating(leg, i) : this.standing(leg, i, motion, stride);
      leg.foot.x += (goal.x - leg.foot.x) * follow;
      leg.foot.y += (goal.y - leg.foot.y) * follow;
    });
    this.drawLegs();
  }

  private standing(leg: Leg, index: number, { gait, lift, asleep }: BodyMotion, stride: number): Point {
    const t = (this.step + leg.phase) % 1;
    const swinging = t > PLANTED;
    const swing = swinging ? (t - PLANTED) / (1 - PLANTED) : 0;
    // From half a step ahead to half a step behind, then back through the air.
    const along = swinging ? ease(swing) - 0.5 : 0.5 - t / PLANTED;
    let x = leg.rest.x + along * stride * PLANTED * this.direction * gait;
    let y = leg.rest.y + lift - Math.sin(swing * Math.PI) * 11 * gait;
    if (this.tap.ms > 0 && this.tap.leg === index) {
      const k = this.tap.ms / 900;
      y -= Math.abs(Math.sin(k * Math.PI * 3)) * 9 * Math.sin(k * Math.PI);
      x += leg.side * Math.sin(k * Math.PI) * 4;
    }
    if (asleep) x *= 0.93; // Tucks its legs in.
    return { x, y };
  }

  private floating(leg: Leg, index: number): Point {
    const paddle = this.clockMs / 170 + index * 1.1;
    return {
      x: leg.rest.x * 0.92 + Math.cos(paddle) * 5 - this.speed.x * 16,
      y: leg.rest.y - 8 + Math.sin(paddle) * 9 - this.speed.y * 16,
    };
  }

  private updateTap(deltaMs: number, standing: boolean): void {
    if (this.tap.ms > 0) this.tap.ms = standing ? Math.max(0, this.tap.ms - deltaMs) : 0;
    else if (standing && (this.tap.waitMs -= deltaMs) <= 0) {
      this.tap = { leg: Math.floor(Math.random() * this.legs.length), ms: 900, waitMs: randomBetween(900, 3200) };
    }
  }

  private drawLegs(): void {
    const g = this.limbs.clear();
    for (const leg of this.legs) {
      const sway = Math.sin(this.clockMs / 520 + leg.phase * 3) * 0.8;
      const hip = { x: leg.hip.x, y: leg.hip.y + sway };
      const path = curve(hip, kneeOf(leg, hip), leg.foot);
      const left: number[] = [];
      const right: number[] = [];
      path.forEach((p, i) => {
        const before = path[Math.max(0, i - 1)];
        const after = path[Math.min(path.length - 1, i + 1)];
        const length = Math.hypot(after.x - before.x, after.y - before.y) || 1;
        const half = 5.2 - (i / (path.length - 1)) * 2.2; // Slimmer towards the foot.
        const nx = (-(after.y - before.y) / length) * half;
        const ny = ((after.x - before.x) / length) * half;
        left.push(p.x + nx, p.y + ny);
        right.unshift(p.x - nx, p.y - ny);
      });
      const { x, y } = leg.foot;
      const outline = { width: 4.6, color: LINE, join: "round" } as const;
      g.poly([...left, ...right])
        .stroke(outline)
        .circle(x, y, 3.8)
        .stroke(outline)
        .poly([...left, ...right])
        .fill(leg.color)
        .circle(x, y, 3.8)
        .fill(TOE);
    }
  }
}

/** Where the knee goes for the foot to be where it is: always bent up and outwards. */
function kneeOf(leg: Leg, hip: Point): Point {
  const dx = leg.foot.x - hip.x;
  const dy = leg.foot.y - hip.y;
  const far = Math.hypot(dx, dy) || 1;
  const reach = clamp(far, Math.abs(leg.thigh - leg.shin) + 1, leg.thigh + leg.shin - 0.5);
  const along = (leg.thigh ** 2 - leg.shin ** 2 + reach ** 2) / (2 * reach);
  const out = Math.sqrt(Math.max(0, leg.thigh ** 2 - along ** 2)) * leg.side;
  return { x: hip.x + (dx / far) * along + (dy / far) * out, y: hip.y + (dy / far) * along - (dx / far) * out };
}

/** A smooth curve from the hip to the foot that passes by the knee. */
function curve(hip: Point, knee: Point, foot: Point): Point[] {
  const bend = { x: 2 * knee.x - (hip.x + foot.x) / 2, y: 2 * knee.y - (hip.y + foot.y) / 2 };
  return Array.from({ length: SAMPLES }, (_, i) => {
    const t = i / (SAMPLES - 1);
    const u = 1 - t;
    return {
      x: u * u * hip.x + 2 * u * t * bend.x + t * t * foot.x,
      y: u * u * hip.y + 2 * u * t * bend.y + t * t * foot.y,
    };
  });
}

/** The round body with its fluffy edge, the extra eyes and the tuft on top. */
function drawFluff(): Graphics {
  const g = new Graphics();
  const tufts = 26;
  const rim = (i: number, r: number): Point => {
    const a = (i / tufts) * Math.PI * 2 - Math.PI / 2;
    return { x: Math.cos(a) * 41 * r, y: -47 + Math.sin(a) * 34 * r };
  };
  const start = rim(0, 1);
  g.moveTo(start.x, start.y);
  for (let i = 0; i < tufts; i++) {
    const out = rim(i + 0.5, 1.12);
    const next = rim(i + 1, 1);
    g.quadraticCurveTo(out.x, out.y, next.x, next.y);
  }
  g.closePath()
    .fill(FLUFF)
    .stroke({ width: 3, color: LINE, join: "round" })
    // A lighter, softer face.
    .ellipse(0, -40, 32, 21)
    .fill({ color: 0xc9b6f7, alpha: 0.75 });

  // Two little extra pairs of eyes: spiders have eight, but these four are mostly decorative.
  for (const side of [-1, 1]) {
    for (const [x, y, r] of [
      [6, -72, 2.7],
      [15, -70, 2],
    ]) {
      g.circle(side * x, y, r)
        .fill(EYE)
        .circle(side * x - 0.8, y - 0.9, r * 0.35)
        .fill(0xffffff);
    }
  }

  return (
    g
      // A curly tuft on top.
      .moveTo(-7, -80)
      .quadraticCurveTo(-10, -90, -2, -94)
      .quadraticCurveTo(-3, -88, 1, -86)
      .quadraticCurveTo(4, -92, 11, -91)
      .quadraticCurveTo(7, -86, 8, -80)
      .closePath()
      .fill(FLUFF)
      .stroke({ width: 2.4, color: LINE, join: "round" })
      // Shine.
      .ellipse(-29, -58, 3, 6)
      .circle(-27.2, -66.4, 1.5)
      .fill({ color: 0xffffff, alpha: 0.7 })
  );
}
