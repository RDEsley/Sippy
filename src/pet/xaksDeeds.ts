/**
 * The days when Xaks stops smiling: what happens to whoever
 * comes for his daughter and to whoever throws him at a wall, who gets to your cursor before a fist of fire does, and
 * what one swing does to a bad sky. His ultimate is in xaksWill.ts.
 */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp, pick, randomBetween } from "../shared/math";
import { ease, every, Sequence, type Activity, type PetHandle, type Step } from "./hobbies";
import { easeIn, easeOut, glow, part, Props, stageFor, TAU } from "./showKit";
import { sounds } from "./sounds";
import { drawFist, drawGlass, drawRays, drawRock, drawSailor, drawSleeper, ROCK } from "./xaksArt";
import { FaintedCursor, throwWater } from "./xaksFaint";
import { Aura, Blaze, HAKI, haze, Lightning, pulse, slash, unleash } from "./xaksHaki";
import { atEase, carry, hold, roomySide } from "./xaksPlay";

const PI = Math.PI;

// --- Water fixes everything -------------------------------------------------------------

/** He throws a glass of water on whoever fainted by accident. Nothing happens if nobody did. */
function rescue(pet: PetHandle, victim: () => FaintedCursor | null, words: string, otherwise: string): Step {
  const s = pet.scale;
  const lasts = 2700;
  let thrown = false;
  return {
    ms: lasts,
    enter: () => {
      carry(pet, drawGlass());
      hold(pet, { hand: { x: -28, y: -52 } });
      pet.react({ eyes: "normal", mouth: "smile", brows: "raised" }, 2600);
      sounds.play("pop");
    },
    tick: (t, deltaMs) => {
      const friend = victim();
      friend?.update(deltaMs);
      if (!friend) {
        if (t > 0.3 && !thrown) {
          thrown = true;
          pet.say(otherwise, 2600);
        }
        return;
      }
      if (friend.awake) return;
      const from = pet.toGlobal({ x: -8, y: -86 });
      const far = Math.hypot(friend.at.x - from.x, friend.at.y - from.y);
      const flight = 0.17 + Math.min(0.2, far / 5000);
      if (t > 0.26 && !thrown) {
        thrown = true;
        hold(pet, { hand: { x: -4, y: -80 } });
        carry(pet, null);
        throwWater(pet, from, () => friend.at, flight * lasts, clamp(far * 0.24, 50 * s, 230 * s));
        sounds.play("whoosh");
      } else if (t > 0.26 + flight) {
        friend.wake();
        pet.say(words, 2400);
        pet.react({ eyes: "happy", mouth: "grin", brows: "none" }, 2400);
      }
    },
  };
}

// --- His daughter ---------------------------------------------------------------------

const CREW = [
  [0xf0c39c, 0x3a2a24],
  [0x9a6240, 0x1f1a22],
  [0xf6d3b4, 0xc98a3c],
  [0xc68a5e, 0x2a2230],
  [0xe8b48c, 0x7a3f2a],
] as const;

/**
 * Sailors from one end of your screen to the other, and they came for his
 * daughter. She sleeps on a stone in the middle, and he's standing in front
 * of her. He tells them once. Your cursor was standing too close.
 */
