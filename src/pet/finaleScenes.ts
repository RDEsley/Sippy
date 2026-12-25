/**
 * Where each grand finale happens (finale.ts): one world per pet, painted
 * between the night and the pet's giant spirit. Every shape is drawn once and
 * then only moved, so a whole world costs little while the fireworks go off.
 */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { L } from "../shared/i18n";
import { pick, randomBetween } from "../shared/math";
import { drawCoin } from "./bunnyArt";
import { drawBigBurger, LAYER_HEIGHT, LAYERS } from "./burgArt";
import type { PetHandle } from "./hobbies";
import { bodyOf, faceOf } from "./petImages";
import { caption, easeIn, easeOut, glow, lotus, overshoot, part, TAU } from "./showKit";
import { drawCitizen, drawDragon, drawFlag, drawHouse, drawLantern, drawWing, drawWolf, waveFlag } from "./slimeArt";
import { spellCircle } from "./spellCircle";
import { drawShip, flyFlag } from "./xaksArt";

/** The empty stage a world is built on. (0, 0) is the screen's top left corner. */
export interface SceneSet {
  pet: PetHandle;
  view: Container;
  w: number;
  h: number;
  /** 1 on a 1000 px tall screen. */
  u: number;
}
/** Moves the world: `ms` since it appeared, `deltaMs` since the last frame. */
export type Animate = (ms: number, deltaMs: number) => void;
export type Scene = (set: SceneSet) => Animate;

const together =
  (...parts: Animate[]): Animate =>
  (ms, deltaMs) =>
    parts.forEach((animate) => animate(ms, deltaMs));

/** Comes up from below the screen and settles. */
const rising =
  (view: Container, from: number, forMs = 2400, afterMs = 0): Animate =>
  (ms) =>
    (view.y = from * (1 - easeOut((ms - afterMs) / forMs)));

// --- Things more than one world has --------------------------------------------

/** Rolling ground, from the line `y(x)` down to the bottom of the screen. */
function land({ w, h }: SceneSet, y: (x: number) => number, color: number, rim?: number): Graphics {
  const g = new Graphics();
  const step = w / 80;
  const line = (): void => {
    for (let i = -4; i <= 84; i++) {
      if (i === -4) g.moveTo(i * step, y(i * step));
      else g.lineTo(i * step, y(i * step));
    }
  };
  line();
  g.lineTo(w * 1.05, h * 1.3)
    .lineTo(-w * 0.05, h * 1.3)
    .closePath()
    .fill(color);
  if (rim !== undefined) {
    line();
    g.stroke({ width: 3, color: rim, alpha: 0.7 });
  }
  return g;
}

/** Stars that twinkle in three groups. */
function stars({ view, w, h, u }: SceneSet, count = 70, depth = 0.6, color = 0xffffff): Animate {
  const groups = [0, 1, 2].map((group) => {
    const g = new Graphics();
    for (let i = 0; i < count / 3; i++) {
      const at = { x: randomBetween(0, w), y: randomBetween(0, h * depth) };
      const size = randomBetween(0.8, 2.2) * u;
      if (i % 6 === 0) g.star(at.x, at.y, 4, size * 3.4, size * 0.7).fill(group ? color : 0xffe9b0);
      else g.circle(at.x, at.y, size).fill(color);
    }
    view.addChild(g);
    return g;
  });
  return (ms) => groups.forEach((g, i) => (g.alpha = 0.6 + 0.35 * Math.sin(ms / 620 + i * 2.1)));
}

/** Small things that float across the screen for as long as the show lasts. */
function drift(
  { view, w, h }: SceneSet,
  count: number,
  draw: (i: number) => Container,
  motion: { vx?: number; vy: number; sway?: number; spin?: number; blink?: boolean; top?: number },
): Animate {
  const top = (motion.top ?? 0) * h;
  const motes = Array.from({ length: count }, (_, i) => ({
    view: view.addChild(draw(i)),
    x: randomBetween(0, w),
    y: randomBetween(top, h),
    pace: randomBetween(0.65, 1.35),
    phase: randomBetween(0, TAU),
  }));
  return (ms, deltaMs) => {
    for (const mote of motes) {
      mote.x += (motion.vx ?? 0) * mote.pace * deltaMs;
      mote.y += motion.vy * mote.pace * deltaMs;
      if (mote.y > h + 30) mote.y = top - 30;
      if (mote.y < top - 30) mote.y = h + 30;
      if (mote.x > w + 30) mote.x = -30;
      if (mote.x < -30) mote.x = w + 30;
      const wave = ms / 900 + mote.phase;
      mote.view.position.set(mote.x + Math.sin(wave) * (motion.sway ?? 0), mote.y);
      if (motion.spin) mote.view.rotation = wave * motion.spin * mote.pace;
      // Appears and leaves softly at the edge it starts from.
      const edge = Math.min(1, Math.max(0, Math.min(mote.y - top, h - mote.y) / (h * 0.12)));
      mote.view.alpha = edge * (motion.blink ? 0.5 + 0.5 * Math.sin(wave * 2.3) : 1);
    }
  };
}

const petal = (color: number, size: number): Graphics =>
  new Graphics()
    .moveTo(0, size)
    .bezierCurveTo(-size, size * 0.3, -size * 0.8, -size, 0, -size * 0.7)
    .bezierCurveTo(size * 0.8, -size, size, size * 0.3, 0, size)
    .fill(color);

const snowflake = (size: number): Graphics => new Graphics().circle(0, 0, size).fill({ color: 0xffffff, alpha: 0.9 });

/** A full moon with its craters and a soft halo. */
function moon(radius: number, color: number, crater: number): Graphics {
  return new Graphics()
    .circle(0, 0, radius * 1.34)
    .fill({ color, alpha: 0.08 })
    .circle(0, 0, radius * 1.16)
    .fill({ color, alpha: 0.14 })
    .circle(0, 0, radius)
    .fill(color)
    .circle(-radius * 0.36, -radius * 0.24, radius * 0.2)
    .circle(radius * 0.4, radius * 0.24, radius * 0.27)
    .circle(radius * 0.18, -radius * 0.5, radius * 0.11)
    .circle(-radius * 0.28, radius * 0.48, radius * 0.13)
    .fill({ color: crater, alpha: 0.55 });
}

/** Curtains of northern light. */
function aurora({ view, w, h }: SceneSet, colors: readonly number[]): Animate {
  const columns = 44;
  const curtains = colors.map((color, row) =>
    Array.from({ length: columns }, (_, i) => {
      const g = new Graphics();
      const width = w / columns + 1;
      for (let k = 0; k < 7; k++) g.rect(0, -(k + 1) * 0.143, width, 0.143).fill({ color, alpha: 0.4 * (1 - k / 7) });
      g.rect(0, -0.035, width, 0.035).fill({ color: 0xffffff, alpha: 0.35 });
      g.x = (i * w) / columns;
      return { g: view.addChild(g), i, row };
    }),
  );
  return (ms) => {
    const grown = easeOut(ms / 3000);
    for (const { g, i, row } of curtains.flat()) {
      const a = i * 0.2 + row * 2.4;
      const edge = (at: number): number =>
        h * (0.3 + row * 0.11) + Math.sin(at + ms / 1500) * h * 0.05 + Math.sin(at * 2.3 - ms / 1100) * h * 0.02;
      g.y = edge(a);
      // Leaning towards the next one, so the edge flows instead of stepping.
      g.skew.y = Math.atan((edge(a + 0.2) - g.y) / (w / columns));
      g.scale.x = 1 / Math.cos(g.skew.y);
      g.scale.y = h * (0.2 + 0.07 * Math.sin(a * 1.7 + ms / 900)) * grown + 0.01;
      g.alpha = 0.55 + 0.4 * Math.sin(a * 0.8 - ms / 1300);
    }
  };
}

/** Shooting stars, one after the other. */
function shootingStars({ view, w, h, u }: SceneSet, count: number, color: number): Animate {
  const all = Array.from({ length: count }, (_, i) => {
    const g = new Graphics();
    for (const [length, width, alpha] of [
      [220, 1.6, 0.35],
      [130, 2.6, 0.55],
      [50, 3.6, 0.95],
    ])
      g.moveTo(0, 0)
        .lineTo(-length * u, 0)
        .stroke({ width: width * u, color, alpha, cap: "round" });
    g.star(0, 0, 4, 11 * u, 3 * u).fill(0xffffff);
    g.rotation = 0.5;
    return { g: view.addChild(g), wait: i * 520 + randomBetween(0, 300), x: 0, y: 0, lap: -1 };
  });
  const period = count * 520 + 500;
  return (ms) => {
    for (const star of all) {
      const age = ms - star.wait;
      const lap = Math.floor(age / period);
      const t = part(age - lap * period, 0, 1100);
      if (lap !== star.lap) {
        star.lap = lap;
        star.x = randomBetween(-0.05, 0.7) * w;
        star.y = randomBetween(0.02, 0.3) * h;
      }
      star.g.visible = age > 0 && t < 1;
      star.g.position.set(star.x + t * 520 * u, star.y + t * 520 * u * Math.tan(0.5));
      star.g.alpha = Math.sin(t * Math.PI);
    }
  };
}

/** A blossoming tree, its roots on (0, 0) and about `size` tall. */
function blossomTree(size: number, bark: number, pinks: readonly [number, number, number]): Graphics {
  const s = size;
  const g = new Graphics()
    .moveTo(-s * 0.1, 0)
    .bezierCurveTo(-s * 0.04, -s * 0.12, -s * 0.08, -s * 0.3, -s * 0.02, -s * 0.5)
    .lineTo(s * 0.05, -s * 0.5)
    .bezierCurveTo(s * 0.02, -s * 0.3, s * 0.06, -s * 0.12, s * 0.13, 0)
    .fill(bark);
  for (const [x, y, from] of [
    [-0.34, -0.56, -0.26],
    [0.36, -0.58, -0.3],
    [-0.16, -0.78, -0.4],
    [0.2, -0.8, -0.42],
  ])
    g.moveTo(s * 0.01, s * from)
      .quadraticCurveTo(s * x * 0.4, s * (from - 0.1), s * x, s * y)
      .stroke({ width: s * 0.035, color: bark, cap: "round" });
  const heads: [number, number, number][] = [
    [-0.4, -0.56, 0.17],
    [0.42, -0.57, 0.18],
    [-0.22, -0.68, 0.2],
    [0.24, -0.7, 0.21],
    [0, -0.8, 0.22],
    [-0.36, -0.75, 0.13],
    [0.42, -0.76, 0.13],
    [0.01, -0.6, 0.16],
  ];
  const puff = (dx: number, dy: number, k: number, color: number, alpha = 1): void => {
    for (const [x, y, r] of heads)
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + x * 9;
        g.circle(s * (x + dx + Math.cos(a) * r * 0.62), s * (y + dy + Math.sin(a) * r * 0.45), s * r * 0.55 * k);
      }
    g.fill({ color, alpha });
  };
  puff(0, 0.035, 1, pinks[0]);
  puff(0, 0, 0.88, pinks[1]);
  puff(-0.015, -0.035, 0.52, pinks[2], 0.85);
  // Single flowers, so it reads as blossoms and not as clouds.
  for (const [x, y, r] of heads)
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4 + y * 7;
      const at = { x: s * (x + Math.cos(a) * r * 0.85), y: s * (y + Math.sin(a) * r * 0.65) };
      for (let k = 0; k < 5; k++)
        g.circle(at.x + Math.cos((k / 5) * TAU) * s * 0.0085, at.y + Math.sin((k / 5) * TAU) * s * 0.0085, s * 0.007);
      g.fill(0xffffff)
        .circle(at.x, at.y, s * 0.005)
        .fill(0xffd166);
    }
  return g;
}

/** A small copy of the pet, happy to be there. */
function little(pet: PetHandle, size: number): Container {
  const view = new Container();
  const face = faceOf(pet.character);
  face.show({ eyes: "happy", mouth: "smile", brows: "none", blush: true });
  view.addChild(bodyOf(pet.character), face);
  view.scale.set(size / pet.character.height);
  return view;
}

/** Dark houses and towers along the bottom, with lit windows. */
function skyline({ w, h, u }: SceneSet, wall: number, light: number, tall = 0.2): Graphics {
  const g = new Graphics();
  let x = -20;
  const windows: Point[] = [];
  for (let i = 0; x < w + 20; i++) {
    const width = (52 + ((i * 37) % 48)) * u;
    // Lower in the middle, so the spirit has room.
    const side = Math.min(1, Math.abs((x + width / 2) / w - 0.5) * 2.4);
    const height = h * tall * (0.35 + 0.65 * side) * (0.55 + ((i * 53) % 46) / 100);
    g.rect(x, h - height, width + 1, height + 60);
    if (i % 3 === 0) g.poly([x - 5, h - height, x + width / 2, h - height - 34 * u, x + width + 5, h - height]);
    if (i % 5 === 2) g.rect(x + width * 0.4, h - height - 30 * u, 4 * u, 30 * u);
    g.fill(wall);
    for (let wy = h - height + 16 * u; wy < h - 14 * u; wy += 24 * u)
      for (let wx = x + 10 * u; wx < x + width - 12 * u; wx += 18 * u)
        if ((Math.round(wx * 7 + wy * 3) >> 2) % 3) windows.push({ x: wx, y: wy });
    x += width;
  }
  for (const at of windows) g.rect(at.x, at.y, 8 * u, 11 * u);
  return g.fill({ color: light, alpha: 0.85 });
}

// --- Drip: an ocean, and the whale of light that lives in it ----------------------

