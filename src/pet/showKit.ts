/**
 * What the big shows are built with: the ultimates (ultimates.ts) and the
 * grand finales (finaleScenes.ts). Shapes are drawn once and moved around;
 * everything a show leaves on screen goes through `Props`, so it can always
 * be cleaned up in one go.
 */
import { Container, Graphics, Text } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp, pick, randomBetween } from "../shared/math";
import type { Motion } from "./Effects";
import type { PetHandle } from "./hobbies";

export const TAU = Math.PI * 2;
/** Fast at first, then settling. */
export const easeOut = (t: number): number => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
export const easeIn = (t: number): number => Math.pow(clamp(t, 0, 1), 3);
/** Goes a little past the end, then comes back. */
export const overshoot = (t: number): number => {
  const x = clamp(t, 0, 1) - 1;
  return 1 + 2.7 * x * x * x + 1.7 * x * x;
};
/** Where `t` is between `from` and `to`, from 0 to 1. */
export const part = (t: number, from: number, to: number): number => clamp((t - from) / (to - from), 0, 1);

/** The screen a show happens on. */
export interface Stage {
  left: number;
  right: number;
  top: number;
  width: number;
  height: number;
  middle: number;
  floor: number;
  /** A size that looks the same on any screen: 1 on a 1000 px tall one. */
  unit: number;
}

export function stageFor(pet: PetHandle): Stage {
  const { x, y, width, height } = pet.screens.areaAt(pet.x);
  return {
    left: x,
    right: x + width,
    top: y,
    width,
    height,
    middle: x + width / 2,
    floor: pet.ground,
    unit: clamp(height / 1000, 0.6, 1.8),
  };
}

/** Everything a show puts on screen and has to take away again. */
export class Props {
  private readonly views = new Set<Container>();

  constructor(private readonly pet: PetHandle) {}

  add<T extends Container>(view: T, at: Point = { x: 0, y: 0 }, motion: Partial<Motion> = {}): T {
    this.views.add(view);
    this.pet.effects.thing(view, at, { fade: "none", ...motion, lifeMs: 120_000 });
    return view;
  }

  remove(view: Container): void {
    if (this.views.delete(view)) this.pet.effects.remove(view);
  }

  clear(): void {
    for (const view of [...this.views]) this.remove(view);
  }
}

/** A soft round light. */
export function glow(radius: number, color: number, core = 0xffffff): Graphics {
  const g = new Graphics();
  for (const [size, alpha] of [
    [1, 0.1],
    [0.74, 0.14],
    [0.5, 0.24],
  ])
    g.circle(0, 0, radius * size).fill({ color, alpha });
  return g.circle(0, 0, radius * 0.3).fill({ color: core, alpha: 0.95 });
}

/** A teardrop flame, its base on (0, 0). */
export function flame(size: number, colors: readonly [number, number, number]): Graphics {
  const g = new Graphics();
  const tongue = (k: number, color: number, alpha: number): void => {
    const s = size * k;
    g.moveTo(0, 0)
      .bezierCurveTo(-s * 0.62, 0, -s * 0.58, -s * 0.62, -s * 0.12, -s * 0.98)
      .bezierCurveTo(-s * 0.16, -s * 1.2, s * 0.06, -s * 1.42, s * 0.2, -s * 1.58)
      .bezierCurveTo(s * 0.14, -s * 1.2, s * 0.62, -s * 0.8, s * 0.5, -s * 0.34)
      .bezierCurveTo(s * 0.44, -s * 0.08, s * 0.24, 0, 0, 0)
      .fill({ color, alpha });
  };
  g.circle(0, -size * 0.6, size * 1.25).fill({ color: colors[0], alpha: 0.12 });
  tongue(1, colors[0], 0.9);
  tongue(0.68, colors[1], 1);
  tongue(0.36, colors[2], 1);
  return g;
}

/** A jagged line between two points, always different. */
function jagged(from: Point, to: Point, sway: number): Point[] {
  const steps = Math.max(4, Math.round(Math.hypot(to.x - from.x, to.y - from.y) / 46));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const loose = i > 0 && i < steps ? sway : 0;
    return {
      x: from.x + (to.x - from.x) * t + randomBetween(-loose, loose),
      y: from.y + (to.y - from.y) * t + randomBetween(-loose, loose) * 0.35,
    };
  });
}

/** A bolt with branches. `core` can be dark, for black lightning. */
export function skyBolt(pet: PetHandle, from: Point, to: Point, width: number, rim: number, core = 0xffffff): void {
  const g = new Graphics();
  const trunk = jagged(from, to, 34);
  const paths = [{ points: trunk, k: 1 }];
  for (const at of trunk.slice(1, -1)) {
    if (Math.random() > 0.4) continue;
    const side = pick([-1, 1]);
    const end = { x: at.x + side * randomBetween(50, 150), y: at.y + randomBetween(40, 130) };
    paths.push({ points: jagged(at, end, 12), k: 0.4 });
  }
  for (const [k, color, alpha] of [
    [4.4, rim, 0.16],
    [2.1, rim, 0.75],
    [0.9, core, 1],
  ] as const) {
    for (const { points, k: thin } of paths) {
      points.forEach((point, i) => (i ? g.lineTo(point.x, point.y) : g.moveTo(point.x, point.y)));
      g.stroke({ width: width * k * thin, color, alpha, cap: "round", join: "round" });
    }
  }
  pet.effects.thing(g, { x: 0, y: 0 }, { lifeMs: 300, fade: "linear" });
}

