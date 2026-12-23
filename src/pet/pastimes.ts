/**
 * More hobbies, so every pet has three of its own (moves.ts lists them all).
 * Like the ones in hobbies.ts, each is a short scripted sequence that cleans
 * up after itself, even when it's interrupted.
 */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp, pick, randomBetween } from "../shared/math";
import { ease, every, Sequence, type Activity, type PetHandle, type Step } from "./hobbies";
import { PALETTE } from "./palette";
import {
  drawBird,
  drawBrew,
  drawButterfly,
  drawCatch,
  drawCauldron,
  drawCloudShape,
  drawDango,
  drawIceHole,
  drawJelly,
  drawLeaf,
  drawLeafPile,
  drawLeafUmbrella,
  drawPlant,
  drawSnowman,
  drawTinyFrog,
  drawTreasure,
  type CloudShape,
  type JellyShape,
} from "./pastimeProps";
import { sounds } from "./sounds";
import { drawStone, ROSE } from "./stones";

const TAU = Math.PI * 2;
const backOut = (t: number): number => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2);
const mix = (from: number, to: number, t: number): number => from + (to - from) * t;

/** The side of the pet with more room on its screen: -1 or 1. */
function roomySide(pet: PetHandle): number {
  const area = pet.screens.areaAt(pet.x);
  return pet.x < area.x + area.width / 2 ? 1 : -1;
}

/** A point next to the pet's feet, in its own size. */
const beside = (pet: PetHandle, x: number, y = 0): Point => ({
  x: pet.x + x * pet.scale,
  y: pet.ground + y * pet.scale,
});

/** Keeps `x` on the pet's own screen. */
function onScreen(pet: PetHandle, x: number): number {
  const area = pet.screens.areaAt(pet.x);
  return clamp(x, area.x + 60, area.x + area.width - 60);
}

/** Puts a prop on stage until it's taken away. */
function place(pet: PetHandle, prop: Container, at: Point, front = false): void {
  pet.effects.thing(prop, at, { lifeMs: 60_000, fade: "none", front });
}

/** Takes props away, even ones that never made it to the stage. */
function clear(pet: PetHandle, ...props: Container[]): void {
  for (const prop of props) {
    if (prop.destroyed) continue;
    if (prop.parent) pet.effects.remove(prop);
    else prop.destroy({ children: true });
  }
}

/** Something small thrown from one point to another in `ms`, gone when it gets there. */
function toss(pet: PetHandle, view: Container, from: Point, to: Point, ms: number, onEnd?: () => void): void {
  const gravity = 0.0016;
  pet.effects.thing(view, from, {
    vx: (to.x - from.x) / ms,
    vy: (to.y - from.y) / ms - (gravity * ms) / 2,
    gravity,
    lifeMs: ms,
    fade: "none",
    front: true,
    onEnd,
  });
}

// --- Drip ----------------------------------------------------------------------

/** Drip waters a seed with a bit of itself, and it blooms. */
export function littleGardener(pet: PetHandle): Activity {
  const side = roomySide(pet);
  const plant = drawPlant(new Graphics(), 0);
  const pot = beside(pet, side * 92);
  const watering = every(150, () => {
    const drop = new Graphics()
      .circle(0, 0, randomBetween(3, 4.5))
      .fill(PALETTE.water)
      .stroke({ width: 1.4, color: 0x2a8fd6 });
    const to = { x: pot.x + randomBetween(-8, 8), y: pot.y - 32 * pet.scale };
    toss(pet, drop, pet.toGlobal({ x: side * 24, y: -52 }), to, 480);
  });
  return new Sequence(
    [
      {
        ms: 1300,
        enter: () => {
          place(pet, plant, pot);
          plant.scale.set(0);
          pet.react({ eyes: "sparkle", mouth: "smile", brows: "raised" }, 1300);
          pet.say(pick(["A tiny seed! Just add me. 🌱", "Gardening time! I brought the water. 🌱"]), 2000);
          sounds.play("pop");
        },
        tick: (t) => plant.scale.set(backOut(Math.min(1, t * 2.5)) * pet.scale),
      },
      {
        ms: 3000,
        enter: () => pet.react({ eyes: "happy", mouth: "o", brows: "none" }, 3000),
        tick: (t, deltaMs) => {
          pet.pose.lean = side * 0.2 * ease(Math.min(1, t * 5));
          pet.pose.scaleY = 1 + Math.sin(t * Math.PI * 10) * 0.03;
          if (t < 0.85) watering(t, deltaMs);
          if (!plant.destroyed) drawPlant(plant, ease(clamp((t - 0.12) * 1.15, 0, 1)));
        },
      },
      {
        ms: 2600,
        enter: () => {
          pet.effects.sparkles(
            { x: pot.x, y: pot.y - 90 * pet.scale },
            14,
            30 * pet.scale,
            [0xffd35c, 0xff9fb8, 0xffffff],
          );
          sounds.play("chime");
          pet.react({ eyes: "star", mouth: "laugh", brows: "none", blush: true }, 2600);
          pet.say(pick(["It bloomed! See what water does? 💧", "You'd bloom too, you know. With a glass. 💧"]), 2600);
        },
        tick: (t) => {
          pet.pose.lean = side * 0.2 * (1 - ease(Math.min(1, t * 4)));
          if (!plant.destroyed) plant.rotation = Math.sin(t * Math.PI * 4) * 0.05;
        },
      },
      { ms: 450, tick: (t) => !plant.destroyed && plant.scale.set((1 - ease(t)) * pet.scale) },
    ],
    () => clear(pet, plant),
  );
}

// --- Mochi ---------------------------------------------------------------------

/** Mochi is rice dough: it stretches up, flattens into a pancake and springs back. */
export function doughStretch(pet: PetHandle): Activity {
  const shape = (tall: number): void => {
    pet.pose.scaleY = tall;
    pet.pose.scaleX = 1 / Math.sqrt(tall);
  };
  return new Sequence([
    {
      ms: 1500,
      enter: () => {
        pet.react({ eyes: "squeeze", mouth: "wavy", brows: "focused" }, 1500);
        pet.say(pick(["Stretching time! Hnnng...", "Good dough needs a good stretch."]), 1900);
      },
      tick: (t) => shape(1 + ease(t) * 0.65 + Math.sin(t * 50) * 0.012 * t),
    },
    {
      // Too far: down it comes.
      ms: 260,
      enter: () => pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, 300),
      tick: (t) => shape(mix(1.65, 0.42, t * t)),
    },
    {
      ms: 1700,
      enter: () => {
        pet.effects.dust({ x: pet.x, y: pet.ground }, 0, -1, 10, 52 * pet.scale);
        sounds.play("boing");
        pet.react({ eyes: "half", mouth: "cat", brows: "none" }, 1700);
        pet.say(pick(["Pancake. I'm a pancake now. 🥞", "Comfy. Very flat. Very comfy."]), 2000);
      },
      tick: (t) => shape(0.42 + Math.sin(t * Math.PI * 5) * 0.05 * (1 - t)),
    },
    {
      ms: 520,
      enter: () => {
        sounds.play("boing");
        pet.react({ eyes: "happy", mouth: "laugh", brows: "none" }, 1800);
      },
      tick: (t) => {
        shape(mix(0.42, 1, Math.min(1, t * 3)) + Math.sin(t * Math.PI) * 0.16);
        pet.pose.hover = Math.sin(t * Math.PI) * 70 * pet.scale;
        pet.pose.spin = ease(t) * TAU;
      },
    },
    {
      ms: 1100,
      enter: () => {
        pet.pose.spin = 0;
        pet.pose.hover = 0;
        pet.effects.dust({ x: pet.x, y: pet.ground }, 0, -1, 6, 36 * pet.scale);
        pet.say(pick(["Boing! Good as new!", "All stretched! Your turn now."]), 1900);
      },
      tick: (t) => shape(1 + Math.cos(t * Math.PI * 5) * -0.22 * (1 - t)),
    },
  ]);
}

