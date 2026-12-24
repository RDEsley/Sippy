/**
 * The scenery of Lumi's flower field: a soft morning over far mountains, hills
 * striped with flowers, and the statue of an old friend.
 */
import { Container, FillGradient, Graphics } from "pixi.js";

import { pick, randomBetween } from "../shared/math";
import { TAU } from "./showKit";

export const BLUES = [0x5f8dff, 0x7fa8ff, 0x9cc4ff, 0x6f7bf2] as const;

const fade = (stops: readonly [number, string][]): FillGradient =>
  new FillGradient({
    type: "linear",
    start: { x: 0, y: 0 },
    end: { x: 0, y: 1 },
    textureSpace: "local",
    colorStops: stops.map(([offset, color]) => ({ offset, color })),
  });

const halo = (color: string, clear: string): FillGradient =>
  new FillGradient({
    type: "radial",
    center: { x: 0.5, y: 0.5 },
    innerRadius: 0,
    outerCenter: { x: 0.5, y: 0.5 },
    outerRadius: 0.5,
    textureSpace: "local",
    colorStops: [
      { offset: 0, color },
      { offset: 1, color: clear },
    ],
  });

// --- The view -----------------------------------------------------------------------

export interface Scenery {
  view: Container;
  /** 0: nothing there; 1: all of it. The light comes first and the land rises into it. */
  grow(k: number): void;
  /** Clouds drift and the light breathes. */
  drift(clock: number): void;
}

/** Everything behind the flowers, `width` wide, its floor on y = 0. The sun is at `sunX`. */
export function scenery(width: number, u: number, sunX: number): Scenery {
  const view = new Container();
  const sky = new Container();
  const land = new Container();
  const mask = new Graphics().rect(0, -330 * u, width, 334 * u).fill(0xffffff);
  view.addChild(sky, land, mask);
  view.mask = mask;

  // Light only near the horizon: it melts into the desktop above it.
  const glow = new Graphics().rect(0, -320 * u, width, 324 * u).fill(
    fade([
      [0, "rgba(150,178,245,0)"],
      [0.3, "rgba(168,190,250,0.38)"],
      [0.56, "rgba(224,208,250,0.82)"],
      [0.74, "rgba(255,222,214,0.96)"],
      [1, "rgba(255,238,205,1)"],
    ]),
  );
  const sun = new Graphics()
    .circle(0, 0, 172 * u)
    .fill(halo("rgba(255,240,200,0.95)", "rgba(255,226,190,0)"))
    .circle(0, 0, 25 * u)
    .fill(0xfffbea);
  sun.position.set(sunX, -146 * u);
  const rays = new Graphics();
  // Measured from the sun itself, so every ray fades out before it ends.
  const beam = new FillGradient({
    type: "radial",
    center: { x: 0, y: 0 },
    innerRadius: 0,
    outerCenter: { x: 0, y: 0 },
    outerRadius: 172 * u,
    textureSpace: "global",
    colorStops: [
      { offset: 0, color: "rgba(255,247,215,0.42)" },
      { offset: 0.5, color: "rgba(255,247,215,0.2)" },
      { offset: 1, color: "rgba(255,247,215,0)" },
    ],
  });
  for (let i = 0; i < 11; i++) {
    const a = -Math.PI + ((i + 0.5) / 11) * Math.PI;
    const half = 0.035 + (i % 3) * 0.014;
    const reach = (185 + (i % 4) * 26) * u;
    rays
      .poly([
        0,
        0,
        Math.cos(a - half) * reach,
        Math.sin(a - half) * reach,
        Math.cos(a + half) * reach,
        Math.sin(a + half) * reach,
      ])
      .fill(beam);
  }
  rays.position.copyFrom(sun.position);
  const clouds: { cloud: Graphics; x: number; speed: number }[] = [];
  const count = Math.max(4, Math.round(width / (300 * u)));
  for (let i = 0; i < count; i++) {
    const cloud = driftingCloud(randomBetween(0.75, 1.3) * u);
    let x = ((i + randomBetween(0.2, 0.8)) / count) * width;
    // None of them in front of the sun.
    if (Math.abs(x - sunX) < 130 * u) x = sunX + (x < sunX ? -130 : 130) * u;
    cloud.position.set(x, -randomBetween(172, 226) * u);
    clouds.push({ cloud, x, speed: randomBetween(1.6, 3.4) * u });
  }
  sky.addChild(glow, rays, sun, ...clouds.map(({ cloud }) => cloud));

  land.addChild(
    mountains(width, u, 118, 62, 330, 0xb9b8e6, 0xd9d3f5, 0.4),
    mountains(width, u, 98, 48, 236, 0x9aa6dc, 0xc4c9f2, 2.1),
    hill(width, u, { base: 92, wave: 9, turns: 2.1, phase: 0.6, top: "#b4dcc6", foot: "#9fd0b4", rows: 3, dot: 1.3 }),
    farTown(sunX + (sunX < width / 2 ? 1 : -1) * 205 * u, -94 * u, u),
    hill(width, u, { base: 70, wave: 12, turns: 1.5, phase: 2.7, top: "#9ad3a4", foot: "#7cbf8d", rows: 4, dot: 1.9 }),
    loneTree(sunX + (sunX < width / 2 ? 1 : -1) * 470 * u, -66 * u, u),
    hill(width, u, { base: 46, wave: 8, turns: 2.6, phase: 4.4, top: "#83c98d", foot: "#4f9f6c", rows: 5, dot: 2.8 }),
  );

  return {
    view,
    grow(k) {
      sky.alpha = Math.min(1, k * 1.4);
      land.scale.y = Math.max(0.001, k);
      land.alpha = Math.min(1, k * 2);
    },
    drift(clock) {
      for (const { cloud, x, speed } of clouds) cloud.x = x + (clock / 1000) * speed;
      rays.rotation = Math.sin(clock / 3800) * 0.05;
      rays.alpha = 0.8 + Math.sin(clock / 1300) * 0.2;
    },
  };
}