/** A beam of light between two points: it snaps on, thins out and goes. */
export function lightBeam(
  pet: PetHandle,
  from: Point,
  to: Point,
  width: number,
  color: number,
  lifeMs = 420,
  core = 0xffffff,
): void {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const g = new Graphics();
  for (const [k, tint, alpha] of [
    [2.6, color, 0.16],
    [1.5, color, 0.5],
    [0.6, core, 1],
  ] as const)
    g.roundRect(0, (-width * k) / 2, length, width * k, (width * k) / 2).fill({ color: tint, alpha });
  g.rotation = Math.atan2(to.y - from.y, to.x - from.x);
  pet.effects.thing(g, from, {
    lifeMs,
    fade: "end",
    tick: (p) => {
      const t = 1 - p.lifeMs / p.maxLifeMs;
      g.scale.set(easeOut(t * 5), 1 - easeIn(t) * 0.9);
    },
  });
}

/** Something heavy meets the floor: flattened rings, dust and a jolt. */
export function groundHit(pet: PetHandle, x: number, strength: number, color: number): void {
  const at = { x, y: pet.ground };
  pet.effects.ring(at, 0xffffff, 150 * strength, 480, 6, 0.26);
  pet.effects.ring(at, color, 260 * strength, 760, 5, 0.26);
  pet.effects.ring(at, color, 380 * strength, 1000, 2.5, 0.26);
  pet.effects.dust(at, 0, -1, Math.round(8 * strength) + 4, 90 * strength);
  pet.effects.shake(9 * strength, 520);
}

/** A small caption, like the voice of a system nobody else can hear. */
export function caption(pet: PetHandle, text: string, at: Point, color: number, lifeMs: number): void {
  const view = new Container();
  const label = new Text({
    text,
    style: {
      fontFamily: "Segoe UI Semibold, Segoe UI, sans-serif",
      fontSize: 20,
      fontWeight: "700",
      fill: 0xeffbff,
      letterSpacing: 1,
    },
  });
  label.anchor.set(0.5);
  const half = Math.max(120, label.width / 2 + 26);
  const box = new Graphics()
    .poly([-half, -20, half - 14, -20, half, -6, half, 20, -half + 14, 20, -half, 6])
    .fill({ color: 0x0d2140, alpha: 0.86 })
    .stroke({ width: 2, color })
    .rect(-half + 10, -26, 46, 3)
    .rect(half - 56, 23, 46, 3)
    .fill(color);
  view.addChild(box, label);
  pet.effects.thing(view, at, {
    lifeMs,
    fade: "none",
    front: true,
    tick: (p) => {
      const age = p.maxLifeMs - p.lifeMs;
      view.scale.set(easeOut(age / 160), easeOut((age - 60) / 160));
      view.alpha = Math.min(1, p.lifeMs / 220);
      // Written letter by letter.
      label.text = text.slice(0, Math.max(1, Math.ceil((age - 120) / 16)));
    },
  });
}

/** A lotus (or any pointed flower) seen from the side, opening from its middle at (0, 0). */
export function lotus(
  size: number,
  colors: readonly [number, number, number],
): { view: Container; open(t: number): void } {
  const view = new Container();
  const petals: { petal: Graphics; turn: number; row: number }[] = [];
  for (const [row, count, spread, length] of [
    [0, 7, 1.42, 1],
    [1, 6, 0.98, 0.98],
    [2, 5, 0.5, 0.92],
  ]) {
    for (let i = 0; i < count; i++) {
      const s = size * length;
      const w = size * 0.23;
      const outline = (g: Graphics): Graphics =>
        g
          .moveTo(0, 0)
          .bezierCurveTo(-w, -s * 0.25, -w * 0.9, -s * 0.75, 0, -s)
          .bezierCurveTo(w * 0.9, -s * 0.75, w, -s * 0.25, 0, 0);
      const petal = outline(new Graphics()).fill(colors[row]);
      petal
        .moveTo(0, -s * 0.12)
        .quadraticCurveTo(-w * 0.2, -s * 0.5, 0, -s * 0.84)
        .stroke({ width: size * 0.014, color: 0xffffff, alpha: 0.6 });
      outline(petal).stroke({ width: Math.max(1.5, size * 0.016), color: 0xb04f86, alpha: 0.7, join: "round" });
      petals.push({ petal, turn: ((i / (count - 1)) * 2 - 1) * spread, row });
      view.addChild(petal);
    }
  }
  const open = (t: number): void => {
    for (const { petal, turn, row } of petals) {
      const k = overshoot(part(t, row * 0.12, 0.7 + row * 0.15));
      petal.rotation = turn * k;
      petal.scale.set(0.35 + 0.65 * Math.min(1, k), Math.max(0.05, k));
    }
  };
  open(0);
  return { view, open };
}