/** Mochi juggles three dango, then eats the evidence. */
export function dangoJuggling(pet: PetHandle): Activity {
  const dango = [drawDango(0xffb6cb, 0xa84f6c), drawDango(0xfffaf0, 0x9c8a72), drawDango(0xa9dc9a, 0x4c8347)];
  const cycle = 1050;
  let clock = 0;
  /** Where dango `i` is: up in an arc from one side to the other, and back. */
  const at = (i: number): Point => {
    const phase = clock / cycle + i / 3;
    const k = phase % 1;
    const from = Math.floor(phase + i) % 2 ? 1 : -1;
    return pet.toGlobal({ x: from * 48 * (1 - 2 * k), y: -26 - Math.sin(k * Math.PI) * 100 });
  };
  const juggle = (size: number): void => {
    dango.forEach((ball, i) => {
      if (ball.destroyed) return;
      ball.position.copyFrom(at(i));
      ball.rotation = clock / 260 + i;
      ball.scale.set(size * pet.scale);
    });
  };
  const eat = (i: number): Step => {
    let from: Point = { x: 0, y: 0 };
    return {
      ms: 430,
      enter: () => {
        from = { x: dango[i].x, y: dango[i].y };
        pet.react({ eyes: "happy", mouth: "inhale", brows: "none" }, 430);
      },
      tick: (t) => {
        const ball = dango[i];
        if (ball.destroyed) return;
        const mouth = pet.mouth();
        ball.position.set(mix(from.x, mouth.x, ease(t)), mix(from.y, mouth.y, ease(t)) - Math.sin(t * Math.PI) * 24);
        ball.scale.set((1 - ease(t) * 0.75) * pet.scale);
        if (t < 1) return;
        clear(pet, ball);
        sounds.play("chomp");
        pet.effects.crumbs(mouth, [0xffb6cb, 0xfffaf0, 0xa9dc9a][i]);
      },
    };
  };
  return new Sequence(
    [
      {
        ms: 4600,
        enter: () => {
          pet.pose.headroom = 74 * pet.scale;
          for (const ball of dango) place(pet, ball, pet.toGlobal({ x: 0, y: -26 }), true);
          juggle(0);
          pet.react({ eyes: "sparkle", mouth: "grin", brows: "focused" }, 4600);
          pet.say(pick(["Three dango, zero hands! 🍡", "Watch closely. I only drop them on purpose. 🍡"]), 2400);
        },
        tick: (t, deltaMs) => {
          clock += deltaMs;
          juggle(Math.min(1, t * 9));
          pet.pose.lean = Math.sin((clock / cycle) * Math.PI) * 0.07;
          pet.pose.scaleY = 1 + Math.sin((clock / cycle) * TAU * 1.5) * 0.03;
        },
      },
      eat(0),
      eat(1),
      eat(2),
      {
        ms: 1500,
        enter: () => {
          pet.pose.lean = 0;
          pet.pose.headroom = 0;
          pet.react({ eyes: "happy", mouth: "full", brows: "none", puffed: true, blush: true }, 1500);
          pet.say(pick(["And for my final trick... gone! 😋", "The best part of juggling: snacks. 😋"]), 2200);
        },
        tick: (t) => (pet.pose.scaleY = 1 + Math.sin(t * Math.PI * 5) * 0.04),
      },
    ],
    () => clear(pet, ...dango),
  );
}

// --- Nimbus --------------------------------------------------------------------

/** Nimbus puffs out little clouds shaped like things. */
export function cloudShapes(pet: PetHandle): Activity {
  const side = roomySide(pet);
  const shapes: CloudShape[] = ["heart", "star", "fish"];
  const clouds = shapes.map(drawCloudShape);
  const puffOut = (i: number): Step => {
    let from: Point = { x: 0, y: 0 };
    return {
      ms: 1050,
      enter: () => {
        from = pet.toGlobal({ x: side * 30, y: -34 });
        place(pet, clouds[i], from, true);
        clouds[i].scale.set(0);
        sounds.play("whoosh");
        pet.react({ eyes: "closed", mouth: "o", brows: "none", puffed: true }, 600);
      },
      tick: (t) => {
        const cloud = clouds[i];
        if (cloud.destroyed) return;
        const to = beside(pet, side * (98 + i * 82), -66 - (i % 2) * 34);
        cloud.position.set(mix(from.x, to.x, ease(t)), mix(from.y, to.y, ease(t)));
        cloud.scale.set(backOut(t) * 1.15 * pet.scale);
        pet.pose.scaleX = 1 - Math.sin(Math.min(1, t * 2) * Math.PI) * 0.12;
      },
    };
  };
  return new Sequence(
    [
      {
        ms: 900,
        enter: () => {
          pet.react({ eyes: "half", mouth: "smirk", brows: "focused" }, 900);
          pet.say(pick(["Let me make you something...", "Cloud art. It's a family business. ☁️"]), 2000);
        },
        tick: (t) => (pet.pose.scaleX = 1 + ease(t) * 0.12),
      },
      puffOut(0),
      puffOut(1),
      puffOut(2),
      {
        ms: 3000,
        enter: () => {
          pet.react({ eyes: "sparkle", mouth: "smile", brows: "none", blush: true }, 3000);
          pet.say(
            pick(["A heart, a star and... that's a fish. Trust me.", "Which one do you see? No wrong answers. ☁️"]),
            2900,
          );
        },
        tick: (t) =>
          clouds.forEach((cloud, i) => {
            if (cloud.destroyed) return;
            cloud.y += Math.sin(t * Math.PI * 4 + i) * 0.25;
            if (t > 0.75) cloud.alpha = (1 - t) * 4;
          }),
      },
    ],
    () => clear(pet, ...clouds),
  );
}

/** Nimbus snows on one spot until there's a snowman in it. */
export function snowDay(pet: PetHandle): Activity {
  const side = roomySide(pet);
  const snowman = drawSnowman();
  const spot = { x: pet.x, y: pet.ground };
  const home = onScreen(pet, pet.x + side * 100 * pet.scale);
  const height = 128 * pet.scale;
  const snowing = every(45, () => {
    const at = pet.toGlobal({ x: randomBetween(-34, 34), y: -4 });
    pet.effects.snow(at);
  });
  const build = (k: number): void => {
    if (!snowman.destroyed) snowman.scale.set((0.6 + 0.4 * k) * pet.scale, Math.max(0.001, k) * pet.scale);
  };
  return new Sequence(
    [
      {
        ms: 900,
        enter: () => {
          place(pet, snowman, spot);
          build(0);
          pet.react({ eyes: "sparkle", mouth: "grin", brows: "raised" }, 900);
          pet.say(pick(["Snow day! ❄️", "Brr... I feel a snowman coming. ❄️"]), 1900);
        },
        tick: (t) => (pet.pose.hover = ease(t) * height),
      },
      {
        ms: 3600,
        enter: () => pet.react({ eyes: "closed", mouth: "smile", brows: "none", puffed: true }, 3600),
        tick: (t, deltaMs) => {
          snowing(t, deltaMs);
          pet.pose.hover = height + Math.sin(t * Math.PI * 6) * 4;
          pet.pose.lean = Math.sin(t * Math.PI * 8) * 0.05;
          build(ease(clamp(t * 1.25 - 0.2, 0, 1)));
        },
      },
      {
        // Aside and down, to look at it.
        ms: 1100,
        tick: (t) => {
          pet.setX(mix(spot.x, home, ease(t)));
          pet.pose.lean = 0;
          pet.pose.hover = height * (1 - ease(t));
        },
      },
      {
        ms: 2400,
        enter: () => {
          pet.pose.hover = 0;
          pet.react({ eyes: "happy", mouth: "laugh", brows: "none", blush: true }, 2400);
          pet.say(pick(["He has my eyes! ⛄", "A new friend! Don't let him near the heater. ⛄"]), 2400);
          pet.effects.sparkles({ x: spot.x, y: spot.y - 50 * pet.scale }, 8, 40 * pet.scale, [0xbfe9ff, 0xffffff]);
        },
        tick: (t) => (pet.pose.scaleY = 1 + Math.sin(t * Math.PI * 6) * 0.03),
      },
      {
        ms: 1100,
        enter: () => {
          pet.effects.puddle(spot, PALETTE.water, 74 * pet.scale);
          pet.react({ eyes: "teary", mouth: "pout", brows: "worried" }, 1100);
          pet.say("Oh. He's water now. Aren't we all. 💧", 2400);
        },
        tick: (t) => {
          if (!snowman.destroyed)
            snowman.scale.set((1 + t * 0.3) * pet.scale, Math.max(0.001, 1 - ease(t)) * pet.scale);
        },
      },
    ],
    () => clear(pet, snowman),
  );
}