function driftingCloud(s: number): Graphics {
  const puffs = [
    [-46, 0, 13],
    [-25, -8, 18],
    [2, -15, 24],
    [29, -7, 18],
    [50, 1, 11],
  ] as const;
  const g = new Graphics();
  // Pink underneath, white where the light lands.
  for (const [x, y, r] of puffs) g.circle(x * s, (y + 3) * s, r * s);
  g.roundRect(-58 * s, -2 * s, 118 * s, 15 * s, 7 * s).fill(0xf3cfe0);
  for (const [x, y, r] of puffs) g.circle(x * s, (y - 1) * s, r * 0.93 * s);
  g.roundRect(-56 * s, -4 * s, 114 * s, 12 * s, 6 * s).fill(0xffffff);
  return g;
}

/** A range of peaks: one side in the light, the other in the shade, snow on top. */
function mountains(
  width: number,
  u: number,
  base: number,
  height: number,
  step: number,
  color: number,
  lit: number,
  phase: number,
): Graphics {
  const g = new Graphics();
  const gap = step * u;
  g.rect(0, -(base - 24) * u, width, (base - 20) * u).fill(color);
  for (let i = -1; i * gap < width + gap; i++) {
    const x = (i + 0.5 + 0.22 * Math.sin(i * 2.3 + phase)) * gap;
    const h = height * (0.72 + 0.42 * Math.abs(Math.sin(i * 1.7 + phase))) * u;
    const foot = -(base - 26) * u;
    const top = -(base - 26) * u - h * 1.2;
    const half = gap * 0.74;
    g.moveTo(x - half, foot)
      .lineTo(x - half * 0.52, foot + (top - foot) * 0.42)
      .lineTo(x - half * 0.4, foot + (top - foot) * 0.46)
      .lineTo(x, top)
      .lineTo(x + half * 0.34, foot + (top - foot) * 0.6)
      .lineTo(x + half * 0.46, foot + (top - foot) * 0.55)
      .lineTo(x + half, foot)
      .closePath()
      .fill(color);
    g.moveTo(x, top)
      .lineTo(x - half * 0.4, foot + (top - foot) * 0.46)
      .lineTo(x - half * 0.52, foot + (top - foot) * 0.42)
      .lineTo(x - half, foot)
      .lineTo(x - half * 0.24, foot)
      .lineTo(x - half * 0.1, foot + (top - foot) * 0.4)
      .lineTo(x + half * 0.05, foot + (top - foot) * 0.62)
      .closePath()
      .fill({ color: lit, alpha: 0.75 });
    const d = (k: number, side: number): [number, number] => [
      x + side * half * k,
      foot + (top - foot) * (1 - k * 1.28),
    ];
    g.moveTo(x, top)
      .lineTo(...d(0.17, -1))
      .lineTo(x - half * 0.08, foot + (top - foot) * 0.83)
      .lineTo(x - half * 0.02, foot + (top - foot) * 0.75)
      .lineTo(x + half * 0.05, foot + (top - foot) * 0.85)
      .lineTo(x + half * 0.13, foot + (top - foot) * 0.84)
      .closePath()
      .fill({ color: 0xffffff, alpha: 0.92 });
  }
  return g;
}

