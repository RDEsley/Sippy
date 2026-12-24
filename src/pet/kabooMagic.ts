/**
 * Kaboo's magic: the grand explosion, and what she does with the rest of her
 * day (explosions, mostly, but also a cat and a broom).
 */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { L } from "../shared/i18n";
import { clamp, pick, randomBetween } from "../shared/math";
import { ease, every, NEUTRAL_POSE, Sequence, type Activity, type PetHandle } from "./hobbies";
import { caption, easeIn, easeOut, glow, overshoot, part, Props, skyBolt, stageFor, TAU } from "./showKit";
import { callBack, followAround } from "./companion";
import { sounds } from "./sounds";
import { castCircle } from "./spellCircle";

const EMBER = [0xff5a3c, 0xff9a3c, 0xffd36b, 0xffffff] as const;
const FIRE = [0xff4d3a, 0xff8a3c, 0xffc14d] as const;
const INK = 0x2a1420;
/** How high Kaboo's middle is when she lies on the floor, out of mana, at scale 1. */
const FAINT_HEIGHT = 22;

const wandTip = (pet: PetHandle): Point => pet.toGlobal(pet.character.wand ?? { x: 0, y: -100 });

/** A colour along a list of them, blended: 0 is the first, 1 the last. */
function blend(colors: readonly number[], t: number): number {
  const at = clamp(t, 0, 1) * (colors.length - 1);
  const i = Math.min(colors.length - 2, Math.floor(at));
  const k = at - i;
  const mix = (shift: number): number => {
    const a = (colors[i] >> shift) & 0xff;
    const b = (colors[i + 1] >> shift) & 0xff;
    return Math.round(a + (b - a) * k) << shift;
  };
  return mix(16) | mix(8) | mix(0);
}

/** A lumpy ball of smoke, bright on top, ready to be tinted. */
function smoke(r: number): Graphics {
  const g = new Graphics();
  const lobes = 7;
  const turn = Math.random() * TAU;
  const lumps = Array.from({ length: lobes }, (_, i) => {
    const a = turn + (i / lobes) * TAU;
    return { x: Math.cos(a) * r * 0.62, y: Math.sin(a) * r * 0.56, size: r * randomBetween(0.38, 0.52) };
  });
  for (const [k, dx, dy, color] of [
    [1, 0, 0, 0xb3a4a6],
    [0.86, -0.08, -0.12, 0xdcd1cf],
    [0.6, -0.18, -0.26, 0xffffff],
  ] as const) {
    g.circle(r * dx, r * dy, r * 0.72 * k);
    for (const { x, y, size } of lumps) g.circle((x + r * dx) * k + r * dx, (y + r * dy) * k + r * dy, size * k);
    g.fill(color);
  }
  return g;
}

/**
 * The cloud itself: a pillar of white light, a boiling dome, shockwaves in the
 * air and on the ground, rocks on fire, and a mushroom that rises, rolls and
 * cools from white to ash.
 */
