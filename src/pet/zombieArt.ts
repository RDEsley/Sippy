/**
 * Remi's drawings: a patchwork zombie boy, half dark and half striped, held
 * together by stitches. Every piece is drawn once, around the joint it turns
 * on, and zombieBody.ts moves them. The friends of his ultimate are the same
 * drawings in other colors.
 */
import { Container, Graphics } from "pixi.js";

import type { Expression } from "./Face";

type Spot = readonly [x: number, y: number];

const PI = Math.PI;
const ROUND = { join: "round", cap: "round" } as const;
const SIDES = [-1, 1] as const;

export interface ZombieColors {
  /** The face and one arm; the other half, sewn on, is a colder green. */
  skin: number;
  patch: number;
  /** The plain half of his hair. */
  dark: number;
  darkLine: number;
  darkShine: number;
  /** The striped half. */
  bright: number;
  stripe: number;
  brightLine: number;
  shirt: number;
  shirtShade: number;
  shirtLine: number;
  tie: number;
  tieLine: number;
}

export const REMI: ZombieColors = {
  skin: 0xc6e09a,
  patch: 0x8fc2a0,
  dark: 0x4b3050,
  darkLine: 0x2b1a30,
  darkShine: 0x6d4a73,
  bright: 0xf58a3c,
  stripe: 0xffd08a,
  brightLine: 0xa4481c,
  shirt: 0xf5ecd6,
  shirtShade: 0xd9cba9,
  shirtLine: 0x7d6c52,
  tie: 0xa63d73,
  tieLine: 0x5f1f42,
};

/** The gang: whoever else was sleeping down there. */
export const FRIENDS: readonly ZombieColors[] = [
  {
    skin: 0xb4d58c,
    patch: 0x7db08e,
    dark: 0x3c4a6b,
    darkLine: 0x1f2a44,
    darkShine: 0x5a6c96,
    bright: 0x7fb4dd,
    stripe: 0xc8e4f7,
    brightLine: 0x3a648c,
    shirt: 0xd8c7e8,
    shirtShade: 0xb29ccb,
    shirtLine: 0x5f4c78,
    tie: 0x3f6d8f,
    tieLine: 0x1f3e58,
  },
  {
    skin: 0xd4dfa0,
    patch: 0xa3bd86,
    dark: 0x7a3a2c,
    darkLine: 0x45190f,
    darkShine: 0xa05a48,
    bright: 0xd9574a,
    stripe: 0xf5a596,
    brightLine: 0x7e241b,
    shirt: 0xc9dfc0,
    shirtShade: 0x9fbd95,
    shirtLine: 0x4e6b48,
    tie: 0xc77a2a,
    tieLine: 0x6f3f0f,
  },
  {
    skin: 0xa9cfa6,
    patch: 0x6fa394,
    dark: 0xe9e4da,
    darkLine: 0x7b746a,
    darkShine: 0xffffff,
    bright: 0x3a3440,
    stripe: 0x5d5568,
    brightLine: 0x17131c,
    shirt: 0x565a78,
    shirtShade: 0x3e4159,
    shirtLine: 0x20223a,
    tie: 0x7fd08a,
    tieLine: 0x356b40,
  },
  {
    skin: 0xbfd9a8,
    patch: 0x86b7ae,
    dark: 0x3f6b4a,
    darkLine: 0x1d3a26,
    darkShine: 0x5f946c,
    bright: 0xf0c64a,
    stripe: 0xfff0b0,
    brightLine: 0x95701a,
    shirt: 0xf0c9c0,
    shirtShade: 0xd29d92,
    shirtLine: 0x7b463d,
    tie: 0x5b4a9a,
    tieLine: 0x2f2460,
  },
];

const SKIN_LINE = 0x4f7350;
const THREAD = 0x3b4a35;
const SHORTS = 0x3a3048;
const SHORTS_LINE = 0x1a1424;
const SHOE = 0x5b4636;
const SHOE_LINE = 0x2b1d14;
const BONE = 0xfffaf0;
const EARTH = 0x7b5138;
const EARTH_LIGHT = 0x9a6b4a;
const EARTH_LINE = 0x3b2418;
const LASH = 0x36191b;
const LIP = 0x4a2030;
/** What earth throws up when somebody digs through it. */
export const EARTHS = [EARTH, EARTH_LIGHT, 0x5f3d29] as const;
export const EARTH_EDGE = EARTH_LINE;

/** Where the parts are joined, in the body's own coordinates. */
export const HIP = -24;
export const NECK = -53;
export const SHOULDER = { x: 8.6, y: -49.5 } as const;
export const SLEEVE = 12.5;
const SIDE_SLEEVE = 11.5;
/** Thigh and shin in profile are as long as each other. */
export const BONE_LENGTH = 10;

// --- Shapes cut out of other shapes ------------------------------------------------

/** What a shape needs to draw itself, on the screen or as a list of points. */
type Pen = Pick<Graphics, "moveTo" | "lineTo" | "quadraticCurveTo" | "bezierCurveTo" | "closePath">;
type Shape = (pen: Pen) => unknown;

/** The outline of a shape as points. */
function pointsOf(shape: Shape): Spot[] {
  const points: Spot[] = [];
  let [x, y] = [0, 0];
  const go = (nx: number, ny: number): void => {
    [x, y] = [nx, ny];
    points.push([nx, ny]);
  };
  const curve = (steps: number, at: (t: number, u: number) => Spot): void => {
    for (const spot of Array.from({ length: steps }, (_, i) => at((i + 1) / steps, 1 - (i + 1) / steps))) go(...spot);
  };
  const pen = {
    moveTo: (nx: number, ny: number) => (go(nx, ny), pen),
    lineTo: (nx: number, ny: number) => (go(nx, ny), pen),
    quadraticCurveTo: (cx: number, cy: number, nx: number, ny: number) => {
      const [ox, oy] = [x, y];
      curve(8, (t, u) => [u * u * ox + 2 * u * t * cx + t * t * nx, u * u * oy + 2 * u * t * cy + t * t * ny]);
      return pen;
    },
    bezierCurveTo: (ax: number, ay: number, bx: number, by: number, nx: number, ny: number) => {
      const [ox, oy] = [x, y];
      const mix = (o: number, a: number, b: number, n: number, t: number, u: number): number =>
        u * u * u * o + 3 * u * u * t * a + 3 * u * t * t * b + t * t * t * n;
      curve(12, (t, u) => [mix(ox, ax, bx, nx, t, u), mix(oy, ay, by, ny, t, u)]);
      return pen;
    },
    closePath: () => pen,
  };
  shape(pen as unknown as Pen);
  return points;
}

