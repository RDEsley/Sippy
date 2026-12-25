/**
 * What Ferris does with a sword taller than itself: its three hobbies (a
 * campfire, standing guard, a practice charge), its ultimate, and how it
 * arrives (from the sky, blade first) and leaves (on foot, like a gentleman).
 */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp, pick, randomBetween } from "../shared/math";
import { ease, every, Sequence, type Activity, type PetHandle, type Step } from "./hobbies";
import { drawCrack, drawSlash, drawSword, STEEL } from "./knightArt";
import { GUARD, KnightBody, LANDED, PLUNGE, STAND, type KnightPose } from "./knightBody";
import { sounds } from "./sounds";

const PI = Math.PI;
const PROP = { lifeMs: 60_000, fade: "none" } as const;
const EMBERS = [0xffb45a, 0xff8a4c, 0xffe28a] as const;
const RUNES = [STEEL.glow, 0xffa79b, 0xffe9e2] as const;

/** Its armour, unless it's wearing one of the user's pictures. */
const armour = (pet: PetHandle): KnightBody | null => (pet.body instanceof KnightBody ? pet.body : null);
const hold = (pet: PetHandle, pose: KnightPose, facing?: number, snap = false): void =>
  armour(pet)?.hold(pose, facing, snap);
/** Back to standing (or walking) on its own. */
export const atEase = (pet: PetHandle): void => armour(pet)?.hold(null);

const feet = (pet: PetHandle): Point => ({ x: pet.x, y: pet.ground });

/** The side with more room: -1 or 1. */
function roomySide(pet: PetHandle): number {
  const area = pet.screens.areaAt(pet.x);
  return pet.x < area.x + area.width / 2 ? 1 : -1;
}

/** The same pose looking the other way, for the front view (the side view mirrors itself). */
function mirrored(pose: KnightPose): KnightPose {
  const flip = <T extends Point>(point: T): T => ({ ...point, x: -point.x });
  const { feet: f, hands: h, elbows: e, knees, sword } = pose;
  return {
    ...pose,
    feet: [flip(f[1]), flip(f[0])],
    hands: [flip(h[1]), flip(h[0])],
    elbows: [-e[1], -e[0]],
    knees: knees && [-knees[1], -knees[0]],
    turn: -(pose.turn ?? 0),
    wind: -(pose.wind ?? 0),
    lean: -(pose.lean ?? 0),
    sword: sword && { ...flip(sword), turn: -sword.turn },
  };
}
const towards = (side: number, pose: KnightPose): KnightPose => (side < 0 ? mirrored(pose) : pose);

/** With its runes burning. */
const lit = (pose: KnightPose): KnightPose => ({ ...pose, sword: pose.sword && { ...pose.sword, glow: true } });

// --- Poses --------------------------------------------------------------------

const flat = (x: number) => ({ x, y: -5 });

/** The sword lifted off the floor in front of it, about to bring the point down. */
const RAISED: KnightPose = {
  ...GUARD,
  hands: [
    { x: -3, y: -47 },
    { x: 4, y: -40 },
  ],
  lift: 0.4,
  sword: { x: 0, y: -44, turn: PI, cut: 62, layer: "over" },
};

/** Pushes the sword into the ground next to it. */
const PLANTING: KnightPose = {
  ...STAND,
  hands: [
    { x: -40, y: -57 },
    { x: 20.5, y: -26 },
  ],
  elbows: [0.6, -0.45],
  sword: { x: -44, y: -60, turn: PI, cut: 43 },
};

/** On a log, warming its hands. */
const SITTING: KnightPose = {
  view: "front",
  turn: 5,
  y: 12,
  lift: 0.55,
  feet: [flat(14), flat(24)],
  knees: [-1, -1],
  hands: [
    { x: 9, y: -37 },
    { x: 39, y: -42 },
  ],
  elbows: [0.45, -0.5],
  sword: null,
};