export function protectHer(pet: PetHandle): Activity {
  const props = new Props(pet);
  const s = pet.scale;
  const side = roomySide(pet);
  const area = pet.screens.areaAt(pet.x);
  const [left, right] = [area.x, area.x + area.width];
  /** Never too close to an edge: there have to be sailors on both sides. */
  const post = clamp(pet.x, left + area.width * 0.32, right - area.width * 0.32);
  const middle = post - side * 34 * s;
  const rock = drawRock();
  const girl = drawSleeper();
  const crew = ([-1, 1] as const).flatMap((way) => {
    const from = 196 * s;
    const room = (way > 0 ? right - middle : middle - left) - from - 24 * s;
    const count = clamp(Math.floor(room / (54 * s)) + 1, 2, 8);
    return Array.from({ length: count }, (_, i) => {
      const [skin, hair] = CREW[(i * 2 + (way > 0 ? 1 : 0)) % CREW.length];
      const sailor = drawSailor(skin, hair, i === 0);
      const back = i % 2 === 1;
      const size = s * (i === 0 ? 1.12 : back ? 0.86 : 1);
      const x = middle + way * (from + (count > 1 ? (i / (count - 1)) * Math.max(0, room) : 0));
      return { ...sailor, way, i, size, x, y: pet.ground - (back ? 7 * s : 0), out: false };
    });
  });
  const walk = 420 * s;
  let aura: Aura;
  let victim: FaintedCursor | null = null;
  let fell = false;
  let ms = 0;
  let restless = 0;

  const sleep = (deltaMs: number): void => {
    ms += deltaMs;
    girl.breathe(ms, restless);
    victim?.update(deltaMs);
  };
  const zzz = every(1500, () =>
    pet.effects.emote({ x: middle - side * 62 * s, y: pet.ground - (ROCK + 40) * s }, "z", 0xdfe8ff),
  );
  /** The stone comes out of the ground with both of them on it. */
  const raise = (k: number): void => {
    rock.scale.y = Math.max(0.01, k) * s;
    girl.view.y = pet.ground - ROCK * k * s;
    girl.view.alpha = part(k, 0.4, 0.9);
    pet.pose.hover = ROCK * k * s;
  };

  return new Sequence(
    [
      { ms: 6000, until: (deltaMs) => pet.walkTowards(post, 0.16 * s, deltaMs) },
      {
        ms: 2600,
        enter: () => {
          rock.scale.set(s, 0.01);
          props.add(rock, { x: middle, y: pet.ground });
          girl.view.scale.set(side * s, s);
          props.add(girl.view, { x: middle - side * 34 * s, y: pet.ground });
          pet.react({ eyes: "half", mouth: "smile", brows: "none", blush: true }, 2600);
          pet.say("Sleep, Iara. I'm right here.", 2500);
          sounds.play("knock1");
        },
        tick: (t, deltaMs) => {
          raise(ease(part(t, 0, 0.3)));
          sleep(deltaMs);
          zzz(t, deltaMs);
        },
      },
      {
        // They come from everywhere.
        ms: 3000,
        enter: () => {
          for (const { view, size, x, y, way } of crew) {
            view.scale.set(-way * size, size);
            view.alpha = 0;
            props.add(view, { x: x + way * walk, y }, { front: true });
          }
          pet.react({ eyes: "closed", mouth: "flat", brows: "none" }, 3200);
        },
        tick: (t, deltaMs) => {
          sleep(deltaMs);
          for (const { view, x, y, way, i, step } of crew) {
            const k = part(t, i * 0.03, 0.72 + i * 0.03);
            view.x = x + way * walk * (1 - k);
            view.y = y - (k < 1 ? Math.abs(Math.sin(ms / 95 + i)) * 3 * s : 0);
            view.alpha = part(t, i * 0.03, 0.14 + i * 0.03);
            step(k < 1 ? ms + i * 60 : 0);
          }
          restless = ease(part(t, 0.4, 1));
        },
      },
      {
        // He tells them. Once.
        ms: 6400,
        enter: () => {
          aura = new Aura(pet, props);
          pet.react({ eyes: "normal", mouth: "flat", brows: "angry" }, 6600);
          pet.say(
            "This girl is my daughter. She's my family... If you want to take her from me, you'll have to get through me first.",
            6300,
          );
          hold(pet, { rest: "hilt", will: 0.3 });
        },
        tick: (t, deltaMs) => {
          sleep(deltaMs);
          aura.update(0.15 + 0.4 * ease(t), deltaMs);
          if (t > 0.8) for (const { show } of crew) show("scared");
          if (t > 0.8) for (const { view, x, i } of crew) view.x = x + Math.sin(ms / 28 + i) * 1.3 * s;
        },
      },
      {
        ms: 480,
        enter: () => {
          pet.react({ eyes: "normal", mouth: "flat", brows: "angry" }, 5000);
          sounds.play("gather");
        },
        tick: (t, deltaMs) => {
          sleep(deltaMs);
          aura.update(0.55 + 0.45 * t, deltaMs);
        },
      },
      {
        ms: 4200,
        enter: () => {
          hold(pet, { rest: "hilt", will: 1 });
          unleash(pet, 1, 3900);
          sounds.play("bigBoom");
          sounds.play("greatBeam");
        },
        tick: (t, deltaMs) => {
          restless *= 0.9;
          sleep(deltaMs);
          aura.update(1 - easeIn(part(t, 0.65, 1)), deltaMs);
          // The wave reaches the closest ones first.
          for (const one of crew) {
            const from = 0.04 + one.i * 0.035;
            const k = part(t, from, from + 0.13);
            if (k <= 0) continue;
            one.view.x = one.x + one.way * easeOut(k) * 26 * s;
            one.view.rotation = one.way * easeIn(k) * (PI / 2);
            one.view.y = one.y - Math.sin(k * PI) * 34 * s - k * 10 * one.size;
            if (one.out) continue;
            one.out = true;
            one.show("out");
            if (one.i % 2 === 0) sounds.play("pop");
          }
          if (!fell && t > 0.16) {
            fell = true;
            if (pet.dropCursor()) victim = new FaintedCursor(pet, props);
          }
        },
      },
      {
        ms: 2500,
        enter: () => {
          aura.remove();
          hold(pet, null);
          pet.react({ eyes: "wide", mouth: "o", brows: "raised", sweat: true }, 2400);
          pet.say(victim ? "Oh no. Not you! ...Sorry. Sorry!" : "...She didn't even blink. That's my girl.", 2500);
        },
        tick: (t, deltaMs) => {
          sleep(deltaMs);
          zzz(t, deltaMs);
        },
      },
      (() => {
        const step = rescue(
          pet,
          () => victim,
          "There. You can stay, if you whisper. 💧",
          "Nobody wakes her up. Not even the sea.",
        );
        const { tick } = step;
        return {
          ...step,
          tick: (t: number, deltaMs: number) => {
            tick?.(t, deltaMs);
            // It has already been told about the cursor.
            ms += deltaMs;
            girl.breathe(ms, 0);
          },
        };
      })(),
      {
        // They wake up with a headache, and leave on tiptoe.
        ms: 3400,
        enter: () => {
          atEase(pet);
          pet.react({ eyes: "happy", mouth: "smile", brows: "none", blush: true }, 3400);
          for (const { show } of crew) show("sorry");
        },
        tick: (t, deltaMs) => {
          sleep(deltaMs);
          zzz(t, deltaMs);
          for (const { view, x, y, way, i, size, step } of crew) {
            const up = ease(part(t, 0, 0.16));
            const k = part(t, 0.2, 0.86);
            view.rotation = way * (1 - up) * (PI / 2);
            view.scale.x = (up < 1 ? -way : way) * size;
            view.x = x + way * (26 * s + k * walk);
            view.y = y - (1 - up) * 10 * size - (k > 0 ? Math.abs(Math.sin(ms / 170 + i)) * 4 * s : 0);
            step(k > 0 ? ms * 0.6 : 0);
            view.alpha = 1 - part(t, 0.66, 0.86);
          }
          raise(1 - ease(part(t, 0.86, 1)));
        },
      },
    ],
    () => {
      props.clear();
      atEase(pet);
    },
  );
}

