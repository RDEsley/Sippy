/**
 * Two of Lumi's smaller habits, drawn in full: the ward she hides behind, a
 * dome of magic tiles, and the hero's sword she can't pull out of its rock.
 */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp, pick, randomBetween } from "../shared/math";
import { ease, NEUTRAL_POSE, Sequence, type Activity, type PetHandle } from "./hobbies";
import { easeIn, overshoot, part, Props, stageFor, TAU } from "./showKit";
import { sounds } from "./sounds";
import { castCircle } from "./spellCircle";

// --- The ward -----------------------------------------------------------------------

const SKY = 0x9fd8ff;
const DEEP = 0x5a8fe8;
const GILT = 0xffe3a0;

interface Tile {
  view: Graphics;
  at: Point;
  /** How lit it is by the last hit, from 1 down to 0. */
  heat: number;
  /** When it appears, from 0 to 1. */
  turn: number;
}

/** Bends a flat honeycomb over a dome: tiles get thinner towards its edge. */
function bend(x: number, y: number, radius: number): Point {
  const d = Math.hypot(x, y);
  if (!d) return { x: 0, y: 0 };
  const k = (radius * Math.sin(Math.min(1, d / (radius * 1.5)) * (Math.PI / 2))) / d;
  return { x: x * k, y: y * k };
}

function tiles(radius: number): Tile[] {
  const size = radius / 6.2;
  const high = size * Math.sqrt(3);
  const list: Tile[] = [];
  for (let col = -7; col <= 7; col++) {
    for (let row = -8; row <= 0; row++) {
      const cx = col * size * 1.5;
      const cy = row * high + (col % 2 ? high / 2 : 0) - high * 0.52;
      const at = bend(cx, cy, radius);
      if (cy > -high * 0.4 || Math.hypot(at.x, at.y) > radius * 0.97) continue;
      const corners: number[] = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        const p = bend(cx + Math.cos(a) * size * 0.93, cy + Math.sin(a) * size * 0.93, radius);
        corners.push(p.x - at.x, p.y - at.y);
      }
      const view = new Graphics()
        .poly(corners)
        .fill({ color: SKY, alpha: 0.2 })
        .stroke({ width: 1.8, color: 0xe6f6ff, alpha: 0.95, join: "round" });
      view.position.copyFrom(at);
      view.alpha = 0;
      list.push({ view, at, heat: 0, turn: Math.hypot(at.x, at.y + radius * 0.5) / (radius * 1.2) });
    }
  }
  return list;
}

/** The glass of the dome: nearly clear in the middle, bright at the edge. */
function shell(radius: number): Graphics {
  const g = new Graphics();
  const half = (r: number): Graphics => g.arc(0, 0, r, Math.PI, 0).closePath();
  half(radius).fill({ color: DEEP, alpha: 0.1 });
  for (const [r, width, alpha] of [
    [0.93, 0.14, 0.1],
    [0.965, 0.07, 0.18],
  ])
    g.arc(0, 0, radius * r, Math.PI, 0).stroke({ width: radius * width, color: SKY, alpha });
  g.arc(0, 0, radius * 1.03, Math.PI, 0).stroke({ width: radius * 0.05, color: SKY, alpha: 0.22 });
  g.arc(0, 0, radius, Math.PI, 0).stroke({ width: 4, color: 0xffffff, alpha: 0.95 });
  // Light sliding over the glass.
  g.arc(0, 0, radius * 0.86, Math.PI * 1.13, Math.PI * 1.34).stroke({
    width: radius * 0.05,
    color: 0xffffff,
    alpha: 0.6,
    cap: "round",
  });
  g.arc(0, 0, radius * 0.86, Math.PI * 1.38, Math.PI * 1.41).stroke({
    width: radius * 0.05,
    color: 0xffffff,
    alpha: 0.6,
    cap: "round",
  });
  return g;
}