/** The sword over its shoulder, all its weight on the back foot. */
const WINDUP: KnightPose = {
  view: "side",
  lean: -0.14,
  head: 0.06,
  y: 4,
  wind: 0.3,
  feet: [flat(15), flat(-13)],
  hands: [
    { x: 8, y: -57 },
    { x: 1, y: -59 },
  ],
  elbows: [0.7, 0.9],
  sword: { x: 4, y: -60, turn: -1.05, layer: "back" },
};

/** The end of a cut, blade out in front. */
const CUT: KnightPose = {
  view: "side",
  lean: 0.16,
  head: -0.08,
  y: 5,
  wind: 0.95,
  feet: [flat(19), { x: -18, y: -8, turn: 0.2 }],
  hands: [
    { x: 21, y: -39 },
    { x: 17, y: -35 },
  ],
  elbows: [0.6, 0.8],
  sword: { x: 22, y: -37, turn: 1.5 },
};

/** The end of a cut upwards. */
const RISING: KnightPose = {
  view: "side",
  lean: -0.12,
  head: 0.05,
  y: 1.5,
  wind: 0.7,
  feet: [flat(16), flat(-13)],
  hands: [
    { x: 24, y: -60 },
    { x: 20, y: -56 },
  ],
  elbows: [0.6, 0.8],
  sword: { x: 25, y: -61, turn: 0.62 },
};

/** Brakes on its heels, very pleased with itself. */
const BRAKING: KnightPose = {
  view: "side",
  lean: -0.1,
  head: 0.04,
  y: 2,
  wind: 0.22,
  feet: [{ x: 15, y: -6.6, turn: -0.15 }, flat(-9)],
  hands: [
    { x: 18, y: -39 },
    { x: 5, y: -26 },
  ],
  elbows: [1, 1],
  sword: { x: 18.5, y: -39.5, turn: -1.2, layer: "back" },
};

/** The sword up to the sky. */
const SKYWARD: KnightPose = {
  ...STAND,
  lift: 1.2,
  feet: [flat(-14), flat(14)],
  hands: [
    { x: -21, y: -29 },
    { x: 31, y: -64 },
  ],
  elbows: [0.6, 0.6],
  sword: { x: 34, y: -69, turn: 0.12 },
};

/** Fist on its chest. */
export const SALUTE: KnightPose = {
  ...STAND,
  hands: [{ x: 3, y: -43 }, STAND.hands[1]],
  elbows: [1, -0.6],
};

/** The blade across its waist, resting on one hand, to see itself in the steel. */
export const ADMIRE: KnightPose = {
  ...STAND,
  turn: 4,
  head: 0.07,
  hands: [
    { x: -15, y: -25 },
    { x: 25, y: -30 },
  ],
  elbows: [0.7, -0.6],
  sword: { x: -15, y: -25, turn: 1.43 },
};

// --- Shared pieces ---------------------------------------------------------------

/** A sweep of the blade around `at`, that flashes and fades. */
function slash(
  pet: PetHandle,
  view: Container,
  at: Point,
  facing: number,
  { lifeMs = 300, front = true, vx = 0 }: { lifeMs?: number; front?: boolean; vx?: number } = {},
): void {
  const s = pet.scale;
  view.scale.set(facing * s, s);
  pet.effects.thing(view, at, {
    lifeMs,
    front,
    vx,
    fade: "end",
    tick: (p) => {
      const grown = s * (0.86 + 0.2 * Math.min(1, ((p.maxLifeMs - p.lifeMs) / p.maxLifeMs) * 2));
      view.scale.set(facing * grown, grown);
    },
  });
}

/** Cracks in the floor, that close again on their own. */
function crack(pet: PetHandle, x: number, width: number, hot = false, lifeMs = 2600): void {
  const view = drawCrack(width, hot);
  view.scale.set(pet.scale);
  pet.effects.thing(view, { x, y: pet.ground }, { lifeMs, fade: "end" });
}

