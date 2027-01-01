/**
 * Fidgets: the little things each pet does while it just stands there, a
 * second or two at a time. Much smaller than a hobby: no lines, no props to
 * chase, only a sign that somebody's home.
 */
import { Graphics } from "pixi.js";

import { pick } from "../shared/math";
import { BunnyBody } from "./bunnyBody";
import { checkStash, packUp } from "./bunnyPlay";
import { freshAir, holster, quickDraw, twirl } from "./burgPlay";
import { ease, every, Sequence, type Activity, type PetHandle, type Step } from "./hobbies";
import { ADMIRE, atEase, SALUTE } from "./knightPlay";
import { KnightBody } from "./knightBody";
import { checkBlade, windRises } from "./xaksPlay";
import { PersonBody } from "./personBody";
import { castCircle } from "./spellCircle";
import { STAND as ZOMBIE_STAND, ZombieBody } from "./zombieBody";
import { pullTogether } from "./zombiePlay";

type Fidget = (pet: PetHandle) => Step[];

const wave = (t: number, times: number): number => Math.sin(t * Math.PI * 2 * times);
/** 0 at both ends, 1 in the middle. */
const arch = (t: number): number => Math.sin(t * Math.PI);
const staffTip = (pet: PetHandle) => pet.toGlobal(pet.character.wand ?? { x: 0, y: -pet.character.height });

function drawDonut(): Graphics {
  const g = new Graphics()
    .circle(0, 0, 10)
    .fill(0xe2a566)
    .stroke({ width: 1.8, color: 0x7a4a24 })
    .circle(0, -0.6, 8.2)
    .fill(0xff9fc0)
    .circle(0, 0, 3.2)
    .fill(0xfff3e2)
    .stroke({ width: 1.5, color: 0x7a4a24 });
  const sprinkles = [0xffffff, 0xfff07a, 0x8fd3ff, 0xffffff, 0xb59cff, 0xfff07a, 0x8fe39a];
  sprinkles.forEach((color, i) => {
    const a = (i / sprinkles.length) * Math.PI * 2;
    const [x, y] = [Math.cos(a) * 5.8, Math.sin(a) * 5.8 - 0.4];
    g.moveTo(x - 0.9, y - 0.5)
      .lineTo(x + 0.9, y + 0.5)
      .stroke({ width: 1.3, color, cap: "round" });
  });
  return g;
}

function drawMoon(): Graphics {
  return new Graphics()
    .circle(0, 0, 30)
    .fill({ color: 0xfff3b0, alpha: 0.22 })
    .circle(0, 0, 21)
    .fill(0xfff0b8)
    .stroke({ width: 2, color: 0xe0b85a })
    .circle(-7, -6, 4.2)
    .circle(6, 5, 5.4)
    .circle(8, -9, 2.6)
    .circle(-6, 9, 2.8)
    .fill({ color: 0xe9cc7c, alpha: 0.75 });
}

