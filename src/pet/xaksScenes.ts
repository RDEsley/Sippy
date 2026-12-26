/**
 * Where Xaks is while he's busy: a strip of scenery along the floor behind
 * each of his hobbies, melting into your desktop above it. It comes and goes
 * by itself, whatever happens to the hobby.
 * Every one hides a small surprise for whoever looks twice.
 */
import { Container, Graphics } from "pixi.js";

import { randomBetween } from "../shared/math";
import type { Activity, PetHandle } from "./hobbies";
import { easeOut, part, stageFor, TAU, type Stage } from "./showKit";
import { blend, haze } from "./xaksHaki";
import { trace } from "./xaksLook";

export type Place = "voyage" | "headland" | "cove" | "volcano" | "harbour" | "island";

type Live = (ms: number) => void;
/** How tall the strip is, and how big the things in it are, next to the screen. */
const HIGH = 340;
const SMALLER = 0.5;
const FADE_IN_MS = 1000;
const FADE_OUT_MS = 800;
/** Longer than any hobby. It goes away then even if nobody remembered to leave. */
const LONGEST_MS = 55_000;
const pen = (width: number, color: number, alpha = 1) =>
  ({ width, color, alpha, join: "round", cap: "round" }) as const;

/** One stripe of a sky, on whole pixels: no gaps and no overlaps, even while it fades. */
const band = (g: Graphics, width: number, from: number, to: number): Graphics =>
  g.rect(-40, Math.round(from), width + 80, Math.round(to) - Math.round(from));

/** From the top of the scenery to `end` (0 to 1), through all of `colors`. It starts out see-through. */
function sky({ width, height }: Stage, colors: readonly number[], end = 1): Graphics {
  const g = new Graphics();
  const bands = 44;
  for (let i = 0; i < bands; i++) {
    const at = (i / (bands - 1)) * (colors.length - 1);
    const n = Math.min(colors.length - 2, Math.floor(at));
    const k = Math.min(1, (i + 0.5) / (bands * 0.62));
    band(g, width, (i / bands) * height * end, ((i + 1) / bands) * height * end).fill({
      color: blend(colors[n], colors[n + 1], at - n),
      alpha: k * k * (3 - 2 * k),
    });
  }
  return g;
}

/** Puffs in a row, flat underneath. */
function cloud(size: number, color: number, alpha = 1): Graphics {
  const g = new Graphics();
  for (const [x, y, r] of [
    [-1.5, 0, 0.5],
    [-0.8, -0.34, 0.68],
    [0.1, -0.6, 0.86],
    [0.95, -0.26, 0.64],
    [1.6, 0, 0.46],
  ])
    g.circle(x * size, (y - 0.1) * size, r * size);
  g.roundRect(-1.9 * size, -0.3 * size, 3.9 * size, 0.65 * size, 0.32 * size).fill({ color, alpha });
  return g;
}

/** A line of hills from edge to edge, down to the bottom. */
function hills({ width, height }: Stage, y: number, high: number, seed: number, color: number): Graphics {
  const g = new Graphics().moveTo(-60, height + 200);
  for (let i = 0; i <= 60; i++) {
    const k = i / 60;
    const up = Math.sin(k * 5.3 + seed) * 0.5 + Math.sin(k * 11.7 + seed * 2.3) * 0.28 + Math.sin(k * 23 + seed) * 0.08;
    g.lineTo(-60 + k * (width + 120), y - up * high);
  }
  return g
    .lineTo(width + 60, height + 200)
    .closePath()
    .fill(color);
}