interface Hill {
  base: number;
  wave: number;
  turns: number;
  phase: number;
  top: string;
  foot: string;
  /** Ribbons of flowers following its shape, and how big their flowers look from here. */
  rows: number;
  dot: number;
}

function hill(width: number, u: number, { base, wave, turns, phase, top, foot, rows, dot }: Hill): Container {
  const box = new Container();
  const edge = (x: number): number => {
    const k = x / width;
    return (
      -(
        base +
        wave * Math.sin(k * TAU * turns * 0.5 + phase) +
        wave * 0.35 * Math.sin(k * TAU * turns * 1.7 + phase * 2)
      ) * u
    );
  };
  const body = new Graphics().moveTo(0, 6);
  for (let x = 0; x < width; x += 18) body.lineTo(x, edge(x));
  body
    .lineTo(width, edge(width))
    .lineTo(width, 6)
    .closePath()
    .fill(
      fade([
        [0, top],
        [1, foot],
      ]),
    );
  // The sun catches the crest.
  body.moveTo(0, edge(0));
  for (let x = 18; x < width + 18; x += 18) body.lineTo(x, edge(x));
  body.stroke({ width: 2.2 * u, color: 0xf4ffdc, alpha: 0.7 });
  const flowers = new Graphics();
  for (let row = 0; row < rows; row++) {
    const depth = (row + 0.7) / (rows + 0.4);
    const size = dot * (0.7 + depth * 0.7) * u;
    // A ribbon is one color of flower, thicker here and thinner there.
    const color = row % 3 === 1 ? 0xffffff : BLUES[(row + rows) % BLUES.length];
    for (let x = randomBetween(0, 5); x < width; x += size * randomBetween(1.5, 3.4)) {
      if (Math.sin(x / (120 * u) + row * 1.9 + phase) < -0.5) continue;
      const y = edge(x) * (1 - depth * 0.62) + randomBetween(-2.4, 2.4) * dot * u;
      flowers
        .circle(x, y, size * randomBetween(0.7, 1.15))
        .fill({ color: Math.random() < 0.16 ? 0xe6dcff : color, alpha: 0.9 });
    }
  }
  box.addChild(body, flowers);
  return box;
}

/** A small town far away, with a bell tower: one of the many they stopped by. */
function farTown(x: number, y: number, u: number): Graphics {
  const g = new Graphics();
  const house = (hx: number, w: number, h: number, wall: number, roof: number): void => {
    g.rect(hx - w / 2, -h, w, h + 6).fill(wall);
    g.poly([hx - w / 2 - 1.6, -h, hx, -h - w * 0.62, hx + w / 2 + 1.6, -h]).fill(roof);
    g.rect(hx - 1.2, -h * 0.62, 2.4, 3).fill(0xffe6a3);
  };
  house(-34, 13, 8, 0xf4ead9, 0xb98aa6);
  house(-20, 11, 11, 0xeadfce, 0x9f86b8);
  house(20, 13, 9, 0xf4ead9, 0xb98aa6);
  house(35, 11, 7, 0xeadfce, 0x9f86b8);
  g.rect(-5, -27, 10, 32).fill(0xf7efe0).rect(1, -27, 4, 32).fill(0xd9cdd2);
  g.poly([-7, -27, 0, -45, 7, -27]).fill(0x8379b4);
  g.circle(0, -21, 2.3).fill(0xffe6a3);
  house(7, 12, 12, 0xfaf1e2, 0xc792a8);
  g.position.set(x, y);
  g.scale.set(u);
  return g;
}

