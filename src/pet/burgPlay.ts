/**
 * What Burg does when nobody needs saving: lunch, target practice and the
 * night watch. His ultimate turns a crowd of shadows into the biggest burger
 * ever served, and he comes and goes on a line fired from his own pistol.
 */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp, pick, randomBetween } from "../shared/math";
import {
  CRATE,
  drawBag,
  drawBurger,
  drawCrate,
  drawFlash,
  drawLayer,
  drawPistol,
  drawShade,
  drawTin,
  GEAR,
  GOLD,
  LAYER_HEIGHT,
  LAYERS,
  pen,
} from "./burgArt";
import { BurgBody } from "./burgBody";
import type { Motion } from "./Effects";
import { ease, every, Sequence, type Activity, type PetHandle, type Step } from "./hobbies";
import { easeIn, easeOut, groundHit, lightBeam, overshoot, part, Props, stageFor } from "./showKit";
import { sounds } from "./sounds";

/** His body, unless he's wearing one of the user's pictures. */
const burg = (pet: PetHandle): BurgBody | null => (pet.body instanceof BurgBody ? pet.body : null);
/** Pistols away, face plate down. */
export const holster = (pet: PetHandle): void => burg(pet)?.relax();

/** Sitting on the floor brings him down this much. */
const SEAT = 9;

function roomySide(pet: PetHandle): number {
  const area = pet.screens.areaAt(pet.x);
  return pet.x < area.x + area.width / 2 ? 1 : -1;
}

/** Between two points, `t` of the way. */
const between = (from: Point, to: Point, t: number): Point => ({
  x: from.x + (to.x - from.x) * t,
  y: from.y + (to.y - from.y) * t,
});

/** One shot, from the pistol on `side` at a spot on the screen. */
function shoot(pet: PetHandle, side: number, at: Point, other?: number): void {
  const feet = pet.toGlobal({ x: 0, y: 0 });
  const local = { x: (at.x - feet.x) / pet.scale, y: (at.y - feet.y) / pet.scale };
  const from = pet.toGlobal(burg(pet)?.aimAt(side, local, other) ?? { x: side * 60, y: -60 });
  lightBeam(pet, from, at, 7 * pet.scale, GOLD[0], 240, GOLD[1]);
  for (const [spot, size] of [
    [from, 16],
    [at, 22],
  ] as const)
    pet.effects.thing(drawFlash(size * pet.scale), spot, { lifeMs: 130, fade: "linear", front: true });
  sounds.play("pierce");
}

// --- Lunch ------------------------------------------------------------------------

/**
 * Sits down, lifts the plate and eats a burger, one big bite at a time.
 * `gift`: it's one you brought him to make up, already in his hands.
 */
