/** Nix's burrow in the ground: the mound of earth, its dark door and the eyes that look out of it. */
import { Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { ease, type PetHandle, type Step } from "./hobbies";
import { sounds } from "./sounds";

const EARTH = 0xa8734a;
const EARTH_LIGHT = 0xc08a5c;
const EARTH_SHADE = 0x80532f;
const EARTH_LINE = 0x573620;
const GRASS = 0x7fb955;
const GRASS_LINE = 0x4b7a34;
const PEBBLE = 0xd8c3a5;
const DARK = 0x2b1c1a;

/** Where the hole is, above the floor. */
export const HOLE = { x: 0, y: -22 } as const;

/** A burrow dug in the earth, standing on (0, 0), with grass on top and a round dark door. */
export function drawBurrow(): Graphics {
  const w = 68;
  const h = 66;
  const g = new Graphics();
  // Blades of grass, rooted behind the top of the mound.
  for (const [x, y, lean] of [
    [-24, -57, -6],
    [-18, -60, 0],
    [-11, -62, 5],
    [16, -61, -3],
    [22, -58, 4],
  ])
    g.moveTo(x - 3, y + 6)
      .quadraticCurveTo(x - 1, y - 4, x + lean, y - 12)
      .quadraticCurveTo(x + 3, y - 3, x + 3, y + 6)
      .closePath()
      .fill(GRASS)
      .stroke({ width: 1.8, color: GRASS_LINE, join: "round" });
  g.moveTo(-w, 0)
    .bezierCurveTo(-w * 0.95, -h * 0.4, -w * 0.72, -h * 0.55, -w * 0.52, -h * 0.76)
    .bezierCurveTo(-w * 0.3, -h * 1.02, w * 0.2, -h * 1.05, w * 0.44, -h * 0.8)
    .bezierCurveTo(w * 0.68, -h * 0.62, w * 0.94, -h * 0.42, w, 0)
    .closePath()
    .fill(EARTH)
    .stroke({ width: 3, color: EARTH_LINE, join: "round" })
    .moveTo(-w * 0.96, -2)
    .quadraticCurveTo(-w * 0.5, -h * 0.26, 0, -h * 0.16)
    .quadraticCurveTo(w * 0.5, -h * 0.26, w * 0.96, -2)
    .closePath()
    .fill({ color: EARTH_SHADE, alpha: 0.7 });
  // Lumps of lighter earth and a few pebbles.
  for (const [x, y, r] of [
    [-20, -52, 4],
    [8, -56, 3],
    [40, -36, 4],
    [-46, -26, 3.4],
  ])
    g.ellipse(x, y, r * 1.5, r * 0.8).fill(EARTH_LIGHT);
  for (const [x, y, r] of [
    [-40, -37, 3],
    [27, -47, 2.6],
    [50, -14, 3.4],
    [-54, -9, 2.8],
  ])
    g.ellipse(x, y, r * 1.2, r)
      .fill(PEBBLE)
      .stroke({ width: 1.4, color: EARTH_LINE });
  return g
    .ellipse(HOLE.x, HOLE.y, 32, 23)
    .fill(EARTH_SHADE)
    .stroke({ width: 2.4, color: EARTH_LINE })
    .ellipse(HOLE.x, HOLE.y + 2, 27, 19)
    .fill(DARK);
}

/** Two eyes in the dark. `open` goes from 0 to 1, `look` from -1 to 1. */
export function drawPeek(g: Graphics, open: number, look: Point): void {
  g.clear();
  for (const side of [-1, 1]) {
    const x = side * 9 + look.x * 4;
    const y = look.y * 2.5;
    if (open < 0.15) {
      g.moveTo(x - 4, y)
        .quadraticCurveTo(x, y + 2.5, x + 4, y)
        .stroke({ width: 2, color: 0xffc27a, cap: "round" });
      continue;
    }
    g.ellipse(x, y, 5.4, 6.4 * open)
      .fill(0xffe2b0)
      .ellipse(x + look.x * 1.4, y + look.y, 3.6, 4.8 * open)
      .fill(0xc96a1c)
      .circle(x - 1.4, y - 2 * open, 1.5 * open)
      .fill(0xffffff);
  }
}

/** Earth thrown up at a spot on the floor. */
export function earthBurst(pet: PetHandle, x: number, amount: number): void {
  const colors = [EARTH, EARTH_LIGHT, EARTH_SHADE];
  pet.effects.chips({ x, y: pet.ground - 6 }, 0, -1, amount * 2, colors, EARTH_LINE);
  pet.effects.dust({ x, y: pet.ground }, 0, -1, Math.ceil(amount / 2), 40 * pet.scale);
}

/** Raises a burrow at `x`, behind the pet. */
export function raiseBurrow(pet: PetHandle, burrow: Graphics, x: number): void {
  burrow.scale.set(pet.scale, 0);
  pet.effects.thing(burrow, { x, y: pet.ground + 1 }, { lifeMs: 30_000, fade: "none" });
}

/** Jumps from `from` to `to`, shrinking into the hole there (or growing out of it). */
export function throughTheHole(pet: PetHandle, from: number, to: number, into: boolean): Step {
  return {
    ms: 520,
    enter: () => {
      sounds.play(into ? "whoosh" : "pop");
      pet.pose.alpha = 1;
      pet.react({ eyes: into ? "squeeze" : "happy", mouth: "grin", brows: "none" }, 600);
    },
    tick: (t) => {
      const k = ease(t);
      const size = into ? 1 - k * 0.8 : 0.2 + k * 0.8;
      const deep = into ? k : 1 - k;
      pet.setX(from + (to - from) * k);
      pet.pose.scaleX = size;
      pet.pose.scaleY = size;
      pet.pose.hover = (Math.sin(t * Math.PI) * 46 + deep * 8) * pet.scale;
      pet.pose.alpha = deep > 0.8 ? Math.max(0, (1 - deep) / 0.2) : 1;
    },
  };
}

/** Down a burrow that opens right under it, or up out of one. Used to leave, to come back and to fetch water. */
export function burrowWay(pet: PetHandle, into: boolean, at: number = pet.x): { steps: Step[]; cleanup: () => void } {
  const burrow = drawBurrow();
  const grow = (k: number): void => {
    if (!burrow.destroyed) burrow.scale.y = Math.max(0.001, k) * pet.scale;
  };
  return {
    steps: [
      {
        ms: 420,
        enter: () => {
          pet.setX(at);
          if (!into) pet.pose.alpha = 0;
          raiseBurrow(pet, burrow, at);
          earthBurst(pet, at, 6);
          sounds.play("rubble");
        },
        tick: (t) => grow(ease(t)),
      },
      throughTheHole(pet, at, at, into),
      {
        ms: 360,
        enter: () => {
          pet.pose.alpha = into ? 0 : 1;
          pet.pose.hover = 0;
          pet.pose.scaleX = 1;
          pet.pose.scaleY = 1;
          earthBurst(pet, at, 5);
        },
        tick: (t) => grow(1 - ease(t)),
      },
    ],
    cleanup: () => pet.effects.remove(burrow),
  };
}
