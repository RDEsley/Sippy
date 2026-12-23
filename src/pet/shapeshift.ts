/**
 * Gloop changes shape: two bounces and it pours itself into a person, one
 * jump and it's a slime again.
 */
import { Container, FillGradient, Graphics } from "pixi.js";

import { pick } from "../shared/math";
import { ease, Sequence, type Activity, type PetHandle } from "./hobbies";
import { sounds } from "./sounds";

/** How long it stays a slime before turning into a person, and a person before going back. */
export const SLIME_MS = 10 * 60_000;
export const PERSON_MS = 5 * 60_000;

export const SHIFT_LINES = {
  person: [
    "Ta-da! I have legs! 💧",
    "Two bounces, and I'm somebody else. Well, still me.",
    "Look, hands! What do people do with these?",
  ],
  thrown: ["Whoa! I grew legs up here! 💧", "Twice in a row?! Fine, you get the tall version."],
  slime: ["Blorp! Much comfier. 💧", "Legs are overrated.", "Back to my favourite shape."],
} as const;

/** Half width and height of the jelly, for a slime and for a person. */
const SLIME = { w: 50, h: 66 };
const PERSON = { w: 42, h: 116 };

/** Slower than this, or more sideways than up, isn't a throw up in the air. In px per ms. */
const UP_SPEED = 0.8;
/** How long after a throw another one still counts as "in a row". */
const IN_A_ROW_MS = 10_000;

/** Counts throws straight up: the second in a row turns a slime into a person. */
export class UpThrows {
  private lastMs = -Infinity;

  /** The pet was let go with this velocity; true if that makes two throws up in a row. */
  add(vx: number, vy: number, nowMs: number): boolean {
    const up = -vy >= UP_SPEED && -vy > Math.abs(vx);
    const second = up && nowMs - this.lastMs <= IN_A_ROW_MS;
    this.lastMs = up && !second ? nowMs : -Infinity;
    return second;
  }
}

export interface Shifter {
  pet: PetHandle;
  /** Drawn over the body, in its own units. */
  layer: Container;
  become(person: boolean): void;
}

/** Shapeless jelly, `k` of the way from a slime (0) to a person (1). */
function jelly(): { view: Graphics; shape(k: number, wobble: number, alpha: number): void } {
  const view = new Graphics();
  const fill = new FillGradient({
    type: "linear",
    start: { x: 0, y: 0 },
    end: { x: 0, y: 1 },
    colorStops: [
      { offset: 0, color: 0xe4f5fb },
      { offset: 0.45, color: 0xc9e8f4 },
      { offset: 1, color: 0xa7c8ec },
    ],
    textureSpace: "local",
  });
  return {
    view,
    shape(k, wobble, alpha) {
      const w = (SLIME.w + (PERSON.w - SLIME.w) * k) * (1 - wobble);
      const h = (SLIME.h + (PERSON.h - SLIME.h) * k) * (1 + wobble);
      view.alpha = alpha;
      view
        .clear()
        .moveTo(-w, -15)
        .bezierCurveTo(-w, -h * 0.67, -w * 0.58, -h, 0, -h)
        .bezierCurveTo(w * 0.58, -h, w, -h * 0.67, w, -15)
        .bezierCurveTo(w, -3, w * 0.8, 1, w * 0.48, 1)
        .lineTo(-w * 0.48, 1)
        .bezierCurveTo(-w * 0.8, 1, -w, -3, -w, -15)
        .closePath()
        .fill(fill)
        .stroke({ width: 3, color: 0x6f9fd0, join: "round" })
        .ellipse(-w * 0.5, -h * 0.72, w * 0.12, h * 0.1)
        .fill({ color: 0xffffff, alpha: 0.9 });
    },
  };
}

/** The jelly a person comes out of, clearing up over `body`, for a change in mid-air. */
export function clearUp(body: Container): Activity {
  const goo = jelly();
  body.addChild(goo.view);
  return new Sequence(
    [{ ms: 600, tick: (t) => goo.shape(ease(Math.min(1, t * 2.5)), Math.sin(t * Math.PI * 4) * 0.06, 1 - ease(t)) }],
    () => goo.view.destroy(),
  );
}

/** Drops of jelly flying off all around. */
function spatter(pet: PetHandle, height: number, count: number): void {
  const at = { x: pet.x, y: pet.ground - pet.pose.hover - height * pet.scale };
  pet.effects.splash(at, 0, -0.6, 0xa7c8ec, count, 1.4);
}

