/**
 * What Gloop does for fun as a person: circus tricks with the tiny slime, a
 * fish made of water, and homework on how to be human.
 */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp, pick, randomBetween } from "../shared/math";
import { ease, every, Sequence, type Activity, type PetHandle, type Step } from "./hobbies";
import { drawTinySlime, HAND, PersonBody } from "./personBody";
import { sounds } from "./sounds";

const TAU = Math.PI * 2;
const WATER = 0x8fd6f5;
const WATER_LINE = 0x3a86c0;
const pen = (width: number, color: number) => ({ width, color, cap: "round", join: "round" }) as const;

/** The parts of the body it plays with; undefined if it's wearing one of the user's pictures. */
const bodyOf = (pet: PetHandle): PersonBody | undefined => (pet.body instanceof PersonBody ? pet.body : undefined);

function place(pet: PetHandle, prop: Container, at: Point): void {
  pet.effects.thing(prop, at, { lifeMs: 60_000, fade: "none", front: true });
}

function clear(pet: PetHandle, prop: Container): void {
  if (prop.destroyed) return;
  if (prop.parent) pet.effects.remove(prop);
  else prop.destroy({ children: true });
}

/** Throws the tiny slime higher and higher. It has never missed a landing. Almost. */
export function tinyCircus(pet: PetHandle): Activity {
  const tiny = drawTinySlime();
  const hold = (held: boolean): void => bodyOf(pet)?.holdSlime(held);
  const palm: Point = { x: HAND.x + 2.6, y: HAND.y - 1 };
  const crown: Point = { x: 0, y: -112 };
  const toss = (from: Point, to: Point, height: number, flips: number, ms: number, last = false): Step => ({
    ms,
    enter: () => {
      sounds.play("boing");
      pet.react({ eyes: "sparkle", mouth: "o", brows: "raised" }, ms);
    },
    tick: (t) => {
      if (tiny.destroyed) return;
      const x = from.x + (to.x - from.x) * t;
      const y = from.y + (to.y - from.y) * t - 4 * t * (1 - t) * height;
      tiny.position.copyFrom(pet.toGlobal({ x, y }));
      tiny.rotation = ease(t) * flips * TAU;
      // Long on the way up and down, round at the top.
      const speed = Math.abs(1 - 2 * t);
      tiny.scale.set((1 - speed * 0.16) * pet.scale, (1 + speed * 0.2) * pet.scale);
      // Knees give a little with every throw and every catch.
      pet.pose.scaleY = 1 - Math.max(0, 1 - t * 6) * 0.06 - (last ? 0 : Math.max(0, t * 6 - 5) * 0.05);
    },
  });
  return new Sequence(
    [
      {
        ms: 1200,
        enter: () => {
          hold(false);
          place(pet, tiny, pet.toGlobal(palm));
          pet.react({ eyes: "happy", mouth: "grin", brows: "none" }, 1200);
          pet.say(pick(["Ladies, gentlemen and cursors...", "No net. No fear. No bones. 🎪"]), 2000);
        },
        tick: (t) => {
          if (tiny.destroyed) return;
          tiny.position.copyFrom(pet.toGlobal(palm));
          const wobble = Math.sin(t * Math.PI * 6) * 0.12;
          tiny.scale.set((1 + wobble) * pet.scale, (1 - wobble) * pet.scale);
        },
      },
      toss(palm, palm, 46, 1, 760),
      toss(palm, palm, 78, -2, 940),
      toss(palm, crown, 96, 3, 1150, true),
      {
        ms: 2600,
        enter: () => {
          sounds.play("chime");
          pet.effects.sparkles(pet.toGlobal(crown), 12, 26 * pet.scale, [0xffd35c, 0xffffff, WATER]);
          pet.react({ eyes: "star", mouth: "laugh", brows: "none", blush: true }, 2600);
          pet.say(pick(["TA-DA! It takes after me. 🎪", "Perfect landing! Applause is accepted in water."]), 2600);
        },
        tick: (t) => {
          const settle = Math.exp(-t * 7) * Math.cos(t * 34) * 0.4;
          pet.pose.lean = Math.sin(t * TAU * 1.5) * 0.05 * (1 - t);
          const body = bodyOf(pet);
          if (body) body.wave = Math.sin(clamp(t * 1.4, 0, 1) * Math.PI);
          if (tiny.destroyed) return;
          tiny.position.copyFrom(pet.toGlobal(crown));
          tiny.scale.set((1 + settle) * pet.scale, (1 - settle) * pet.scale);
        },
      },
      toss(crown, palm, 14, 0, 520),
    ],
    () => {
      const body = bodyOf(pet);
      if (body) body.wave = 0;
      hold(true);
      clear(pet, tiny);
    },
  );
}