function whale(s: number): Container {
  const view = new Container();
  const back = new Graphics()
    .moveTo(s * 1.05, 0)
    .bezierCurveTo(s * 0.95, -s * 0.46, s * 0.2, -s * 0.54, -s * 0.4, -s * 0.24)
    .bezierCurveTo(-s * 0.8, -s * 0.06, -s, -s * 0.1, -s * 1.2, -s * 0.12)
    .bezierCurveTo(-s, s * 0.14, -s * 0.5, s * 0.36, s * 0.2, s * 0.4)
    .bezierCurveTo(s * 0.75, s * 0.42, s * 1.05, s * 0.3, s * 1.05, 0);
  back.fill(0x2f78d8).stroke({ width: s * 0.03, color: 0xbdeaff, join: "round" });
  const belly = new Graphics()
    .moveTo(s * 1.03, s * 0.06)
    .bezierCurveTo(s * 0.6, s * 0.14, s * 0.2, s * 0.12, -s * 0.3, s * 0.26)
    .bezierCurveTo(s * 0.1, s * 0.4, s * 0.95, s * 0.46, s * 1.03, s * 0.06)
    .fill(0xcdf0ff);
  for (let i = 0; i < 5; i++)
    belly
      .moveTo(s * (0.9 - i * 0.05), s * (0.13 + i * 0.045))
      .quadraticCurveTo(s * 0.4, s * (0.16 + i * 0.05), s * (0.02 - i * 0.02), s * (0.24 + i * 0.028))
      .stroke({ width: s * 0.012, color: 0x7fc4ee, cap: "round" });
  const marks = new Graphics();
  for (const [x, y, r] of [
    [0.1, -0.3, 0.035],
    [-0.1, -0.24, 0.025],
    [0.32, -0.32, 0.024],
    [-0.32, -0.16, 0.022],
    [0.52, -0.27, 0.03],
    [-0.55, -0.08, 0.018],
  ])
    marks.circle(s * x, s * y, s * r);
  marks.fill({ color: 0xe6faff, alpha: 0.9 });
  marks.circle(s * 0.74, -s * 0.04, s * 0.04).fill(0x14304f);
  marks.circle(s * 0.755, -s * 0.055, s * 0.014).fill(0xffffff);
  marks
    .moveTo(s * 1.02, s * 0.05)
    .quadraticCurveTo(s * 0.84, s * 0.12, s * 0.66, s * 0.06)
    .stroke({ width: s * 0.018, color: 0x14304f, cap: "round" });
  const fin = new Graphics()
    .moveTo(0, 0)
    .bezierCurveTo(-s * 0.1, s * 0.3, -s * 0.3, s * 0.46, -s * 0.46, s * 0.46)
    .bezierCurveTo(-s * 0.4, s * 0.24, -s * 0.3, s * 0.04, -s * 0.2, -s * 0.02)
    .closePath()
    .fill(0x2464bd)
    .stroke({ width: s * 0.025, color: 0xbdeaff, join: "round" });
  fin.position.set(s * 0.42, s * 0.16);
  fin.label = "fin";
  const tail = new Graphics()
    .moveTo(s * 0.06, 0)
    .bezierCurveTo(-s * 0.1, -s * 0.12, -s * 0.24, -s * 0.3, -s * 0.42, -s * 0.3)
    .bezierCurveTo(-s * 0.34, -s * 0.14, -s * 0.28, -s * 0.06, -s * 0.22, 0)
    .bezierCurveTo(-s * 0.28, s * 0.06, -s * 0.34, s * 0.14, -s * 0.42, s * 0.26)
    .bezierCurveTo(-s * 0.24, s * 0.26, -s * 0.1, s * 0.12, s * 0.06, 0)
    .fill(0x2f78d8)
    .stroke({ width: s * 0.025, color: 0xbdeaff, join: "round" });
  tail.position.set(-s * 1.16, -s * 0.11);
  tail.label = "tail";
  const halo = new Graphics()
    .ellipse(0, 0, s * 1.5, s * 0.8)
    .fill({ color: 0x7fd4ff, alpha: 0.1 })
    .ellipse(0, 0, s * 1.25, s * 0.6)
    .fill({ color: 0x7fd4ff, alpha: 0.12 });
  view.addChild(halo, tail, back, belly, marks, fin);
  return view;
}

const ocean: Scene = (set) => {
  const { pet, view, w, h, u } = set;
  const sky = stars(set, 60, 0.55);
  const lune = view.addChild(moon(70 * u, 0xeaf8ff, 0xb9dcf0));
  lune.position.set(w * 0.8, h * 0.2);
  const wave = (level: number, color: number, foam: number, k: number): Graphics => {
    const g = land(
      set,
      (x) => h * level + (Math.sin((x / w) * TAU * k) * 14 + Math.sin((x / w) * TAU * k * 2.3 + 1) * 6) * u,
      color,
      foam,
    );
    return g;
  };
  const back = [wave(0.74, 0x174b8f, 0x6db9ee, 4), wave(0.8, 0x1f66b5, 0x8fd3ff, 3)];
  const size = 170 * u;
  const friend = whale(size);
  const front = [wave(0.87, 0x2b86d9, 0xc9f1ff, 4), wave(0.94, 0x4aa8f0, 0xffffff, 3)];
  view.addChild(...back, friend, ...front);
  const shine = new Graphics();
  for (let i = 0; i < 9; i++)
    shine
      .ellipse(w * 0.8 + Math.sin(i * 2) * 14 * u, h * (0.77 + i * 0.024), (62 - i * 3) * u, 2.4 * u)
      .fill({ color: 0xeaf8ff, alpha: 0.55 });
  view.addChild(shine);
  const [fin, tail] = [friend.getChildByLabel("fin")!, friend.getChildByLabel("tail")!];
  const jump = 4300;
  let above = false;
  let trail = 0;
  const swell: Animate = (ms) => {
    const up = h * 0.35 * (1 - easeOut(ms / 2200));
    [...back, ...front].forEach((g, i) => {
      g.x = Math.sin(ms / (1500 - i * 190) + i * 1.7) * w * 0.03;
      g.y = up * (1 + i * 0.2) + Math.sin(ms / 760 + i) * 5 * u;
    });
    shine.alpha = part(ms, 1500, 2600) * (0.7 + 0.3 * Math.sin(ms / 340));
  };
  const leap: Animate = (ms, deltaMs) => {
    const age = Math.max(0, ms - 1500);
    const way = Math.floor(age / jump) % 2 ? -1 : 1;
    const t = (age % jump) / jump;
    const at = { x: w * (0.5 + way * (t - 0.5) * 0.86), y: h * 1.08 - Math.sin(t * Math.PI) * h * 0.78 };
    friend.visible = ms > 1500;
    friend.position.set(at.x, at.y);
    friend.scale.x = way;
    friend.rotation = way * Math.atan2(-Math.cos(t * Math.PI) * Math.PI * h * 0.78, w * 0.86);
    fin.rotation = Math.sin(ms / 300) * 0.3;
    tail.rotation = Math.sin(ms / 260) * 0.24;
    const out = at.y < h * 0.84;
    const here = pet.screens.areaAt(pet.x);
    if (out !== above) {
      above = out;
      const x = here.x + at.x;
      pet.effects.splash({ x, y: here.y + h * 0.86 }, way * 0.2, -1, 0x9be3ff, 26, 1.1);
      pet.effects.ring({ x, y: here.y + h * 0.88 }, 0xd8f5ff, 190 * u, 900, 4, 0.25);
    }
    trail += deltaMs;
    if (out && trail > 110) {
      trail = 0;
      const behind = { x: here.x + at.x - way * size * 1.3, y: here.y + at.y + size * 0.1 };
      pet.effects.sparkles(behind, 2, size * 0.3, [0x7fd4ff, 0xffffff, 0xc9f1ff]);
    }
  };
  return together(sky, swell, leap);
};

// --- Mochi: a night under the cherry trees -----------------------------------------

const cherryNight: Scene = (set) => {
  const { view, w, h, u } = set;
  const sky = stars(set, 50, 0.5);
  const lune = view.addChild(moon(86 * u, 0xfff1d6, 0xf0d3b0));
  lune.position.set(w * 0.4, h * 0.17);
  const far = view.addChild(land(set, (x) => h * 0.83 - Math.sin((x / w) * Math.PI * 3) * 26 * u, 0x7a4a75));
  const trees = [
    [0.13, 0.72, 1],
    [0.87, 0.76, -1],
    [0.31, 0.36, -1],
    [0.7, 0.34, 1],
  ].map(([x, size, flip], i) => {
    const near = i < 2;
    const tree = blossomTree(
      h * size,
      near ? 0x6b4050 : 0x5b3a58,
      near ? [0xe777a5, 0xff9dc2, 0xffd3e4] : [0xb9628f, 0xd685ad, 0xf0b4cf],
    );
    tree.x = w * x;
    return { tree, flip, near, foot: h * (near ? 0.97 : 0.87) };
  });
  for (const { tree, near } of trees) if (!near) view.addChild(tree);
  const hill = land(set, (x) => h * 0.92 - Math.sin((x / w) * Math.PI) * -26 * u, 0x9b5e86, 0xffc4da);
  view.addChild(hill);
  // Paper lanterns on a string, from tree to tree.
  const string = view.addChild(new Graphics());
  const hang = (t: number): Point => ({ x: w * (0.2 + 0.6 * t), y: h * (0.4 + 0.12 * Math.sin(t * Math.PI)) });
  for (let i = 0; i <= 30; i++) {
    const at = hang(i / 30);
    if (i) string.lineTo(at.x, at.y);
    else string.moveTo(at.x, at.y);
  }
  string.stroke({ width: 2 * u, color: 0x4b2b45 });
  const lamps = Array.from({ length: 9 }, (_, i) => {
    const lamp = new Graphics()
      .circle(0, 24 * u, 40 * u)
      .fill({ color: 0xffd9a0, alpha: 0.16 })
      .roundRect(-13 * u, 8 * u, 26 * u, 32 * u, 11 * u)
      .fill(i % 2 ? 0xfff0f5 : 0xff8fb5)
      .rect(-8 * u, 4 * u, 16 * u, 5 * u)
      .rect(-8 * u, 39 * u, 16 * u, 4 * u)
      .fill(0x4b2b45);
    const at = hang((i + 0.5) / 9);
    lamp.position.set(at.x, at.y);
    return view.addChild(lamp);
  });
  for (const { tree, near } of trees) if (near) view.addChild(tree);
  const wind = drift(set, 46, (i) => petal([0xffc0d8, 0xffe3ee, 0xff9dc2][i % 3], randomBetween(5, 11) * u), {
    vx: 0.045,
    vy: 0.06,
    sway: 26 * u,
    spin: 0.9,
  });
  return together(sky, wind, rising(far, h * 0.4), rising(hill, h * 0.3), (ms) => {
    trees.forEach(({ tree, flip, foot }, i) => {
      const k = overshoot(part(ms, 500 + i * 260, 2300 + i * 260));
      tree.scale.set(flip * (0.6 + 0.4 * k), k);
      tree.y = foot;
      tree.rotation = Math.sin(ms / 1300 + i) * 0.012;
    });
    string.alpha = part(ms, 2300, 2900);
    lamps.forEach((lamp, i) => {
      lamp.scale.set(overshoot(part(ms, 2500 + i * 90, 2900 + i * 90)));
      lamp.rotation = Math.sin(ms / 700 + i) * 0.12;
    });
  });
};

// --- Nimbus: above the clouds --------------------------------------------------------

function balloon(s: number, a: number, b: number): Graphics {
  const g = new Graphics();
  const half = (k: number, color: number): void => {
    g.moveTo(0, -s * 1.5)
      .bezierCurveTo(-s * 1.1 * k, -s * 1.5, -s * 0.95 * k, -s * 0.6, -s * 0.2 * k, -s * 0.1)
      .lineTo(s * 0.2 * k, -s * 0.1)
      .bezierCurveTo(s * 0.95 * k, -s * 0.6, s * 1.1 * k, -s * 1.5, 0, -s * 1.5)
      .fill(color);
  };
  half(1, a);
  half(0.68, b);
  half(0.32, a);
  g.ellipse(-s * 0.36, -s * 1.12, s * 0.12, s * 0.22).fill({ color: 0xffffff, alpha: 0.5 });
  for (const x of [-0.17, 0.17]) g.moveTo(s * x, -s * 0.1).lineTo(s * x * 0.8, s * 0.2);
  g.stroke({ width: s * 0.03, color: 0x6b4a3a });
  return g
    .roundRect(-s * 0.18, s * 0.18, s * 0.36, s * 0.26, s * 0.06)
    .fill(0xb87b4b)
    .rect(-s * 0.2, s * 0.17, s * 0.4, s * 0.06)
    .fill(0x8f5c36)
    .circle(0, -s * 0.03, s * 0.09)
    .fill({ color: 0xffd166, alpha: 0.9 });
}

const seaOfClouds: Scene = (set) => {
  const { view, w, h, u } = set;
  const sky = stars(set, 80, 0.7);
  const wishes = shootingStars(set, 4, 0xfff3c4);
  const rainbow = view.addChild(new Graphics());
  const bands = [0xff7a7a, 0xffb05c, 0xffe28a, 0x8fe3a0, 0x7fc4ff, 0xb9a0ff];
  const bow: Animate = (ms) => {
    const grown = easeOut(part(ms, 900, 3300));
    rainbow.alpha = 0.8;
    if (ms > 3400 || !grown) return; // Drawn while it grows, then left alone.
    rainbow.clear();
    const radius = Math.min(w * 0.46, h * 0.8);
    bands.forEach((color, i) =>
      rainbow
        .arc(w / 2, h * 0.95, radius - i * 15 * u, Math.PI, Math.PI + Math.PI * grown)
        .stroke({ width: 16 * u, color, alpha: 0.7 }),
    );
  };
  const balloons = [
    [0.14, 0.42, 62, 0xff8fa8, 0xfff0f5],
    [0.86, 0.36, 74, 0x7fb8ff, 0xfff6dc],
    [0.72, 0.6, 38, 0xffc86b, 0xffffff],
  ].map(([x, y, size, a, b]) => ({ g: view.addChild(balloon(size * u, a, b)), x, y }));
  const bank = (level: number, radius: number, color: number, seed: number): Graphics => {
    const g = new Graphics();
    for (let x = -w * 0.08; x < w * 1.08; x += radius * 0.95)
      g.circle(
        x,
        h * level + Math.sin(x * 0.013 + seed) * radius * 0.35,
        radius * (0.8 + 0.3 * Math.sin(x * 0.021 + seed)),
      );
    return view.addChild(g.rect(-w * 0.1, h * level, w * 1.2, h).fill(color));
  };
  const banks = [
    bank(0.82, 74 * u, 0x8fa6d8, 0),
    bank(0.88, 64 * u, 0xb9c9ee, 2),
    bank(0.94, 56 * u, 0xe2eafc, 4),
    bank(1, 46 * u, 0xffffff, 1),
  ];
  return together(sky, wishes, bow, (ms) => {
    banks.forEach((g, i) => {
      g.x = Math.sin(ms / (2600 - i * 300) + i) * w * 0.03;
      g.y = h * 0.4 * (1 - easeOut((ms - i * 160) / 2200)) + Math.sin(ms / 1100 + i * 2) * 5 * u;
    });
    balloons.forEach(({ g, x, y }, i) => {
      g.x = w * x + Math.sin(ms / 2100 + i * 2) * 26 * u;
      g.y = h * (y + 0.8 * (1 - easeOut((ms - 700 - i * 350) / 3000))) + Math.sin(ms / 900 + i) * 9 * u;
      g.rotation = Math.sin(ms / 1500 + i) * 0.05;
    });
  });
};