export function burgerTime(pet: PetHandle, gift = false): Activity {
  const lunch = new Container();
  const serve = (bites: number): void => {
    if (lunch.destroyed) return;
    for (const old of lunch.removeChildren()) old.destroy({ children: true });
    lunch.addChild(drawBurger(bites));
  };
  const put = (raise: number): void => {
    if (!lunch.destroyed) lunch.position.set(0, -54 - raise * 9);
    burg(pet)?.raise(raise);
  };
  const bite = (n: number): Step[] => [
    {
      ms: 420,
      enter: () => pet.react({ eyes: "closed", mouth: "o", brows: "none" }, 420),
      tick: (t) => {
        put(ease(t));
        pet.pose.scaleY = 1 + Math.sin(t * Math.PI) * 0.03;
      },
    },
    {
      ms: 1150,
      enter: () => {
        serve(n);
        sounds.play("chomp");
        pet.effects.crumbs(pet.toGlobal({ x: 0, y: -66 }), 0xd9964a);
        pet.react({ eyes: "happy", mouth: "full", brows: "none", puffed: true }, 1150);
      },
      tick: (t) => {
        put(1 - ease(Math.min(1, t * 4)));
        pet.pose.scaleY = 1 + Math.sin(t * Math.PI * 8) * 0.02;
      },
    },
  ];
  const sit: Step = {
    ms: 500,
    enter: () =>
      pet.say(
        gift
          ? pick(["Fine. Hand it over.", "...You remembered the cheese."])
          : pick(["Lunch break. Evil can wait. 🍔", "Even guardians stop for a burger. 🍔"]),
        2200,
      ),
    tick: (t) => {
      pet.pose.sit = t;
      pet.pose.hover = -SEAT * pet.scale * ease(t);
    },
  };
  const unmask: Step = {
    ms: 600,
    enter: () => {
      burg(pet)?.lift(true);
      sounds.play("clack");
      pet.react({ eyes: gift ? "sparkle" : "normal", mouth: "smile", brows: "none" }, 600);
    },
  };
  const take: Step = {
    ms: gift ? 700 : 1000,
    enter: () => {
      serve(0);
      const body = burg(pet);
      if (body) {
        body.held.addChild(lunch);
        body.hold(true);
      }
      put(0);
      sounds.play("pop");
      pet.react({ eyes: "sparkle", mouth: "smile", brows: "none", blush: true }, 1000);
    },
    tick: (t) => {
      if (!lunch.destroyed) lunch.scale.set(1.12 * Math.max(0.01, overshoot(t * 3)));
    },
  };
  return new Sequence(
    [
      ...(gift ? [take, sit, unmask] : [sit, unmask, take]),
      ...bite(1),
      ...bite(2),
      ...bite(3),
      {
        ms: 1700,
        enter: () => {
          burg(pet)?.hold(false);
          pet.react({ eyes: "happy", mouth: "cat", brows: "none", blush: true }, 1700);
          pet.say(
            gift
              ? pick(["Okay. We're good. But I'm watching you. 🍔", "Forgiven. That was a really good burger. 🍔"])
              : pick(["Ten out of ten. Would save the world again. 🍔", "Crispy, juicy, heroic.", "*happy sigh*"]),
            2200,
          );
          pet.effects.heart(pet.headTop());
        },
      },
      {
        ms: 500,
        enter: () => {
          burg(pet)?.lift(false);
          sounds.play("clack");
        },
      },
      {
        ms: 400,
        tick: (t) => {
          pet.pose.sit = 1 - t;
          pet.pose.hover = -SEAT * pet.scale * (1 - ease(t));
        },
      },
    ],
    () => {
      holster(pet);
      if (!lunch.destroyed) lunch.destroy({ children: true });
    },
  );
}

// --- Target practice ----------------------------------------------------------------

const TINS = [0x4aa3df, 0xe4574f, 0xf2c14e] as const;

/** Three tins on a crate. Two clean shots, and one he'd rather not talk about. */
export function targetPractice(pet: PetHandle): Activity {
  const side = roomySide(pet);
  const s = pet.scale;
  const props = new Props(pet);
  const x = pet.x + side * 235 * s;
  const top = pet.ground - CRATE.height * s;
  const spot = (i: number): Point => ({ x: x + (i - 1) * 34 * s, y: top - 14 * s });
  const tins = TINS.map((color) => drawTin(color));
  const crate = drawCrate();

  /** Swaps a tin for one that flies away. */
  const knock = (i: number, vx: number, vy: number): void => {
    if (tins[i].destroyed) return;
    props.remove(tins[i]);
    const flying = drawTin(TINS[i]);
    flying.scale.set(s);
    pet.effects.thing(flying, spot(i), { vx, vy, gravity: 0.0016, spin: side * 0.014, lifeMs: 1500, fade: "end" });
    sounds.play("clack");
  };
  const hit = (i: number, line: string): Step => ({
    ms: 1050,
    enter: () => {
      burg(pet)?.draw(true);
      shoot(pet, side, spot(i), 0.35);
      knock(i, side * randomBetween(0.1, 0.22), -0.72);
      pet.react({ eyes: "normal", mouth: "grin", brows: "focused" }, 1050);
      pet.say(line, 1000);
    },
    tick: (t) => (pet.pose.lean = -side * 0.09 * (1 - easeOut(t * 2))),
  });

  return new Sequence(
    [
      {
        ms: 900,
        enter: () => {
          props.add(crate, { x, y: pet.ground });
          tins.forEach((tin, i) => props.add(tin, spot(i)));
          sounds.play("thud");
          pet.effects.dust({ x, y: pet.ground }, 0, -1, 6, 40 * s);
          pet.say(pick(["Practice time. Nobody move, tins. 🎯", "Three tins. Three shots. Watch. 🎯"]), 2000);
        },
        tick: (t) => {
          const k = s * Math.max(0.01, overshoot(t * 1.6));
          for (const view of [crate, ...tins]) view.scale.set(k);
        },
      },
      {
        ms: 800,
        enter: () => {
          const body = burg(pet);
          body?.draw(true);
          body?.aim(side < 0 ? { left: 1.4, right: 0.35 } : { right: 1.4, left: 0.35 });
          sounds.play("clack");
          pet.react({ eyes: "normal", mouth: "flat", brows: "focused" }, 800);
        },
      },
      // The nearest one first.
      hit(side > 0 ? 0 : 2, "One. 🎯"),
      hit(1, "Two. 🎯"),
      {
        // Well over it.
        ms: 1100,
        enter: () => {
          const last = spot(side > 0 ? 2 : 0);
          shoot(pet, side, { x: last.x + side * 60 * s, y: last.y - 74 * s }, 0.35);
          pet.react({ eyes: "wide", mouth: "flat", brows: "raised" }, 1100);
        },
        tick: (t) => (pet.pose.lean = -side * 0.09 * (1 - easeOut(t * 2))),
      },
      {
        // The tin falls over on its own. He'll take it.
        ms: 1300,
        enter: () => {
          knock(side > 0 ? 2 : 0, side * 0.05, -0.12);
          pet.say(pick(["...Three. It got scared. 🎯", "Three. That was the plan. 🎯"]), 2200);
          pet.react({ eyes: "half", mouth: "flat", brows: "none" }, 1300);
        },
      },
      {
        ms: 500,
        enter: () => {
          holster(pet);
          sounds.play("clack");
        },
        tick: (t) => (crate.destroyed ? undefined : (crate.alpha = 1 - t)),
      },
    ],
    () => {
      props.clear();
      holster(pet);
    },
  );
}