// --- Ribbit --------------------------------------------------------------------

/** Ribbit sings, and a choir of tiny frogs sings back. */
export function pondChoir(pet: PetHandle): Activity {
  const choir = [-112, -76, 76, 112].map((x, i) => ({ x, view: drawTinyFrog([0xb5dc7a, 0x8fd19a][i % 2]) }));
  const beats = 8;
  let beat = -1;
  const rise = (k: number): void => {
    for (const { view } of choir) if (!view.destroyed) view.scale.set(pet.scale, Math.max(0.001, k) * pet.scale);
  };
  return new Sequence(
    [
      {
        ms: 1100,
        enter: () => {
          for (const { x, view } of choir) place(pet, view, beside(pet, x));
          rise(0);
          pet.react({ eyes: "closed", mouth: "smile", brows: "raised" }, 1100);
          pet.say(pick(["Ahem. One, two, three... 🎶", "Tonight, live from the pond! 🎶"]), 1900);
          sounds.play("pop");
        },
        tick: (t) => rise(backOut(Math.min(1, t * 2))),
      },
      {
        ms: beats * 520,
        tick: (t) => {
          const now = Math.min(beats - 1, Math.floor(t * beats));
          const into = Math.sin((t * beats - now) * Math.PI);
          const solo = now % 2 === 0;
          if (now !== beat) {
            beat = now;
            sounds.play(solo ? "boing" : "pop");
            if (solo) {
              pet.react({ eyes: "closed", mouth: "o", brows: "raised", puffed: true }, 480);
              pet.effects.note(pet.headTop());
            } else {
              pet.react({ eyes: "happy", mouth: "smile", brows: "none" }, 480);
              const singer = choir[(now >> 1) % choir.length];
              for (const { x } of [singer, choir[choir.length - 1 - choir.indexOf(singer)]])
                pet.effects.note(beside(pet, x, -34));
            }
          }
          pet.pose.scaleX = 1 + (solo ? into * 0.12 : 0);
          pet.pose.scaleY = 1 - (solo ? into * 0.06 : 0);
          for (const { view } of choir) if (!view.destroyed) view.y = pet.ground - (solo ? 0 : into * 12 * pet.scale);
        },
      },
      {
        ms: 1900,
        enter: () => {
          pet.effects.confetti(pet.headTop(), 18);
          pet.react({ eyes: "star", mouth: "laugh", brows: "none", blush: true }, 1900);
          pet.say(
            pick(["Thank you! We're here every rainy day! 🐸", "They grow up so fast. Two were tadpoles. 🐸"]),
            2500,
          );
        },
        tick: (t) => {
          pet.pose.lean = Math.sin(Math.min(1, t * 2) * Math.PI) * 0.16; // A bow.
          rise(1 - ease(clamp(t * 4 - 3, 0, 1)));
        },
      },
    ],
    () => clear(pet, ...choir.map(({ view }) => view)),
  );
}

/** A private rain shower, under the best leaf in the pond. */
export function leafUmbrella(pet: PetHandle): Activity {
  const side = roomySide(pet);
  const leaf = drawLeafUmbrella();
  const stem = (): Point => pet.toGlobal({ x: side * 34, y: -14 });
  const hold = (size: number, sway = 0): void => {
    if (leaf.destroyed) return;
    leaf.position.copyFrom(stem());
    leaf.scale.set(side * size * pet.scale, size * pet.scale);
    leaf.rotation = sway;
  };
  const raining = every(38, () => {
    const x = randomBetween(-150, 150);
    // On the leaf it stops early; everywhere else it reaches the floor.
    const covered = side * x > -46 && side * x < 88;
    const from = beside(pet, x, -240);
    const floor = beside(pet, x, covered ? -108 : 0).y;
    const drop = new Graphics().moveTo(0, 0).lineTo(-1.5, 11).stroke({ width: 2.4, color: 0x5aa9f5, cap: "round" });
    const speed = 0.55;
    pet.effects.thing(drop, from, {
      vy: speed,
      lifeMs: (floor - from.y) / speed,
      fade: "none",
      front: covered,
      onEnd: () => pet.effects.ring({ x: from.x, y: floor }, 0x7fb8ff, covered ? 7 : 11, 240, 1.5, 0.4),
    });
  });
  return new Sequence(
    [
      {
        ms: 900,
        enter: () => {
          place(pet, leaf, stem(), true);
          pet.pose.headroom = 66 * pet.scale;
          hold(0);
          sounds.play("pop");
          pet.react({ eyes: "wide", mouth: "smile", brows: "raised" }, 900);
          pet.say(pick(["Do you smell that? Rain! ☔", "Finally, some decent weather. ☔"]), 2000);
        },
        tick: (t) => hold(backOut(t)),
      },
      {
        ms: 5200,
        enter: () => pet.react({ eyes: "happy", mouth: "smile", brows: "none", blush: true }, 5200),
        tick: (t, deltaMs) => {
          if (t < 0.88) raining(t, deltaMs);
          pet.pose.lean = Math.sin(t * Math.PI * 5) * 0.05;
          hold(1, Math.sin(t * Math.PI * 5) * 0.05);
        },
      },
      {
        ms: 1700,
        enter: () => {
          pet.effects.puddle(beside(pet, -side * 82), PALETTE.water, 60 * pet.scale);
          pet.react({ eyes: "half", mouth: "smile", brows: "none" }, 1700);
          pet.say(pick(["Best shower of the week.", "Water from the sky, for free! Did you get yours? 💧"]), 2500);
        },
        tick: (t) => {
          pet.pose.lean = 0;
          hold(1 - ease(clamp(t * 3 - 2, 0, 1)));
        },
      },
    ],
    () => clear(pet, leaf),
  );
}

// --- Waddle --------------------------------------------------------------------

