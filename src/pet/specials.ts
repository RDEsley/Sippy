/**
 * Moves pets learn as they level up: a special move of their own (level
 * 10), a happy dance (level 25) and the grand finale of a mastered pet
 * (level 99). Like hobbies, each one is a short scripted sequence.
 */
import { Container, Graphics, Text } from "pixi.js";

import type { Point } from "../shared/bridge";
import { L } from "../shared/i18n";
import { clamp, pick, randomBetween } from "../shared/math";
import { ease, every, Sequence, type Activity, type PetHandle } from "./hobbies";
import { PALETTE } from "./palette";
import { castCircle } from "./spellCircle";
import { sounds } from "./sounds";

const INK = PALETTE.outline;
const easeOut = (t: number): number => 1 - (1 - t) * (1 - t);
const easeIn = (t: number): number => t * t;

// --- Shared pieces -----------------------------------------------------------

/** Big text that pops in, holds and fades, like a fighting-game banner. */
function banner(pet: PetHandle, text: string, at: Point, color: number, lifeMs = 2200, size = 34): void {
  const label = new Text({
    text,
    style: {
      fontFamily: "Segoe UI Black, Segoe UI, Segoe UI Emoji, sans-serif",
      fontSize: size,
      fontWeight: "900",
      fill: color,
      stroke: { color: INK, width: 6, join: "round" },
      dropShadow: { color: INK, distance: 4, angle: Math.PI / 2, blur: 0, alpha: 1 },
      letterSpacing: 2,
    },
  });
  label.anchor.set(0.5);
  pet.effects.thing(label, at, {
    lifeMs,
    fade: "none",
    tick: (p) => {
      const age = p.maxLifeMs - p.lifeMs;
      const pop = age < 220 ? 0.3 + (age / 220) * 0.85 : 1.15 - Math.min(0.15, (age - 220) / 300);
      label.scale.set(pop);
      label.alpha = Math.min(1, p.lifeMs / 400);
    },
  });
}

/** Sparks shooting out in a ring, falling softly: a firework. */
function firework(pet: PetHandle, at: Point, colors: readonly number[]): void {
  pet.effects.ring(at, pick(colors), 60, 500, 2);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + randomBetween(-0.1, 0.1);
    const speed = randomBetween(0.18, 0.32);
    const size = randomBetween(2.5, 4.5);
    const spark = new Graphics().star(0, 0, 4, size, size * 0.4).fill(pick(colors));
    pet.effects.thing(spark, at, {
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      gravity: 0.0003,
      drag: 0.997,
      spin: 0.01,
      lifeMs: randomBetween(900, 1400),
    });
  }
}

/** A side-to-side jump to `x`, `height` px high, over `ms`. */
function leap(pet: PetHandle, toX: () => number, height: number, ms: number, onLand?: () => void): Step[] {
  let fromX = 0;
  let targetX = 0;
  return [
    {
      ms: 220,
      enter: () => pet.react({ eyes: "squeeze", mouth: "grin", brows: "focused" }, 300),
      tick: (t) => {
        pet.pose.scaleY = 1 - Math.sin(t * Math.PI) * 0.22;
        pet.pose.scaleX = 1 + Math.sin(t * Math.PI) * 0.16;
      },
    },
    {
      ms,
      enter: () => {
        fromX = pet.x;
        const span = pet.screens.span;
        targetX = clamp(toX(), span.left + 80, span.right - 80);
        pet.react({ eyes: "happy", mouth: "laugh", brows: "none" }, ms);
      },
      tick: (t) => {
        pet.setX(fromX + (targetX - fromX) * t);
        pet.pose.hover = Math.sin(t * Math.PI) * height * pet.scale;
        pet.pose.lean = (targetX > fromX ? 1 : -1) * 0.25 * Math.cos(t * Math.PI);
        pet.pose.scaleY = 1 + Math.sin(t * Math.PI) * 0.08;
        pet.pose.scaleX = 1 - Math.sin(t * Math.PI) * 0.06;
      },
    },
    {
      ms: 260,
      enter: () => {
        pet.pose.hover = 0;
        pet.pose.lean = 0;
        pet.effects.dust({ x: pet.x, y: pet.ground }, 0, -1, 8);
        onLand?.();
      },
      tick: (t) => {
        pet.pose.scaleY = 1 - Math.sin(t * Math.PI) * 0.25;
        pet.pose.scaleX = 1 + Math.sin(t * Math.PI) * 0.2;
      },
    },
  ];
}

type Step = ConstructorParameters<typeof Sequence>[0][number];

// --- Specials (level 10) -----------------------------------------------------

/** A soft rainbow arc over `at`, for water in the sun. */
function rainbow(pet: PetHandle, at: Point): void {
  const g = new Graphics();
  const colors = [0xff8a8a, 0xffc36b, 0xfff07a, 0x8fe39a, 0x8fd3ff, 0xb59cff];
  colors.forEach((color, i) => {
    g.arc(0, 0, 120 - i * 7, Math.PI, 0).stroke({ width: 7, color, alpha: 0.75 });
  });
  g.scale.set(0);
  pet.effects.thing(
    g,
    { x: at.x, y: at.y + 40 },
    {
      lifeMs: 2600,
      fade: "end",
      tick: (p) => {
        const age = p.maxLifeMs - p.lifeMs;
        g.scale.set(easeOut(clamp(age / 500, 0, 1)) * pet.scale);
      },
    },
  );
}

/** Drip: rides a geyser of its own water straight up, then splashes down. */
function geyser(pet: PetHandle): Activity {
  const height = 230;
  return new Sequence([
    {
      ms: 600,
      enter: () => {
        pet.react({ eyes: "squeeze", mouth: "grin", brows: "focused" }, 600);
        pet.say(pick(["Geyser mode! 💦", "Hold my water...", "Up we go!"]), 1500);
      },
      tick: (t) => {
        pet.pose.scaleY = 1 - ease(t) * 0.22;
        pet.pose.scaleX = 1 + ease(t) * 0.15;
        if (Math.random() < 0.3) pet.effects.drip({ x: pet.x + randomBetween(-20, 20), y: pet.ground - 4 });
      },
    },
    {
      ms: 800,
      enter: () => pet.react({ eyes: "star", mouth: "laugh", brows: "none" }, 2000),
      tick: (t) => {
        pet.pose.scaleY = 1 + Math.sin(t * Math.PI) * 0.1;
        pet.pose.scaleX = 1 - Math.sin(t * Math.PI) * 0.08;
        pet.pose.hover = easeOut(t) * height * pet.scale;
        pet.effects.splash({ x: pet.x, y: pet.ground }, randomBetween(-0.15, 0.15), -1.3, PALETTE.water, 3, 0.15);
      },
    },
    {
      ms: 1100,
      enter: () => {
        rainbow(pet, pet.headTop());
        pet.say(pick(["Look! A rainbow! 🌈", "I made that. With water. 🌈"]), 1600);
      },
      tick: every(120, () => {
        pet.effects.splash({ x: pet.x, y: pet.ground }, 0, -1.1, PALETTE.water, 2, 0.2);
        pet.effects.sparkles(pet.headTop(), 2, 20, [0xffffff, 0x9be3ff]);
      }),
    },
    {
      ms: 550,
      enter: () => pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, 550),
      tick: (t) => (pet.pose.hover = (1 - easeIn(t)) * height * pet.scale),
    },
    {
      ms: 900,
      enter: () => {
        pet.pose.hover = 0;
        pet.effects.splash({ x: pet.x, y: pet.ground }, 0, -0.6, PALETTE.water, 22, 0.9);
        pet.effects.puddle({ x: pet.x, y: pet.ground }, PALETTE.water, 90);
        pet.effects.ring({ x: pet.x, y: pet.ground }, 0x9be3ff, 70, 500, 3);
        pet.react({ eyes: "happy", mouth: "laugh", brows: "none" }, 1500);
        pet.say(pick(["Splash landing! 💧", "Refreshing!", "10/10, would geyser again."]), 2000);
      },
      tick: (t) => {
        pet.pose.scaleY = 1 - Math.sin(t * Math.PI) * 0.25;
        pet.pose.scaleX = 1 + Math.sin(t * Math.PI) * 0.22;
      },
    },
  ]);
}