/** The part of `subject` inside `window`, which can't have dents. */
function cut(subject: readonly Spot[], window: readonly Spot[]): Spot[] {
  const area = window.reduce((sum, [x, y], i) => {
    const [nx, ny] = window[(i + 1) % window.length];
    return sum + x * ny - nx * y;
  }, 0);
  const turn = Math.sign(area);
  let kept: Spot[] = [...subject];
  window.forEach(([ax, ay], i) => {
    const [bx, by] = window[(i + 1) % window.length];
    const inside = ([x, y]: Spot): number => turn * ((bx - ax) * (y - ay) - (by - ay) * (x - ax));
    const next: Spot[] = [];
    kept.forEach((to, j) => {
      const from = kept[(j + kept.length - 1) % kept.length];
      const [a, b] = [inside(from), inside(to)];
      if (a >= 0 !== b >= 0) {
        const t = a / (a - b);
        next.push([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]);
      }
      if (b >= 0) next.push(to);
    });
    kept = next;
  });
  return kept;
}

/** Adds a list of points to `g`, if there's anything to fill. */
const trace = (g: Graphics, points: readonly Spot[]): void => {
  if (points.length > 2) g.poly(points.flat());
};

type Bend = readonly [from: Spot, through: Spot, to: Spot];
const along = ([a, b, c]: Bend, t: number): Spot => {
  const u = 1 - t;
  return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]];
};
/** A curved stripe between two lines, in slices without dents. They overlap a little, so no seam shows. */
const slices = (top: Bend, bottom: Bend, count = 9): Spot[][] =>
  Array.from({ length: count }, (_, i) => {
    const [t, next] = [i / count, Math.min(1, (i + 1.06) / count)];
    return [along(top, t), along(top, next), along(bottom, next), along(bottom, t)];
  });

/** Little stitches along a line. */
function stitch(g: Graphics, points: readonly Spot[], width = 0.95, every = 3.1, length = 1.7): Graphics {
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  let next = every / 2;
  for (let i = 1; i < points.length; i++) {
    const [[ax, ay], [bx, by]] = [points[i - 1], points[i]];
    const size = Math.hypot(bx - ax, by - ay);
    const [nx, ny] = [(-(by - ay) / size) * length, ((bx - ax) / size) * length];
    for (; next < size; next += every) {
      const [x, y] = [ax + ((bx - ax) * next) / size, ay + ((by - ay) * next) / size];
      g.moveTo(x - nx, y - ny).lineTo(x + nx, y + ny);
    }
    next -= size;
  }
  return g.stroke({ width, color: THREAD, ...ROUND });
}
const curved = (bend: Bend, steps: number): Spot[] =>
  Array.from({ length: steps + 1 }, (_, i) => along(bend, i / steps));

function blend(from: number, to: number, t: number): number {
  const channel = (shift: number): number => {
    const [a, b] = [(from >> shift) & 255, (to >> shift) & 255];
    return Math.round(a + (b - a) * t) << shift;
  };
  return channel(16) | channel(8) | channel(0);
}

// --- From the front ----------------------------------------------------------------

const FACE: Shape = (pen) =>
  pen
    .moveTo(-24.4, -86)
    .bezierCurveTo(-25.4, -74, -23.4, -66, -16.6, -60.6)
    .bezierCurveTo(-9.6, -55.4, -4, -53.6, 0, -53.4)
    .bezierCurveTo(4, -53.6, 9.6, -55.4, 16.6, -60.6)
    .bezierCurveTo(23.4, -66, 25.4, -74, 24.4, -86)
    .bezierCurveTo(19, -104, -19, -104, -24.4, -86)
    .closePath();

/** The fringe and the sides, over the face. */
const CROWN: Shape = (pen) =>
  pen
    .moveTo(-2, -114)
    .bezierCurveTo(-20, -115, -31, -103, -31, -86)
    .quadraticCurveTo(-32, -78, -36, -72)
    .quadraticCurveTo(-31, -72, -29, -74.6)
    .quadraticCurveTo(-28.6, -69, -26, -63)
    .quadraticCurveTo(-22, -68, -21.4, -74)
    .quadraticCurveTo(-20.6, -81, -18.6, -87)
    .quadraticCurveTo(-17.4, -81, -14.6, -77.6)
    .quadraticCurveTo(-10.4, -82, -9, -89)
    .quadraticCurveTo(-7, -81, -2.4, -77)
    .quadraticCurveTo(1.6, -83, 2.4, -91)
    .quadraticCurveTo(4.6, -84, 10, -80.4)
    .quadraticCurveTo(13.6, -84, 14.6, -90)
    .quadraticCurveTo(19.6, -82, 21.4, -74)
    .quadraticCurveTo(22, -68, 26, -63)
    .quadraticCurveTo(28.6, -69, 29, -74.6)
    .quadraticCurveTo(31, -72, 36, -72)
    .quadraticCurveTo(32, -78, 31, -86)
    .quadraticCurveTo(33.4, -90, 37, -91)
    .quadraticCurveTo(32, -94, 29.6, -94)
    .bezierCurveTo(25, -107, 14, -114, -2, -114)
    .closePath();

/** The back of his hair, behind the neck. */
const MANE: Shape = (pen) =>
  pen
    .moveTo(0, -104)
    .bezierCurveTo(-26, -104, -28, -84, -27, -72)
    .quadraticCurveTo(-25, -65, -26.6, -59.6)
    .quadraticCurveTo(-22, -60, -19, -62)
    .quadraticCurveTo(-17, -57, -18, -53)
    .quadraticCurveTo(-13, -55, -10.6, -59)
    .lineTo(10.6, -59)
    .quadraticCurveTo(13, -55, 18, -53)
    .quadraticCurveTo(17, -57, 19, -62)
    .quadraticCurveTo(22, -60, 26.6, -59.6)
    .quadraticCurveTo(25, -65, 27, -72)
    .bezierCurveTo(28, -84, 26, -104, 0, -104)
    .closePath();

/** Where the two halves of his hair meet, from top to bottom. */
const PARTING: readonly Spot[] = [
  [1.5, -120],
  [0, -108],
  [3, -100],
  [1, -92],
  [3, -80],
  [3, -20],
];
const RIGHT_HALF = PARTING.slice(1).map(([x, y], i): Spot[] => {
  const [ax, ay] = PARTING[i];
  return [
    [ax, ay],
    [50, ay],
    [50, y + 0.2],
    [x, y + 0.2],
  ];
});