/** Waddle fishes through a hole in the ice. Not everything that bites is a fish. */
export function iceFishing(pet: PetHandle): Activity {
  const side = roomySide(pet);
  const luck = Math.random() < 0.65 ? "fish" : "boot";
  const hole = drawIceHole();
  const rod = new Graphics();
  const prize = drawCatch(luck);
  const spot = beside(pet, side * 118);
  let up = 0;
  const hand = (): Point => pet.toGlobal({ x: side * 30, y: -36 });
  const tip = (): Point => pet.toGlobal({ x: side * 98, y: -88 - up * 14 });
  /** The rod and its line, down to `end`. */
  const draw = (end: Point, float: boolean): void => {
    if (rod.destroyed) return;
    const [from, to] = [hand(), tip()];
    const bend = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - 4 * pet.scale };
    rod.clear().moveTo(to.x, to.y).lineTo(end.x, end.y).stroke({ width: 1.8, color: 0x5d6b86 });
    for (const [width, color] of [
      [6.5, 0x5a3a22],
      [3.2, 0xc48a52],
    ])
      rod.moveTo(from.x, from.y).quadraticCurveTo(bend.x, bend.y, to.x, to.y).stroke({ width, color, cap: "round" });
    if (float)
      rod
        .circle(end.x, end.y, 5 * pet.scale)
        .fill(0xff6b5c)
        .stroke({ width: 1.8, color: 0x8c2f25 })
        .rect(end.x - 4.4 * pet.scale, end.y - 1, 8.8 * pet.scale, 2.6)
        .fill(0xffffff);
  };
  const float = (dip = 0): Point => ({ x: spot.x, y: spot.y - 4 * pet.scale + dip });
  return new Sequence(
    [
      {
        ms: 1200,
        enter: () => {
          place(pet, hole, spot);
          hole.scale.set(0);
          place(pet, rod, { x: 0, y: 0 }, true);
          pet.react({ eyes: "normal", mouth: "smile", brows: "focused" }, 1200);
          pet.say(pick(["Shh. The fish can hear you. 🎣", "Fishing is mostly waiting. I'm great at it. 🎣"]), 2300);
        },
        tick: (t) => {
          hole.scale.set(backOut(Math.min(1, t * 2)) * pet.scale);
          const k = ease(clamp(t * 2 - 1, 0, 1));
          const from = tip();
          draw({ x: mix(from.x, float().x, k), y: mix(from.y, float().y, k) }, t > 0.5);
        },
      },
      {
        ms: 3300,
        enter: () => pet.react({ eyes: "half", mouth: "flat", brows: "none" }, 3300),
        tick: (t) => draw(float(Math.sin(t * Math.PI * 8) * 1.5), true),
      },
      {
        // A bite!
        ms: 1100,
        enter: () => {
          pet.react({ eyes: "wide", mouth: "scream", brows: "raised", sweat: true }, 1100);
          pet.effects.emote(pet.headTop(), "!");
          pet.effects.ripple(spot, 0x9be3ff, 34 * pet.scale);
          sounds.play("gulp");
        },
        tick: (t) => {
          up = ease(t);
          pet.pose.lean = -side * 0.18 * ease(t) + Math.sin(t * 50) * 0.02;
          draw(float(4 + Math.sin(t * 60) * 3), true);
        },
      },
      {
        ms: 750,
        enter: () => {
          pet.effects.splash(spot, 0, -0.9, PALETTE.water, 14);
          place(pet, prize, float(), true);
        },
        tick: (t) => {
          const end = pet.toGlobal({ x: side * 46, y: -30 });
          const at = { x: mix(spot.x, end.x, t), y: mix(spot.y, end.y, t) - Math.sin(t * Math.PI) * 110 * pet.scale };
          if (!prize.destroyed) {
            prize.position.copyFrom(at);
            prize.scale.set(-side * pet.scale, pet.scale);
            prize.rotation = -side * (1 - t) * 2.4;
          }
          pet.pose.lean = -side * 0.18 * (1 - ease(t));
          draw(at, false);
        },
      },
      {
        ms: 2300,
        enter: () => {
          clear(pet, rod);
          pet.pose.lean = 0;
          if (luck === "fish") {
            pet.react({ eyes: "star", mouth: "laugh", brows: "none" }, 2300);
            pet.say(pick(["DINNER! 🐟", "Look at the size of this one! 🐟"]), 2000);
          } else {
            pet.react({ eyes: "half", mouth: "flat", brows: "worried" }, 2300);
            pet.say(pick(["...Somebody out there has one cold foot. 🥾", "Size 42. Not my size. 🥾"]), 2300);
          }
        },
        tick: (t) => {
          if (prize.destroyed) return;
          prize.rotation = Math.sin(t * Math.PI * (luck === "fish" ? 14 : 2)) * 0.18;
          if (t > 0.72) {
            // The fish goes where fish go; the boot just goes.
            const k = ease((t - 0.72) / 0.28);
            const mouth = pet.mouth();
            if (luck === "fish") prize.position.set(mix(prize.x, mouth.x, k), mix(prize.y, mouth.y, k));
            prize.scale.set(-side * (1 - k) * pet.scale, (1 - k) * pet.scale);
            if (!hole.destroyed) hole.scale.set((1 - k) * pet.scale);
          }
        },
      },
    ],
    () => clear(pet, hole, rod, prize),
  );
}

/** Penguins give pebbles to the ones they love. This one is for you. */
export function pebbleGift(pet: PetHandle): Activity {
  const side = roomySide(pet);
  const start = pet.x;
  const pebble = drawStone(12 * pet.scale, ROSE, 1);
  const found = onScreen(pet, pet.x + side * 190 * pet.scale);
  let facing = side;
  /** To the cursor if it's around, or back where it was. */
  const goal = (): number => onScreen(pet, pet.cursor?.x ?? start);
  let to = start;
  const carry = (): void => {
    if (!pebble.destroyed) pebble.position.copyFrom(pet.toGlobal({ x: facing * 8, y: -26 }));
  };
  return new Sequence(
    [
      {
        ms: 900,
        enter: () => {
          place(pet, pebble, { x: found, y: pet.ground - 9 * pet.scale }, true);
          pebble.scale.set(0);
          pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, 900);
          pet.effects.emote(pet.headTop(), "!");
          pet.say(pick(["Ooh! A pretty one!", "Wait. Wait. I see it."]), 1700);
        },
        tick: (t) => pebble.scale.set(backOut(Math.min(1, t * 2))),
      },
      { ms: 4000, until: (deltaMs) => pet.walkTowards(found - side * 26 * pet.scale, 0.16, deltaMs) },
      {
        ms: 1300,
        enter: () => {
          pet.react({ eyes: "sparkle", mouth: "smile", brows: "none", blush: true }, 1300);
          pet.effects.sparkles({ x: pebble.x, y: pebble.y }, 6, 16, [0xf6cfd2, 0xffffff]);
        },
        tick: (t) => {
          pet.pose.lean = side * Math.sin(t * Math.PI) * 0.3;
          if (t < 0.5 || pebble.destroyed) return;
          const held = pet.toGlobal({ x: side * 8, y: -26 });
          pebble.position.set(mix(pebble.x, held.x, 0.25), mix(pebble.y, held.y, 0.25));
        },
      },
      {
        ms: 6000,
        enter: () => {
          pet.pose.lean = 0;
          to = goal();
          facing = to < pet.x ? -1 : 1;
        },
        tick: carry,
        until: (deltaMs) => pet.walkTowards(to, 0.15, deltaMs),
      },
      {
        ms: 2800,
        enter: () => {
          pet.react({ eyes: "heart", mouth: "smile", brows: "none", blush: true }, 2800);
          pet.say(pick(["For you. It's the best one on the beach. ♥", "Penguins only give these to family. ♥"]), 2800);
          pet.effects.heart(pet.headTop());
          sounds.play("chime");
        },
        tick: (t) => {
          if (pebble.destroyed) return;
          const lift = Math.sin(Math.min(1, t * 1.6) * Math.PI) * 8;
          pebble.position.copyFrom(pet.toGlobal({ x: facing * mix(8, 40, ease(Math.min(1, t * 3))), y: -26 - lift }));
          if (t > 0.85) pebble.alpha = (1 - t) / 0.15;
        },
      },
    ],
    () => clear(pet, pebble),
  );
}

// --- Kaboo ---------------------------------------------------------------------