/** Mochi and Gloop: three bounces, each higher than the last. */
function megaBounce(pet: PetHandle): Activity {
  const goo = pet.character.traits.goo;
  const steps: Step[] = [
    {
      ms: 400,
      enter: () =>
        pet.say(
          goo ? pick(["Bounce house! 🟢", "Boing, boing, BLORP!"]) : pick(["Boing! Boing! BOING!", "Mochi bounce! 🍡"]),
          1800,
        ),
    },
  ];
  for (const height of [70, 130, 210]) {
    steps.push(
      ...leap(
        pet,
        () => pet.x + randomBetween(-60, 60),
        height,
        420 + height * 2,
        () => {
          if (goo) {
            pet.effects.splash({ x: pet.x, y: pet.ground - 6 }, 0, -0.5, goo, 14, 0.9);
            pet.effects.puddle({ x: pet.x, y: pet.ground }, goo, 50);
          } else {
            pet.effects.ring({ x: pet.x, y: pet.ground }, 0xffffff, 40, 350, 2);
          }
        },
      ),
    );
  }
  steps.push({
    ms: 1200,
    enter: () => {
      pet.react({ eyes: "dizzy", mouth: "wavy", brows: "none" }, 1200);
      pet.say(goo ? "...I think I left some of me up there." : "Wheee... the room is spinning.", 1800);
    },
  });
  return new Sequence(steps);
}

/** Nimbus: flies up to the top of the screen, crosses it raining, and comes back down somewhere else. */
function joyride(pet: PetHandle): Activity {
  const area = pet.screens.areaAt(pet.x);
  const height = pet.character.height * pet.scale;
  const top = (): number => Math.max(60, pet.ground - (area.y + height + 40));
  const span = pet.screens.span;
  const goRight = pet.x < (span.left + span.right) / 2;
  const startX = pet.x;
  const farX = goRight ? span.right - 120 : span.left + 120;
  const landX = clamp(randomBetween(span.left + 150, span.right - 150), span.left + 100, span.right - 100);
  const rain = every(45, () => pet.effects.rain({ x: pet.x, y: pet.ground - pet.pose.hover }, 60 * pet.scale));
  return new Sequence([
    {
      ms: 500,
      enter: () => {
        pet.react({ eyes: "sparkle", mouth: "grin", brows: "raised" }, 1500);
        pet.say(pick(["I need some air! ☁️", "Joyride time!", "Catch me if you can!"]), 1800);
      },
      tick: (t) => (pet.pose.scaleY = 1 - Math.sin(t * Math.PI) * 0.12),
    },
    {
      ms: 1300,
      enter: () => pet.react({ eyes: "happy", mouth: "laugh", brows: "none" }, 1300),
      tick: (t) => {
        pet.pose.hover = easeOut(t) * top();
        pet.pose.lean = Math.sin(t * Math.PI * 2) * 0.08;
        if (Math.random() < 0.3) pet.effects.wind({ x: pet.x, y: pet.ground - pet.pose.hover }, 0, -0.6, 40);
      },
    },
    {
      ms: 4200,
      enter: () => pet.say(pick(["Wheeee! 🌧️", "Rain delivery!", "Look, no feet!"]), 1800),
      tick: (t, deltaMs) => {
        const x = startX + (farX - startX) * ease(t);
        pet.setX(x);
        pet.pose.hover = top() + Math.sin(t * Math.PI * 4) * 14;
        pet.pose.lean = (goRight ? 1 : -1) * 0.18;
        rain(t, deltaMs);
        if (Math.random() < 0.004 && pet.cursor)
          pet.effects.lightning({ x: pet.x, y: pet.ground - pet.pose.hover }, pet.cursor);
      },
    },
    {
      ms: 2600,
      tick: (t, deltaMs) => {
        pet.setX(farX + (landX - farX) * ease(t));
        pet.pose.hover = top() * (1 - 0.25 * ease(t)) + Math.sin(t * Math.PI * 3) * 10;
        pet.pose.lean = (landX > farX ? 1 : -1) * 0.15;
        rain(t, deltaMs);
      },
    },
    {
      ms: 1400,
      tick: (t) => {
        pet.pose.hover = top() * 0.75 * (1 - easeIn(t));
        pet.pose.lean = 0;
      },
    },
    {
      ms: 900,
      enter: () => {
        pet.pose.hover = 0;
        pet.react({ eyes: "happy", mouth: "smile", brows: "none" }, 1500);
        pet.say(pick(["Home sweet desk.", "Forecast: back to normal.", "That was refreshing. ☁️"]), 2000);
      },
      tick: (t) => (pet.pose.scaleY = 1 - Math.sin(t * Math.PI) * 0.15),
    },
  ]);
}

/** Boba: a fountain of tapioca pearls that rain down and bounce. */
function pearlRain(pet: PetHandle): Activity {
  return new Sequence([
    {
      ms: 700,
      enter: () => {
        pet.react({ eyes: "squeeze", mouth: "full", brows: "none", puffed: true }, 700);
        pet.say(pick(["Pearl party! 🧋", "It's raining boba!"]), 1600);
      },
      tick: (t) => (pet.pose.scaleY = 1 - ease(t) * 0.15),
    },
    {
      ms: 1800,
      enter: () => pet.react({ eyes: "star", mouth: "laugh", brows: "none" }, 2500),
      tick: every(60, () => {
        pet.pose.scaleY = 1.06;
        pet.effects.ball(pet.mouth(), randomBetween(-0.45, 0.45), randomBetween(-1.4, -0.9), 0x4a2f24, 5, 3200);
        if (Math.random() < 0.3)
          pet.effects.ball(pet.mouth(), randomBetween(-0.4, 0.4), randomBetween(-1.3, -0.9), 0xff8fb1, 4.5, 3200);
      }),
    },
    {
      // The grand finale: one giant pearl, up high, and down with a boing.
      ms: 1200,
      enter: () => {
        pet.react({ eyes: "squeeze", mouth: "full", brows: "focused", puffed: true }, 600);
        pet.effects.ball(pet.mouth(), randomBetween(-0.12, 0.12), -1.15, 0x3d2419, 16, 3400);
        pet.effects.ring(pet.mouth(), 0xffffff, 30, 300, 2);
        pet.say(pick(["And the BIG one! 🧋", "Jumbo pearl!"]), 1400);
      },
      tick: (t) => (pet.pose.scaleY = 1 + Math.sin(t * Math.PI) * 0.12),
    },
    { ms: 1600, enter: () => pet.say("Free refills. You're welcome.", 2000) },
  ]);
}

