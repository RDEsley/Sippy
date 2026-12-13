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

const INK = PALETTE.outline;
const easeOut = (t: number): number => 1 - (1 - t) * (1 - t);
const easeIn = (t: number): number => t * t;

// --- Shared pieces -----------------------------------------------------------

/**
 * A spell circle: two rings, a six-pointed star and rune ticks, spinning.
 * `flatten` squashes it into an ellipse, for circles seen from the side.
 */
function spellCircle(radius: number, color: number, flatten = 1): Graphics {
  const g = new Graphics();
  g.circle(0, 0, radius).stroke({ width: 3, color, alpha: 0.9 });
  g.circle(0, 0, radius * 0.82).stroke({ width: 1.5, color, alpha: 0.8 });
  g.circle(0, 0, radius * 0.38).stroke({ width: 2, color, alpha: 0.8 });
  for (const offset of [0, Math.PI]) {
    const points: number[] = [];
    for (let i = 0; i < 3; i++) {
      const a = offset + (i / 3) * Math.PI * 2 - Math.PI / 2;
      points.push(Math.cos(a) * radius * 0.8, Math.sin(a) * radius * 0.8);
    }
    g.poly(points).stroke({ width: 1.8, color, alpha: 0.85, join: "round" });
  }
  // Runes between the two outer rings: little ticks and dots.
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r1 = radius * 0.86;
    const r2 = radius * (i % 3 === 0 ? 0.97 : 0.92);
    g.moveTo(Math.cos(a) * r1, Math.sin(a) * r1)
      .lineTo(Math.cos(a) * r2, Math.sin(a) * r2)
      .stroke({ width: 1.5, color, alpha: 0.8 });
  }
  g.circle(0, 0, radius * 0.08).fill({ color, alpha: 0.9 });
  g.scale.set(1, flatten);
  return g;
}

/** Shows a spell circle at `at` for `lifeMs`: it opens, spins and fades out. */
function castCircle(
  pet: PetHandle,
  at: Point,
  radius: number,
  color: number,
  lifeMs: number,
  options: { flatten?: number; spin?: number; tilt?: number } = {},
): Container {
  const holder = new Container();
  const circle = spellCircle(radius, color, options.flatten ?? 1);
  holder.addChild(circle);
  holder.rotation = options.tilt ?? 0;
  const spin = options.spin ?? 0.0012;
  pet.effects.thing(holder, at, {
    lifeMs,
    fade: "none",
    tick: (p, deltaMs) => {
      const age = p.maxLifeMs - p.lifeMs;
      const open = easeOut(clamp(age / 350, 0, 1));
      const close = clamp(p.lifeMs / 300, 0, 1);
      holder.scale.set(open * (0.85 + 0.15 * close));
      holder.alpha = Math.min(open, close);
      // Spin inside the flattened ellipse, so it stays a circle in perspective.
      circle.rotation += spin * deltaMs;
    },
  });
  return holder;
}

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
      ms: 700,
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
    { ms: 1600, enter: () => pet.say("Free refills. You're welcome.", 2000) },
  ]);
}

/**
 * Lumi: draws a spell circle in the air in front of her staff and fires a
 * beam of light through it, across the screen.
 */