/** Kaboo's explosions, pocket size: a small show of fireworks. */
export function pocketFireworks(pet: PetHandle): Activity {
  const tip = (): Point => pet.toGlobal(pet.character.wand ?? { x: 0, y: -pet.character.height });
  const palettes = [
    [0xff7b3d, 0xffd166, 0xffffff],
    [0xff5d7a, 0xffb3c4, 0xffffff],
    [0xffd166, 0xfff3c4, 0xff8a4c],
  ] as const;
  const shots = 6;
  let fired = 0;
  return new Sequence([
    {
      ms: 1200,
      enter: () => {
        pet.react({ eyes: "half", mouth: "smirk", brows: "sly" }, 1200);
        pet.say(pick(["Explosions, pocket edition! 🎆", "Tonight's forecast: sparks. 🎆"]), 2100);
      },
      tick: every(100, () => pet.effects.charge(tip(), 44)),
    },
    {
      ms: shots * 520,
      enter: () => pet.react({ eyes: "star", mouth: "laugh", brows: "raised" }, shots * 520),
      tick: (t) => {
        const beat = (t * shots) % 1;
        pet.pose.scaleY = 1 - Math.max(0, 0.3 - beat) * 0.35;
        pet.pose.lean = (fired % 2 ? 1 : -1) * 0.05;
        if (fired >= shots || t < fired / shots) return;
        pet.effects.firework(tip(), (110 + (fired % 3) * 42) * pet.scale, palettes[fired % palettes.length]);
        sounds.play("firework");
        fired++;
      },
    },
    {
      ms: 2100,
      enter: () => {
        pet.pose.lean = 0;
        pet.react({ eyes: "happy", mouth: "grin", brows: "none", blush: true }, 2100);
        pet.say(pick(["Small, but still MY fireworks!", "Applause is allowed. Encouraged, even."]), 2300);
      },
    },
  ]);
}

/** A grand potion, with very secret ingredients. It turns out to be water. */
export function potionBrewing(pet: PetHandle): Activity {
  const side = roomySide(pet);
  const { view: cauldron, brew } = drawCauldron();
  const spot = beside(pet, side * 104);
  const surface = { x: spot.x, y: spot.y - 44 * pet.scale };
  const colors = [0x8f6be0, 0x5fc46a, 0xff6f9c, 0xff9a3d];
  let color = colors[0];
  drawBrew(brew, color);
  const bubbling = every(130, () => {
    const bubble = new Graphics()
      .circle(0, 0, randomBetween(3, 6))
      .fill({ color, alpha: 0.75 })
      .stroke({ width: 1.4, color: 0xffffff, alpha: 0.9 });
    const at = { x: surface.x + randomBetween(-20, 20) * pet.scale, y: surface.y };
    pet.effects.thing(bubble, at, { vy: randomBetween(-0.06, -0.03), lifeMs: 700, front: true });
  });
  const add = (i: number, ingredient: () => Graphics): Step => ({
    ms: 950,
    enter: () => {
      pet.react({ eyes: "wide", mouth: "smirk", brows: "focused" }, 950);
      toss(pet, ingredient(), pet.toGlobal({ x: side * 26, y: -56 }), surface, 460, () => {
        color = colors[i];
        drawBrew(brew, color);
        pet.effects.splash(surface, 0, -0.5, color, 6, 0.25);
        sounds.play("gulp");
      });
    },
    tick: (t, deltaMs) => {
      bubbling(t, deltaMs);
      pet.pose.lean = side * Math.sin(Math.min(1, t * 2) * Math.PI) * 0.12;
    },
  });
  return new Sequence(
    [
      {
        ms: 1200,
        enter: () => {
          place(pet, cauldron, spot);
          cauldron.scale.set(0);
          sounds.play("pop");
          pet.react({ eyes: "normal", mouth: "grin", brows: "sly" }, 1200);
          pet.say(pick(["Behold! The forbidden recipe!", "Step back. This is delicate magic. 🧪"]), 2100);
        },
        tick: (t, deltaMs) => {
          cauldron.scale.set(backOut(Math.min(1, t * 2)) * pet.scale);
          if (t > 0.5) bubbling(t, deltaMs);
        },
      },
      add(1, () => new Graphics().star(0, 0, 5, 9, 4).fill(0xffd166).stroke({ width: 1.8, color: 0x8d5f12 })),
      add(2, () =>
        new Graphics()
          .roundRect(-3.5, -1, 7, 10, 3)
          .fill(0xfff3e0)
          .stroke({ width: 1.6, color: 0x6b2c2c })
          .arc(0, 0, 10, Math.PI, 0)
          .closePath()
          .fill(0xe8504a)
          .stroke({ width: 1.8, color: 0x6b2c2c })
          .circle(-4, -4, 1.8)
          .circle(3, -5.5, 2)
          .fill(0xffffff),
      ),
      add(3, () => new Graphics().circle(0, 0, 8).fill(0xff7b3d).circle(0, 1, 4.5).fill(0xffe08a)),
      {
        ms: 1100,
        enter: () => {
          pet.react({ eyes: "squeeze", mouth: "grin", brows: "worried" }, 1100);
          pet.say("Here it comes...!", 1200);
        },
        tick: (t, deltaMs) => {
          bubbling(t, deltaMs * 2);
          if (!cauldron.destroyed) cauldron.rotation = Math.sin(t * 60) * 0.05 * t;
        },
      },
      {
        ms: 2900,
        enter: () => {
          if (!cauldron.destroyed) cauldron.rotation = 0;
          color = 0x7fd4ff;
          drawBrew(brew, color);
          pet.effects.puff(surface, 1.7);
          pet.react({ eyes: "tiny", mouth: "flat", brows: "raised" }, 1300);
          pet.say(
            pick([
              "...It's water. The most powerful potion of all! I knew that! 💧",
              "Water?! ...Of course. Exactly as planned. Drink it. 💧",
            ]),
            3200,
          );
        },
        tick: (t) => {
          if (t > 0.85 && !cauldron.destroyed) cauldron.scale.set(((1 - t) / 0.15) * pet.scale);
        },
      },
    ],
    () => clear(pet, cauldron),
  );
}

// --- Gloop ---------------------------------------------------------------------

/** Gloop swallows a few treasures and shows them off, floating inside. */
export function treasureGulp(pet: PetHandle): Activity {
  const side = roomySide(pet);
  const items = (["coin", "key", "button"] as const).map(drawTreasure);
  const inside: Point[] = [
    { x: -27, y: -15 },
    { x: 26, y: -14 },
    { x: -2, y: -55 },
  ];
  const floating = (clock: number, up: number): void => {
    items.slice(0, up).forEach((item, i) => {
      if (item.destroyed) return;
      const at = inside[i];
      item.position.copyFrom(
        pet.toGlobal({ x: at.x + Math.sin(clock * 2 + i) * 2.5, y: at.y + Math.cos(clock * 2.6 + i * 2) * 2 }),
      );
      item.rotation = Math.sin(clock * 1.5 + i * 2) * 0.5;
      item.scale.set(0.8 * pet.scale);
      item.alpha = 0.72; // Seen through the jelly.
    });
  };
  const gulp = (i: number): Step => {
    let from: Point = { x: 0, y: 0 };
    return {
      ms: 720,
      enter: () => {
        from = beside(pet, side * (74 + i * 14), -12);
        place(pet, items[i], from, true);
        items[i].scale.set(pet.scale);
        sounds.play("pop");
      },
      tick: (t) => {
        floating(t, i);
        if (items[i].destroyed) return;
        const to = pet.toGlobal(inside[i]);
        const k = ease(clamp(t * 1.5 - 0.3, 0, 1));
        items[i].position.set(mix(from.x, to.x, k), mix(from.y, to.y, k) - Math.sin(k * Math.PI) * 34 * pet.scale);
        items[i].rotation = side * -k * 3;
        const wobble = Math.sin(clamp(t * 2.4 - 1.4, 0, 1) * Math.PI * 2) * 0.12;
        pet.pose.scaleX = 1 + wobble;
        pet.pose.scaleY = 1 - wobble;
      },
    };
  };
  return new Sequence(
    [
      {
        ms: 800,
        enter: () => {
          pet.react({ eyes: "wide", mouth: "smile", brows: "raised" }, 800);
          pet.say(pick(["Interesting. Mine now.", "Let me hold on to these for a moment."]), 1900);
        },
      },
      gulp(0),
      gulp(1),
      gulp(2),
      {
        ms: 3000,
        enter: () => {
          pet.react({ eyes: "closed", mouth: "smile", brows: "none", blush: true }, 3000);
          pet.say(pick(["My museum. Entry is free.", "Everything has its place. Inside me."]), 2600);
        },
        tick: (t) => {
          floating(t * 3, 3);
          pet.pose.scaleX = 1 + Math.sin(t * Math.PI * 4) * 0.03;
          pet.pose.scaleY = 1 - Math.sin(t * Math.PI * 4) * 0.03;
        },
      },
      {
        ms: 1700,
        enter: () => {
          const from = pet.toGlobal({ x: 0, y: -40 });
          items.forEach((item, i) => {
            if (item.destroyed) return;
            // Out they go: hand each over to a flight of its own.
            pet.effects.release(item);
            item.alpha = 1;
            pet.effects.thing(
              item,
              { x: from.x, y: from.y },
              {
                vx: (i - 1) * 0.16 + 0.03,
                vy: -0.62,
                gravity: 0.0018,
                spin: 0.01,
                lifeMs: 1600,
                bounce: 0.45,
                radius: 9 * pet.scale,
                front: true,
              },
            );
          });
          pet.effects.splash(from, 0, -0.8, pet.character.traits.goo ?? 0xa7c8ec, 8);
          sounds.play("spit");
          pet.react({ eyes: "squeeze", mouth: "o", brows: "none" }, 500);
          pet.say(pick(["Ptoo! Returned, slightly sticky.", "There. Cleaner than before. Probably."]), 2200);
        },
        tick: (t) => {
          pet.pose.scaleY = 1 + Math.sin(t * Math.PI * 5) * 0.16 * (1 - t);
          pet.pose.scaleX = 1 - Math.sin(t * Math.PI * 5) * 0.1 * (1 - t);
        },
      },
    ],
    () => clear(pet, ...items),
  );
}