/** A layered beam of light between two points that flares and fades. */
function beam(
  pet: PetHandle,
  from: Point,
  to: Point,
  layers: readonly (readonly [number, number, number])[],
  lifeMs: number,
  bend?: Point,
): void {
  const g = new Graphics();
  for (const [width, color, alpha] of layers) {
    g.moveTo(from.x, from.y);
    if (bend) g.quadraticCurveTo(bend.x, bend.y, to.x, to.y);
    else g.lineTo(to.x, to.y);
    g.stroke({ width, color, alpha, cap: "round" });
  }
  pet.effects.thing(
    g,
    { x: 0, y: 0 },
    {
      lifeMs,
      fade: "none",
      tick: (p) => {
        const life = p.lifeMs / p.maxLifeMs;
        g.alpha = life > 0.85 ? (1 - life) / 0.15 : Math.min(1, life * 1.8);
      },
    },
  );
}

/** Where a pet's staff or wand ends, on the screen. */
const wandTip = (pet: PetHandle): Point => pet.toGlobal(pet.character.wand ?? { x: 0, y: -pet.character.height });

/** Somewhere to aim: the cursor if it's not right on top of the pet, otherwise across the screen. */
function aimPoint(pet: PetHandle, minDistance: number, height: number): Point {
  const area = pet.screens.areaAt(pet.x);
  const cursor = pet.cursor;
  if (cursor && Math.abs(cursor.x - pet.x) > minDistance) return cursor;
  const side = pet.x < area.x + area.width / 2 ? 1 : -1;
  return {
    x: clamp(pet.x + side * randomBetween(380, 620), area.x + 120, area.x + area.width - 120),
    y: pet.ground - height,
  };
}

/**
 * Lumi: rises off the ground on her flight magic, opens a ritual circle
 * in front of her staff and a fan of small ones around her, lets them fire
 * one after another, and ends with one big beam. All very calmly.
 */
function arcaneBarrage(pet: PetHandle): Activity {
  const light = 0xf2f9ff;
  const blue = 0x9fd8ff;
  const colors = [0xffffff, 0xe3f4ff, 0x9fd8ff, 0xc9d6ff] as const;
  const rise = 64;
  let facing: 1 | -1 = 1;
  let target: Point = { x: pet.x, y: pet.ground - 200 };
  let main: Point = target;
  let angle = 0;
  let fired = 0;
  const orbs: Point[] = [];
  const charge = every(60, () => pet.effects.charge(main, 90));
  const wind = every(140, () => pet.effects.wind({ x: pet.x, y: pet.ground - 4 }, 0, -0.5, 34 * pet.scale));

  const spawnOrb = (index: number, count: number): void => {
    const center = pet.toGlobal({ x: 0, y: -pet.character.height * 0.62 });
    const a = -Math.PI / 2 - facing * 0.35 + (index - (count - 1) / 2) * 0.5;
    const r = (pet.character.height * 0.78 + (index % 2) * 22) * pet.scale;
    const at = { x: center.x + Math.cos(a) * r, y: center.y + Math.sin(a) * r };
    orbs.push(at);
    castCircle(pet, at, 22, light, 5200 - index * 260, { spin: 0.004 * (index % 2 ? 1 : -1) });
    const orb = new Graphics().circle(0, 0, 11).fill({ color: blue, alpha: 0.4 }).circle(0, 0, 5.5).fill(0xffffff);
    pet.effects.thing(orb, at, {
      lifeMs: 5000 - index * 260,
      fade: "end",
      tick: (p) => orb.scale.set(Math.min(1, (p.maxLifeMs - p.lifeMs) / 200) * (1 + Math.sin(p.lifeMs / 60) * 0.08)),
    });
    pet.effects.ring(at, 0xffffff, 26, 300, 2);
    sounds.play("sparkle");
  };

  const hit = (at: Point): void => {
    pet.effects.ring(at, 0xffffff, 30, 260, 2);
    pet.effects.sparkles(at, 6, 16, colors);
    const cursor = pet.cursor;
    if (cursor && Math.hypot(cursor.x - at.x, cursor.y - at.y) < 90) {
      pet.pushCursor(Math.cos(angle) * 40, Math.sin(angle) * 40);
    }
  };

  return new Sequence(
    [
      {
        // Flight magic: she leaves the ground, calm as ever.
        ms: 1300,
        enter: () => {
          target = aimPoint(pet, 160, randomBetween(120, 260));
          facing = target.x >= pet.x ? 1 : -1;
          pet.pose.scaleX = facing;
          castCircle(pet, { x: pet.x, y: pet.ground - 2 }, 72 * pet.scale, blue, 8400, { flatten: 0.24, spin: 0.001 });
          pet.react({ eyes: "half", mouth: "flat", brows: "none" }, 1300);
          pet.say(pick(["Stay still.", "This will only take a moment.", "Let's see... this one."]), 1800);
        },
        tick: (t, deltaMs) => {
          pet.pose.hover = easeOut(t) * rise * pet.scale;
          pet.pose.lean = -0.04 * facing * ease(t);
          wind(t, deltaMs);
        },
      },
      {
        // The ritual: a big circle in front of the staff, small ones fanning out around her.
        ms: 1500,
        enter: () => {
          const tip = wandTip(pet);
          angle = Math.atan2(target.y - tip.y, target.x - tip.x);
          main = { x: tip.x + Math.cos(angle) * 34, y: tip.y + Math.sin(angle) * 34 };
          const tilt = angle + Math.PI / 2;
          castCircle(pet, main, 54, light, 5600, { flatten: 0.42, tilt, spin: 0.003 });
          castCircle(pet, main, 32, blue, 5600, { flatten: 0.42, tilt, spin: -0.005 });
          pet.react({ eyes: "normal", mouth: "flat", brows: "focused" }, 4000);
        },
        tick: (t, deltaMs) => {
          charge(t, deltaMs);
          pet.pose.hover = rise * pet.scale + Math.sin(t * Math.PI * 2) * 4;
          while (orbs.length < Math.min(7, Math.floor(t * 8))) spawnOrb(orbs.length, 7);
        },
      },
      {
        // One after another, each little circle fires.
        ms: 1900,
        tick: (t) => {
          pet.pose.hover = rise * pet.scale + Math.sin(t * Math.PI * 3) * 3;
          const due = Math.min(orbs.length, Math.floor(t * (orbs.length + 1)));
          while (fired < due) {
            const from = orbs[fired];
            const to = { x: target.x + randomBetween(-30, 30), y: target.y + randomBetween(-24, 24) };
            // Each shot curves in from its own side, so the volley converges on the target.
            const side = fired % 2 ? 1 : -1;
            const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
            const length = Math.hypot(to.x - from.x, to.y - from.y);
            const bend = {
              x: mid.x - ((to.y - from.y) / (length || 1)) * side * length * 0.22,
              y: mid.y + ((to.x - from.x) / (length || 1)) * side * length * 0.22,
            };
            beam(
              pet,
              from,
              to,
              [
                [18, blue, 0.3],
                [9, light, 0.85],
                [3.5, 0xffffff, 1],
              ],
              340,
              bend,
            );
            hit(to);
            sounds.play("zap");
            fired += 1;
          }
        },
      },
      {
        // And the real one, through the big circle and off the screen.
        ms: 1000,
        enter: () => {
          pet.effects.flash(220, 0xeaf6ff, 0.35);
          sounds.play("beam");
          pet.react({ eyes: "wide", mouth: "flat", brows: "focused" }, 1000);
          const far = { x: main.x + Math.cos(angle) * 4000, y: main.y + Math.sin(angle) * 4000 };
          beam(
            pet,
            main,
            far,
            [
              [46, 0xc9d6ff, 0.22],
              [30, blue, 0.45],
              [16, light, 0.9],
              [6, 0xffffff, 1],
            ],
            900,
          );
          hit(target);
          // The impact: a spell circle flares open where it lands, then shockwaves.
          castCircle(pet, target, 46, light, 1400, { spin: 0.008 });
          pet.effects.ring(target, 0xffffff, 90, 520, 4);
          pet.effects.ring(target, blue, 150, 760, 2);
          const cursor = pet.cursor;
          if (cursor) {
            const dx = cursor.x - main.x;
            const dy = cursor.y - main.y;
            const along = dx * Math.cos(angle) + dy * Math.sin(angle);
            const across = Math.abs(-dx * Math.sin(angle) + dy * Math.cos(angle));
            if (along > 0 && across < 70) pet.pushCursor(Math.cos(angle) * 170, Math.sin(angle) * 170);
          }
        },
        tick: every(40, () => {
          const d = randomBetween(30, 900);
          pet.effects.sparkles({ x: main.x + Math.cos(angle) * d, y: main.y + Math.sin(angle) * d }, 1, 14, colors);
        }),
      },
      {
        // Back down, unimpressed with how impressive that was.
        ms: 1900,
        enter: () => {
          pet.react({ eyes: "half", mouth: "smirk", brows: "sly" }, 1900);
          // And, for no reason at all, a few petals where she lands.
          pet.effects.petals({ x: pet.x, y: pet.ground - pet.character.height * 0.5 * pet.scale }, 12, 80);
          pet.say(
            pick([
              "Mm. Adequate.",
              "Elegant, wasn't it? ✨",
              "Basic offensive magic. Nothing special.",
              "I've had a thousand years of practice.",
            ]),
            2000,
          );
        },
        tick: (t) => {
          pet.pose.hover = rise * pet.scale * (1 - ease(t));
          pet.pose.lean = -0.04 * facing * (1 - t);
        },
      },
    ],
    () => {
      pet.pose.scaleX = 1;
      pet.pose.hover = 0;
      pet.pose.lean = 0;
    },
  );
}