// --- You can't throw a captain ---------------------------------------------------------------

/** Where he was a moment ago: a cut in the air, and a few red sparks. */
export function vanishFrom(pet: PetHandle, at: Point): void {
  const s = pet.scale;
  for (const [dx, dy] of [
    [-46, -58],
    [52, -34],
    [-20, 62],
  ])
    slash(pet, { x: at.x - dx * s, y: at.y - dy * s }, { x: at.x + dx * s, y: at.y + dy * s }, 13 * s, 340);
  pet.effects.ring(at, HAKI.bright, 74 * s, 380, 5);
  pet.effects.sparkles(at, 12, 46 * s, [HAKI.bright, 0xffffff, HAKI.black]);
  sounds.play("pierce");
}

/**
 * Somebody threw him at a wall, or at the top of the screen. He was never
 * there. And if they threw him hard, he'd like a word with their cursor.
 */
export function neverHit(pet: PetHandle, hard: boolean): Activity {
  const props = new Props(pet);
  let aura: Aura | null = null;
  let victim: FaintedCursor | null = null;
  let fell = false;
  const arrive: Step = {
    ms: hard ? 700 : 1700,
    enter: () => {
      pet.pose.alpha = 0;
      vanishFrom(pet, pet.toGlobal({ x: 0, y: -52 }));
      hold(pet, { will: hard ? 0.5 : 0.35, rest: "hilt" }, true);
      pet.react(
        hard ? { eyes: "closed", mouth: "flat", brows: "focused" } : { eyes: "half", mouth: "smirk", brows: "raised" },
        hard ? 1100 : 1900,
      );
      if (!hard) pet.say(pick(["Behind you.", "You threw my shadow.", "Nice throw. Wrong place."]), 1800);
    },
    tick: (t, deltaMs) => {
      pet.pose.alpha = part(t, 0.02, hard ? 0.2 : 0.09);
      if (!hard) return;
      aura ??= new Aura(pet, props);
      aura.update(0.7 * ease(t), deltaMs);
    },
  };
  const answer: Step[] = [
    {
      ms: 3200,
      enter: () => {
        hold(pet, { rest: "hilt", will: 1 });
        pet.react({ eyes: "normal", mouth: "flat", brows: "angry" }, 3000);
        pet.say(
          pick(["That's not how you greet a captain.", "My turn.", "The sea tried that once. Ask it how it went."]),
          2600,
        );
        unleash(pet, 0.85, 2900);
        sounds.play("bigBoom");
        sounds.play("greatBeam");
      },
      tick: (t, deltaMs) => {
        aura?.update(1 - easeIn(part(t, 0.6, 1)), deltaMs);
        if (!fell && t > 0.06) {
          fell = true;
          if (pet.dropCursor()) victim = new FaintedCursor(pet, props);
        }
        victim?.update(deltaMs);
      },
    },
    {
      ms: 1700,
      enter: () => {
        aura?.remove();
        hold(pet, null);
        pet.react({ eyes: "closed", mouth: "smile", brows: "none" }, 1700);
      },
      tick: (_t, deltaMs) => victim?.update(deltaMs),
    },
    rescue(pet, () => victim, "Up you get. No hard feelings. 💧", "No hard feelings. Just warn me next time."),
    { ms: 900, enter: () => atEase(pet), tick: (_t, deltaMs) => victim?.update(deltaMs) },
  ];
  return new Sequence(hard ? [arrive, ...answer] : [arrive], () => {
    pet.pose.alpha = 1;
    props.clear();
    atEase(pet);
  });
}

