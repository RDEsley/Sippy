/**
 * What Azul does: its three hobbies (a cotton candy, a check-up for a
 * duckling, a nap in the grass) and its ultimate, swallowing a golden ball
 * and turning into a gentle giant that takes on a gigantic germ.
 */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp, pick, randomBetween } from "../shared/math";
import {
  AzulBody,
  AzulGiant,
  AzulNap,
  CANDY_BITES,
  drawBall,
  drawCandy,
  drawDuckling,
  drawGrass,
  FUR,
  GIANT_HEIGHT,
  LILAC,
  PINK,
  type Reach,
} from "./azulBody";
import { ease, every, Sequence, type Activity, type PetHandle, type Step } from "./hobbies";
import { sounds } from "./sounds";

const GOLD = 0xffd166;
const LONG = { lifeMs: 60_000, fade: "none" } as const;
const backOut = (t: number): number => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2);

/** Moves its hands, unless it's wearing one of the user's pictures. */
function reach(pet: PetHandle, to: Reach = {}): void {
  if (pet.body instanceof AzulBody) pet.body.reach(to);
}

/** Where its hand is, in overlay coordinates. */
function handOf(pet: PetHandle, side: number): Point {
  return pet.toGlobal(pet.body instanceof AzulBody ? pet.body.hand(side) : { x: side * 30, y: -30 });
}

/** The side with more room: -1 or 1. */
function roomySide(pet: PetHandle): number {
  const area = pet.screens.areaAt(pet.x);
  return pet.x < area.x + area.width / 2 ? 1 : -1;
}

export function cottonCandy(pet: PetHandle): Activity {
  const candy = drawCandy(new Graphics(), 0);
  const side = roomySide(pet);
  let size = 0;
  const hold = (): void => {
    if (candy.destroyed) return;
    const at = handOf(pet, side);
    candy.position.set(at.x, at.y);
    candy.rotation = side * 0.55 + pet.pose.lean;
    candy.scale.set(side * 0.85 * size * pet.scale, 0.85 * size * pet.scale);
  };
  const hand = (x: number, y: number): Reach => ({ [side < 0 ? "left" : "right"]: { x: side * x, y } });
  const bite = (count: number): Step[] => [
    {
      // Up to its mouth...
      ms: 420,
      enter: () => {
        reach(pet, hand(26, -34));
        pet.react({ eyes: "closed", mouth: "o", brows: "none" }, 450);
      },
      tick: (t) => {
        pet.pose.lean = side * 0.07 * ease(t);
        hold();
      },
    },
    {
      // ...and a bite less.
      ms: 900,
      enter: () => {
        if (!candy.destroyed) drawCandy(candy, count);
        sounds.play("chomp");
        pet.effects.crumbs(pet.mouth(), count % 2 ? PINK : LILAC);
        reach(pet, hand(33, -29));
        pet.react({ eyes: "happy", mouth: "full", brows: "none", puffed: true, blush: true }, 920);
      },
      tick: (t) => {
        pet.pose.lean = side * 0.07 * (1 - ease(t));
        pet.pose.scaleY = 1 + Math.sin(t * Math.PI * 6) * 0.025;
        hold();
      },
    },
  ];
  return new Sequence(
    [
      {
        ms: 1500,
        enter: () => {
          pet.effects.thing(candy, handOf(pet, side), { ...LONG, front: true });
          hold();
          reach(pet, hand(33, -29));
          pet.react({ eyes: "sparkle", mouth: "grin", brows: "none" }, 1500);
          pet.say(pick(["Cotton candy! A cloud you can eat! 🍭", "Doctor's orders: something sweet. 🍭"]), 2000);
          sounds.play("pop");
        },
        tick: (t) => {
          size = backOut(Math.min(1, t * 3));
          hold();
        },
      },
      ...Array.from({ length: CANDY_BITES }, (_, i) => bite(i + 1)).flat(),
      {
        ms: 1700,
        enter: () => {
          pet.react({ eyes: "heart", mouth: "cat", brows: "none", blush: true }, 1700);
          pet.say(
            pick(["All gone... Now some water, to rinse the sugar. 💧", "I'd live on this. Medically, I shouldn't."]),
            2600,
          );
        },
        tick: (t) => {
          size = 1 - ease(clamp(t * 4 - 2, 0, 1));
          hold();
        },
      },
    ],
    () => {
      reach(pet);
      pet.effects.remove(candy);
    },
  );
}