function drawFish(): { view: Container; tail: Graphics } {
  const tail = new Graphics()
    .moveTo(0, 0)
    .quadraticCurveTo(-10, -11, -19, -11)
    .quadraticCurveTo(-13, 0, -19, 11)
    .quadraticCurveTo(-10, 11, 0, 0)
    .closePath()
    .fill({ color: WATER, alpha: 0.85 })
    .stroke(pen(1.6, WATER_LINE));
  tail.position.set(-14, 0);
  const body = new Graphics()
    .moveTo(-4, -10)
    .quadraticCurveTo(2, -19, 9, -9)
    .closePath()
    .fill({ color: WATER, alpha: 0.85 })
    .stroke(pen(1.6, WATER_LINE))
    .moveTo(-17, 0)
    .bezierCurveTo(-10, -14, 12, -14, 21, 0)
    .bezierCurveTo(12, 14, -10, 14, -17, 0)
    .closePath()
    .fill({ color: 0xb4e6fb, alpha: 0.92 })
    .stroke(pen(1.6, WATER_LINE))
    .moveTo(-8, -5.6)
    .quadraticCurveTo(0, -9.6, 8, -6.6)
    .stroke(pen(2, 0xffffff))
    .circle(12, -2, 2)
    .fill(0x1d2030)
    .circle(12.6, -2.7, 0.7)
    .fill(0xffffff);
  return { view: new Container({ children: [tail, body] }), tail };
}

/** Shapes a fish out of water, which swims around it once or twice. */
export function waterFish(pet: PetHandle): Activity {
  const { view, tail } = drawFish();
  const LAPS = 2;
  const spray = every(170, () => {
    if (!view.destroyed) pet.effects.drip({ x: view.x, y: view.y + 6 }, randomBetween(-0.05, 0.05), WATER);
  });
  const swim = (t: number): void => {
    if (view.destroyed) return;
    const angle = -Math.PI / 2 + t * TAU * LAPS;
    const at = pet.toGlobal({ x: Math.cos(angle) * 64, y: -78 + Math.sin(angle) * 26 });
    view.position.copyFrom(at);
    // Smaller and fainter on the far side, so it seems to go around.
    const near = 0.86 + Math.sin(angle) * 0.18;
    const heading = -Math.sin(angle);
    view.scale.set((heading < 0 ? -1 : 1) * Math.max(0.35, Math.abs(heading)) * near * pet.scale, near * pet.scale);
    view.alpha = 0.72 + Math.sin(angle) * 0.28;
    tail.skew.y = Math.sin(t * 90) * 0.35;
  };
  return new Sequence(
    [
      {
        ms: 1300,
        enter: () => {
          pet.react({ eyes: "half", mouth: "smile", brows: "focused" }, 1300);
          pet.say(pick(["Watch the water. No, not the glass. 🐟", "One drop, a bit of patience, and..."]), 2000);
          place(pet, view, pet.toGlobal({ x: 0, y: -104 }));
          view.scale.set(0);
          sounds.play("pop");
        },
        tick: (t) => {
          const body = bodyOf(pet);
          if (body) body.wave = ease(Math.min(1, t * 1.6)) * 0.8;
          if (view.destroyed) return;
          swim(0);
          const grown = ease(clamp(t * 1.4 - 0.4, 0, 1));
          view.scale.set(view.scale.x * grown, view.scale.y * grown);
        },
      },
      {
        ms: 5200,
        enter: () => pet.react({ eyes: "sparkle", mouth: "smile", brows: "raised" }, 5200),
        tick: (t, deltaMs) => {
          swim(ease(t));
          spray(t, deltaMs);
          pet.pose.lean = Math.cos(-Math.PI / 2 + ease(t) * TAU * LAPS) * 0.05;
        },
      },
      {
        ms: 1900,
        enter: () => {
          if (!view.destroyed) pet.effects.splash({ x: view.x, y: view.y }, 0, -0.5, WATER, 18, 1.3);
          clear(pet, view);
          sounds.play("splash");
          pet.react({ eyes: "happy", mouth: "laugh", brows: "none", blush: true }, 1900);
          pet.say(
            pick([
              "And back to being rain. No fish were harmed. 💧",
              "It never says goodbye. Typical fish.",
              "He'll be back. He lives in your glass.",
            ]),
            2600,
          );
        },
        tick: (t) => {
          const body = bodyOf(pet);
          if (body) body.wave = 0.8 * (1 - ease(Math.min(1, t * 2)));
        },
      },
    ],
    () => {
      const body = bodyOf(pet);
      if (body) body.wave = 0;
      clear(pet, view);
    },
  );
}