/** Hair in two halves: dark on one side, striped on the other. */
function drawHalves(shape: Shape, c: ZombieColors, shaded: boolean): Graphics {
  const g = new Graphics();
  shape(g);
  g.fill(shaded ? c.darkLine : c.dark);
  const outline = pointsOf(shape);
  const tone = (color: number): number => (shaded ? blend(color, c.brightLine, 0.42) : color);
  for (const half of RIGHT_HALF) trace(g, cut(outline, half));
  g.fill(tone(c.bright));
  for (let i = 0; i < 7; i++) {
    const y = -107 + i * 12.6;
    const top: Bend = [
      [-2, y],
      [20, y + 2],
      [44, y + 13],
    ];
    const bottom: Bend = [
      [-2, y + 5],
      [20, y + 7.4],
      [44, y + 19],
    ];
    for (const slice of slices(top, bottom))
      for (const half of RIGHT_HALF) {
        const window = cut(slice, half);
        if (window.length > 2) trace(g, cut(outline, window));
      }
  }
  g.fill(tone(c.stripe));
  shape(g);
  return g.stroke({ width: 1.3, color: c.darkLine, ...ROUND });
}

export const drawMane = (c: ZombieColors): Graphics => drawHalves(MANE, c, true);

/** Loose strands that stand up at the top; a hat flattens them. */
export function drawTuft(c: ZombieColors): Graphics {
  return new Graphics()
    .moveTo(-3, -112)
    .quadraticCurveTo(-7, -119, -13, -119.5)
    .quadraticCurveTo(-7, -122, 0, -113)
    .closePath()
    .fill(c.dark)
    .stroke({ width: 1.1, color: c.darkLine, ...ROUND })
    .moveTo(1, -112.6)
    .quadraticCurveTo(4, -121, 11, -122)
    .quadraticCurveTo(7, -117, 5, -112)
    .closePath()
    .moveTo(8, -111)
    .quadraticCurveTo(14, -117, 20, -115.6)
    .quadraticCurveTo(15, -112, 13, -108.6)
    .closePath()
    .fill(c.bright)
    .stroke({ width: 1.1, color: c.brightLine, ...ROUND });
}

/** The head without its eyes and mouth: those are the pet's face. */
export function drawHead(c: ZombieColors): Container {
  const head = new Container();
  const face = new Graphics();
  FACE(face);
  face.fill(c.skin);
  const seam: Bend = [
    [1, -100],
    [-1, -68],
    [26, -61],
  ];
  trace(face, cut(pointsOf(FACE), [...curved(seam, 12), [30, -100]]));
  face
    .fill(c.patch)
    // The shadow of the fringe, and tired eyes.
    .moveTo(-24, -86)
    .quadraticCurveTo(-12, -74, 0, -80)
    .quadraticCurveTo(12, -74, 24, -86)
    .lineTo(18, -99)
    .lineTo(-18, -99)
    .closePath()
    .fill({ color: 0x4c7a58, alpha: 0.3 })
    .ellipse(-12, -70, 7.6, 5)
    .ellipse(12, -70, 7.6, 5)
    .fill({ color: 0x7a5a86, alpha: 0.2 });
  stitch(
    face,
    curved(
      [
        [1, -96],
        [-0.6, -68],
        [21.6, -62.4],
      ],
      24,
    ),
    1,
    3.2,
    1.9,
  );
  FACE(face);
  face.stroke({ width: 1.25, color: SKIN_LINE, ...ROUND });
  const strands = new Graphics()
    .moveTo(-24, -92)
    .quadraticCurveTo(-20, -104, -9, -108)
    .stroke({ width: 2.6, color: c.darkShine, ...ROUND })
    .moveTo(-9, -89)
    .quadraticCurveTo(-9, -101, -4, -109)
    .moveTo(-19, -86)
    .quadraticCurveTo(-18, -99, -11, -107)
    .moveTo(14.6, -90)
    .quadraticCurveTo(13, -102, 6, -110)
    .moveTo(-26, -84)
    .quadraticCurveTo(-26.6, -74, -26, -64)
    .moveTo(26, -84)
    .quadraticCurveTo(26.6, -74, 26, -64)
    .stroke({ width: 0.8, color: c.darkLine, alpha: 0.75, ...ROUND });
  head.addChild(face, drawHalves(CROWN, c, false), strands);
  return head;
}

/** A torn shirt with a patch, and a tie somebody else tied. */
export function drawTorso(c: ZombieColors): Graphics {
  const g = new Graphics()
    .moveTo(-9.6, -27)
    .lineTo(9.6, -27)
    .lineTo(10.6, -19.6)
    .lineTo(1, -18.6)
    .lineTo(0, -21)
    .lineTo(-1, -18.6)
    .lineTo(-10.6, -19.6)
    .closePath()
    .fill(SHORTS)
    .stroke({ width: 1.2, color: SHORTS_LINE, ...ROUND });
  const shirt = (): Graphics =>
    g
      .moveTo(-8.6, -52)
      .lineTo(8.6, -52)
      .bezierCurveTo(11, -42, 12.4, -32, 14.6, -24.6)
      .lineTo(11, -20.6)
      .lineTo(8.4, -24)
      .lineTo(5, -19.4)
      .lineTo(1.8, -23.6)
      .lineTo(-2, -20)
      .lineTo(-5.4, -24.2)
      .lineTo(-9, -20.4)
      .lineTo(-14.2, -23.6)
      .bezierCurveTo(-12.4, -32, -11, -42, -8.6, -52)
      .closePath();
  shirt().fill(c.shirt);
  g.moveTo(9, -46)
    .bezierCurveTo(10, -38, 11, -32, 13.4, -25)
    .lineTo(11, -22)
    .lineTo(8.6, -25)
    .quadraticCurveTo(8.6, -36, 6.6, -46)
    .closePath()
    .fill(c.shirtShade);
  shirt().stroke({ width: 1.3, color: c.shirtLine, ...ROUND });
  g.roundRect(-10.6, -35.4, 7, 7, 1).fill(c.bright).stroke({ width: 0.9, color: c.brightLine });
  stitch(
    g,
    [
      [-10.6, -35.4],
      [-3.6, -35.4],
      [-3.6, -28.4],
      [-10.6, -28.4],
      [-10.6, -35.4],
    ],
    0.55,
    2.2,
    1,
  );
  g.moveTo(-4, -56)
    .lineTo(4, -56)
    .lineTo(3.6, -49.4)
    .lineTo(0, -46)
    .lineTo(-3.6, -49.4)
    .closePath()
    .fill(c.patch)
    .moveTo(-0.4, -48)
    .lineTo(3.4, -46.6)
    .lineTo(2.4, -44)
    .lineTo(6, -31.4)
    .lineTo(3, -27.6)
    .lineTo(-0.6, -30.4)
    .lineTo(0.2, -44)
    .closePath()
    .fill(c.tie)
    .stroke({ width: 1.1, color: c.tieLine, ...ROUND });
  for (const s of SIDES)
    g.moveTo(s * 4.4, -54)
      .lineTo(s * 9.6, -51)
      .lineTo(s * 6.4, -45.6)
      .lineTo(0, -48.6)
      .closePath()
      .fill(c.shirt)
      .stroke({ width: 1.1, color: c.shirtLine, ...ROUND });
  return g;
}