/** Steel into the ground: noise, dust and bits of floor. */
function strike(pet: PetHandle, x: number, power = 1): void {
  sounds.play("thud");
  sounds.play("clack");
  const at = { x, y: pet.ground };
  pet.effects.dust(at, 0, -1, Math.round(8 * power), 30 * power * pet.scale);
  for (const side of [-1, 1])
    pet.effects.chips({ x: x + side * 8, y: at.y - 4 }, side * 0.6, -1, Math.round(3 * power));
}

/** Little lights rising around it. */
const embers = (pet: PetHandle, everyMs: number, spread = 60, colors: readonly number[] = RUNES) =>
  every(everyMs, () => {
    const size = randomBetween(1.6, 3) * pet.scale;
    const view = new Graphics().poly([0, -size * 1.7, size, 0, 0, size * 1.7, -size, 0]).fill(pick(colors));
    pet.effects.thing(
      view,
      { x: pet.x + randomBetween(-spread, spread) * pet.scale, y: pet.ground - randomBetween(4, 60) * pet.scale },
      { vx: randomBetween(-0.012, 0.012), vy: -randomBetween(0.04, 0.09), lifeMs: 900, front: true },
    );
  });

// --- Hobbies ---------------------------------------------------------------------

function drawLog(): Graphics {
  return new Graphics()
    .roundRect(-31, -14, 58, 14, 7)
    .fill(0x7a4f30)
    .stroke({ width: 1.8, color: 0x2f1c10 })
    .moveTo(-22, -9)
    .lineTo(-6, -9)
    .moveTo(2, -5)
    .lineTo(14, -5)
    .stroke({ width: 1.2, color: 0x5a3820, cap: "round" })
    .ellipse(27, -7, 4.6, 7)
    .fill(0xc99763)
    .stroke({ width: 1.6, color: 0x2f1c10 })
    .ellipse(27, -7, 2, 3.4)
    .stroke({ width: 1, color: 0x8a5a36 });
}

/** Two crossed logs around (0, 0). */
function drawFirewood(): Graphics {
  const g = new Graphics();
  for (const turn of [0.42, -0.42]) {
    const x = Math.cos(turn) * 17;
    const y = Math.sin(turn) * 8.5;
    for (const style of [
      { width: 8, color: 0x2f1c10 },
      { width: 5, color: 0x8a5a36 },
    ])
      g.moveTo(-x, -5 - y)
        .lineTo(x, -5 + y)
        .stroke({ ...style, cap: "round" });
  }
  return g;
}

function drawFlame(): Graphics {
  const g = new Graphics();
  for (const [k, color] of [
    [1, 0xf0532d],
    [0.7, 0xff9a3c],
    [0.4, 0xffe28a],
  ] as const)
    g.moveTo(-14 * k, 0)
      .bezierCurveTo(-20 * k, -20 * k, -5 * k, -24 * k, -3 * k, -42 * k)
      .bezierCurveTo(6 * k, -32 * k, 5 * k, -26 * k, 9 * k, -27 * k)
      .bezierCurveTo(19 * k, -16 * k, 16 * k, 0, 0, 2)
      .closePath()
      .fill(color);
  return g;
}