/** A duckling comes in for a check-up. */
export function checkUp(pet: PetHandle): Activity {
  const s = pet.scale;
  const side = roomySide(pet);
  const duck = drawDuckling();
  const seat = pet.x + side * 76 * s;
  const away = seat + side * 170 * s;
  const place = (x: number, up: number, facing: number, turn = 0, alpha = 1): void => {
    if (duck.destroyed) return;
    duck.position.set(x, pet.ground - up * s);
    duck.scale.set(facing * s, s);
    duck.rotation = turn;
    duck.alpha = alpha;
  };
  const listening: Reach = {
    [side < 0 ? "left" : "right"]: { x: side * 46, y: -20 },
    scope: { x: side * 58, y: -18 },
  };
  const beat = every(760, () => {
    if (duck.destroyed) return;
    sounds.play("pop");
    pet.effects.heart({ x: seat + side * randomBetween(-4, 10) * s, y: pet.ground - 60 * s });
  });
  return new Sequence(
    [
      {
        // The patient waddles in.
        ms: 2000,
        enter: () => {
          pet.effects.thing(duck, { x: away, y: pet.ground }, { ...LONG, front: true });
          place(away, 0, side, 0, 0);
          pet.react({ eyes: "happy", mouth: "smile", brows: "none" }, 2000);
          pet.say(pick(["Next patient, please! 🩺", "Come in, come in. It won't hurt a bit. 🩺"]), 2000);
        },
        tick: (t) => {
          const step = Math.sin(t * Math.PI * 14);
          place(away + (seat - away) * t, Math.abs(step) * 2, side, step * 0.1, Math.min(1, t * 5));
        },
      },
      {
        // Shh. Listening.
        ms: 3400,
        enter: () => {
          reach(pet, listening);
          pet.react({ eyes: "closed", mouth: "o", brows: "focused" }, 3400);
          pet.say(pick(["Shh... breathe in... and quack.", "Hmm. I hear a tiny drum in there."]), 2600);
        },
        tick: (t, deltaMs) => {
          pet.pose.lean = side * 0.05 * ease(Math.min(1, t * 4));
          const pulse = Math.pow(Math.max(0, Math.sin(t * Math.PI * 9)), 6);
          place(seat, 0, side);
          if (!duck.destroyed) duck.scale.y = s * (1 + pulse * 0.05);
          if (t > 0.15) beat(t, deltaMs);
        },
      },
      {
        // All clear.
        ms: 2200,
        enter: () => {
          reach(pet);
          pet.react({ eyes: "sparkle", mouth: "laugh", brows: "none", blush: true }, 2200);
          pet.say(
            pick([
              "Perfectly healthy! Prescription: a glass of water. For you too. 💧",
              "Diagnosis: extremely cute. 🐥",
            ]),
            2800,
          );
          sounds.play("chime");
          pet.effects.sparkles({ x: seat, y: pet.ground - 40 * s }, 8, 34 * s, [GOLD, PINK, 0xffffff]);
        },
        tick: (t) => {
          pet.pose.lean = side * 0.05 * (1 - ease(Math.min(1, t * 3)));
          place(seat, Math.abs(Math.sin(t * Math.PI * 4)) * 14, side);
        },
      },
      {
        ms: 1900,
        enter: () => pet.react({ eyes: "happy", mouth: "smile", brows: "none" }, 1900),
        tick: (t) => {
          const step = Math.sin(t * Math.PI * 14);
          place(seat + (away - seat) * t, Math.abs(step) * 2, -side, step * 0.1, Math.min(1, (1 - t) * 5));
        },
      },
    ],
    () => {
      reach(pet);
      pet.effects.remove(duck);
    },
  );
}