/** A sleeve with torn edges, hanging from the shoulder at (0, 0). */
export function drawSleeve(c: ZombieColors, s: -1 | 1): Graphics {
  return new Graphics()
    .moveTo(-3.4, -2.4)
    .quadraticCurveTo(0, -5, 3.4, -2.4)
    .lineTo(6, 12)
    .lineTo(3.6, 14.6)
    .lineTo(1.6, 12.6)
    .lineTo(-0.6, 15)
    .lineTo(-3, 12.8)
    .lineTo(-6, 13)
    .closePath()
    .fill(c.shirt)
    .stroke({ width: 1.25, color: c.shirtLine, ...ROUND })
    .moveTo(s * 2.6, 1)
    .quadraticCurveTo(s * 3.8, 6, s * 4.2, 10.6)
    .stroke({ width: 1.6, color: c.shirtShade, ...ROUND });
}

/** From the elbow at (0, 0) down to the hand. */
export function drawForearm(c: ZombieColors, patched: boolean): Graphics {
  const g = new Graphics()
    .moveTo(-2.9, -1)
    .lineTo(2.9, -1)
    .lineTo(2.5, 9)
    .lineTo(-2.5, 9)
    .closePath()
    .fill(patched ? c.patch : c.skin)
    .stroke({ width: 1.1, color: SKIN_LINE, ...ROUND })
    .moveTo(-2.7, 8.4)
    .bezierCurveTo(-4.8, 10, -4.4, 15.4, -0.4, 15.8)
    .bezierCurveTo(3.8, 15.8, 4.4, 11, 2.7, 8.4)
    .closePath()
    .fill(c.skin)
    .stroke({ width: 1.1, color: SKIN_LINE, ...ROUND })
    .moveTo(-0.9, 12.6)
    .lineTo(-1, 15)
    .moveTo(1.4, 12.4)
    .lineTo(1.5, 14.8)
    .stroke({ width: 0.8, color: SKIN_LINE, ...ROUND });
  return stitch(
    g,
    [
      [-2.8, 8.6],
      [2.8, 8.6],
    ],
    0.8,
    1.9,
    1.2,
  );
}

/** Where an arm comes off: very clean, it happens all the time. */
export const drawStump = (): Graphics =>
  new Graphics()
    .ellipse(0, -0.5, 2.9, 1.5)
    .fill(0xd98a9c)
    .stroke({ width: 0.9, color: SKIN_LINE })
    .circle(0, -0.5, 1)
    .fill(BONE);

/** The arm that fell off, from the stump at (0, 0) to the hand. */
export function drawLooseArm(c: ZombieColors = REMI): Container {
  const arm = new Container();
  const stump = drawStump();
  stump.y = -0.5;
  arm.addChild(drawForearm(c, true), stump);
  return arm;
}

/** A leg around its hip: one with a sock and a shoe, the other bare and sewn on. */
export function drawLeg(c: ZombieColors, s: -1 | 1): Graphics {
  const g = new Graphics();
  if (s < 0)
    g.moveTo(-8.4, -9)
      .lineTo(-3, -9)
      .lineTo(-2.8, -4)
      .lineTo(-8.4, -4)
      .closePath()
      .fill(c.bright)
      .rect(-8.4, -7.2, 5.6, 1.6)
      .fill(c.stripe)
      .moveTo(-1.8, -5.6)
      .lineTo(-9, -5.6)
      .bezierCurveTo(-12.4, -4.6, -12.8, -1.6, -12, 0)
      .lineTo(-1.6, 0)
      .closePath()
      .fill(SHOE)
      .stroke({ width: 1.2, color: SHOE_LINE, ...ROUND })
      .moveTo(-8.8, -3.6)
      .lineTo(-5.4, -3.6)
      .stroke({ width: 1, color: BONE, ...ROUND })
      .moveTo(-1, -26)
      .lineTo(-9.8, -26)
      .lineTo(-9.8, -8.6)
      .lineTo(-7.6, -10.4)
      .lineTo(-5.6, -7.8)
      .lineTo(-3.6, -10)
      .lineTo(-1.8, -8.2)
      .closePath();
  else {
    g.moveTo(2.4, -17)
      .lineTo(8.8, -17)
      .lineTo(8.4, -4)
      .lineTo(2.8, -4)
      .closePath()
      .fill(c.patch)
      .stroke({ width: 1.1, color: SKIN_LINE, ...ROUND });
    stitch(
      g,
      [
        [2.6, -10.6],
        [8.6, -8.8],
      ],
      0.8,
      2.1,
      1.3,
    );
    g.moveTo(2.4, -5)
      .lineTo(8.6, -5)
      .bezierCurveTo(12, -4, 12.2, -1.6, 11.6, 0)
      .lineTo(2, 0)
      .closePath()
      .fill(c.patch)
      .stroke({ width: 1.1, color: SKIN_LINE, ...ROUND })
      .moveTo(8.6, -1.8)
      .lineTo(8.6, -0.2)
      .moveTo(10.2, -1.8)
      .lineTo(10.2, -0.2)
      .stroke({ width: 0.8, color: SKIN_LINE, ...ROUND })
      .moveTo(1, -26)
      .lineTo(9.8, -26)
      .lineTo(10.2, -15.6)
      .lineTo(8, -13)
      .lineTo(6, -15.6)
      .lineTo(4, -12.8)
      .lineTo(1.6, -15)
      .closePath();
  }
  g.fill(SHORTS).stroke({ width: 1.2, color: SHORTS_LINE, ...ROUND });
  g.pivot.set(s * 5, HIP);
  return g;
}

// --- From the side, facing right -----------------------------------------------------

const SIDE_FACE: Shape = (pen) =>
  pen
    .moveTo(20, -94)
    .bezierCurveTo(22.6, -86, 23, -80, 22.6, -76.6)
    .quadraticCurveTo(25.6, -73.4, 24.4, -71.6)
    .quadraticCurveTo(22.6, -70.8, 22.4, -69)
    .quadraticCurveTo(22.6, -65, 20.6, -62.4)
    .bezierCurveTo(17, -56.6, 8, -54.6, 0, -56.4)
    .bezierCurveTo(-10, -60, -16, -70, -14, -86)
    .closePath();