/** Gloop practises other shapes. All of them are still Gloop. */
export function jellyShapes(pet: PetHandle): Activity {
  const names: JellyShape[] = ["cube", "star", "heart"];
  const color = pet.character.traits.goo ?? 0xa7c8ec;
  const shapes = names.map((name) => drawJelly(name, color, 0x4f7fb5));
  const captions = ["Cube. Very stable.", "Star. Very ambitious.", "Heart. That one's for you."];
  const become = (i: number): Step => ({
    ms: 1650,
    enter: () => {
      pet.pose.alpha = 0;
      if (i > 0) clear(pet, shapes[i - 1]);
      place(pet, shapes[i], { x: pet.x, y: pet.ground }, true);
      pet.effects.splash({ x: pet.x, y: pet.ground - 20 }, 0, -0.6, color, 6);
      sounds.play("pop");
      pet.say(captions[i], 1500);
    },
    tick: (t) => {
      const shape = shapes[i];
      if (shape.destroyed) return;
      const settle = Math.exp(-t * 6) * Math.cos(t * 26) * 0.4;
      const leaving = t > 0.9 ? (t - 0.9) * 3 : 0;
      shape.scale.set((1 + settle + leaving) * pet.scale, (1 - settle - leaving) * pet.scale);
    },
  });
  return new Sequence(
    [
      {
        ms: 1100,
        enter: () => {
          pet.react({ eyes: "closed", mouth: "flat", brows: "focused" }, 1100);
          pet.say(pick(["Shape practice. Please hold your applause.", "Today I feel... geometric."]), 1900);
        },
        tick: (t) => {
          pet.pose.scaleX = 1 + Math.sin(t * Math.PI * 6) * 0.12 * t;
          pet.pose.scaleY = 1 - Math.sin(t * Math.PI * 6) * 0.12 * t;
        },
      },
      become(0),
      become(1),
      become(2),
      {
        ms: 1500,
        enter: () => {
          clear(pet, shapes[2]);
          pet.pose.alpha = 1;
          pet.effects.splash({ x: pet.x, y: pet.ground - 20 }, 0, -0.6, color, 8);
          sounds.play("pop");
          pet.react({ eyes: "happy", mouth: "smile", brows: "none", blush: true }, 1500);
          pet.say(pick(["And slime. The classic.", "Back to the best shape."]), 1900);
        },
        tick: (t) => {
          const settle = Math.exp(-t * 5) * Math.cos(t * 22) * 0.35;
          pet.pose.scaleX = 1 + settle;
          pet.pose.scaleY = 1 - settle;
        },
      },
    ],
    () => {
      clear(pet, ...shapes);
      pet.pose.alpha = 1;
    },
  );
}

// --- Pebble --------------------------------------------------------------------

/** A bird takes Pebble for what it is: an excellent rock to rest on. */
export function birdPerch(pet: PetHandle): Activity {
  const side = roomySide(pet);
  const { view: bird, wing } = drawBird();
  const perch = (): Point => pet.headTop();
  const away = beside(pet, side * 260, -250);
  const flap = every(70, () => {
    if (!wing.destroyed) wing.scale.y = wing.scale.y > 0 ? -1 : 1;
  });
  const fly = (from: Point, to: Point, t: number, facing: number): void => {
    if (bird.destroyed) return;
    bird.position.set(mix(from.x, to.x, t), mix(from.y, to.y, t) + Math.sin(t * Math.PI) * 26 * pet.scale);
    bird.scale.set(facing * pet.scale, pet.scale);
    bird.alpha = Math.min(1, facing === -side ? t * 5 : (1 - t) * 5);
  };
  const singing = every(780, () => {
    pet.effects.note({ x: perch().x, y: perch().y - 26 * pet.scale });
    sounds.play("sparkle");
  });
  return new Sequence(
    [
      {
        ms: 1700,
        enter: () => {
          place(pet, bird, away, true);
          pet.pose.headroom = 34 * pet.scale;
          pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, 1700);
          pet.say(pick(["Oh. A visitor. Nobody move.", "Here it comes. Be a rock. Be a rock."]), 2100);
        },
        tick: (t, deltaMs) => {
          flap(t, deltaMs);
          fly(away, perch(), ease(t), -side);
        },
      },
      {
        ms: 4600,
        enter: () => {
          if (!wing.destroyed) wing.scale.y = 1;
          if (!bird.destroyed) bird.alpha = 1;
          pet.react({ eyes: "closed", mouth: "smile", brows: "none", blush: true }, 4600);
        },
        tick: (t, deltaMs) => {
          singing(t, deltaMs);
          if (bird.destroyed) return;
          // It hops around to look the other way now and then.
          const turned = Math.floor(t * 3) % 2 ? 1 : -1;
          const hop = Math.max(0, Math.sin(((t * 3) % 1) * Math.PI * 5)) * ((t * 3) % 1 < 0.2 ? 6 : 0);
          bird.position.set(perch().x, perch().y - hop * pet.scale);
          bird.scale.set(side * turned * pet.scale, pet.scale * (1 + Math.sin(t * Math.PI * 14) * 0.03));
        },
      },
      {
        ms: 1300,
        enter: () => {
          pet.react({ eyes: "happy", mouth: "smile", brows: "none" }, 1300);
          const feather = new Graphics().ellipse(0, 0, 7, 2.6).fill(0x6fb4ea).stroke({ width: 1.4, color: 0x274f7a });
          pet.effects.thing(feather, perch(), { vx: -side * 0.02, vy: 0.045, spin: 0.002, lifeMs: 2400, front: true });
        },
        tick: (t, deltaMs) => {
          flap(t, deltaMs);
          fly(perch(), away, ease(t), side);
        },
      },
      {
        ms: 1800,
        enter: () => {
          clear(pet, bird);
          pet.pose.headroom = 0;
          pet.say(pick(["It chose me. Out of all the rocks.", "Same time tomorrow, little one."]), 2300);
        },
      },
    ],
    () => clear(pet, bird),
  );
}