// --- Lumi: a field of flowers made of light -------------------------------------------

function lightFlower(size: number, color: number): Graphics {
  const g = new Graphics()
    .moveTo(0, 0)
    .quadraticCurveTo(size * 0.12, -size * 0.5, 0, -size)
    .stroke({ width: Math.max(1.5, size * 0.06), color: 0x7fd6b4, cap: "round" })
    .ellipse(size * 0.2, -size * 0.36, size * 0.2, size * 0.07)
    .fill(0x7fd6b4)
    .circle(0, -size, size * 0.62)
    .fill({ color, alpha: 0.14 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU - Math.PI / 2;
    g.circle(Math.cos(a) * size * 0.2, -size + Math.sin(a) * size * 0.2, size * 0.17);
  }
  return g
    .fill(color)
    .circle(0, -size, size * 0.12)
    .fill(0xffe9a8);
}

const flowersOfLight: Scene = (set) => {
  const { view, w, h, u } = set;
  const sky = stars(set, 80, 0.6);
  const rings = [
    [0.5, 0.25, 260, 0xc3b4ff, 1],
    [0.17, 0.3, 130, 0xffd97a, -1],
    [0.83, 0.3, 130, 0x9be8c8, -1],
  ].map(([x, y, radius, color, way], i) => {
    const holder = new Container();
    const circle = spellCircle(radius * u, color);
    holder.addChild(circle);
    holder.position.set(w * x, h * y);
    view.addChild(holder);
    return { holder, circle, way, wait: 500 + i * 350 };
  });
  const meteors = shootingStars(set, 9, 0xd9ccff);
  const lands = [
    land(set, (x) => h * 0.82 - Math.sin((x / w) * Math.PI * 2 + 0.6) * 30 * u, 0x3d4a7d),
    land(set, (x) => h * 0.89 - Math.sin((x / w) * Math.PI * 2 + 2.4) * 24 * u, 0x4c6694, 0x9be8c8),
  ];
  view.addChild(...lands);
  const palette = [0xf4f1ff, 0xc3b4ff, 0xaee4ff, 0xffd97a, 0xffc7e4];
  const flowers = Array.from({ length: 90 }, (_, i) => {
    const depth = i / 90;
    const x = randomBetween(0, w);
    const g = lightFlower((26 + depth * 42) * u * randomBetween(0.85, 1.15), palette[i % palette.length]);
    g.position.set(x, h * (0.86 + depth * 0.15));
    g.scale.set(0);
    return { g: view.addChild(g), wait: 1300 + (Math.abs(x - w / 2) / w) * 3600, phase: x / 90 };
  });
  const dust = drift(set, 26, (i) => glow(randomBetween(7, 13) * u, palette[i % 5]), {
    vy: -0.035,
    sway: 30 * u,
    blink: true,
    top: 0.35,
  });
  return together(sky, meteors, dust, rising(lands[0], h * 0.4), rising(lands[1], h * 0.3), (ms) => {
    for (const { holder, circle, way, wait } of rings) {
      const k = easeOut(part(ms, wait, wait + 1300));
      holder.scale.set(k, k * 0.34);
      holder.alpha = 0.85;
      circle.rotation = (way * ms) / 2600;
    }
    for (const { g, wait, phase } of flowers) {
      g.scale.set(overshoot(part(ms, wait, wait + 600)));
      g.rotation = Math.sin(ms / 800 - phase) * 0.12;
    }
  });
};

// --- Kaboo: a castle, and explosions all around it -----------------------------------------

function castle({ w, h, u }: SceneSet): Graphics {
  const g = new Graphics();
  const dark = 0x2a1230;
  const windows: Point[] = [];
  for (const [x, width, height] of [
    [-300, 74, 250],
    [-215, 120, 170],
    [-120, 84, 330],
    [-50, 170, 220],
    [70, 96, 400],
    [150, 130, 190],
    [262, 80, 290],
  ]) {
    const [left, top] = [w / 2 + x * u * 1.5, h - height * u * 1.15];
    const wide = width * u * 1.2;
    g.rect(left, top, wide, h - top + 60).fill(dark);
    if (width < 100)
      // Pointed towers, each with its flag.
      g.poly([left - 12 * u, top, left + wide / 2, top - 120 * u, left + wide + 12 * u, top])
        .fill(0x7a1f38)
        .rect(left + wide / 2 - 1.5 * u, top - 156 * u, 3 * u, 40 * u)
        .fill(dark)
        .poly([left + wide / 2, top - 156 * u, left + wide / 2 + 34 * u, top - 146 * u, left + wide / 2, top - 136 * u])
        .fill(0xffb347);
    else
      for (let k = 0; k * 26 * u < wide - 14 * u; k++)
        g.rect(left + k * 26 * u, top - 14 * u, 15 * u, 15 * u).fill(dark);
    for (let k = 0; k < 3; k++) windows.push({ x: left + wide / 2, y: top + (32 + k * 58) * u });
  }
  for (const at of windows) g.roundRect(at.x - 7 * u, at.y, 14 * u, 24 * u, 7 * u);
  return g.fill(0xffc857);
}

/** A ball of fire: uneven puffs, hottest in the middle. */
function blast(size: number): Graphics {
  const g = new Graphics().circle(0, 0, size * 1.5).fill({ color: 0xff4d3d, alpha: 0.14 });
  const puffs = Array.from({ length: 11 }, (_, i) => ({
    a: (i / 11) * TAU + randomBetween(-0.2, 0.2),
    r: randomBetween(0.5, 0.78),
    s: randomBetween(0.3, 0.48),
  }));
  for (const [k, color] of [
    [1.1, 0xd93a3a],
    [0.92, 0xff7a3d],
    [0.7, 0xffb347],
    [0.46, 0xffe28a],
    [0.24, 0xfffbe8],
  ]) {
    g.circle(0, 0, size * k * 0.72);
    for (const { a, r, s } of puffs)
      g.circle(Math.cos(a) * size * k * r, Math.sin(a) * size * k * r * 0.9, size * k * s);
    g.fill(color);
  }
  return g;
}

const explosionNight: Scene = (set) => {
  const { view, w, h, u } = set;
  const sky = stars(set, 40, 0.5, 0xffd9c2);
  const lune = view.addChild(moon(120 * u, 0xff8d6b, 0xd95d4a));
  lune.position.set(w * 0.2, h * 0.26);
  const blasts = Array.from({ length: 8 }, (_, i) => {
    const g = view.addChild(blast(randomBetween(80, 140) * u));
    const ring = view.addChild(new Graphics().circle(0, 0, 100).stroke({ width: 5, color: 0xffd9a0, alpha: 0.8 }));
    g.visible = ring.visible = false;
    return { g, ring, wait: 1700 + i * 390, lap: -1 };
  });
  const keep = view.addChild(castle(set));
  const ground = view.addChild(land(set, (x) => h * 0.95 - Math.sin((x / w) * Math.PI) * 20 * u, 0x3a1636, 0xff7a4d));
  const embers = drift(set, 34, (i) => glow(randomBetween(4, 9) * u, [0xff7a3d, 0xffb347, 0xff4d5e][i % 3], 0xfff0c9), {
    vx: 0.012,
    vy: -0.075,
    sway: 18 * u,
  });
  const lap = blasts.length * 390;
  return together(sky, embers, rising(keep, h * 0.7, 2200), rising(ground, h * 0.3), (ms) => {
    blasts.forEach((b, i) => {
      const age = ms - b.wait;
      const turn = Math.floor(age / lap);
      const t = part(age - turn * lap, 0, 1500);
      if (turn !== b.lap && age > 0) {
        b.lap = turn;
        // All along the horizon, taking turns between the two sides.
        const x = w * (i % 2 ? randomBetween(0.58, 0.96) : randomBetween(0.04, 0.42));
        b.g.position.set(x, h * randomBetween(0.5, 0.8));
        b.g.rotation = randomBetween(0, TAU);
        b.ring.position.copyFrom(b.g.position);
      }
      b.g.visible = b.ring.visible = age > 0 && t < 1;
      b.g.scale.set(0.25 + easeOut(t * 1.6) * 0.85);
      b.g.alpha = 1 - easeIn(t);
      b.ring.scale.set((0.4 + easeOut(t) * 2.4) * u, (0.4 + easeOut(t) * 2.4) * u * 0.4);
      b.ring.alpha = 0.7 * (1 - t);
    });
  });
};

// --- Ribbit: the pond at midnight, with the whole choir --------------------------------------

const moonPond: Scene = (set) => {
  const { pet, view, w, h, u } = set;
  const sky = stars(set, 60, 0.55);
  const lune = view.addChild(moon(150 * u, 0xfff6c9, 0xe8d790));
  lune.position.set(w * 0.5, h * 0.27);
  const woods = land(
    set,
    (x) => h * 0.78 - (Math.abs(Math.sin(x / (58 * u))) * 34 + Math.sin(x / (190 * u)) * 18) * u,
    0x1f4a46,
  );
  const water = land(set, () => h * 0.84, 0x2f7f86, 0xa8ecd9);
  for (let i = 0; i < 10; i++)
    water.ellipse(w / 2 + Math.sin(i * 1.9) * 24 * u, h * (0.855 + i * 0.014), (130 - i * 6) * u, 2.6 * u);
  water.fill({ color: 0xfff6c9, alpha: 0.5 });
  view.addChild(woods, water);
  const pads = [
    [0.1, 0.92],
    [0.24, 0.88],
    [0.38, 0.95],
    [0.62, 0.94],
    [0.77, 0.89],
    [0.91, 0.93],
  ].map(([x, y], i) => {
    const size = 74 * u;
    const pad = new Container();
    const leaf = new Graphics()
      .ellipse(0, 6 * u, size, size * 0.27)
      .fill(0x2c7a4d)
      .ellipse(0, 0, size, size * 0.27)
      .fill(0x5cc56f)
      .poly([0, 0, size * 0.5, -size * 0.32, size * 0.86, -size * 0.26])
      .fill(0x2f7f86);
    for (const a of [2.2, 2.9, 3.6, 4.3, 0.6, 1.4])
      leaf.moveTo(0, 0).lineTo(Math.cos(a) * size * 0.85, Math.sin(a) * size * 0.22);
    leaf.stroke({ width: 2 * u, color: 0x9be38f, alpha: 0.7 });
    pad.addChild(leaf);
    pad.position.set(w * x, h * y);
    view.addChild(pad);
    // Every other leaf has a singer; the rest, a lotus.
    if (i % 2 === 0) {
      const singer = little(pet, (62 + (i % 3) * 14) * u);
      pad.addChild(singer);
      return { pad, x, y, singer };
    }
    const flower = lotus(82 * u, [0xff8fbd, 0xffb9d6, 0xffeaf3]);
    pad.addChild(flower.view);
    return { pad, x, y, flower };
  });
  const reeds = [0.015, 0.045, 0.08, 0.93, 0.965, 0.99].map((x, i) => {
    const tall = (230 + ((i * 47) % 90)) * u;
    const g = new Graphics()
      .moveTo(0, 0)
      .quadraticCurveTo(10 * u, -tall * 0.6, 0, -tall)
      .stroke({ width: 5 * u, color: 0x3f8f52, cap: "round" })
      .roundRect(-8 * u, -tall - 10 * u, 16 * u, 62 * u, 8 * u)
      .fill(0x8a5a35)
      .poly([4 * u, 0, 52 * u, -tall * 0.62, 14 * u, 0])
      .poly([-4 * u, 0, -44 * u, -tall * 0.5, -14 * u, 0])
      .fill(0x4fa860);
    g.position.set(w * x, h * 1.01);
    return view.addChild(g);
  });
  const fireflies = drift(set, 34, () => glow(randomBetween(8, 15) * u, 0xd8ff7a, 0xffffdd), {
    vx: 0.012,
    vy: -0.022,
    sway: 60 * u,
    blink: true,
    top: 0.3,
  });
  return together(sky, fireflies, rising(woods, h * 0.4), rising(water, h * 0.3, 2000), (ms) => {
    pads.forEach(({ pad, y, singer, flower }, i) => {
      const k = overshoot(part(ms, 1500 + i * 170, 2100 + i * 170));
      pad.scale.set(k);
      pad.y = h * y + Math.sin(ms / 800 + i) * 4 * u;
      flower?.open(part(ms, 2300 + i * 200, 4100 + i * 200));
      if (!singer) return;
      // The choir hops one after the other, in time.
      const beat = (ms / 1150 + i / 6) % 1;
      singer.y = -Math.sin(part(beat, 0, 0.45) * Math.PI) * 74 * u;
    });
    reeds.forEach((g, i) => (g.rotation = Math.sin(ms / 1200 + i * 0.7) * 0.05));
  });
};

// --- Waddle: the family, under the southern lights -------------------------------------------

const familyOnIce: Scene = (set) => {
  const { pet, view, w, h, u } = set;
  const sky = stars(set, 70, 0.6);
  const lights = aurora(set, [0x6bf0c4, 0x7ab8ff, 0xb79bff]);
  const peaks = (level: number, tall: number, body: number, side: number, seed: number): Graphics => {
    const g = new Graphics();
    for (let i = -1; i < 9; i++) {
      const x = (i + 0.5 * seed) * (w / 7.2);
      const top = h * level - h * tall * (0.6 + 0.4 * Math.abs(Math.sin(i * 2.3 + seed)));
      const half = w / 9.5;
      const foot = h * 1.2;
      g.poly([x - half, foot, x, top, x + half, foot]).fill(body);
      g.poly([x, top, x + half, foot, x + half * 0.1, foot]).fill(side);
      const snow = (foot - top) * 0.16;
      const slope = half / (foot - top);
      g.poly([
        ...[x, top, x + snow * slope, top + snow, x + snow * slope * 0.4, top + snow * 0.78],
        ...[x, top + snow * 1.1, x - snow * slope * 0.45, top + snow * 0.8, x - snow * slope, top + snow],
      ]).fill(0xffffff);
    }
    return view.addChild(g);
  };
  const ranges = [peaks(0.72, 0.18, 0x5d86c4, 0x4a6fab, 0), peaks(0.82, 0.16, 0x8fc0ea, 0x74a6d6, 1)];
  const ice = view.addChild(land(set, (x) => h * 0.92 + Math.sin((x / w) * TAU * 1.5) * 8 * u, 0xe4f4ff, 0xffffff));
  const family = [0.08, 0.16, 0.25, 0.33, 0.68, 0.76, 0.84, 0.93].map((x, i) => {
    const one = little(pet, [96, 128, 66, 112, 118, 60, 134, 88][i] * u);
    one.x = w * x;
    return view.addChild(one);
  });
  const snow = drift(set, 60, () => snowflake(randomBetween(1.5, 4.4) * u), { vx: 0.012, vy: 0.05, sway: 20 * u });
  return together(
    sky,
    lights,
    snow,
    ...ranges.map((g, i) => rising(g, h * 0.5, 2300, i * 200)),
    rising(ice, h * 0.3),
    (ms) =>
      family.forEach((one, i) => {
        // They walk in from the sides, then sway together.
        const t = easeOut(part(ms, 1500 + i * 110, 3900 + i * 110));
        const side = i < 4 ? -1 : 1;
        one.x = w * [0.08, 0.16, 0.25, 0.33, 0.68, 0.76, 0.84, 0.93][i] + side * w * 0.4 * (1 - t);
        one.y = h * 0.965 - (t < 1 ? Math.abs(Math.sin(ms / 110 + i)) * 5 * u : 0);
        one.rotation = t < 1 ? Math.sin(ms / 110 + i) * 0.1 : Math.sin(ms / 420) * 0.09;
      }),
  );
};

// --- Gloop: the festival of the town it founded, on the night it evolves -------------------------------

/** The oldest tree of the forest, taller than any house, full of lights. */
function elderTree(s: number): Container {
  const trunk = new Graphics()
    .moveTo(-s * 0.13, 0)
    .bezierCurveTo(-s * 0.05, -s * 0.2, -s * 0.07, -s * 0.36, -s * 0.2, -s * 0.52)
    .lineTo(-s * 0.13, -s * 0.55)
    .quadraticCurveTo(-s * 0.03, -s * 0.46, 0, -s * 0.38)
    .quadraticCurveTo(s * 0.05, -s * 0.47, s * 0.17, -s * 0.55)
    .lineTo(s * 0.22, -s * 0.5)
    .bezierCurveTo(s * 0.08, -s * 0.36, s * 0.05, -s * 0.2, s * 0.15, 0)
    .closePath()
    .fill(0x2b2348);
  const crowns: [number, number, number][] = [
    [-0.27, -0.55, 0.17],
    [0.28, -0.54, 0.18],
    [-0.13, -0.68, 0.19],
    [0.15, -0.69, 0.18],
    [0, -0.82, 0.17],
    [0, -0.58, 0.2],
  ];
  const leaves = new Graphics();
  for (const [x, y, r] of crowns) leaves.circle(x * s, y * s, r * s);
  leaves.fill(0x1c5a5c);
  for (const [x, y, r] of crowns) leaves.circle((x - r * 0.16) * s, (y - r * 0.22) * s, r * 0.76 * s);
  leaves.fill(0x2a8076);
  for (const [x, y, r] of crowns) leaves.circle((x - r * 0.3) * s, (y - r * 0.42) * s, r * 0.42 * s);
  leaves.fill({ color: 0x4fb89a, alpha: 0.8 });
  const lights = new Graphics();
  for (let i = 0; i < 44; i++) {
    const [x, y, r] = crowns[i % crowns.length];
    const a = i * 2.4;
    const far = r * (0.25 + ((i * 37) % 60) / 85);
    lights.circle((x + Math.cos(a) * far) * s, (y + Math.sin(a) * far) * s, s * (i % 4 ? 0.006 : 0.01));
  }
  lights.fill(0xd6fff0);
  return new Container({ children: [trunk, leaves, lights] });
}

/** The cave where it woke up, with its blue crystals. */
function firstCave(s: number): Graphics {
  const g = new Graphics()
    .poly([-s, 0, -s * 0.86, -s * 0.6, -s * 0.42, -s * 1.02, s * 0.1, -s * 1.2, s * 0.62, -s * 0.8, s, 0])
    .fill(0x262c58)
    .poly([-s * 0.42, -s * 1.02, s * 0.1, -s * 1.2, s * 0.62, -s * 0.8, s * 0.2, -s * 0.86, -s * 0.12, -s * 0.74])
    .fill(0x363e74)
    .moveTo(-s * 0.46, 0)
    .bezierCurveTo(-s * 0.5, -s * 0.5, -s * 0.24, -s * 0.66, 0, -s * 0.64)
    .bezierCurveTo(s * 0.28, -s * 0.66, s * 0.5, -s * 0.46, s * 0.46, 0)
    .closePath()
    .fill(0x0b0e28);
  g.ellipse(0, -s * 0.04, s * 0.4, s * 0.3).fill({ color: 0x59c8ff, alpha: 0.25 });
  for (const [x, tall, lean, color] of [
    [-0.3, 0.3, -0.05, 0x4f8fe0],
    [-0.18, 0.44, -0.02, 0x7fd4ff],
    [0.24, 0.36, 0.05, 0x7fd4ff],
    [0.35, 0.22, 0.07, 0x4f8fe0],
  ])
    g.poly([(x - 0.05) * s, 0, (x - 0.05 + lean) * s, -tall * 0.75 * s, (x + lean) * s, -tall * s, (x + 0.05) * s, 0])
      .fill(color)
      .poly([(x - 0.03) * s, 0, (x - 0.03 + lean) * s, -tall * 0.7 * s, (x + lean) * s, -tall * s, x * s, 0])
      .fill({ color: 0xffffff, alpha: 0.4 });
  return g;
}

/** Eight seats round a table in the sky: eight stars, one for each of the great ones. */
const SEATS = [0xff6b6b, 0xffa94d, 0xffe066, 0x8ce99a, 0x66e0d8, 0x74b9ff, 0xb197fc, 0xf783ac] as const;

const harvestFestival: Scene = (set) => {
  const { view, w, h, u, pet } = set;
  const sky = stars(set, 90, 0.6);
  const heart = { x: w / 2, y: h * 0.5 };

  // The great circle of the ceremony. Each star that lights up is one more seat taken.
  const reach = h * 0.4;
  const circle = view.addChild(new Container());
  circle.position.copyFrom(heart);
  const dial = spellCircle(reach, 0x8f7bff);
  const inner = spellCircle(reach * 0.66, 0x7fd4ff);
  const figure = new Graphics();
  for (const turn of [0, Math.PI / 4])
    figure.poly(
      [0, 1, 2, 3].flatMap((i) => {
        const a = turn + (i / 4) * TAU;
        return [Math.cos(a) * reach, Math.sin(a) * reach];
      }),
    );
  figure.stroke({ width: 3 * u, color: 0xcfc2ff, alpha: 0.7, join: "round" });
  circle.addChild(dial, inner, figure);
  const seats = SEATS.map((color, i) => {
    const a = (i / SEATS.length) * TAU - Math.PI / 2;
    const seat = new Container({
      children: [glow(46 * u, color), new Graphics().star(0, 0, 8, 17 * u, 7 * u).fill(0xffffff)],
    });
    seat.position.set(Math.cos(a) * reach, Math.sin(a) * reach);
    circle.addChild(seat);
    return seat;
  });

  // The wings of what it is becoming, behind its spirit.
  const span = h / 215;
  const wings = [-1, 1].map((side) => {
    const holder = view.addChild(new Container());
    holder.position.set(heart.x + side * h * 0.12, h * 0.66);
    const light = drawWing();
    light.scale.set(1.06);
    light.tint = 0x9a7cff;
    light.alpha = 0.35;
    holder.addChild(light, drawWing());
    return { holder, side };
  });

  // The forest, with the tree on one side and the cave on the other.
  const far = view.addChild(land(set, (x) => h * (0.8 - 0.05 * Math.sin(x / (w * 0.13)) - 0.03), 0x1b2450, 0x3d4a8c));
  const pines = new Graphics();
  for (let i = 0; i < 46; i++) {
    const x = (i / 45) * w;
    const tall = (46 + ((i * 29) % 44)) * u;
    const y = h * (0.79 - 0.05 * Math.sin(x / (w * 0.13)));
    for (const k of [1, 0.72, 0.44])
      pines.poly([
        x - tall * 0.3 * k,
        y - tall * (1 - k),
        x,
        y - tall * (1.5 - k),
        x + tall * 0.3 * k,
        y - tall * (1 - k),
      ]);
  }
  pines.fill(0x141b40);
  const tree = view.addChild(elderTree(h * 0.62));
  tree.position.set(w * 0.13, h * 0.86);
  view.addChild(pines);
  const cave = view.addChild(new Container());
  const den = firstCave(h * 0.2);
  den.position.set(w * 0.93, h * 0.82);
  cave.addChild(den);

  // The town, on the hill it was built on.
  const hill = (x: number): number => h * (0.93 - 0.05 * Math.pow((x / w - 0.5) * 2, 2));
  const town = view.addChild(new Container());
  town.addChild(land(set, hill, 0x24305f, 0x5d6cc0));
  const roofs = [0xc9505a, 0x4d7fd0, 0xd98a3c, 0x5b9a6a, 0x8a63c8, 0xc9505a] as const;
  const posts: Point[] = [];
  [0.05, 0.155, 0.26, 0.74, 0.845, 0.95].forEach((at, i) => {
    const x = at * w;
    const house = drawHouse(roofs[i], 74 + (i % 3) * 10, 50 + ((i * 7) % 3) * 9, i % 2 === 1);
    house.scale.set(1.65 * u * (i % 2 ? 1 : 1.12));
    house.position.set(x, hill(x) + 6 * u);
    town.addChild(house);
    posts.push({ x: x + w * 0.052, y: hill(x) - 128 * u });
  });
  const flag = drawFlag();
  flag.view.scale.set(1.7 * u);
  flag.view.position.set(w * 0.325, hill(w * 0.325) + 4 * u);
  town.addChild(flag.view);

  // Strings of lanterns from post to post, leaving the middle to the spirit.
  const lanterns: Container[] = [];
  const cord = new Graphics();
  for (const [a, b] of [
    [{ x: -20 * u, y: h * 0.7 }, posts[0]],
    [posts[0], posts[1]],
    [posts[1], { x: w * 0.325, y: hill(w * 0.325) - 190 * u }],
    [{ x: w * 0.68, y: hill(w * 0.68) - 190 * u }, posts[3]],
    [posts[3], posts[4]],
    [posts[4], { x: w + 20 * u, y: h * 0.7 }],
  ]) {
    const low = { x: (a.x + b.x) / 2, y: Math.max(a.y, b.y) + 34 * u };
    cord.moveTo(a.x, a.y).quadraticCurveTo(low.x, low.y, b.x, b.y);
    for (const t of [0.2, 0.5, 0.8]) {
      const one = drawLantern([0xffc65c, 0xff8a6b, 0x9fe0ff][lanterns.length % 3]);
      const k = 1 - t;
      one.scale.set(1.5 * u);
      one.position.set(k * k * a.x + 2 * k * t * low.x + t * t * b.x, k * k * a.y + 2 * k * t * low.y + t * t * b.y);
      lanterns.push(one);
    }
  }
  cord.moveTo(w * 0.68, hill(w * 0.68) - 190 * u).lineTo(w * 0.68, hill(w * 0.68));
  town.addChild(cord.stroke({ width: 2.4 * u, color: 0x10142e }), ...lanterns);

  // Everybody came: the wolf, the citizens, and somebody who says it's only here for the food.
  const wolf = drawWolf();
  wolf.view.scale.set(-1.25 * u, 1.25 * u);
  wolf.view.position.set(w * 0.7, hill(w * 0.7) + 14 * u);
  wolf.mood(true);
  town.addChild(wolf.view);
  const dragon = drawDragon();
  dragon.view.scale.set(1.5 * u);
  dragon.view.position.set(w * 0.845, hill(w * 0.845) - 176 * u);
  dragon.book.visible = true;
  town.addChild(dragon.view);
  const crowd = Array.from({ length: 18 }, (_, i) => {
    const one = drawCitizen(i);
    const side = i % 2 ? 1 : 0;
    const x = w * (0.03 + (side ? 0.66 : 0) + ((i >> 1) / 8) * 0.29);
    one.scale.set((i % 3 ? 1.75 : 2.1) * u);
    town.addChild(one);
    return { one, x, y: h * (0.965 + (i % 3) * 0.012) };
  });

  // Little lights leave the town and join the circle.
  const souls = Array.from({ length: 34 }, (_, i) => {
    const one = view.addChild(glow(randomBetween(9, 17) * u, i % 3 ? 0x7fd4ff : 0xb9a0ff));
    const x = i % 2 ? randomBetween(0.66, 1) * w : randomBetween(0, 0.34) * w;
    return { one, x, late: randomBetween(0, 1), pace: randomBetween(2600, 4200) };
  });

  const notices: [number, string, number][] = [
    [2300, L("« Notice: the Harvest Festival has begun. »", "« Aviso: o Festival da Colheita começou. »"), 0x9a7cff],
    [5600, L("« Evolution complete: Great Slime. »", "« Evolução completa: Grande Slime. »"), 0x7fd4ff],
    [
      8700,
      L("« Answer: strongest skill found. It is you. »", "« Resposta: habilidade mais forte encontrada. É você. »"),
      0xffd35c,
    ],
  ];
  let told = 0;
  const area = pet.screens.areaAt(pet.x);

  return together(sky, rising(town, h * 0.35), rising(cave, h * 0.3), (ms) => {
    if (told < notices.length && ms >= notices[told][0]) {
      const [, text, color] = notices[told++];
      caption(pet, text, { x: area.x + w / 2, y: area.y + h * 0.245 }, color, 2600);
    }
    tree.y = h * 0.86 + h * 0.4 * (1 - easeOut(ms / 2600));
    far.y = h * 0.25 * (1 - easeOut(ms / 2200));
    pines.y = far.y;
    circle.alpha = part(ms, 1200, 2600);
    circle.scale.set(0.7 + 0.3 * easeOut((ms - 1200) / 1600));
    circle.rotation = ms / 9000;
    inner.rotation = -ms / 3600;
    seats.forEach((seat, i) => {
      const lit = part(ms, 2300 + i * 380, 2700 + i * 380);
      seat.scale.set(overshoot(lit) * (1 + 0.1 * Math.sin(ms / 260 + i)));
      seat.visible = lit > 0;
    });
    // The wings unfold as the evolution ends, then beat slowly.
    const spread = overshoot(part(ms, 5000, 6100));
    for (const { holder, side } of wings) {
      holder.visible = spread > 0;
      const beat = Math.sin(ms / 520) * 0.07;
      holder.scale.set(side * span * Math.max(0.01, spread) * (1 - beat * 0.6), span * (0.55 + 0.45 * spread));
      holder.rotation = side * (0.24 * (1 - spread) + beat);
    }
    waveFlag(flag.cloth, ms);
    lanterns.forEach((one, i) => (one.rotation = Math.sin(ms / 640 + i * 1.3) * 0.13));
    wolf.tail.rotation = Math.sin(ms / 120) * 0.16;
    wolf.head.rotation = -0.14 + Math.sin(ms / 700) * 0.06;
    // It looks up from the comic once the wings are out, then pretends it didn't.
    const amazed = ms > 5200 && ms < 7600;
    dragon.book.visible = !amazed;
    dragon.jaw.y = amazed ? 4 : 0;
    dragon.view.rotation = Math.sin(ms / 800) * 0.04;
    dragon.wings.forEach((wing, i) => (wing.rotation = (i ? 1 : -1) * Math.sin(ms / (amazed ? 90 : 420)) * 0.16));
    crowd.forEach(({ one, x, y }, i) => {
      const jump = Math.abs(Math.sin(ms / 210 + i * 1.7)) * (ms > 5000 ? 26 : 11) * u;
      one.position.set(x, y - jump);
      one.rotation = Math.sin(ms / 300 + i) * 0.08;
    });
    for (const { one, x, late, pace } of souls) {
      const t = (ms / pace + late) % 1;
      const k = easeIn(t);
      one.position.set(x + (heart.x - x) * k + Math.sin(t * 9 + late * 9) * 22 * u, h * 0.9 + (heart.y - h * 0.9) * t);
      one.alpha = Math.sin(t * Math.PI) * part(ms, 1500, 2800);
      one.scale.set(1 - t * 0.5);
    }
  });
};

// --- Wisp: the lantern festival behind the school ----------------------------------------------

function paperLantern(s: number, red: boolean): Graphics {
  const g = new Graphics()
    .circle(0, 0, s * 2)
    .fill({ color: 0xffb65c, alpha: 0.1 })
    .circle(0, 0, s * 1.45)
    .fill({ color: 0xffb65c, alpha: 0.14 })
    .roundRect(-s * 0.7, -s * 0.9, s * 1.4, s * 1.8, s * 0.5)
    .fill(red ? 0xff6a4d : 0xffdf9a);
  for (const y of [-0.5, -0.17, 0.17, 0.5]) g.moveTo(-s * 0.68, s * y).lineTo(s * 0.68, s * y);
  g.stroke({ width: s * 0.06, color: red ? 0xb93328 : 0xd99a4d, alpha: 0.7 });
  return g
    .circle(0, s * 0.1, s * 0.34)
    .fill({ color: 0xfff6d6, alpha: 0.85 })
    .rect(-s * 0.4, -s * 1.02, s * 0.8, s * 0.16)
    .rect(-s * 0.4, s * 0.88, s * 0.8, s * 0.14)
    .fill(0x2a1a24)
    .moveTo(0, s)
    .lineTo(0, s * 1.5)
    .stroke({ width: s * 0.1, color: 0xc9283a });
}

const lanternFestival: Scene = (set) => {
  const { view, w, h, u } = set;
  const sky = stars(set, 60, 0.6);
  const lune = view.addChild(moon(h * 0.27, 0xffefc4, 0xe6cf97));
  // The old school on both sides, one classroom still lit.
  const school = view.addChild(new Graphics());
  for (const side of [-1, 1]) {
    const x = w / 2 + side * w * 0.36;
    const half = w * 0.16;
    school.rect(x - half, h * 0.72, half * 2, h * 0.4).fill(0x1d1a33);
    school
      .poly([
        x - half - 14 * u,
        h * 0.72,
        x - half + 24 * u,
        h * 0.67,
        x + half - 24 * u,
        h * 0.67,
        x + half + 14 * u,
        h * 0.72,
      ])
      .fill(0x2b2547);
    if (side < 0) {
      school.rect(x - 46 * u, h * 0.56, 92 * u, h * 0.16).fill(0x1d1a33);
      school.poly([x - 58 * u, h * 0.56, x, h * 0.48, x + 58 * u, h * 0.56]).fill(0x2b2547);
      // Its clock never leaves midnight.
      school
        .circle(x, h * 0.62, 28 * u)
        .fill(0xfff2cf)
        .stroke({ width: 4 * u, color: 0x120f22 })
        .moveTo(x, h * 0.62)
        .lineTo(x, h * 0.62 - 22 * u)
        .moveTo(x + 2 * u, h * 0.62)
        .lineTo(x + 2 * u, h * 0.62 - 14 * u)
        .stroke({ width: 3 * u, color: 0x120f22, cap: "round" });
    }
    for (let row = 0; row < 3; row++)
      for (let k = 0; k < 7; k++) {
        const lit = (row * 7 + k + (side > 0 ? 3 : 0)) % 5 === 0;
        school
          .rect(x - half + (16 + k * ((half * 2) / u - 32) * (1 / 7)) * u, h * (0.755 + row * 0.07), 24 * u, 30 * u)
          .fill(lit ? 0xffd98a : 0x3a3560);
      }
  }
  const gate = view.addChild(new Graphics());
  const [cx, tall, wide] = [w / 2, h * 0.8, h * 0.4];
  for (const side of [-1, 1])
    gate
      .poly([
        cx + side * wide - 22 * u,
        h * 1.1,
        cx + side * wide * 0.94 - 17 * u,
        h - tall,
        cx + side * wide * 0.94 + 17 * u,
        h - tall,
        cx + side * wide + 22 * u,
        h * 1.1,
      ])
      .fill(0xc9283a)
      .rect(cx + side * wide - 26 * u, h * 0.94, 52 * u, h * 0.1)
      .fill(0x1c1320);
  gate.rect(cx - wide * 1.08, h - tall + 78 * u, wide * 2.16, 26 * u).fill(0xc9283a);
  gate.rect(cx - 17 * u, h - tall + 14 * u, 34 * u, 66 * u).fill(0x8f1c2c);
  gate
    .moveTo(cx - wide * 1.34, h - tall - 26 * u)
    .quadraticCurveTo(cx, h - tall + 16 * u, cx + wide * 1.34, h - tall - 26 * u)
    .lineTo(cx + wide * 1.26, h - tall + 24 * u)
    .quadraticCurveTo(cx, h - tall + 48 * u, cx - wide * 1.26, h - tall + 24 * u)
    .closePath()
    .fill(0xc9283a);
  gate
    .moveTo(cx - wide * 1.38, h - tall - 40 * u)
    .quadraticCurveTo(cx, h - tall + 2 * u, cx + wide * 1.38, h - tall - 40 * u)
    .lineTo(cx + wide * 1.34, h - tall - 20 * u)
    .quadraticCurveTo(cx, h - tall + 20 * u, cx - wide * 1.34, h - tall - 20 * u)
    .closePath()
    .fill(0x1c1320);
  // The rope with its paper charms.
  gate
    .moveTo(cx - wide * 0.94, h - tall + 116 * u)
    .quadraticCurveTo(cx, h - tall + 190 * u, cx + wide * 0.94, h - tall + 116 * u)
    .stroke({ width: 11 * u, color: 0xe9d3a0, cap: "round" });
  for (const t of [0.2, 0.4, 0.6, 0.8]) {
    const x = cx + (t * 2 - 1) * wide * 0.94;
    const y = h - tall + (116 + 74 * 2 * t * (1 - t)) * u;
    gate.poly([
      x,
      y,
      x + 15 * u,
      y,
      x + 9 * u,
      y + 20 * u,
      x + 22 * u,
      y + 20 * u,
      x + 13 * u,
      y + 42 * u,
      x + 26 * u,
      y + 42 * u,
      x + 8 * u,
      y + 66 * u,
      x + 10 * u,
      y + 46 * u,
      x - 2 * u,
      y + 46 * u,
      x + 4 * u,
      y + 24 * u,
      x - 6 * u,
      y + 24 * u,
    ]);
  }
  gate.fill(0xffffff);
  const yard = view.addChild(land(set, () => h * 0.965, 0x2a2440, 0x6d5f96));
  const lanterns = drift(set, 26, (i) => paperLantern(randomBetween(13, 27) * u, i % 3 === 0), {
    vx: 0.008,
    vy: -0.045,
    sway: 24 * u,
  });
  return together(sky, lanterns, rising(school, h * 0.5), rising(yard, h * 0.2), rising(gate, h, 2300, 500), (ms) => {
    lune.position.set(w / 2, h * (0.4 + 0.7 * (1 - easeOut(ms / 2600))));
  });
};

// --- Pebble: the heart of the mountain -------------------------------------------------------------

function crystal(s: number, light: number, mid: number, dark: number): Graphics {
  const g = new Graphics()
    .poly([-s * 0.2, 0, -s * 0.24, -s * 0.74, 0, -s, 0, 0])
    .fill(light)
    .poly([0, 0, 0, -s, s * 0.13, -s * 0.8, s * 0.12, 0])
    .fill(mid)
    .poly([s * 0.12, 0, s * 0.13, -s * 0.8, s * 0.24, -s * 0.7, s * 0.2, 0])
    .fill(dark)
    .poly([0, -s, s * 0.13, -s * 0.8, s * 0.24, -s * 0.7])
    .fill(mid);
  return g
    .moveTo(-s * 0.14, -s * 0.16)
    .lineTo(-s * 0.16, -s * 0.66)
    .stroke({ width: s * 0.03, color: 0xffffff, alpha: 0.75, cap: "round" });
}

const crystalMountain: Scene = (set) => {
  const { view, w, h, u } = set;
  const sky = stars(set, 60, 0.55);
  const jag = (level: number, tall: number, k: number, seed: number) => (x: number) => {
    const saw = Math.abs((((x / w) * k + seed) % 1) - 0.5) * 2;
    const side = Math.abs(x / w - 0.5) * 2;
    return h * level - h * tall * saw * (0.35 + 0.65 * side);
  };
  const ranges = [
    land(set, jag(0.8, 0.36, 4, 0.15), 0x4a4468, 0x7d74a8),
    land(set, jag(0.88, 0.24, 6, 0.4), 0x625a80, 0x9b91c4),
  ];
  view.addChild(...ranges);
  const kinds = [
    [0xc9f3ff, 0x7fd0f5, 0x4a9bd0, 0x7fd4ff],
    [0xffd9ea, 0xff9cc4, 0xd4659a, 0xff9cc4],
    [0xe6dcff, 0xb79bff, 0x8264d4, 0xb79bff],
    [0xfff0c4, 0xffc857, 0xd9952c, 0xffc857],
    [0xd3f7d9, 0x86dd9a, 0x4aa868, 0x9ddb7c],
  ] as const;
  const clusters = [0.05, 0.14, 0.24, 0.33, 0.67, 0.77, 0.87, 0.96].map((x, i) => {
    const [light, mid, dark, aura] = kinds[i % kinds.length];
    const size = (260 - Math.abs(3.5 - i) * -26) * u * (i % 2 ? 0.72 : 1);
    const holder = new Container();
    const halo = glow(size * 0.95, aura);
    halo.y = -size * 0.4;
    const beam = new Graphics();
    for (const [k, alpha] of [
      [1, 0.1],
      [0.5, 0.16],
    ])
      beam
        .poly([-size * 0.12 * k, -size * 0.7, -size * 0.5 * k, -h, size * 0.5 * k, -h, size * 0.12 * k, -size * 0.7])
        .fill({ color: aura, alpha });
    holder.addChild(beam, halo);
    const shards = [
      [-0.62, 0.56],
      [0.6, 0.6],
      [-0.3, 0.8],
      [0.28, 0.78],
      [0, 1],
    ].map(([turn, k]) => {
      const shard = crystal(size * k, light, mid, dark);
      shard.rotation = turn;
      return holder.addChild(shard);
    });
    holder.position.set(w * x, h * (0.96 + (i % 2) * 0.03));
    view.addChild(holder);
    return { shards, halo, beam, wait: 1300 + i * 210 };
  });
  const ground = view.addChild(land(set, (x) => h * 0.955 + Math.sin(x / (120 * u)) * 7 * u, 0x7d7794, 0x9ddb7c));
  const gems = drift(
    set,
    26,
    (i) => {
      const s = randomBetween(5, 11) * u;
      return new Graphics()
        .poly([0, -s, s * 0.6, 0, 0, s, -s * 0.6, 0])
        .fill(kinds[i % 5][1])
        .poly([0, -s, 0, s, -s * 0.6, 0])
        .fill(kinds[i % 5][0]);
    },
    { vy: -0.03, sway: 22 * u, spin: 0.4, top: 0.2 },
  );
  return together(
    sky,
    gems,
    rising(ranges[0], h * 0.6),
    rising(ranges[1], h * 0.5, 2300, 250),
    rising(ground, h * 0.2),
    (ms) => {
      clusters.forEach(({ shards, halo, beam, wait }, i) => {
        shards.forEach((shard, k) => shard.scale.set(overshoot(part(ms, wait + k * 80, wait + 520 + k * 80))));
        const pulse = 0.6 + 0.4 * Math.sin(ms / 560 + i * 1.3);
        halo.alpha = part(ms, wait + 300, wait + 1200) * pulse * 0.6;
        beam.alpha = part(ms, wait + 700, wait + 1700) * pulse;
      });
    },
  );
};

// --- The spider: new constellations, tied by hand -------------------------------------------------------

const CONSTELLATIONS: { at: Point; size: number; points: [number, number][]; lines: [number, number][] }[] = [
  {
    // A heart.
    at: { x: 0.14, y: 0.27 },
    size: 105,
    points: [
      [0, 0.95],
      [-0.6, 0.3],
      [-0.95, -0.3],
      [-0.5, -0.8],
      [0, -0.35],
      [0.5, -0.8],
      [0.95, -0.3],
      [0.6, 0.3],
    ],
    lines: Array.from({ length: 8 }, (_, i): [number, number] => [i, (i + 1) % 8]),
  },
  {
    // A glass of water, with its straw.
    at: { x: 0.86, y: 0.28 },
    size: 105,
    points: [
      [-0.7, -0.6],
      [-0.45, 0.9],
      [0.45, 0.9],
      [0.7, -0.6],
      [-0.6, 0],
      [0.6, 0],
      [0.1, 0.45],
      [0.5, -1.15],
      [0.95, -1.3],
    ],
    lines: [
      [0, 4],
      [4, 1],
      [1, 2],
      [2, 5],
      [5, 3],
      [4, 5],
      [6, 7],
      [7, 8],
    ],
  },
  {
    // A crown, for later.
    at: { x: 0.32, y: 0.13 },
    size: 62,
    points: [
      [-0.9, 0.6],
      [-1, -0.5],
      [-0.4, 0.05],
      [0, -0.8],
      [0.4, 0.05],
      [1, -0.5],
      [0.9, 0.6],
    ],
    lines: Array.from({ length: 7 }, (_, i): [number, number] => [i, (i + 1) % 7]),
  },
  {
    // And a small spider.
    at: { x: 0.68, y: 0.14 },
    size: 66,
    points: [
      [0, -0.35],
      [0.35, 0],
      [0, 0.35],
      [-0.35, 0],
      [0.9, -0.6],
      [1.05, 0.1],
      [0.85, 0.7],
      [-0.9, -0.6],
      [-1.05, 0.1],
      [-0.85, 0.7],
    ],
    lines: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 0],
      [1, 4],
      [1, 5],
      [1, 6],
      [3, 7],
      [3, 8],
      [3, 9],
    ],
  },
];