/** Flat water from `y` down, with light on it that never stays still. */
function water(
  stage: Stage,
  view: Container,
  y: number,
  colors: readonly [number, number, number],
  light: number,
): Live {
  const { width, height, unit } = stage;
  const g = new Graphics();
  const deep = height + 200 - y;
  for (let i = 0; i < 16; i++)
    band(g, width, y + (i / 16) * deep, y + ((i + 1) / 16) * deep).fill(blend(colors[0], colors[1], i / 11));
  const glints = Array.from({ length: 34 }, () => {
    const k = Math.random() ** 0.8;
    const long = (26 + k * 110) * unit;
    const glint = new Graphics()
      .roundRect(-long / 2, 0, long, (1.6 + k * 3) * unit, 2 * unit)
      .fill({ color: colors[2], alpha: 0.55 });
    const x = Math.random() < 0.5 ? light + randomBetween(-150, 150) * unit * (0.5 + k) : randomBetween(0, width);
    glint.position.set(x, y + 6 * unit + k * (height - y - 10 * unit));
    return { glint, x, beat: Math.random() * TAU };
  });
  view.addChild(g, ...glints.map(({ glint }) => glint));
  return (ms) => {
    for (const { glint, x, beat } of glints) {
      glint.x = x + Math.sin(ms / 1700 + beat) * 14 * unit;
      glint.alpha = 0.45 + 0.45 * Math.sin(ms / 520 + beat);
    }
  };
}

function starsIn({ width, height, unit }: Stage, view: Container, count: number, low: number): Live {
  const layers = [0, 1, 2].map(() => new Graphics());
  for (let i = 0; i < count; i++)
    layers[i % 3]
      .circle(randomBetween(0, width), randomBetween(0, height * low), randomBetween(0.8, 2.4) * unit)
      .fill({ color: i % 7 ? 0xffffff : 0xffe2a0, alpha: randomBetween(0.45, 1) });
  view.addChild(...layers);
  return (ms) => layers.forEach((g, i) => (g.alpha = 0.72 + 0.28 * Math.sin(ms / 640 + i * 2.1)));
}

/** Clouds that drift, slower the smaller they are. */
function drifting(
  stage: Stage,
  view: Container,
  list: readonly (readonly [number, number, number])[],
  color: number,
  alpha = 1,
): Live {
  const { width, height, unit } = stage;
  const all = list.map(([x, y, size]) => {
    const g = cloud(size * unit, color, 1);
    g.alpha = alpha;
    g.y = y * height;
    view.addChild(g);
    return { g, x: x * width, size };
  });
  return (ms) => {
    for (const { g, x, size } of all) {
      const span = width + 600 * unit;
      g.x = ((x + ms * size * 0.00032 * unit + 300 * unit) % span) - 300 * unit;
    }
  };
}

function gulls({ width, height, unit }: Stage, view: Container, count: number): Live {
  const flock = Array.from({ length: count }, (_, i) => ({ g: view.addChild(new Graphics()), i }));
  return (ms) => {
    for (const { g, i } of flock) {
      const flap = Math.sin(ms / 170 + i * 1.7) * 6;
      const r = (9 + (i % 3) * 4) * unit;
      g.clear()
        .moveTo(-r, -flap * unit)
        .quadraticCurveTo(-r * 0.4, -r * 0.5, 0, 0)
        .quadraticCurveTo(r * 0.4, -r * 0.5, r, -flap * unit)
        .stroke(pen(2.6 * unit, 0xffffff));
      g.position.set(
        width * (0.22 + i * 0.13) + Math.sin(ms / 2600 + i) * 90 * unit,
        height * (0.2 + 0.05 * Math.sin(i * 2.4)) + Math.cos(ms / 1900 + i * 2) * 26 * unit,
      );
    }
  };
}

/** A lighthouse, its feet on (0, 0). */
function lighthouse(unit: number, stripe: number, wall: number): Graphics {
  const g = new Graphics();
  trace(g, "M-17,0 L-11,-104 L11,-104 L17,0 Z", wall);
  trace(g, "M-15.6,-24 L15.6,-24 L14.2,-48 L-14.2,-48 Z M-12.9,-72 L12.9,-72 L11.6,-94 L-11.6,-94 Z", stripe);
  trace(g, "M-16,-110 h32 v6 h-32 Z M-8,-128 h16 v18 h-16 Z", 0x2a2f45);
  g.rect(-6, -126, 12, 14).fill(0xffe9a0);
  trace(g, "M-11,-128 L0,-142 L11,-128 Z", stripe);
  g.scale.set(unit);
  return g;
}