function cataclysm(pet: PetHandle, at: Point, stage: ReturnType<typeof stageFor>): void {
  const fx = pet.effects;
  const u = stage.unit;
  const tall = clamp(stage.height * 0.66, 320, 900);
  const heat = [0xffffff, 0xfff0b8, 0xffc04d, 0xff7a33, 0xd9442f, 0x8c4a48, 0x7a6f78, 0x85858f] as const;
  fx.flash(900, 0xfff6e4, 0.95);
  fx.shake(20, 2600);
  sounds.play("bigBoom");

  // The pillar: everything goes up at once.
  const pillar = new Graphics();
  for (const [w, color, alpha] of [
    [150, 0xff7a33, 0.2],
    [96, 0xffc04d, 0.4],
    [52, 0xfff0b8, 0.85],
    [22, 0xffffff, 1],
  ] as const)
    pillar.poly([-w * 0.5, 0, -w * 0.26, -stage.height, w * 0.26, -stage.height, w * 0.5, 0]).fill({ color, alpha });
  fx.thing(pillar, at, {
    lifeMs: 1100,
    fade: "none",
    tick: (p) => {
      const t = 1 - p.lifeMs / p.maxLifeMs;
      pillar.scale.set(u * (0.4 + easeOut(t * 3) * 1.5) * (1 - easeIn(t)), 1);
      pillar.alpha = 1 - easeIn(t);
    },
  });

  // Rays of light through the smoke.
  const rays = new Graphics();
  for (let i = 0; i < 16; i++) {
    const a = Math.PI + (i / 15) * Math.PI + randomBetween(-0.05, 0.05);
    const wide = randomBetween(0.02, 0.06);
    const far = stage.width * 1.4;
    rays
      .poly([
        0,
        0,
        Math.cos(a - wide) * far,
        Math.sin(a - wide) * far,
        Math.cos(a + wide) * far,
        Math.sin(a + wide) * far,
      ])
      .fill({ color: 0xffdf9a, alpha: 0.1 });
  }
  fx.thing(rays, at, {
    lifeMs: 2200,
    fade: "none",
    tick: (p) => {
      const t = 1 - p.lifeMs / p.maxLifeMs;
      rays.scale.set(easeOut(t * 2));
      rays.rotation = Math.sin(t * 3) * 0.03;
      rays.alpha = 1 - t;
    },
  });

  // The shock: a bubble of air, then rings along the ground.
  const bubble = new Graphics()
    .arc(0, 0, 100, Math.PI, TAU)
    .closePath()
    .fill({ color: 0xffffff, alpha: 0.1 })
    .arc(0, 0, 100, Math.PI, TAU)
    .stroke({ width: 3, color: 0xffffff, alpha: 0.9 });
  fx.thing(bubble, at, {
    lifeMs: 900,
    fade: "linear",
    tick: (p) => bubble.scale.set(0.3 + easeOut(1 - p.lifeMs / p.maxLifeMs) * (stage.width / 170)),
  });
  [0, 160, 420].forEach((delay, i) => {
    const wave = new Graphics()
      .ellipse(0, 0, 100, 13)
      .stroke({ width: 12, color: 0xff9a3c, alpha: 0.35 })
      .ellipse(0, 0, 100, 13)
      .stroke({ width: 4, color: i ? 0xffe08a : 0xffffff, alpha: 0.95 });
    wave.alpha = 0;
    fx.thing(wave, at, {
      lifeMs: 1500 + delay,
      fade: "none",
      tick: (p) => {
        const age = p.maxLifeMs - p.lifeMs - delay;
        if (age < 0) return;
        const t = age / 1500;
        wave.scale.set(1 + easeOut(t) * (stage.width / 130), 1 + easeOut(t) * 2.6);
        wave.alpha = 1 - t;
      },
    });
  });

  // The dome, boiling: every layer has its own lumps, white at the heart.
  (
    [
      [128, 0xc93426, 0.9],
      [106, 0xf0622b, 1],
      [82, 0xffa03a, 1],
      [56, 0xffd977, 1],
      [30, 0xffffff, 1],
    ] as const
  ).forEach(([r, color, alpha], layer) => {
    const dome = new Graphics().circle(0, 0, r * 0.86);
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * TAU + layer;
      dome.circle(Math.cos(a) * r * 0.76, Math.sin(a) * r * 0.76, r * randomBetween(0.24, 0.36));
    }
    dome.fill({ color, alpha });
    dome.scale.set(0);
    fx.thing(
      dome,
      { x: at.x, y: at.y - 24 * u },
      {
        lifeMs: 1700,
        fade: "none",
        tick: (p) => {
          const t = 1 - p.lifeMs / p.maxLifeMs;
          dome.scale.set(u * (0.2 + easeOut(t * 1.7) * (1.75 - layer * 0.05)) * (1 + Math.sin(t * 40 + layer) * 0.012));
          dome.rotation = (layer % 2 ? 1 : -1) * t * 0.5;
          // It burns out from the middle.
          dome.alpha = 1 - part(t, 0.34 + (4 - layer) * 0.07, 0.72 + (4 - layer) * 0.07);
        },
      },
    );
  });

  // Smoke that knows where it's going: every puff cools at its own pace.
  const puff = (
    where: (t: number) => Point,
    r: number,
    delay: number,
    lifeMs: number,
    cooling: number,
    grow = 0.9,
  ): void => {
    const cloud = smoke(r * u);
    cloud.alpha = 0;
    const turn = randomBetween(-0.4, 0.4);
    fx.thing(cloud, at, {
      lifeMs: lifeMs + delay,
      fade: "none",
      tick: (p) => {
        const age = p.maxLifeMs - p.lifeMs - delay;
        if (age < 0) return;
        const t = Math.min(1, age / lifeMs);
        const to = where(t);
        cloud.position.set(at.x + to.x, at.y + to.y);
        cloud.scale.set(0.4 + easeOut(t * 1.4) * grow);
        cloud.rotation = turn * t;
        cloud.tint = blend(heat, t * cooling);
        cloud.alpha = Math.min(0.97, age / 130) * Math.min(1, p.lifeMs / 900);
      },
    });
  };
  // The stem, twisting on its way up.
  for (let i = 0; i < 40; i++) {
    // In no particular order, so it reads as one column and not as a stack.
    const k = ((i * 17) % 40) / 39;
    const phase = i * 2.4;
    puff(
      (t) => ({
        x: Math.sin(phase + t * 2.2) * (30 - k * 12 + (1 - k) ** 4 * 34) * u,
        y: -k * tall * 0.8 * easeOut(0.35 + t * 1.2) - 26 * t * u,
      }),
      42 - k * 10 + randomBetween(-8, 8),
      k * 560,
      4300,
      1.2,
    );
  }
  // The cap: a doughnut of smoke that rolls outwards and under itself.
  const capY = -tall * 0.84;
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * TAU;
    const roll = randomBetween(0, TAU);
    const depth = Math.sin(a);
    puff(
      (t) => {
        const out = (90 + easeOut(t) * 96) * u;
        const spin = roll + t * 3.4;
        return {
          x: Math.cos(a) * (out + Math.cos(spin) * 34 * u),
          y: capY * easeOut(0.3 + t * 1.3) + depth * 34 * u + Math.sin(spin) * 32 * u - t * 40 * u,
        };
      },
      randomBetween(42, 58),
      330 + i * 9,
      4500,
      0.92 + (depth < 0 ? 0.14 : 0),
    );
  }
  for (let i = 0; i < 14; i++) {
    const x = randomBetween(-96, 96);
    const lift = Math.sqrt(1 - (x / 110) ** 2) * 62;
    puff(
      (t) => ({ x: x * (1 + t * 0.5) * u, y: capY * easeOut(0.3 + t * 1.3) - (lift + t * 60) * u }),
      randomBetween(48, 62),
      380 + i * 12,
      4500,
      0.86,
    );
  }
  // A collar of cloud where the air got squeezed out.
  for (const [k, wide, delay] of [
    [0.44, 74, 640],
    [0.62, 100, 820],
  ])
    for (let i = 0; i < 24; i++) {
      const a = (((i * 7) % 24) / 24) * TAU;
      puff(
        (t) => ({
          x: Math.cos(a) * wide * u * (0.5 + easeOut(t) * 0.9),
          y: -tall * k + Math.sin(a) * 13 * u - t * 20 * u,
        }),
        randomBetween(14, 21),
        delay + i * 4,
        2700,
        1.3,
      );
    }
  // The skirt of dust, racing outwards.
  for (let i = 0; i < 30; i++) {
    const side = i % 2 ? 1 : -1;
    const far = randomBetween(120, 460);
    puff(
      (t) => ({ x: side * far * easeOut(t) * u, y: -10 * u - t * 16 * u }),
      randomBetween(20, 36),
      i * 9,
      2800,
      1.35,
    );
  }

  // Rocks, each one on fire and trailing smoke.
  for (let i = 0; i < 16; i++) {
    const size = randomBetween(5, 12) * u;
    const rock = new Graphics()
      .circle(0, 0, size * 1.9)
      .fill({ color: 0xff8a33, alpha: 0.35 })
      .poly([
        -size,
        -size * 0.3,
        -size * 0.3,
        -size,
        size * 0.8,
        -size * 0.6,
        size,
        size * 0.4,
        0,
        size,
        -size * 0.8,
        size * 0.6,
      ])
      .fill(0x5b3a38)
      .stroke({ width: 2, color: 0xffb347 });
    fx.thing(rock, at, {
      vx: randomBetween(-0.75, 0.75) * u,
      vy: randomBetween(-1.35, -0.7) * u,
      gravity: 0.0013,
      spin: randomBetween(-0.012, 0.012),
      lifeMs: randomBetween(1500, 2200),
      fade: "end",
      tick: (p) => {
        if (Math.random() < 0.3) fx.sparkles({ x: p.view.x, y: p.view.y }, 1, 4, EMBER);
      },
    });
  }
  // Embers, coming down for a long time.
  for (let i = 0; i < 110; i++) {
    const spark = new Graphics().circle(0, 0, randomBetween(1.4, 3.6) * u).fill(pick([0xffb347, 0xff7b3d, 0xffe08a]));
    const phase = randomBetween(0, TAU);
    fx.thing(
      spark,
      { x: at.x + randomBetween(-0.36, 0.36) * stage.width, y: at.y - randomBetween(0.1, 1.05) * tall },
      {
        vy: randomBetween(-0.05, 0.03),
        gravity: 0.00007,
        lifeMs: randomBetween(2400, 5200),
        tick: (p) => (spark.x += Math.sin(p.lifeMs / 240 + phase) * 0.4),
      },
    );
  }
}