const webOfStars: Scene = (set) => {
  const { view, w, h, u } = set;
  const sky = stars(set, 90, 0.7);
  // A web in each upper corner, holding the sky up.
  const webs = [-1, 1].map((side) => {
    const g = new Graphics();
    const reach = h * 0.46;
    const spokes = Array.from({ length: 7 }, (_, i) => (i / 6) * (Math.PI / 2));
    for (const a of spokes) g.moveTo(0, 0).lineTo(Math.cos(a) * reach, Math.sin(a) * reach);
    g.stroke({ width: 2 * u, color: 0xe9e0ff, alpha: 0.7 });
    for (let ring = 1; ring <= 6; ring++)
      spokes.slice(1).forEach((a, i) => {
        const r = (ring / 6.4) * reach;
        const b = spokes[i];
        const mid = (a + b) / 2;
        g.moveTo(Math.cos(b) * r, Math.sin(b) * r).quadraticCurveTo(
          Math.cos(mid) * r * 0.88,
          Math.sin(mid) * r * 0.88,
          Math.cos(a) * r,
          Math.sin(a) * r,
        );
      });
    g.stroke({ width: 1.6 * u, color: 0xc7b3ff, alpha: 0.65 });
    for (let ring = 2; ring <= 6; ring += 2)
      for (const a of spokes) g.circle(Math.cos(a) * (ring / 6.4) * reach, Math.sin(a) * (ring / 6.4) * reach, 3 * u);
    g.fill(0xbff5ee);
    g.x = side < 0 ? 0 : w;
    return { g: view.addChild(g), side };
  });
  const drawings = CONSTELLATIONS.map(({ at, size, points, lines }, i) => {
    const place = ([x, y]: [number, number]): Point => ({ x: w * at.x + x * size * u, y: h * at.y + y * size * u });
    const thread = view.addChild(new Graphics());
    const knots = points.map((point, k) => {
      const knot = glow((k % 3 ? 11 : 16) * u, i % 2 ? 0x46d3c3 : 0xc7b3ff);
      knot.position.copyFrom(place(point));
      return view.addChild(knot);
    });
    return { thread, knots, lines: lines.map(([a, b]) => [place(points[a]), place(points[b])]), wait: 1300 + i * 750 };
  });
  const town = view.addChild(skyline(set, 0x2b2152, 0xffc45c, 0.26));
  const silk = drift(set, 18, () => glow(randomBetween(6, 11) * u, pick([0xa58be8, 0x46d3c3, 0xffc45c])), {
    vy: 0.02,
    sway: 34 * u,
    blink: true,
  });
  return together(sky, silk, rising(town, h * 0.4), (ms) => {
    webs.forEach(({ g, side }, i) => {
      const k = easeOut(part(ms, 300 + i * 250, 2100 + i * 250));
      g.scale.set(-side * k * (1 + Math.sin(ms / 900 + i) * 0.012), k);
    });
    drawings.forEach(({ thread, knots, lines, wait }, i) => {
      knots.forEach((knot, k) => {
        const on = overshoot(part(ms, wait + k * 90, wait + k * 90 + 300));
        knot.scale.set(on * (1 + 0.18 * Math.sin(ms / 330 + k + i)));
      });
      const drawn = part(ms, wait + 200, wait + 2000) * lines.length;
      if (!drawn || ms > wait + 2300) return; // Tied: nothing left to draw.
      thread.clear();
      lines.forEach(([a, b], k) => {
        const t = Math.min(1, drawn - k);
        if (t > 0) thread.moveTo(a.x, a.y).lineTo(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
      });
      thread.stroke({ width: 2.4 * u, color: 0xffffff, alpha: 0.75, cap: "round" });
    });
  });
};

// --- Nix: foxes of light run along the aurora ----------------------------------------------------------------

function runningFox(s: number, color: number): { view: Container; run(ms: number): void } {
  const view = new Container();
  const halo = new Graphics().ellipse(0, -s * 0.1, s * 1.5, s * 0.8).fill({ color, alpha: 0.13 });
  const leg = (x: number): Graphics => {
    const g = new Graphics()
      .moveTo(-s * 0.09, 0)
      .lineTo(-s * 0.04, s * 0.56)
      .lineTo(s * 0.08, s * 0.56)
      .lineTo(s * 0.1, 0)
      .fill(color);
    g.position.set(s * x, s * 0.12);
    return g;
  };
  const legs = [leg(-0.42), leg(0.42), leg(-0.3), leg(0.54)];
  const tail = new Graphics()
    .moveTo(0, 0)
    .bezierCurveTo(-s * 0.4, -s * 0.44, -s * 0.95, -s * 0.42, -s * 1.3, -s * 0.1)
    .bezierCurveTo(-s * 0.95, s * 0.2, -s * 0.4, s * 0.24, 0, s * 0.12)
    .fill(color)
    .moveTo(-s * 0.9, -s * 0.3)
    .quadraticCurveTo(-s * 1.1, -s * 0.24, -s * 1.3, -s * 0.1)
    .quadraticCurveTo(-s * 1.1, s * 0.06, -s * 0.9, s * 0.1)
    .closePath()
    .fill(0xffffff);
  tail.position.set(-s * 0.5, -s * 0.06);
  const body = new Graphics()
    .ellipse(0, 0, s * 0.64, s * 0.27)
    .poly([
      s * 0.4,
      -s * 0.2,
      s * 0.62,
      -s * 0.52,
      s * 0.95,
      -s * 0.5,
      s * 1.28,
      -s * 0.26,
      s * 0.9,
      -s * 0.12,
      s * 0.5,
      s * 0.16,
    ])
    .poly([s * 0.62, -s * 0.48, s * 0.6, -s * 0.84, s * 0.8, -s * 0.52])
    .poly([s * 0.78, -s * 0.5, s * 0.84, -s * 0.82, s * 0.95, -s * 0.48])
    .fill(color)
    .poly([s * 0.95, -s * 0.24, s * 1.28, -s * 0.26, s * 0.86, -s * 0.1])
    .fill(0xffffff)
    .circle(s * 0.92, -s * 0.36, s * 0.035)
    .fill(0x3a2030);
  view.addChild(halo, tail, ...legs, body);
  return {
    view,
    run: (ms) => {
      const beat = ms / 105;
      legs.forEach((g, i) => (g.rotation = Math.sin(beat + (i % 2 ? Math.PI * 0.8 : 0) + (i > 1 ? 0.5 : 0)) * 0.85));
      tail.rotation = Math.sin(beat - 1) * 0.16;
      body.rotation = Math.sin(beat) * 0.05;
    },
  };
}

const foxesOfLight: Scene = (set) => {
  const { pet, view, w, h, u } = set;
  const sky = stars(set, 70, 0.6);
  const lights = aurora(set, [0xffa463, 0x7fd4ff, 0xff9bd0]);
  const foxes = [
    [0xffc58a, 78, 0],
    [0xbfe3ff, 62, -0.16],
    [0xffb0d8, 50, -0.29],
  ].map(([color, size, behind]) => {
    const fox = runningFox(size * u, color);
    view.addChild(fox.view);
    return { ...fox, color, size: size * u, behind };
  });
  const pines = (level: number, tall: number, color: number, snow: number, count: number): Graphics => {
    const g = land(set, (x) => h * level + Math.sin((x / w) * TAU) * 10 * u, snow);
    for (let i = 0; i <= count; i++) {
      const x = (i / count) * w + Math.sin(i * 5) * 14 * u;
      const side = Math.min(1, Math.abs(x / w - 0.5) * 2.6);
      const s = h * tall * (0.4 + 0.6 * side) * (0.8 + 0.2 * Math.sin(i * 3.1));
      const foot = h * level + 14 * u;
      g.rect(x - s * 0.04, foot - s * 0.1, s * 0.08, s * 0.14).fill(0x4a3344);
      for (let k = 0; k < 4; k++) {
        const [y, half] = [foot - s * (0.08 + k * 0.21), s * (0.3 - k * 0.06)];
        g.poly([x - half, y, x, y - s * 0.34, x + half, y]).fill(color);
        g.poly([x - half * 0.52, y - s * 0.16, x, y - s * 0.34, x + half * 0.52, y - s * 0.16, x, y - s * 0.21]).fill(
          0xffffff,
        );
      }
    }
    return view.addChild(g);
  };
  const woods = [pines(0.84, 0.22, 0x33507a, 0x8fa9d6, 26), pines(0.94, 0.3, 0x24406a, 0xe9f2ff, 15)];
  const snow = drift(set, 54, () => snowflake(randomBetween(1.5, 4.2) * u), { vx: -0.014, vy: 0.045, sway: 20 * u });
  let trail = 0;
  return together(sky, lights, snow, rising(woods[0], h * 0.4), rising(woods[1], h * 0.5, 2300, 250), (ms, deltaMs) => {
    trail += deltaMs;
    const mark = trail > 130;
    if (mark) trail = 0;
    const here = pet.screens.areaAt(pet.x);
    for (const { view: fox, run, color, size, behind } of foxes) {
      // Along the edge of the lights, from one side of the sky to the other.
      const p = ((ms - 1300) / 5200 + behind) % 1.25;
      const y = (at: number): number => h * (0.36 + Math.sin(at * 7) * 0.09);
      fox.visible = ms > 1300 && p > 0;
      fox.position.set(w * (p * 1.24 - 0.12), y(p));
      fox.rotation = Math.atan2(y(p + 0.01) - y(p), w * 0.0124);
      run(ms + behind * 3000);
      if (mark && fox.visible && fox.x > 0 && fox.x < w)
        pet.effects.sparkles({ x: here.x + fox.x - size, y: here.y + fox.y + size * 0.3 }, 1, size * 0.4, [
          color,
          0xffffff,
        ]);
    }
  });
};

// --- Azul: a cherry tree in the snow -------------------------------------------------------------------------------

const pinkSnow: Scene = (set) => {
  const { view, w, h, u } = set;
  const sky = stars(set, 60, 0.55);
  const lune = view.addChild(moon(64 * u, 0xfff4e4, 0xe9d3c4));
  lune.position.set(w * 0.14, h * 0.18);
  // Tall, narrow snowy mountains.
  const drums = view.addChild(new Graphics());
  for (const [x, tall, half] of [
    [0.07, 0.5, 90],
    [0.2, 0.36, 76],
    [0.82, 0.4, 82],
    [0.94, 0.54, 96],
  ]) {
    const [cx, top, r] = [w * x, h * (1 - tall), half * u];
    drums
      .poly([cx - r * 1.25, h * 1.1, cx - r, top, cx + r, top, cx + r * 1.25, h * 1.1])
      .fill(0x6f86bd)
      .poly([cx + r * 0.2, top, cx + r, top, cx + r * 1.25, h * 1.1, cx + r * 0.4, h * 1.1])
      .fill(0x5a70a8)
      .ellipse(cx, top, r * 1.06, r * 0.34)
      .fill(0xffffff);
    for (const [dx, drop] of [
      [-0.8, 0.5],
      [-0.4, 0.85],
      [0.05, 0.6],
      [0.45, 0.95],
      [0.82, 0.55],
    ])
      drums.roundRect(cx + dx * r - r * 0.15, top, r * 0.3, r * drop, r * 0.15).fill(0xffffff);
  }
  const far = view.addChild(land(set, (x) => h * 0.86 - Math.sin((x / w) * Math.PI) * 40 * u, 0xb9c9ee));
  const tree = view.addChild(blossomTree(h * 1.02, 0x5c3b52, [0xee7fb0, 0xffa3c9, 0xffd9e8]));
  tree.scale.x = 1.35;
  const ground = view.addChild(land(set, (x) => h * 0.94 - Math.sin((x / w) * Math.PI) * 12 * u, 0xf4f8ff, 0xffffff));
  const pink = drift(set, 44, (i) => petal([0xffc0de, 0xffe0ee, 0xff9cc8][i % 3], randomBetween(5, 10) * u), {
    vx: 0.02,
    vy: 0.05,
    sway: 30 * u,
    spin: 0.8,
  });
  const snow = drift(set, 34, () => snowflake(randomBetween(1.5, 4) * u), { vx: 0.01, vy: 0.04, sway: 18 * u });
  return together(sky, snow, pink, rising(drums, h * 0.6), rising(far, h * 0.3), rising(ground, h * 0.2), (ms) => {
    // It blooms from nothing, in the middle of winter.
    const k = overshoot(part(ms, 900, 3000));
    tree.position.set(w / 2, h * 0.94);
    tree.scale.set(1.35 * (0.4 + 0.6 * k), Math.max(0, k));
    tree.rotation = Math.sin(ms / 1500) * 0.006;
  });
};

// --- Ferris: dawn over the hill of swords ----------------------------------------------------------------------------

function plantedSword(s: number, grip: number): Graphics {
  return new Graphics()
    .poly([-s * 0.055, 0, -s * 0.055, -s * 0.66, 0, -s * 0.66, 0, 0])
    .fill(0xf1f5fb)
    .poly([0, 0, 0, -s * 0.66, s * 0.055, -s * 0.66, s * 0.055, 0])
    .fill(0xaab8d2)
    .roundRect(-s * 0.19, -s * 0.71, s * 0.38, s * 0.065, s * 0.03)
    .fill(0xffd166)
    .rect(-s * 0.03, -s * 0.92, s * 0.06, s * 0.22)
    .fill(grip)
    .circle(0, -s * 0.95, s * 0.05)
    .fill(0xffd166);
}

const dawnOfSwords: Scene = (set) => {
  const { view, w, h, u } = set;
  const sky = stars(set, 50, 0.4, 0xffe9d0);
  const sun = new Container();
  const rays = new Graphics();
  for (let i = 0; i < 18; i++) {
    const [a, half] = [(i / 18) * TAU, 0.055 + (i % 2) * 0.03];
    const r = Math.max(w, h) * 0.8;
    rays.poly([0, 0, Math.cos(a - half) * r, Math.sin(a - half) * r, Math.cos(a + half) * r, Math.sin(a + half) * r]);
  }
  rays.fill({ color: 0xffb85c, alpha: 0.16 });
  const disc = new Graphics();
  for (const [k, color, alpha] of [
    [1.7, 0xff7a4d, 0.14],
    [1.35, 0xff9a4d, 0.2],
    [1, 0xffc95c, 1],
    [0.82, 0xffe08a, 1],
    [0.6, 0xfff3c9, 1],
  ] as const)
    disc.circle(0, 0, h * 0.27 * k).fill({ color, alpha });
  sun.addChild(rays, disc);
  view.addChild(sun);
  const hills = [
    land(set, (x) => h * 0.78 - Math.sin((x / w) * Math.PI * 2 + 1) * 34 * u, 0x7d3a55, 0xffb07a),
    land(set, (x) => h * 0.86 - Math.sin((x / w) * Math.PI * 2 + 3.4) * 26 * u, 0x5e2a48, 0xff9a6b),
  ];
  // Home, far away.
  const home = new Graphics();
  for (const [x, half, tall] of [
    [0.79, 16, 96],
    [0.815, 26, 66],
    [0.845, 18, 128],
    [0.875, 26, 72],
    [0.9, 15, 104],
  ]) {
    const [cx, top] = [w * x, h * 0.78 - tall * u];
    home.rect(cx - half * u, top, half * 2 * u, tall * u + 60 * u);
    home.poly([cx - (half + 5) * u, top, cx, top - half * 2 * u, cx + (half + 5) * u, top]);
  }
  home.fill(0x64304e);
  view.addChild(home, ...hills);
  const swords = Array.from({ length: 24 }, (_, i) => {
    const depth = i / 24;
    const side = i % 2 ? 1 : -1;
    const x = 0.5 + side * (0.1 + 0.4 * ((i * 0.618) % 1));
    const g = plantedSword((90 + depth * 120) * u, [0xc9283a, 0x3d5a9e, 0x6b4a3a][i % 3]);
    g.position.set(w * x, h * (0.87 + depth * 0.13));
    g.rotation = Math.sin(i * 7.3) * 0.2;
    return { g: view.addChild(g), wait: 1400 + i * 75, y: g.y };
  });
  const banners = [0.06, 0.2, 0.8, 0.94].map((x, i) => {
    const pole = new Graphics()
      .rect(-4 * u, -h * 0.42, 8 * u, h * 0.46)
      .fill(0x4a2a35)
      .circle(0, -h * 0.425, 9 * u)
      .fill(0xffd166);
    const cloth = new Graphics();
    pole.addChild(cloth);
    pole.x = w * x;
    return { pole: view.addChild(pole), cloth, color: i % 2 ? 0xf1f5fb : 0xc9283a, trim: i % 2 ? 0xc9283a : 0xffd166 };
  });
  const front = view.addChild(land(set, (x) => h * 0.97 - Math.sin((x / w) * Math.PI) * 10 * u, 0x3f1d36, 0xff8a5c));
  const petals = drift(set, 36, (i) => petal([0xc9283a, 0xff8a7c, 0xffd9c9][i % 3], randomBetween(5, 10) * u), {
    vx: 0.075,
    vy: 0.028,
    sway: 18 * u,
    spin: 1,
  });
  const wave = (cloth: Graphics, color: number, trim: number, ms: number): void => {
    const [long, tall] = [150 * u, 92 * u];
    const at = (t: number): number => Math.sin(t * 5 - ms / 210) * 12 * u * t;
    const strip = (from: number, to: number): void => {
      for (let i = 0; i <= 10; i++) {
        const [x, y] = [(i / 10) * long, -h * 0.41 + from * tall + at(i / 10)];
        if (i) cloth.lineTo(x, y);
        else cloth.moveTo(x, y);
      }
      for (let i = 10; i >= 0; i--) cloth.lineTo((i / 10) * long, -h * 0.41 + to * tall + at(i / 10));
      cloth.closePath();
    };
    cloth.clear();
    strip(0, 1);
    cloth.fill(color);
    strip(0.4, 0.6);
    cloth.fill(trim);
  };
  return together(
    sky,
    petals,
    ...hills.map((g, i) => rising(g, h * 0.4, 2300, i * 150)),
    rising(front, h * 0.2),
    (ms) => {
      const up = easeOut(ms / 4200);
      sun.position.set(w / 2, h * (1.15 - 0.62 * up));
      rays.rotation = ms / 9000;
      rays.alpha = 0.75 + 0.25 * Math.sin(ms / 900);
      home.y = hills[0].y;
      for (const { g, wait, y } of swords) {
        // They come down one by one and stay standing.
        const t = part(ms, wait, wait + 330);
        g.visible = t > 0;
        g.y = y - h * 0.9 * (1 - easeIn(t));
      }
      banners.forEach(({ pole, cloth, color, trim }, i) => {
        pole.y = h * (0.99 + 0.6 * (1 - overshoot(part(ms, 1000 + i * 180, 2100 + i * 180))));
        wave(cloth, color, trim, ms + i * 400);
      });
    },
  );
};

// --- Remi: the pumpkin patch wakes up under a harvest moon ---------------------------------------------------------

/** A pumpkin standing on (0, 0), and the light inside its face. */
function pumpkin(size: number, grin: number): { view: Container; light: Graphics } {
  const s = size;
  const line = { width: s * 0.06, color: 0x5a2410, join: "round", cap: "round" } as const;
  const shell = new Graphics()
    .moveTo(-s * 0.05, -s * 1.2)
    .quadraticCurveTo(-s * 0.02, -s * 1.5, s * 0.2, -s * 1.6)
    .lineTo(s * 0.3, -s * 1.48)
    .quadraticCurveTo(s * 0.14, -s * 1.4, s * 0.14, -s * 1.2)
    .closePath()
    .fill(0x5f8a45)
    .stroke(line);
  for (const [x, half, color] of [
    [-0.55, 0.42, 0xd96a1f],
    [0.55, 0.42, 0xd96a1f],
    [-0.28, 0.44, 0xe87a28],
    [0.28, 0.44, 0xe87a28],
    [0, 0.42, 0xf58a3c],
  ])
    shell
      .ellipse(x * s, -s * 0.62, half * s, s * (0.62 - Math.abs(x) * 0.1))
      .fill(color)
      .stroke(line);
  const cuts = (g: Graphics): Graphics => {
    for (const side of [-1, 1])
      g.poly([side * s * 0.52, -s * 0.66, side * s * 0.16, -s * 0.66, side * s * 0.36, -s * 0.98]);
    return g
      .moveTo(-s * 0.55, -s * 0.48)
      .quadraticCurveTo(0, -s * (0.3 - grin * 0.1), s * 0.55, -s * 0.48)
      .lineTo(s * 0.34, -s * 0.24)
      .lineTo(s * 0.2, -s * 0.3)
      .lineTo(0, -s * 0.12)
      .lineTo(-s * 0.2, -s * 0.3)
      .lineTo(-s * 0.34, -s * 0.24)
      .closePath();
  };
  cuts(shell).fill(0x4a1c0c);
  const light = cuts(new Graphics().circle(0, -s * 0.55, s * 1.3).fill({ color: 0xffb84d, alpha: 0.16 })).fill(
    0xffdd6b,
  );
  const view = new Container();
  view.addChild(shell, light);
  return { view, light };
}

/** A bat with its wings open, around (0, 0). */
const bat = (size: number): Graphics => {
  const g = new Graphics()
    .ellipse(0, 0, size * 0.22, size * 0.34)
    .poly([
      -size * 0.2,
      -size * 0.2,
      -size * 0.16,
      -size * 0.56,
      0,
      -size * 0.3,
      size * 0.16,
      -size * 0.56,
      size * 0.2,
      -size * 0.2,
    ]);
  for (const s of [-1, 1])
    g.moveTo(0, -size * 0.1)
      .quadraticCurveTo(s * size * 0.5, -size * 0.7, s * size * 1.2, -size * 0.36)
      .quadraticCurveTo(s * size * 0.98, -size * 0.1, s * size * 0.94, size * 0.2)
      .quadraticCurveTo(s * size * 0.74, -size * 0.06, s * size * 0.54, size * 0.26)
      .quadraticCurveTo(s * size * 0.36, 0, 0, size * 0.26)
      .closePath();
  return g.fill(0x1a1230);
};

const pumpkinNight: Scene = (set) => {
  const { view, w, h, u } = set;
  const sky = stars(set, 60, 0.6, 0xffd9a8);
  const disc = view.addChild(moon(h * 0.3, 0xffc978, 0xe59a4a));
  const flock = drift(set, 9, (i) => bat((26 + (i % 3) * 14) * u), { vx: 0.09, vy: -0.012, sway: 26 * u, top: 0.05 });
  const hills = [
    land(set, (x) => h * 0.76 - Math.sin((x / w) * TAU + 0.6) * 36 * u, 0x33294f, 0x7d6ab0),
    land(set, (x) => h * 0.85 - Math.sin((x / w) * TAU + 3) * 26 * u, 0x2b3b3c, 0x7fa86a),
  ];
  view.addChild(...hills);
  const patch = Array.from({ length: 22 }, (_, i) => {
    const depth = i / 22;
    const x = 0.5 + (i % 2 ? 1 : -1) * (0.09 + 0.42 * ((i * 0.618) % 1));
    const one = pumpkin((26 + depth * 46) * u, i % 3);
    one.view.position.set(w * x, h * (0.87 + depth * 0.11));
    view.addChild(one.view);
    return { ...one, y: one.view.y, wait: 1300 + ((i * 7) % 22) * 110, tilt: Math.sin(i * 5.1) * 0.12 };
  });
  const sparks = drift(set, 26, () => new Graphics().circle(0, 0, 3 * u).fill(0xc6f29a), {
    vy: -0.022,
    sway: 24 * u,
    blink: true,
    top: 0.4,
  });
  return together(sky, flock, sparks, ...hills.map((g, i) => rising(g, h * 0.4, 2300, i * 160)), (ms) => {
    disc.position.set(w / 2, h * (1.15 - 0.72 * easeOut(ms / 4200)));
    for (const { view: one, light, y, wait, tilt } of patch) {
      one.y = y + h * 0.3 * (1 - easeOut((ms - 500) / 1900));
      // They light up one by one, and flicker.
      const on = part(ms, wait, wait + 260);
      light.alpha = on * (0.86 + 0.14 * Math.sin(ms / 130 + wait));
      one.rotation = tilt + Math.sin(on * Math.PI * 3) * 0.12 * (1 - on);
    }
  });
};

// --- Zip: a concert on a hill of coins, and everybody came --------------------------------------------------------

/** Someone in the crowd seen from behind: two ears, and a glow stick up in the air. */
function fan(size: number, coat: number, light: number): { view: Container; stick: Container } {
  const s = size;
  const view = new Container();
  const body = new Graphics();
  for (const side of [-1, 1])
    body
      .moveTo(side * s * 0.08, -s * 0.86)
      .bezierCurveTo(side * s * 0.06, -s * 1.2, side * s * 0.16, -s * 1.5, side * s * 0.27, -s * 1.42)
      .bezierCurveTo(side * s * 0.38, -s * 1.34, side * s * 0.32, -s * 1.05, side * s * 0.25, -s * 0.8)
      .closePath();
  body
    .moveTo(-s * 0.46, s * 0.4)
    .bezierCurveTo(-s * 0.46, -s * 0.5, -s * 0.36, -s * 0.95, 0, -s * 0.95)
    .bezierCurveTo(s * 0.36, -s * 0.95, s * 0.46, -s * 0.5, s * 0.46, s * 0.4)
    .fill(coat);
  const stick = new Container();
  stick.position.set(s * 0.42, -s * 0.2);
  stick.addChild(
    new Graphics()
      .moveTo(0, 0)
      .lineTo(0, -s * 0.85)
      .stroke({ width: s * 0.17, color: coat, cap: "round" })
      .moveTo(0, -s * 0.97)
      .lineTo(0, -s * 1.75)
      .stroke({ width: s * 0.3, color: light, alpha: 0.22, cap: "round" })
      .moveTo(0, -s * 0.97)
      .lineTo(0, -s * 1.75)
      .stroke({ width: s * 0.11, color: light, cap: "round" })
      .moveTo(0, -s * 1.01)
      .lineTo(0, -s * 1.71)
      .stroke({ width: s * 0.04, color: 0xffffff, cap: "round" }),
  );
  view.addChild(stick, body);
  return { view, stick };
}

const goldenConcert: Scene = (set) => {
  const { view, w, h, u } = set;
  const lights = [0xff6fae, 0x4ff0d8, 0xffcf4d, 0x1fd4ff];
  const sky = stars(set, 60, 0.6, 0xffe9a8);
  // The moon is the biggest coin of all.
  const halo = glow(h * 0.52, 0xffcf4d, 0xffcf4d);
  const moonCoin = drawCoin(h * 0.27);
  view.addChild(halo, moonCoin);
  const beams = [0.06, 0.3, 0.7, 0.94].map((x, i) => {
    const g = new Graphics();
    for (const [half, alpha] of [
      [0.13, 0.1],
      [0.08, 0.13],
      [0.035, 0.2],
    ])
      g.poly([0, 0, -Math.sin(half) * h * 1.3, -h * 1.3, Math.sin(half) * h * 1.3, -h * 1.3]).fill({
        color: lights[i],
        alpha,
      });
    g.position.set(w * x, h * 0.86);
    return view.addChild(g);
  });
  const hillY = (x: number): number => h * 0.86 - Math.sin((x / w) * Math.PI) * h * 0.07;
  const hill = land(set, hillY, 0xd9962b, 0xfff0b8);
  // Coins all over the hill, brighter where the light reaches it.
  for (let i = 0; i < 150; i++) {
    const x = w * ((i * 0.61803) % 1);
    const deep = (i * 0.3819) % 1;
    hill
      .ellipse(x, hillY(x) + (8 + deep * 190) * u, 17 * u, 7.5 * u)
      .fill(deep < 0.4 ? 0xffdf7d : 0xf2b63c)
      .stroke({ width: 2 * u, color: 0xa56a14 });
  }
  view.addChild(hill);
  const rain = drift(set, 34, (i) => drawCoin((7 + (i % 4) * 2.5) * u), { vy: 0.11, sway: 12 * u, spin: 0.7 });
  const crowd = [0, 1].map((row) => {
    const line = new Container();
    const size = (62 + row * 26) * u;
    const count = Math.ceil(w / (size * 1.35)) + 1;
    const fans = Array.from({ length: count }, (_, i) => {
      const one = fan(size * (0.9 + ((i * 37) % 5) * 0.05), row ? 0x1a1530 : 0x3a2a4d, lights[(i * 3 + row) % 4]);
      one.view.position.set((i - row * 0.5) * size * 1.35, h * (0.96 + row * 0.05));
      line.addChild(one.view);
      return { ...one, y: one.view.y, late: (i % 3) * 0.12 };
    });
    view.addChild(line);
    return { line, fans, size };
  });
  return together(
    sky,
    rain,
    rising(hill, h * 0.35),
    ...crowd.map(({ line }, i) => rising(line, h * 0.4, 1800, 700 + i * 300)),
    (ms) => {
      const up = easeOut(ms / 3600);
      moonCoin.position.set(w / 2, h * (1.1 - 0.72 * up));
      moonCoin.rotation = Math.sin(ms / 1700) * 0.05;
      halo.position.copyFrom(moonCoin.position);
      halo.alpha = 0.75 + 0.2 * Math.sin(ms / 640);
      beams.forEach((beam, i) => {
        beam.rotation = Math.sin(ms / 1300 + i * 1.7) * 0.42;
        beam.alpha = part(ms, 1200 + i * 200, 2200 + i * 200);
      });
      // Everybody on the same beat, more or less.
      const beat = (ms / 520) * Math.PI;
      for (const { fans, size } of crowd)
        for (const { view: one, stick, y, late } of fans) {
          stick.rotation = 0.12 + Math.sin(beat - late) * 0.5;
          one.y = y - Math.abs(Math.sin(beat - late)) * size * 0.13;
        }
    },
  );
};

// --- Xaks: a banquet at sea ------------------------------------------------------

/** A golden moon, a dark sea and every ship he ever made friends with, all lit up. */
const banquetAtSea: Scene = (set) => {
  const { view, w, h, u } = set;
  const sky = stars(set, 80, 0.55, 0xffe9d0);
  const lune = view.addChild(moon(h * 0.2, 0xffe2a0, 0xe8b96a));
  const horizon = h * 0.7;
  /** One row of sea: it rolls sideways, so it's painted once and only moved. */
  const row = (y: number, high: number, length: number, color: number, rim: number): Graphics => {
    const g = new Graphics();
    const crest = (): void => {
      for (let x = -length; x <= w + length; x += length / 14) {
        const at = y + Math.sin((x / length) * TAU) * high;
        if (x === -length) g.moveTo(x, at);
        else g.lineTo(x, at);
      }
    };
    crest();
    g.lineTo(w + length, h * 1.3)
      .lineTo(-length, h * 1.3)
      .closePath()
      .fill(color);
    crest();
    return g.stroke({ width: 3 * u, color: rim, alpha: 0.7 });
  };
  const back = view.addChild(row(horizon, 5 * u, 260 * u, 0x173a63, 0xffdf9e));
  // The moon's road on the water.
  const glints = Array.from({ length: 16 }, (_, i) => {
    const k = i / 15;
    const half = (40 + k * 130) * u * randomBetween(0.5, 1);
    const g = new Graphics().roundRect(-half, 0, half * 2, (3 + k * 4) * u, 3).fill({ color: 0xffe2a0, alpha: 0.75 });
    g.position.set(w / 2 + randomBetween(-40, 40) * u, horizon + (12 + k * 210) * u);
    return { g: view.addChild(g), phase: randomBetween(0, TAU) };
  });
  const middle = new Graphics();
  const fleet = (
    [
      [0.1, 0.735, 0.95, 1],
      [0.27, 0.72, 0.66, 1],
      [0.76, 0.722, 0.7, -1],
      [0.92, 0.745, 1.05, -1],
      [0.18, 0.88, 1.9, 1],
      [0.84, 0.885, 2, -1],
    ] as const
  ).map(([x, y, size, way], i) => {
    if (i === 4) view.addChild(middle);
    const { back: rig, front: hull, flag } = drawShip();
    const ship = new Container({ children: [rig, hull] });
    ship.scale.set(size * way * u, size * u);
    // Lanterns from the mast to both ends of the ship.
    const lanterns = [-1, 1].flatMap((side) =>
      [0.3, 0.6, 0.9].map((t, n) => {
        const one = drawLantern([0xffc65c, 0xff8a6b, 0x9fe0ff][(n + i) % 3]);
        one.position.set(-6 + side * (56 + n * 13), -152 + t * 92);
        ship.addChild(one);
        return one;
      }),
    );
    return { ship: view.addChild(ship), flag, lanterns, x: w * x, y: h * y, size, way, i };
  });
  middle.addChild(row(h * 0.79, 9 * u, 340 * u, 0x12304f, 0x7fc4ea));
  const front = view.addChild(row(h * 0.915, 13 * u, 420 * u, 0x0b213a, 0x5fa9d6));
  const sparks = drift(
    set,
    40,
    (i) => new Graphics().circle(0, 0, randomBetween(2, 4) * u).fill([0xffc65c, 0xff8a6b, 0xffe9d0][i % 3]),
    { vy: -0.03, sway: 16 * u, blink: true, top: 0.15 },
  );
  return together(
    sky,
    sparks,
    rising(front, h * 0.3),
    rising(middle, h * 0.3, 2400, 200),
    rising(back, h * 0.4),
    (ms) => {
      const up = easeOut(ms / 3600);
      lune.position.set(w / 2, h * (0.95 - 0.55 * up));
      back.x = Math.sin(ms / 2600) * 26 * u;
      middle.x = Math.sin(ms / 2100 + 2) * 34 * u;
      front.x = Math.sin(ms / 1700 + 4) * 42 * u;
      for (const { g, phase } of glints) {
        g.alpha = part(ms, 1800, 3400) * (0.55 + 0.45 * Math.sin(ms / 420 + phase));
        g.scale.x = 0.8 + 0.25 * Math.sin(ms / 600 + phase);
      }
      for (const one of fleet) {
        const sail = easeOut((ms - 500 - one.i * 260) / 3800);
        const beat = ms / 760 + one.i * 1.3;
        one.ship.position.set(one.x - one.way * (1 - sail) * w * 0.45, one.y + Math.sin(beat) * 5 * one.size * u);
        one.ship.rotation = Math.sin(beat - 0.7) * 0.03;
        flyFlag(one.flag, ms + one.i * 300);
        one.lanterns.forEach((lantern, n) => (lantern.rotation = Math.sin(beat * 1.4 + n) * 0.22));
      }
    },
  );
};

// --- Burg: the city he guards, and the signal it lights for him ------------------------------------------------------

const burgerSignal: Scene = (set) => {
  const { view, w, h, u } = set;
  const sky = stars(set, 80, 0.6);
  // To one side: the middle of the sky is for his giant self and his crown.
  const at = { x: w * 0.2, y: h * 0.3 };
  const r = 150 * u;
  const beams = [0.04, 0.42].map((x) => {
    const from = { x: w * x, y: h * 0.9 };
    const beam = view.addChild(
      new Graphics()
        .poly([
          from.x - 14 * u,
          from.y,
          at.x - r * 0.8,
          at.y - r * 0.2,
          at.x + r * 0.8,
          at.y + r * 0.2,
          from.x + 14 * u,
          from.y,
        ])
        .fill({ color: 0xffe9a8, alpha: 0.13 }),
    );
    return beam;
  });
  const light = view.addChild(new Container());
  light.position.set(at.x, at.y);
  light.addChild(
    new Graphics()
      .circle(0, 0, r * 1.25)
      .fill({ color: 0xffd36b, alpha: 0.14 })
      .circle(0, 0, r)
      .fill(0xffe9a8)
      .stroke({ width: 5 * u, color: 0xffc94d }),
  );
  const size = r * 1.25;
  const burger = light.addChild(drawBigBurger(size));
  burger.y = (LAYERS.reduce((sum, layer) => sum + LAYER_HEIGHT[layer], 0) * size) / 2;
  const far = view.addChild(skyline(set, 0x2a3260, 0xffd98a, 0.42));
  const near = view.addChild(skyline(set, 0x161c3d, 0xffc94d, 0.24));
  return together(sky, rising(far, h * 0.5), rising(near, h * 0.35, 2000, 300), (ms) => {
    // The lamps warm up, flicker, and there it is.
    const on = part(ms, 1500, 2300);
    const flicker = on > 0 && on < 1 ? 0.55 + 0.45 * Math.sin(ms / 28) : 1;
    beams.forEach((beam, i) => (beam.alpha = on * flicker * (0.85 + 0.15 * Math.sin(ms / 500 + i))));
    light.alpha = on * flicker;
    light.scale.set(0.8 + 0.2 * overshoot(on));
    light.rotation = Math.sin(ms / 1700) * 0.04;
  });
};

export const SCENES: Record<string, Scene> = {
  droplet: ocean,
  mochi: cherryNight,
  cloud: seaOfClouds,
  elf: flowersOfLight,
  mage: explosionNight,
  frog: moonPond,
  penguin: familyOnIce,
  slime: harvestFestival,
  ghost: lanternFestival,
  rock: crystalMountain,
  spider: webOfStars,
  fox: foxesOfLight,
  reindeer: pinkSnow,
  knight: dawnOfSwords,
  bunny: goldenConcert,
  zombie: pumpkinNight,
  pirate: banquetAtSea,
  guardian: burgerSignal,
};