/** Plants the sword, sits on a log and warms its hands at a small fire. */
export function campfire(pet: PetHandle): Activity {
  const s = pet.scale;
  const area = pet.screens.areaAt(pet.x);
  const side = roomySide(pet);
  const log = drawLog();
  const wood = drawFirewood();
  const flame = drawFlame();
  const glow = new Graphics();
  for (const [r, alpha] of [
    [96, 0.07],
    [68, 0.09],
    [42, 0.12],
  ])
    glow.circle(0, -16, r).fill({ color: 0xffa24a, alpha });
  // Its sword, on the other side. A picture keeps whatever it's holding.
  const planted = armour(pet) ? drawSword(new Graphics(), 43) : new Graphics();
  planted.rotation = PI;
  const fire = clamp(pet.x + side * 64 * s, area.x + 20, area.x + area.width - 20);
  const props = [glow, log, planted, wood, flame];
  let clock = 0;
  const burn = (size: number, deltaMs: number): void => {
    clock += deltaMs;
    const flicker = Math.sin(clock / 70) * 0.06 + Math.sin(clock / 113) * 0.05;
    if (!flame.destroyed) {
      flame.scale.set(s * size * (1 - flicker * 0.7), s * size * (1 + flicker));
      flame.skew.x = Math.sin(clock / 260) * 0.09;
    }
    if (!glow.destroyed) {
      glow.scale.set(s * (1 + flicker * 0.5));
      glow.alpha = size;
    }
  };
  const place = (view: Container, x: number, up = 0): void => {
    view.scale.set((view === log ? side : 1) * s, s);
    pet.effects.thing(view, { x, y: pet.ground - up * s }, PROP);
  };
  const sparks = every(420, () => {
    const view = new Graphics().circle(0, 0, randomBetween(1, 2) * s).fill(pick(EMBERS));
    pet.effects.thing(
      view,
      { x: fire + randomBetween(-9, 9) * s, y: pet.ground - 34 * s },
      { vx: randomBetween(-0.012, 0.012), vy: -randomBetween(0.03, 0.06), lifeMs: 1100 },
    );
  });
  const seat = towards(side, SITTING);
  return new Sequence(
    [
      {
        ms: 480,
        enter: () => {
          hold(pet, towards(side, PLANTING));
          pet.say(pick(["Even a knight takes a break. 🔥", "Long day. Short legs. Time for a fire. 🔥"]), 2400);
          pet.react({ eyes: "normal", mouth: "smile", brows: "focused" }, 480);
        },
      },
      {
        ms: 700,
        enter: () => {
          place(planted, pet.x - side * 44 * s, 60);
          strike(pet, pet.x - side * 44 * s, 0.6);
          place(glow, fire);
          place(log, pet.x);
          place(wood, fire);
          place(flame, fire, 7);
          hold(pet, seat);
          sounds.play("whoosh");
          pet.react({ eyes: "wide", mouth: "smile", brows: "none" }, 700);
        },
        tick: (t, deltaMs) => burn(ease(Math.min(1, t * 1.4)), deltaMs),
      },
      {
        // Toasty.
        ms: 6400,
        enter: () => pet.react({ eyes: "happy", mouth: "smile", brows: "none", blush: true }, 6400),
        tick: (t, deltaMs) => {
          burn(1, deltaMs);
          sparks(t, deltaMs);
          const rub = Math.sin(clock / 160) * (Math.sin(clock / 900) > 0 ? 1.6 : 0.3);
          hold(
            pet,
            towards(side, {
              ...SITTING,
              head: Math.sin(clock / 700) * 0.03,
              hands: [
                { x: SITTING.hands[0].x + rub, y: SITTING.hands[0].y },
                { x: SITTING.hands[1].x - rub, y: SITTING.hands[1].y },
              ],
            }),
          );
          if (t < 0.5 && t + deltaMs / 6400 >= 0.5)
            pet.say(
              pick([
                "Careful with the plume. Careful with the plume.",
                "The steel gets warm and the thoughts get quiet.",
                "A fire doesn't ask how many battles you won. It just warms you.",
              ]),
              3200,
            );
        },
      },
      {
        ms: 900,
        enter: () => {
          atEase(pet);
          pet.effects.remove(planted);
          sounds.play("clack");
          pet.effects.puff({ x: fire, y: pet.ground - 20 * s }, 0.8);
          pet.react({ eyes: "normal", mouth: "smile", brows: "none" }, 900);
          pet.say(pick(["Back to my post.", "Fire's out. Always put it out. 💧"]), 2000);
        },
        tick: (t, deltaMs) => {
          burn(1 - ease(Math.min(1, t * 2.5)), deltaMs);
          for (const view of [log, wood]) if (!view.destroyed) view.alpha = 1 - ease(clamp(t * 2 - 1, 0, 1));
        },
      },
    ],
    () => {
      atEase(pet);
      for (const view of props) discard(pet, view);
    },
  );
}