/** What's left of the ground: a glowing crack in the floor, cooling down. */
function crater(u: number): Graphics {
  const g = new Graphics()
    .ellipse(0, 0, 170 * u, 17 * u)
    .fill({ color: 0xff7a33, alpha: 0.25 })
    .ellipse(0, 0, 128 * u, 11 * u)
    .fill({ color: 0x3a1a1c, alpha: 0.85 })
    .ellipse(0, 1, 92 * u, 6 * u)
    .fill(0xff7a33)
    .ellipse(0, 1.5, 54 * u, 3.4 * u)
    .fill(0xffe39a);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.2;
    const x = Math.cos(a) * 118 * u;
    const y = Math.sin(a) * 9 * u;
    g.moveTo(x, y)
      .lineTo(x * 1.28, y * 1.9 - 2)
      .lineTo(x * 1.55, y * 2 + 1);
  }
  return g.stroke({ width: 3, color: 0xffa04d, alpha: 0.9, join: "round" });
}

/** A lid of storm clouds with a hole of fire in the middle, turning. */
function vortex(u: number): { view: Container; turn(ms: number): void } {
  const view = new Container();
  const squash = new Container();
  squash.scale.y = 0.24;
  const arms: Graphics[] = [];
  for (const [radius, color, alpha, count] of [
    [330, 0x3a1420, 0.75, 13],
    [240, 0x7a2430, 0.75, 11],
    [150, 0xe0502f, 0.7, 9],
    [84, 0xffb347, 0.85, 7],
  ] as const) {
    const arm = new Graphics();
    // Torn, overlapping clouds, dragged out along the way they turn.
    for (let i = 0; i < count * 3; i++) {
      const a = (i / (count * 3)) * TAU;
      const r = radius * randomBetween(0.72, 1.16) * u;
      const long = radius * randomBetween(0.16, 0.34) * u;
      for (let k = 0; k < 4; k++) {
        const b = a + k * 0.13;
        const out = r * (1 - k * 0.07);
        arm.circle(Math.cos(b) * out, Math.sin(b) * out, long * (1 - k * 0.2));
      }
    }
    arm.fill({ color, alpha });
    arms.push(arm);
    squash.addChild(arm);
  }
  squash.addChild(new Graphics().circle(0, 0, 60 * u).fill(0xfff0b8));
  view.addChild(squash);
  return { view, turn: (ms) => arms.forEach((arm, i) => (arm.rotation += ms * 0.0004 * (i + 1))) };
}

/**
 * The grand explosion. The sky turns red and starts to spin while she chants,
 * circles open one over another all the way up, a star falls through every one
 * of them... and for a moment there is no light and no sound at all.
 */
