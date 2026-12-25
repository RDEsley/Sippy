/**
 * The days when Xaks stops smiling: what happens to a marching band at
 * bedtime and to whoever throws him at a wall, who gets to your cursor before a fist of fire does, and
 * what one swing does to a bad sky. His ultimate is in xaksWill.ts.
 */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp, pick, randomBetween } from "../shared/math";
import { ease, every, Sequence, type Activity, type PetHandle, type Step } from "./hobbies";
import { easeIn, easeOut, glow, overshoot, part, Props, stageFor, TAU } from "./showKit";
import { sounds } from "./sounds";
import { drawCrab, drawFist, drawGlass, drawInstrument, drawRays, drawSleeper } from "./xaksArt";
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

// --- Bedtime -------------------------------------------------------------------------

/**
 * His daughter finally fell asleep. Then a marching band of crabs comes down
 * the beach. He doesn't raise his voice: he raises everything else. It's the
 * quietest explosion you'll ever see, and your cursor was standing in it.
 */
export function bedtime(pet: PetHandle): Activity {
  const props = new Props(pet);
  const s = pet.scale;
  const side = roomySide(pet);
  const area = pet.screens.areaAt(pet.x);
  /** Room for the boat behind him. */
  const post = side > 0 ? Math.max(pet.x, area.x + 190 * s) : Math.min(pet.x, area.x + area.width - 190 * s);
  const cradle = drawSleeper();
  const band = (
    [
      [0xe8604a, 0x2f6fc0, 1.2, "horn"],
      [0xf09a3e, 0x3fae7a, 1, "drum"],
      [0x9a6fd0, 0xf0c659, 0.92, "horn"],
      [0x4fa8a0, 0xe8604a, 1.04, "drum"],
      [0xd8608a, 0x5a7fd0, 0.86, "horn"],
    ] as const
  ).map(([shell, scarf, size, kind], i) => {
    const crab = drawCrab(shell, scarf, i === 0);
    const tool = drawInstrument(kind);
    tool.position.set(kind === "drum" ? 0 : 12, kind === "drum" ? -4 : -9);
    crab.view.addChild(tool);
    return { ...crab, tool, kind, i, size: size * s, x: post + side * (150 + i * 62) * s, out: false };
  });
  const far = Math.min(520 * s, area.width * 0.4);
  let aura: Aura;
  let victim: FaintedCursor | null = null;
  let fell = false;
  let ms = 0;
  let restless = 0;

  const sleep = (deltaMs: number): void => {
    ms += deltaMs;
    cradle.breathe(ms, restless);
    victim?.update(deltaMs);
  };
  const zzz = every(1300, () => {
    if (restless < 0.3) pet.effects.emote({ x: post - side * 122 * s, y: pet.ground - 62 * s }, "z", 0xdfe8ff);
  });
  /** One, two, one, two. */
  const march = (loud: number, step: number): void => {
    for (const { view, tool, kind, i, out } of band) {
      if (out) continue;
      view.y = pet.ground - Math.abs(Math.sin(ms / 130 + i)) * 7 * loud * s;
      tool.rotation = Math.sin(ms / 130 + i) * (kind === "drum" ? 0.08 : 0.22) * loud;
      view.rotation = Math.sin(ms / 260 + i) * 0.06 * loud * step;
    }
  };
  const racket = every(230, () => {
    const { x, kind, size } = pick(band);
    const at = { x, y: pet.ground - 40 * size };
    pet.effects.note(at);
    pet.effects.ring(at, kind === "drum" ? 0xffd98a : 0xffffff, 46 * s, 420, 3);
    sounds.play(kind === "drum" ? "knock1" : "boing");
  });

  return new Sequence(
    [
      { ms: 2600, until: (deltaMs) => pet.walkTowards(post, 0.13 * s, deltaMs) },
      {
        ms: 2700,
        enter: () => {
          cradle.view.scale.set(side * s, 0.01);
          props.add(cradle.view, { x: post - side * 100 * s, y: pet.ground });
          pet.react({ eyes: "half", mouth: "smile", brows: "none", blush: true }, 2700);
          pet.say("Shhh. That's Iara, my daughter. It took me nine stories to get her to sleep.", 3000);
        },
        tick: (t, deltaMs) => {
          cradle.view.scale.y = Math.max(0.01, s * overshoot(part(t, 0, 0.24)));
          sleep(deltaMs);
          zzz(t, deltaMs);
        },
      },
      {
        // Here comes the band.
        ms: 3300,
        enter: () => {
          for (const { view, size, x, show } of band) {
            view.scale.set(-side * size, size);
            show("laugh");
            props.add(view, { x: x + side * far, y: pet.ground }, { front: true });
          }
          pet.react({ eyes: "wide", mouth: "flat", brows: "raised", sweat: true }, 2600);
        },
        tick: (t, deltaMs) => {
          sleep(deltaMs);
          for (const { view, x, scuttle, i } of band) {
            const k = part(t, i * 0.04, 0.8 + i * 0.05);
            view.x = x + side * far * (1 - k);
            view.alpha = part(t, 0, 0.12);
            scuttle(k < 0.99 ? ms * 0.5 : 0);
          }
          march(1, 1);
          racket(t, deltaMs);
          restless = ease(part(t, 0.5, 1));
        },
      },
      {
        // He asks nicely. Once.
        ms: 2500,
        enter: () => {
          aura = new Aura(pet, props);
          pet.react({ eyes: "closed", mouth: "flat", brows: "focused" }, 2600);
          pet.say("Boys. I'm only going to whisper this once.", 2400);
          hold(pet, { rest: "hilt", will: 0.35 });
        },
        tick: (t, deltaMs) => {
          sleep(deltaMs);
          march(1.2, 1);
          racket(t, deltaMs);
          aura.update(0.4 * ease(t), deltaMs);
          if (t > 0.72) for (const { show } of band) show("cross");
        },
      },
      {
        ms: 420,
        enter: () => {
          pet.react({ eyes: "normal", mouth: "flat", brows: "angry" }, 5200);
          pet.say("...Bedtime.", 2600);
          for (const { show } of band) show("scared");
          sounds.play("gather");
        },
        tick: (t, deltaMs) => {
          sleep(deltaMs);
          aura.update(0.4 + 0.6 * t, deltaMs);
        },
      },
      {
        // The quietest explosion in the world.
        ms: 4000,
        enter: () => {
          hold(pet, { rest: "hilt", will: 1 });
          unleash(pet, 1, 3700);
          sounds.play("bigBoom");
          sounds.play("greatBeam");
        },
        tick: (t, deltaMs) => {
          restless *= 0.9;
          sleep(deltaMs);
          aura.update(1 - easeIn(part(t, 0.65, 1)), deltaMs);
          for (const crab of band) {
            const k = part(t, 0.05 + crab.i * 0.05, 0.2 + crab.i * 0.05);
            if (k <= 0) continue;
            // Off its feet, over, and down.
            crab.view.x = crab.x + side * easeOut(k) * 34 * s;
            crab.view.rotation = side * easeIn(k) * PI;
            crab.view.y = pet.ground - Math.sin(k * PI) * 64 * s - k * 24 * crab.size;
            if (crab.out) continue;
            crab.out = true;
            crab.show("out");
            sounds.play("pop");
            // What it was playing breaks in the air.
            pet.effects.sparkles({ x: crab.x, y: pet.ground - 40 * s }, 7, 34 * s, [0xffffff, 0xffb0a8, HAKI.bright]);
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
            cradle.breathe(ms, 0);
          },
        };
      })(),
      {
        // On the tips of their claws.
        ms: 3000,
        enter: () => {
          atEase(pet);
          pet.react({ eyes: "happy", mouth: "smile", brows: "none", blush: true }, 3000);
          for (const { show, view, size, tool } of band) {
            show("scared");
            view.scale.set(side * size, size);
            view.rotation = 0;
            tool.rotation = 0;
          }
        },
        tick: (t, deltaMs) => {
          sleep(deltaMs);
          zzz(t, deltaMs);
          for (const { view, x, i, scuttle } of band) {
            const k = part(t, i * 0.03, 1);
            view.x = x + side * (34 * s + ease(k) * far);
            view.y = pet.ground - Math.abs(Math.sin(ms / 170 + i)) * 4 * s;
            scuttle(ms * 0.4);
            view.alpha = 1 - part(t, 0.7, 0.92);
          }
          cradle.view.scale.y = Math.max(0.01, s * (1 - easeIn(part(t, 0.86, 1))));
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