const SIDE_HAIR: Shape = (pen) =>
  pen
    .moveTo(-1, -114)
    .bezierCurveTo(-20, -114, -31, -102, -31, -85)
    .quadraticCurveTo(-31.6, -79, -35.6, -73.6)
    .quadraticCurveTo(-30.4, -73.4, -27.6, -75.4)
    .quadraticCurveTo(-27, -67, -29.4, -61.6)
    .quadraticCurveTo(-23.4, -62.4, -20.4, -66)
    .quadraticCurveTo(-18.4, -59.6, -19.4, -55)
    .quadraticCurveTo(-13, -57.6, -10.4, -64)
    .quadraticCurveTo(-8, -68, -7.6, -76)
    .quadraticCurveTo(-3.4, -73.6, -2, -65)
    .quadraticCurveTo(2.6, -72, 4, -84)
    .quadraticCurveTo(7.6, -79, 12.4, -77.6)
    .quadraticCurveTo(14.6, -83, 15, -88)
    .quadraticCurveTo(18.6, -83, 24.6, -80.4)
    .quadraticCurveTo(28, -88, 25.6, -96)
    .bezierCurveTo(21, -108, 12, -114, -1, -114)
    .closePath();

/** The head in profile, without its eye and mouth. `bright`: seen from the striped half. */
export function drawSideHead(c: ZombieColors, bright: boolean): { head: Container; tuft: Graphics } {
  const head = new Container();
  const skin = bright ? c.patch : c.skin;
  const face = new Graphics();
  SIDE_FACE(face);
  face
    .fill(skin)
    .moveTo(20, -94)
    .quadraticCurveTo(10, -78, 24, -79)
    .lineTo(-6, -76)
    .lineTo(-10, -96)
    .closePath()
    .fill({ color: 0x4c7a58, alpha: 0.25 })
    .ellipse(14.6, -70, 6.4, 4.6)
    .fill({ color: 0x7a5a86, alpha: 0.2 });
  SIDE_FACE(face);
  face.stroke({ width: 1.25, color: SKIN_LINE, ...ROUND });
  stitch(
    face,
    curved(
      [
        [4, -82],
        [6, -68],
        [-1, -58],
      ],
      16,
    ),
    0.95,
    3,
    1.7,
  );
  const near = bright ? { fill: c.bright, line: c.brightLine } : { fill: c.dark, line: c.darkLine };
  const far = bright ? { fill: c.dark, line: c.darkLine } : { fill: c.bright, line: c.brightLine };
  const tuft = new Graphics()
    .moveTo(-7, -112)
    .quadraticCurveTo(-13, -119, -19, -118.6)
    .quadraticCurveTo(-13, -122, -3, -113)
    .closePath()
    .fill(near.fill)
    .stroke({ width: 1.1, color: near.line, ...ROUND })
    .moveTo(4, -113)
    .quadraticCurveTo(3, -121, 8, -124)
    .quadraticCurveTo(8.6, -118, 9, -111)
    .closePath()
    .fill(far.fill)
    .stroke({ width: 1.1, color: far.line, ...ROUND });
  // The other half shows past the parting.
  const hair = new Graphics()
    .moveTo(2, -116)
    .quadraticCurveTo(20, -115, 28.4, -99)
    .quadraticCurveTo(31, -90, 27.6, -80.6)
    .quadraticCurveTo(20, -86, 16, -100)
    .closePath()
    .fill(far.fill)
    .stroke({ width: 1.2, color: far.line, ...ROUND });
  SIDE_HAIR(hair);
  hair.fill(near.fill);
  if (bright) {
    const outline = pointsOf(SIDE_HAIR);
    for (let i = 0; i < 6; i++) {
      const y = -108 + i * 12.6;
      const top: Bend = [
        [-45, y + 14],
        [-10, y + 1],
        [40, y],
      ];
      const bottom: Bend = [
        [-45, y + 20],
        [-10, y + 6.6],
        [40, y + 5.4],
      ];
      for (const slice of slices(top, bottom, 12)) trace(hair, cut(outline, slice));
    }
    hair.fill(c.stripe);
  }
  SIDE_HAIR(hair);
  hair
    .stroke({ width: 1.3, color: c.darkLine, ...ROUND })
    .moveTo(-24, -94)
    .quadraticCurveTo(-18, -106, -6, -109)
    .stroke({ width: 2.6, color: bright ? blend(c.stripe, 0xffffff, 0.45) : c.darkShine, ...ROUND })
    .moveTo(4, -84)
    .quadraticCurveTo(2, -98, -3, -108)
    .moveTo(15, -88)
    .quadraticCurveTo(13, -100, 5, -109)
    .moveTo(-7.6, -76)
    .quadraticCurveTo(-11, -90, -10, -102)
    .moveTo(-20.4, -66)
    .quadraticCurveTo(-22, -77, -20, -90)
    .stroke({ width: 0.8, color: c.darkLine, alpha: 0.75, ...ROUND });
  const ear = new Graphics()
    .ellipse(-4.8, -70.6, 3.6, 4.8)
    .fill(skin)
    .stroke({ width: 1.1, color: SKIN_LINE })
    .moveTo(-5.6, -72.6)
    .quadraticCurveTo(-3, -71.6, -4.6, -68.4)
    .stroke({ width: 0.8, color: SKIN_LINE, ...ROUND });
  head.addChild(face, tuft, hair, ear);
  return { head, tuft };
}