/** Takes a prop away, even one that never made it to the screen. */
function discard(pet: PetHandle, prop: Container): void {
  if (prop.destroyed) return;
  if (prop.parent) pet.effects.remove(prop);
  else prop.destroy({ children: true });
}

/** The point into the ground, both hands on the grip, and then nothing moves but its eyes. */
export function standGuard(pet: PetHandle): Activity {
  return new Sequence(
    [
      {
        ms: 620,
        enter: () => {
          hold(pet, RAISED);
          pet.react({ eyes: "normal", mouth: "flat", brows: "focused" }, 900);
        },
      },
      {
        ms: 700,
        enter: () => {
          hold(pet, GUARD, undefined, true);
          strike(pet, pet.x);
          crack(pet, pet.x, 20, false, 8600);
          pet.effects.ring(feet(pet), 0xffffff, 70 * pet.scale, 380, 3, 0.22);
        },
        tick: (t) => (pet.pose.scaleY = 1 - Math.sin(Math.min(1, t * 3) * PI) * 0.07),
      },
      {
        ms: 6600,
        enter: () => {
          pet.react({ eyes: "normal", mouth: "flat", brows: "none" }, 6600);
          pet.say(
            pick(["None shall pass without a glass of water. 💧", "I am a statue. Statues don't get tired."]),
            3000,
          );
        },
      },
      {
        ms: 1300,
        enter: () => {
          atEase(pet);
          sounds.play("clack");
          pet.react({ eyes: "happy", mouth: "smile", brows: "none" }, 1300);
          pet.say(
            pick([
              "Your desktop is safe.",
              "Nothing got past me. Except the time.",
              "...My nose itched the whole time.",
            ]),
            2400,
          );
        },
      },
    ],
    () => atEase(pet),
  );
}

/** Runs with the blade dragging behind, swings it all the way around and brakes, very proud. */
export function practiceCharge(pet: PetHandle): Activity {
  const s = pet.scale;
  const side = roomySide(pet);
  const area = pet.screens.areaAt(pet.x);
  const target = clamp(pet.x + side * randomBetween(300, 420) * s, area.x + 170 * s, area.x + area.width - 170 * s);
  const sparks = every(45, () => {
    const tip = { x: pet.x - side * 100 * s, y: pet.ground - 5 };
    pet.effects.chips(tip, -side * 0.7, -0.7, 1, [0xffb45a, 0xffe28a], 0xf0532d);
  });
  const dust = every(110, () => pet.effects.dust({ x: pet.x - side * 14 * s, y: pet.ground }, -side, -0.4, 2, 14 * s));
  let from = 0;
  const slide = (distance: number, t: number): void => {
    const to = clamp(from + side * distance * s, area.x + 60, area.x + area.width - 60);
    pet.setX(from + (to - from) * (1 - (1 - t) * (1 - t)));
  };
  return new Sequence(
    [
      {
        ms: 520,
        enter: () => {
          hold(pet, WINDUP, side);
          pet.say(pick(["CHAAARGE!", "Stand back! Practice in progress!", "For the glass of water!"]), 1500);
          pet.react({ eyes: "normal", mouth: "shout", brows: "angry" }, 5000);
        },
      },
      {
        ms: 4000,
        enter: () => {
          armour(pet)?.march("drag");
          sounds.play("whoosh");
        },
        tick: (t, deltaMs) => {
          sparks(t, deltaMs);
          dust(t, deltaMs);
        },
        until: (deltaMs) => pet.walkTowards(target, 0.34 * s, deltaMs),
      },
      {
        // A half turn, sword over its head...
        ms: 130,
        enter: () => {
          from = pet.x;
          hold(pet, WINDUP, side, true);
        },
        tick: (t) => slide(18, t),
      },
      {
        // ...and all the weight of the blade behind it.
        ms: 420,
        enter: () => {
          from = pet.x;
          hold(pet, CUT, side);
          sounds.play("whoosh");
          slash(
            pet,
            drawSlash(112, -PI * 0.78, PI * 0.05, 38),
            { x: pet.x + side * 14 * s, y: pet.ground - 42 * s },
            side,
          );
        },
        tick: (t) => slide(34, t),
      },
      {
        ms: 420,
        enter: () => {
          from = pet.x;
          hold(pet, BRAKING, side);
          pet.effects.dust({ x: pet.x + side * 16 * s, y: pet.ground }, side, -0.5, 7, 20 * s);
        },
        tick: (t) => slide(30, t),
      },
      {
        ms: 1500,
        enter: () => {
          pet.react({ eyes: "happy", mouth: "grin", brows: "none" }, 1500);
          pet.say(
            pick([
              "Did you see that? Tell me you saw that.",
              "The air never stood a chance.",
              "One hundred air enemies defeated today.",
            ]),
            2400,
          );
        },
      },
    ],
    () => atEase(pet),
  );
}