export function grandExplosion(pet: PetHandle): Activity {
  const stage = stageFor(pet);
  const props = new Props(pet);
  const u = stage.unit;
  const sizes = [120, 78, 150, 100, 185, 130, 225, 165, 290];
  const timings = { chant: 4600, circles: 7200, fall: 950, hush: 420 };
  const veil = new Graphics().rect(0, 0, stage.width, stage.height).fill(0x1c0610);
  const dark = new Graphics().rect(0, 0, stage.width, stage.height).fill(0x050205);
  const sky = vortex(u);
  const column = new Graphics();
  const scar = crater(u);
  const stack: Point[] = [];
  let facing: 1 | -1 = 1;
  let target: Point = { x: pet.x, y: pet.ground };
  let opened = 0;
  let spoken = 0;
  /** Her lines come one after another, all the way to the last circle. */
  const recite = (upTo: number): void => {
    if (spoken >= upTo) return;
    pet.say(chant[spoken], 2350);
    spoken += 1;
  };
  const chant = [
    L("Crimson flame, sleeping under the earth...", "Chama carmesim, adormecida sob a terra..."),
    L("...you who fear no night and obey no king...", "...você que não teme a noite nem obedece a rei algum..."),
    L("...rise! Climb through the nine gates...", "...erga-se! Suba pelos nove portões..."),
    L("...gather every spark the world has forgotten...", "...junte cada faísca que o mundo esqueceu..."),
    L("...and bloom into the greatest fire of all!", "...e floresça no maior fogo de todos!"),
  ];
  const swirl = every(55, () => {
    const a = Math.random() * TAU;
    pet.effects.sparkles(pet.toGlobal({ x: Math.cos(a) * 54, y: -54 + Math.sin(a) * 30 }), 1, 4, EMBER);
    pet.effects.charge(wandTip(pet), 80);
    // Embers float up from the whole floor.
    const spark = new Graphics().circle(0, 0, randomBetween(1.5, 3.4) * u).fill(pick(EMBER));
    pet.effects.thing(
      spark,
      { x: randomBetween(stage.left, stage.right), y: stage.floor },
      { vy: randomBetween(-0.28, -0.12), lifeMs: 1800, fade: "end" },
    );
  });
  const storm = every(620, () => {
    if (Math.random() < 0.65)
      skyBolt(
        pet,
        { x: target.x + randomBetween(-230, 230) * u, y: stage.top + 70 * u },
        { x: target.x + randomBetween(-330, 330) * u, y: stage.top + stage.height * randomBetween(0.35, 0.6) },
        2.6,
        0xff5a3c,
        0xfff0d0,
      );
  });
  const drawColumn = (top: number, wide: number): void => {
    column.clear();
    for (const [w, color, alpha] of [
      [70, 0xff5a3c, 0.16],
      [32, 0xffb347, 0.34],
      [10, 0xfff1c9, 0.8],
    ] as const)
      column.rect((-w * wide * u) / 2, top - target.y, w * wide * u, target.y - top).fill({ color, alpha });
  };

  return new Sequence(
    [
      {
        // Staff up. The sky takes the hint.
        ms: timings.chant,
        enter: () => {
          const away = pet.x < stage.middle ? 1 : -1;
          const cursor = pet.cursor;
          const x =
            cursor && Math.abs(cursor.x - pet.x) > 300 * u ? cursor.x : pet.x + away * randomBetween(430, 600) * u;
          target = { x: clamp(x, stage.left + 260 * u, stage.right - 260 * u), y: pet.ground };
          facing = target.x >= pet.x ? 1 : -1;
          pet.pose.scaleX = facing;
          veil.alpha = 0;
          props.add(veil, { x: stage.left, y: stage.top });
          sky.view.scale.set(0);
          props.add(sky.view, { x: target.x, y: stage.top + 66 * u });
          castCircle(
            pet,
            { x: pet.x, y: pet.ground - 2 },
            92 * pet.scale,
            0xff6a3c,
            timings.chant + timings.circles + timings.fall,
            {
              flatten: 0.25,
            },
          );
          pet.react({ eyes: "closed", mouth: "flat", brows: "focused" }, timings.chant);
          recite(1);
          sounds.play("whoosh");
        },
        tick: (t, deltaMs) => {
          swirl(t, deltaMs);
          if (t > 0.5) recite(2);
          sky.turn(deltaMs);
          veil.alpha = 0.56 * ease(t);
          sky.view.scale.set(easeOut(t));
          pet.pose.lean = -0.07 * facing * ease(t);
          if (Math.random() < 0.25)
            pet.effects.wind({ x: pet.x, y: pet.ground - 70 * pet.scale }, facing * -0.3, -0.4, 40);
        },
      },
      {
        // The circles, one over another, up into the hole in the sky.
        ms: timings.circles,
        enter: () => {
          pet.react({ eyes: "wide", mouth: "grin", brows: "focused" }, timings.circles + 1000);
          recite(3);
          const top = stage.top + 96 * u;
          const bottom = target.y - 46 * u;
          column.alpha = 0;
          props.add(column, target);
          sizes.forEach((_, i) => stack.push({ x: target.x, y: bottom - ((bottom - top) * i) / (sizes.length - 1) }));
          castCircle(pet, { x: target.x, y: target.y - 3 }, 250 * u, 0xff5a3c, timings.circles + timings.fall, {
            flatten: 0.13,
            spin: 0.0009,
          });
        },
        tick: (t, deltaMs) => {
          swirl(t, deltaMs);
          storm(t, deltaMs);
          if (t > 0.34) recite(4);
          if (t > 0.67) recite(5);
          sky.turn(deltaMs * (1 + t * 3));
          pet.pose.lean = -0.07 * facing - 0.03 * facing * Math.sin(t * Math.PI * 10);
          pet.pose.hover = 14 * pet.scale * ease(t);
          const shown = Math.min(sizes.length, Math.floor(t * (sizes.length + 0.8)));
          for (; opened < shown; opened++) {
            const i = opened;
            const left = timings.circles * (1 - t) + timings.fall + 200;
            castCircle(pet, stack[i], sizes[i] * u, FIRE[i % 3], left, {
              flatten: 0.25,
              spin: (i % 2 ? 1 : -1) * (0.0014 + i * 0.0003),
            });
            // A plain, wider ring around it, turning the other way.
            castCircle(pet, stack[i], sizes[i] * 0.55 * u, 0xffe39a, left, {
              flatten: 0.25,
              spin: i % 2 ? -0.004 : 0.004,
            });
            pet.effects.ring(stack[i], FIRE[(i + 1) % 3], sizes[i] * 1.5 * u, 480, 4, 0.25);
            pet.effects.sparkles(stack[i], 10, sizes[i] * 0.7 * u, EMBER);
            sounds.play("sparkle");
          }
          column.alpha = Math.min(0.75, t * 1.2);
          drawColumn(shown ? stack[shown - 1].y : target.y, 0.8 + Math.sin(t * 60) * 0.08);
        },
      },
      {
        // A star falls through every circle.
        ms: timings.fall,
        enter: () => {
          pet.react({ eyes: "sparkle", mouth: "shout", brows: "focused" }, 1500);
          pet.say("KA-BOOOOM!!! 💥", 2600);
          const from = stack[stack.length - 1];
          const star = new Container();
          const tail = new Graphics()
            .poly([-20 * u, 0, 0, -330 * u, 20 * u, 0])
            .fill({ color: 0xff9a3c, alpha: 0.45 })
            .poly([-10 * u, 0, 0, -220 * u, 10 * u, 0])
            .fill({ color: 0xfff0b8, alpha: 0.9 });
          star.addChild(tail, glow(64 * u, 0xffb347));
          let passed = stack.length - 1;
          pet.effects.thing(star, from, {
            lifeMs: timings.fall,
            fade: "none",
            tick: (p) => {
              const t = easeIn(1 - p.lifeMs / p.maxLifeMs);
              star.y = from.y + (target.y - 20 * u - from.y) * t;
              while (passed >= 0 && star.y >= stack[passed].y) {
                pet.effects.ring(stack[passed], 0xffffff, sizes[passed] * 1.7 * u, 420, 6, 0.25);
                passed -= 1;
              }
            },
          });
        },
        tick: (t, deltaMs) => {
          sky.turn(deltaMs * 5);
          pet.pose.lean = facing * 0.12 * ease(t);
          column.alpha = 0.75;
          drawColumn(stack[stack.length - 1].y, 0.8 + t * 0.8);
        },
      },
      {
        // No light. No sound. One dot.
        ms: timings.hush,
        enter: () => {
          props.remove(column);
          props.remove(sky.view);
          dark.alpha = 0.86;
          props.add(dark, { x: stage.left, y: stage.top });
          pet.pose.lean = 0;
          pet.react({ eyes: "star", mouth: "grin", brows: "none" }, 600);
          const dot = glow(30 * u, 0xffe39a);
          pet.effects.thing(
            dot,
            { x: target.x, y: target.y - 20 * u },
            {
              lifeMs: timings.hush,
              fade: "none",
              tick: (p) => dot.scale.set(0.15 + (p.lifeMs / p.maxLifeMs) * 1.2),
            },
          );
        },
      },
      {
        ms: 5200,
        enter: () => {
          props.remove(dark);
          scar.alpha = 0;
          props.add(scar, { x: target.x, y: target.y + 1 });
          cataclysm(pet, target, stage);
          const cursor = pet.cursor;
          if (cursor) {
            const dx = cursor.x - target.x;
            const dy = cursor.y - target.y;
            const distance = Math.hypot(dx, dy) || 1;
            if (distance < 800 * u) pet.pushCursor((dx / distance) * 280, (dy / distance) * 180 - 80);
          }
          pet.react({ eyes: "star", mouth: "laugh", brows: "none" }, 5200);
        },
        tick: (t) => {
          veil.alpha = 0.56 * (1 - ease(part(t, 0.45, 1)));
          scar.alpha = part(t, 0.12, 0.3);
          // The blast wind pushes her back, and she loves every second of it.
          const wind = 1 - easeOut(part(t, 0, 0.45));
          pet.pose.hover = 14 * pet.scale * (1 - ease(part(t, 0, 0.3)));
          pet.pose.lean = -facing * (0.22 * wind) + Math.sin(t * 70) * 0.03 * wind;
          if (t < 0.4 && Math.random() < 0.6)
            pet.effects.wind({ x: pet.x, y: pet.ground - 60 * pet.scale }, -facing * 1.1, -0.1, 70);
        },
      },
      {
        // Out of mana. Flat on her face.
        ms: 2600,
        enter: () => {
          pet.effects.dust({ x: pet.x + facing * 40, y: pet.ground }, 0, -1, 8);
          sounds.play("thud");
          pet.react({ eyes: "dizzy", mouth: "wavy", brows: "none", sweat: true }, 2600);
          pet.say(
            pick(["Out of mana... can't... move... 🫠", "Worth it. Totally worth it.", "Someone... carry me home..."]),
            2600,
          );
        },
        tick: (t) => {
          const down = easeOut(Math.min(1, t * 3.5));
          pet.pose.lean = facing * 1.45 * down;
          pet.pose.hover = FAINT_HEIGHT * pet.scale * down;
          pet.pose.scaleY = 1 - 0.06 * Math.min(1, t * 3.5);
          scar.alpha = 1 - 0.5 * t;
        },
      },
      {
        ms: 1900,
        enter: () => {
          pet.react({ eyes: "happy", mouth: "laugh", brows: "none", blush: true }, 1900);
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
          const down = 1 - easeOut(Math.min(1, t * 2));
          pet.pose.lean = facing * 1.45 * down;
          pet.pose.hover = FAINT_HEIGHT * pet.scale * down;
          pet.pose.scaleY = 0.94 + 0.06 * t;
          scar.alpha = 0.5 * (1 - t);
        },
      },
    ],
    () => {
      props.clear();
      Object.assign(pet.pose, NEUTRAL_POSE);
    },
  );
}