/** Grass and flowers grow around it, and it lies down in them. */
export function grassNap(pet: PetHandle): Activity {
  const s = pet.scale;
  const drawn = pet.body instanceof AzulBody;
  const facing = roomySide(pet);
  const back = drawGrass(-86, 118, 0x6fbf6a, 24);
  const front = drawGrass(-90, 122, 0x8ed67f, 13, [
    [-78, 0xffffff],
    [112, 0xffd86b],
  ]);
  const nap = drawn ? new AzulNap(pet.drawHat()) : null;
  const grow = (k: number): void => {
    for (const grass of [back, front]) if (!grass.destroyed) grass.scale.set(facing * s, Math.max(0.001, k) * s);
  };
  const lie = (height: number): void => {
    if (nap && !nap.destroyed) nap.scale.set(facing * s * (1 + (1 - height) * 0.12), s * height);
  };
  const snoring = every(1300, () =>
    pet.effects.snore({ x: pet.x + facing * 45 * s, y: pet.ground - (nap ? 95 : 110) * s }),
  );
  return new Sequence(
    [
      {
        ms: 1300,
        enter: () => {
          const at = { x: pet.x, y: pet.ground + 2 };
          pet.effects.thing(back, at, LONG);
          pet.effects.thing(front, { x: at.x, y: at.y + 2 }, { ...LONG, front: true });
          grow(0);
          pet.react({ eyes: "half", mouth: "o", brows: "none" }, 1300);
          pet.say(pick(["*yawns* This grass looks comfy...", "Five minutes. Rest is medicine too. 🌼"]), 2200);
        },
        tick: (t) => {
          grow(backOut(t));
          pet.pose.lean = Math.sin(t * Math.PI * 2) * 0.05;
        },
      },
      {
        ms: 260,
        enter: () => pet.react({ eyes: "closed", mouth: "smile", brows: "none" }, 300),
        tick: (t) => {
          if (!nap) return;
          pet.pose.scaleY = 1 - ease(t) * 0.45;
          pet.pose.scaleX = 1 + ease(t) * 0.15;
        },
      },
      {
        ms: 6500,
        enter: () => {
          pet.react({ eyes: "closed", mouth: "smile", brows: "none", blush: true }, 6500);
          if (!nap) return;
          pet.pose.alpha = 0;
          pet.effects.thing(nap, { x: pet.x, y: pet.ground }, LONG);
          lie(0.7);
          pet.effects.petals({ x: pet.x, y: pet.ground - 10 }, 6, 60 * s);
        },
        tick: (t, deltaMs) => {
          snoring(t, deltaMs);
          lie(0.7 + 0.3 * backOut(Math.min(1, t * 16)));
          if (nap && !nap.destroyed) nap.breathe(deltaMs);
        },
      },
      {
        // Up again, and the grass goes back down.
        ms: 1500,
        enter: () => {
          if (nap) pet.effects.remove(nap);
          pet.pose.alpha = 1;
          sounds.play("pop");
          pet.react({ eyes: "happy", mouth: "laugh", brows: "none" }, 1500);
          pet.say(pick(["Fully recharged! 🌱", "I dreamed the grass was made of candy."]), 2200);
        },
        tick: (t) => {
          const up = backOut(Math.min(1, t * 3));
          pet.pose.scaleY = nap ? 0.6 + 0.4 * up : 1;
          pet.pose.scaleX = nap ? 1.12 - 0.12 * up : 1;
          grow(1 - ease(clamp(t * 2 - 1, 0, 1)));
        },
      },
    ],
    () => {
      for (const view of [back, front]) pet.effects.remove(view);
      if (nap) discard(pet, nap);
    },
  );
}

