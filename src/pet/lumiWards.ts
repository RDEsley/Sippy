/**
 * Two of Lumi's smaller habits, drawn in full: the ward she hides behind, a
 * dome of magic tiles, and the treasure chests that keep eating her.
 */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp, pick, randomBetween } from "../shared/math";
import { ease, every, NEUTRAL_POSE, Sequence, type Activity, type PetHandle } from "./hobbies";
import { easeIn, easeOut, overshoot, part, Props, stageFor, TAU } from "./showKit";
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

// --- The chest ----------------------------------------------------------------------

const INK = 0x2f1620;
const GOLD = 0xf6c452;
const GOLD_DARK = 0xc48a26;
const HALF = 74;
const RIM = -58;

interface Chest {
  /** Lid, mouth and eyes: behind whoever is being eaten. */
  back: Container;
  /** The box and its lower teeth: in front. */
  front: Container;
  open(k: number): void;
  /** 0: just a chest. 1: looking at you. */
  wake(k: number, look?: number): void;
}

function rivets(g: Graphics, points: readonly [number, number][]): Graphics {
  for (const [x, y] of points) g.circle(x, y, 2.6);
  return g.fill(0xfff0b8).stroke({ width: 1.2, color: GOLD_DARK });
}

/** A treasure chest worth walking up to. It stands on (0, 0). */
function chest(): Chest {
  const line = { width: 3.4, color: INK, join: "round", cap: "round" } as const;
  const thin = { width: 1.8, color: 0x5b2c1f, alpha: 0.75, cap: "round" } as const;
  const teeth = (down: boolean): Graphics => {
    const g = new Graphics();
    const lengths = [13, 22, 14, 17, 15, 17, 14, 22, 13];
    const wide = (HALF * 2 - 10) / lengths.length;
    lengths.forEach((long, i) => {
      const x = -HALF + 5 + i * wide;
      const tip = down ? long : -long;
      g.moveTo(x, 0)
        .quadraticCurveTo(x + wide * 0.16, tip * 0.7, x + wide / 2, tip)
        .quadraticCurveTo(x + wide * 0.84, tip * 0.7, x + wide, 0)
        .closePath();
    });
    return g.fill(0xfff8e6).stroke({ width: 2, color: INK, join: "round" });
  };

  // The dark between the lid and the box, taller the wider it opens.
  const throat = new Graphics()
    .roundRect(-HALF + 5, -100, HALF * 2 - 10, 112, 16)
    .fill(0x1b0716)
    .ellipse(0, -8, HALF * 0.74, 34)
    .fill(0x4a1030)
    .ellipse(0, 2, HALF * 0.5, 22)
    .fill(0x7a1f45);
  throat.y = RIM;
  const eyes = new Container();
  const pupils = [-1, 1].map((side) => {
    const eye = new Graphics()
      .circle(side * 26, 0, 17)
      .fill({ color: 0xffd84d, alpha: 0.2 })
      .moveTo(side * 40, -9)
      .quadraticCurveTo(side * 36, 9, side * 24, 8)
      .quadraticCurveTo(side * 12, 6, side * 12, 1)
      .closePath()
      .fill(0xffe27a);
    const pupil = new Graphics().ellipse(side * 26, 1, 2.4, 6).fill(INK);
    eyes.addChild(eye, pupil);
    return pupil;
  });

  const lid = new Container();
  const top = new Graphics()
    .moveTo(-HALF, 0)
    .bezierCurveTo(-HALF - 2, -46, -HALF * 0.66, -62, 0, -62)
    .bezierCurveTo(HALF * 0.66, -62, HALF + 2, -46, HALF, 0)
    .closePath()
    .fill(0xa9562f)
    .stroke(line)
    // Light on the curve, shade under it, the planks.
    .moveTo(-HALF * 0.7, -46)
    .bezierCurveTo(-HALF * 0.4, -57, HALF * 0.4, -57, HALF * 0.7, -46)
    .bezierCurveTo(HALF * 0.4, -50, -HALF * 0.4, -50, -HALF * 0.7, -46)
    .fill({ color: 0xffc98a, alpha: 0.75 })
    .rect(-HALF + 4, -14, HALF * 2 - 8, 8)
    .fill({ color: 0x5b2c1f, alpha: 0.45 })
    .moveTo(-HALF + 7, -22)
    .bezierCurveTo(-40, -30, 40, -30, HALF - 7, -22)
    .moveTo(-HALF + 14, -37)
    .bezierCurveTo(-40, -45, 40, -45, HALF - 14, -37)
    .stroke(thin);
  for (const side of [-1, 1])
    top
      .poly([side * 40, 0, side * 38, -57, side * 50, -52, side * 55, 0])
      .fill(GOLD)
      .stroke({ width: 2.2, color: INK, join: "round" })
      .poly([side * 41.5, -2, side * 39.8, -54, side * 42.6, -53, side * 45, -2])
      .fill({ color: 0xffffff, alpha: 0.4 });
  top
    .roundRect(-HALF - 3, -9, HALF * 2 + 6, 11, 4)
    .fill(GOLD)
    .stroke({ width: 2.4, color: INK });
  rivets(top, [
    [-47, -40],
    [-48.5, -22],
    [47, -40],
    [48.5, -22],
    [-65, -3.5],
    [-22, -3.5],
    [22, -3.5],
    [65, -3.5],
  ]);
  // The lock, with a gem that is a little too red.
  top
    .moveTo(-15, -20)
    .lineTo(15, -20)
    .lineTo(15, 4)
    .quadraticCurveTo(14, 15, 0, 20)
    .quadraticCurveTo(-14, 15, -15, 4)
    .closePath()
    .fill(GOLD)
    .stroke({ width: 2.6, color: INK, join: "round" })
    .poly([0, -15, 8.6, -3, 0, 11, -8.6, -3])
    .fill(0xe03a52)
    .stroke({ width: 1.8, color: INK, join: "round" })
    .poly([0, -12, 4, -4, -5.6, -4])
    .fill({ color: 0xffffff, alpha: 0.65 });
  const fangs = teeth(true);
  lid.addChild(fangs, top);

  const box = new Graphics()
    // Lion feet.
    .ellipse(-HALF + 13, -2, 14, 7)
    .ellipse(HALF - 13, -2, 14, 7)
    .fill(GOLD_DARK)
    .stroke({ width: 2.4, color: INK })
    .moveTo(-HALF, RIM)
    .lineTo(HALF, RIM)
    .lineTo(HALF - 6, -8)
    .quadraticCurveTo(HALF - 7, -3, HALF - 13, -3)
    .lineTo(-HALF + 13, -3)
    .quadraticCurveTo(-HALF + 7, -3, -HALF + 6, -8)
    .closePath()
    .fill(0x94482a)
    .stroke(line)
    .rect(-HALF + 5, RIM + 11, HALF * 2 - 10, 7)
    .fill({ color: 0x5b2c1f, alpha: 0.45 })
    .moveTo(-HALF + 7, -34)
    .lineTo(HALF - 7, -34)
    .moveTo(-HALF + 8, -18)
    .lineTo(HALF - 8, -18)
    .moveTo(-16, -34)
    .lineTo(-16, -18)
    .moveTo(20, -18)
    .lineTo(20, -5)
    .moveTo(-28, -18)
    .lineTo(-28, -5)
    .stroke(thin);
  for (const side of [-1, 1])
    box
      .poly([side * 40, RIM, side * 55, RIM, side * 51, -3, side * 38, -3])
      .fill(GOLD)
      .stroke({ width: 2.2, color: INK, join: "round" })
      .poly([side * 41.5, RIM + 12, side * 45, RIM + 12, side * 43, -5, side * 40, -5])
      .fill({ color: 0xffffff, alpha: 0.4 })
      .poly([side * HALF, RIM, side * (HALF - 6), -5, side * (HALF - 19), -4, side * (HALF - 9), -22])
      .fill(GOLD)
      .stroke({ width: 2, color: INK, join: "round" });
  box
    .roundRect(-HALF - 3, RIM - 1, HALF * 2 + 6, 11, 4)
    .fill(GOLD)
    .stroke({ width: 2.4, color: INK });
  rivets(box, [
    [-46, -26],
    [-45, -12],
    [46, -26],
    [45, -12],
    [-65, RIM + 4.5],
    [-24, RIM + 4.5],
    [24, RIM + 4.5],
    [65, RIM + 4.5],
  ]);
  const low = teeth(false);
  low.y = RIM + 1;

  const back = new Container({ children: [throat, eyes, lid] });
  const front = new Container({ children: [low, box] });
  const open = (k: number): void => {
    lid.y = RIM - k * 74;
    lid.rotation = -0.1 * k;
    throat.scale.y = Math.max(0.02, k * 0.86);
    eyes.y = RIM - 6 - k * 34;
    const shown = k > 0.03;
    low.visible = shown;
    fangs.visible = shown;
    throat.visible = shown;
    eyes.visible = shown;
  };
  const wake = (k: number, look = 0): void => {
    eyes.alpha = clamp(k, 0, 1);
    eyes.scale.y = clamp(k, 0.02, 1);
    for (const pupil of pupils) pupil.x = look * 4;
  };
  open(0);
  wake(0);
  return { back, front, open, wake };
}

