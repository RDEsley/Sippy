/**
 * Fidgets: the little things each pet does while it just stands there, a
 * second or two at a time. Much smaller than a hobby: no lines, no props to
 * chase, only a sign that somebody's home.
 */
import { Graphics } from "pixi.js";

import { pick } from "../shared/math";
import { ease, every, Sequence, type Activity, type PetHandle, type Step } from "./hobbies";
import { castCircle } from "./spellCircle";

type Fidget = (pet: PetHandle) => Step[];

const wave = (t: number, times: number): number => Math.sin(t * Math.PI * 2 * times);
/** 0 at both ends, 1 in the middle. */
const arch = (t: number): number => Math.sin(t * Math.PI);
const staffTip = (pet: PetHandle) => pet.toGlobal(pet.character.wand ?? { x: 0, y: -pet.character.height });

const FIDGETS: Record<string, readonly Fidget[]> = {
  droplet: [
    // A jelly wobble, for the joy of it.
    (pet) => [
      {
        ms: 1300,
        enter: () => pet.react({ eyes: "happy", mouth: "smile", brows: "none" }, 1200),
        tick: (t) => {
          const k = wave(t, 4) * (1 - t) * 0.13;
          pet.pose.scaleX = 1 + k;
          pet.pose.scaleY = 1 - k;
        },
      },
    ],
    // One absent-minded bubble.
    (pet) => [
      {
        ms: 900,
        enter: () => {
          pet.react({ eyes: "closed", mouth: "o", brows: "none" }, 800);
          pet.effects.soapBubble(pet.mouth(), pick([-1, 1]) * 0.13);
        },
        tick: (t) => (pet.pose.scaleY = 1 + arch(t) * 0.06),
      },
    ],
  ],
  mochi: [
    // A big stretchy yawn, like dough being pulled.
    (pet) => [
      {
        ms: 1500,
        enter: () => pet.react({ eyes: "squeeze", mouth: "shout", brows: "none" }, 1300),
        tick: (t) => {
          pet.pose.scaleY = 1 + arch(t) * 0.24;
          pet.pose.scaleX = 1 - arch(t) * 0.12;
        },
      },
    ],
    // Kneads itself.
    (pet) => [
      {
        ms: 1500,
        enter: () => pet.react({ eyes: "happy", mouth: "cat", brows: "none", blush: true }, 1400),
        tick: (t) => {
          const k = Math.abs(wave(t, 1.5)) * 0.14;
          pet.pose.scaleX = 1 + k;
          pet.pose.scaleY = 1 - k;
        },
      },
    ],
  ],
  cloud: [
    // A drizzle it didn't mean to do.
    (pet) => {
      const drizzle = every(110, () => pet.effects.rain(pet.toGlobal({ x: 0, y: -8 }), 50 * pet.scale));
      return [
        {
          ms: 1600,
          enter: () => pet.react({ eyes: "half", mouth: "wavy", brows: "worried", blush: true }, 1500),
          tick: (t, deltaMs) => {
            pet.pose.hover = arch(t) * 16 * pet.scale;
            drizzle(t, deltaMs);
          },
        },
      ];
    },
    // Takes a deep breath and puffs itself up.
    (pet) => [
      {
        ms: 1500,
        enter: () => pet.react({ eyes: "closed", mouth: "smile", brows: "none", puffed: true }, 1400),
        tick: (t) => (pet.pose.scaleX = pet.pose.scaleY = 1 + arch(t) * 0.13),
      },
    ],
  ],
  elf: [
    // Lights the gem of her staff, just to look at it.
    (pet) => [
      {
        ms: 1900,
        enter: () => {
          pet.react({ eyes: "half", mouth: "smile", brows: "none" }, 1800);
          castCircle(pet, staffTip(pet), 17 * pet.scale, 0xffd98a, 1700, { spin: 0.004 });
        },
        tick: (t) => {
          pet.pose.lean = arch(t) * 0.04;
          if (Math.random() < 0.12) pet.effects.sparkles(staffTip(pet), 1, 12, [0xffffff, 0xffd98a]);
        },
      },
    ],
    // Nods off for a second. A thousand years will do that.
    (pet) => [
      {
        ms: 1500,
        enter: () => pet.react({ eyes: "closed", mouth: "flat", brows: "none" }, 1400),
        tick: (t) => (pet.pose.lean = ease(t) * 0.12),
      },
      {
        ms: 600,
        enter: () => pet.react({ eyes: "wide", mouth: "flat", brows: "raised" }, 600),
        tick: (t) => (pet.pose.lean = 0.12 * (1 - Math.min(1, t * 4))),
      },
    ],
  ],
  frog: [
    // A proud croak: the whole frog puffs up twice.
    (pet) => [
      {
        ms: 1300,
        enter: () => pet.react({ eyes: "closed", mouth: "grin", brows: "none", puffed: true }, 1200),
        tick: (t) => {
          const k = Math.pow(wave(t, 1), 2);
          pet.pose.scaleX = 1 + k * 0.13;
          pet.pose.scaleY = 1 - k * 0.05;
        },
      },
      { ms: 250, enter: () => pet.effects.note(pet.headTop()) },
    ],
    // Looks for flies, one side and then the other.
    (pet) => [
      {
        ms: 1800,
        enter: () => pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, 1700),
        tick: (t) => (pet.pose.lean = wave(t, 1) * 0.11),
      },
    ],
  ],
  penguin: [
    // Flaps hard. Nearly takes off. Nearly.
    (pet) => [
      {
        ms: 1300,
        enter: () => pet.react({ eyes: "squeeze", mouth: "shout", brows: "focused" }, 1200),
        tick: (t) => {
          pet.pose.hover = Math.abs(wave(t, 3)) * 8 * pet.scale;
          pet.pose.scaleX = 1 + wave(t, 6) * 0.05;
        },
      },
    ],
    // Shakes the snow off.
    (pet) => [
      {
        ms: 1000,
        enter: () => pet.react({ eyes: "closed", mouth: "smile", brows: "none" }, 900),
        tick: (t) => {
          pet.pose.lean = wave(t, 5) * 0.08 * (1 - t);
          if (Math.random() < 0.22) pet.effects.snow(pet.headTop());
        },
      },
    ],
  ],
  mage: [
    // Strikes a pose, with embers at the tip of the staff.
    (pet) => [
      {
        ms: 1500,
        enter: () => pet.react({ eyes: "half", mouth: "smirk", brows: "sly" }, 1400),
        tick: (t) => {
          pet.pose.lean = -arch(t) * 0.1;
          if (Math.random() < 0.2) pet.effects.sparkles(staffTip(pet), 1, 10, [0xff7b3d, 0xffb347, 0xffe08a]);
        },
      },
    ],
    // Giggles at an explosion she's planning.
    (pet) => [
      {
        ms: 1200,
        enter: () => pet.react({ eyes: "happy", mouth: "laugh", brows: "none", blush: true }, 1100),
        tick: (t) => (pet.pose.hover = Math.abs(wave(t, 3)) * 5 * pet.scale),
      },
    ],
  ],
  slime: [
    // Melts a little, then remembers it has a shape.
    (pet) => [
      {
        ms: 1900,
        enter: () => pet.react({ eyes: "half", mouth: "blep", brows: "none" }, 1600),
        tick: (t) => {
          const k = t < 0.7 ? ease(t / 0.7) : 1 - ease((t - 0.7) / 0.3);
          pet.pose.scaleY = 1 - k * 0.38;
          pet.pose.scaleX = 1 + k * 0.3;
        },
      },
      { ms: 500, tick: (t) => (pet.pose.scaleY = 1 + wave(t, 1.5) * 0.12 * (1 - t)) },
    ],
    // Burps up a bit of itself.
    (pet) => [
      {
        ms: 1000,
        enter: () => {
          pet.react({ eyes: "wide", mouth: "o", brows: "raised", blush: true }, 900);
          pet.effects.ball(pet.mouth(), pick([-1, 1]) * 0.1, -0.42, 0x5cbcf8, 6 * pet.scale, 1800);
        },
        tick: (t) => (pet.pose.scaleX = 1 + wave(t, 2) * 0.1 * (1 - t)),
      },
    ],
  ],
  ghost: [
    // A lazy somersault.
    (pet) => [
      {
        ms: 1500,
        enter: () => pet.react({ eyes: "happy", mouth: "laugh", brows: "none" }, 1400),
        tick: (t) => {
          pet.pose.spin = t < 1 ? ease(t) * Math.PI * 2 : 0;
          pet.pose.hover = arch(t) * 26 * pet.scale;
        },
      },
    ],
    // Peek-a-boo.
    (pet) => [
      {
        ms: 1700,
        enter: () => pet.react({ eyes: "wink", mouth: "blep", brows: "none" }, 1600),
        tick: (t) => (pet.pose.alpha = 1 - arch(t) * 0.85),
      },
    ],
  ],
  fox: [
    // Heard something. Leans in... no, nothing.
    (pet) => [
      {
        ms: 1500,
        enter: () => pet.react({ eyes: "wide", mouth: "flat", brows: "raised" }, 1400),
        tick: (t) => (pet.pose.lean = Math.sign(wave(t, 1)) * Math.min(1, Math.abs(wave(t, 1)) * 2) * 0.13),
      },
      { ms: 500, enter: () => pet.react({ eyes: "happy", mouth: "cat", brows: "none" }, 500) },
    ],
    // Eyes shut, nose up, tongue out: catching a snowflake.
    (pet) => [
      {
        ms: 1900,
        enter: () => {
          pet.react({ eyes: "closed", mouth: "blep", brows: "none" }, 1800);
          pet.effects.snow(pet.headTop());
        },
        tick: (t) => (pet.pose.lean = -arch(t) * 0.09),
      },
    ],
    // A long stretch, front paws first.
    (pet) => [
      {
        ms: 1500,
        enter: () => pet.react({ eyes: "closed", mouth: "o", brows: "none" }, 1400),
        tick: (t) => {
          pet.pose.scaleX = 1 + arch(t) * 0.12;
          pet.pose.scaleY = 1 - arch(t) * 0.12;
        },
      },
    ],
  ],
  spider: [
    // Counts its legs. All there.
    (pet) => [
      {
        ms: 1600,
        enter: () => pet.react({ eyes: "half", mouth: "o", brows: "focused" }, 1500),
        tick: (t) => (pet.pose.lean = wave(t, 4) * 0.05),
      },
      { ms: 500, enter: () => pet.react({ eyes: "happy", mouth: "smile", brows: "none" }, 500) },
    ],
    // A hero's pose, held for as long as it can.
    (pet) => [
      {
        ms: 1500,
        enter: () => pet.react({ eyes: "star", mouth: "smirk", brows: "focused" }, 1400),
        tick: (t) => {
          pet.pose.scaleY = 1 + arch(t) * 0.12;
          pet.pose.lean = arch(t) * 0.1;
        },
      },
    ],
  ],
  rock: [
    // A very slow blink. That's it. It's a rock.
    (pet) => [{ ms: 1600, enter: () => pet.react({ eyes: "closed", mouth: "flat", brows: "none" }, 1500) }],
    // A leaf lands on it. It allows this.
    (pet) => [
      {
        ms: 1800,
        enter: () => {
          const top = pet.toGlobal({ x: 12, y: -66 });
          const leaf = new Graphics()
            .ellipse(0, 0, 7, 3.4)
            .fill(0x8fd08a)
            .stroke({ width: 1.6, color: 0x3f7a4a })
            .moveTo(-6, 0)
            .lineTo(6, 0)
            .stroke({ width: 1.2, color: 0x3f7a4a });
          leaf.scale.set(pet.scale);
          pet.effects.thing(leaf, top, {
            lifeMs: 4200,
            front: true,
            tick: (p) => {
              const left = 1 - Math.min(1, (p.maxLifeMs - p.lifeMs) / 1700);
              const sway = Math.sin(left * 9) * left;
              p.view.position.set(top.x + (46 * left + sway * 18) * pet.scale, top.y - 96 * left * pet.scale);
              p.view.rotation = sway * 0.7;
            },
          });
        },
      },
      { ms: 1500, enter: () => pet.react({ eyes: "half", mouth: "smile", brows: "none" }, 1400) },
    ],
  ],
};

/** Starts one of the pet's fidgets, or null if it has none. */
export function startFidget(pet: PetHandle): Activity | null {
  const own = FIDGETS[pet.character.id];
  return own ? new Sequence(pick(own)(pet)) : null;
}
