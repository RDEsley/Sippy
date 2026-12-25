/**
 * The days when Xaks stops smiling: what happens to whoever points a sword at
 * a friend of his, who gets to your cursor before a fist of fire does, and
 * what one swing does to a bad sky. His ultimate is in xaksWill.ts.
 */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp, pick, randomBetween } from "../shared/math";
import { ease, every, Sequence, type Activity, type PetHandle } from "./hobbies";
import { easeIn, easeOut, glow, part, Props, stageFor, TAU } from "./showKit";
import { sounds } from "./sounds";
import { drawCrab, drawFist, drawGlass, drawMug, drawRays } from "./xaksArt";
import { FaintedCursor, throwWater } from "./xaksFaint";
import { Aura, Blaze, HAKI, haze, Lightning, pulse, slash } from "./xaksHaki";
import { atEase, barrelFor, carry, hold, roomySide } from "./xaksPlay";

const PI = Math.PI;
const WATER = 0x8fd8ff;

// --- Just a look ---------------------------------------------------------------------

/**
 * Three crabs with swords. They pour water on him, and he laughs. Then they
 * point one at your cursor. The wave doesn't ask who's on whose side, so your
 * cursor goes down with them.
 */
export function justALook(pet: PetHandle): Activity {
  const props = new Props(pet);
  const s = pet.scale;
  const side = roomySide(pet);
  const gang = (
    [
      [0xe8604a, 0x2f6fc0, 1.24],
      [0xf09a3e, 0x3fae7a, 0.96],
      [0x9a6fd0, 0xf0c659, 0.86],
    ] as const
  ).map(([shell, scarf, size], i) => ({
    ...drawCrab(shell, scarf, i === 0),
    i,
    size: size * s,
    x: pet.x + side * (122 + i * 62) * s,
    fall: 0,
    out: false,
  }));
  const [boss] = gang;
  const barrel = barrelFor(pet, props);
  const mug = drawMug();
  let aura: Aura;
  let victim: FaintedCursor | null = null;
  let fell = false;
  let thrown = false;
  let ms = 0;
  let wave = 0;

  /** Laughing, or shaking: they never stand still. */
  const hop = (high: number, beat: number): void => {
    for (const { view, i, out } of gang)
      if (!out) view.y = pet.ground - Math.abs(Math.sin(ms / beat + i * 1.3)) * high * s;
  };
  const drip = every(110, () => {
    const at = pet.toGlobal({ x: randomBetween(-24, 24), y: randomBetween(-82, -60) });
    pet.effects.drip(at);
  });
  /** Where the boss points its sword, whatever side it's drawn on. */
  const aimAt = ({ x, y }: Point): void => {
    const [dx, dy] = [(x - boss.x) * -side, y - (pet.ground - 14 * s)];
    boss.aim(Math.atan2(dy, dx));
  };

  return new Sequence(
    [
      {
        // A quiet glass of water. For now.
        ms: 2600,
        enter: () => {
          for (const { view, size, x } of gang) {
            // They're drawn with the sword on the right.
            view.scale.set(-side * size, size);
            props.add(view, { x: x + side * 280 * s, y: pet.ground }, { front: true });
          }
          mug.scale.set(0.8 * s);
          props.add(mug, { x: boss.x, y: pet.ground }, { front: true });
          carry(pet, drawMug());
          hold(pet, { hand: { x: -25, y: -44 } });
          pet.react({ eyes: "closed", mouth: "smile", brows: "none" }, 4000);
        },
        tick: (t, deltaMs) => {
          ms += deltaMs;
          barrel.sit(part(t, 0, 0.22), 26);
          for (const { view, x, i, scuttle } of gang) {
            const k = easeOut(part(t, 0.12 + i * 0.08, 0.82 + i * 0.08));
            view.x = x + side * 280 * s * (1 - k);
            view.rotation = Math.sin(ms / 60 + i) * 0.07 * (1 - k);
            scuttle(k < 0.98 ? ms : 0);
          }
          mug.position.set(boss.view.x + side * 25 * s * 1.24, pet.ground - 34 * s);
        },
      },
      {
        // "Oops."
        ms: 1500,
        enter: () => sounds.play("whoosh"),
        tick: (t, deltaMs) => {
          ms += deltaMs;
          const from = { x: boss.view.x + side * 31 * s, y: pet.ground - 34 * s };
          const head = pet.toGlobal({ x: 0, y: -102 });
          const k = part(t, 0.1, 0.46);
          mug.position.set(from.x + (head.x - from.x) * k, from.y + (head.y - from.y) * k - Math.sin(k * PI) * 76 * s);
          mug.rotation = -side * k * PI * 1.1;
          mug.visible = k < 1;
          if (k >= 1 && wave === 0) {
            wave = 1;
            sounds.play("splash");
            pet.effects.splash(head, 0, -1, WATER, 26, 1.5);
            pet.effects.puddle({ x: pet.x, y: pet.ground }, WATER, 60);
            pet.react({ eyes: "closed", mouth: "flat", brows: "none" }, 1600);
            for (const { show } of gang) show("laugh");
          }
          if (k >= 1) {
            drip(t, deltaMs);
            hop(9, 90);
          }
        },
      },
      {
        // Anybody else would be angry.
        ms: 2500,
        enter: () => {
          pet.react({ eyes: "happy", mouth: "laugh", brows: "none" }, 2500);
          pet.say(
            pick(["Dahahaha! A free shower! Thanks!", "Dahahaha! Relax. It's only water, and I love water!"]),
            2500,
          );
        },
        tick: (t, deltaMs) => {
          ms += deltaMs;
          pet.pose.lean = Math.sin(t * PI * 9) * 0.045;
          drip(t, deltaMs);
          hop(7, 100);
        },
      },
      {
        // Then the boss notices you.
        ms: 2100,
        enter: () => {
          pet.pose.lean = 0;
          for (const { show } of gang) show("cross");
          sounds.play("clack");
          pet.effects.emote({ x: boss.x, y: pet.ground - 66 * s }, "💢");
          pet.react({ eyes: "half", mouth: "flat", brows: "none" }, 2600);
        },
        tick: (t, deltaMs) => {
          ms += deltaMs;
          const at = pet.chaseCursor() ?? { x: pet.x, y: pet.ground - 300 * s };
          aimAt(at);
          if (t > 0.3 && fell === false && pet.cursor) {
            fell = true;
            pet.effects.emote({ x: at.x, y: at.y - 24 }, "❗", HAKI.bright);
          }
          hop(4, 130);
        },
      },
      {
        // The barrel is empty now.
        ms: 1900,
        enter: () => {
          carry(pet, null);
          hold(pet, { rest: "hilt", will: 0.35 });
          aura = new Aura(pet, props);
          pet.say("Water on my head? I laugh.", 1700);
          pet.react({ eyes: "closed", mouth: "flat", brows: "focused" }, 2000);
          sounds.play("gather");
        },
        tick: (t, deltaMs) => {
          ms += deltaMs;
          barrel.sit(1 - part(t, 0, 0.3), 14);
          aura.update(0.42 * ease(t), deltaMs);
          if (t > 0.4) for (const { show } of gang) show("scared");
          hop(2, 26);
        },
      },
      {
        // Only a look.
        ms: 2900,
        enter: () => {
          wave = 0;
          fell = false;
          hold(pet, { rest: "hilt", will: 1 });
          pet.react({ eyes: "normal", mouth: "flat", brows: "angry" }, 2900);
          pet.say("A sword at my friend? I don't.", 2700);
          pulse(pet, 2, 6);
          pet.effects.shake(7, 700);
          pet.effects.flash(260, HAKI.bright, 0.18);
          sounds.play("bigBoom");
          sounds.play("greatBeam");
        },
        tick: (t, deltaMs) => {
          ms += deltaMs;
          aura.update(1 - easeIn(part(t, 0.7, 1)), deltaMs);
          if (wave < 3 && t > 0.16 * (wave + 1)) {
            wave++;
            pulse(pet, 2 + wave * 0.5, 3);
            sounds.play("boom");
          }
          // One after the other, the closest first.
          for (const crab of gang) {
            const k = part(t, 0.1 + crab.i * 0.09, 0.24 + crab.i * 0.09);
            if (k <= 0) continue;
            crab.view.rotation = side * easeIn(k) * PI;
            crab.view.y = pet.ground - Math.sin(k * PI) * 30 * s - k * 24 * crab.size;
            if (crab.out) continue;
            crab.out = true;
            crab.aim(null);
            crab.show("out");
            sounds.play("pop");
            pet.effects.dust({ x: crab.x, y: pet.ground }, 0, -1, 5, 18 * s);
          }
          // And then everybody else.
          if (!fell && t > 0.42) {
            fell = true;
            if (pet.dropCursor()) victim = new FaintedCursor(pet, props);
          }
          victim?.update(deltaMs);
        },
      },
      {
        ms: 2300,
        enter: () => {
          aura.remove();
          hold(pet, null);
          pet.react({ eyes: "wide", mouth: "o", brows: "raised", sweat: true }, 2300);
          pet.say(
            victim
              ? pick(["...Wait, you too?! Sorry, sorry!", "Ah. ...I may have looked in your direction."])
              : pick(["Oops. ...They're only napping. 🦀", "I only looked at them. I'll bring them some water later."]),
            2500,
          );
        },
        tick: (_t, deltaMs) => victim?.update(deltaMs),
      },
      {
        // Water fixes everything.
        ms: 2700,
        enter: () => {
          carry(pet, drawGlass());
          hold(pet, { hand: { x: -28, y: -52 } });
          pet.react({ eyes: "normal", mouth: "grin", brows: "raised" }, 2600);
          sounds.play("pop");
        },
        tick: (t, deltaMs) => {
          if (victim && !victim.awake) {
            const from = pet.toGlobal({ x: -8, y: -86 });
            const far = Math.hypot(victim.at.x - from.x, victim.at.y - from.y);
            const flight = 0.17 + Math.min(0.2, far / 5000);
            if (t > 0.26 && !thrown) {
              thrown = true;
              hold(pet, { hand: { x: -4, y: -80 } });
              carry(pet, null);
              throwWater(pet, from, () => victim!.at, flight * 2700, clamp(far * 0.24, 50 * s, 230 * s));
              sounds.play("whoosh");
            } else if (t > 0.26 + flight) {
              victim.wake();
              pet.say("There. Water fixes everything. 💧", 2400);
              pet.react({ eyes: "happy", mouth: "grin", brows: "none" }, 2400);
            }
          } else if (!victim && t > 0.3 && !thrown) {
            thrown = true;
            pet.say("Never raise a sword at someone unless you're ready to be looked at.", 2600);
          }
          victim?.update(deltaMs);
        },
      },
      {
        // The brave ones remember something they left in the oven.
        ms: 1800,
        enter: () => {
          atEase(pet);
          pet.react({ eyes: "happy", mouth: "laugh", brows: "none" }, 1800);
          for (const { show, view, size } of gang) {
            show("scared");
            view.scale.set(side * size, size);
            view.rotation = 0;
          }
          sounds.play("whoosh");
        },
        tick: (t, deltaMs) => {
          ms += deltaMs;
          for (const { view, i, x, scuttle } of gang) {
            view.x = x + side * easeIn(part(t, i * 0.06, 1)) * 520 * s;
            view.y = pet.ground - Math.abs(Math.sin(ms / 50 + i)) * 7 * s;
            scuttle(ms);
            view.alpha = 1 - part(t, 0.72, 0.94);
          }
          if (Math.random() < 0.3) pet.effects.dust({ x: boss.view.x, y: pet.ground }, side, -1, 1, 10 * s);
          victim?.update(deltaMs);
        },
      },
    ],
    () => {
      props.clear();
      atEase(pet);
    },
  );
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
          pet.effects.sparkles(pet.toGlobal({ x: 30, y: -60 }), 8, 40 * s, [WATER, 0xffffff]);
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