/** Defensive magic: a dome of tiles that lights up wherever something hits it, your cursor included. */
export function barrier(pet: PetHandle): Activity {
  const stage = stageFor(pet);
  const props = new Props(pet);
  const radius = pet.character.height * 1.75 * pet.scale;
  const center: Point = { x: pet.x, y: pet.ground };
  // What she says goes over the dome, not behind its glass.
  pet.pose.headroom = Math.max(0, pet.headTop().y - (center.y - radius)) + 14;
  const dome = new Container();
  const wall = tiles(radius);
  const glass = shell(radius);
  dome.addChild(glass, ...wall.map(({ view }) => view));
  let built = 0;
  let gone = 0;
  let clock = 0;
  let lastBounce = 0;

  /** Something met the wall at `angle`: the tiles around it flare up and pass it on. */
  const hit = (angle: number, strength: number): Point => {
    const at = { x: Math.cos(angle) * radius * 0.94, y: Math.sin(angle) * radius * 0.94 };
    for (const tile of wall) {
      const near = 1 - Math.hypot(tile.at.x - at.x, tile.at.y - at.y) / (radius * (0.5 + strength * 0.4));
      tile.heat = Math.max(tile.heat, near * 1.2);
    }
    const spot = { x: center.x + at.x, y: center.y + at.y };
    pet.effects.ring(spot, 0xffffff, radius * (0.16 + strength * 0.16), 380, 3);
    pet.effects.sparkles(spot, 5 + Math.round(strength * 9), radius * 0.12, [0xffffff, SKY, GILT]);
    return spot;
  };
  const live = (deltaMs: number): void => {
    clock += deltaMs;
    for (const tile of wall) {
      tile.heat = Math.max(0, tile.heat - deltaMs / 620);
      const shown = overshoot(part(built, tile.turn * 0.75, tile.turn * 0.75 + 0.25));
      const wave = 0.5 + 0.5 * Math.sin(clock / 420 - tile.at.x / (radius * 0.32) + tile.at.y / (radius * 0.6));
      const left = 1 - part(gone, tile.turn * 0.6, tile.turn * 0.6 + 0.4);
      tile.view.alpha = Math.min(1, shown) * left * (0.3 + 0.24 * wave + tile.heat * 0.7);
      tile.view.scale.set(Math.max(0, shown) * (1 + tile.heat * 0.1) * (0.6 + 0.4 * left));
      tile.view.tint = tile.heat > 0.45 ? GILT : 0xffffff;
    }
    glass.alpha = ease(built) * (1 - gone);
    const cursor = pet.cursor;
    if (!cursor || built < 1 || gone || clock - lastBounce < 500) return;
    const dx = cursor.x - center.x;
    const dy = cursor.y - center.y;
    const distance = Math.hypot(dx, dy) || 1;
    if (dy < 0 && distance < radius + 12) {
      lastBounce = clock;
      hit(Math.atan2(dy, dx), 0.3);
      pet.pushCursor((dx / distance) * 110, (dy / distance) * 110);
      sounds.play("zap");
    }
  };

  /** A bolt of dark magic out of nowhere, straight at the dome. */
  const attack = (angle: number, size: number): void => {
    const far = radius + stage.width * 0.32;
    const from = {
      x: clamp(center.x + Math.cos(angle) * far, stage.left + 10, stage.right - 10),
      y: Math.max(stage.top + 10, center.y + Math.sin(angle) * far),
    };
    const target = { x: center.x + Math.cos(angle) * radius, y: center.y + Math.sin(angle) * radius };
    const lifeMs = 340;
    const g = new Graphics()
      .poly([-70 * size, 0, 0, -9 * size, 26 * size, 0, 0, 9 * size])
      .fill({ color: 0x6b4bd8, alpha: 0.4 })
      .poly([-44 * size, 0, 2, -5 * size, 20 * size, 0, 2, 5 * size])
      .fill(0x2a1a5e)
      .stroke({ width: 1.6, color: 0xc9b2ff });
    g.rotation = Math.atan2(target.y - from.y, target.x - from.x);
    pet.effects.ring(from, 0x9a7cff, 34 * size, 320, 3);
    pet.effects.thing(g, from, {
      vx: (target.x - from.x) / lifeMs,
      vy: (target.y - from.y) / lifeMs,
      lifeMs,
      fade: "none",
      front: true,
      onEnd: () => {
        const spot = hit(angle, size > 1.5 ? 1 : 0.55);
        // It breaks like glass.
        for (let i = 0; i < 5 + size * 4; i++) {
          const s = randomBetween(3, 7) * size;
          const shard = new Graphics().poly([-s, 0, 0, -s * 0.5, s, 0, 0, s * 0.5]).fill(pick([0xc9b2ff, 0x6b4bd8]));
          const away = angle + randomBetween(-1.1, 1.1);
          const pace = randomBetween(0.12, 0.42);
          pet.effects.thing(shard, spot, {
            vx: Math.cos(away) * pace,
            vy: Math.sin(away) * pace,
            gravity: 0.0009,
            spin: randomBetween(-0.02, 0.02),
            lifeMs: randomBetween(420, 800),
          });
        }
        pet.effects.shake(size > 1.5 ? 7 : 2, 260);
        sounds.play(size > 1.5 ? "boom" : "clack");
      },
    });
  };
  const volley = [
    { at: 0.05, angle: -2.55, size: 1 },
    { at: 0.16, angle: -0.6, size: 1 },
    { at: 0.27, angle: -1.95, size: 1 },
    { at: 0.36, angle: -1.05, size: 1 },
    { at: 0.43, angle: -2.75, size: 1 },
    { at: 0.62, angle: pet.x > stage.middle ? -2.2 : -0.94, size: 2.4 },
  ];
  let next = 0;

  return new Sequence(
    [
      {
        ms: 1300,
        enter: () => {
          pet.react({ eyes: "half", mouth: "flat", brows: "focused" }, 1300);
          pet.say(pick(["Defensive magic. Boring, but it works.", "Barrier.", "Try to touch me. Go on."]), 1900);
          castCircle(pet, { x: center.x, y: center.y - 2 }, radius * 0.98, SKY, 8200, { flatten: 0.16, spin: 0.0009 });
          castCircle(pet, { x: center.x, y: center.y - 2 }, radius * 0.5, GILT, 8200, { flatten: 0.16, spin: -0.0014 });
          props.add(dome, center, { front: true });
          sounds.play("sparkle");
        },
        tick: (t, deltaMs) => {
          built = t;
          live(deltaMs);
        },
      },
      {
        ms: 6000,
        enter: () => {
          built = 1;
          pet.react({ eyes: "half", mouth: "smirk", brows: "sly" }, 3400);
        },
        tick: (t, deltaMs) => {
          live(deltaMs);
          if (next < volley.length && t >= volley[next].at) {
            const { angle, size } = volley[next++];
            attack(angle, size);
            // The last one is big enough for her to open one eye properly.
            if (size > 1.5) pet.react({ eyes: "normal", mouth: "flat", brows: "raised" }, 900);
          }
        },
      },
      {
        ms: 1100,
        enter: () => {
          pet.react({ eyes: "half", mouth: "smile", brows: "none" }, 2000);
          pet.say(pick(["Mm. Nobody got through.", "Dispelled."]), 1900);
          pet.effects.ring({ x: center.x, y: center.y - radius * 0.4 }, 0xffffff, radius * 1.2, 620, 3);
          sounds.play("chime");
        },
        tick: (t, deltaMs) => {
          gone = Math.max(0.001, t);
          live(deltaMs);
          // The tiles let go one by one and drift up as light.
          if (Math.random() < 0.4) {
            const { at } = pick(wall);
            pet.effects.sparkles({ x: center.x + at.x, y: center.y + at.y }, 1, 8, [0xffffff, SKY]);
          }
        },
      },
    ],
    () => {
      props.clear();
      pet.pose.headroom = 0;
    },
  );
}