// --- The ultimate ----------------------------------------------------------------

/** Red blades of light coming out of the floor, leaning away from the blow. */
function drawSpikes(): Graphics {
  const g = new Graphics();
  for (const [x, height, width, turn] of [
    [-34, 34, 9, -0.35],
    [-12, 60, 12, -0.1],
    [14, 48, 11, 0.2],
    [36, 28, 8, 0.45],
  ]) {
    const tip = x + Math.sin(turn) * height;
    g.poly([x - width, 3, tip, -height, x + width, 3])
      .fill(STEEL.red)
      .stroke({ width: 1.6, color: 0x4a0d18, join: "round" })
      .poly([x - width * 0.35, 3, tip, -height + 6, x + width * 0.2, 3])
      .fill(0xffa79b);
  }
  return g;
}

/** Two long cuts across each other, thin at the ends. */
function drawCross(): Graphics {
  const g = new Graphics();
  const reach = 132;
  for (const angle of [0.62, PI - 0.62]) {
    const x = Math.cos(angle);
    const y = Math.sin(angle);
    for (const [width, color, alpha] of [
      [15, STEEL.redDark, 0.3],
      [9, STEEL.red, 0.85],
      [4, 0xffc7bf, 1],
    ])
      g.poly([-x * reach, -y * reach, -y * width, x * width, x * reach, y * reach, y * width, -x * width]).fill({
        color,
        alpha,
      });
  }
  return g;
}