function prismLance(pet: PetHandle): Activity {
  const tip = (): Point => pet.toGlobal({ x: 46, y: -106 });
  let from: Point = tip();
  let angle = 0;
  const beam = new Graphics();
  const colors = [0xffffff, 0xfff3a6, 0x9be3ff, 0xc9b8ff] as const;
  const charge = every(70, () => pet.effects.charge(from, 80));
  return new Sequence(
    [
      {
        ms: 1500,
        enter: () => {
          const area = pet.screens.areaAt(pet.x);
          const target = pet.cursor ?? {
            x: area.x + (pet.x < area.x + area.width / 2 ? area.width : 0),
            y: pet.ground - 140,
          };
          from = tip();
          angle = Math.atan2(target.y - from.y, target.x - from.x);
          const circleAt = { x: from.x + Math.cos(angle) * 40, y: from.y + Math.sin(angle) * 40 };
          castCircle(pet, circleAt, 46, 0xfff3a6, 3200, { flatten: 0.35, tilt: angle + Math.PI / 2, spin: 0.004 });
          castCircle(pet, { x: pet.x, y: pet.ground - 2 }, 70 * pet.scale, 0x9be3ff, 3400, { flatten: 0.25 });
          from = circleAt;
          pet.react({ eyes: "half", mouth: "flat", brows: "focused" }, 1500);
          pet.say(pick(["Light, gather.", "Hold still. This won't take a second.", "Prism... Lance."]), 1800);
        },
        tick: (t, deltaMs) => {
          charge(t, deltaMs);
          pet.pose.hover = ease(t) * 12;
          pet.pose.lean = -0.06 * ease(t);
        },
      },
      {
        ms: 900,
        enter: () => {
          pet.effects.flash(180);
          pet.react({ eyes: "wide", mouth: "shout", brows: "focused" }, 900);
          // The beam runs from the circle to past the edge of the screen.
          const length = 4000;
          const end = { x: from.x + Math.cos(angle) * length, y: from.y + Math.sin(angle) * length };
          beam.clear();
          for (const [width, color, alpha] of [
            [34, 0xc9b8ff, 0.25],
            [22, 0x9be3ff, 0.45],
            [12, 0xfff3a6, 0.9],
            [5, 0xffffff, 1],
          ] as const) {
            beam.moveTo(from.x, from.y).lineTo(end.x, end.y).stroke({ width, color, alpha, cap: "round" });
          }
          pet.effects.thing(
            beam,
            { x: 0, y: 0 },
            {
              lifeMs: 900,
              fade: "none",
              tick: (p) => {
                const life = p.lifeMs / p.maxLifeMs;
                beam.alpha = life > 0.8 ? (1 - life) * 5 : Math.min(1, life * 2);
                beam.scale.set(1);
              },
            },
          );
          // Push the cursor along the beam if it's in the way.
          const cursor = pet.cursor;
          if (cursor) {
            const dx = cursor.x - from.x;
            const dy = cursor.y - from.y;
            const along = dx * Math.cos(angle) + dy * Math.sin(angle);
            const across = Math.abs(-dx * Math.sin(angle) + dy * Math.cos(angle));
            if (along > 0 && across < 60) pet.pushCursor(Math.cos(angle) * 160, Math.sin(angle) * 160);
          }
        },
        tick: every(40, () => {
          const d = randomBetween(30, 900);
          pet.effects.sparkles({ x: from.x + Math.cos(angle) * d, y: from.y + Math.sin(angle) * d }, 1, 14, colors);
        }),
      },
      {
        ms: 1700,
        enter: () => {
          pet.react({ eyes: "half", mouth: "smirk", brows: "sly" }, 1700);
          pet.say(pick(["Elegant, wasn't it? ✨", "Mm. Adequate.", "And that's how it's done."]), 2000);
        },
        tick: (t) => {
          pet.pose.hover = 12 * (1 - ease(t));
          pet.pose.lean = -0.06 * (1 - t);
        },
      },
    ],
    () => pet.effects.remove(beam),
  );
}

/**
 * Kaboo: the grand explosion. Three spell circles stack up in the sky over
 * the target while she chants, a pillar of light comes down, and the blast
 * rises into a mushroom cloud with a shockwave along the ground.
 */