/**
 * Kaboo: the grand explosion. She chants while spell circles open one
 * after another above the target, each a different size, stacking all the
 * way up into the sky. A star of light falls down through every one of
 * them, the ground goes white, and a fireball rises into a mushroom cloud.
 * Then she falls flat on her face, out of mana, and very happy.
 */
export function grandExplosion(pet: PetHandle): Activity {
  const area = pet.screens.areaAt(pet.x);
  const fire = [0xff4d3a, 0xff8a3c, 0xffc14d] as const;
  const ember = [0xff5a3c, 0xff9a3c, 0xffd36b, 0xffffff] as const;
  const sizes = [70, 110, 85, 150, 120, 190, 250];
  const timings = { chant: 1600, circles: 2800, fall: 800 };
  let facing: 1 | -1 = 1;
  let target: Point = { x: pet.x, y: pet.ground };
  const stack: Point[] = [];
  const column = new Graphics();
  let opened = 0;
  const chant = [
    L("Crimson flame, sleeping under the earth...", "Chama carmesim, adormecida sob a terra..."),
    L("...answer my call and gather here...", "...atenda ao meu chamado e se reúna aqui..."),
    L("...and bloom into the greatest fire of all!", "...e floresça no maior fogo de todos!"),
  ];
  const swirl = every(70, () => {
    const a = Math.random() * Math.PI * 2;
    const at = pet.toGlobal({ x: Math.cos(a) * 46, y: -50 + Math.sin(a) * 24 });
    pet.effects.sparkles(at, 1, 4, ember);
    pet.effects.charge(wandTip(pet), 70);
  });
  const shake = { ms: 0, max: 1 };

  return new Sequence(
    [
      {
        // Staff up, wind and embers whirling around her, a circle at her feet.
        ms: timings.chant,
        enter: () => {
          const x =
            pet.cursor && Math.abs(pet.cursor.x - pet.x) > 260
              ? pet.cursor.x
              : pet.x + (pet.x < area.x + area.width / 2 ? 1 : -1) * randomBetween(380, 560);
          target = { x: clamp(x, area.x + 240, area.x + area.width - 240), y: pet.ground };
          facing = target.x >= pet.x ? 1 : -1;
          pet.pose.scaleX = facing;
          castCircle(pet, { x: pet.x, y: pet.ground - 2 }, 66 * pet.scale, 0xff6a3c, 9000, { flatten: 0.25 });
          pet.react({ eyes: "closed", mouth: "flat", brows: "focused" }, timings.chant);
          pet.say(chant[0], timings.chant + 200);
        },
        tick: (t, deltaMs) => {
          swirl(t, deltaMs);
          pet.pose.lean = -0.07 * facing * ease(t);
          if (Math.random() < 0.2) pet.effects.wind({ x: pet.x, y: pet.ground - 10 }, facing * -0.3, -0.4, 40);
        },
      },
      {
        // The circles, one after another, up into the sky.
        ms: timings.circles,
        enter: () => {
          pet.react({ eyes: "wide", mouth: "grin", brows: "focused" }, timings.circles + 1000);
          pet.say(chant[1], 1400);
          const top = area.y + 80;
          const bottom = target.y - 40;
          column.alpha = 0;
          pet.effects.thing(
            column,
            { x: target.x, y: 0 },
            { lifeMs: timings.circles + timings.fall + 300, fade: "none" },
          );
          sizes.forEach((_, i) => stack.push({ x: target.x, y: bottom - ((bottom - top) * i) / (sizes.length - 1) }));
        },
        tick: (t, deltaMs) => {
          swirl(t, deltaMs);
          pet.pose.lean = -0.07 * facing - 0.03 * facing * Math.sin(t * Math.PI * 8);
          const shown = Math.min(sizes.length, Math.floor(t * (sizes.length + 0.6)));
          for (; opened < shown; opened++) {
            const i = opened;
            const at = stack[i];
            const left = timings.circles * (1 - t) + timings.fall + 250;
            castCircle(pet, at, sizes[i], fire[i % 3], left, {
              flatten: 0.26,
              spin: (i % 2 ? 1 : -1) * (0.0012 + i * 0.0002),
            });
            pet.effects.ring(at, fire[(i + 1) % 3], sizes[i] * 0.6, 400, 3);
            sounds.play("sparkle");
            pet.effects.sparkles(at, 10, sizes[i] * 0.6, ember);
            if (i === Math.floor(sizes.length / 2)) pet.say(chant[2], 1600);
          }
          // A faint pillar joining them, growing upwards.
          const reach = shown ? stack[shown - 1].y : target.y;
          column.alpha = Math.min(0.55, t * 1.2);
          drawColumn(column, target.y, reach);
        },
      },
      {
        // A star falls through every circle.
        ms: timings.fall,
        enter: () => {
          pet.react({ eyes: "sparkle", mouth: "shout", brows: "focused" }, 1400);
          pet.say("KA-BOOOOM!!! 💥", 2600);
          const from = stack[stack.length - 1];
          const star = new Graphics()
            .circle(0, 0, 22)
            .fill({ color: 0xffd36b, alpha: 0.35 })
            .circle(0, 0, 11)
            .fill(0xffffff);
          pet.effects.thing(star, from, {
            lifeMs: timings.fall,
            fade: "none",
            tick: (p) => {
              const t = easeIn(1 - p.lifeMs / p.maxLifeMs);
              p.view.y = from.y + (target.y - 30 - from.y) * t;
              if (Math.random() < 0.7) pet.effects.sparkles({ x: p.view.x, y: p.view.y }, 2, 10, ember);
            },
          });
        },
        tick: (t) => (pet.pose.lean = facing * 0.12 * ease(t)),
      },
      {
        // The explosion.
        ms: 4200,
        enter: () => {
          shake.ms = shake.max = 1400;
          mushroomCloud(pet, target, area.height);
          const cursor = pet.cursor;
          if (cursor) {
            const dx = cursor.x - target.x;
            const dy = cursor.y - target.y;
            const distance = Math.hypot(dx, dy) || 1;
            if (distance < 700) pet.pushCursor((dx / distance) * 240, (dy / distance) * 160 - 60);
          }
          pet.react({ eyes: "star", mouth: "laugh", brows: "none" }, 4200);
        },
        tick: (t, deltaMs) => {
          shake.ms = Math.max(0, shake.ms - deltaMs);
          const amount = (shake.ms / shake.max) * 7;
          pet.effects.position.set(randomBetween(-amount, amount), randomBetween(-amount, amount));
          // The blast wind pushes her back a little.
          pet.pose.lean = facing * (0.12 * (1 - t)) + Math.sin(t * 50) * 0.03 * (1 - t);
        },
      },
      {
        // Out of mana. Flat on her face.
        ms: 2600,
        enter: () => {
          pet.effects.position.set(0, 0);
          pet.effects.dust({ x: pet.x + facing * 40, y: pet.ground }, 0, -1, 8);
          pet.react({ eyes: "dizzy", mouth: "wavy", brows: "none", sweat: true }, 2600);
          pet.say(
            pick(["Out of mana... can't... move... 🫠", "Worth it. Totally worth it.", "Someone... carry me home..."]),
            2600,
          );
        },
        tick: (t) => {
          pet.pose.lean = facing * 1.45 * easeOut(Math.min(1, t * 3.5));
          pet.pose.scaleY = 1 - 0.06 * Math.min(1, t * 3.5);
        },
      },
      {
        ms: 1800,
        enter: () => {
          pet.react({ eyes: "happy", mouth: "laugh", brows: "none", blush: true }, 1800);
          pet.say(
            pick([
              "Perfect score. 💯",
              "Same time tomorrow? 💥",
              "Beautiful. Simply beautiful. 🥹",
              "Did you see that?! DID YOU?!",
            ]),
            2200,
          );
        },
        tick: (t) => {
          pet.pose.lean = facing * 1.45 * (1 - easeOut(Math.min(1, t * 2)));
          pet.pose.scaleY = 0.94 + 0.06 * t;
        },
      },
    ],
    () => {
      pet.effects.position.set(0, 0);
      pet.effects.remove(column);
      pet.pose.scaleX = 1;
      pet.pose.scaleY = 1;
      pet.pose.lean = 0;
    },
  );
}