/** The only eye, brow and corner of the mouth you see from the side. `shut`: in the middle of a blink. */
export function drawSideLook(
  g: Graphics,
  c: ZombieColors,
  bright: boolean,
  { eyes, mouth, brows, blush, puffed, tears }: Expression,
  shut: boolean,
): void {
  g.clear()
    .ellipse(12.4, -64.6, blush || puffed ? 4.4 : 3.6, blush || puffed ? 2.6 : 2)
    .fill({ color: 0xff8fb1, alpha: blush || puffed ? 0.85 : 0.5 });
  const lash = { width: 1.9, color: LASH, ...ROUND };
  const line = shut && !["happy", "closed", "squeeze", "star", "heart", "dizzy"].includes(eyes) ? "closed" : eyes;
  switch (line) {
    case "happy":
    case "wink":
      g.moveTo(10.4, -70.4).quadraticCurveTo(15, -76.4, 19.8, -70.8).stroke(lash);
      break;
    case "closed":
      g.moveTo(10.2, -71.4).quadraticCurveTo(15, -67.6, 20, -71.6).stroke(lash);
      break;
    case "squeeze":
      g.moveTo(11, -75).lineTo(19, -71.6).lineTo(11.4, -68).stroke(lash);
      break;
    case "star":
      g.star(15.6, -73, 5, 5.4, 2.4)
        .fill(0xffe27a)
        .stroke({ width: 1.2, color: LASH, ...ROUND });
      break;
    case "heart":
      g.moveTo(15.4, -67)
        .bezierCurveTo(8.4, -72, 11.4, -77.4, 15.4, -74)
        .bezierCurveTo(19.4, -77.4, 22.4, -72, 15.4, -67)
        .closePath()
        .fill(0xff7d9c)
        .stroke({ width: 1, color: 0xb03a5c, ...ROUND });
      break;
    case "dizzy":
      g.moveTo(15.4, -71.6);
      for (let t = 0; t <= PI * 4; t += 0.35) g.lineTo(15.4 + Math.cos(t) * 0.4 * t, -71.6 + Math.sin(t) * 0.4 * t);
      g.stroke({ ...lash, width: 1.2 });
      break;
    default: {
      const [ring, light, pupil] = bright ? [0xa8305f, 0xee86ae, 0x240a17] : [0x1f7a4a, 0x63cc84, 0x0b1f16];
      const top = eyes === "wide" || eyes === "sparkle" || eyes === "tiny" ? -79.6 : eyes === "half" ? -74.6 : -76.6;
      g.moveTo(9.6, -73)
        .quadraticCurveTo(14, top - 1.4, 19.8, top)
        .quadraticCurveTo(20.8, -70, 18.6, -67.4)
        .lineTo(12.4, -67.2)
        .quadraticCurveTo(10, -69, 9.6, -73)
        .closePath()
        .fill(0xfffaf6)
        .moveTo(14.4, top + 0.2)
        .quadraticCurveTo(17, top - 0.6, 19.7, top + 0.2)
        .quadraticCurveTo(20.6, -70.4, 18.4, -67.6)
        .quadraticCurveTo(14.4, -68, 14.4, top + 0.2)
        .closePath()
        .fill(ring)
        .ellipse(17.3, -69.6, 1.7, 1.6)
        .fill(light)
        .ellipse(17.4, -72.6, 1.2, 1.7)
        .fill(pupil)
        .circle(16.2, -72.6, 0.9)
        .fill(0xffffff)
        .moveTo(9, -72.2)
        .quadraticCurveTo(13.6, top - 2.2, 20.4, top - 0.2)
        .stroke({ width: 2, color: LASH, ...ROUND })
        .moveTo(12.4, -67)
        .lineTo(18.4, -67.1)
        .stroke({ width: 0.8, color: 0x4c6a50, ...ROUND });
    }
  }
  const inner = brows === "angry" || brows === "focused" ? 2.4 : brows === "worried" ? -1.6 : 0;
  const lift = brows === "raised" || eyes === "wide" ? -1.6 : 0;
  g.moveTo(11, -81.6 + lift - inner * 0.5)
    .quadraticCurveTo(15, -83.6 + lift, 19.4, -82 + lift + inner)
    .stroke({ width: 1.3, color: bright ? c.brightLine : c.darkLine, ...ROUND });
  const lip = { width: 1.2, color: LIP, ...ROUND };
  switch (mouth) {
    case "o":
    case "shout":
    case "scream":
    case "inhale":
      g.ellipse(20.2, -62.8, 1.7, mouth === "o" ? 2.1 : 3).fill(LIP);
      break;
    case "grin":
    case "laugh":
      g.moveTo(16.4, -63.6)
        .quadraticCurveTo(19, -63, 21.6, -64)
        .quadraticCurveTo(20.6, -59.6, 17.8, -60.4)
        .closePath()
        .fill(0x7a1f28)
        .stroke({ ...lip, width: 0.9 });
      break;
    case "drool":
      g.moveTo(16.6, -62.6)
        .quadraticCurveTo(19, -60.6, 21.4, -62.8)
        .stroke(lip)
        .moveTo(19.6, -61.4)
        .quadraticCurveTo(21.4, -57, 19.6, -56.4)
        .quadraticCurveTo(18, -57, 19.6, -61.4)
        .fill(0xbfe9ff);
      break;
    case "pout":
    case "frown":
    case "wavy":
      g.moveTo(16.8, -61.6).quadraticCurveTo(19, -63.8, 21.2, -62.4).stroke(lip);
      break;
    case "flat":
    case "smirk":
      g.moveTo(17, -62.6).lineTo(21, -62.9).stroke(lip);
      break;
    default:
      g.moveTo(16.6, -63.2).quadraticCurveTo(19, -61, 21.4, -63.4).stroke(lip);
  }
  if (tears || eyes === "teary")
    g.moveTo(15.4, -67)
      .quadraticCurveTo(17.6, -62.6, 15.4, -61.4)
      .quadraticCurveTo(13.2, -62.6, 15.4, -67)
      .fill(0x9be3ff)
      .stroke({ width: 0.8, color: 0x3f8fc4, ...ROUND });
}

export function drawSideTorso(c: ZombieColors): Graphics {
  const g = new Graphics();
  const shirt = (): Graphics =>
    g
      .moveTo(-6, -52)
      .lineTo(5, -52)
      .bezierCurveTo(8.6, -44, 9.4, -34, 9.6, -25)
      .lineTo(6.8, -20.6)
      .lineTo(4, -24.4)
      .lineTo(1, -20)
      .lineTo(-2.4, -24)
      .lineTo(-5.6, -20.4)
      .lineTo(-9.6, -24.6)
      .bezierCurveTo(-10.4, -34, -9.6, -44, -6, -52)
      .closePath();
  shirt().fill(c.shirt);
  g.moveTo(-6, -50)
    .bezierCurveTo(-9, -42, -10, -34, -9.4, -25)
    .lineTo(-6, -22)
    .quadraticCurveTo(-6.4, -38, -3, -50)
    .closePath()
    .fill(c.shirtShade);
  shirt().stroke({ width: 1.3, color: c.shirtLine, ...ROUND });
  return g
    .moveTo(-4, -57)
    .lineTo(4, -57)
    .lineTo(5, -50)
    .lineTo(-4, -50)
    .closePath()
    .fill(c.patch)
    .moveTo(-6, -54)
    .lineTo(6.4, -54)
    .lineTo(7, -49)
    .lineTo(1.4, -46.6)
    .lineTo(-6.6, -50)
    .closePath()
    .fill(c.shirt)
    .stroke({ width: 1.1, color: c.shirtLine, ...ROUND });
}

/** The tie from the side, hanging from (0, 0): it always points at the floor. */
export const drawSideTie = (c: ZombieColors): Graphics =>
  new Graphics()
    .moveTo(-1.6, 0)
    .lineTo(2, 0)
    .lineTo(3.4, 14)
    .lineTo(0.6, 17.6)
    .lineTo(-2.4, 14.6)
    .closePath()
    .fill(c.tie)
    .stroke({ width: 1.1, color: c.tieLine, ...ROUND });