// --- The daily castle ---------------------------------------------------------------

/** An abandoned castle, small enough for a desktop. Probably abandoned. */
function castle(): { view: Container; flag: Graphics } {
  const line = { width: 2.6, color: 0x39344a, join: "round" } as const;
  const wall = 0x9c98ad;
  const roof = 0x5a4f7c;
  const g = new Graphics();
  const tower = (x: number, w: number, h: number): void => {
    g.rect(x - w / 2, -h, w, h)
      .fill(wall)
      .stroke(line);
    g.poly([x - w * 0.72, -h, x, -h - w * 1.25, x + w * 0.72, -h])
      .fill(roof)
      .stroke(line);
    g.roundRect(x - 4, -h + 14, 8, 14, 4)
      .fill(0xffd98a)
      .stroke({ width: 2, color: 0x39344a });
  };
  tower(-46, 26, 74);
  tower(46, 26, 66);
  tower(0, 34, 108);
  g.rect(-58, -46, 116, 46).fill(0xb1adc0).stroke(line);
  for (let x = -58; x < 58; x += 20) g.rect(x, -55, 12, 10);
  g.fill(0xb1adc0).stroke(line);
  g.moveTo(-13, 0).lineTo(-13, -20).arc(0, -20, 13, Math.PI, TAU).lineTo(13, 0).closePath().fill(0x4a3040).stroke(line);
  for (const [x, y] of [
    [-40, -30],
    [-28, -12],
    [30, -32],
    [42, -14],
  ])
    g.rect(x, y, 11, 6).fill({ color: 0x827d96, alpha: 0.8 });
  g.moveTo(0, -150).lineTo(0, -180).stroke({ width: 3, color: 0x39344a });
  const flag = new Graphics()
    .moveTo(0, 0)
    .quadraticCurveTo(14, -6, 28, 0)
    .lineTo(28, 16)
    .quadraticCurveTo(14, 10, 0, 16)
    .closePath()
    .fill(0xffffff)
    .stroke(line);
  flag.position.set(0, -180);
  flag.scale.set(0);
  const view = new Container();
  view.addChild(g, flag);
  return { view, flag };
}