/** Takes a prop away, even one that never made it to the screen. */
function discard(pet: PetHandle, prop: Container): void {
  if (prop.destroyed) return;
  if (prop.parent) pet.effects.remove(prop);
  else prop.destroy({ children: true });
}

/** A germ the size of a house, with a bad attitude. Its middle is at (0, 0). */
function drawGerm(): Graphics {
  const line = { width: 5, color: 0x2f4a24, join: "round", cap: "round" } as const;
  const g = new Graphics();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const x = Math.cos(a) * 88;
    const y = Math.sin(a) * 88;
    g.moveTo(Math.cos(a) * 60, Math.sin(a) * 60)
      .lineTo(x, y)
      .stroke({ ...line, width: 11 })
      .circle(x, y, 10)
      .fill(0xb5dc5c)
      .stroke(line);
  }
  g.circle(0, 0, 70).fill(0x8cc152).stroke(line).ellipse(-22, -34, 26, 15).fill({ color: 0xd3f08a, alpha: 0.8 });
  for (const [x, y, r] of [
    [42, 28, 10],
    [-44, 26, 8],
    [14, 50, 7],
    [38, -34, 7],
  ])
    g.circle(x, y, r).fill(0x6fa23f);
  for (const side of [-1, 1])
    g.ellipse(side * 23, -4, 14, 16)
      .fill(0xffffff)
      .stroke({ ...line, width: 4 })
      .circle(side * 20, 0, 6)
      .fill(0x2c1c1a)
      .moveTo(side * 40, -30)
      .lineTo(side * 9, -18)
      .stroke({ ...line, width: 7 });
  return g.moveTo(-26, 34).lineTo(-14, 25).lineTo(-4, 34).lineTo(6, 25).lineTo(16, 34).lineTo(28, 25).stroke(line);
}