// --- The night watch -------------------------------------------------------------------

const ROOF = { width: 176, height: 112 } as const;

/** The top of a building, with a ledge to sit on at (0, 0) and the rest below. */
function drawRooftop(bagX: number): Container {
  const { width, height } = ROOF;
  const wall = new Graphics().rect(-width / 2 + 8, 0, width - 16, height + 20).fill(0x59618c);
  for (let y = 30; y < height; y += 30)
    for (let x = -width / 2 + 24; x < width / 2 - 24; x += 26)
      wall.rect(x, y, 12, 15).fill((x * 7 + y * 3) % 4 > 1 ? 0xffd76a : 0x3d4468);
  const ledge = new Graphics()
    .roundRect(-width / 2, 0, width, 13, 3)
    .fill(0x7680b0)
    .stroke(pen(2.6, 0x2b3154));
  const bag = drawBag();
  bag.position.set(bagX, 1);
  return new Container({ children: [wall, ledge, bag] });
}

/** A moon and a few stars, low behind him. */
function drawNight(): Container {
  const g = new Graphics()
    .circle(0, 0, 46)
    .fill({ color: 0xfff1c4, alpha: 0.2 })
    .circle(0, 0, 33)
    .fill(0xfff1c4)
    .stroke(pen(2, 0xe0c27a))
    .circle(-11, -9, 5)
    .circle(8, 10, 7)
    .circle(12, -12, 3)
    .fill(0xecd79c);
  for (const [x, y, r] of [
    [-70, -34, 5],
    [-128, 6, 4],
    [-176, -26, 6],
    [44, -44, 4],
  ])
    g.star(x, y, 4, r, r * 0.35)
      .fill(0xfff1c4)
      .stroke(pen(1, 0xe0c27a));
  return new Container({ children: [g] });
}