/** One explosion a day, same castle. She scores them, and she's a tough judge. */
export function dailyCastle(pet: PetHandle): Activity {
  const stage = stageFor(pet);
  const props = new Props(pet);
  const s = pet.scale * 1.15;
  const side = pet.x < stage.middle ? 1 : -1;
  const at: Point = {
    x: clamp(pet.x + side * 330 * pet.scale, stage.left + 90 * s, stage.right - 90 * s),
    y: stage.floor,
  };
  const { view, flag } = castle();
  const score = pick([78, 85, 92, 96, 110]);
  return new Sequence(
    [
      {
        ms: 1500,
        enter: () => {
          pet.pose.scaleX = side;
          view.scale.set(s, 0.001);
          props.add(view, at);
          sounds.play("rubble");
          pet.effects.dust(at, 0, -1, 10, 70 * s);
          pet.react({ eyes: "sparkle", mouth: "grin", brows: "raised" }, 1500);
          pet.say(pick(["There it is. Today's castle. 🏰", "It's abandoned. I checked. Mostly."]), 2000);
        },
        tick: (t) => view.scale.set(s, Math.max(0.001, s * overshoot(part(t, 0, 0.5)))),
      },
      {
        ms: 1700,
        enter: () => {
          pet.react({ eyes: "closed", mouth: "flat", brows: "focused" }, 900);
          [54, 84, 64].forEach((size, i) =>
            castCircle(pet, { x: at.x, y: at.y - (206 + i * 44) * s }, size * s, FIRE[i], 1900 - i * 100, {
              flatten: 0.26,
              spin: i % 2 ? 0.004 : -0.003,
            }),
          );
        },
        tick: (t, deltaMs) => {
          // Somebody inside has seen the circles, and would like to discuss terms.
          flag.scale.set(overshoot(part(t, 0.35, 0.55)));
          flag.skew.y = Math.sin(t * 30) * 0.16;
          view.x = at.x + Math.sin(t * 60) * 2.4 * t;
          if (Math.random() < deltaMs / 60) pet.effects.charge(wandTip(pet), 60);
          pet.pose.lean = -0.07 * side * ease(t);
        },
      },
      {
        ms: 2300,
        enter: () => {
          props.remove(view);
          const heart = { x: at.x, y: at.y - 60 * s };
          pet.effects.flash(260, 0xfff1d0, 0.45);
          pet.effects.shake(11, 700);
          pet.effects.explosion(heart);
          sounds.play("bigBoom");
          pet.effects.ring(at, 0xffd36b, 240 * s, 700, 7, 0.24);
          for (let i = 0; i < 20; i++) {
            const puff = smoke(randomBetween(17, 32) * s);
            const lifeMs = randomBetween(1300, 2100);
            puff.tint = 0xffffff;
            pet.effects.thing(
              puff,
              { x: at.x + randomBetween(-60, 60) * s, y: at.y - randomBetween(10, 90) * s },
              {
                vx: randomBetween(-0.07, 0.07),
                vy: randomBetween(-0.12, -0.03),
                grow: 0.0004,
                lifeMs,
                fade: "end",
                tick: (p) => (puff.tint = blend([0xfff0b8, 0xff9a3c, 0xb5605a, 0x8a8290], 1 - p.lifeMs / p.maxLifeMs)),
              },
            );
          }
          // Bricks, and one flag, still waving.
          for (let i = 0; i < 22; i++) {
            const brick =
              i === 0
                ? new Graphics().rect(0, 0, 24, 15).fill(0xffffff).stroke({ width: 2, color: 0x39344a })
                : new Graphics()
                    .rect(-7, -4, randomBetween(9, 17), 9)
                    .fill(pick([0x9c98ad, 0xb1adc0, 0x5a4f7c]))
                    .stroke({ width: 2, color: 0x39344a });
            brick.scale.set(s);
            pet.effects.thing(brick, heart, {
              vx: randomBetween(-0.55, 0.55),
              vy: randomBetween(-0.95, -0.35),
              gravity: 0.0014,
              spin: randomBetween(-0.015, 0.015),
              lifeMs: randomBetween(1000, 1700),
              fade: "end",
            });
          }
          pet.react({ eyes: "star", mouth: "laugh", brows: "none" }, 2300);
          pet.say(pick(["EXPLOSION! 💥", "Farewell, noble castle!"]), 1700);
        },
        tick: (t) => (pet.pose.lean = -side * 0.12 * (1 - easeOut(t))),
      },
      {
        ms: 2800,
        enter: () => {
          caption(
            pet,
            L(`Today's explosion: ${score} points`, `Explosão de hoje: ${score} pontos`),
            {
              x: clamp(pet.x + side * 40, stage.left + 200, stage.right - 200),
              y: pet.headTop().y - 128 * pet.scale,
            },
            0xffb347,
            2600,
          );
          sounds.play("chime");
          pet.react({ eyes: "happy", mouth: "grin", brows: "none", blush: true }, 2800);
        },
        tick: (t) => (pet.pose.lean = Math.sin(t * TAU * 1.5) * 0.04),
      },
    ],
    () => {
      props.clear();
      Object.assign(pet.pose, NEUTRAL_POSE);
    },
  );
}

// --- The cat -------------------------------------------------------------------------

/** A black kitten with small wings and very big plans. Its middle is at (0, 0). */
function kitten(): { view: Container; pose(ms: number, flying: boolean): void } {
  const fur = 0x3a3146;
  const line = { width: 2.4, color: 0x1d1626, join: "round", cap: "round" } as const;
  const wing = (): Graphics =>
    new Graphics()
      .moveTo(0, 0)
      .bezierCurveTo(6, -20, 22, -26, 32, -20)
      .quadraticCurveTo(28, -13, 30, -7)
      .quadraticCurveTo(22, -9, 19, -1)
      .quadraticCurveTo(11, -5, 0, 4)
      .closePath()
      .fill(0xb3364a)
      .stroke(line);
  const left = wing();
  const right = wing();
  left.position.set(-7, 0);
  right.position.set(7, 0);
  const tail = new Graphics()
    .moveTo(0, 0)
    .bezierCurveTo(14, 4, 20, -8, 14, -17)
    .stroke({ width: 9, color: 0x1d1626, cap: "round" })
    .moveTo(0, 0)
    .bezierCurveTo(14, 4, 20, -8, 14, -17)
    .stroke({ width: 5, color: fur, cap: "round" });
  tail.position.set(9, 13);
  const body = new Graphics()
    .ellipse(0, 10, 13, 12)
    .fill(fur)
    .stroke(line)
    .ellipse(-6, 21, 5, 3.6)
    .ellipse(6, 21, 5, 3.6)
    .fill(fur)
    .stroke(line)
    .poly([-16, -13, -14, -29, -4, -20])
    .poly([16, -13, 14, -29, 4, -20])
    .fill(fur)
    .stroke(line)
    .poly([-13, -17, -12.4, -24, -7, -19])
    .poly([13, -17, 12.4, -24, 7, -19])
    .fill(0xd96a86)
    .ellipse(0, -9, 18, 14.5)
    .fill(fur)
    .stroke(line)
    // The mark on its forehead. It says it was born with it.
    .poly([
      0, -21, 2, -17.4, 5.4, -17, 2.8, -14.8, 3.6, -11.6, 0, -13.4, -3.6, -11.6, -2.8, -14.8, -5.4, -17, -2, -17.4,
    ])
    .fill(0xffc14d);
  for (const side of [-1, 1])
    body
      .ellipse(side * 7.4, -6.6, 4, 4.8)
      .fill(0xffd84d)
      .ellipse(side * 7.4, -6.4, 2, 4)
      .fill(0x1d1626)
      .circle(side * 7.4 - 1.2, -8.6, 1.2)
      .fill(0xffffff);
  body
    .poly([-1.6, -3, 1.6, -3, 0, -1])
    .fill(0xff9db0)
    .moveTo(-4, 0.6)
    .quadraticCurveTo(-2, 2.6, 0, 0)
    .quadraticCurveTo(2, 2.6, 4, 0.6)
    .stroke({ width: 1.6, color: 0xf6dbe4, cap: "round" });
  const view = new Container();
  view.addChild(tail, left, right, body);
  return {
    view,
    pose: (ms, flying) => {
      const flap = flying ? Math.sin(ms / 105) * 0.6 : 0.5 + Math.sin(ms / 700) * 0.06;
      right.rotation = -flap * 0.8;
      left.scale.x = -1;
      left.rotation = flap * 0.8;
      tail.rotation = Math.sin(ms / 420) * 0.3;
    },
  };
}