// --- That's enough ----------------------------------------------------------------------

const MAGMA = [0xb3200c, 0xff6a1f, 0xffd15c] as const;

/** Half of a fist, on one side (-1 or 1) of a crooked cut. */
function halfFist(side: 1 | -1): Container {
  const fist = drawFist();
  const mask = new Graphics()
    .poly([side * 200, -200, 34, -200, 6, -40, 12, -10, -14, 50, -30, 200, side * 200, 200])
    .fill(0xffffff);
  fist.mask = mask;
  const edge = new Graphics();
  for (const [width, color] of [
    [9, MAGMA[1]],
    [3.4, 0xfff0c0],
  ])
    edge.moveTo(15, -84).lineTo(6, -40).lineTo(12, -10).lineTo(-14, 48).stroke({ width, color, join: "round" });
  return new Container({ children: [mask, fist, edge] });
}

/** A fist of fire falls on your cursor. He gets there first. */
export function friendInNeed(pet: PetHandle): Activity {
  const props = new Props(pet);
  const s = pet.scale;
  const { left, right, top } = stageFor(pet);
  const size = 0.86 * s;
  const halves = ([-1, 1] as const).map((side) => ({ side, view: halfFist(side) }));
  const whole = drawFist();
  const fire = new Blaze(118, 230, 9, MAGMA);
  fire.view.y = -34;
  const fist = new Container({ children: [fire.view, whole] });
  const heat = haze(190 * s, 0xff5a1a, 0.045, 18);
  const storm = new Lightning(0.6 * s, pet.ground + 3);
  let ms = 0;
  let warned = false;
  let sheathed = false;
  let from: Point = { x: 0, y: 0 };
  /** Where his feet are: next to your cursor, so the cape covers it. */
  const feet = { x: pet.x, y: pet.ground };
  const post = (): Point => {
    const cursor = pet.chaseCursor() ?? { x: pet.x, y: pet.ground };
    return {
      x: clamp(cursor.x - 30 * s, left + 70 * s, right - 70 * s),
      y: clamp(cursor.y + 46 * s, Math.min(pet.ground, top + 290 * s), pet.ground),
    };
  };
  const stand = (): void => {
    pet.setX(feet.x);
    pet.pose.hover = Math.max(0, pet.ground - feet.y);
  };
  const guard = (deltaMs: number, slow: number): void => {
    const to = post();
    const k = 1 - Math.exp(-deltaMs / slow);
    feet.x += (to.x - feet.x) * k;
    feet.y += (to.y - feet.y) * k;
    stand();
  };
  /** Where steel and fire meet. */
  const clash = (): Point => ({ x: feet.x + 2 * s, y: feet.y - 97 * s });
  const sparks = every(60, () => pet.effects.sparkles(clash(), 2, 44 * s, [0xffd15c, 0xffffff, HAKI.bright]));
  const crackle = every(130, () => storm.burst(clash(), { x: 34 * s, y: 4 * s }, 2, 120 * s, 7 * s));

  return new Sequence(
    [
      {
        // It gets hot all of a sudden.
        ms: 1800,
        enter: () => {
          const { x } = post();
          props.add(heat, { x, y: top });
          fist.scale.set(size);
          props.add(fist, { x, y: top - 200 * s }, { front: true });
          props.add(storm.view, { x: 0, y: 0 }, { front: true });
          pet.react({ eyes: "normal", mouth: "flat", brows: "raised" }, 1800);
          pet.say("...Hm? Who turned up the heat?", 1700);
          sounds.play("rubble");
        },
        tick: (t, deltaMs) => {
          ms += deltaMs;
          const cursor = pet.chaseCursor();
          heat.alpha = ease(t);
          heat.x += (post().x - heat.x) * 0.1;
          if (t > 0.45 && !warned && cursor) {
            warned = true;
            pet.effects.emote({ x: cursor.x, y: cursor.y - 24 }, "❗", MAGMA[1]);
          }
          if (Math.random() < 0.25)
            pet.effects.sparkles({ x: heat.x, y: top + 20 * s }, 1, 90 * s, [MAGMA[1], MAGMA[2]]);
        },
      },
      {
        // One step.
        ms: 560,
        enter: () => {
          const from = { x: pet.x, y: pet.ground - 50 * s };
          const to = post();
          slash(pet, from, { x: to.x, y: to.y - 50 * s }, 26 * s, 420, false);
          pet.effects.dust({ x: pet.x, y: pet.ground }, 0, -1, 8, 24 * s);
          hold(pet, { hand: { x: -22, y: -88 }, blade: 1.57, will: 0.9 });
          pet.react({ eyes: "normal", mouth: "flat", brows: "angry" }, 5200);
          sounds.play("whoosh");
        },
        tick: (t, deltaMs) => {
          ms += deltaMs;
          guard(deltaMs, 55);
          const hit = clash();
          const from = top - 200 * s;
          fist.position.set(hit.x, from + (hit.y - 58 * size - from) * easeIn(t));
          fire.burn(ms, 1);
          heat.position.copyFrom(fist.position);
        },
      },
      {
        // He doesn't move. It doesn't either.
        ms: 2500,
        enter: () => {
          const hit = clash();
          pet.pose.headroom = 320 * s;
          pet.effects.flash(200, 0xffc890, 0.3);
          pet.effects.shake(10, 900);
          pet.effects.ring(hit, 0xffffff, 150 * s, 420, 6);
          pet.effects.ring(hit, HAKI.bright, 230 * s, 640, 5);
          pet.say("That's far enough.", 2200);
          sounds.play("clack");
          sounds.play("bigBoom");
        },
        tick: (t, deltaMs) => {
          ms += deltaMs;
          guard(deltaMs, 80);
          const hit = clash();
          fist.position.set(hit.x + Math.sin(ms / 17) * 1.8 * s, hit.y - 58 * size + Math.sin(ms / 23) * 1.4 * s);
          fire.burn(ms, 0.9 + 0.2 * Math.sin(ms / 80));
          heat.position.copyFrom(hit);
          sparks(t, deltaMs);
          crackle(t, deltaMs);
          storm.update(deltaMs);
        },
      },
      {
        ms: 340,
        enter: () => {
          const hit = clash();
          hold(pet, { hand: { x: 8, y: -72 }, blade: 0.5, will: 1 }, true);
          slash(pet, { x: hit.x - 40 * s, y: hit.y + 40 * s }, { x: hit.x + 48 * s, y: hit.y - 230 * s }, 30 * s, 460);
          sounds.play("pierce");
        },
        tick: (_t, deltaMs) => {
          ms += deltaMs;
          guard(deltaMs, 80);
          storm.update(deltaMs);
          fire.burn(ms, 0.6);
        },
      },
      {
        // It cools down on both sides of him, and what's left is rain.
        ms: 2100,
        enter: () => {
          const at = { x: fist.x, y: fist.y };
          props.remove(fist);
          for (const { view } of halves) {
            view.scale.set(size);
            props.add(view, at, { front: true });
          }
          from = { ...feet };
          pet.effects.flash(220, 0xffe2c0, 0.3);
          pet.effects.shake(8, 420);
          pet.pose.headroom = 0;
          sounds.play("boom");
        },
        tick: (t, deltaMs) => {
          storm.update(deltaMs);
          for (const { view, side } of halves) {
            const age = t * 2100;
            view.x = from.x + side * (16 + age * 0.115) * s;
            view.y = from.y - 97 * s - 58 * size - 34 * Math.sin(part(t, 0, 0.3) * PI) * s + easeIn(t) * 130 * s;
            view.rotation = side * t * 0.9;
            view.tint = t > 0.3 ? 0x9aa4b4 : 0xffffff;
            view.alpha = 1 - part(t, 0.4, 0.72);
            if (t > 0.12 && t < 0.72 && Math.random() < 0.34)
              pet.effects.dust({ x: view.x, y: view.y }, 0, -1, 2, 40 * s);
            if (t > 0.3 && Math.random() < 0.5)
              pet.effects.drip({ x: view.x + randomBetween(-60, 60) * s, y: view.y + 10 * s });
          }
          heat.alpha = 1 - part(t, 0, 0.4);
          // Down slowly, on his own cape.
          feet.y = from.y + (pet.ground - from.y) * ease(part(t, 0.12, 0.95));
          stand();
          if (t > 0.5 && !sheathed) {
            sheathed = true;
            hold(pet, { rest: "hilt", will: 0.3 });
            sounds.play("clack");
          }
        },
      },
      {
        ms: 3400,
        enter: () => {
          for (const { view } of halves) props.remove(view);
          feet.y = pet.ground;
          stand();
          hold(pet, null);
          pet.react({ eyes: "happy", mouth: "grin", brows: "none" }, 3200);
          pet.effects.sparkles(pet.toGlobal({ x: 30, y: -60 }), 8, 40 * s, [0x8fd8ff, 0xffffff]);
          sounds.play("chime");
          pet.say(
            pick([
              "This fight is over. Go have some water. 💧",
              "Are you hurt? No? Then it was worth it.",
              "Nobody burns a friend of mine. Not even the weather.",
            ]),
            3400,
          );
        },
      },
    ],
    () => {
      props.clear();
      atEase(pet);
    },
  );
}