/** Up on a roof with a burger bag, one eye on your desktop. A shadow peeks out. It shouldn't have. */
export function nightWatch(pet: PetHandle): Activity {
  const s = pet.scale;
  const side = roomySide(pet);
  const props = new Props(pet);
  const height = ROOF.height * s;
  const roof = drawRooftop(-side * 62);
  const night = drawNight();
  const shade = drawShade(0.8);
  roof.scale.set(s);
  night.scale.set(s);
  shade.scale.set(s);
  // It hides behind the wall, so the roof goes in front of it.
  const hidden = { x: pet.x + side * 60 * s, y: pet.ground - height + 26 * s };
  const rise = (k: number): void => {
    pet.pose.hover = height * k - SEAT * s * pet.pose.sit;
    if (!roof.destroyed) roof.y = pet.ground - height * k;
    if (!night.destroyed) night.alpha = k;
  };
  return new Sequence(
    [
      {
        ms: 1300,
        enter: () => {
          props.add(night, { x: pet.x + side * 96 * s, y: pet.ground - height - 128 * s });
          props.add(shade, hidden);
          shade.visible = false;
          props.add(roof, { x: pet.x, y: pet.ground });
          burg(pet)?.brace(true);
          sounds.play("rubble");
          pet.react({ eyes: "normal", mouth: "flat", brows: "focused" }, 1300);
        },
        tick: (t) => rise(ease(t)),
      },
      {
        ms: 450,
        enter: () => pet.say(pick(["The night shift is mine. 🌙", "Sleep well, desktop. I'm up here. 🌙"]), 2600),
        tick: (t) => {
          pet.pose.sit = t;
          rise(1);
        },
      },
      {
        // Left, right, left. All quiet.
        ms: 3400,
        tick: (t) => {
          pet.pose.lean = Math.sin(t * Math.PI * 4) * 0.06 * Math.sin(t * Math.PI);
          rise(1);
        },
      },
      {
        ms: 1100,
        enter: () => {
          sounds.play("creak");
          if (!shade.destroyed) shade.visible = true;
          pet.react({ eyes: "half", mouth: "flat", brows: "none" }, 1100);
        },
        tick: (t) => {
          if (!shade.destroyed) shade.y = hidden.y - 40 * s * easeOut(t);
          pet.pose.lean = side * 0.07 * ease(t);
        },
      },
      {
        // Drawing one is enough.
        ms: 900,
        enter: () => {
          const body = burg(pet);
          body?.draw(true);
          body?.aim(side < 0 ? { left: 0.8 } : { right: 0.8 });
          sounds.play("clack");
          pet.react({ eyes: "normal", mouth: "flat", brows: "angry" }, 1500);
          pet.say(pick(["Not in my city.", "Go home. It's late."]), 1900);
        },
      },
      {
        ms: 700,
        enter: () => {
          sounds.play("whoosh");
          pet.effects.emote({ x: hidden.x, y: hidden.y - 90 * s }, "!", 0x9a86d8);
        },
        tick: (t) => {
          if (!shade.destroyed) shade.y = hidden.y - 40 * s * (1 - easeIn(t));
          pet.pose.lean = side * 0.07 * (1 - t);
        },
      },
      {
        ms: 1300,
        enter: () => {
          const body = burg(pet);
          body?.draw(false);
          body?.aim();
          pet.react({ eyes: "happy", mouth: "smile", brows: "none" }, 1300);
        },
      },
      {
        ms: 1200,
        enter: () => {
          if (!shade.destroyed) shade.visible = false;
          sounds.play("rubble");
        },
        tick: (t) => {
          pet.pose.sit = 1 - Math.min(1, t * 3);
          rise(1 - ease(t));
        },
      },
    ],
    () => {
      props.clear();
      holster(pet);
    },
  );
}

// --- Last order --------------------------------------------------------------------------

/** The size of an ingredient before it joins the others. */
const FLOATING = 0.6;