// --- The hero's sword ---------------------------------------------------------------

const INK = 0x2a2440;
const GOLD = 0xf6c452;
const LINE = { width: 3, color: INK, join: "round", cap: "round" } as const;
/** The top of the boulder, and where the sword's guard sits while it's stuck in it. */
const CREST = -62;
const STUCK = CREST - 14;

/** A mossy boulder that has been waiting a long while. It stands on (0, 0). */
function boulder(): Graphics {
  const g = new Graphics()
    .moveTo(-66, 0)
    .bezierCurveTo(-74, -26, -52, -34, -44, -50)
    .bezierCurveTo(-30, -68, -12, -60, 0, CREST - 2)
    .bezierCurveTo(16, -68, 36, -58, 44, -44)
    .bezierCurveTo(54, -32, 74, -24, 66, 0)
    .closePath()
    .fill(0x9aa0ae)
    .stroke(LINE)
    // Light on one side, shade on the other, and its cracks.
    .moveTo(-48, -40)
    .bezierCurveTo(-34, -60, -16, -54, -4, -56)
    .bezierCurveTo(-22, -46, -36, -44, -48, -40)
    .fill({ color: 0xd3d8e2, alpha: 0.9 })
    .moveTo(30, -4)
    .bezierCurveTo(54, -8, 60, -18, 58, -26)
    .bezierCurveTo(70, -16, 66, -6, 62, -2)
    .fill({ color: 0x6d7385, alpha: 0.75 })
    .moveTo(-30, -6)
    .lineTo(-22, -20)
    .lineTo(-27, -30)
    .moveTo(24, -44)
    .lineTo(18, -32)
    .lineTo(26, -24)
    .stroke({ width: 1.8, color: 0x5d6272, cap: "round", join: "round" })
    // Moss on top.
    .moveTo(-44, -50)
    .bezierCurveTo(-30, -68, -12, -60, 0, CREST - 2)
    .bezierCurveTo(16, -68, 36, -58, 44, -44)
    .quadraticCurveTo(36, -46, 33, -38)
    .quadraticCurveTo(26, -50, 15, -48)
    .quadraticCurveTo(9, -40, 2, -50)
    .quadraticCurveTo(-8, -46, -14, -50)
    .quadraticCurveTo(-20, -40, -26, -48)
    .quadraticCurveTo(-36, -50, -44, -50)
    .fill(0x74b85f)
    .stroke({ width: 2, color: 0x3f7a36, join: "round" });
  // The little blue flowers she'd know anywhere.
  for (const [x, y] of [
    [-34, -52],
    [27, -52],
    [-54, -8],
    [49, -9],
    [57, -6],
  ]) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      g.circle(x + Math.cos(a) * 4, y + Math.sin(a) * 4, 3.4);
    }
    g.fill(0x86b4ff).stroke({ width: 1, color: 0x3d5aa8 }).circle(x, y, 2.2).fill(0xffe27a);
  }
  return g;
}