/** Her familiar lives in the hat. It comes out when it wants to, shows off, and then goes for a walk with her. */
export function hatFamiliar(pet: PetHandle): Activity {
  callBack(pet.effects);
  const stage = stageFor(pet);
  const props = new Props(pet);
  const { view, pose } = kitten();
  const s = pet.scale * 1.35;
  const side = pet.x < stage.middle ? 1 : -1;
  let clock = 0;
  /** Where it is and how fast it's going: it glides after its target instead of being pinned to it. */
  const at: Point = { x: 0, y: 0 };
  const speed: Point = { x: 0, y: 0 };
  let turn = side;
  const perch = (): Point => {
    const top = pet.headTop();
    return { x: top.x, y: top.y - 14 * s };
  };
  const glide = (to: Point, deltaMs: number, lag: number): void => {
    // A critically damped spring, in small steps: no wobble and no jumps.
    const k = 1 / lag;
    for (let left = Math.min(deltaMs, 100); left > 0; left -= 8) {
      const step = Math.min(8, left);
      speed.x += (k * k * (to.x - at.x) - 2 * k * speed.x) * step;
      speed.y += (k * k * (to.y - at.y) - 2 * k * speed.y) * step;
      at.x += speed.x * step;
      at.y += speed.y * step;
    }
    if (Math.abs(speed.x) > 0.05) turn += (Math.sign(speed.x) - turn) * (1 - Math.exp(-deltaMs / 120));
    view.position.set(at.x, at.y);
    view.rotation = clamp(speed.x * 0.45, -0.28, 0.28);
    view.scale.set(s * (Math.abs(turn) < 0.2 ? 0.2 * (Math.sign(turn) || 1) : turn), s);
  };
  const land = (x: number): Point => ({ x, y: pet.screens.groundAt(x) - 24 * s });
  const spot = clamp(pet.x + side * 82 * pet.scale, stage.left + 40, stage.right - 40);
  let home: Point = { x: 0, y: 0 };
  return new Sequence(
    [
      {
        ms: 1500,
        enter: () => {
          view.scale.set(0);
          // Room for a cat between the hat and what she says.
          pet.pose.headroom = 58 * s;
          home = perch();
          Object.assign(at, home);
          props.add(view, home, { front: true });
          pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, 1500);
          pet.say(pick(["The hat is moving. That's normal.", "Behold! My fearsome familiar!"]), 1900);
          sounds.play("boing");
        },
        tick: (t, deltaMs) => {
          pose((clock += deltaMs), false);
          const out = overshoot(part(t, 0.3, 0.75));
          view.position.set(home.x, home.y + 20 * s * (1 - out));
          view.scale.set(s * out * side, s * out);
          pet.pose.scaleY = 1 - Math.sin(part(t, 0.1, 0.45) * Math.PI * 2) * 0.03;
        },
      },
      {
        // One wide, lazy lap around her, wings beating slowly.
        ms: 5600,
        enter: () => {
          sounds.play("whoosh");
          pet.pose.scaleY = 1;
          pet.react({ eyes: "sparkle", mouth: "laugh", brows: "none" }, 5600);
        },
        tick: (t, deltaMs) => {
          pose((clock += deltaMs), true);
          const run = ease(t) * TAU;
          const wide = Math.sin(Math.min(1, t * 4, (1 - t) * 4) * (Math.PI / 2));
          glide(
            {
              x: clamp(home.x + side * Math.sin(run) * 170 * s * wide, stage.left + 50, stage.right - 50),
              y: home.y + (34 - 34 * Math.cos(run * 2)) * s * wide + Math.sin(clock / 210) * 3 * s,
            },
            deltaMs,
            170,
          );
          if (Math.random() < deltaMs / 70) pet.effects.sparkles({ x: at.x, y: at.y + 14 * s }, 1, 7, EMBER);
        },
      },
      {
        // Its breath weapon. Terrible. About the size of a match.
        ms: 1900,
        enter: () => pet.say(pick(["Show them your terrible fire!", "Now, breathe DESTRUCTION!"]), 1900),
        tick: (t, deltaMs) => {
          pose((clock += deltaMs), t < 0.2);
          turn += (side - turn) * (1 - Math.exp(-deltaMs / 100));
          glide(home, deltaMs, 90);
          const breath = Math.sin(part(t, 0.25, 0.6) * Math.PI) * 0.12;
          view.scale.set(view.scale.x * (1 + breath), view.scale.y * (1 + breath));
          if (t > 0.55 && t < 0.82 && Math.random() < deltaMs / 18) {
            const lick = new Graphics().circle(0, 0, randomBetween(3, 6) * s).fill(pick(EMBER));
            pet.effects.thing(
              lick,
              { x: at.x + side * 20 * s, y: at.y },
              {
                vx: side * randomBetween(0.1, 0.24),
                vy: randomBetween(-0.05, 0.02),
                grow: -0.001,
                lifeMs: 340,
                front: true,
              },
            );
          }
        },
      },
      {
        ms: 1500,
        enter: () => {
          pet.react({ eyes: "heart", mouth: "smile", brows: "none", blush: true }, 3200);
          pet.say(
            pick(["Terrifying. Who's a good demon? 🖤", "One day it will burn a kingdom. Today, a snack."]),
            2500,
          );
          pet.effects.heart({ x: view.x + 20 * s, y: view.y - 20 * s });
        },
        tick: (_, deltaMs) => {
          pose((clock += deltaMs), false);
          glide(home, deltaMs, 90);
        },
      },
      {
        // Down to the floor, next to her.
        ms: 1500,
        enter: () => sounds.play("whoosh"),
        tick: (t, deltaMs) => {
          pose((clock += deltaMs), true);
          const to = land(spot);
          const down = ease(t);
          glide(
            { x: home.x + (to.x - home.x) * easeOut(Math.min(1, t * 1.6)), y: home.y + (to.y - home.y) * down },
            deltaMs,
            60,
          );
        },
      },
      {
        ms: 1700,
        enter: () => {
          props.remove(view);
          pet.pose.headroom = 0;
          pet.effects.puff({ x: at.x, y: at.y + 6 * s }, 0.7);
          followAround(pet, { x: at.x, y: pet.screens.groundAt(at.x) - 2 });
          pet.say(pick(["Come along, then. Destruction awaits!", "Fine, you may walk with me. Heel!"]), 2300);
        },
      },
    ],
    () => {
      props.clear();
      Object.assign(pet.pose, NEUTRAL_POSE);
    },
  );
}

// --- The broom -------------------------------------------------------------------------