/** The tree on the hill where they once had lunch. */
function loneTree(x: number, y: number, u: number): Graphics {
  const g = new Graphics()
    .moveTo(-4, 6)
    .quadraticCurveTo(-1, -14, -7, -30)
    .lineTo(-3, -31)
    .lineTo(1, -20)
    .lineTo(8, -32)
    .lineTo(11, -30)
    .quadraticCurveTo(3, -14, 6, 6)
    .closePath()
    .fill(0x7a5b58);
  const leaves = [
    [-19, -36, 14],
    [18, -37, 14],
    [0, -34, 15],
    [-10, -50, 15],
    [11, -51, 15],
    [0, -61, 12],
  ] as const;
  for (const [lx, ly, r] of leaves) g.circle(lx, ly, r).fill(0x5aa379);
  for (const [lx, ly, r] of leaves) g.circle(lx - r * 0.2, ly - r * 0.26, r * 0.74).fill(0x79c08c);
  for (const [lx, ly, r] of leaves)
    g.circle(lx - r * 0.36, ly - r * 0.46, r * 0.36).fill({ color: 0xc4ecb0, alpha: 0.9 });
  g.position.set(x, y);
  g.scale.set(u);
  return g;
}

// --- The statue ---------------------------------------------------------------------

const LIT = 0xeef0f6;
const STONE = 0xced4e0;
const SHADE = 0xa3acc0;
const DEEP = 0x7d879f;
const INK = 0x566079;

export interface Statue {
  view: Container;
  crown: Graphics;
}