/** The sword, with the middle of its guard at (0, 0): blade down, grip up. */
function heroBlade(): Container {
  const blade = new Graphics()
    .poly([-8, 0, 8, 0, 7, 52, 0, 66, -7, 52])
    .fill(0xe4ecf8)
    .stroke(LINE)
    .poly([0, 3, 5, 3, 4.4, 50, 0, 60])
    .fill({ color: 0xa9bbd8, alpha: 0.9 })
    .moveTo(-3.6, 5)
    .lineTo(-3.4, 46)
    .stroke({ width: 2, color: 0xffffff, cap: "round" });
  const hilt = new Graphics().roundRect(-4.5, -34, 9, 32, 3).fill(0x3f62c8).stroke(LINE);
  for (const y of [-27, -20, -13]) hilt.moveTo(-4.5, y).lineTo(4.5, y + 4);
  hilt.stroke({ width: 1.6, color: 0x1f3270 }).circle(0, -38, 6.5).fill(GOLD).stroke(LINE);
  // A guard like a pair of wings.
  for (const side of [-1, 1])
    hilt
      .moveTo(side * 3, -6)
      .bezierCurveTo(side * 16, -8, side * 24, -16, side * 31, -13)
      .quadraticCurveTo(side * 25, -8, side * 27, -4)
      .quadraticCurveTo(side * 20, -3, side * 21, 1)
      .bezierCurveTo(side * 13, 5, side * 7, 5, side * 3, 5)
      .closePath()
      .fill(GOLD)
      .stroke(LINE);
  hilt
    .poly([0, -8, 7, -1, 0, 7, -7, -1])
    .fill(0xe03a52)
    .stroke({ width: 2, color: INK, join: "round" })
    .poly([0, -5.5, 3.4, -1.6, -4, -1.6])
    .fill({ color: 0xffffff, alpha: 0.7 })
    .circle(0, -38, 2.4)
    .fill(0xfff0b8);
  return new Container({ children: [blade, hilt] });
}