// --- The sky ------------------------------------------------------------------------------

/** Half of a bank of clouds, `wide` px long, from a clean cut at (0, 0) towards one side. */
function drawBank(side: 1 | -1, wide: number, high: number): Container {
  const g = new Graphics();
  for (const [color, reach] of [
    [0x4a5468, 1],
    [0x66728a, 0.76],
    [0x8a97ae, 0.5],
  ]) {
    const step = high * 0.62;
    g.rect(side < 0 ? -wide : 0, -40, wide, 40 + high * reach * 0.42);
    for (let i = 0; i * step < wide + step; i++) {
      const r = high * reach * (0.34 + 0.14 * Math.sin(i * 2.3 + reach * 7));
      g.ellipse(side * i * step, high * reach * 0.42, r * 1.7, r);
    }
    g.fill(color);
  }
  // Both halves are the same at the cut, so nobody sees it until he does.
  const mask = new Graphics().rect(side < 0 ? -wide * 2 : 0, -60, wide * 2, high * 2).fill(0xffffff);
  g.mask = mask;
  return new Container({ children: [mask, g] });
}

/** Bad weather all over the screen. One swing, one click, and the sky remembers its manners. */
export function splitTheSky(pet: PetHandle): Activity {
  const props = new Props(pet);
  const { left, right, top, width, height } = stageFor(pet);
  const s = pet.scale;
  const x = pet.x;
  const banks = ([-1, 1] as const).map((side) => ({
    side,
    wide: side < 0 ? x - left : right - x,
    view: drawBank(side, Math.max(1, side < 0 ? x - left : right - x) + 60, height * 0.24),
  }));
  const sky = new Container({ children: banks.map(({ view }) => view) });
  const rays = drawRays(width + height, 26, 0xffe39a, 0.26);
  const sun = new Container({
    children: [rays, haze(height * 0.3, 0xffc35c, 0.05, 16), glow(60 * s, 0xffd98a, 0xfff8e2)],
  });
  const mask = new Graphics().rect(left - x, 0, width, height).fill(0xffffff);
  const scene = new Container({ children: [mask, sun, sky] });
  scene.mask = mask;
  const rain = every(26, () =>
    pet.effects.drip({ x: randomBetween(left, right), y: top + height * randomBetween(0.1, 0.2) }),
  );
  return new Sequence(
    [
      {
        ms: 2800,
        enter: () => {
          sky.y = -height * 0.42;
          sun.visible = false;
          props.add(scene, { x, y: top });
          pet.react({ eyes: "half", mouth: "flat", brows: "none" }, 2800);
          pet.say("The sky woke up in a bad mood.", 2600);
          sounds.play("rubble");
        },
        tick: (t, deltaMs) => {
          sky.y = -height * 0.42 * (1 - easeOut(part(t, 0, 0.7)));
          if (t > 0.5) rain(t, deltaMs);
        },
      },
      {
        ms: 1300,
        enter: () => {
          hold(pet, { rest: "hilt", will: 0.6 });
          pet.react({ eyes: "closed", mouth: "flat", brows: "focused" }, 1300);
          sounds.play("clack");
        },
        tick: rain,
      },
      {
        ms: 480,
        enter: () => {
          hold(pet, { hand: { x: 6, y: -76 }, blade: 0.25, will: 1 }, true);
          pet.react({ eyes: "normal", mouth: "flat", brows: "angry" }, 2200);
          slash(pet, pet.toGlobal({ x: 4, y: -60 }), { x, y: top - 60 }, 46 * s, 480);
          pulse(pet, 1.4, 4);
          sounds.play("pierce");
        },
        tick: rain,
      },
      {
        // Nothing happens. He puts the saber away.
        ms: 1500,
        enter: () => {
          hold(pet, { rest: "hilt", will: 0.2 });
          pet.react({ eyes: "closed", mouth: "smile", brows: "none" }, 1800);
        },
        tick: rain,
      },
      {
        // *Click.*
        ms: 2600,
        enter: () => {
          sun.visible = true;
          sounds.play("clack");
          sounds.play("bigBoom");
          pet.effects.flash(320, 0xffffff, 0.3);
          pet.effects.shake(6, 700);
        },
        tick: (t) => {
          for (const { view, side, wide } of banks) {
            view.x = side * (easeOut(part(t, 0, 0.1)) * 14 * s + easeIn(part(t, 0.06, 0.9)) * (wide + 200 * s));
            view.alpha = 1 - 0.5 * part(t, 0.5, 0.9);
          }
          sun.scale.set(0.6 + 0.4 * easeOut(part(t, 0, 0.7)));
          sun.alpha = part(t, 0.04, 0.4);
          rays.rotation = t * (TAU / 26);
        },
      },
      {
        ms: 2800,
        enter: () => {
          hold(pet, null);
          pet.react({ eyes: "happy", mouth: "grin", brows: "none" }, 2700);
          pet.say(
            pick(["There. Blue sky.", "One swing. Don't tell the weather.", "Sorry, clouds. Nothing personal."]),
            2800,
          );
          pet.effects.petals({ x, y: top + 60 }, 24, width * 0.2, [0xffe2a0, 0xffffff, 0xff9aa6]);
          sounds.play("chime");
        },
        tick: (t) => {
          rays.rotation = TAU / 26 + t * (TAU / 26);
          sun.alpha = 1 - ease(part(t, 0.35, 1));
        },
      },
    ],
    () => {
      props.clear();
      atEase(pet);
    },
  );
}