/** A tongue from the back of the mouth to whatever it wants. */
function drawTongue(g: Graphics, from: Point, to: Point, sag: number, width: number): void {
  const mid = { x: (from.x + to.x) / 2, y: Math.max(from.y, to.y) + sag };
  g.clear();
  for (const [w, color] of [
    [width + 6, INK],
    [width, 0xe8587c],
  ] as const) {
    g.moveTo(from.x, from.y).quadraticCurveTo(mid.x, mid.y, to.x, to.y).stroke({ width: w, color, cap: "round" });
  }
  g.moveTo(from.x, from.y - width * 0.16)
    .quadraticCurveTo(mid.x, mid.y - width * 0.16, to.x, to.y - width * 0.16)
    .stroke({ width: width * 0.26, color: 0xffa3b8, alpha: 0.9, cap: "round" });
}

/** A chest. Ninety-nine to one it bites. She has never once walked away. */
export function mimicChest(pet: PetHandle): Activity {
  const stage = stageFor(pet);
  const props = new Props(pet);
  const s = pet.scale * 1.5;
  const { back, front, open, wake } = chest();
  const tongue = new Graphics();
  const side = pet.x < stage.middle ? 1 : -1;
  const x = clamp(pet.x + side * 240 * pet.scale, stage.left + 120 * s, stage.right - 120 * s);
  const beside = x - side * 172 * pet.scale;
  const mouth: Point = { x, y: stage.floor + (RIM - 4) * s };
  let lid = 0;
  const gape = (k: number): void => open((lid = k));
  /** Moves both halves as one: hop, tilt and squash. */
  const place = (jump = 0, turn = 0, wide = 1, tall = 1): void => {
    for (const half of [back, front]) {
      half.position.set(x, stage.floor - jump);
      half.rotation = turn;
      half.scale.set(s * wide, s * tall);
    }
  };
  /** Between the floor beside the chest and the middle of its mouth. */
  const carry = (t: number, arc: number): void => {
    pet.setX(beside + (x - beside) * t);
    pet.pose.hover = 40 * s * t + Math.sin(t * Math.PI) * arc * s;
    const small = 1 - 0.62 * easeIn(t);
    pet.pose.scaleX = side * small;
    pet.pose.scaleY = small;
  };
  const chew = every(430, () => {
    pet.effects.dust({ x: x - side * 60 * s, y: stage.floor }, 0, -1, 3, 26);
    sounds.play("clack");
  });

  return new Sequence(
    [
      {
        ms: 1900,
        enter: () => {
          props.add(back, { x, y: stage.floor });
          props.add(tongue, { x: 0, y: 0 }, { front: true });
          props.add(front, { x, y: stage.floor }, { front: true });
          place(0, 0, 0, 0);
          sounds.play("chime");
          pet.pose.scaleX = side;
          pet.react({ eyes: "sparkle", mouth: "o", brows: "raised" }, 1900);
          pet.say(
            pick(["A chest! There could be a grimoire inside.", "My detection spell says 99% mimic. So, 1% grimoire."]),
            2300,
          );
        },
        tick: (t) => {
          const k = overshoot(part(t, 0, 0.25));
          place(0, 0, k, k);
          if (Math.random() < 0.14)
            pet.effects.sparkles({ x, y: stage.floor - 80 * s }, 2, 60 * s, [0xffe08a, 0xffffff]);
        },
      },
      {
        ms: 1600,
        enter: () => pet.react({ eyes: "sparkle", mouth: "smile", brows: "none", blush: true }, 1600),
        tick: (_, deltaMs) => pet.walkTowards(beside, 0.16, deltaMs),
        until: () => Math.abs(pet.x - beside) < 2,
      },
      {
        // The lid creaks up. It's very dark in there.
        ms: 900,
        enter: () => {
          pet.setX(beside);
          sounds.play("creak");
        },
        tick: (t) => {
          gape(0.42 * ease(t));
          pet.pose.lean = side * 0.14 * ease(t);
        },
      },
      {
        // The dark opens its eyes.
        ms: 1100,
        enter: () => {
          pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, 1100);
          pet.say(pick(["Ah.", "So it's the 99%."]), 1100);
        },
        tick: (t) => {
          wake(easeOut(part(t, 0.1, 0.3)), -side);
          pet.pose.lean = side * (0.14 - 0.24 * easeOut(part(t, 0.15, 0.4)));
        },
      },
      {
        ms: 340,
        enter: () => sounds.play("slurp"),
        tick: (t) => {
          gape(0.42 + 0.58 * easeOut(t * 1.6));
          const waist = pet.toGlobal({ x: 0, y: -pet.character.height * 0.3 });
          const k = easeOut(t);
          const tip = { x: mouth.x + (waist.x - mouth.x) * k, y: mouth.y + (waist.y - mouth.y) * k };
          drawTongue(tongue, mouth, tip, 26 * s * (1 - k), 17 * s);
          pet.pose.lean = side * -0.1;
        },
      },
      {
        // All of her, in one go.
        ms: 520,
        enter: () => pet.react({ eyes: "wide", mouth: "o", brows: "worried" }, 520),
        tick: (t) => {
          const k = easeIn(t);
          carry(k, 58);
          pet.pose.lean = side * 1.1 * k;
          drawTongue(tongue, mouth, pet.toGlobal({ x: 0, y: -pet.character.height * 0.3 }), 8, 17 * s);
        },
      },
      {
        ms: 200,
        enter: () => {
          pet.pose.alpha = 0;
          pet.pose.lean = 0;
          pet.setX(x);
          // Whatever she says in there, it has to clear the lid.
          pet.pose.hover = 0;
          pet.pose.headroom = 150 * s;
          tongue.clear();
          sounds.play("chomp");
        },
        tick: (t) => {
          gape(1 - easeIn(t));
          place(0, 0, 1 + 0.08 * t, 1 - 0.1 * t);
        },
      },
      {
        ms: 4400,
        enter: () => {
          gape(0);
          wake(0);
          pet.effects.shake(6, 280);
          pet.effects.dust({ x, y: stage.floor }, 0, -1, 10, 90 * s);
          pet.say(pick(["It's dark in here! It's scary!", "Don't laugh. I'm looking for the grimoire."]), 3600);
        },
        tick: (t, deltaMs) => {
          chew(t, deltaMs);
          // It chews with its mouth full, and now and then something glows inside.
          const bite = Math.sin(t * TAU * 5);
          gape(Math.max(0, bite) * 0.16);
          place(Math.abs(bite) * 7 * s, bite * 0.05, 1 + bite * 0.045, 1 - bite * 0.055);
          if (lid > 0.1 && Math.random() < 0.3)
            pet.effects.sparkles({ x: x + randomBetween(-50, 50) * s, y: mouth.y }, 1, 12, [0xbfffe0, 0xffffff]);
        },
      },
      {
        // It has started to regret this.
        ms: 900,
        enter: () => sounds.play("beam"),
        tick: (t) => {
          const swell = 1 + 0.16 * easeIn(t);
          gape(0.05 + 0.1 * t);
          wake(1, Math.sin(t * 40));
          place(0, Math.sin(t * 90) * 0.02 * t, swell, swell);
          if (Math.random() < 0.6) pet.effects.charge({ x, y: stage.floor - 60 * s }, 130 * s, [0xffffff, 0xbfffe0]);
        },
      },
      {
        // A spell for exactly this. She has needed it often.
        ms: 760,
        enter: () => {
          const at = { x, y: mouth.y };
          pet.pose.alpha = 1;
          pet.pose.headroom = 0;
          pet.effects.flash(200, 0xeaf6ff, 0.3);
          pet.effects.ring(at, 0xffffff, 170 * s, 460, 6);
          pet.effects.ring(at, 0xbfffe0, 110 * s, 380, 4);
          for (let i = 0; i < 5; i++) pet.effects.puff({ x: at.x + randomBetween(-50, 50) * s, y: at.y }, 1.5);
          pet.effects.shake(8, 320);
          pet.react({ eyes: "dizzy", mouth: "o", brows: "worried" }, 900);
          sounds.play("boom");
        },
        tick: (t) => {
          carry(1 - easeOut(t), 120);
          pet.pose.spin = -side * TAU * easeOut(t);
          gape(1 - 0.35 * t);
          wake(1, -side);
          const recoil = Math.sin(Math.min(1, t * 2) * Math.PI);
          place(0, side * 0.12 * recoil, 1 + 0.1 * recoil, 1 - 0.14 * recoil);
          // Its tongue is left hanging out.
          drawTongue(tongue, mouth, { x: x - side * 46 * s, y: stage.floor - 22 * s }, 4 * s, 17 * s);
        },
      },
      {
        ms: 2600,
        enter: () => {
          Object.assign(pet.pose, NEUTRAL_POSE, { scaleX: side });
          pet.setX(beside);
          pet.effects.dust({ x: beside, y: pet.ground }, 0, -1, 8, 40);
          pet.react({ eyes: "half", mouth: "pout", brows: "none", blush: true }, 2600);
          pet.say(pick(["No grimoire. Next time, though.", "We don't need to tell anyone about this."]), 2600);
        },
        tick: (t) => {
          // The chest swallows, closes, and leaves as if nothing happened.
          const calm = part(t, 0.12, 0.3);
          gape(0.65 * (1 - ease(calm)));
          if (calm > 0.4) tongue.clear();
          wake(1 - calm, -side);
          const hop = part(t, 0.4, 0.8);
          const away = part(t, 0.8, 1);
          place(Math.abs(Math.sin(hop * Math.PI * 3)) * 16 * s, Math.sin(hop * TAU * 1.5) * 0.08, 1 - away, 1 - away);
          if (away > 0 && Math.random() < 0.3) pet.effects.puff({ x, y: stage.floor - 30 * s }, 1.1);
        },
      },
    ],
    () => {
      props.clear();
      Object.assign(pet.pose, NEUTRAL_POSE);
    },
  );
}
