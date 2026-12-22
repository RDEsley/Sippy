/** Nix's snow: the burrow it hides in, the eyes that look out of it, and the drift it dives into. */
import { Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { randomBetween } from "../shared/math";
import { ease, type PetHandle, type Step } from "./hobbies";
import { sounds } from "./sounds";

const SNOW = 0xffffff;
const SNOW_SHADE = 0xd6e8f7;
const SNOW_LINE = 0x8fb4d4;
const DARK = 0x3b3350;

/** Where the hole is, above the floor. */
export const HOLE = { x: 0, y: -22 } as const;

/** A drift of snow standing on (0, 0). */
export function drawDrift(width: number, height: number): Graphics {
  const w = width / 2;
  return new Graphics()
    .moveTo(-w, 0)
    .bezierCurveTo(-w * 0.9, -height * 0.5, -w * 0.62, -height * 0.55, -w * 0.5, -height * 0.72)
    .bezierCurveTo(-w * 0.3, -height * 1.05, w * 0.2, -height * 1.08, w * 0.42, -height * 0.78)
    .bezierCurveTo(w * 0.62, -height * 0.7, w * 0.9, -height * 0.45, w, 0)
    .closePath()
    .fill(SNOW)
    .stroke({ width: 3, color: SNOW_LINE, join: "round" })
    .moveTo(-w * 0.9, -2)
    .quadraticCurveTo(0, -height * 0.3, w * 0.9, -2)
    .closePath()
    .fill({ color: SNOW_SHADE, alpha: 0.8 });
}

/** A burrow in the snow, with its round dark door. */
export function drawBurrow(): Graphics {
  return drawDrift(136, 66)
    .ellipse(HOLE.x, HOLE.y, 32, 23)
    .fill(SNOW_SHADE)
    .stroke({ width: 2.4, color: SNOW_LINE })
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
        .stroke({ width: 2, color: 0xffb6c6, cap: "round" });
      continue;
    }
    g.ellipse(x, y, 5.4, 6.4 * open)
      .fill(0xffd9e2)
      .ellipse(x + look.x * 1.4, y + look.y, 3.6, 4.8 * open)
      .fill(0xc2325f)
      .circle(x - 1.4, y - 2 * open, 1.5 * open)
      .fill(0xffffff);
  }
}

/** Snow thrown up at a spot on the floor. */
export function snowBurst(pet: PetHandle, x: number, amount: number): void {
  pet.effects.chips({ x, y: pet.ground - 6 }, 0, -1, amount, [SNOW, 0xeaf5ff, SNOW_SHADE], SNOW_LINE);
  for (let i = 0; i < amount; i++) {
    pet.effects.snow({
      x: x + randomBetween(-60, 60) * pet.scale,
      y: pet.ground - randomBetween(30, 110) * pet.scale,
    });
  }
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
          snowBurst(pet, at, 6);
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
          snowBurst(pet, at, 5);
        },
        tick: (t) => grow(1 - ease(t)),
      },
    ],
    cleanup: () => pet.effects.remove(burrow),
  };
}