/** Shadows all around, one shot each, and every one of them turns out to be an ingredient. */
export function lastOrder(pet: PetHandle): Activity {
  const stage = stageFor(pet);
  const props = new Props(pet);
  const { unit } = stage;
  const size = 330 * unit;
  const high = Math.min(stage.height * 0.36, 380 * unit);
  const start = pet.x;
  const middle = stage.middle;
  /** The burger lands on one side of him, with room for both. */
  const table = middle + size * 0.42;
  const seat = clamp(table - size * 0.5 - 90 * pet.scale, stage.left + 90, stage.right - 90);

  const crowd = LAYERS.map((layer, i) => {
    // Around him, left and right in turns, none of them behind his feet.
    const right = i % 2 === 1;
    const row = Math.floor(i / 2) / 3;
    const at = {
      x: middle + (right ? 1 : -1) * stage.width * (0.24 + 0.09 * Math.sin(i * 2.1)),
      y: stage.floor - high - 60 * pet.scale + (row - 0.5) * stage.height * 0.46,
    };
    return { at, layer, side: right ? 1 : -1, shade: drawShade(2.4 * unit), food: drawLayer(layer, size) };
  });
  const hang = (): void => {
    pet.pose.hover = high + Math.sin(performance.now() / 260) * 5;
  };

  const shots = crowd.map(({ at, layer, side, shade, food }, i): Step => {
    let spun = 0;
    return {
      ms: Math.max(230, 420 - i * 28),
      enter: () => {
        shoot(pet, side, at, 1.5);
        if (!shade.destroyed) props.remove(shade);
        pet.effects.sparkles(at, 12, 60 * unit, [0x9a86d8, 0xffe27a, 0xffffff]);
        pet.effects.ring(at, GOLD[0], 90 * unit, 380, 4);
        props.add(food, { x: at.x, y: at.y + (size * FLOATING * LAYER_HEIGHT[layer]) / 2 });
        food.scale.set(0.01);
        spun = side * 0.16;
      },
      tick: (t) => {
        if (!food.destroyed) food.scale.set(FLOATING * Math.max(0.03, overshoot(t * 1.4)));
        pet.pose.lean = -spun * (1 - easeOut(t));
        hang();
      },
    };
  });

  /** Where each layer ends up. */
  const floors = LAYERS.map((_, i) => LAYERS.slice(0, i).reduce((sum, layer) => sum + LAYER_HEIGHT[layer] * size, 0));
  const drops = crowd.map(({ at, food }, i): Step => {
    const last = i === crowd.length - 1;
    return {
      ms: last ? 460 : 230,
      tick: (t) => {
        if (food.destroyed) return;
        const k = easeIn(t);
        const spot = between(at, { x: table, y: stage.floor - floors[i] }, k);
        food.position.set(spot.x, spot.y - Math.sin(t * Math.PI) * 60 * unit);
        food.scale.set(FLOATING + (1 - FLOATING) * ease(t));
        if (t < 1) return;
        if (last) {
          groundHit(pet, table, 1.3 * unit, GOLD[0]);
          sounds.play("boom");
        } else sounds.play("thud");
      },
    };
  });

  const steps: Step[] = [
    {
      ms: 700,
      enter: () => {
        const body = burg(pet);
        body?.brace(true);
        body?.draw(true);
        body?.aim({ left: 2.5, right: 2.5 });
        pet.effects.dust({ x: pet.x, y: pet.ground }, 0, -1, 10, 60 * pet.scale);
        sounds.play("whoosh");
        pet.react({ eyes: "normal", mouth: "flat", brows: "angry" }, 1700);
      },
      tick: (t) => {
        pet.setX(start + (middle - start) * ease(t));
        pet.pose.hover = high * easeOut(t);
        // One full turn on the way up.
        pet.pose.spin = Math.PI * 2 * ease(t);
      },
    },
    {
      ms: 900,
      enter: () => {
        pet.pose.spin = 0;
        for (const { at, shade } of crowd) {
          props.add(shade, at);
          shade.scale.set(0.01);
        }
        sounds.play("gather");
      },
      tick: (t) => {
        crowd.forEach(({ at, shade }, i) => {
          if (shade.destroyed) return;
          shade.scale.set(Math.max(0.01, overshoot(part(t, i * 0.06, i * 0.06 + 0.45))));
          shade.y = at.y + Math.sin(t * 9 + i) * 6 * unit;
        });
        hang();
      },
    },
    ...shots,
    {
      ms: 600,
      enter: () => {
        burg(pet)?.aim();
        pet.react({ eyes: "normal", mouth: "flat", brows: "raised" }, 1500);
      },
      tick: (t) => {
        pet.setX(middle + (seat - middle) * ease(t));
        pet.pose.hover = high * (1 - easeIn(t));
        pet.pose.lean *= 0.8;
      },
    },
    {
      ms: 200,
      enter: () => {
        burg(pet)?.brace(false);
        burg(pet)?.draw(false);
        pet.pose.hover = pet.pose.lean = 0;
        sounds.play("thud");
        pet.effects.dust({ x: pet.x, y: pet.ground }, 0, -1, 8, 50 * pet.scale);
      },
      tick: (t) => (pet.pose.scaleY = 1 - Math.sin(t * Math.PI) * 0.14),
    },
    ...drops,
    {
      ms: 2000,
      enter: () => {
        burg(pet)?.lift(true);
        burg(pet)?.aim({ left: 2.4, right: 2.4 });
        sounds.play("fanfare");
        pet.effects.confetti({ x: table, y: stage.floor - size }, 30);
        pet.react({ eyes: "happy", mouth: "laugh", brows: "none", blush: true }, 2000);
        pet.say(pick(["ORDER UP! 🍔", "One order of justice, extra cheese! 🍔"]), 2000);
      },
      tick: (t) => (pet.pose.scaleY = 1 + Math.abs(Math.sin(t * Math.PI * 5)) * 0.06),
    },
    {
      // All of it. In one go.
      ms: 650,
      enter: () => {
        burg(pet)?.aim({ left: 0.9, right: 0.9 });
        pet.react({ eyes: "squeeze", mouth: "inhale", brows: "none" }, 650);
        sounds.play("whoosh");
      },
      tick: (t) => {
        const mouth = pet.mouth();
        const k = easeIn(t);
        crowd.forEach(({ food }, i) => {
          if (food.destroyed) return;
          const small = 1 - 0.96 * k;
          const spot = between({ x: table, y: stage.floor }, mouth, k);
          food.position.set(spot.x, spot.y - floors[i] * small);
          food.scale.set(small);
        });
        pet.pose.scaleX = 1 + 0.12 * Math.sin(t * Math.PI);
      },
    },
    {
      ms: 1800,
      enter: () => {
        for (const { food } of crowd) if (!food.destroyed) props.remove(food);
        burg(pet)?.aim();
        sounds.play("gulp");
        pet.effects.crumbs(pet.mouth(), 0xd9964a);
        pet.react({ eyes: "happy", mouth: "full", brows: "none", puffed: true, blush: true }, 1800);
        pet.say(pick(["*burp* ...The city is safe.", "...Was that for sharing?"]), 2400);
      },
      tick: (t) => {
        // Rounder than usual, for a while.
        const full = Math.sin(Math.min(1, t * 1.2) * Math.PI);
        pet.pose.scaleX = 1 + 0.16 * full;
        pet.pose.scaleY = 1 + 0.03 * full;
      },
    },
    {
      ms: 400,
      enter: () => {
        burg(pet)?.lift(false);
        sounds.play("clack");
      },
    },
  ];
  return new Sequence(steps, () => {
    props.clear();
    holster(pet);
  });
}