export function grandExplosion(pet: PetHandle): Activity {
  const wandTip = (): Point => pet.toGlobal({ x: 34, y: -92 });
  let target: Point = { x: pet.x, y: pet.ground };
  const ember = [0xff7b3d, 0xffb347, 0xffe08a, 0xffffff] as const;
  const chant = [
    L("Embers of the old sun...", "Brasas do sol antigo..."),
    L("...gather in my tiny hands...", "...se reúnam nas minhas mãozinhas..."),
    L("...and become one big, beautiful...", "...e virem uma grande e linda..."),
  ];
  const gather = every(60, () => {
    pet.effects.charge(wandTip(), 90);
    const a = Math.random() * Math.PI * 2;
    pet.effects.sparkles({ x: target.x + Math.cos(a) * 160, y: target.y - 160 + Math.sin(a) * 50 }, 1, 6, ember);
  });
  return new Sequence([
    {
      ms: 1300,
      enter: () => {
        const area = pet.screens.areaAt(pet.x);
        const side = pet.x < area.x + area.width / 2 ? 1 : -1;
        const x =
          pet.cursor && Math.abs(pet.cursor.x - pet.x) > 200 ? pet.cursor.x : pet.x + side * randomBetween(300, 500);
        target = { x: clamp(x, area.x + 200, area.x + area.width - 200), y: pet.ground };
        pet.react({ eyes: "closed", mouth: "flat", brows: "focused" }, 1300);
        pet.say(chant[0], 1600);
        castCircle(pet, { x: target.x, y: target.y - 4 }, 170, 0xff7b3d, 6200, { flatten: 0.28, spin: 0.0008 });
      },
      tick: (t, deltaMs) => {
        gather(t, deltaMs);
        pet.pose.lean = -0.05 * ease(t);
      },
    },
    {
      ms: 1300,
      enter: () => {
        pet.say(chant[1], 1600);
        castCircle(pet, { x: target.x, y: target.y - 150 }, 120, 0xffb347, 4900, { flatten: 0.3, spin: -0.0015 });
      },
      tick: (t, deltaMs) => {
        gather(t, deltaMs);
        pet.pose.hover = ease(t) * 10;
      },
    },
    {
      ms: 1300,
      enter: () => {
        pet.say(chant[2], 1600);
        pet.react({ eyes: "sparkle", mouth: "grin", brows: "focused" }, 1300);
        castCircle(pet, { x: target.x, y: target.y - 290 }, 80, 0xffe08a, 3600, { flatten: 0.32, spin: 0.003 });
      },
      tick: (t, deltaMs) => {
        gather(t, deltaMs);
        gather(t, deltaMs);
        pet.pose.lean = -0.05 - 0.05 * Math.sin(t * Math.PI * 6);
      },
    },
    {
      ms: 500,
      enter: () => {
        pet.react({ eyes: "wide", mouth: "shout", brows: "focused" }, 2500);
        pet.say("KA-BOOOOM!!! 💥", 2500);
        // A pillar of light down through the three circles.
        const pillar = new Graphics();
        for (const [width, color, alpha] of [
          [70, 0xff7b3d, 0.3],
          [40, 0xffb347, 0.6],
          [16, 0xfff3c4, 1],
        ] as const) {
          pillar.moveTo(0, -700).lineTo(0, 0).stroke({ width, color, alpha, cap: "round" });
        }
        pet.effects.thing(pillar, target, {
          lifeMs: 500,
          fade: "none",
          tick: (p) => {
            const t = 1 - p.lifeMs / p.maxLifeMs;
            pillar.scale.set(1 - t * 0.6, easeOut(Math.min(1, t * 3)));
          },
        });
      },
      tick: (t) => (pet.pose.lean = 0.1 * ease(t)),
    },
    {
      ms: 3400,
      enter: () => {
        mushroomCloud(pet, target);
        const cursor = pet.cursor;
        if (cursor) {
          const dx = cursor.x - target.x;
          const dy = cursor.y - target.y;
          const distance = Math.hypot(dx, dy) || 1;
          if (distance < 600) pet.pushCursor((dx / distance) * 220, (dy / distance) * 160 - 40);
        }
        pet.react({ eyes: "star", mouth: "laugh", brows: "none" }, 2000);
      },
      tick: (t) => {
        // The blast pushes her back a little.
        pet.pose.lean = 0.1 * (1 - t) + Math.sin(t * 40) * 0.03 * (1 - t);
        pet.pose.hover = 10 * (1 - t);
      },
    },
    {
      ms: 2400,
      enter: () => {
        // Covered in soot and very proud.
        for (let i = 0; i < 6; i++) pet.effects.dust(pet.headTop(), randomBetween(-1, 1), -1, 2);
        pet.react({ eyes: "happy", mouth: "laugh", brows: "none", sweat: true }, 2400);
        pet.say(
          pick(["Beautiful. Simply beautiful. 🥹", "Did you see that?! DID YOU?!", "...I may have overdone it."]),
          2400,
        );
      },
    },
  ]);
}