/** The faint pillar of light that joins Kaboo's stacked circles. */
function drawColumn(g: Graphics, bottom: number, top: number): void {
  g.clear();
  for (const [width, color, alpha] of [
    [60, 0xff6a3c, 0.18],
    [26, 0xffb347, 0.35],
    [8, 0xfff1c9, 0.7],
  ] as const) {
    g.moveTo(0, bottom).lineTo(0, top).stroke({ width, color, alpha, cap: "round" });
  }
}

/**
 * The big one: a white-hot flash, a dome of fire, a shockwave racing along
 * the ground, and a mushroom cloud that rises, rolls and cools from orange
 * to grey, with embers drifting down after it.
 */
function mushroomCloud(pet: PetHandle, at: Point, screenHeight: number): void {
  const fx = pet.effects;
  const tall = clamp(screenHeight * 0.5, 280, 560);
  fx.flash(700, 0xfff4e0, 0.8);
  sounds.play("bigBoom");
  fx.ring(at, 0xffffff, 300, 600, 10);
  fx.ring(at, 0xffd36b, 480, 900, 6);
  fx.ring(at, 0xff8a3c, 700, 1300, 3);

  // A flat shockwave racing along the ground, twice.
  for (const delay of [0, 220]) {
    const wave = new Graphics().ellipse(0, 0, 100, 14).stroke({ width: 6, color: 0xffe08a, alpha: 0.9 });
    wave.alpha = 0;
    fx.thing(wave, at, {
      lifeMs: 1300 + delay,
      fade: "none",
      tick: (p) => {
        const age = p.maxLifeMs - p.lifeMs - delay;
        if (age < 0) return;
        const t = age / 1300;
        wave.scale.set(1 + easeOut(t) * 11, 1 + easeOut(t) * 2.2);
        wave.alpha = 1 - t;
      },
    });
  }

  // The dome of fire, white at the heart.
  const dome = new Graphics()
    .circle(0, 0, 100)
    .fill({ color: 0xff6a3c, alpha: 0.85 })
    .circle(0, 0, 76)
    .fill({ color: 0xffa23c, alpha: 0.95 })
    .circle(0, 0, 48)
    .fill(0xffe9b0)
    .circle(0, 0, 26)
    .fill(0xffffff);
  fx.thing(
    dome,
    { x: at.x, y: at.y - 30 },
    {
      lifeMs: 1400,
      fade: "none",
      tick: (p) => {
        const t = 1 - p.lifeMs / p.maxLifeMs;
        dome.scale.set(0.2 + easeOut(Math.min(1, t * 1.6)) * 1.5);
        dome.alpha = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
      },
    },
  );

  // The stem and the cap: puffs that rise, swell and cool from white-hot to grey.
  const puff = (x: number, y: number, r: number, rise: number, delay: number, lifeMs: number): void => {
    const cloud = new Graphics()
      .circle(0, 0, r)
      .fill(0xffffff)
      .circle(-r * 0.3, -r * 0.3, r * 0.45)
      .fill({ color: 0xffffff, alpha: 0.6 });
    cloud.alpha = 0;
    fx.thing(
      cloud,
      { x: at.x + x, y: at.y + y },
      {
        lifeMs: lifeMs + delay,
        fade: "none",
        tick: (p) => {
          const age = p.maxLifeMs - p.lifeMs - delay;
          if (age < 0) return;
          const t = Math.min(1, age / lifeMs);
          p.view.y = at.y + y - rise * easeOut(t);
          p.view.scale.set(0.4 + easeOut(t) * 0.9);
          cloud.tint =
            t < 0.12
              ? 0xfff1c9
              : t < 0.3
                ? 0xffb347
                : t < 0.45
                  ? 0xff7b3d
                  : t < 0.6
                    ? 0xb5705a
                    : t < 0.75
                      ? 0x9a8a86
                      : 0x8a8a96;
          cloud.alpha = Math.min(0.95, age / 150) * Math.min(1, p.lifeMs / 800);
        },
      },
    );
  };
  const stemSteps = 12;
  for (let i = 0; i < stemSteps; i++) {
    const y = -(i / stemSteps) * tall * 0.78;
    puff(randomBetween(-14, 14), y, randomBetween(34, 44) * (1 - i / (stemSteps * 2.4)), 60 + i * 8, i * 35, 3000);
  }
  // The cap: a rolling ring of big puffs on top, with a crown.
  const capY = -tall * 0.82;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    puff(Math.cos(a) * 110, capY + Math.sin(a) * 30, randomBetween(40, 56), 90, 260 + i * 12, 3200);
  }
  for (let i = 0; i < 10; i++)
    puff(randomBetween(-80, 80), capY - 30 + randomBetween(-20, 20), randomBetween(44, 60), 110, 320, 3200);
  // A ring of smoke around the stem, halfway up.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    puff(Math.cos(a) * 60, -tall * 0.38 + Math.sin(a) * 12, 22, 40, 400 + i * 20, 2600);
  }
  // A skirt of dust along the ground.
  for (let i = 0; i < 16; i++) {
    const side = i % 2 ? 1 : -1;
    puff(side * randomBetween(50, 260), -10, randomBetween(18, 30), 14, 80 + i * 10, 2200);
  }
  // Embers drifting down afterwards.
  for (let i = 0; i < 60; i++) {
    const spark = new Graphics().circle(0, 0, randomBetween(1.5, 3.2)).fill(pick([0xffb347, 0xff7b3d, 0xffe08a]));
    fx.thing(
      spark,
      { x: at.x + randomBetween(-220, 220), y: at.y - randomBetween(60, tall) },
      {
        vx: randomBetween(-0.05, 0.05),
        vy: randomBetween(-0.06, 0.02),
        gravity: 0.00008,
        lifeMs: randomBetween(2200, 4200),
      },
    );
  }
}