/** The runes light up, and then five blows, each one bigger than the last. */
export function thousandCuts(pet: PetHandle): Activity {
  const s = pet.scale;
  const area = pet.screens.areaAt(pet.x);
  const side = roomySide(pet);
  const lights = embers(pet, 60, 70);
  const top = Math.min(190 * s, Math.max(60, pet.ground - area.y - 190 * s));
  const at = (x: number, y: number): Point => ({ x: pet.x + side * x * s, y: pet.ground - y * s });
  let from = 0;
  const lunge = (distance: number, t: number): void => {
    const to = clamp(from + side * distance * s, area.x + 70, area.x + area.width - 70);
    pet.setX(from + (to - from) * (1 - (1 - t) * (1 - t)));
  };
  const windup = (ms: number): Step => ({
    ms,
    enter: () => {
      from = pet.x;
      hold(pet, lit(WINDUP), side);
    },
  });
  const beat = (index: number): boolean => index % 2 === 0;
  let spins = -1;
  return new Sequence(
    [
      {
        // The runes answer.
        ms: 1500,
        enter: () => {
          hold(pet, lit(SKYWARD));
          pet.react({ eyes: "normal", mouth: "shout", brows: "angry" }, 6400);
          pet.say(pick(["Wake up, old friend.", "By steel, by fire, and by eight glasses a day!"]), 1700);
          crack(pet, pet.x, 40, true, 1700);
          sounds.play("beam");
        },
        tick: (t, deltaMs) => {
          lights(t, deltaMs);
          if (Math.random() < deltaMs / 260) pet.effects.ring(feet(pet), STEEL.glow, 90 * s, 500, 3, 0.24);
        },
      },
      windup(230),
      {
        // One: across.
        ms: 360,
        enter: () => {
          hold(pet, lit(CUT), side);
          sounds.play("whoosh");
          slash(pet, drawSlash(116, PI * 1.12, PI * 2.2, 44, { squash: 0.42 }), at(10, 38), side);
        },
        tick: (t) => lunge(50, t),
      },
      {
        // Two: up, and the cut keeps going without it.
        ms: 480,
        enter: () => {
          from = pet.x;
          hold(pet, lit(RISING), side);
          sounds.play("beam");
          slash(pet, drawSlash(104, PI * 0.42, -PI * 0.5, 34), at(8, 50), side);
          slash(pet, drawSlash(66, -PI * 0.42, PI * 0.42, 24, { even: true }), at(60, 58), side, {
            lifeMs: 900,
            vx: side * 0.75 * s,
          });
          const { cursor } = pet;
          const ahead = cursor ? (cursor.x - pet.x) * side : -1;
          if (cursor && ahead > 0 && ahead < 420 * s && Math.abs(cursor.y - (pet.ground - 58 * s)) < 90 * s)
            pet.pushCursor(side * 60, -14);
        },
        tick: (t) => lunge(-16, t),
      },
      {
        // Three: around, and around, and around.
        ms: 900,
        enter: () => (spins = -1),
        tick: (t, deltaMs) => {
          const index = Math.floor(t * 7.99);
          if (index !== spins) {
            spins = index;
            hold(pet, lit(CUT), beat(index) ? side : -side);
            if (beat(index)) sounds.play("whoosh");
            // The far half of the circle goes behind it.
            slash(
              pet,
              drawSlash(122, beat(index) ? 0 : PI, beat(index) ? PI : PI * 2, 32, { squash: 0.3 }),
              at(0, 36 + (index % 3) * 9),
              1,
              { lifeMs: 240, front: beat(index) },
            );
            pet.effects.dust(feet(pet), beat(index) ? 1 : -1, -0.4, 3, 30 * s);
          }
          lights(t, deltaMs);
        },
      },
      {
        // Four: up in the air...
        ms: 520,
        enter: () => {
          from = pet.x;
          hold(pet, lit(WINDUP), side);
          pet.effects.dust(feet(pet), 0, -1, 9, 34 * s);
          sounds.play("rocket");
        },
        tick: (t) => {
          pet.pose.hover = (1 - (1 - t) * (1 - t)) * top;
          lunge(46, t);
        },
      },
      {
        // ...and down, with everything.
        ms: 190,
        tick: (t) => (pet.pose.hover = (1 - t * t) * top),
      },
      {
        ms: 1000,
        enter: () => {
          pet.pose.hover = 0;
          hold(pet, lit({ ...CUT, y: 9, lean: 0.34, sword: { x: 20, y: -33, turn: 1.32 } }), side, true);
          slash(pet, drawSlash(124, -PI * 0.78, PI * 0.12, 48), at(8, 46), side, { lifeMs: 420 });
          const hit = at(104, 0);
          crack(pet, hit.x, 58, true, 2400);
          strike(pet, hit.x, 1.6);
          sounds.play("boom");
          pet.effects.flash(180, STEEL.redLight, 0.18);
          pet.effects.ring({ x: hit.x, y: pet.ground - 2 }, STEEL.glow, 150 * s, 520, 5, 0.24);
          const spikes = drawSpikes();
          pet.effects.thing(spikes, hit, {
            lifeMs: 1100,
            tick: (p) => {
              const age = (p.maxLifeMs - p.lifeMs) / 130;
              spikes.scale.set(side * s, s * 1.15 * ease(Math.min(1, age)));
            },
          });
        },
        tick: (t) => (pet.pose.scaleY = 1 - Math.sin(Math.min(1, t * 4) * PI) * 0.08),
      },
      {
        // The sword goes back on its shoulder. Then the last cut arrives.
        ms: 620,
        enter: () => {
          atEase(pet);
          sounds.play("clack");
          pet.react({ eyes: "closed", mouth: "smile", brows: "none" }, 620);
        },
      },
      {
        ms: 1900,
        enter: () => {
          const cross = drawCross();
          slash(pet, cross, at(0, 66), 1, { lifeMs: 800, front: false });
          sounds.play("bigBoom");
          pet.effects.flash(200, 0xffffff, 0.2);
          pet.effects.sparkles(at(0, 66), 22, 90 * s, RUNES);
          pet.react({ eyes: "happy", mouth: "grin", brows: "none" }, 1900);
          pet.say(pick(["Never look at the explosion. It's rude.", "And that was the light version."]), 2600);
        },
        tick: (t, deltaMs) => {
          if (t < 0.4) lights(t, deltaMs);
        },
      },
    ],
    () => atEase(pet),
  );
}