function palm(unit: number, lean: number, trunk: number, leaf: number): { view: Container; sway(ms: number): void } {
  const g = new Graphics();
  trace(g, `M-9,0 Q${lean * 0.2 - 6},-90 ${lean - 5},-168 L${lean + 5},-168 Q${lean * 0.2 + 10},-90 9,0 Z`, trunk);
  const crown = new Container();
  for (let i = 0; i < 7; i++) {
    const frond = trace(
      new Graphics(),
      "M0,0 Q46,-34 100,14 Q62,-4 50,2 Q36,-10 0,6 Z",
      i % 2 ? leaf : blend(leaf, 0, 0.14),
    );
    frond.rotation = -PI_FAN / 2 - 1.35 + (i / 6) * PI_FAN;
    crown.addChild(frond);
  }
  crown.addChild(new Graphics().circle(-5, 6, 7).circle(7, 7, 7).fill(0x6b4226));
  crown.position.set(lean, -168);
  const view = new Container({ children: [g, crown] });
  view.scale.set(unit);
  return { view, sway: (ms) => (crown.rotation = Math.sin(ms / 1300 + lean) * 0.05) };
}
const PI_FAN = Math.PI * 1.15;

// --- The places ---------------------------------------------------------------------------

const PLACES: Readonly<Record<Place, (view: Container, stage: Stage) => Live[]>> = {
  /** Open sea at sundown. Once, far away, a tail says hello. */
  voyage: (view, stage) => {
    const { width, height, unit } = stage;
    const horizon = height * 0.66;
    const at = width * 0.62;
    view.addChild(sky(stage, [0x35407f, 0x8a5a9e, 0xf08a74, 0xffd08a], 0.67));
    const sun = new Container({
      children: [haze(330 * unit, 0xffe0a0, 0.03, 20), new Graphics().circle(0, 0, 78 * unit).fill(0xfff0c0)],
    });
    sun.position.set(at, horizon - 26 * unit);
    view.addChild(sun);
    const clouds = drifting(stage, view, [[0.1, 0.3, 46], [0.42, 0.2, 30], [0.7, 0.36, 40], [0.93, 0.17, 56]], 0xffc3a4, 0.75); // prettier-ignore
    const isle = new Graphics();
    trace(isle, "M-190,0 Q-120,-26 -84,-74 Q-50,-112 -10,-60 Q40,-34 92,-28 Q150,-20 190,0 Z", 0x7c5a86);
    isle.scale.set(unit);
    isle.position.set(width * 0.2, horizon + 2);
    const lamp = lighthouse(unit * 0.62, 0xe8735a, 0xe8cfd0);
    lamp.position.set(width * 0.2 + 120 * unit, horizon - 20 * unit);
    view.addChild(lamp, isle);
    const sea = water(stage, view, horizon, [0xc47a86, 0x27557f, 0xffe6b0], at);
    // The surprise.
    const tail = trace(
      new Graphics(),
      "M-10,40 Q-6,6 -14,-12 Q-46,-10 -62,-38 Q-30,-44 0,-22 Q30,-44 62,-38 Q46,-10 14,-12 Q6,6 10,40 Z",
      0x2d4a72,
    );
    const lid = new Graphics().rect(-120 * unit, -140 * unit, 240 * unit, 140 * unit).fill(0xffffff);
    const whale = new Container({ children: [lid, tail] });
    tail.mask = lid;
    tail.scale.set(unit);
    whale.position.set(width * 0.42, horizon + 34 * unit);
    const bottle = trace(
      new Graphics(),
      "M-14,-6 h18 l5,3 h6 v6 h-6 l-5,3 h-18 q-4,-6 0,-12 Z",
      0x9be0c8,
      pen(1.6, 0x2f6f66),
    );
    trace(bottle, "M-10,-3 h11 v6 h-11 Z", 0xfff3d2);
    bottle.scale.set(unit * 1.3);
    view.addChild(whale, bottle);
    return [
      clouds,
      sea,
      gulls(stage, view, 5),
      (ms) => {
        const dive = part(ms, 3600, 6600);
        tail.y = (60 - Math.sin(dive * Math.PI) * 74) * unit;
        tail.rotation = Math.sin(ms / 420) * 0.08;
        bottle.position.set(width * 0.8 - ms * 0.012 * unit, height * 0.83 + Math.sin(ms / 640) * 5 * unit);
        bottle.rotation = Math.sin(ms / 700) * 0.2;
      },
    ];
  },

  /** A hill over the sea, all wind and tall grass. */
  headland: (view, stage) => {
    const { width, height, unit } = stage;
    view.addChild(sky(stage, [0x5fb4e8, 0xa8dcf4, 0xfdf0cf], 0.72));
    const clouds = drifting(stage, view, [[0.12, 0.24, 62], [0.5, 0.16, 40], [0.82, 0.3, 74]], 0xffffff, 0.92); // prettier-ignore
    const sea = water(stage, view, height * 0.68, [0x7cc8e6, 0x3a8fc0, 0xffffff], width * 0.5);
    const mill = new Graphics();
    trace(mill, "M-24,0 L-15,-92 Q0,-106 15,-92 L24,0 Z", 0xf4e6cc);
    trace(mill, "M-17,-90 Q0,-120 17,-90 Z", 0xc8604c);
    mill.roundRect(-6, -24, 12, 24, 6).fill(0x7a4a34);
    const blades = new Graphics();
    for (let i = 0; i < 4; i++) {
      const [c, n] = [Math.cos((i * TAU) / 4), Math.sin((i * TAU) / 4)];
      const p = (x: number, y: number): [number, number] => [c * x - n * y, n * x + c * y];
      blades.poly([...p(6, -2), ...p(72, -2), ...p(72, 14), ...p(14, 12)]).fill(0xfffaf0);
    }
    blades.circle(0, 0, 5).fill(0x7a4a34);
    blades.y = -94;
    const windmill = new Container({ children: [mill, blades] });
    windmill.scale.set(unit * 1.25);
    windmill.position.set(width * 0.15, height * 0.8);
    view.addChild(hills(stage, height * 0.8, 46 * unit, 0.4, 0x8cc56a), windmill);
    view.addChild(hills(stage, height * 0.89, 34 * unit, 2.6, 0x6bb05a));
    const grass = Array.from({ length: 5 }, (_, n) => {
      const g = new Graphics();
      for (let i = 0; i < 46; i++) {
        const [x, high] = [randomBetween(-20, width + 20), randomBetween(26, 62) * unit];
        g.poly([x - 4 * unit, 0, x + 12 * unit, -high, x + 4 * unit, 0]).fill(blend(0x4f9a4c, 0xa6cf62, Math.random()));
        if (i % 9 === n) g.circle(x + 12 * unit, -high, 5 * unit).fill([0xfff3c4, 0xff9a8a, 0xffffff][i % 3]);
      }
      g.position.y = height + 6 * unit;
      return view.addChild(g);
    });
    return [
      clouds,
      sea,
      gulls(stage, view, 3),
      (ms) => {
        blades.rotation = ms / 1500;
        grass.forEach((g, i) => (g.skew.x = -0.12 - 0.13 * Math.sin(ms / 780 + i * 0.9)));
      },
    ];
  },

  /** A beach at night. Join the dots over the sea: somebody left a glass of water up there. */
  cove: (view, stage) => {
    const { width, height, unit } = stage;
    const horizon = height * 0.7;
    const at = width * 0.74;
    view.addChild(sky(stage, [0x0c1233, 0x1c2a5c, 0x3e4f8c, 0x7f7fb4], 0.71));
    const twinkle = starsIn(stage, view, 130, 0.6);
    const moon = new Container({ children: [haze(230 * unit, 0xd6e4ff, 0.022, 18)] });
    const face = new Graphics().circle(0, 0, 62 * unit).fill(0xfbf4d8);
    face
      .circle(-18 * unit, -12 * unit, 11 * unit)
      .circle(20 * unit, 18 * unit, 15 * unit)
      .fill({ color: 0xdcd4b4, alpha: 0.7 });
    moon.addChild(face);
    moon.position.set(at, height * 0.24);
    // The surprise.
    const cup = new Graphics();
    const dots = [[-40, -46], [-30, 44], [30, 44], [40, -46], [-35, -8], [0, -16], [35, -8]] as const; // prettier-ignore
    const joined = [[0, 1], [1, 2], [2, 3], [4, 5], [5, 6]] as const; // prettier-ignore
    for (const [a, b] of joined) cup.moveTo(dots[a][0], dots[a][1]).lineTo(dots[b][0], dots[b][1]);
    cup.stroke(pen(1.4, 0xbfd6ff, 0.5));
    for (const [x, y] of dots) cup.star(x, y, 4, 6, 2).fill(0xffffff);
    cup.scale.set(unit * 1.1);
    cup.rotation = 0.16;
    cup.position.set(width * 0.3, height * 0.2);
    view.addChild(moon, cup);
    const cape = trace(new Graphics(), "M-220,0 Q-150,-70 -60,-78 Q30,-84 70,-40 Q96,-10 150,0 Z", 0x1d2850);
    cape.scale.set(unit);
    cape.position.set(width * 0.1, horizon + 3);
    const beam = new Graphics();
    const tower = lighthouse(unit * 0.95, 0x8f4a5c, 0xaab4d6);
    tower.position.set(width * 0.1, horizon - 74 * unit);
    beam.position.set(tower.x, tower.y - 113 * unit);
    view.addChild(beam, tower, cape);
    const sea = water(stage, view, horizon, [0x46558f, 0x14224e, 0xdce8ff], at);
    const sand = hills(stage, height * 0.92, 16 * unit, 1.1, 0x5a5a86);
    const foam = new Graphics();
    view.addChild(foam, sand);
    return [
      twinkle,
      sea,
      (ms) => {
        const a = Math.cos(ms / 2100);
        beam.clear();
        for (const reach of [1, 0.78, 0.56, 0.34]) {
          const far = a * 900 * unit * reach;
          beam
            .poly([0, 0, far, -66 * unit * reach, far * 1.03, 0, far, 48 * unit * reach])
            .fill({ color: 0xffe9a0, alpha: 0.035 + 0.035 * Math.abs(a) });
        }
        const y = height * (0.895 + 0.008 * Math.sin(ms / 1500));
        foam.clear().moveTo(-20, y);
        for (let i = 1; i <= 40; i++)
          foam.lineTo(-20 + (i / 40) * (width + 40), y + Math.sin(i * 0.8 + ms / 900) * 5 * unit);
        foam.stroke(pen(5 * unit, 0xdfe8ff, 0.6));
      },
    ];
  },

  /** The bad side of an island. */
  volcano: (view, stage) => {
    const { width, height, unit } = stage;
    view.addChild(sky(stage, [0x1a0f1e, 0x4a1c2a, 0xa83c26, 0xf28a3c]));
    const smoke = drifting(stage, view, [[0.3, 0.16, 84], [0.55, 0.1, 110], [0.85, 0.2, 76], [0.05, 0.22, 70]], 0x2c1a26, 0.85); // prettier-ignore
    const peak = new Graphics();
    trace(peak, "M-420,0 Q-160,-90 -76,-330 L-40,-318 L-6,-334 L34,-316 L70,-330 Q170,-90 430,0 Z", 0x2b1622);
    trace(
      peak,
      "M-40,-318 L-6,-334 L34,-316 Q30,-250 52,-190 Q22,-214 14,-262 Q0,-190 -26,-120 Q-34,-220 -40,-318 Z",
      0xff7a2a,
    );
    trace(peak, "M-22,-320 L-6,-328 L16,-320 Q6,-250 -10,-190 Q-18,-262 -22,-320 Z", 0xffd36a);
    peak.scale.set(unit * 1.15);
    // Its foot goes under the lowest dip of the hills in front.
    const foot = height * 0.9 + 48 * unit;
    peak.position.set(width * 0.5, foot);
    const glare = haze(280 * unit, 0xff6a2a, 0.03, 18);
    glare.position.set(width * 0.5, foot - 370 * unit);
    view.addChild(glare, peak, hills(stage, height * 0.9, 40 * unit, 1.7, 0x1c0e18));
    const embers = Array.from({ length: 40 }, () => ({
      g: view.addChild(
        new Graphics().circle(0, 0, randomBetween(1.6, 4) * unit).fill(Math.random() < 0.5 ? 0xffb04a : 0xff6a2a),
      ),
      x: randomBetween(0, width),
      late: Math.random(),
    }));
    return [
      smoke,
      (ms) => {
        glare.alpha = 0.75 + 0.25 * Math.sin(ms / 260);
        for (const { g, x, late } of embers) {
          const k = (ms / 4200 + late) % 1;
          g.position.set(x + Math.sin(ms / 500 + late * 9) * 22 * unit, height * (1 - k));
          g.alpha = Math.sin(k * Math.PI);
        }
      },
    ];
  },

  /** A harbour that leaves the lights on for its friends. */
  harbour: (view, stage) => {
    const { width, height, unit } = stage;
    view.addChild(sky(stage, [0x141a44, 0x3d2f6e, 0x9a5080, 0xf3a27a], 0.8));
    const twinkle = starsIn(stage, view, 70, 0.4);
    view.addChild(hills(stage, height * 0.72, 70 * unit, 0.9, 0x3a2b5c));
    const town = new Graphics();
    for (let x = -10, i = 0; x < width; i++) {
      const wide = (58 + ((i * 37) % 46)) * unit;
      const high = (84 + ((i * 53) % 90)) * unit;
      const y = height * 0.86;
      const wall = [0xb5647a, 0x5f7cb0, 0xd08a5c, 0x7a5a98, 0x4f8f98][i % 5];
      town.rect(x, y - high, wide, high + 40 * unit).fill(blend(wall, 0x1a1840, 0.35));
      town
        .poly([x - 6 * unit, y - high, x + wide / 2, y - high - 34 * unit, x + wide + 6 * unit, y - high])
        .fill(blend(wall, 0x1a1030, 0.68));
      for (let w = 0; w < 4; w++) {
        const lit = (i * 7 + w * 3) % 4;
        town
          .roundRect(
            x + wide * (w % 2 ? 0.58 : 0.18),
            y - high + (14 + Math.floor(w / 2) * 36) * unit,
            wide * 0.22,
            20 * unit,
            3,
          )
          .fill(lit ? 0xffdc8a : 0x2a2550);
      }
      x += wide + 5 * unit;
    }
    view.addChild(town);
    const sea = water(stage, view, height * 0.86, [0x6a4a7c, 0x1c2450, 0xffc98a], width / 2);
    const strings = [0.3, 0.42].map((y, n) => {
      const g = new Graphics();
      const sag = (k: number): number => height * (y + 0.1 * Math.sin(k * Math.PI * 3) ** 2);
      for (let i = 0; i <= 60; i++) {
        const [px, py] = [(i / 60) * width, sag(i / 60)];
        if (i) g.lineTo(px, py);
        else g.moveTo(px, py);
      }
      g.stroke(pen(2 * unit, 0x201a3c));
      for (let i = 1; i < 21; i++) {
        const [px, py] = [(i / 21) * width, sag(i / 21) + 15 * unit];
        const color = [0xffc65c, 0xff8a6b, 0x9fe0ff, 0xffe9d0][(i + n) % 4];
        g.circle(px, py, 25 * unit).fill({ color, alpha: 0.16 });
        g.ellipse(px, py, 9 * unit, 12 * unit).fill(color);
      }
      return view.addChild(g);
    });
    return [twinkle, sea, (ms) => strings.forEach((g, i) => (g.y = Math.sin(ms / 900 + i * 2) * 5 * unit))];
  },

  /** The kind of island people draw on maps. */
  island: (view, stage) => {
    const { width, height, unit } = stage;
    view.addChild(sky(stage, [0x2f9ee0, 0x86d2f2, 0xe6f8ee], 0.72));
    const sun = haze(210 * unit, 0xfff2b0, 0.045, 18);
    sun.circle(0, 0, 54 * unit).fill(0xfff6cf);
    sun.position.set(width * 0.83, height * 0.17);
    view.addChild(sun);
    const clouds = drifting(stage, view, [[0.15, 0.22, 58], [0.55, 0.3, 36], [0.9, 0.4, 44]], 0xffffff, 0.9); // prettier-ignore
    const sea = water(stage, view, height * 0.68, [0x7be0dc, 0x1f9ac0, 0xffffff], width * 0.8);
    // A hill that looks a lot like somebody asleep.
    const sleeper = new Graphics();
    trace(
      sleeper,
      "M-250,0 Q-232,-70 -170,-74 Q-128,-76 -112,-44 Q-60,-118 30,-104 Q120,-92 150,-46 Q176,-62 190,-36 Q214,-20 236,0 Z",
      0x4f9f72,
    );
    trace(sleeper, "M-196,-42 q10,8 20,0 M-164,-42 q10,8 20,0 M-184,-24 q8,6 16,0", undefined, pen(4, 0x2f6f50));
    sleeper.scale.set(unit);
    sleeper.position.set(width * 0.3, height * 0.685);
    view.addChild(
      sleeper,
      hills(stage, height * 0.89, 26 * unit, 2.2, 0xf4dca0),
      hills(stage, height * 0.95, 14 * unit, 0.6, 0xe8c783),
    );
    const palms = [
      [0.06, 0.93, 1.5, 46],
      [0.14, 0.92, 1.1, -34],
      [0.95, 0.93, 1.6, -58],
    ].map(([x, y, size, lean]) => {
      const one = palm(size * unit, lean, 0x9a6a42, 0x2f9a5c);
      one.view.position.set(x * width, y * height);
      view.addChild(one.view);
      return one;
    });
    return [clouds, sea, gulls(stage, view, 4), (ms) => palms.forEach(({ sway }) => sway(ms))];
  },
};