/** An arm in profile: the forearm hangs from the elbow, and the hand from the wrist. */
export class SideArm extends Container {
  private readonly sleeve: Graphics;
  private readonly forearm = new Container();
  private readonly hand = new Container();

  constructor(c: ZombieColors, patched: boolean) {
    super();
    this.position.set(-0.5, -48);
    this.hand.position.set(0, 9);
    this.hand.addChild(
      new Graphics()
        .moveTo(-2.6, -0.8)
        .bezierCurveTo(-4.4, 1, -4, 7, -0.2, 7.6)
        .bezierCurveTo(3.8, 7.4, 4.2, 2, 2.7, -0.8)
        .closePath()
        .fill(c.skin)
        .stroke({ width: 1.1, color: SKIN_LINE, ...ROUND })
        .moveTo(-0.9, 4.2)
        .lineTo(-1, 6.8)
        .moveTo(1.4, 4)
        .lineTo(1.5, 6.4)
        .stroke({ width: 0.8, color: SKIN_LINE, ...ROUND }),
    );
    const bone = new Graphics()
      .moveTo(-2.9, -2)
      .lineTo(2.9, -2)
      .lineTo(2.5, 9.4)
      .lineTo(-2.5, 9.4)
      .closePath()
      .fill(patched ? c.patch : c.skin)
      .stroke({ width: 1.1, color: SKIN_LINE, ...ROUND });
    const thread = stitch(
      new Graphics(),
      [
        [-2.8, 8],
        [2.8, 8],
      ],
      0.8,
      1.9,
      1.2,
    );
    this.forearm.addChild(bone, this.hand, thread);
    this.sleeve = new Graphics()
      .moveTo(-4, -2.6)
      .quadraticCurveTo(0, -5.4, 4, -2.6)
      .lineTo(6, 11.6)
      .lineTo(3.6, 14.2)
      .lineTo(1.6, 12)
      .lineTo(-0.6, 14.6)
      .lineTo(-3, 12.2)
      .lineTo(-6, 12.6)
      .closePath()
      .fill(patched ? c.shirtShade : c.shirt)
      .stroke({ width: 1.25, color: c.shirtLine, ...ROUND });
    this.addChild(this.forearm, this.sleeve);
  }

  /** How far forward the arm and the forearm are (0: straight down), and how the hand droops. */
  pose(raise: number, fore: number, droop: number): void {
    this.sleeve.rotation = -raise;
    this.forearm.position.set(Math.sin(raise) * SIDE_SLEEVE, Math.cos(raise) * SIDE_SLEEVE);
    this.forearm.rotation = -fore;
    this.hand.rotation = fore - droop;
  }
}

const from = ([x, y]: Spot, angle: number, length: number): Spot => [
  x + Math.sin(angle) * length,
  y + Math.cos(angle) * length,
];

/** A leg in profile, from the hip: the good one, or the bare one that comes dragging behind. */
export class SideLeg extends Container {
  private readonly shin = new Graphics();
  private readonly shorts = new Graphics();
  private readonly foot = new Graphics();
  private readonly hem = new Graphics();
  private readonly thread = new Graphics();

  constructor(
    private readonly colors: ZombieColors,
    private readonly bare: boolean,
  ) {
    super();
    if (bare) {
      this.foot
        .moveTo(-3.6, -3)
        .lineTo(3.4, -3)
        .bezierCurveTo(8, -1.6, 9.6, 0.6, 9.2, 3.6)
        .lineTo(-3.8, 3.6)
        .closePath()
        .fill(colors.patch)
        .stroke({ width: 1.1, color: SKIN_LINE, ...ROUND })
        .moveTo(6.4, 1.6)
        .lineTo(6.6, 3.4)
        .moveTo(4.2, 1.6)
        .lineTo(4.4, 3.4)
        .stroke({ width: 0.8, color: SKIN_LINE, ...ROUND });
      stitch(
        this.thread,
        [
          [-2.6, -0.4],
          [2.6, 0.6],
        ],
        0.8,
        2,
        1.3,
      );
    } else
      this.foot
        .moveTo(-4.4, -4)
        .lineTo(3.4, -4)
        .bezierCurveTo(8.6, -2.6, 10.2, 0, 9.8, 3.6)
        .lineTo(-4.6, 3.6)
        .closePath()
        .fill(SHOE)
        .stroke({ width: 1.2, color: SHOE_LINE, ...ROUND })
        .moveTo(2, -1.6)
        .lineTo(5.4, -0.8)
        .stroke({ width: 1, color: BONE, ...ROUND });
    this.hem
      .poly([-5.2, -1, 5.2, -1, 5, 2.4, 2.8, 0.6, 1, 3, -1.4, 0.6, -3.4, 2.8, -5, 1])
      .fill(SHORTS)
      .stroke({ width: 1.1, color: SHORTS_LINE, ...ROUND })
      .rect(-4.1, -2.4, 8.2, 2.6)
      .fill(SHORTS);
    this.addChild(this.shin, this.thread, this.foot, this.shorts, this.hem);
  }

  /** Angles: 0 straight down, positive forward. */
  pose(hip: number, knee: number, foot: number): void {
    const top: Spot = [0, HIP];
    const joint = from(top, hip, BONE_LENGTH);
    const ankle = from(joint, knee, BONE_LENGTH);
    this.shin.clear();
    for (const [width, color] of this.bare
      ? [
          [8, SKIN_LINE],
          [5.8, this.colors.patch],
        ]
      : [
          [7.6, SHORTS_LINE],
          [5.4, this.colors.bright],
        ])
      this.shin
        .moveTo(...joint)
        .lineTo(...ankle)
        .stroke({ width, color, ...ROUND });
    this.foot.position.set(...ankle);
    this.foot.rotation = foot;
    this.thread.position.set(...from(joint, knee, BONE_LENGTH * 0.55));

    const end = this.bare ? joint : from(joint, knee, 6);
    this.shorts.clear();
    for (const [width, radius, color] of [
      [10.6, 5.3, SHORTS_LINE],
      [8.2, 4.1, SHORTS],
    ]) {
      this.shorts
        .circle(...top, radius)
        .fill(color)
        .moveTo(...top)
        .lineTo(...joint);
      if (!this.bare) this.shorts.lineTo(...end);
      this.shorts.stroke({ width, color, cap: "butt", join: "round" });
    }
    this.hem.position.set(...end);
    this.hem.rotation = -(this.bare ? hip : knee);
  }
}

// --- Things around him -----------------------------------------------------------------