// --- Coming and going ---------------------------------------------------------------

/** Falls from `height`, sword first. */
export function dropIn(pet: PetHandle, height: number, hello: () => void): Step[] {
  return [
    {
      ms: 560,
      enter: () => {
        pet.pose.alpha = 1;
        pet.pose.hover = height;
        hold(pet, PLUNGE, undefined, true);
        pet.react({ eyes: "normal", mouth: "flat", brows: "angry" }, 1500);
        sounds.play("whoosh");
      },
      tick: (t) => {
        pet.pose.hover = height * (1 - t * t);
        if (Math.random() < 0.5)
          pet.effects.wind({ x: pet.x, y: pet.ground - pet.pose.hover - 60 * pet.scale }, 0, 1.4, 46 * pet.scale);
      },
    },
    {
      ms: 950,
      enter: () => {
        pet.pose.hover = 0;
        hold(pet, LANDED, undefined, true);
        strike(pet, pet.x, 1.8);
        crack(pet, pet.x, 48, false, 3200);
        pet.effects.ring({ x: pet.x, y: pet.ground - 2 }, 0xffffff, 130 * pet.scale, 460, 4, 0.22);
      },
      tick: (t) => (pet.pose.scaleY = 1 - Math.sin(Math.min(1, t * 4) * PI) * 0.1),
    },
    {
      ms: 900,
      enter: () => {
        atEase(pet);
        sounds.play("clack");
        pet.react({ eyes: "happy", mouth: "grin", brows: "none" }, 1300);
        hello();
      },
    },
  ];
}

/** A wave, and off the nearest side of the screen on foot. */
export function walkOff(pet: PetHandle, goodbye: () => void): Step[] {
  const area = pet.screens.areaAt(pet.x);
  const direction = pet.x - area.x < area.x + area.width - pet.x ? -1 : 1;
  const out = 150 * pet.scale;
  return [
    {
      ms: 1300,
      enter: () => {
        goodbye();
        pet.react({ eyes: "happy", mouth: "smile", brows: "none" }, 1300);
      },
      tick: (t) =>
        hold(pet, {
          ...STAND,
          hands: [{ x: -31 + Math.sin(t * PI * 7) * 4.5, y: -65 }, STAND.hands[1]],
          elbows: [-0.5, -0.6],
        }),
    },
    {
      ms: 60_000,
      enter: () => armour(pet)?.march("walk"),
      tick: (_t, deltaMs) => pet.setX(pet.x + direction * 0.13 * pet.scale * deltaMs),
      until: () => (direction < 0 ? pet.x < area.x - out : pet.x > area.x + area.width + out),
    },
  ];
}