/** Swallows a golden ball, and for a few seconds it's enormous. And still very polite. */
export function gentleGiant(pet: PetHandle): Activity {
  const s = pet.scale;
  const area = pet.screens.areaAt(pet.x);
  // On a small screen, a slightly smaller giant.
  const full = Math.min(s, (pet.ground - area.y - 70) / GIANT_HEIGHT);
  const ball = drawBall();
  const glow = new Graphics();
  const giant = new AzulGiant(pet.drawHat());
  for (let i = 5; i > 0; i--) glow.circle(0, 0, i * 20).fill({ color: 0xffe9a8, alpha: 0.2 });
  const feet = (): Point => ({ x: pet.x, y: pet.ground });
  const holdBall = (to = 0): void => {
    if (ball.destroyed) return;
    const hand = handOf(pet, 1);
    const mouth = pet.mouth();
    const from = { x: hand.x + 2 * s, y: hand.y - 11 * s };
    ball.position.set(from.x + (mouth.x - from.x) * to, from.y + (mouth.y - from.y) * to);
    ball.scale.set(s * (1 - to * 0.6));
  };
  const grown = (k: number, squash = 0): void => {
    if (!giant.destroyed) giant.scale.set(full * k * (1 + squash * 0.5), full * k * (1 - squash));
  };
  const move = (deltaMs: number, raise: readonly [number, number] = [0, 0], nod = 0): void => {
    if (!giant.destroyed) giant.update(deltaMs, raise, nod);
  };
  const stomp = (side: number): void => {
    const at = { x: pet.x + side * 21 * full, y: pet.ground - 2 };
    sounds.play("thud");
    pet.effects.dust(at, 0, -1, 7, 34 * full);
    pet.effects.ring(at, 0xffffff, 120 * full, 420, 4, 0.22);
  };
  let stomped = 0;
  const germ = drawGerm();
  let germSide = 1;
  let germLanded = false;
  return new Sequence(
    [
      {
        ms: 1700,
        enter: () => {
          reach(pet, { right: { x: 30, y: -50 } });
          pet.effects.thing(ball, handOf(pet, 1), { ...LONG, front: true });
          holdBall();
          pet.react({ eyes: "sparkle", mouth: "grin", brows: "raised" }, 1700);
          pet.say(
            pick(["My emergency ball! Stand back... a lot. 🟡", "One of these, and nobody calls me small. 🟡"]),
            1900,
          );
          sounds.play("sparkle");
        },
        tick: () => holdBall(),
      },
      {
        ms: 420,
        enter: () => pet.react({ eyes: "closed", mouth: "o", brows: "none" }, 450),
        tick: (t) => holdBall(ease(t)),
      },
      {
        // Gulp. Something is happening.
        ms: 1500,
        enter: () => {
          pet.effects.remove(ball);
          sounds.play("gulp");
          reach(pet, { left: { x: -34, y: -40 }, right: { x: 34, y: -40 } });
          pet.effects.thing(glow, pet.toGlobal({ x: 0, y: -60 }), LONG);
          glow.scale.set(0);
          pet.react({ eyes: "squeeze", mouth: "full", brows: "none", puffed: true }, 1500);
          pet.effects.charge(pet.toGlobal({ x: 0, y: -60 }), 90 * s);
        },
        tick: (t) => {
          if (!glow.destroyed) glow.scale.set(ease(t) * 1.3 * s);
          const shake = Math.sin(t * Math.PI * 34) * t;
          pet.pose.scaleX = 1 + shake * 0.06;
          pet.pose.scaleY = 1 - shake * 0.06;
          pet.pose.lean = shake * 0.03;
        },
      },
      {
        // Up, and up, and up.
        ms: 800,
        enter: () => {
          pet.effects.remove(glow);
          reach(pet);
          Object.assign(pet.pose, { scaleX: 1, scaleY: 1, lean: 0, alpha: 0 });
          pet.pose.headroom = Math.max(0, GIANT_HEIGHT * full - pet.character.height * s);
          pet.effects.flash(200, 0xfff1c4, 0.25);
          pet.effects.thing(giant, feet(), LONG);
          giant.feel({ eyes: "wide", mouth: "scream", brows: "angry" });
          sounds.play("boom");
          pet.effects.ring({ x: pet.x, y: pet.ground - 2 }, GOLD, 240 * full, 600, 6, 0.22);
          pet.effects.dust(feet(), 0, -1, 16, 90 * full);
        },
        tick: (t, deltaMs) => {
          grown(0.35 + 0.65 * backOut(t), Math.sin(t * Math.PI * 4) * 0.05 * (1 - t));
          move(deltaMs, [0.5 * ease(t), 0.5 * ease(t)]);
        },
      },
      {
        // The roar.
        ms: 1900,
        enter: () => {
          pet.say(pick(["RAAAWR! ...Was that too loud?", "BEHOLD! ...Sorry. Behold, please."]), 2300);
          pet.effects.ring({ x: pet.x, y: pet.ground - 210 * full }, 0xffffff, 200 * full, 500, 4);
        },
        tick: (t, deltaMs) => {
          grown(1);
          const up = 0.5 + 1.5 * ease(Math.min(1, t * 4)) - 1.5 * ease(clamp(t * 4 - 3, 0, 1));
          const shake = Math.sin(t * Math.PI * 30) * 0.03 * (1 - t);
          move(deltaMs, [up, up], shake);
        },
      },
      {
        // Two big steps, with great care.
        ms: 1700,
        enter: () => {
          stomped = 0;
          giant.feel({ eyes: "normal", mouth: "smirk", brows: "focused" });
        },
        tick: (t, deltaMs) => {
          const step = Math.min(1, Math.floor(t * 2));
          const at = (t * 2) % 1;
          if (at > 0.6 && stomped === step) {
            stomped++;
            stomp(step === 0 ? -1 : 1);
          }
          if (!giant.destroyed) {
            giant.rotation = (step === 0 ? 1 : -1) * Math.sin(Math.min(1, at / 0.6) * Math.PI) * 0.05;
            giant.y = pet.ground;
          }
          grown(1, at > 0.6 ? Math.sin(((at - 0.6) / 0.4) * Math.PI) * 0.04 : 0);
          move(deltaMs, [0.5 - 0.35 * t, 0.5 - 0.35 * t]);
        },
      },
      {
        // A very large germ picks the worst possible moment to turn up.
        ms: 1500,
        enter: () => {
          germSide = roomySide(pet);
          germ.scale.set(full * 0.9);
          pet.effects.thing(germ, { x: pet.x + germSide * 250 * full, y: area.y - 120 }, { ...LONG, front: true });
          giant.feel({ eyes: "normal", mouth: "flat", brows: "angry" });
          pet.say(pick(["A germ. A big one. Not in MY clinic.", "You didn't make an appointment."]), 1900);
        },
        tick: (t, deltaMs) => {
          grown(1);
          const down = Math.min(1, t * 2.4);
          const floor = pet.ground - 78 * full;
          if (!germ.destroyed) {
            germ.y = area.y - 120 + (floor - area.y + 120) * down * down;
            const land = Math.sin(clamp(t * 5 - 2.1, 0, 1) * Math.PI) * 0.22;
            germ.scale.set(full * 0.9 * (1 + land), full * 0.9 * (1 - land));
            germ.rotation = Math.sin(t * 24) * 0.05;
          }
          if (t > 0.42 && !germLanded) {
            germLanded = true;
            sounds.play("thud");
            pet.effects.shake(8, 300);
            pet.effects.dust({ x: pet.x + germSide * 250 * full, y: pet.ground }, 0, -1, 12, 70 * full);
          }
          // Winding up: the arm goes back, all of him leans away.
          const wind = ease(clamp(t * 2.5 - 1.5, 0, 1));
          if (!giant.destroyed) giant.rotation = -germSide * 0.09 * wind;
          move(deltaMs, germSide > 0 ? [0.2, 0.3 + wind] : [0.3 + wind, 0.2]);
        },
      },
      {
        // One punch. Pink, as prescribed.
        ms: 2000,
        enter: () => {
          const at = { x: pet.x + germSide * 215 * full, y: pet.ground - 100 * full };
          pet.effects.flash(260, 0xffe3ef, 0.6);
          pet.effects.shake(16, 700);
          sounds.play("bigBoom");
          for (const [radius, color] of [
            [140, 0xffffff],
            [240, PINK],
            [360, GOLD],
          ])
            pet.effects.ring(at, color, radius * full, 420 + radius, 7);
          const petals = [0xffb3d1, 0xffd3e6, 0xff8fbe, 0xffffff];
          pet.effects.petals(at, 40, 260 * full, petals);
          // His mark: a cherry blossom, as big as the patient.
          const mark = new Graphics();
          for (let i = 0; i < 5; i++) {
            const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
            const tip = { x: Math.cos(a), y: Math.sin(a) };
            const out = { x: -tip.y, y: tip.x };
            mark
              .moveTo(0, 0)
              .bezierCurveTo(
                tip.x * 50 + out.x * 62,
                tip.y * 50 + out.y * 62,
                tip.x * 100 + out.x * 44,
                tip.y * 100 + out.y * 44,
                tip.x * 108 + out.x * 12,
                tip.y * 108 + out.y * 12,
              )
              .lineTo(tip.x * 92, tip.y * 92)
              .lineTo(tip.x * 108 - out.x * 12, tip.y * 108 - out.y * 12)
              .bezierCurveTo(
                tip.x * 100 - out.x * 44,
                tip.y * 100 - out.y * 44,
                tip.x * 50 - out.x * 62,
                tip.y * 50 - out.y * 62,
                0,
                0,
              );
          }
          mark.fill({ color: 0xffa3cb, alpha: 0.9 }).stroke({ width: 5, color: 0xffffff }).circle(0, 0, 16).fill(GOLD);
          pet.effects.thing(mark, at, {
            lifeMs: 1100,
            fade: "end",
            tick: (p) => {
              const age = p.maxLifeMs - p.lifeMs;
              mark.scale.set(full * 1.25 * (1 + Math.max(0, 1 - age / 150) * 1.4));
            },
          });
          giant.feel({ eyes: "wide", mouth: "scream", brows: "angry" });
        },
        tick: (t, deltaMs) => {
          grown(1);
          const hit = 1 - ease(Math.min(1, t * 1.6));
          if (!giant.destroyed) giant.rotation = germSide * 0.13 * hit;
          move(deltaMs, germSide > 0 ? [0.2, 1.1 * hit + 0.1] : [1.1 * hit + 0.1, 0.2]);
          if (germ.destroyed) return;
          // Off it goes, up and away, until it's a star.
          const away = Math.min(1, t * 1.7);
          const room = germSide > 0 ? area.x + area.width - pet.x : pet.x - area.x;
          germ.x = pet.x + germSide * (250 * full + (room - 330 * full) * away);
          germ.y = pet.ground - 78 * full - (pet.ground - area.y - 170) * (1 - (1 - away) * (1 - away));
          germ.scale.set(full * 0.9 * (1 - away * 0.93));
          germ.rotation += germSide * deltaMs * 0.022;
          if (away >= 1) {
            pet.effects.sparkles({ x: germ.x, y: germ.y }, 14, 46, [0xffffff, GOLD]);
            pet.effects.ring({ x: germ.x, y: germ.y }, 0xffffff, 70, 420, 4);
            sounds.play("chime");
            pet.effects.remove(germ);
          }
        },
      },
      {
        // Then it sees you, and waves.
        ms: 2500,
        enter: () => {
          if (!giant.destroyed) giant.rotation = 0;
          giant.feel({ eyes: "happy", mouth: "smile", brows: "none", blush: true });
          pet.say(
            pick(["Hi down there! I can see your water from here. 💧", "Don't worry. Same doctor, bigger size. ♥"]),
            2800,
          );
        },
        tick: (t, deltaMs) => {
          grown(1);
          const lift = ease(Math.min(1, t * 4)) * (1 - ease(clamp(t * 5 - 4, 0, 1)));
          move(deltaMs, [0.12, lift * (2.2 + Math.sin(t * Math.PI * 9) * 0.22)], lift * 0.06);
        },
      },
      {
        ms: 500,
        enter: () => {
          giant.feel({ eyes: "wide", mouth: "o", brows: "raised" });
          sounds.play("whoosh");
        },
        tick: (t, deltaMs) => {
          grown(1 - 0.68 * ease(t), Math.sin(t * Math.PI * 5) * 0.06);
          move(deltaMs);
        },
      },
      {
        // Small again, and a bit wobbly.
        ms: 1900,
        enter: () => {
          pet.effects.remove(giant);
          pet.pose.alpha = 1;
          pet.pose.headroom = 0;
          sounds.play("pop");
          for (let i = 0; i < 4; i++)
            pet.effects.puff(pet.toGlobal({ x: randomBetween(-34, 34), y: randomBetween(-90, -20) }), 1);
          pet.effects.sparkles(pet.toGlobal({ x: 0, y: -60 }), 12, 50 * s, [GOLD, FUR, 0xffffff]);
          pet.react({ eyes: "dizzy", mouth: "wavy", brows: "none" }, 1900);
          pet.say(pick(["Phew... that never lasts long.", "Small again. The hat fits again too!"]), 2300);
        },
        tick: (t) => {
          pet.pose.scaleY = 1 - Math.sin(Math.min(1, t * 4) * Math.PI) * 0.18;
          pet.pose.lean = Math.sin(t * Math.PI * 5) * 0.08 * (1 - t);
        },
      },
    ],
    () => {
      reach(pet);
      for (const prop of [ball, glow, giant, germ]) discard(pet, prop);
    },
  );
}