/** A hero's sword, stuck in a rock, right there on your screen. */
export function heroSword(pet: PetHandle): Activity {
  const stage = stageFor(pet);
  const props = new Props(pet);
  const s = pet.scale * 1.2;
  const side = pet.x < stage.middle ? 1 : -1;
  const home = clamp(pet.x + side * 220 * pet.scale, stage.left + 110 * s, stage.right - 110 * s);
  const beside = home - side * 132 * pet.scale;
  const parade = clamp(beside - side * 230 * pet.scale, stage.left + 130 * s, stage.right - 130 * s);

  const rock = boulder();
  const sword = heroBlade();
  const tether = new Graphics();
  const beam = new Graphics()
    .poly([-26, -520, 26, -520, 82, 0, -82, 0])
    .fill({ color: 0xfff1b8, alpha: 0.2 })
    .poly([-12, -520, 12, -520, 38, 0, -38, 0])
    .fill({ color: 0xffffff, alpha: 0.22 });
  /** The base of the boulder. */
  const at: Point = { x: home, y: stage.floor };
  let clock = 0;
  const placeRock = (tilt = 0, size = 1): void => {
    rock.position.set(at.x, at.y);
    rock.rotation = tilt;
    rock.scale.set(s * size);
  };
  /** The sword where it's stuck, `up` px pulled out of the rock. */
  const stick = (up = 0, size = 1): void => {
    const y = (STUCK - up) * s * size;
    sword.position.set(at.x - Math.sin(rock.rotation) * y, at.y + Math.cos(rock.rotation) * y);
    sword.rotation = rock.rotation;
    sword.scale.set(s * size);
  };
  const grip = (): Point => ({ x: sword.x + Math.sin(sword.rotation) * 22 * s, y: sword.y - 22 * s });
  /** A thread of magic from the staff to whatever it's tugging. */
  const tie = (to: Point, strength: number): void => {
    const from = pet.toGlobal(pet.character.wand ?? { x: 0, y: -pet.character.height });
    tether.clear();
    for (const [width, color, alpha] of [
      [9 * strength, 0xb48cff, 0.35],
      [3 * strength, 0xfff3c4, 1],
    ] as const) {
      tether.moveTo(from.x, from.y);
      for (let i = 1; i <= 16; i++) {
        const t = i / 16;
        const wave = Math.sin(t * TAU * 2 - clock / 60) * 7 * strength * Math.sin(t * Math.PI);
        tether.lineTo(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t + wave);
      }
      tether.stroke({ width, color, alpha, cap: "round" });
    }
  };
  /** One heave: it strains, the sword trembles, and gives nothing. */
  const heave = (hard: number, t: number, deltaMs: number): void => {
    clock += deltaMs;
    const strain = Math.sin(Math.min(1, t * 1.15) * Math.PI);
    placeRock(Math.sin(clock / 22) * 0.012 * strain * hard);
    stick(strain * 5 * hard + Math.sin(clock / 16) * 1.4 * strain);
    tie(grip(), 0.4 + strain * hard * 0.6);
    pet.pose.lean = -side * 0.16 * strain * hard;
    pet.pose.scaleY = 1 - 0.06 * strain * hard;
    if (Math.random() < 0.25 * strain) pet.effects.sparkles(grip(), 2, 22 * s, [0xffffff, 0xfff3c4, 0xb48cff]);
  };

  return new Sequence(
    [
      {
        ms: 1900,
        enter: () => {
          props.add(beam, at);
          props.add(sword, at);
          props.add(rock, at);
          props.add(tether, { x: 0, y: 0 }, { front: true });
          placeRock(0, 0);
          stick(0, 0);
          beam.alpha = 0;
          pet.pose.scaleX = side;
          pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, 1900);
          pet.say(pick(["Oh. The hero's sword.", "A legendary sword. On your screen, of all places."]), 2200);
          sounds.play("pierce");
        },
        tick: (t) => {
          const k = overshoot(part(t, 0.1, 0.6));
          beam.alpha = part(t, 0, 0.3);
          beam.scale.set(s, 1);
          placeRock(Math.sin(t * 60) * 0.02 * (1 - k), k);
          stick(0, k);
          if (t < 0.5 && Math.random() < 0.4) pet.effects.dust({ x: home, y: stage.floor }, 0, -1, 4, 80 * s);
        },
      },
      {
        ms: 2400,
        enter: () => pet.react({ eyes: "sparkle", mouth: "smile", brows: "none", blush: true }, 1600),
        tick: (_, deltaMs) => {
          pet.walkTowards(beside, 0.16, deltaMs);
          if (Math.random() < 0.1) pet.effects.sparkles(grip(), 2, 24 * s, [0xffffff, 0xfff3c4]);
        },
        until: () => Math.abs(pet.x - beside) < 2,
      },
      {
        ms: 2300,
        enter: () => {
          pet.setX(beside);
          pet.pose.scaleX = side;
          pet.react({ eyes: "half", mouth: "flat", brows: "raised" }, 2300);
          pet.say("It says: only a true hero may draw it.", 2300);
        },
        tick: (t) => (pet.pose.lean = side * 0.1 * ease(part(t, 0, 0.3))),
      },
      {
        ms: 1500,
        enter: () => {
          pet.react({ eyes: "squeeze", mouth: "flat", brows: "focused" }, 1500);
          sounds.play("gather");
        },
        tick: (t, deltaMs) => heave(0.7, t, deltaMs),
      },
      {
        ms: 2100,
        enter: () => {
          tether.clear();
          pet.pose.lean = 0;
          pet.pose.scaleY = 1;
          pet.react({ eyes: "squeeze", mouth: "wavy", brows: "focused", sweat: true }, 2100);
          pet.say("Hnnnng.", 1200);
          sounds.play("sigh");
        },
        tick: (t, deltaMs) => {
          if (t > 0.35) heave(1.2, part(t, 0.35, 1), deltaMs);
        },
      },
      {
        ms: 2200,
        enter: () => {
          tether.clear();
          placeRock();
          stick();
          Object.assign(pet.pose, NEUTRAL_POSE, { scaleX: side });
          beam.alpha = 0;
          pet.react({ eyes: "half", mouth: "pout", brows: "none", blush: true }, 2200);
          pet.say(pick(["...Fine. I'm not a hero.", "The hero was shorter than this made him sound."]), 2200);
          sounds.play("clack");
        },
      },
      {
        ms: 1900,
        enter: () => {
          pet.react({ eyes: "normal", mouth: "smirk", brows: "sly" }, 1900);
          pet.say("It never said anything about the rock.", 1900);
        },
      },
      {
        // Up comes the whole thing, sword and all.
        ms: 1600,
        enter: () => {
          pet.react({ eyes: "closed", mouth: "smile", brows: "focused" }, 1600);
          castCircle(pet, { x: home, y: stage.floor - 2 }, 84 * s, 0xb48cff, 5200, { flatten: 0.22, spin: 0.002 });
          pet.effects.shake(5, 300);
          pet.effects.dust({ x: home, y: stage.floor }, 0, -1, 14, 100 * s);
          sounds.play("rubble");
        },
        tick: (t, deltaMs) => {
          clock += deltaMs;
          const k = ease(t);
          const over = pet.headTop();
          at.x = home + (pet.x - home) * k;
          at.y = stage.floor + (over.y - 26 * s - stage.floor) * k;
          placeRock(Math.sin(clock / 90) * 0.05);
          stick();
          tie(at, 1);
          pet.pose.headroom = 130 * s * k;
          if (Math.random() < 0.3) pet.effects.dust({ x: at.x, y: at.y + 6 }, 0, 1, 2, 60 * s);
        },
      },
      {
        ms: 3800,
        enter: () => {
          pet.react({ eyes: "happy", mouth: "grin", brows: "none", blush: true }, 3800);
          pet.say(pick(["Got it. Technically.", "I'll take it home like this."]), 2800);
          sounds.play("fanfare");
        },
        tick: (t, deltaMs) => {
          clock += deltaMs;
          pet.walkTowards(parade, 0.09, deltaMs);
          at.x = pet.x;
          at.y = pet.headTop().y - 26 * s + Math.sin(clock / 260) * 6 * s;
          placeRock(Math.sin(clock / 300) * 0.06);
          stick();
          tie(at, 0.8);
          if (Math.random() < 0.15)
            pet.effects.sparkles({ x: at.x, y: at.y - 40 * s }, 2, 60 * s, [0xffffff, 0xfff3c4]);
          if (t > 0.98) tether.clear();
        },
      },
      {
        // The sword, on its own, slides out and bows to her.
        ms: 2400,
        enter: () => {
          pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, 2400);
          pet.say("Oh. Now you want to come out?", 2400);
          sounds.play("chime");
        },
        tick: (t, deltaMs) => {
          clock += deltaMs;
          tie(at, 0.8);
          const out = ease(part(t, 0, 0.3));
          const fly = ease(part(t, 0.3, 0.65));
          stick(out * 70);
          const from = { x: sword.x, y: sword.y };
          const to = { x: pet.x + pet.pose.scaleX * 82 * pet.scale, y: pet.ground - 96 * s };
          sword.position.set(from.x + (to.x - from.x) * fly, from.y + (to.y - from.y) * fly);
          sword.rotation = Math.sin(fly * Math.PI) * 1.2 - side * 0.7 * Math.sin(part(t, 0.7, 1) * Math.PI);
          if (Math.random() < 0.35) pet.effects.sparkles({ x: sword.x, y: sword.y }, 1, 24 * s, [0xffffff, 0xfff3c4]);
        },
      },
      {
        ms: 1500,
        enter: () => {
          pet.pose.scaleX = -side;
          pet.react({ eyes: "closed", mouth: "pout", brows: "none", puffed: true }, 1500);
          pet.say(pick(["Too late. I have a rock now.", "No. I'm attached to the rock."]), 1700);
        },
        tick: (_, deltaMs) => {
          clock += deltaMs;
          tie(at, 0.8);
          sword.y += Math.sin(clock / 90) * 0.3;
        },
      },
      {
        // Offended, it zips home, and the rock goes back where it came from.
        ms: 2600,
        enter: () => {
          tether.clear();
          pet.pose.headroom = 0;
          pet.react({ eyes: "half", mouth: "flat", brows: "raised" }, 2600);
          pet.say("...Show-off.", 2200);
          sounds.play("whoosh");
        },
        tick: (t) => {
          const back = easeIn(part(t, 0, 0.22));
          const fall = easeIn(part(t, 0.22, 0.45));
          const sink = ease(part(t, 0.6, 1));
          if (back < 1) {
            stick();
            const seat = { x: sword.x, y: sword.y };
            const from = { x: pet.x - side * 82 * pet.scale, y: pet.ground - 96 * s };
            sword.position.set(from.x + (seat.x - from.x) * back, from.y + (seat.y - from.y) * back);
            return;
          }
          const top = pet.headTop().y - 26 * s;
          at.y = top + (stage.floor - top) * fall + sink * 80 * s;
          placeRock(0, 1 - sink * 0.5);
          stick(0, 1 - sink * 0.5);
          rock.alpha = sword.alpha = 1 - sink;
          if (fall >= 1 && t < 0.52) {
            pet.effects.shake(7, 160);
            pet.effects.dust({ x: at.x, y: stage.floor }, 0, -1, 6, 90 * s);
          }
        },
      },
    ],
    () => {
      props.clear();
      Object.assign(pet.pose, NEUTRAL_POSE);
    },
  );
}