/** A lily pad that pops up where a frog lands, with a ripple. */
function lilyPad(pet: PetHandle): void {
  // Just under the feet, flat, so it never covers the frog.
  const at = { x: pet.x, y: pet.ground + 3 };
  const pad = new Graphics()
    .ellipse(0, 0, 34, 6)
    .fill(0x6cc07a)
    .stroke({ width: 2, color: 0x3c8a4a })
    .moveTo(0, 0)
    .lineTo(26, -3)
    .stroke({ width: 2, color: 0x3c8a4a })
    .circle(-24, -2, 3)
    .fill(0xffb3d1);
  pad.scale.set(0);
  pet.effects.thing(pad, at, {
    lifeMs: 2400,
    fade: "end",
    tick: (p) => pad.scale.set(easeOut(clamp((p.maxLifeMs - p.lifeMs) / 220, 0, 1)) * pet.scale),
  });
  pet.effects.ring(at, 0x9be3ff, 46, 420, 2);
  pet.effects.splash({ x: at.x, y: at.y - 4 }, 0, -0.5, PALETTE.water, 8, 0.6);
}

/** Ribbit: three giant frog leaps across the screen, lily pad to lily pad, and a fly snapped out of the air. */
function megaLeap(pet: PetHandle): Activity {
  const span = pet.screens.span;
  const direction = pet.x < (span.left + span.right) / 2 ? 1 : -1;
  return new Sequence([
    { ms: 300, enter: () => pet.say(pick(["Ribbit. Ribbit. RIBBIT!", "Olympic frog, coming through! 🐸"]), 1600) },
    ...leap(
      pet,
      () => pet.x + direction * 220,
      160,
      650,
      () => lilyPad(pet),
    ),
    ...leap(
      pet,
      () => pet.x + direction * 260,
      200,
      700,
      () => lilyPad(pet),
    ),
    ...leap(
      pet,
      () => pet.x - direction * 120,
      120,
      550,
      () => {
        lilyPad(pet);
        pet.effects.splash({ x: pet.x, y: pet.ground - 4 }, 0, -0.5, PALETTE.water, 16);
      },
    ),
    {
      // A fly buzzes by. Not for long.
      ms: 800,
      enter: () => {
        const fly = { x: pet.mouth().x + direction * 150, y: pet.mouth().y - 40 };
        pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, 700);
        pet.effects.emote(pet.headTop(), "!");
        beam(
          pet,
          pet.mouth(),
          fly,
          [
            [7, 0xc2566b, 1],
            [4.5, 0xff8fa3, 1],
          ],
          520,
        );
        pet.effects.sparkles(fly, 6, 10, [0xffffff, 0xfff1a8]);
      },
    },
    {
      ms: 1200,
      enter: () => {
        pet.react({ eyes: "star", mouth: "laugh", brows: "none" }, 1200);
        pet.say(pick(["Ten points from the judges. 🏅", "And a snack to finish. Gold medal. 🥇"]), 1800);
      },
    },
  ]);
}