// --- Small things ---------------------------------------------------------------------------

/** Spins a pistol on his finger. It gets away from him. Nobody saw that. */
export function twirl(pet: PetHandle): Step[] {
  const side = pick([-1, 1]);
  const up = side < 0 ? { left: 2.3 } : { right: 2.3 };
  const hand = { x: side * 57, y: -84 };
  const loose = (at: Point, motion: Motion): void => {
    const view = new Container({ children: [drawPistol(new Graphics(), side)] });
    view.scale.set(pet.scale);
    pet.effects.thing(view, at, { ...motion, front: true });
  };
  return [
    {
      ms: 1300,
      enter: () => {
        burg(pet)?.aim(up);
        loose(pet.toGlobal(hand), { vx: 0, vy: 0, gravity: 0, spin: side * 0.024, lifeMs: 1300, fade: "none" });
        sounds.play("whoosh");
        pet.react({ eyes: "happy", mouth: "smile", brows: "none" }, 1300);
      },
    },
    {
      ms: 750,
      enter: () => {
        loose(pet.toGlobal(hand), {
          vx: side * 0.08,
          vy: -0.42,
          gravity: 0.0017,
          spin: side * 0.02,
          lifeMs: 750,
          fade: "end",
        });
        pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, 750);
      },
    },
    {
      ms: 1100,
      enter: () => {
        burg(pet)?.aim();
        sounds.play("clack");
        pet.react({ eyes: "half", mouth: "flat", brows: "none" }, 1100);
      },
      tick: (t) => (pet.pose.lean = -side * 0.07 * Math.sin(t * Math.PI)),
    },
  ];
}

/** Both pistols out in a blink. False alarm. */
export function quickDraw(pet: PetHandle): Step[] {
  return [
    {
      ms: 900,
      enter: () => {
        burg(pet)?.draw(true);
        burg(pet)?.aim({ left: 1.5, right: 1.5 });
        sounds.play("clack");
        pet.react({ eyes: "normal", mouth: "flat", brows: "angry" }, 900);
      },
    },
    {
      ms: 700,
      enter: () => {
        holster(pet);
        pet.react({ eyes: "half", mouth: "flat", brows: "none" }, 700);
      },
    },
  ];
}