/** Bounces twice, stretches up, and there's somebody in there. */
export function becomePerson({ pet, layer, become }: Shifter): Activity {
  const { pose } = pet;
  const goo = jelly();
  const bounce = (height: number, ms: number) => [
    {
      ms: 170,
      tick: (t: number) => {
        pose.hover = 0;
        pose.scaleY = 1 - Math.sin(t * Math.PI) * 0.26;
        pose.scaleX = 1 + Math.sin(t * Math.PI) * 0.2;
      },
    },
    {
      ms,
      enter: () => {
        sounds.play("boing");
        pet.react({ eyes: "happy", mouth: "grin", brows: "none" }, ms);
      },
      tick: (t: number) => {
        pose.hover = 4 * t * (1 - t) * height * pet.scale;
        const speed = Math.abs(1 - 2 * t);
        pose.scaleY = 1 + speed * 0.1;
        pose.scaleX = 1 - speed * 0.07;
      },
    },
  ];
  return new Sequence(
    [
      ...bounce(45, 460),
      ...bounce(75, 560),
      {
        ms: 420,
        enter: () => {
          pose.hover = 0;
          pose.scaleX = pose.scaleY = 1;
          layer.addChild(goo.view);
          spatter(pet, 12, 12);
          pet.effects.puddle({ x: pet.x, y: pet.ground }, 0xa7c8ec, 60);
        },
        tick: (t) => {
          pose.alpha = Math.max(0, 1 - t * 4);
          // Squashed by the landing first, then up it goes.
          goo.shape(ease(t), t < 0.35 ? -0.18 * Math.sin((t / 0.35) * Math.PI) : 0, Math.min(1, t * 6));
        },
      },
      {
        ms: 620,
        enter: () => {
          become(true);
          pose.alpha = 1;
          sounds.play("sparkle");
          pet.react({ eyes: "closed", mouth: "smile", brows: "none" }, 620);
        },
        tick: (t) => goo.shape(1, Math.sin(t * Math.PI * 4) * 0.05 * (1 - t), 1 - ease(t)),
      },
      {
        ms: 1300,
        enter: () => {
          goo.view.visible = false;
          spatter(pet, 60, 9);
          pet.react({ eyes: "sparkle", mouth: "grin", brows: "raised", blush: true }, 2200);
          pet.say(pick(SHIFT_LINES.person), 3200);
        },
        tick: (t) => {
          pose.scaleY = 1 + Math.sin(t * Math.PI * 5) * 0.05 * (1 - t);
          pose.scaleX = 2 - pose.scaleY;
        },
      },
    ],
    () => goo.view.destroy(),
  );
}

/** Jumps, melts on the way up, and lands as a slime. */
export function becomeSlime({ pet, layer, become }: Shifter): Activity {
  const { pose } = pet;
  const goo = jelly();
  let melted = false;
  return new Sequence(
    [
      {
        ms: 300,
        enter: () => pet.react({ eyes: "squeeze", mouth: "smile", brows: "none" }, 300),
        tick: (t) => {
          pose.scaleY = 1 - ease(t) * 0.14;
          pose.scaleX = 1 + ease(t) * 0.08;
        },
      },
      {
        ms: 780,
        enter: () => {
          sounds.play("boing");
          layer.addChild(goo.view);
          pet.react({ eyes: "happy", mouth: "laugh", brows: "none" }, 1100);
        },
        tick: (t) => {
          pose.hover = 4 * t * (1 - t) * 95 * pet.scale;
          pose.scaleX = 1;
          pose.scaleY = 1 + Math.max(0, 1 - t * 4) * 0.08;
          goo.view.y = -pose.hover / Math.max(0.01, pet.scale);
          if (t >= 0.5 && !melted) {
            melted = true;
            become(false);
            spatter(pet, 60, 12);
          }
          if (!melted) {
            goo.shape(1, 0, ease(Math.min(1, Math.max(0, (t - 0.15) / 0.3))));
          } else {
            const k = Math.min(1, (t - 0.5) / 0.3);
            pose.alpha = k < 1 ? 0 : 1;
            goo.shape(1 - ease(k), Math.sin(k * Math.PI * 2) * 0.06, k < 1 ? 1 : 1 - (t - 0.8) / 0.2);
          }
        },
      },
      {
        ms: 800,
        enter: () => {
          goo.view.visible = false;
          pose.hover = 0;
          pose.alpha = 1;
          sounds.play("thud");
          pet.effects.puddle({ x: pet.x, y: pet.ground }, 0xa7c8ec, 70);
          spatter(pet, 8, 9);
          pet.react({ eyes: "squeeze", mouth: "grin", brows: "none" }, 500);
          pet.say(pick(SHIFT_LINES.slime), 2600);
        },
        tick: (t) => {
          const wave = Math.cos(t * Math.PI * 5) * (1 - t) * (1 - t);
          pose.scaleY = 1 - wave * 0.32;
          pose.scaleX = 1 + wave * 0.26;
        },
      },
    ],
    () => goo.view.destroy(),
  );
}