/** The big one: fireball, shockwave, rising mushroom cloud and falling embers. */
function mushroomCloud(pet: PetHandle, at: Point): void {
  const fx = pet.effects;
  fx.flash(450);
  fx.ring(at, 0xffffff, 260, 600, 8);
  fx.ring(at, 0xffb347, 420, 900, 5);
  fx.ring(at, 0xff7b3d, 600, 1200, 3);

  // A flat shockwave rolling along the ground.
  const wave = new Graphics().ellipse(0, 0, 100, 16).stroke({ width: 6, color: 0xffe08a, alpha: 0.9 });
  fx.thing(wave, at, {
    lifeMs: 1100,
    fade: "linear",
    tick: (p) => wave.scale.set(1 + (1 - p.lifeMs / p.maxLifeMs) * 9, 1 + (1 - p.lifeMs / p.maxLifeMs) * 2),
  });

  // The fireball, white-hot at the core.
  const ball = new Graphics()
    .circle(0, 0, 80)
    .fill({ color: 0xff7b3d, alpha: 0.85 })
    .circle(0, 0, 58)
    .fill({ color: 0xffb347, alpha: 0.95 })
    .circle(0, 0, 34)
    .fill(0xfff3c4);
  fx.thing(
    ball,
    { x: at.x, y: at.y - 40 },
    {
      lifeMs: 900,
      fade: "linear",
      tick: (p) => ball.scale.set(0.3 + (1 - p.lifeMs / p.maxLifeMs) * 1.2),
    },
  );

  // The stem and the cap: puffs that rise, swell and cool from orange to grey.
  const puff = (x: number, y: number, r: number, rise: number, delay: number, lifeMs: number): void => {
    const cloud = new Graphics()
      .circle(0, 0, r)
      .fill(0xffffff)
      .circle(-r * 0.3, -r * 0.3, r * 0.45)
      .fill({ color: 0xffffff, alpha: 0.6 });
    cloud.tint = 0xffb347;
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
          // Hot to cold: orange, then a warm grey.
          cloud.tint = t < 0.25 ? 0xffb347 : t < 0.5 ? 0xff9a5c : t < 0.7 ? 0xb8a69a : 0x9a9aa6;
          cloud.alpha = Math.min(0.95, age / 150) * Math.min(1, p.lifeMs / 700);
        },
      },
    );
  };
  for (let i = 0; i < 9; i++) puff(randomBetween(-18, 18), -i * 26, randomBetween(26, 34), 90 + i * 12, i * 40, 2600);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    puff(Math.cos(a) * 70, -240 + Math.sin(a) * 22, randomBetween(34, 46), 120, 200 + i * 15, 2800);
  }
  for (let i = 0; i < 8; i++) puff(randomBetween(-60, 60), -270 + randomBetween(-20, 20), 40, 130, 260, 2800);
  // A skirt of dust along the ground.
  for (let i = 0; i < 10; i++) {
    const side = i % 2 ? 1 : -1;
    puff(side * randomBetween(40, 180), -8, randomBetween(18, 26), 10, 100, 1800);
  }
  // Embers drifting down afterwards.
  for (let i = 0; i < 40; i++) {
    const ember = new Graphics().circle(0, 0, randomBetween(1.5, 3)).fill(pick([0xffb347, 0xff7b3d, 0xffe08a]));
    fx.thing(
      ember,
      { x: at.x + randomBetween(-160, 160), y: at.y - randomBetween(120, 360) },
      {
        vx: randomBetween(-0.05, 0.05),
        vy: randomBetween(-0.05, 0.02),
        gravity: 0.00008,
        lifeMs: randomBetween(1800, 3200),
      },
    );
  }
}

/** Ribbit: three giant frog leaps across the screen. */
function megaLeap(pet: PetHandle): Activity {
  const span = pet.screens.span;
  const direction = pet.x < (span.left + span.right) / 2 ? 1 : -1;
  return new Sequence([
    { ms: 300, enter: () => pet.say(pick(["Ribbit. Ribbit. RIBBIT!", "Olympic frog, coming through! 🐸"]), 1600) },
    ...leap(pet, () => pet.x + direction * 220, 160, 650),
    ...leap(pet, () => pet.x + direction * 260, 200, 700),
    ...leap(
      pet,
      () => pet.x - direction * 120,
      120,
      550,
      () => pet.effects.splash({ x: pet.x, y: pet.ground - 4 }, 0, -0.5, PALETTE.water, 16),
    ),
    {
      ms: 1200,
      enter: () => {
        pet.react({ eyes: "star", mouth: "laugh", brows: "none" }, 1200);
        pet.say("Ten points from the judges. 🏅", 1800);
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
  elf: prismLance,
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
  elf: "Prism lance",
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