/** Lifts the plate for some fresh air. */
export function freshAir(pet: PetHandle): Step[] {
  return [
    {
      ms: 1500,
      enter: () => {
        burg(pet)?.lift(true);
        sounds.play("clack");
        pet.react({ eyes: "closed", mouth: "smile", brows: "none" }, 1500);
      },
      tick: (t) => (pet.pose.scaleY = 1 + Math.sin(t * Math.PI) * 0.04),
    },
    { ms: 400, enter: () => burg(pet)?.lift(false) },
  ];
}

// --- Rolling along ----------------------------------------------------------------------------

/** What he's as round as, once rolled up. */
const BALL = { radius: 40, middle: 42 } as const;
const MAX_TURNS = 3;
const TURN_MS = 1300;

/**
 * Ducks into the jacket until only his eyes peek out, and rolls towards `x` instead of walking, in
 * whole turns, so he ends up on his feet. Null when there's no room for one,
 * when the floor isn't level, or without a body of his own.
 */
export function rollAlong(pet: PetHandle, x: number): Activity | null {
  const body = burg(pet);
  const from = pet.x;
  const turn = Math.PI * 2 * BALL.radius * pet.scale;
  const turns = Math.min(MAX_TURNS, Math.floor(Math.abs(x - from) / turn));
  if (!body || turns < 1) return null;
  const side = Math.sign(x - from);
  const level = pet.screens.groundAt(from);
  for (let n = 1; n <= turns * 4; n++) if (pet.screens.groundAt(from + (side * turn * n) / 4) !== level) return null;

  /** Turned this much, with whatever is underneath right on the floor. */
  const put = (angle: number): void => {
    // The pose turns him around half his height, a bit above the middle of the ball.
    const off = pet.character.height / 2 - BALL.middle;
    pet.pose.spin = angle;
    pet.pose.hover = (off * Math.cos(angle) + body.underneath(angle) - pet.character.height / 2) * pet.scale;
    pet.setX(from + (angle * BALL.radius + off * Math.sin(angle)) * pet.scale);
  };
  const tuck = (k: number): void => {
    body.tuck(k);
    pet.pose.hover = (body.underneath(0) - BALL.middle) * pet.scale;
  };
  return new Sequence(
    [
      {
        ms: 620,
        enter: () => pet.react({ eyes: "squeeze", mouth: "smile", brows: "none" }, 620),
        tick: (t) => {
          tuck(t);
          pet.pose.scaleY = 1 - Math.sin(t * Math.PI) * 0.1;
          pet.pose.scaleX = 1 + Math.sin(t * Math.PI) * 0.06;
        },
      },
      // A peek at where he's going first.
      {
        ms: 550,
        enter: () => {
          tuck(1);
          pet.react({ eyes: "normal", mouth: "smile", brows: "none" }, 550 + turns * TURN_MS);
        },
      },
      {
        ms: turns * TURN_MS,
        enter: () => {
          pet.effects.dust({ x: pet.x, y: pet.ground }, -side, -0.6, 3, 26 * pet.scale);
          sounds.play("whoosh");
        },
        tick: (t) => put(side * turns * Math.PI * 2 * ease(t)),
      },
      {
        ms: 480,
        enter: () => {
          put(side * turns * Math.PI * 2);
          pet.pose.spin = 0;
          sounds.play("pop");
          pet.react({ eyes: "dizzy", mouth: "o", brows: "none" }, 1700);
        },
        tick: (t) => tuck(1 - t),
      },
      {
        ms: 1200,
        enter: () => {
          tuck(0);
          if (Math.random() < 0.35)
            pet.say(
              pick([
                "Is the world spinning... or is it me?",
                "Tactical roll. Very tactical. Which way is up?",
                "Faster than walking. Worse for lunch. 🍔",
              ]),
              2400,
            );
        },
        tick: (t) => (pet.pose.lean = Math.sin(t * Math.PI * 4) * 0.13 * (1 - t)),
      },
    ],
    () => holster(pet),
  );
}