/** Opens a place behind him. Call the result to leave it. */
export function openPlace(pet: PetHandle, place: Place): () => void {
  const whole = stageFor(pet);
  const height = HIGH * whole.unit;
  const top = whole.floor - height;
  const { left, width } = whole;
  const stage: Stage = { ...whole, top, height, unit: whole.unit * SMALLER };
  const view = new Container();
  const live = PLACES[place](view, stage);
  // A little wider than the screen: it shakes.
  const mask = new Graphics().rect(-24, -24, width + 48, height + 28).fill(0xffffff);
  view.addChild(mask);
  view.mask = mask;
  view.alpha = 0;
  let leaving = false;
  let ms = 0;
  pet.effects.thing(
    view,
    { x: left, y: top },
    {
      lifeMs: LONGEST_MS,
      fade: "none",
      tick: (p, deltaMs) => {
        ms += deltaMs;
        if (leaving) p.lifeMs = Math.min(p.lifeMs, FADE_OUT_MS);
        view.alpha = easeOut(ms / FADE_IN_MS) * Math.min(1, p.lifeMs / FADE_OUT_MS);
        for (const move of live) move(ms);
      },
    },
  );
  return () => (leaving = true);
}

/** The same hobby, somewhere else. */
export const at =
  (place: Place, play: (pet: PetHandle) => Activity) =>
  (pet: PetHandle): Activity => {
    const leave = openPlace(pet, place);
    const activity = play(pet);
    return {
      update: (deltaMs) => {
        const goesOn = activity.update(deltaMs);
        if (!goesOn) leave();
        return goesOn;
      },
      cancel: () => {
        activity.cancel();
        leave();
      },
    };
  };