const FIDGETS: Record<string, readonly Fidget[]> = {
  pirate: [windRises, checkBlade],
  guardian: [twirl, quickDraw, freshAir],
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
          pet.effects.ball(pet.mouth(), pick([-1, 1]) * 0.1, -0.42, 0xa7c8ec, 6 * pet.scale, 1800);
        },
        tick: (t) => (pet.pose.scaleX = 1 + wave(t, 2) * 0.1 * (1 - t)),
      },
    ],
    // Puffs up like a balloon, then lets it all out.
    (pet) => [
      {
        ms: 1100,
        enter: () => pet.react({ eyes: "closed", mouth: "flat", brows: "none", puffed: true }, 1100),
        tick: (t) => (pet.pose.scaleX = pet.pose.scaleY = 1 + ease(t) * 0.24),
      },
      {
        ms: 1100,
        enter: () => pet.react({ eyes: "squeeze", mouth: "o", brows: "none" }, 700),
        tick: (t) => {
          const left = Math.pow(1 - t, 2);
          pet.pose.scaleX = 1 + left * 0.24 + wave(t, 6) * 0.07 * left;
          pet.pose.scaleY = 1 + left * 0.24 - wave(t, 6) * 0.07 * left;
          pet.pose.lean = wave(t, 4) * 0.09 * left;
        },
      },
    ],
    // A drop hops out of its head, looks around and dives back in.
    (pet) => [
      {
        ms: 900,
        enter: () => {
          pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, 1000);
          const drop = new Graphics().circle(0, 0, 6).fill(0xa7c8ec).circle(-1.8, -2, 1.8).fill(0xf9fdff);
          drop.scale.set(pet.scale);
          const gravity = 0.0016;
          pet.effects.thing(drop, pet.headTop(), { vy: -gravity * 450, gravity, lifeMs: 900, fade: "none" });
        },
        tick: (t) => (pet.pose.scaleY = 1 + Math.max(0, 1 - t * 5) * 0.14),
      },
      {
        ms: 800,
        enter: () => pet.react({ eyes: "happy", mouth: "smile", brows: "none" }, 800),
        tick: (t) => {
          const ripple = Math.cos(t * Math.PI * 5) * (1 - t) * (1 - t) * 0.2;
          pet.pose.scaleY = 1 - ripple;
          pet.pose.scaleX = 1 + ripple * 0.8;
        },
      },
    ],
    // Peekaboo: a puddle, and suddenly not.
    (pet) => [
      {
        ms: 1500,
        enter: () => pet.react({ eyes: "closed", mouth: "smile", brows: "none" }, 1450),
        tick: (t) => {
          const k = ease(Math.min(1, t * 2.6));
          pet.pose.scaleY = 1 - k * 0.72;
          pet.pose.scaleX = 1 + k * 0.42;
        },
      },
      {
        ms: 620,
        enter: () => pet.react({ eyes: "sparkle", mouth: "laugh", brows: "raised" }, 1300),
        tick: (t) => {
          const up = ease(Math.min(1, t * 4));
          pet.pose.hover = arch(t) * 34 * pet.scale;
          pet.pose.scaleY = 0.28 + up * 0.72 + arch(t) * 0.16;
          pet.pose.scaleX = 1.42 - up * 0.42 - arch(t) * 0.1;
        },
      },
      {
        ms: 600,
        enter: () => (pet.pose.hover = 0),
        tick: (t) => {
          const ripple = Math.cos(t * Math.PI * 4) * (1 - t) * (1 - t) * 0.26;
          pet.pose.scaleY = 1 - ripple;
          pet.pose.scaleX = 1 + ripple * 0.8;
        },
      },
    ],
  ],
  // Gloop on two legs.
  person: [
    // Waves at you: it has just learned how.
    (pet) => [
      {
        ms: 2000,
        enter: () => pet.react({ eyes: "happy", mouth: "grin", brows: "none" }, 1900),
        tick: (t) => {
          if (!(pet.body instanceof PersonBody)) return;
          const up = ease(Math.min(1, t * 5, (1 - t) * 5));
          pet.body.wave = up * (1 + wave(t, 5) * 0.16);
          pet.pose.lean = up * 0.03;
        },
      },
    ],
    // Forgets for a moment that people are solid.
    (pet) => [
      {
        ms: 1500,
        enter: () => pet.react({ eyes: "wide", mouth: "wavy", brows: "raised", blush: true }, 1500),
        tick: (t) => {
          const k = wave(t, 5) * (1 - t) * 0.09;
          pet.pose.scaleX = 1 + k;
          pet.pose.scaleY = 1 - k;
        },
      },
    ],
    // Rocks on its feet, trying out its knees.
    (pet) => [
      {
        ms: 2200,
        enter: () => pet.react({ eyes: "normal", mouth: "smile", brows: "raised" }, 2100),
        tick: (t) => {
          pet.pose.lean = wave(t, 2) * 0.09 * arch(t);
          pet.pose.scaleY = 1 - Math.abs(wave(t, 2)) * 0.05 * arch(t);
        },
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
    // A donut, its favourite. Three bites.
    (pet) => {
      const donut = drawDonut();
      donut.scale.set(pet.scale);
      let bites = 0;
      let held = false;
      const hold = (y: number): void => {
        held = true;
        if (!donut.destroyed) donut.position.copyFrom(pet.toGlobal({ x: 0, y }));
      };
      return [
        {
          ms: 700,
          enter: () => {
            pet.react({ eyes: "sparkle", mouth: "smile", brows: "raised" }, 700);
            pet.effects.thing(donut, pet.toGlobal({ x: 0, y: -30 }), {
              lifeMs: 4000,
              fade: "none",
              front: true,
              // Interrupted halfway: it doesn't leave a donut hanging in the air.
              // Told by frames, not by time: one slow frame doesn't mean it let go.
              tick: (p) => {
                if (!held) p.lifeMs = 0;
                held = false;
              },
            });
          },
          tick: (t) => hold(-32 - ease(t) * 14),
        },
        {
          ms: 2100,
          enter: () => pet.react({ eyes: "happy", mouth: "full", brows: "none", puffed: true, blush: true }, 2100),
          tick: (t) => {
            hold(-46 - Math.abs(wave(t, 1.5)) * 5);
            const now = Math.min(3, Math.floor(t * 3 + 0.5));
            if (now === bites) return;
            bites = now;
            pet.effects.crumbs(pet.mouth(), 0xd99a5b);
            if (bites === 3) pet.effects.remove(donut);
            else if (!donut.destroyed) donut.scale.set(pet.scale * (1 - bites * 0.25));
          },
        },
        {
          ms: 700,
          enter: () => {
            pet.effects.remove(donut);
            pet.react({ eyes: "closed", mouth: "blep", brows: "none", blush: true }, 700);
          },
        },
      ];
    },
    // The moon comes out, just for it. It would love to go there one day.
    (pet) => [
      {
        ms: 3000,
        enter: () => {
          pet.react({ eyes: "sparkle", mouth: "o", brows: "raised" }, 2900);
          const moon = drawMoon();
          const at = pet.toGlobal({ x: 80, y: -138 });
          pet.effects.thing(moon, at, {
            lifeMs: 3000,
            fade: "none",
            tick: (p) => {
              const t = 1 - p.lifeMs / p.maxLifeMs;
              moon.alpha = Math.min(1, arch(t) * 2.2);
              moon.scale.set(pet.scale * (0.8 + arch(t) * 0.2));
              moon.position.set(at.x, at.y + (1 - Math.min(1, arch(t) * 1.6)) * 26 * pet.scale);
            },
          });
        },
        tick: (t) => {
          pet.pose.hover = arch(t) * 20 * pet.scale;
          pet.pose.lean = arch(t) * 0.09;
          if (Math.random() < 0.05) pet.effects.sparkles(pet.toGlobal({ x: 80, y: -138 }), 1, 34, [0xfff3b0, 0xffffff]);
        },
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
  reindeer: [
    // Listens to its own heart. Still going.
    (pet) => [
      {
        ms: 1500,
        enter: () => pet.react({ eyes: "closed", mouth: "flat", brows: "raised" }, 1400),
        tick: (t) => (pet.pose.scaleY = 1 + Math.pow(Math.max(0, wave(t, 3)), 4) * 0.04),
      },
      { ms: 500, enter: () => pet.react({ eyes: "happy", mouth: "smile", brows: "none" }, 500) },
    ],
    // A shy little dance, when it thinks nobody's watching.
    (pet) => [
      {
        ms: 1700,
        enter: () => pet.react({ eyes: "happy", mouth: "cat", brows: "none", blush: true }, 1600),
        tick: (t) => {
          pet.pose.lean = wave(t, 3) * 0.09 * arch(t);
          pet.pose.scaleY = 1 - Math.abs(wave(t, 3)) * 0.05 * arch(t);
        },
      },
    ],
    // Those antlers are heavy: tips one way, and catches itself.
    (pet) => [
      {
        ms: 1400,
        enter: () => pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, 1300),
        tick: (t) => (pet.pose.lean = arch(t) * 0.17 + wave(t, 5) * 0.02),
      },
    ],
  ],
  knight: [
    // Fist to the chest.
    (pet) => [
      {
        ms: 1500,
        enter: () => {
          if (pet.body instanceof KnightBody) pet.body.hold(SALUTE);
          pet.react({ eyes: "closed", mouth: "smile", brows: "none" }, 1400);
        },
        tick: (t) => (pet.pose.lean = arch(t) * 0.03),
      },
    ],
    // Looks at itself in the blade. Not bad.
    (pet) => [
      {
        ms: 1500,
        enter: () => {
          if (pet.body instanceof KnightBody) pet.body.hold(ADMIRE);
          pet.react({ eyes: "normal", mouth: "flat", brows: "focused" }, 1000);
        },
      },
      { ms: 900, enter: () => pet.react({ eyes: "sparkle", mouth: "grin", brows: "none" }, 900) },
    ],
    // Nods off on its feet, and wakes up at once. Nobody saw that.
    (pet) => [
      {
        ms: 1500,
        enter: () => pet.react({ eyes: "closed", mouth: "flat", brows: "none" }, 1500),
        tick: (t) => (pet.pose.lean = ease(t) * 0.13),
      },
      {
        ms: 700,
        enter: () => pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, 700),
        tick: (t) => (pet.pose.lean = 0.13 * (1 - Math.min(1, t * 6))),
      },
    ],
  ],
  zombie: [
    // A yawn with both arms up. He's been tired for a hundred years.
    (pet) => [
      {
        ms: 1700,
        enter: () => pet.react({ eyes: "closed", mouth: "o", brows: "raised" }, 1500),
        tick: (t) => {
          const arm = { out: 0.32 + arch(t) * 2.1, bend: arch(t) * 0.35, over: true };
          if (pet.body instanceof ZombieBody) pet.body.hold({ ...ZOMBIE_STAND, arms: [arm, arm], head: arch(t) * 0.1 });
          pet.pose.scaleY = 1 + arch(t) * 0.04;
        },
      },
    ],
    // His head tips over too far. He puts it back.
    (pet) => [
      {
        ms: 1300,
        enter: () => pet.react({ eyes: "half", mouth: "flat", brows: "none" }, 1300),
        tick: (t) => {
          if (pet.body instanceof ZombieBody) pet.body.hold({ ...ZOMBIE_STAND, head: ease(t) * 0.42 });
        },
      },
      {
        ms: 700,
        enter: () => {
          if (pet.body instanceof ZombieBody) pet.body.hold(ZOMBIE_STAND);
          pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, 700);
        },
      },
    ],
    // Sleepwalks on the spot, arms out in front. Then remembers he's awake.
    (pet) => [
      {
        ms: 1600,
        enter: () => pet.react({ eyes: "closed", mouth: "smile", brows: "none" }, 1600),
        tick: (t) => {
          const arm = { out: 1.35 + wave(t, 2) * 0.08, bend: -0.3, over: true };
          if (pet.body instanceof ZombieBody) pet.body.hold({ ...ZOMBIE_STAND, arms: [arm, arm] });
          pet.pose.lean = wave(t, 2) * 0.06 * arch(t);
        },
      },
      { ms: 600, enter: () => pet.react({ eyes: "wide", mouth: "flat", brows: "raised" }, 600) },
    ],
  ],
  bunny: [
    // Its ears stand up straight: it hears something. Never mind.
    (pet) => [
      {
        ms: 1300,
        enter: () => {
          if (pet.body instanceof BunnyBody) pet.body.perk(1);
          pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, 1300);
        },
      },
      {
        ms: 700,
        enter: () => {
          if (pet.body instanceof BunnyBody) pet.body.perk(0);
          pet.react({ eyes: "happy", mouth: "smile", brows: "none" }, 700);
        },
      },
    ],
    // Checks that everything is still in the zipper.
    (pet) => checkStash(pet),
    // Looks one way, then the other. All clear.
    (pet) =>
      [-1, 1].map((side) => ({
        ms: 800,
        enter: () => {
          if (pet.body instanceof BunnyBody) pet.body.lookTo(side * 0.7);
          pet.react({ eyes: "normal", mouth: "flat", brows: "none" }, 800);
        },
      })),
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

/** What each one is called in the test lab, in the same order. */
const NAMES: Record<string, readonly string[]> = {
  droplet: ["Jelly wobble", "One bubble"],
  mochi: ["Stretchy yawn", "Kneads itself"],
  cloud: ["Accidental drizzle", "Puffs itself up"],
  elf: ["Lights the staff", "Nods off"],
  frog: ["Proud croak", "Looks for flies"],
  penguin: ["Flaps hard", "Shakes the snow off"],
  mage: ["Strikes a pose", "Evil giggle"],
  slime: ["Melts a little", "Little burp", "Puffs up like a balloon", "A drop hops out", "Peekaboo"],
  person: ["Waves at you", "Forgets it's solid", "Rocks on its feet"],
  ghost: ["Lazy somersault", "Peekaboo", "Eats a donut", "Moon gazing"],
  fox: ["Heard something", "Catches a snowflake", "Long stretch"],
  reindeer: ["Listens to its heart", "Shy little dance", "Heavy antlers"],
  knight: ["Fist to the chest", "Admires the blade", "Nods off standing"],
  zombie: ["Big yawn", "Head tips over", "Sleepwalks on the spot"],
  pirate: ["Wind in his cape", "Checks the blade"],
  guardian: ["Twirls a pistol", "Quick draw", "Lifts the mask for air"],
  bunny: ["Pricks up its ears", "Checks the zipper", "Looks both ways"],
  spider: ["Counts its legs", "Hero pose"],
  rock: ["Slow blink", "A leaf lands on it"],
};

/** The names of a pet's fidgets, by whose gestures it has (`Character.act`, or its id). */
export const fidgetNames = (act: string): readonly string[] => NAMES[act] ?? [];
export const fidgetCount = (act: string): number => FIDGETS[act]?.length ?? 0;

/** Starts one of the pet's fidgets (`asked`, or any of them), or null if it has none. */
export function startFidget(pet: PetHandle, asked?: number): Activity | null {
  const own = FIDGETS[pet.character.act ?? pet.character.id];
  return own
    ? new Sequence((own[asked ?? -1] ?? pick(own))(pet), () => {
        atEase(pet);
        packUp(pet);
        holster(pet);
        pullTogether(pet);
      })
    : null;
}