// --- Coming and going -------------------------------------------------------------------------

/** The line he hangs from, all the way up to the top of the screen. */
function hangLine(pet: PetHandle, props: Props, top: number): { view: Graphics; stretch(k: number): void } {
  const view = props.add(new Graphics(), { x: pet.x, y: 0 });
  return {
    view,
    stretch: (k) => {
      if (view.destroyed) return;
      const from = pet.toGlobal(burg(pet)?.muzzle(1) ?? { x: 40, y: -110 });
      view.x = from.x;
      view
        .clear()
        .moveTo(0, from.y)
        .lineTo(0, from.y + (top - from.y) * k)
        .stroke(pen(5, GEAR.line))
        .moveTo(0, from.y)
        .lineTo(0, from.y + (top - from.y) * k)
        .stroke(pen(2, GEAR.steel));
    },
  };
}

/** One arm straight up. */
const HANG = { left: 0.5, right: Math.PI - 0.35 } as const;

/** Fires a line at the top of the screen and goes up with it. */
export function lineOut(pet: PetHandle, height: number, goodbye: () => void): Activity {
  const props = new Props(pet);
  const top = pet.ground - height - 60;
  let line: ReturnType<typeof hangLine> | null = null;
  return new Sequence(
    [
      {
        ms: 1100,
        enter: () => {
          goodbye();
          burg(pet)?.draw(true);
          burg(pet)?.aim(HANG);
          pet.react({ eyes: "happy", mouth: "smile", brows: "none" }, 1100);
        },
      },
      {
        ms: 260,
        enter: () => {
          line = hangLine(pet, props, top);
          sounds.play("pierce");
        },
        tick: (t) => line?.stretch(easeOut(t)),
      },
      {
        ms: 800,
        enter: () => {
          burg(pet)?.brace(true);
          sounds.play("whoosh");
          pet.effects.dust({ x: pet.x, y: pet.ground }, 0, -1, 8, 44 * pet.scale);
        },
        tick: (t) => {
          pet.pose.hover = (height + 60) * easeIn(t);
          line?.stretch(1);
        },
      },
    ],
    () => {
      props.clear();
      holster(pet);
    },
  );
}

/** Slides down the same way, and lets go a little early. */
export function lineIn(pet: PetHandle, height: number, hello: () => void): Activity {
  const props = new Props(pet);
  const top = pet.ground - height - 60;
  const wind = every(90, () =>
    pet.effects.wind({ x: pet.x, y: pet.ground - pet.pose.hover - 50 * pet.scale }, 0, 1, 40 * pet.scale),
  );
  let line: ReturnType<typeof hangLine> | null = null;
  return new Sequence(
    [
      {
        ms: 850,
        enter: () => {
          pet.pose.alpha = 1;
          pet.pose.hover = height;
          const body = burg(pet);
          body?.brace(true);
          body?.draw(true);
          body?.aim(HANG, true);
          line = hangLine(pet, props, top);
          pet.react({ eyes: "normal", mouth: "flat", brows: "focused" }, 1300);
          sounds.play("whoosh");
        },
        tick: (t, deltaMs) => {
          pet.pose.hover = height * (1 - easeOut(t)) + 40 * pet.scale * t;
          line?.stretch(1);
          wind(t, deltaMs);
        },
      },
      {
        ms: 170,
        enter: () => props.clear(),
        tick: (t) => (pet.pose.hover = 40 * pet.scale * (1 - t * t)),
      },
      {
        ms: 450,
        enter: () => {
          pet.pose.hover = 0;
          burg(pet)?.aim({ left: 1.2, right: 1.2 });
          sounds.play("thud");
          pet.effects.dust({ x: pet.x, y: pet.ground }, 0, -1, 12, 60 * pet.scale);
          pet.effects.ring({ x: pet.x, y: pet.ground - 2 }, 0xffffff, 110 * pet.scale, 420, 4, 0.22);
        },
        tick: (t) => (pet.pose.scaleY = 1 - Math.sin(t * Math.PI) * 0.16),
      },
      {
        ms: 900,
        enter: () => {
          holster(pet);
          hello();
          pet.react({ eyes: "happy", mouth: "smile", brows: "none", blush: true }, 1300);
        },
      },
    ],
    () => {
      props.clear();
      holster(pet);
    },
  );
}