// --- Aracnídeo -----------------------------------------------------------------

/** A yo-yo on a silk thread, with a couple of tricks. */
export function silkYoyo(pet: PetHandle): Activity {
  const side = roomySide(pet);
  const thread = new Graphics();
  const yoyo = new Graphics()
    .circle(0, 0, 12)
    .fill(0xff6b7d)
    .stroke({ width: 2.4, color: 0x7d2337 })
    .star(0, 0, 5, 7, 3.2)
    .fill(0xffe08a);
  const hand = (): Point => pet.toGlobal({ x: side * 62, y: -58 });
  const swing = (length: number, angle: number, size = 1): void => {
    if (yoyo.destroyed || thread.destroyed) return;
    const from = hand();
    const to = { x: from.x + Math.sin(angle) * length * pet.scale, y: from.y + Math.cos(angle) * length * pet.scale };
    thread.clear();
    for (const [width, color] of [
      [3.4, 0x8f83bd],
      [1.6, 0xf4f1ff],
    ])
      thread.moveTo(from.x, from.y).lineTo(to.x, to.y).stroke({ width, color, cap: "round" });
    yoyo.position.copyFrom(to);
    yoyo.scale.set(size * pet.scale);
    yoyo.rotation += 0.35;
  };
  const rest = 12;
  const low = 48;
  return new Sequence(
    [
      {
        ms: 900,
        enter: () => {
          place(pet, thread, { x: 0, y: 0 }, true);
          place(pet, yoyo, hand(), true);
          sounds.play("pop");
          pet.react({ eyes: "sparkle", mouth: "grin", brows: "raised" }, 900);
          pet.say(pick(["Homemade string, champion yo-yo! 🪀", "Watch this! Thread by me. 🪀"]), 2100);
        },
        tick: (t) => swing(rest, 0, backOut(Math.min(1, t * 2))),
      },
      {
        // Up and down, four times.
        ms: 2800,
        enter: () => pet.react({ eyes: "happy", mouth: "smile", brows: "focused" }, 2800),
        tick: (t) => {
          const k = Math.abs(Math.sin(t * Math.PI * 4));
          swing(mix(rest, low, k), 0);
          pet.pose.hover = (1 - k) * 4 * pet.scale;
        },
      },
      {
        // Around the world, twice.
        ms: 1700,
        enter: () => {
          sounds.play("whoosh");
          pet.pose.hover = 0;
          pet.react({ eyes: "star", mouth: "laugh", brows: "raised" }, 1700);
          pet.say("Around the world!", 1500);
        },
        tick: (t) => {
          swing(low, side * ease(t) * TAU * 2);
          pet.pose.lean = Math.sin(t * TAU * 2) * 0.05;
        },
      },
      {
        ms: 420,
        enter: () => (pet.pose.lean = 0),
        tick: (t) => swing(mix(low, rest, ease(t)), 0),
      },
      {
        ms: 1800,
        enter: () => {
          sounds.play("clack");
          pet.effects.sparkles(hand(), 8, 20, [0xffe08a, 0xffffff]);
          pet.react({ eyes: "wink", mouth: "grin", brows: "none" }, 1800);
          pet.say(pick(["Look, one hand! I have seven to spare.", "Ta-da! And nobody got tangled!"]), 2300);
        },
        tick: (t) => swing(rest, 0, t > 0.8 ? (1 - t) * 5 : 1),
      },
    ],
    () => clear(pet, thread, yoyo),
  );
}

/** A harp strung with silk. Eight legs, six strings: two to spare for tapping along. */
export function silkHarp(pet: PetHandle): Activity {
  const side = roomySide(pet);
  const harp = new Graphics();
  const strings = 6;
  const swinging = Array.from({ length: strings }, () => 0);
  const spot = beside(pet, side * 78);
  const tune = [0, 2, 4, 5, 3, 4, 2, 1, 0, 3, 5, 4];
  let played = 0;
  let clock = 0;
  const draw = (): void => {
    if (harp.destroyed) return;
    harp.clear();
    const x = (i: number): number => side * (14 + i * 11);
    const top = (i: number): number => -90 + i * 7;
    for (let i = 0; i < strings; i++) {
      const bend = Math.sin(clock / 14) * swinging[i] * 6;
      for (const [width, color] of [
        [3.2, 0x8f83bd],
        [1.6, 0xf9f7ff],
      ])
        harp
          .moveTo(x(i), top(i))
          .quadraticCurveTo(x(i) + bend, (top(i) - 6 - i * 3) / 2, x(i), -6 - i * 3)
          .stroke({ width, color, cap: "round" });
    }
    // Two twigs and a branch, tied together.
    for (const [width, color] of [
      [8.5, 0x4d3220],
      [4.4, 0xa8734a],
    ])
      harp
        .moveTo(side * 2, 0)
        .lineTo(side * 5, -97)
        .quadraticCurveTo(side * 46, -84, side * 82, -46)
        .quadraticCurveTo(side * 60, -10, side * 2, 0)
        .stroke({ width, color, cap: "round", join: "round" });
  };
  return new Sequence(
    [
      {
        ms: 1100,
        enter: () => {
          place(pet, harp, spot);
          harp.scale.set(0);
          draw();
          sounds.play("pop");
          pet.react({ eyes: "normal", mouth: "smile", brows: "focused" }, 1100);
          pet.say(pick(["I strung it myself. Literally. 🎵", "This one's called Dew on a Monday. 🎵"]), 2200);
        },
        tick: (t) => harp.scale.set(backOut(Math.min(1, t * 2)) * pet.scale),
      },
      {
        ms: tune.length * 330,
        enter: () => pet.react({ eyes: "closed", mouth: "smile", brows: "raised", blush: true }, tune.length * 330),
        tick: (t, deltaMs) => {
          clock += deltaMs;
          for (let i = 0; i < strings; i++) swinging[i] *= Math.pow(0.996, deltaMs);
          if (played < tune.length && t >= played / tune.length) {
            const string = tune[played++];
            swinging[string] = 1;
            pet.effects.note({ x: spot.x + side * (14 + string * 11) * pet.scale, y: spot.y - 92 * pet.scale });
            sounds.play("sparkle");
          }
          pet.pose.lean = Math.sin(t * Math.PI * 6) * 0.07;
          draw();
        },
      },
      {
        ms: 1900,
        enter: () => {
          pet.pose.lean = 0;
          sounds.play("chime");
          pet.react({ eyes: "star", mouth: "laugh", brows: "none" }, 1900);
          pet.say(
            pick(["Thank you, thank you! Flies love it. Sadly.", "Six strings, eight legs. I'm overqualified."]),
            2500,
          );
        },
        tick: (t) => {
          if (t > 0.8 && !harp.destroyed) harp.scale.set((1 - t) * 5 * pet.scale);
        },
      },
    ],
    () => clear(pet, harp),
  );
}

// --- Nix -----------------------------------------------------------------------

