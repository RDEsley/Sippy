/**
 * A body whose loose parts follow it a moment later: hair, capes and earrings
 * trail behind a move and swing back, legs step or dangle, and the staff goes
 * up for a spell. Used by the two mages, Lumi and Kaboo.
 */
import { Container, Rectangle } from "pixi.js";

import { clamp } from "../shared/math";
import { FOLD } from "./sitting";
import type { BodyMotion } from "./spiderBody";

/** Something that hangs from a point: hair, a ribbon, an earring, a cape. */
export interface Loose {
  view: Container;
  /** How far it trails at full speed, in radians. */
  reach: number;
  /** Which side of the body it's on: it opens outwards in a fall (0: neither). */
  side: -1 | 0 | 1;
  /** Bends sideways with its top edge held in place (capes, a hat), instead of turning around a point. */
  bends?: boolean;
  /** Where it is in its own little breeze, so parts don't move in step. */
  phase?: number;
}

export interface SwayParts {
  /** Every piece of the drawing, from back to front. */
  layers: readonly Container[];
  loose: readonly Loose[];
  /** Left and right, hinged at the hip. */
  legs: readonly [Container, Container];
  /** The free arm, hinged at the shoulder. */
  arm: Container;
  staff: Container;
  staffArm: Container;
  /** How long a step takes, and how wide it is, in radians. */
  step: { ms: number; stride: number };
}

/** How far the staff goes up for a spell, and how far that turns the arm. */
const RAISE = 5;
const RAISE_ARM = -0.2;
/** Hanging in the air, one knee comes up and the other leg trails. */
const DANGLE = [0.34, -0.12] as const;

/** Holds a part by a point, so that it turns around it. */
export function hinge(view: Container, x: number, y: number): Container {
  const holder = new Container();
  holder.pivot.set(x, y);
  holder.position.set(x, y);
  holder.addChild(view);
  return holder;
}

export class SwayBody extends Container {
  private clockMs = 0;
  /** Sideways and downward speed, from -1 to 1. */
  private drift = 0;
  private fall = 0;
  /** 0: on its feet, 1: in the air. */
  private flight = 0;
  private walking = 0;
  /** 0: the staff rests, 1: it's up for a spell. */
  private raised = 0;
  /** 0: up, 1: sitting, with both legs over the edge of the cushion. */
  private seat = 0;
  private swing = 0;
  private swingSpeed = 0;

  constructor(private readonly parts: SwayParts) {
    super();
    this.addChild(...parts.layers);
    // Fixed, or the pet would jitter against walls as its loose parts sway.
    const { x, y, width, height } = this.getLocalBounds();
    this.boundsArea = new Rectangle(x, y, width, height);
    this.place();
  }

  animate({ deltaMs, dx, dy, gait, airborne, asleep, casting, seat = 0 }: BodyMotion): void {
    if (deltaMs <= 0) return;
    this.clockMs += deltaMs * (asleep ? 0.5 : 1);
    const towards = (from: number, to: number, ms: number): number =>
      from + (to - from) * (1 - Math.exp(-deltaMs / ms));
    this.drift = towards(this.drift, clamp((dx / deltaMs) * 14, -1, 1), 120);
    this.fall = towards(this.fall, clamp((dy / deltaMs) * 3, -0.5, 1), 120);
    this.flight = towards(this.flight, Number(airborne), 140);
    this.walking = towards(this.walking, gait, 120);
    this.seat = seat;
    this.raised = towards(this.raised, Number(casting ?? false), 160);

    // A soft spring: it trails, swings past and settles. Small steps keep it steady.
    for (let left = Math.min(deltaMs, 200); left > 0; left -= 16) {
      const step = Math.min(16, left) / 1000;
      this.swingSpeed += ((this.drift - this.swing) * 70 - this.swingSpeed * 7) * step;
      this.swing += this.swingSpeed * step;
    }
    this.place();
  }

  private place(): void {
    const { clockMs, swing, fall, flight, walking, raised, seat, parts } = this;
    for (const { view, reach, side, bends, phase = 0 } of parts.loose) {
      const breeze = Math.sin(clockMs / 950 + phase) * (0.1 + flight * 0.12);
      const turn = reach * (swing + breeze) - side * reach * Math.max(0, fall) * 0.7;
      if (bends) view.skew.x = -turn;
      else view.rotation = turn;
    }

    const stride = Math.sin((clockMs / parts.step.ms) * Math.PI * 2) * parts.step.stride * walking;
    parts.legs.forEach((leg, i) => {
      const kick = Math.sin(clockMs / 300 + i * 1.8) * 0.07 * flight;
      leg.rotation = (i === 0 ? stride : -stride) * (1 - flight) + swing * 0.22 + DANGLE[i] * flight + kick;
      // Sitting, they stick out towards you and swing a little.
      const side = i === 0 ? 1 : -1;
      const idle = Math.sin(clockMs / 520 + i * 2.2) * 0.07;
      leg.rotation += (side * FOLD.turn + idle - leg.rotation) * seat;
      leg.scale.y = 1 - (1 - FOLD.length) * seat;
    });
    parts.arm.rotation = Math.sin(clockMs / 900) * 0.025 - stride * 0.8 + swing * 0.18 + flight * 0.32;
    parts.staffArm.rotation = RAISE_ARM * raised;
    parts.staff.y = parts.staff.pivot.y - RAISE * raised;
    parts.staff.rotation = swing * 0.05 + Math.sin(clockMs / 1100) * 0.008;
  }
}