/** Waddle: makes a little ice rink and does a triple spin. */
function iceDance(pet: PetHandle): Activity {
  const ice = new Graphics();
  return new Sequence(
    [
      {
        ms: 600,
        enter: () => {
          ice
            .ellipse(0, 0, 90 * pet.scale, 12 * pet.scale)
            .fill({ color: 0xdff4ff, alpha: 0.9 })
            .stroke({ width: 2, color: 0x9cc9e8 })
            .ellipse(-30 * pet.scale, -2, 26 * pet.scale, 3)
            .fill({ color: 0xffffff, alpha: 0.8 });
          ice.scale.set(0.1);
          pet.effects.thing(
            ice,
            { x: pet.x, y: pet.ground },
            {
              lifeMs: 5000,
              fade: "end",
              tick: (p) => ice.scale.set(Math.min(1, (p.maxLifeMs - p.lifeMs) / 400)),
            },
          );
          pet.say(pick(["Ice, ice, baby. ❄️", "Triple axel. Watch."]), 1600);
        },
        tick: every(120, () => pet.effects.snow({ x: pet.x + randomBetween(-60, 60), y: pet.ground - 140 })),
      },
      {
        ms: 1800,
        enter: () => pet.react({ eyes: "closed", mouth: "smile", brows: "none" }, 1800),
        tick: (t) => {
          // Spinning: the body flips around three times, faster in the middle.
          const turns = ease(t) * 3;
          pet.pose.scaleX = Math.cos(turns * Math.PI * 2);
          pet.pose.hover = Math.sin(t * Math.PI) * 26;
          if (Math.random() < 0.4)
            pet.effects.snow({ x: pet.x + randomBetween(-50, 50), y: pet.ground - randomBetween(20, 90) });
        },
      },
      {
        ms: 1500,
        enter: () => {
          pet.pose.scaleX = 1;
          pet.pose.hover = 0;
          pet.react({ eyes: "star", mouth: "laugh", brows: "none" }, 1500);
          pet.effects.sparkles(pet.headTop(), 14, 30, [0xffffff, 0xbfe9ff, 0x9cc9e8]);
          pet.say(pick(["Nailed it! ⛸️", "The judges are crying.", "Flawless."]), 1800);
        },
      },
    ],
    () => {
      pet.pose.scaleX = 1;
    },
  );
}

/** Wisp: haunts the cursor with a ring of little ghosts that drag it around. */
function poltergeist(pet: PetHandle): Activity {
  const wisps: Graphics[] = [];
  let angle = 0;
  const center = (): Point => pet.cursor ?? { x: pet.x, y: pet.ground - 200 };
  return new Sequence(
    [
      {
        ms: 900,
        enter: () => {
          pet.react({ eyes: "half", mouth: "smirk", brows: "sly" }, 900);
          pet.say(pick(["Wooooo~ 👻", "Your cursor looks... haunted."]), 1600);
          for (let i = 0; i < 6; i++) {
            const wisp = new Graphics()
              .moveTo(-7, 8)
              .lineTo(-7, -2)
              .bezierCurveTo(-7, -12, 7, -12, 7, -2)
              .lineTo(7, 8)
              .quadraticCurveTo(3.5, 4, 0, 8)
              .quadraticCurveTo(-3.5, 4, -7, 8)
              .fill({ color: 0xf4f1ff, alpha: 0.85 })
              .stroke({ width: 1.5, color: 0xa99be0 })
              .circle(-2.5, -3, 1.2)
              .circle(2.5, -3, 1.2)
              .fill(INK);
            wisps.push(wisp);
            pet.effects.thing(wisp, center(), { lifeMs: 6000, fade: "none" });
          }
        },
        tick: (t) => (pet.pose.alpha = 1 - t * 0.6),
      },
      {
        ms: 3600,
        tick: (t, deltaMs) => {
          angle += deltaMs * 0.004;
          const c = center();
          const radius = 40 + Math.sin(t * Math.PI) * 30;
          wisps.forEach((wisp, i) => {
            const a = angle + (i / wisps.length) * Math.PI * 2;
            wisp.position.set(c.x + Math.cos(a) * radius, c.y + Math.sin(a) * radius * 0.8);
            wisp.alpha = Math.min(1, t * 4);
          });
          // A gentle tug in a circle.
          if (Math.random() < 0.12) pet.pushCursor(Math.cos(angle) * 18, Math.sin(angle) * 14);
        },
      },
      {
        ms: 900,
        enter: () => {
          pet.react({ eyes: "happy", mouth: "laugh", brows: "none" }, 1500);
          pet.say("BOO! Hehe. 👻", 1600);
          for (const wisp of wisps) pet.effects.sparkles({ x: wisp.x, y: wisp.y }, 3, 8, [0xb9aaff, 0xffffff]);
        },
        tick: (t) => {
          for (const wisp of wisps) wisp.alpha = 1 - t;
          pet.pose.alpha = 0.4 + 0.6 * t;
        },
      },
    ],
    () => {
      for (const wisp of wisps) pet.effects.remove(wisp);
      pet.pose.alpha = 1;
    },
  );
}

/** Pebble: little pebbles fall from the sky around it. Family reunion. */
function familyReunion(pet: PetHandle): Activity {
  const drop = (): void => {
    const r = randomBetween(6, 11);
    const pebble = new Graphics()
      .ellipse(0, 0, r * 1.25, r)
      .fill(0xa3a8b0)
      .stroke({ width: 2, color: 0x5d636b })
      .circle(-r * 0.35, -r * 0.2, 1.2)
      .circle(r * 0.35, -r * 0.2, 1.2)
      .fill(INK);
    pet.effects.thing(
      pebble,
      { x: pet.x + randomBetween(-160, 160), y: pet.ground - randomBetween(300, 500) },
      {
        vy: 0.1,
        gravity: 0.0016,
        lifeMs: 5200,
        bounce: 0.25,
        spin: randomBetween(-0.005, 0.005),
      },
    );
  };
  return new Sequence([
    { ms: 1500, enter: () => pet.say("...", 1400) },
    {
      ms: 1400,
      enter: () => pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, 1400),
      tick: every(140, drop),
    },
    {
      ms: 2400,
      enter: () => {
        pet.react({ eyes: "happy", mouth: "smile", brows: "none", blush: true }, 2400);
        pet.say(pick(["Family reunion. 🪨", "Mom? Dad? ...Cousin Gravel?", "We are many. We are rocks."]), 2400);
      },
    },
  ]);
}

const SPECIALS: Record<string, (pet: PetHandle) => Activity> = {
  droplet: geyser,
  mochi: megaBounce,
  slime: megaBounce,
  cloud: joyride,
  boba: pearlRain,
  elf: arcaneBarrage,
  mage: grandExplosion,
  frog: megaLeap,
  penguin: iceDance,
  ghost: poltergeist,
  rock: familyReunion,
};

export function startSpecial(pet: PetHandle): Activity {
  return (SPECIALS[pet.character.id] ?? geyser)(pet);
}

/** What each special is called, for the menu and the Pet page. */
export const SPECIAL_NAMES: Record<string, string> = {
  droplet: "Geyser",
  mochi: "Mega bounce",
  slime: "Bounce house",
  cloud: "Joyride",
  boba: "Pearl rain",
  elf: "Arcane barrage",
  mage: "Grand explosion",
  frog: "Mega leap",
  penguin: "Ice dance",
  ghost: "Poltergeist",
  rock: "Family reunion",
};