function drawBook(): { view: Container; page: Graphics } {
  const cover = new Graphics()
    .roundRect(-21, -13, 42, 27, 3)
    .fill(0x3c5ea9)
    .stroke(pen(1.6, 0x1a2c5c))
    .poly([-18.5, -11, -1, -9, -1, 11.4, -18.5, 10])
    .fill(0xfffaf0)
    .poly([18.5, -11, 1, -9, 1, 11.4, 18.5, 10])
    .fill(0xfffaf0);
  for (const s of [-1, 1])
    for (const y of [-5, -1, 3])
      cover
        .moveTo(s * 4, y + 0.6)
        .lineTo(s * 15, y)
        .stroke(pen(1.1, 0xb9b3a4));
  const page = new Graphics().poly([0, -9, 17.5, -11, 17.5, 10, 0, 11.4]).fill(0xffffff).stroke(pen(0.8, 0xcfc8b6));
  return { view: new Container({ children: [cover, page] }), page };
}

/** Reads up on being a person, and has a few comments. */
export function humanLessons(pet: PetHandle): Activity {
  const { view, page } = drawBook();
  const notes = [
    "Chapter 1: 'I'm on my way' means still in the shower. Noted. 📖",
    "It says here people pay to run without going anywhere. A treadmill. Unbelievable. 📖",
    "'Let's meet up sometime.' Translation: never. Got it. 📖",
    "They put water in little bottles... and forget to drink it. This chapter is about you. 📖",
    "Small talk: name today's weather to someone standing in it. 📖",
    "People say 'no worries' when there are, in fact, worries. 📖",
    "Humans are 60% water. So we're practically cousins! 📖",
  ];
  const first = Math.floor(Math.random() * notes.length);
  const hold = (t: number): void => {
    if (view.destroyed) return;
    view.position.copyFrom(pet.toGlobal({ x: 0, y: -36 + Math.sin(t * TAU) * 0.8 }));
    view.scale.set(pet.scale);
  };
  const read = (i: number): Step => ({
    ms: 3500,
    enter: () => {
      sounds.play("pop");
      pet.react(
        i === 0 ? { eyes: "wide", mouth: "o", brows: "raised" } : { eyes: "half", mouth: "smirk", brows: "raised" },
        3300,
      );
      pet.say(notes[(first + i) % notes.length], 3300);
    },
    tick: (t) => {
      hold(t);
      pet.pose.lean = Math.sin(t * TAU) * 0.018;
      // A page turns, right to left, before the next bit.
      if (!page.destroyed) page.scale.x = 1 - 2 * ease(clamp(t * 6, 0, 1));
    },
  });
  return new Sequence(
    [
      {
        ms: 1300,
        enter: () => {
          bodyOf(pet)?.holdSlime(false);
          place(pet, view, pet.toGlobal({ x: 0, y: -36 }));
          pet.react({ eyes: "normal", mouth: "smile", brows: "raised" }, 1300);
          pet.say(pick(["'How to Be a Person', volume one.", "Homework time. Being human is complicated."]), 2000);
        },
        tick: (t) => {
          hold(0);
          if (!view.destroyed) view.scale.set(ease(Math.min(1, t * 3)) * pet.scale);
        },
      },
      read(0),
      read(1),
      {
        ms: 1500,
        enter: () => {
          pet.react({ eyes: "happy", mouth: "grin", brows: "none" }, 1500);
          pet.say(pick(["Being a slime came with fewer instructions.", "I give it four stars. Too many knees."]), 2400);
        },
        tick: (t) => {
          hold(0);
          if (!view.destroyed) view.scale.set((1 - ease(clamp(t * 3 - 1, 0, 1))) * pet.scale);
        },
      },
    ],
    () => {
      bodyOf(pet)?.holdSlime(true);
      clear(pet, view);
    },
  );
}