/** A broom, its handle along x and its middle at (0, 0). */
function broom(): Graphics {
  const g = new Graphics()
    .moveTo(-46, 3)
    .quadraticCurveTo(10, -5, 70, 0)
    .stroke({ width: 10, color: INK, cap: "round" })
    .moveTo(-46, 3)
    .quadraticCurveTo(10, -5, 70, 0)
    .stroke({ width: 6, color: 0xa8683c, cap: "round" })
    .moveTo(-42, -7)
    .bezierCurveTo(-66, -20, -84, -16, -98, -9)
    .lineTo(-90, 0)
    .lineTo(-100, 6)
    .lineTo(-90, 11)
    .lineTo(-96, 20)
    .bezierCurveTo(-78, 24, -60, 20, -42, 12)
    .closePath()
    .fill(0xf0b95a)
    .stroke({ width: 3, color: INK, join: "round" });
  for (const y of [-6, 2, 10]) g.moveTo(-50, 2 + y * 0.4).lineTo(-84, 2 + y * 1.1);
  return g
    .stroke({ width: 2, color: 0xc08636, cap: "round" })
    .roundRect(-52, -9, 9, 23, 3)
    .fill(0xc93a3a)
    .stroke({ width: 2.4, color: INK });
}

/** Where she sits on it, from her feet. */
const SEAT = -23;

/** A witch, a broom, and a very casual relationship with brakes. */
export function broomRide(pet: PetHandle): Activity {
  const stage = stageFor(pet);
  const props = new Props(pet);
  const s = pet.scale * 1.15;
  const stick = broom();
  const from = pet.x;
  const wide = Math.min(stage.width * 0.32, 560 * stage.unit);
  const middle = clamp(from, stage.left + wide + 90, stage.right - wide - 90);
  const high = Math.min(stage.height * 0.34, 330 * stage.unit);
  let facing = 1;
  /** Follows `facing` in a moment, so that she comes about instead of being swapped for her mirror image. */
  let turn = 1;
  let speed = 0;
  let last = from;
  const hold = (tilt = 0, size = 1): void => {
    // Under her, just where she sits: her dress and her legs go over it.
    const at = pet.toGlobal({ x: 0, y: SEAT });
    stick.position.set(at.x, at.y);
    stick.rotation = pet.pose.lean + tilt;
    stick.scale.set(s * turn * size, s * size);
  };
  const trail = every(34, () => {
    const back = -turn * 92 * s;
    const at = {
      x: stick.x + Math.cos(stick.rotation) * back,
      y: stick.y + Math.sin(stick.rotation) * back + randomBetween(-7, 9) * s,
    };
    const spark = new Graphics().circle(0, 0, randomBetween(3, 7) * s).fill(pick(EMBER));
    pet.effects.thing(spark, at, { vx: -facing * 0.08, vy: 0.03, grow: -0.0008, lifeMs: 700, fade: "end" });
    if (Math.random() < 0.25) pet.effects.star(at);
  });
  return new Sequence(
    [
      {
        ms: 1300,
        enter: () => {
          stick.scale.set(0);
          props.add(stick, pet.toGlobal({ x: 0, y: SEAT }));
          pet.react({ eyes: "sparkle", mouth: "grin", brows: "focused" }, 1300);
          pet.say(pick(["Broom! To me!", "Licence? I'm a witch. I AM the licence."]), 1900);
          sounds.play("whoosh");
        },
        tick: (t) => {
          pet.pose.hover = 46 * pet.scale * ease(part(t, 0.4, 1));
          pet.pose.sit = ease(part(t, 0.3, 0.7));
          hold(0, overshoot(part(t, 0.05, 0.4)));
        },
      },
      {
        // Two big loops of the screen.
        ms: 6200,
        enter: () => {
          sounds.play("rocket");
          pet.react({ eyes: "star", mouth: "laugh", brows: "none" }, 5600);
        },
        tick: (t, deltaMs) => {
          const run = ease(t) * TAU * 2;
          const start = Math.asin(clamp((from - middle) / wide, -1, 1));
          const x = middle + Math.sin(run + start) * wide;
          pet.setX(clamp(x, stage.left + 80, stage.right - 80));
          const moved = x - last;
          last = x;
          speed += (moved / Math.max(1, deltaMs) - speed) * (1 - Math.exp(-deltaMs / 160));
          if (Math.abs(speed) > 0.06) facing = speed > 0 ? 1 : -1;
          turn += (facing - turn) * (1 - Math.exp(-deltaMs / 90));
          if (Math.abs(turn) < 0.16) turn = 0.16 * facing;
          pet.pose.scaleX = turn;
          const up = Math.sin(part(t, 0, 0.3) * (Math.PI / 2));
          pet.pose.hover =
            46 * pet.scale + Math.sin(t * 31) * 4 * pet.scale + up * high * (0.72 + 0.28 * Math.sin(run * 1.5));
          pet.pose.lean = clamp(speed * 0.2, -0.2, 0.2);
          hold(-turn * 0.07);
          trail(t, deltaMs);
          if (t > 0.45 && t - deltaMs / 6200 <= 0.45)
            pet.say(pick(["LOOK! No hands! ...Hands. HANDS!", "Faster! FASTER!"]), 1700);
        },
      },
      {
        // The broom has had enough.
        ms: 900,
        enter: () => {
          pet.react({ eyes: "wide", mouth: "o", brows: "worried", sweat: true }, 900);
          pet.effects.puff({ x: stick.x - facing * 80 * s, y: stick.y }, 1.3);
          sounds.play("pop");
        },
        tick: (t) => {
          pet.pose.lean *= 0.9;
          pet.pose.scaleX = turn = facing;
          pet.pose.hover += Math.sin(t * 38) * 1.6;
          hold(Math.sin(t * 34) * 0.1);
        },
      },
      ((): { ms: number; enter: () => void; tick: (t: number) => void } => {
        let top = 0;
        return {
          ms: 620,
          enter: () => {
            top = pet.pose.hover;
            sounds.play("whoosh");
            pet.react({ eyes: "wide", mouth: "scream", brows: "worried" }, 620);
          },
          tick: (t) => {
            pet.pose.hover = top * (1 - easeIn(t));
            pet.pose.sit = 1 - part(t, 0.4, 0.9);
            hold(facing * t * 0.8, 1 - 0.5 * easeIn(part(t, 0.7, 1)));
          },
        };
      })(),
      {
        ms: 2200,
        enter: () => {
          props.remove(stick);
          pet.effects.dust({ x: pet.x, y: pet.ground }, 0, -1, 12, 60);
          pet.effects.shake(5, 260);
          sounds.play("thud");
          pet.react({ eyes: "dizzy", mouth: "grin", brows: "none" }, 2200);
          pet.say(pick(["A flawless landing. Tell no one otherwise.", "The ground was in my way. Rude."]), 2500);
        },
        tick: (t) => (pet.pose.scaleY = 1 - Math.sin(part(t, 0, 0.2) * Math.PI) * 0.24),
      },
    ],
    () => {
      props.clear();
      Object.assign(pet.pose, NEUTRAL_POSE);
    },
  );
}
