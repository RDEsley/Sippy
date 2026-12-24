/**
 * Moves pets learn as they level up: an ultimate of their own (level 10, see
 * moves.ts for whose is whose) and a happy dance (level 25). Like hobbies, each one is a short
 * scripted sequence. The grand finale (level 99) lives in finale.ts.
 */
import { Container, Graphics, Text } from "pixi.js";

import type { Point } from "../shared/bridge";
import { L } from "../shared/i18n";
import { clamp, pick, randomBetween } from "../shared/math";
import { ease, every, Sequence, type Activity, type PetHandle } from "./hobbies";
import { PALETTE } from "./palette";
import { castCircle } from "./spellCircle";
import { drawSeal } from "./soulBody";
import { hangThread, type Thread } from "./silk";
import { sounds } from "./sounds";
import {
  BASALT,
  drawRelative,
  GRANITE,
  JADE,
  ROSE,
  SANDSTONE,
  SLATE,
  stoneHalfHeight,
  type StoneTone,
  type Trinket,
} from "./stones";

const INK = PALETTE.outline;
const easeOut = (t: number): number => 1 - (1 - t) * (1 - t);
const easeIn = (t: number): number => t * t;

// --- Shared pieces -----------------------------------------------------------

/** Big text that pops in, holds and fades, like a fighting-game banner. */
export function banner(pet: PetHandle, text: string, at: Point, color: number, lifeMs = 2200, size = 34): void {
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
        pet.effects.dust({ x: pet.x, y: pet.ground }, 0, -1, 8, 34 * pet.scale);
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

// --- Ultimates (level 10) -----------------------------------------------------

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
export function geyser(pet: PetHandle): Activity {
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
        pet.effects.ring({ x: pet.x, y: pet.ground - 2 }, 0x9be3ff, 110 * pet.scale, 600, 4, 0.25);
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
export function megaBounce(pet: PetHandle): Activity {
  const goo = pet.character.traits.goo;
  const steps: Step[] = [
    {
      ms: 400,
      enter: () =>
        pet.say(
          goo ? pick(["Bounce house! 💧", "Boing, boing, BLORP!"]) : pick(["Boing! Boing! BOING!", "Mochi bounce! 🍡"]),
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
            pet.effects.ring({ x: pet.x, y: pet.ground - 2 }, 0xffffff, 90 * pet.scale, 450, 4, 0.25);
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
export function joyride(pet: PetHandle): Activity {
  const area = pet.screens.areaAt(pet.x);
  const height = pet.character.height * pet.scale;
  const top = (): number => Math.max(60, pet.ground - (area.y + height + 74));
  const span = pet.screens.span;
  const goRight = pet.x < (span.left + span.right) / 2;
  const startX = pet.x;
  const farX = goRight ? span.right - 120 : span.left + 120;
  const landX = clamp(randomBetween(span.left + 150, span.right - 150), span.left + 100, span.right - 100);
  const rain = every(28, () => pet.effects.rain({ x: pet.x, y: pet.ground - pet.pose.hover }, 60 * pet.scale));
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

/** A layered beam of light between two points that flares and fades. */
function beam(
  pet: PetHandle,
  from: Point,
  to: Point,
  layers: readonly (readonly [number, number, number])[],
  lifeMs: number,
  options: { bend?: Point; front?: boolean } = {},
): void {
  const { bend, front } = options;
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
      front,
      tick: (p) => {
        const life = p.lifeMs / p.maxLifeMs;
        g.alpha = life > 0.85 ? (1 - life) / 0.15 : Math.min(1, life * 1.8);
      },
    },
  );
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
  pet.effects.ripple(at, 0x9be3ff, 70 * pet.scale);
  pet.effects.splash({ x: at.x, y: at.y - 4 }, 0, -0.5, PALETTE.water, 8, 0.6);
}

/** Ribbit: three giant frog leaps across the screen, lily pad to lily pad, and a fly snapped out of the air. */
export function megaLeap(pet: PetHandle): Activity {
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
          { front: true },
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
export function iceDance(pet: PetHandle): Activity {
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
export function poltergeist(pet: PetHandle): Activity {
  const wisps: Graphics[] = [];
  let angle = 0;
  const center = (): Point => pet.cursor ?? { x: pet.x, y: pet.ground - 200 };
  /** The wisps spiral out of the cursor and keep going around it, bobbing. */
  const circle = (radius: number, size: number, deltaMs: number): void => {
    angle += deltaMs * 0.004;
    const c = center();
    wisps.forEach((wisp, i) => {
      const a = angle + (i / wisps.length) * Math.PI * 2;
      wisp.position.set(c.x + Math.cos(a) * radius, c.y + Math.sin(a) * radius * 0.8 + Math.sin(angle * 3 + i) * 4);
      wisp.rotation = Math.cos(a) * 0.25;
      wisp.scale.set(size * 1.7 * pet.scale);
      wisp.alpha = Math.min(1, size * 1.5);
    });
  };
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
            pet.effects.thing(wisp, center(), { lifeMs: 6000, fade: "none", front: true });
          }
        },
        tick: (t, deltaMs) => {
          pet.pose.alpha = 1 - t * 0.6;
          circle(ease(t) * 46, ease(t), deltaMs);
        },
      },
      {
        ms: 3600,
        tick: (t, deltaMs) => {
          circle(46 + Math.sin(t * Math.PI) * 30, 1, deltaMs);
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

/** Wisp: paper seals whirl out of its cape, close in around the cursor and burst. */
export function sealRitual(pet: PetHandle): Activity {
  const count = 8;
  const seals = Array.from({ length: count }, () => {
    const seal = drawSeal();
    seal.position.set(0, 0);
    seal.rotation = 0;
    const holder = new Container();
    holder.addChild(seal);
    return holder;
  });
  let turn = 0;
  const lift = 58;
  const target = (): Point => pet.cursor ?? { x: pet.x, y: pet.ground - 220 * pet.scale };
  const chest = (): Point => pet.toGlobal({ x: 0, y: -50 });
  /** Seal `i` on a ring around the cursor, `out` of the way there from its cape. */
  const ring = (radius: number, out: number, deltaMs: number, speed: number): void => {
    turn += deltaMs * speed;
    const c = target();
    const from = chest();
    seals.forEach((seal, i) => {
      if (seal.destroyed) return;
      const a = turn + (i / count) * Math.PI * 2;
      const k = ease(clamp(out * 1.6 - (i / count) * 0.6, 0, 1));
      const to = { x: c.x + Math.cos(a) * radius, y: c.y + Math.sin(a) * radius };
      const arc = Math.sin(k * Math.PI) * -50 * pet.scale;
      seal.position.set(from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k + arc);
      seal.rotation = (a + Math.PI / 2) * k;
      seal.scale.set((0.4 + k * 1.5) * pet.scale);
      seal.alpha = Math.min(1, k * 4);
    });
  };
  return new Sequence(
    [
      {
        ms: 700,
        enter: () => {
          pet.react({ eyes: "closed", mouth: "smirk", brows: "focused" }, 700);
          pet.say(pick(["Seventh mystery... seal!", "You put a seal on me? Let me show you mine."]), 2200);
          sounds.play("whoosh");
        },
        tick: (t) => (pet.pose.hover = ease(t) * lift * pet.scale),
      },
      {
        ms: 1300,
        enter: () => {
          pet.react({ eyes: "normal", mouth: "smirk", brows: "angry" }, 3000);
          for (const seal of seals) pet.effects.thing(seal, chest(), { lifeMs: 12_000, fade: "none", front: true });
        },
        tick: (t, deltaMs) => {
          pet.pose.hover = lift * pet.scale;
          ring(84 * pet.scale, t, deltaMs, 0.002);
        },
      },
      {
        ms: 1500,
        enter: () => {
          castCircle(pet, target(), 84 * pet.scale, 0xd8283f, 1500, { spin: 0.004 });
          sounds.play("sparkle");
        },
        tick: (t, deltaMs) => {
          pet.pose.hover = lift * pet.scale;
          ring((84 - easeIn(t) * 54) * pet.scale, 1, deltaMs, 0.002 + t * 0.012);
        },
      },
      {
        ms: 1500,
        enter: () => {
          const at = target();
          for (const seal of seals) {
            pet.effects.sparkles({ x: seal.x, y: seal.y }, 3, 10, [0xd8283f, 0xffffff]);
            pet.effects.remove(seal);
          }
          pet.effects.ring(at, 0xd8283f, 110 * pet.scale, 520, 5);
          banner(pet, "封", { x: at.x, y: at.y - 70 * pet.scale }, 0xff4b5c, 1500, 64);
          pet.pushCursor(0, -34);
          sounds.play("boom");
          pet.react({ eyes: "wink", mouth: "laugh", brows: "none" }, 1500);
          pet.say(pick(["Sealed! ...Just kidding. 😜", "And that's how it's done. 👻"]), 1800);
        },
        tick: (t) => (pet.pose.hover = lift * pet.scale * (1 - ease(t))),
      },
    ],
    () => {
      for (const seal of seals) pet.effects.remove(seal);
    },
  );
}

/** A relative of Pebble's, on its way down, standing there or leaving. */
interface Relative {
  view: Container;
  size: number;
  half: number;
  x: number;
  /** When it starts falling, in ms since the first one. */
  delay: number;
  landed: boolean;
  squash: number;
  spin: number;
}

/**
 * Pebble: a family reunion. The ground rumbles, relatives of every colour
 * drop out of the sky and bounce into a row, the baby lands on Pebble's
 * head, and everyone holds still for a family portrait. Rocks are good at that.
 */
export function familyReunion(pet: PetHandle): Activity {
  const s = pet.scale;
  const area = pet.screens.areaAt(pet.x);
  const fallMs = 620;
  const guests: readonly [number, StoneTone, Trinket][] = [
    [27, BASALT, "moustache"],
    [25, ROSE, "bow"],
    [22, SANDSTONE, "glasses"],
    [21, SLATE, "none"],
    [18, JADE, "moss"],
    [17, SANDSTONE, "bow"],
    [15, SLATE, "none"],
    [14, ROSE, "moss"],
  ];
  const family: Relative[] = [];
  const reach = { [-1]: 50 * s, [1]: 50 * s };
  guests.forEach(([size, tone, trinket], i) => {
    const r = size * s;
    // One on each side, unless that side of the screen is full.
    const fits = (side: -1 | 1): boolean => {
      const edge = pet.x + side * (reach[side] + r * 2);
      return edge > area.x + 8 && edge < area.x + area.width - 8;
    };
    let side: -1 | 1 = i % 2 ? 1 : -1;
    if (!fits(side)) side = side === 1 ? -1 : 1;
    if (!fits(side)) return;
    const x = pet.x + side * (reach[side] + r);
    reach[side] += r * 2 + 7 * s;
    const view = new Container();
    const calm = drawRelative(r, tone, i, trinket);
    const happy = drawRelative(r, tone, i, trinket, true);
    happy.visible = false;
    view.addChild(calm, happy);
    family.push({
      view,
      size: r,
      half: stoneHalfHeight(r, 0.84),
      x,
      delay: i * 210,
      landed: false,
      squash: 0,
      spin: randomBetween(-2.4, 2.4),
    });
  });
  const baby = new Container();
  const babySize = 12 * s;
  baby.addChild(drawRelative(babySize, GRANITE, 1, "dummy"));
  const babySeat = (): Point => pet.toGlobal({ x: 0, y: -69 - stoneHalfHeight(12, 0.84) });
  const arrivals = family.length * 210 + fallMs + 500;
  const top = area.y - 60;
  let clock = 0;
  let rumble = 0;
  let left = 0;
  let landedOnHead = false;

  /** Where one is after `age` ms of falling: a fast drop, then two heavy little bounces. */
  const drop = (guest: Relative, age: number): void => {
    const floor = pet.ground - guest.half;
    const { view } = guest;
    if (age < 0) return;
    view.visible = true;
    if (age < fallMs) {
      const t = age / fallMs;
      view.position.set(guest.x, top + (floor - top) * t * t);
      view.rotation = guest.spin * (1 - t);
      return;
    }
    if (!guest.landed) {
      guest.landed = true;
      guest.squash = 1;
      rumble = 1;
      sounds.play("thud");
      pet.effects.dust({ x: guest.x, y: pet.ground }, 0, -1, 8, guest.size);
      pet.effects.chips({ x: guest.x, y: pet.ground - 4 }, 0, -1, 3);
    }
    const after = age - fallMs;
    const bounce =
      after < 260
        ? Math.sin((after / 260) * Math.PI) * 20
        : after < 420
          ? Math.sin(((after - 260) / 160) * Math.PI) * 6
          : 0;
    view.position.set(guest.x, floor - bounce * s);
    view.rotation = guest.spin * 0.06 * (bounce / 20);
  };
  const settle = (deltaMs: number): void => {
    rumble = Math.max(0, rumble - deltaMs / 220);
    pet.effects.front.y = rumble > 0 ? Math.sin(clock / 14) * 2.5 * rumble : 0;
    for (const guest of family) {
      guest.squash = Math.max(0, guest.squash - deltaMs / 200);
      const k = Math.sin(guest.squash * Math.PI) * 0.16;
      guest.view.scale.set(1 + k, 1 - k);
    }
  };
  /** Everyone hops, one after the other, like a wave in a stadium. */
  const wave = (t: number): void => {
    for (const guest of family) {
      const phase = clamp(t * 2.2 - Math.abs(guest.x - pet.x) / (420 * s), 0, 1);
      guest.view.y = pet.ground - guest.half - Math.abs(Math.sin(phase * Math.PI * 2)) * 22 * s;
      guest.view.rotation = Math.sin(phase * Math.PI * 4) * 0.12;
    }
  };
  const smile = (happy: boolean): void => {
    for (const { view } of family) {
      view.children[0].visible = !happy;
      view.children[1].visible = happy;
    }
  };

  return new Sequence(
    [
      {
        ms: 1100,
        enter: () => {
          pet.react({ eyes: "half", mouth: "flat", brows: "none" }, 600);
          pet.say("...", 1000);
        },
        tick: (t) => {
          // The ground starts shaking.
          if (t < 0.45) return;
          pet.pose.lean = Math.sin(t * 90) * 0.025;
          if (Math.random() < 0.25)
            pet.effects.dust({ x: pet.x + randomBetween(-160, 160) * s, y: pet.ground }, 0, -1, 2, 6);
        },
      },
      {
        ms: arrivals,
        enter: () => {
          pet.pose.lean = 0;
          pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, arrivals - 500);
          pet.effects.emote(pet.headTop(), "!");
          pet.say(pick(["Wait. I know that sound.", "They're here."]), 1700);
          for (const { view, x } of family) {
            view.visible = false;
            pet.effects.thing(view, { x, y: top }, { lifeMs: 30_000, fade: "none", front: true });
          }
        },
        tick: (_t, deltaMs) => {
          clock += deltaMs;
          for (const guest of family) drop(guest, clock - guest.delay);
          settle(deltaMs);
          pet.pose.hover = rumble > 0.6 ? 3 * s : 0;
        },
      },
      {
        // Last and least: the baby, right on its head.
        ms: 1250,
        enter: () => {
          pet.pose.hover = 0;
          pet.effects.thing(baby, { x: pet.x, y: top }, { lifeMs: 30_000, fade: "none", front: true });
        },
        tick: (t, deltaMs) => {
          clock += deltaMs;
          settle(deltaMs);
          const seat = babySeat();
          const fall = Math.min(1, t / 0.5);
          const after = clamp((t - 0.5) / 0.3, 0, 1);
          baby.position.set(seat.x, top + (seat.y - top) * fall * fall - Math.sin(after * Math.PI) * 24 * s);
          baby.rotation = (1 - fall) * 3 + Math.sin(after * Math.PI * 2) * 0.2;
          if (fall === 1 && !landedOnHead) {
            landedOnHead = true;
            sounds.play("clack");
            pet.react({ eyes: "squeeze", mouth: "flat", brows: "none" }, 350);
            pet.effects.emote(pet.headTop(), "♥", 0xff6f9c);
          }
          pet.pose.scaleY = 1 - Math.sin(after * Math.PI) * 0.06;
        },
      },
      {
        ms: 1900,
        enter: () => {
          pet.react({ eyes: "happy", mouth: "laugh", brows: "none", blush: true }, 1900);
          pet.say(pick(["Family reunion. 🪨", "Mom? Dad? ...Cousin Gravel?", "We are many. We are rocks."]), 1900);
          smile(true);
        },
        tick: (t, deltaMs) => {
          clock += deltaMs;
          settle(deltaMs);
          wave(t);
          pet.pose.hover = Math.abs(Math.sin(clamp(t * 2.2, 0, 1) * Math.PI * 2)) * 12 * s;
          const seat = babySeat();
          baby.position.set(seat.x, seat.y);
        },
      },
      {
        // Say "cheese".
        ms: 1300,
        enter: () => {
          pet.pose.hover = 0;
          smile(false);
          pet.react({ eyes: "normal", mouth: "smile", brows: "none" }, 1300);
          pet.say(pick(["Family portrait. Nobody move. 📸", "Hold still. We're good at this. 📸"]), 2200);
        },
        tick: (_t, deltaMs) => settle(deltaMs),
      },
      {
        ms: 1200,
        enter: () => {
          pet.effects.flash(420, 0xffffff, 0.75);
          sounds.play("click");
          smile(true);
          pet.react({ eyes: "happy", mouth: "grin", brows: "none", blush: true }, 2600);
          pet.effects.sparkles(pet.headTop(), 14, 60 * s, [0xffffff, 0xfff1a8, 0xffd166]);
        },
      },
      {
        // Off they go, each in its own puff of dust.
        ms: 1300,
        tick: (t) => {
          const due = Math.floor(t * (family.length + 1.5));
          while (left < Math.min(due, family.length)) {
            const guest = family[family.length - 1 - left++];
            pet.effects.dust({ x: guest.x, y: pet.ground - guest.half }, 0, -1, 7, guest.size * 0.7);
            pet.effects.remove(guest.view);
            sounds.play("pop");
          }
          if (!baby.destroyed) {
            const seat = babySeat();
            baby.position.set(seat.x, seat.y);
          }
        },
      },
      {
        // The baby stays a moment longer.
        ms: 1500,
        enter: () => pet.say(pick(["Same time next millennium.", "This one wants to stay."]), 2200),
        tick: (t) => {
          if (baby.destroyed) return;
          const seat = babySeat();
          const k = clamp((t - 0.35) / 0.6, 0, 1);
          baby.position.set(seat.x + k * 90 * s, seat.y - Math.sin(k * Math.PI * 0.62) * 60 * s + k * k * 70 * s);
          baby.rotation = k * 5;
          baby.alpha = 1 - clamp((k - 0.8) / 0.2, 0, 1);
        },
      },
    ],
    () => {
      for (const { view } of family) pet.effects.remove(view);
      pet.effects.remove(baby);
      pet.effects.front.y = 0;
      pet.pose.hover = 0;
      pet.pose.lean = 0;
      pet.pose.scaleY = 1;
    },
  );
}

/** Aracnídeo: a bungee jump on its own thread, higher every time, with a pose at the end. */
export function silkBungee(pet: PetHandle): Activity {
  const area = pet.screens.areaAt(pet.x);
  const top = Math.min(420 * pet.scale, Math.max(120, pet.ground - area.y - pet.character.height * pet.scale - 60));
  let thread: Thread | null = null;
  const jump = (from: number, to: number, ms: number): Step => ({
    ms,
    enter: () => pet.react({ eyes: "wide", mouth: "laugh", brows: "raised" }, ms),
    tick: (t) => {
      // Falls to the floor, stretches the thread and flies back up.
      const down = t < 0.5;
      const k = down ? 1 - Math.pow(t * 2, 2) : 1 - Math.pow(2 - t * 2, 2);
      pet.pose.hover = k * (down ? from : to);
      pet.pose.scaleY = 1 + (1 - k) * (down ? 0.14 : 0.08);
      pet.pose.lean = Math.sin(t * Math.PI * 2) * 0.12;
    },
  });
  return new Sequence(
    [
      {
        ms: 900,
        enter: () => {
          thread = hangThread(pet, () => pet.headTop());
          pet.say(pick(["Thread: checked. Legs: all eight. Fear: none.", "Hero practice! Stand back!"]), 1700);
          pet.react({ eyes: "star", mouth: "grin", brows: "focused" }, 900);
        },
        tick: (t) => (pet.pose.hover = ease(t) * top * 0.6),
      },
      jump(top * 0.6, top * 0.8, 900),
      jump(top * 0.8, top, 1000),
      {
        // At the very top: lets go and tumbles down.
        ms: 750,
        enter: () => {
          thread?.cut();
          sounds.play("whoosh");
          pet.effects.sparkles(pet.headTop(), 16, 40 * pet.scale, [0x46d3c3, 0xffc45c, 0xffffff]);
          pet.react({ eyes: "squeeze", mouth: "shout", brows: "focused" }, 750);
        },
        tick: (t) => {
          pet.pose.scaleY = 1;
          pet.pose.lean = 0;
          pet.pose.spin = ease(t) * Math.PI * 4;
          pet.pose.hover = top * (1 - t * t);
        },
      },
      {
        ms: 1500,
        enter: () => {
          pet.pose.spin = 0;
          sounds.play("thud");
          pet.effects.ring({ x: pet.x, y: pet.ground - 2 }, 0x46d3c3, 110 * pet.scale, 450, 4, 0.22);
          pet.effects.dust({ x: pet.x, y: pet.ground }, 0, -1, 12, 40 * pet.scale);
          pet.effects.confetti(pet.headTop(), 16);
          pet.react({ eyes: "star", mouth: "smirk", brows: "focused" }, 1500);
          pet.say(pick(["Landed on all eight. 🕷️", "And that's how you do it. Bow!"]), 1900);
        },
        tick: (t) => (pet.pose.scaleY = 1 - Math.sin(Math.min(1, t * 3) * Math.PI) * 0.25),
      },
    ],
    () => thread?.cut(),
  );
}

/** A stuffed mouse with a squeaker inside, standing on (0, 0) and facing left. */
export function drawToyMouse(): Graphics {
  const line = { width: 3, color: 0x2f5d78, join: "round", cap: "round" } as const;
  const thread = { width: 1.8, color: 0x2f5d78, cap: "round" } as const;
  const g = new Graphics()
    // A string for a tail.
    .moveTo(40, -10)
    .bezierCurveTo(56, -2, 58, -26, 70, -20)
    .stroke({ width: 7, color: line.color, cap: "round" })
    .moveTo(40, -10)
    .bezierCurveTo(56, -2, 58, -26, 70, -20)
    .stroke({ width: 3, color: 0xffb35c, cap: "round" })
    .moveTo(-46, -12)
    .bezierCurveTo(-38, -30, -20, -42, 6, -42)
    .bezierCurveTo(34, -42, 46, -24, 44, -8)
    .quadraticCurveTo(43, 0, 32, 0)
    .lineTo(-34, 0)
    .quadraticCurveTo(-46, -2, -46, -12)
    .closePath()
    .fill(0x86c5e0)
    .stroke(line)
    // A patch, sewn on.
    .roundRect(12, -30, 18, 16, 4)
    .fill(0xffd76a)
    .stroke(thread);
  for (const x of [16, 21, 26]) g.moveTo(x, -33).lineTo(x, -27);
  for (const x of [16, 21, 26]) g.moveTo(x, -17).lineTo(x, -11);
  return (
    g
      .stroke(thread)
      .circle(-9, -38, 11)
      .fill(0x86c5e0)
      .stroke(line)
      .circle(-9, -38, 5.5)
      .fill(0xffb6c6)
      // A button for an eye, a pompom for a nose.
      .circle(-27, -19, 4.2)
      .fill(0x24364a)
      .circle(-28.3, -20.4, 1.3)
      .fill(0xffffff)
      .circle(-46, -13, 5)
      .fill(0xff8fa6)
      .stroke({ ...line, width: 2.2 })
  );
}

/**
 * Nix: the pounce foxes hunt with, practiced on a toy. It listens, springs
 * up, turns over at the top and dives nose first into a squeaky mouse.
 */
export function toyPounce(pet: PetHandle): Activity {
  const s = pet.scale;
  const area = pet.screens.areaAt(pet.x);
  const top = Math.min(300 * s, Math.max(90, pet.ground - area.y - pet.character.height * s - 60));
  const home = pet.x;
  // The toy lies on the side with more room.
  const side = home < area.x + area.width / 2 ? 1 : -1;
  const spot = home + side * 120 * s;
  /** Upside down, its ears reach lower than its feet did: this keeps their tips on the floor. */
  const onEars = 27 * s;
  const toy = drawToyMouse();
  /** Puts the toy somewhere, `squash` flatter than it is. */
  const place = (x: number, up: number, squash = 0, size = 1, turn = 0): void => {
    if (toy.destroyed) return;
    toy.position.set(x, pet.ground - up);
    toy.scale.set(-side * size * s * (1 + squash * 0.35), size * s * (1 - squash));
    toy.rotation = turn;
  };
  const squeak = (): void => {
    sounds.play("boing");
    pet.effects.sparkles({ x: spot, y: pet.ground - 30 * s }, 6, 46 * s, [0xffd76a, 0x86c5e0, 0xffffff]);
  };
  return new Sequence(
    [
      {
        // The toy drops in. Did it just move?
        ms: 2000,
        enter: () => {
          pet.effects.thing(toy, { x: spot, y: pet.ground }, { lifeMs: 30_000, fade: "none", front: true });
          place(spot, 170 * s);
          pet.say(pick(["Shh... that toy just moved.", "Don't move. The mouse is looking at us."]), 1900);
          pet.react({ eyes: "wide", mouth: "flat", brows: "raised" }, 2000);
        },
        tick: (t) => {
          const fall = Math.min(1, t * 5);
          const landed = Math.min(1, Math.max(0, t * 5 - 1));
          const twitch = t > 0.6 && t < 0.75 ? Math.sin((t - 0.6) * Math.PI * 40) * 0.05 : 0;
          place(spot, (1 - fall * fall) * 170 * s, Math.sin(landed * Math.PI) * 0.3, 1, twitch);
          pet.pose.lean = side * 0.12 * ease(Math.min(1, t * 2)) + Math.sin(t * Math.PI * 3) * 0.05 * (1 - t);
        },
      },
      {
        // Crouches, and the tail end wiggles.
        ms: 750,
        enter: () => pet.react({ eyes: "normal", mouth: "smirk", brows: "focused" }, 750),
        tick: (t) => {
          pet.pose.lean = Math.sin(t * Math.PI * 10) * 0.035;
          pet.pose.scaleY = 1 - ease(Math.min(1, t * 1.5)) * 0.26;
          pet.pose.scaleX = 1 + ease(Math.min(1, t * 1.5)) * 0.14;
        },
      },
      {
        ms: 620,
        enter: () => {
          sounds.play("boing");
          pet.pose.lean = 0;
          pet.effects.dust({ x: pet.x, y: pet.ground }, 0, -1, 6, 30 * s);
          pet.react({ eyes: "wide", mouth: "grin", brows: "focused" }, 620);
        },
        tick: (t) => {
          pet.setX(home + (spot - home) * t);
          pet.pose.hover = easeOut(t) * top;
          pet.pose.scaleY = 1 + (1 - t) * 0.16;
          pet.pose.scaleX = 1 - (1 - t) * 0.1;
        },
      },
      {
        // Hangs in the air while it turns over, nose down.
        ms: 340,
        tick: (t) => {
          pet.pose.hover = top + Math.sin(t * Math.PI) * 12 * s;
          pet.pose.spin = ease(t) * Math.PI;
        },
      },
      {
        ms: 380,
        enter: () => {
          sounds.play("whoosh");
          pet.react({ eyes: "squeeze", mouth: "flat", brows: "focused" }, 380);
        },
        tick: (t) => {
          pet.pose.hover = onEars + (top - onEars) * (1 - easeIn(t));
          pet.pose.scaleY = 1 + Math.sin(t * Math.PI) * 0.12;
        },
      },
      {
        // Nose in the toy, paws in the air.
        ms: 2100,
        enter: () => {
          squeak();
          pet.pose.hover = onEars;
          pet.pose.headroom = 90 * s; // Its tails are up there.
          pet.pose.scaleX = 1;
          pet.effects.dust({ x: pet.x, y: pet.ground }, 0, -1, 10, 50 * s);
          pet.effects.ring({ x: pet.x, y: pet.ground - 2 }, 0xffd76a, 110 * s, 450, 4, 0.22);
          pet.say(pick(["Mmmf! Mmf mmf!", "*muffled fox noises*"]), 1700);
        },
        tick: (t) => {
          pet.pose.scaleY = 1 - Math.sin(Math.min(1, t * 6) * Math.PI) * 0.16;
          // Kicks, rests, and kicks again.
          const effort = Math.max(0, Math.sin(t * Math.PI * 4));
          const kick = Math.sin(t * Math.PI * 26) * effort;
          pet.pose.spin = Math.PI + kick * 0.1;
          place(spot, 0, 0.12 + Math.abs(kick) * 0.14 + Math.sin(Math.min(1, t * 6) * Math.PI) * 0.3, 1, kick * 0.05);
        },
      },
      {
        // Flips back onto its feet, and the toy comes along.
        ms: 620,
        enter: () => {
          squeak();
          pet.react({ eyes: "happy", mouth: "laugh", brows: "none" }, 620);
        },
        tick: (t) => {
          pet.pose.scaleY = 1;
          pet.pose.spin = (1 + ease(t)) * Math.PI;
          pet.pose.hover = onEars * (1 - t) + Math.sin(t * Math.PI) * 90 * s;
          place(spot, 34 * s * t + Math.sin(t * Math.PI) * 120 * s, 0, 1 - 0.4 * t, side * t * Math.PI * 2);
        },
      },
      {
        // Shakes it, held in its mouth.
        ms: 2200,
        enter: () => {
          pet.pose.spin = 0;
          pet.pose.hover = 0;
          pet.pose.headroom = 0;
          squeak();
          pet.effects.dust({ x: pet.x, y: pet.ground }, 0, -1, 8, 30 * s);
          pet.react({ eyes: "happy", mouth: "cat", brows: "none" }, 2200);
          pet.say(pick(["Got it! The mouse never stood a chance. 🧸", "Mine! Best toy in the whole forest. 🧸"]), 2400);
        },
        tick: (t) => {
          pet.pose.scaleY = 1 - Math.sin(Math.min(1, t * 5) * Math.PI) * 0.2;
          const shake = t < 0.6 ? Math.sin(t * Math.PI * 20) : 0;
          pet.pose.lean = shake * 0.06;
          const gone = ease(Math.max(0, t * 8 - 7));
          place(spot + shake * 5 * s, 34 * s * pet.pose.scaleY, 0, 0.6 * (1 - gone), shake * 0.22);
        },
      },
    ],
    () => pet.effects.remove(toy),
  );
}

// --- Happy dance (level 25) ------------------------------------------------------

export function happyDance(pet: PetHandle): Activity {
  const color = pet.character.color;
  const notes = every(260, () => pet.effects.note(pet.headTop()));
  return new Sequence([
    {
      ms: 3200,
      enter: () => {
        pet.react({ eyes: "happy", mouth: "laugh", brows: "none", blush: true }, 3200);
        pet.say(pick(["Dance break! 💃", "♪ Nobody's watching ♪", "Can't stop, won't stop!"]), 1800);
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

/** A little celebration when the pet levels up. */
export function levelUpBurst(pet: PetHandle, level: number): void {
  const head = pet.headTop();
  pet.effects.ring(head, 0xffd166, 50, 500, 3);
  pet.effects.sparkles(head, 16, 30, [0xffd166, 0xffffff, pet.character.color]);
  banner(pet, `${L("LEVEL", "NÍVEL")} ${level}!`, { x: head.x, y: head.y - 40 }, 0xffd166, 1800, 22);
}