// --- Happy dance (level 25) ------------------------------------------------------

export function happyDance(pet: PetHandle): Activity {
  const color = pet.character.color;
  const notes = every(260, () => pet.effects.note(pet.headTop()));
  return new Sequence([
    {
      ms: 3200,
      enter: () => {
        pet.react({ eyes: "happy", mouth: "laugh", brows: "none", blush: true }, 3200);
        pet.say(pick(["Dance break! 💃", "♪ Hydrated and happy ♪", "Can't stop, won't stop!"]), 1800);
      },
      tick: (t, deltaMs) => {
        const beat = t * 8 * Math.PI;
        pet.pose.lean = Math.sin(beat) * 0.18;
        pet.pose.hover = Math.abs(Math.sin(beat)) * 14;
        pet.pose.scaleY = 1 + Math.sin(beat * 2) * 0.05;
        pet.pose.scaleX = 1 - Math.sin(beat * 2) * 0.04;
        notes(t, deltaMs);
        if (Math.random() < 0.08) pet.effects.sparkles(pet.headTop(), 2, 30, [color, 0xffffff, 0xffd166]);
      },
    },
    {
      ms: 700,
      enter: () => {
        pet.effects.confetti(pet.headTop(), 20);
        pet.react({ eyes: "star", mouth: "grin", brows: "none" }, 700);
      },
      tick: (t) => {
        pet.pose.hover = Math.sin(t * Math.PI) * 30;
        pet.pose.scaleX = Math.cos(t * Math.PI * 2);
      },
    },
  ]);
}

// --- Grand finale (level 99) ------------------------------------------------------

/**
 * A mastered pet's show: a giant, see-through spirit of the pet rises
 * behind the desktop, waves, fireworks pop around it in the pet's colors,
 * and it bursts into stars that rain back into the little one.
 */
export function grandFinale(pet: PetHandle): Activity {
  const area = pet.screens.areaAt(pet.x);
  const color = pet.character.color;
  const colors = [color, 0xffffff, 0xffd166, 0xb48cff, 0x7cf0ff] as const;
  const spirit = new Container();
  const glow = new Graphics();
  let spiritScale = 1;
  const center = { x: area.x + area.width / 2, y: area.y + area.height * 0.92 };
  const gather = every(90, () => pet.effects.charge(pet.headTop(), 60));
  const fireworks = every(420, () => {
    const x = center.x + randomBetween(-area.width * 0.38, area.width * 0.38);
    const y = area.y + randomBetween(area.height * 0.15, area.height * 0.5);
    firework(pet, { x, y }, colors);
  });

  return new Sequence(
    [
      {
        ms: 1200,
        enter: () => {
          pet.react({ eyes: "sparkle", mouth: "grin", brows: "raised" }, 1500);
          pet.say(L("Watch this. ✨ All of it.", "Olha isso. ✨ Tudinho."), 1800);
          sounds.play("fanfare");
          spiritScale = (area.height * 0.62) / pet.character.height;
          glow.ellipse(0, -pet.character.height / 2, pet.character.height * 0.75, pet.character.height * 0.6).fill({
            color,
            alpha: 0.18,
          });
          const body = pet.character.drawBody();
          spirit.addChild(glow, body);
          spirit.alpha = 0;
          spirit.scale.set(spiritScale * 0.6);
          pet.effects.thing(spirit, { x: center.x, y: center.y + 200 }, { lifeMs: 12_000, fade: "none" });
        },
        tick: (t, deltaMs) => {
          pet.pose.hover = ease(t) * 20;
          gather(t, deltaMs);
        },
      },
      {
        ms: 2200,
        enter: () => {
          banner(
            pet,
            L("★ MASTER ★", "★ MESTRE ★"),
            { x: center.x, y: area.y + area.height * 0.18 },
            0xffd166,
            4200,
            46,
          );
          banner(
            pet,
            `${pet.character.name} · Lv 99`,
            { x: center.x, y: area.y + area.height * 0.18 + 52 },
            0xffffff,
            4000,
            24,
          );
        },
        tick: (t) => {
          // The spirit rises behind everything, gently.
          spirit.alpha = 0.42 * ease(t);
          spirit.y = center.y + 200 * (1 - easeOut(t));
          spirit.scale.set(spiritScale * (0.6 + 0.4 * easeOut(t)));
        },
      },
      {
        ms: 3200,
        tick: (t, deltaMs) => {
          // It sways and waves, and fireworks go off around it.
          spirit.rotation = Math.sin(t * Math.PI * 3) * 0.08;
          spirit.scale.set(spiritScale * (1 + Math.sin(t * Math.PI * 6) * 0.02));
          fireworks(t, deltaMs);
          pet.pose.lean = Math.sin(t * Math.PI * 6) * 0.12;
        },
      },
      {
        ms: 1600,
        enter: () => {
          // The spirit bursts into stars that rain back into the pet.
          const top = pet.headTop();
          for (let i = 0; i < 60; i++) {
            const size = randomBetween(3, 6);
            const star = new Graphics().star(0, 0, 4, size, size * 0.4).fill(pick(colors));
            const from = {
              x: center.x + randomBetween(-area.height * 0.3, area.height * 0.3),
              y: center.y - randomBetween(0, area.height * 0.62),
            };
            const lifeMs = randomBetween(900, 1500);
            pet.effects.thing(star, from, {
              vx: (top.x - from.x) / lifeMs,
              vy: (top.y - from.y) / lifeMs,
              spin: 0.01,
              lifeMs,
              fade: "none",
            });
          }
        },
        tick: (t) => {
          spirit.alpha = 0.42 * (1 - ease(t));
          spirit.scale.set(spiritScale * (1 + ease(t) * 0.15));
        },
      },
      {
        ms: 1800,
        enter: () => {
          pet.effects.confetti(pet.headTop(), 50);
          pet.effects.ring(pet.headTop(), 0xffd166, 90, 700, 4);
          pet.react({ eyes: "star", mouth: "laugh", brows: "none", blush: true }, 2200);
          pet.say(L("Thank you for every glass. 💧👑", "Obrigado por cada copo. 💧👑"), 3000);
        },
        tick: (t) => {
          pet.pose.hover = 20 * (1 - ease(t));
          pet.pose.lean = 0;
        },
      },
    ],
    () => pet.effects.remove(spirit),
  );
}

/** A little celebration when the pet levels up. */
export function levelUpBurst(pet: PetHandle, level: number): void {
  const head = pet.headTop();
  pet.effects.ring(head, 0xffd166, 50, 500, 3);
  pet.effects.sparkles(head, 16, 30, [0xffd166, 0xffffff, pet.character.color]);
  banner(pet, `${L("LEVEL", "NÍVEL")} ${level}!`, { x: head.x, y: head.y - 40 }, 0xffd166, 1800, 22);
}