/** An old stone hero, striking the pose he'd have picked himself. Only she still comes to see him. */
export function heroStatue(): Statue {
  const line = { width: 2, color: INK, join: "round", cap: "round" } as const;
  const thin = { width: 1.2, color: INK, alpha: 0.6, join: "round", cap: "round" } as const;
  const view = new Container();

  // A mound of grass for it to stand on.
  const base = new Graphics().ellipse(0, 2, 88, 11).fill(0x4f9f6c).ellipse(-6, -1, 78, 10).fill(0x74bf84);
  // Two worn steps, a block and its cornice: light from the left, shade on the right.
  const slab = (half: number, top: number, bottom: number, r: number): void => {
    base
      .roundRect(-half, top, half * 2, bottom - top, r)
      .fill(STONE)
      .roundRect(half * 0.42, top, half * 0.58, bottom - top, r)
      .fill(SHADE)
      .roundRect(-half, top, half * 2, Math.min(3.4, (bottom - top) * 0.4), r)
      .fill(LIT)
      .roundRect(-half, top, half * 2, bottom - top, r)
      .stroke(line);
  };
  slab(56, -10, 4, 3);
  slab(47, -20, -10, 2.5);
  slab(35, -58, -20, 1.5);
  slab(41, -66, -57, 2.5);
  // A carved panel: a sword between two branches. The name wore off long ago.
  base
    .roundRect(-23, -52, 46, 27, 3)
    .fill(DEEP)
    .roundRect(-21.6, -50.4, 44.6, 25.4, 2.4)
    .fill(0xbcc4d3)
    .poly([-1.4, -46, 1.4, -46, 1.4, -33, 0, -30, -1.4, -33])
    .fill(DEEP)
    .roundRect(-5, -45, 10, 2, 1)
    .fill(DEEP);
  for (const side of [-1, 1]) {
    base
      .moveTo(side * 5, -30)
      .quadraticCurveTo(side * 16, -33, side * 14, -46)
      .stroke({ width: 1.2, color: DEEP });
    for (let i = 0; i < 4; i++) base.ellipse(side * (10.6 + i * 1.5), -32.4 - i * 3.9, 2.5, 1.3).fill(DEEP);
  }

  const hero = new Graphics();
  // The cape, caught by a wind that stopped eighty years ago.
  hero
    .moveTo(-17, -151)
    .bezierCurveTo(-26, -128, -25, -100, -30, -76)
    .quadraticCurveTo(-18, -70, -6, -76)
    .lineTo(14, -75)
    .bezierCurveTo(28, -68, 38, -80, 52, -73)
    .bezierCurveTo(60, -69, 66, -76, 70, -84)
    .bezierCurveTo(50, -92, 40, -122, 18, -151)
    .closePath()
    .fill(SHADE)
    .stroke(line)
    .moveTo(20, -144)
    .bezierCurveTo(34, -112, 46, -90, 69, -84)
    .bezierCurveTo(62, -78, 57, -74, 52, -74)
    .bezierCurveTo(36, -90, 28, -116, 20, -144)
    .fill(STONE)
    .moveTo(17, -126)
    .bezierCurveTo(22, -104, 28, -86, 37, -77)
    .moveTo(-20, -122)
    .bezierCurveTo(-21, -102, -22, -88, -24, -76)
    .moveTo(14, -104)
    .bezierCurveTo(15, -92, 18, -82, 20, -76)
    .stroke(thin);
  // Legs, planted well apart, in tall boots.
  const leg = (hip: number, foot: number, dark: boolean): void => {
    hero
      .moveTo(hip - 6, -110)
      .lineTo(foot - 6, -84)
      .lineTo(foot - 5, -72)
      .quadraticCurveTo(foot - 11, -71, foot - 10, -66)
      .lineTo(foot + 6, -66)
      .lineTo(foot + 5.6, -84)
      .lineTo(hip + 6, -110)
      .closePath()
      .fill(dark ? 0xb7bfcf : STONE)
      .moveTo(hip + 1.6, -110)
      .lineTo(foot + 1.4, -84)
      .lineTo(foot + 2, -66)
      .lineTo(foot + 6, -66)
      .lineTo(foot + 5.6, -84)
      .lineTo(hip + 6, -110)
      .closePath()
      .fill(dark ? DEEP : SHADE)
      .moveTo(hip - 6, -110)
      .lineTo(foot - 6, -84)
      .lineTo(foot - 5, -72)
      .quadraticCurveTo(foot - 11, -71, foot - 10, -66)
      .lineTo(foot + 6, -66)
      .lineTo(foot + 5.6, -84)
      .lineTo(hip + 6, -110)
      .stroke(line)
      .poly([foot - 7.4, -88, foot + 7, -88, foot + 6.4, -82.5, foot - 6.8, -82.5])
      .fill(dark ? STONE : LIT)
      .stroke({ ...line, width: 1.6 });
  };
  leg(7, 15, true);
  leg(-6, -11, false);
  // The coat: split at the front, with a hem.
  hero
    .moveTo(-12, -123)
    .bezierCurveTo(-16, -114, -20, -106, -21, -98)
    .quadraticCurveTo(-11, -94, -2, -98)
    .lineTo(0, -108)
    .lineTo(3, -98)
    .quadraticCurveTo(12, -94, 22, -99)
    .bezierCurveTo(20, -108, 16, -116, 12, -123)
    .closePath()
    .fill(STONE)
    .moveTo(4, -122)
    .lineTo(9, -96.4)
    .quadraticCurveTo(16, -96, 22, -99)
    .bezierCurveTo(20, -108, 16, -116, 12, -123)
    .closePath()
    .fill(SHADE)
    .moveTo(-12, -123)
    .bezierCurveTo(-16, -114, -20, -106, -21, -98)
    .quadraticCurveTo(-11, -94, -2, -98)
    .lineTo(0, -108)
    .lineTo(3, -98)
    .quadraticCurveTo(12, -94, 22, -99)
    .bezierCurveTo(20, -108, 16, -116, 12, -123)
    .stroke(line)
    .moveTo(-20, -101.6)
    .quadraticCurveTo(-11, -97.6, -2.4, -101)
    .moveTo(3.6, -101)
    .quadraticCurveTo(12, -97.6, 21, -102)
    .moveTo(-9, -120)
    .lineTo(-12, -103)
    .stroke(thin);
  // The far arm, its fist on his hip.
  const arm = (): Graphics =>
    hero
      .moveTo(14, -150)
      .quadraticCurveTo(24, -152, 27, -144)
      .lineTo(37, -131)
      .quadraticCurveTo(39, -127, 35, -125)
      .lineTo(18, -117)
      .lineTo(13, -122)
      .lineTo(25, -131)
      .lineTo(15, -138)
      .closePath();
  arm().fill(SHADE);
  arm().stroke(line);
  hero
    .moveTo(23, -120)
    .lineTo(19, -127)
    .stroke({ ...line, width: 1.5 });
  hero
    .circle(15, -119.6, 4.6)
    .fill(STONE)
    .stroke({ ...line, width: 1.7 });
  // The chest, with a breastplate and a belt.
  const chest = (): Graphics =>
    hero
      .moveTo(-17, -151)
      .quadraticCurveTo(0, -156, 17, -151)
      .bezierCurveTo(18, -140, 14, -130, 12.6, -121)
      .lineTo(-12.6, -121)
      .bezierCurveTo(-14, -130, -18, -140, -17, -151)
      .closePath();
  chest().fill(STONE);
  hero
    .moveTo(6, -153)
    .quadraticCurveTo(12, -153, 17, -151)
    .bezierCurveTo(18, -140, 14, -130, 12.6, -121)
    .lineTo(4, -121)
    .quadraticCurveTo(10, -136, 6, -153)
    .fill(SHADE)
    .moveTo(-14, -147)
    .quadraticCurveTo(-8, -150, -3, -148)
    .quadraticCurveTo(-5, -139, -11, -136)
    .quadraticCurveTo(-14, -141, -14, -147)
    .fill(LIT);
  chest().stroke(line);
  hero
    .moveTo(0, -150)
    .lineTo(0, -126)
    .moveTo(-14, -138)
    .quadraticCurveTo(-7, -131, 0, -134)
    .quadraticCurveTo(7, -131, 14, -138)
    .stroke(thin)
    .roundRect(-13.6, -125.6, 27.2, 5.6, 1.6)
    .fill(DEEP)
    .stroke({ ...line, width: 1.6 })
    .roundRect(-3.6, -126.4, 7.2, 7.2, 1.4)
    .fill(LIT)
    .stroke({ ...line, width: 1.5 });
  // The sword, point down, and the hand resting on it.
  hero
    .poly([-34.4, -112, -28.6, -112, -29.2, -71, -31.5, -66.4, -33.8, -71])
    .fill(LIT)
    .poly([-31.5, -112, -28.6, -112, -29.2, -71, -31.5, -66.4])
    .fill(SHADE)
    .poly([-34.4, -112, -28.6, -112, -29.2, -71, -31.5, -66.4, -33.8, -71])
    .stroke({ ...line, width: 1.7 })
    .moveTo(-42, -115.6)
    .quadraticCurveTo(-31.5, -110, -21, -115.6)
    .lineTo(-22, -111)
    .quadraticCurveTo(-31.5, -106.4, -41, -111)
    .closePath()
    .fill(STONE)
    .stroke({ ...line, width: 1.7 })
    .roundRect(-33.6, -126, 4.2, 14, 1.6)
    .fill(DEEP)
    .stroke({ ...line, width: 1.5 });
  const near = (): Graphics =>
    hero
      .moveTo(-14, -150.6)
      .quadraticCurveTo(-24, -152, -26.6, -144)
      .bezierCurveTo(-31, -137, -36, -132, -36, -127)
      .lineTo(-29, -123)
      .bezierCurveTo(-26, -129, -20, -133, -15, -138)
      .closePath();
  near().fill(STONE);
  hero
    .moveTo(-15, -138)
    .bezierCurveTo(-20, -133, -26, -129, -29, -123)
    .lineTo(-31.4, -124.4)
    .bezierCurveTo(-28, -132, -21, -137, -15, -143)
    .closePath()
    .fill(SHADE);
  near().stroke(line);
  hero
    .circle(-31.6, -124.4, 5)
    .fill(LIT)
    .stroke({ ...line, width: 1.7 })
    .moveTo(-34, -122.6)
    .lineTo(-29.4, -122.4)
    .stroke(thin);
  // Shoulder plates and the collar of the cape, with its clasp.
  for (const [x, tone, light] of [
    [-19.4, STONE, LIT],
    [19.4, SHADE, STONE],
  ] as const)
    hero
      .ellipse(x, -147.6, 9, 7)
      .fill(tone)
      .ellipse(x - 2.4, -149.8, 4.8, 3)
      .fill(light)
      .ellipse(x, -147.6, 9, 7)
      .stroke({ ...line, width: 1.8 });
  hero
    .moveTo(-15, -153)
    .quadraticCurveTo(0, -162, 15, -153)
    .quadraticCurveTo(9, -144.6, 0, -144)
    .quadraticCurveTo(-9, -144.6, -15, -153)
    .fill(0xbac2d1)
    .stroke({ ...line, width: 1.8 })
    .circle(0, -146.6, 3.4)
    .fill(LIT)
    .stroke({ ...line, width: 1.4 });

  // The head: hair swept to one side, and the smile he practised in front of a mirror.
  const head = new Graphics()
    .moveTo(-17, -178)
    .bezierCurveTo(-18, -165, -10, -156.6, 0, -155.6)
    .bezierCurveTo(10, -156.6, 18, -165, 17, -178)
    .bezierCurveTo(15, -194, -15, -194, -17, -178)
    .fill(LIT)
    .moveTo(9, -188)
    .bezierCurveTo(12, -176, 9, -163, 0, -155.6)
    .bezierCurveTo(10, -156.6, 18, -165, 17, -178)
    .bezierCurveTo(16, -184, 13, -187, 9, -188)
    .fill({ color: SHADE, alpha: 0.75 })
    .moveTo(-17, -178)
    .bezierCurveTo(-18, -165, -10, -156.6, 0, -155.6)
    .bezierCurveTo(10, -156.6, 18, -165, 17, -178)
    .stroke(line)
    // Eyes closed, brows up, very pleased with himself.
    .moveTo(-11.4, -171.4)
    .quadraticCurveTo(-7.6, -175, -3.8, -171.4)
    .moveTo(3.8, -171.4)
    .quadraticCurveTo(7.6, -175, 11.4, -171.4)
    .stroke({ width: 1.8, color: INK, cap: "round" })
    .moveTo(-4.6, -163.6)
    .quadraticCurveTo(0.6, -160, 5.4, -164.4)
    .stroke({ width: 1.7, color: INK, cap: "round" })
    .moveTo(-0.4, -168)
    .lineTo(0.8, -166.8)
    .stroke({ width: 1.3, color: INK, alpha: 0.6, cap: "round" });
  const hair = (): Graphics =>
    head
      .moveTo(-17.4, -167)
      .bezierCurveTo(-24, -178, -22, -192, -13, -197)
      .bezierCurveTo(-9, -204, 4, -205, 8, -200)
      .bezierCurveTo(18, -200, 24, -189, 21, -178)
      .quadraticCurveTo(20.6, -171, 17, -166)
      .quadraticCurveTo(17.6, -174, 13.6, -181)
      .quadraticCurveTo(11.6, -177.6, 8.4, -176)
      .quadraticCurveTo(9.4, -181, 6.6, -186)
      .quadraticCurveTo(0, -178, -10, -176.6)
      .quadraticCurveTo(-7, -180, -7, -184)
      .quadraticCurveTo(-14.6, -178, -17.4, -167)
      .closePath();
  hair().fill(STONE);
  head
    .moveTo(8, -200)
    .bezierCurveTo(18, -200, 24, -189, 21, -178)
    .quadraticCurveTo(20.6, -171, 17, -166)
    .quadraticCurveTo(17.6, -174, 13.6, -181)
    .quadraticCurveTo(16, -190, 8, -200)
    .fill(SHADE)
    .moveTo(-16, -186)
    .bezierCurveTo(-14, -194, -8, -198, -2, -199)
    .bezierCurveTo(-7, -194, -10, -190, -11, -184)
    .closePath()
    .fill(LIT);
  hair().stroke(line);
  head
    .moveTo(6.6, -186)
    .quadraticCurveTo(7, -193, 2, -199)
    .moveTo(-7, -184)
    .quadraticCurveTo(-5, -191, 0, -195)
    .stroke(thin);

  // Time: cracks, moss, and ivy that found its way up.
  const age = new Graphics()
    .moveTo(-30, -58)
    .lineTo(-26, -49)
    .lineTo(-29, -42)
    .moveTo(28, -22)
    .lineTo(25, -31)
    .lineTo(29, -37)
    .moveTo(-9, -143)
    .lineTo(-6, -138)
    .lineTo(-8, -133)
    .stroke({ width: 1.2, color: INK, alpha: 0.75, cap: "round", join: "round" });
  // Moss sits on the ledges and drips over them.
  for (const [x, y, w] of [
    [-44, -20, 13],
    [-34, -66, 15],
    [22, -66, 20],
    [47, -10, 14],
    [21, -154, 9],
  ]) {
    const bumps = Math.round(w / 3);
    for (let i = 0; i <= bumps; i++)
      age.circle(x - w / 2 + (i / bumps) * w, y + 0.8 + (i % 2) * 1.4, 2.6 - (i % 3) * 0.5);
    age.fill(0x5fa777);
    for (let i = 0; i < bumps; i++) age.circle(x - w / 2 + ((i + 0.3) / bumps) * w, y - 0.7, 1.5);
    age.fill(0x93d09a);
  }
  const vine = [
    [40, 2],
    [36, -12],
    [40, -24],
    [31, -36],
    [36, -48],
    [28, -60],
    [22, -72],
    [17, -86],
  ];
  age.moveTo(vine[0][0], vine[0][1]);
  for (let i = 1; i < vine.length; i++) {
    const [x, y] = vine[i];
    age.quadraticCurveTo(x + (i % 2 ? -5 : 5), y + 7, x, y);
  }
  age.stroke({ width: 2, color: 0x4a8f61, cap: "round" });
  vine.forEach(([x, y], i) => {
    const side = i % 2 ? -1 : 1;
    age
      .ellipse(x + side * 4.4, y + 1, 4.2, 2.9)
      .fill(0x5fae76)
      .ellipse(x - side * 3.4, y - 4, 3.6, 2.5)
      .fill(0x86cc8f);
    if (i % 2 && i < 7) blossom(age, x + side * 1.6, y - 1.4, 2.1);
  });
  // Someone left flowers on the steps, and not long ago.
  age.poly([-31, -8, -17, -21, -12, -13]).fill(0xfff6e6).stroke({ width: 1.2, color: 0xb9a98e, join: "round" });
  for (const [x, y] of [
    [-19, -23],
    [-12, -21],
    [-14, -15],
    [-8, -16],
    [-15, -27],
  ])
    blossom(age, x, y, 2.3);
  // And a small bird that isn't impressed by heroes.
  age
    .ellipse(24, -159, 6.4, 5)
    .fill(0x6f9bff)
    .poly([29, -160, 37, -163.6, 30, -156.6])
    .fill(0x4f74d8)
    .ellipse(22.4, -157, 3.8, 3)
    .fill(0xf5f8ff)
    .circle(19, -163.6, 4.2)
    .fill(0x6f9bff)
    .poly([15.2, -164.4, 11.6, -162.8, 15.4, -161.8])
    .fill(0xffb648)
    .circle(17.8, -164.4, 0.9)
    .fill(0x26304d);

  const crown = new Graphics();
  for (let i = 0; i < 9; i++) {
    const a = Math.PI + (i / 8) * Math.PI;
    const x = Math.cos(a) * 20;
    const y = -188 + Math.sin(a) * 8;
    crown.ellipse(x + 2.4, y + 3, 3.4, 1.8).fill(0x5fae76);
    blossom(crown, x, y, i % 2 ? 2.5 : 3.1);
  }
  view.addChild(base, hero, head, age, crown);
  return { view, crown };
}

/** A tiny blue flower. */
function blossom(g: Graphics, x: number, y: number, r: number): void {
  for (let k = 0; k < 5; k++) g.circle(x + Math.cos((k / 5) * TAU) * r, y + Math.sin((k / 5) * TAU) * r, r * 0.84);
  g.fill(pick(BLUES))
    .circle(x, y, r * 0.62)
    .fill(0xffdf7a);
}