/** Loose earth around a hole, in front of whatever comes out of it. */
export function drawMound(half: number): Graphics {
  const w = half;
  const g = new Graphics()
    .moveTo(-w, 3)
    .quadraticCurveTo(-w * 0.92, -5, -w * 0.62, -5)
    .quadraticCurveTo(-w * 0.45, -10, -w * 0.2, -7)
    .quadraticCurveTo(0, -11, w * 0.24, -7)
    .quadraticCurveTo(w * 0.5, -10, w * 0.66, -5)
    .quadraticCurveTo(w * 0.95, -5, w, 3)
    .closePath()
    .fill(EARTH)
    .stroke({ width: 1.4, color: EARTH_LINE, ...ROUND });
  for (const [x, y, r] of [
    [-0.6, -1, 2],
    [-0.2, -3, 1.6],
    [0.25, -1.6, 2.1],
    [0.62, -1, 1.5],
  ])
    g.circle(w * x, y, r).fill(EARTH_LIGHT);
  return g;
}

/** The dark hole behind him, while the earth is open. */
export const drawHole = (half: number): Graphics => new Graphics().ellipse(0, 0, half * 0.8, 4.5).fill(EARTH_LINE);

const BRAIN: Shape = (pen) =>
  pen
    .moveTo(-9, 2)
    .bezierCurveTo(-13, -3, -10, -9, -5, -9)
    .bezierCurveTo(-3, -12.4, 3, -12.4, 5, -9)
    .bezierCurveTo(10, -9, 13, -3, 9, 2)
    .bezierCurveTo(6, 5.4, -6, 5.4, -9, 2)
    .closePath();
const BRAIN_FOLDS: readonly Bend[] = [
  [
    [0, -11],
    [1.4, -4],
    [0, 3.6],
  ],
  ...SIDES.flatMap((s): Bend[] => [
    [
      [s * 8, -4],
      [s * 5, -7],
      [s * 3, -4],
    ],
    [
      [s * 7, 1],
      [s * 4.6, -2.4],
      [s * 2.4, 0.6],
    ],
  ]),
];
/** Where his teeth go, one bite after the other. */
const BITES: readonly (readonly [x: number, y: number, r: number])[] = [
  [9.6, -8.4, 6],
  [-9.4, -7, 6.4],
];

/** A brain made of jelly (it says so on the box), with some `bites` taken out of it. */
export function drawBrain(bites = 0): Graphics {
  const taken = BITES.slice(0, bites);
  const eaten = ([x, y]: Spot): boolean => taken.some(([bx, by, r]) => Math.hypot(x - bx, y - by) < r);
  let outline = pointsOf(BRAIN);
  for (const [bx, by, r] of taken) {
    const inside = (spot: Spot): boolean => Math.hypot(spot[0] - bx, spot[1] - by) < r;
    // From the first point outside the bite, around, and the edge of the bite in place of the rest.
    const start = outline.findIndex(
      (spot, i) => !inside(spot) && inside(outline[(i + outline.length - 1) % outline.length]),
    );
    const kept = [...outline.slice(start), ...outline.slice(0, start)].filter((spot) => !inside(spot));
    const angle = ([x, y]: Spot): number => Math.atan2(y - by, x - bx);
    const [a, b] = [angle(kept[kept.length - 1]), angle(kept[0])];
    // The way around that goes through the brain.
    const middle = Math.atan2(-3 - by, -bx);
    const near = (value: number): number => value - PI * 2 * Math.round((value - middle) / (PI * 2));
    outline = [
      ...kept,
      ...Array.from({ length: 9 }, (_, i): Spot => {
        const at = near(a) + ((near(b) - near(a)) * (i + 1)) / 10;
        return [bx + Math.cos(at) * r, by + Math.sin(at) * r];
      }),
    ];
  }
  const g = new Graphics();
  trace(g, outline);
  g.fill(0xf9a8c0).stroke({ width: 1.3, color: 0xa34566, ...ROUND });
  for (const fold of BRAIN_FOLDS) {
    const line = curved(fold, 8).filter((spot) => !eaten(spot));
    if (line.length > 1) line.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  }
  g.stroke({ width: 1.1, color: 0xc9607f, ...ROUND });
  return eaten([-4, -8]) ? g : g.ellipse(-4, -8, 1.8, 0.9).fill({ color: 0xffffff, alpha: 0.8 });
}

/** A light bulb around the middle of its glass. `cord`: how long the wire it hangs from is. */
export function drawBulb(cord = 0): Graphics {
  const g = new Graphics();
  if (cord)
    g.moveTo(0, -24)
      .lineTo(0, -24 - cord)
      .stroke({ width: 2.2, color: 0x3c4052 });
  return g
    .circle(0, 0, 14)
    .fill(0xfff3b0)
    .stroke({ width: 2.4, color: 0xb98516 })
    .moveTo(-4, 3)
    .lineTo(-2, -3)
    .lineTo(2, 3)
    .lineTo(4, -3)
    .stroke({ width: 2, color: 0xe39b1f, ...ROUND })
    .roundRect(-6, -24, 12, 11, 2.5)
    .fill(0x8a8fa3)
    .stroke({ width: 2.2, color: 0x3c4052 });
}

/** The warm light around a bulb. */
export function drawBulbGlow(): Graphics {
  const g = new Graphics();
  for (const [r, alpha] of [
    [66, 0.1],
    [46, 0.15],
    [29, 0.26],
  ])
    g.circle(0, 0, r).fill({ color: 0xffd34d, alpha });
  return g;
}

/** A bone around (0, 0), `radius` to each side. Nobody's in particular. */
export function drawBone(radius: number): Graphics {
  const r = radius;
  const g = new Graphics();
  const shape = (): Graphics => {
    for (const s of SIDES) g.circle(s * r * 0.72, -r * 0.2, r * 0.3).circle(s * r * 0.72, r * 0.2, r * 0.3);
    return g.rect(-r * 0.72, -r * 0.2, r * 1.44, r * 0.4);
  };
  shape().stroke({ width: Math.max(2.4, r * 0.24), color: 0x7d6c52, join: "round" });
  return shape().fill(BONE);
}

/** A headstone standing on (0, 0), with a drop of water carved in it. */
export const drawTombstone = (): Graphics =>
  new Graphics()
    .moveTo(-18, 2)
    .lineTo(-18, -28)
    .bezierCurveTo(-18, -48, 18, -48, 18, -28)
    .lineTo(18, 2)
    .closePath()
    .fill(0x8d92a6)
    .stroke({ width: 2.2, color: 0x2c2f40, ...ROUND })
    .moveTo(0, -36)
    .bezierCurveTo(3, -30, 7, -26, 7, -21)
    .bezierCurveTo(7, -12, -7, -12, -7, -21)
    .bezierCurveTo(-7, -26, -3, -30, 0, -36)
    .closePath()
    .fill(0x5c6076);