/** Nix chases a butterfly, which wins by landing on its nose. */
export function butterflyChase(pet: PetHandle): Activity {
  const side = roomySide(pet);
  const start = pet.x;
  const butterfly = drawButterfly();
  let clock = 0;
  const far = onScreen(pet, start + side * 300 * pet.scale);
  const fly = (to: Point, deltaMs: number, speed: number): void => {
    clock += deltaMs;
    if (butterfly.destroyed) return;
    const k = 1 - Math.pow(1 - speed, deltaMs / 16);
    butterfly.x += (to.x + Math.sin(clock / 170) * 14 - butterfly.x) * k;
    butterfly.y += (to.y + Math.cos(clock / 120) * 12 - butterfly.y) * k;
    butterfly.scale.set((0.35 + Math.abs(Math.sin(clock / 70)) * 0.75) * pet.scale, 1.1 * pet.scale);
    butterfly.rotation = Math.sin(clock / 210) * 0.3;
  };
  const nose = (): Point => pet.toGlobal({ x: 0, y: -64 });
  return new Sequence(
    [
      {
        ms: 1500,
        enter: () => {
          place(pet, butterfly, beside(pet, side * 180, -190), true);
          pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, 1500);
          pet.effects.emote(pet.headTop(), "!");
          pet.say(pick(["Something fluttery! 🦋", "Don't move. It hasn't seen me. 🦋"]), 1900);
        },
        tick: (_t, deltaMs) => fly(beside(pet, side * 78, -92), deltaMs, 0.07),
      },
      {
        ms: 3800,
        enter: () => pet.react({ eyes: "sparkle", mouth: "grin", brows: "focused" }, 3800),
        tick: (t, deltaMs) => {
          const x = mix(start, far, ease(Math.min(1, t * 1.15)));
          fly(
            { x: x + side * 80 * pet.scale, y: pet.ground - (88 + Math.sin(t * Math.PI * 4) * 22) * pet.scale },
            deltaMs,
            0.12,
          );
          pet.walkTowards(x, 0.14, deltaMs);
          pet.pose.hover = Math.max(0, Math.sin(t * Math.PI * 6)) * 16 * pet.scale;
        },
      },
      {
        ms: 900,
        enter: () => {
          pet.pose.hover = 0;
          pet.react({ eyes: "confused", mouth: "flat", brows: "raised" }, 900);
        },
        tick: (_t, deltaMs) => fly(nose(), deltaMs, 0.12),
      },
      {
        // Right there. On the nose. Don't... sneeze...
        ms: 2100,
        enter: () => {
          pet.react({ eyes: "tiny", mouth: "wavy", brows: "worried" }, 2100);
          pet.say(pick(["It's on my nose. IT'S ON MY NOSE.", "Nobody breathe... ah... aah..."]), 2000);
        },
        tick: (t) => {
          if (butterfly.destroyed) return;
          butterfly.position.copyFrom(nose());
          butterfly.rotation = 0;
          butterfly.scale.set((0.55 + Math.abs(Math.sin(t * Math.PI * 3)) * 0.5) * pet.scale, 1.1 * pet.scale);
          if (t > 0.6) {
            pet.pose.scaleY = 1 + (t - 0.6) * 0.2;
            pet.pose.lean = -side * (t - 0.6) * 0.25;
          }
        },
      },
      {
        ms: 1900,
        enter: () => {
          pet.react({ eyes: "squeeze", mouth: "scream", brows: "none" }, 500);
          pet.say("ACHOO! 🤧", 1700);
          pet.effects.dust(nose(), 0, -1, 7, 18 * pet.scale);
          sounds.play("spit");
        },
        tick: (t, deltaMs) => {
          pet.pose.lean = side * 0.2 * Math.max(0, 1 - t * 4);
          pet.pose.scaleY = 1 - Math.sin(Math.min(1, t * 4) * Math.PI) * 0.16;
          fly(beside(pet, side * 230, -300), deltaMs, 0.05);
          if (!butterfly.destroyed) butterfly.alpha = Math.min(1, (1 - t) * 2);
        },
      },
      {
        ms: 1300,
        enter: () => {
          clear(pet, butterfly);
          pet.react({ eyes: "happy", mouth: "laugh", brows: "none", blush: true }, 1300);
          pet.say(pick(["Best day ever.", "I let it go. Obviously."]), 1900);
        },
      },
    ],
    () => clear(pet, butterfly),
  );
}

/** A pile of autumn leaves is there to be jumped into. */
export function leafPile(pet: PetHandle): Activity {
  const side = roomySide(pet);
  const start = pet.x;
  const pile = drawLeafPile();
  const spot = onScreen(pet, start + side * 150 * pet.scale);
  const grow = (k: number): void => {
    if (pile.destroyed) return;
    pile.visible = k > 0.05;
    pile.scale.set((0.5 + 0.5 * k) * 1.1 * pet.scale, Math.max(0.001, k) * 1.1 * pet.scale);
  };
  const falling = every(120, () => {
    const leaf = drawLeaf(Math.floor(Math.random() * 4));
    const phase = Math.random() * TAU;
    const at = { x: spot + randomBetween(-60, 60) * pet.scale, y: pet.ground - randomBetween(150, 210) * pet.scale };
    pet.effects.thing(leaf, at, {
      vy: 0.12,
      lifeMs: 1250,
      fade: "none",
      tick: (p) => {
        p.view.rotation = Math.sin(phase + p.lifeMs / 180) * 0.9;
        p.vx = Math.sin(phase + p.lifeMs / 180) * 0.05;
      },
    });
  });
  const burst = (count: number, power: number): void => {
    for (let i = 0; i < count; i++) {
      const angle = randomBetween(-Math.PI * 0.95, -Math.PI * 0.05);
      const speed = randomBetween(0.2, 0.55) * power;
      pet.effects.thing(
        drawLeaf(i),
        { x: spot + randomBetween(-30, 30), y: pet.ground - 24 * pet.scale },
        {
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          gravity: 0.0009,
          drag: 0.998,
          spin: randomBetween(-0.012, 0.012),
          lifeMs: 1500,
          front: i % 2 === 0,
        },
      );
    }
  };
  return new Sequence(
    [
      {
        ms: 2300,
        enter: () => {
          place(pet, pile, { x: spot, y: pet.ground }, true);
          grow(0);
          pet.react({ eyes: "sparkle", mouth: "o", brows: "raised" }, 2300);
          pet.say(pick(["Leaves! In a PILE! 🍂", "Is it autumn? It's autumn now. 🍂"]), 2100);
        },
        tick: (t, deltaMs) => {
          if (t < 0.7) falling(t, deltaMs);
          grow(ease(clamp(t * 1.4 - 0.4, 0, 1)));
        },
      },
      {
        // The wiggle before the jump.
        ms: 750,
        enter: () => pet.react({ eyes: "half", mouth: "grin", brows: "focused" }, 750),
        tick: (t) => {
          pet.pose.scaleY = 1 - ease(Math.min(1, t * 3)) * 0.18;
          pet.pose.lean = Math.sin(t * Math.PI * 9) * 0.05;
        },
      },
      {
        ms: 620,
        enter: () => {
          sounds.play("whoosh");
          pet.react({ eyes: "happy", mouth: "laugh", brows: "none" }, 620);
        },
        tick: (t) => {
          pet.setX(mix(start, spot, t));
          pet.pose.scaleY = 1.06;
          pet.pose.lean = side * 0.35 * Math.sin(t * Math.PI);
          pet.pose.hover = Math.sin(t * Math.PI) * 120 * pet.scale;
        },
      },
      {
        ms: 900,
        enter: () => {
          burst(24, 1);
          sounds.play("rubble");
          pet.pose.hover = 0;
          pet.pose.lean = 0;
          pet.react({ eyes: "squeeze", mouth: "grin", brows: "none" }, 700);
        },
        tick: (t) => {
          // Deep in the pile, with just the ears out.
          pet.pose.scaleY = 1 - 0.45 * Math.sin(Math.min(1, t * 1.2) * Math.PI);
          grow(1 - Math.sin(Math.min(1, t * 2) * Math.PI) * 0.25);
        },
      },
      {
        ms: 2300,
        enter: () => {
          burst(8, 0.7);
          sounds.play("pop");
          pet.pose.scaleY = 1;
          pet.react({ eyes: "star", mouth: "laugh", brows: "raised", blush: true }, 2300);
          pet.say(pick(["Again! AGAIN! 🦊", "I'm a leaf now. Respect me. 🍂"]), 2300);
        },
        tick: (t) => {
          pet.pose.lean = Math.sin(t * Math.PI * 12) * 0.08 * (1 - t); // Shaking them off.
          grow(1 - ease(clamp(t * 3 - 2, 0, 1)));
        },
      },
    ],
    () => clear(pet, pile),
  );
}
