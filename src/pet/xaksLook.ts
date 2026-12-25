/** How Xaks is drawn: the pieces of a one-armed pirate captain, each at its own place on the body. */
import { Container, Graphics, GraphicsPath } from "pixi.js";

import type { Point } from "../shared/bridge";
import { hinge } from "./swayBody";

const ROUND = { join: "round", cap: "round" } as const;

export const XAKS = {
  skin: 0xf3c39c,
  skinDeep: 0xd99a72,
  skinLine: 0x8a4b35,
  hair: 0xc3202f,
  hairDeep: 0x7d1220,
  hairLine: 0x3d0a14,
  gold: 0xecbd55,
  goldLine: 0x6e4a14,
  ink: 0x14121c,
  will: 0xd0122c,
  sash: 0xc9283a,
  linen: 0xfbf7ee,
  linenShade: 0xcfc8dc,
  trousers: 0x9a7a76,
  trousersDeep: 0x765a5a,
} as const;
const { skin, skinDeep, skinLine, hair, hairDeep, hairLine, gold, goldLine, ink } = XAKS;
const { sash: SASH, linen: LINEN, linenShade: LINEN_SHADE, trousers: TROUSERS, trousersDeep: TROUSERS_DEEP } = XAKS;
const SHINE = 0xec6257;
const SCABBARD = 0x24478c;
export const LEATHER = 0x5a382c;
export const LEATHER_LINE = 0x23130d;

export const line = (color: number, width = 1.3, alpha = 1) => ({ width, color, alpha, ...ROUND });
export const cloth = line(ink, 1.4);

/** Draws an SVG path: filled, outlined or both. */
export function trace(g: Graphics, d: string, fill?: number, stroke?: ReturnType<typeof line>): Graphics {
  g.path(new GraphicsPath(d));
  if (fill !== undefined) g.fill(fill);
  if (stroke) g.stroke(stroke);
  return g;
}

/** A smooth line through every point. `on`: it goes on from where the last one ended. */
export function curve(g: Graphics, path: readonly Point[], start: "move" | "line" | "on" = "line"): void {
  if (start === "move") g.moveTo(path[0].x, path[0].y);
  else if (start === "line") g.lineTo(path[0].x, path[0].y);
  for (let i = 0; i < path.length - 1; i++) {
    const [a, b, c, d] = [path[Math.max(0, i - 1)], path[i], path[i + 1], path[Math.min(path.length - 1, i + 2)]];
    g.bezierCurveTo(
      b.x + (c.x - a.x) / 6,
      b.y + (c.y - a.y) / 6,
      c.x - (d.x - b.x) / 6,
      c.y - (d.y - b.y) / 6,
      c.x,
      c.y,
    );
  }
}

/** Where his legs hang from. */
export const HIP_Y = -24;

// --- Head ------------------------------------------------------------------------

export function drawBackHair(): Graphics {
  return trace(
    new Graphics(),
    "M-22,-92 C-29,-84 -28,-72 -27,-66 L-31,-58 L-25,-60 L-25.5,-51.5 L-20,-56 L-17,-48.5 L-12,-56 L12,-56 L16.5,-48.5 L20,-56 L25,-51 L25,-60 L31,-57 L27,-66 C28,-72 29,-84 22,-92 Z",
    hairDeep,
    line(hairLine),
  );
}

export function drawSkull(): Graphics {
  return trace(
    new Graphics(),
    "M-20.6,-90 C-21.6,-76 -20.6,-69 -17,-63.4 Q-13,-58 -7,-54.6 Q0,-52.2 7,-54.6 Q13,-58 17,-63.4 C20.6,-69 21.6,-76 20.6,-90 L0,-104 Z",
    skin,
    line(skinLine),
  );
}

/** What moves with his face when he turns it: the stubble and the three scars across his left eye. */
export function drawMarks(): Graphics {
  const g = new Graphics();
  // Three days without a razor.
  const stubble = line(0x7a2f2a, 0.55, 0.75);
  const short = line(0x7a2f2a, 0.5, 0.55);
  for (let i = -9; i <= 9; i++) {
    const t = i / 9;
    const a = Math.abs(t);
    trace(g, `M${t * 16.4},${-55.2 - 9.6 * a ** 2.1} l${-t * 0.5},-1.5`, undefined, stubble);
    if (a < 0.75) trace(g, `M${t * 14.6},${-57.3 - 8.2 * a ** 2.1} l${-t * 0.4},-1.2`, undefined, short);
  }
  for (const x of [-4.4, -3.2, -2, 2, 3.2, 4.4])
    trace(g, `M${x},${-63.6 + Math.abs(x) * 0.12} l${x * 0.05},1.1`, undefined, short);
  // Three old scars across his left eye.
  for (const [x, y, long] of [
    [4.6, -86.6, 21],
    [8.4, -88.6, 25],
    [12.2, -87, 22.6],
  ]) {
    const dx = long * 0.2;
    trace(
      g,
      `M${x},${y} Q${x + dx * 0.5 + 1.7},${y + long * 0.42} ${x + dx},${y + long} Q${x + dx * 0.5 - 1.87},${y + long * 0.55} ${x},${y} Z`,
      0xd9685a,
      line(0x8a3a30, 0.55),
    );
  }
  return g;
}

/** Parted in the middle and swept to the sides. */
export function drawFrontHair(): Graphics {
  const g = trace(
    new Graphics(),
    "M-17,-91 Q-9,-99 0,-94 Q9,-99 17,-91 L15,-90 L13,-91.6 L10.6,-89.4 L8,-92 L5,-90.4 L0,-93 L-5,-90.4 L-8,-92 L-10.6,-89.4 L-13,-91.6 L-15,-90 Z",
    hairDeep,
  );
  for (const lock of [
    "M0.4,-89.6 Q-3.4,-97 -9,-95.6 C-15.6,-93 -17.4,-85 -17.2,-77 Q-17.4,-71 -14.6,-67 Q-18.6,-68.6 -19.6,-73.4 Q-20.2,-66 -17.4,-60.4 Q-22.4,-63 -23,-69.4 Q-24,-63 -22.6,-57.6 Q-27,-62 -26.8,-69 Q-28.6,-64.4 -33.4,-62.6 Q-30,-67 -29.6,-73 Q-31,-73.4 -34,-71 C-31.4,-75 -31,-78 -30.6,-81 C-31,-97 -19,-109 -5,-108.4 L2,-107 Z",
    "M0.4,-89.6 Q4.4,-97 9.4,-95.6 C15.6,-93 17.6,-86 17.8,-78 Q17.6,-72 15.4,-67.6 Q19.4,-69.4 20.2,-74 Q21,-67 18.6,-61 Q23,-64 23.4,-70 Q25,-63.6 23,-57 Q28,-62 27.2,-69.4 Q29.6,-64.6 34,-63.6 Q30.4,-68 30,-74 Q32,-74.6 35.4,-73.4 C31.6,-77 31,-79 30.6,-82 C31,-98 19,-110.4 5,-110 Q0,-109 -2,-106.6 Z",
  ])
    trace(g, lock, hair, line(hairLine, 1.4));
  trace(g, "M-3,-107.4 L3,-107.6 L1.4,-100 Z", hair);
  trace(
    g,
    "M-19.6,-75 Q-20,-83 -17.4,-90 L-21,-86 Q-22.6,-78 -21.6,-69 Z M20.2,-75.4 Q20.4,-84 17.4,-90.4 L21.4,-86 Q23.2,-78 22,-69 Z",
    0x8f1523,
  );
  trace(
    g,
    "M0.2,-92 Q-4,-101 -11,-101 M0.6,-92 Q4,-102 12,-101.4 M-1,-97 Q-3,-104 -8,-105.6 M1.6,-98 Q4,-105 9,-106.6 M-13,-99 C-21,-94 -23.4,-84 -23.2,-73 M14,-99.4 C21.6,-94 24,-84 23.6,-73 M-19,-101 C-26,-94 -27.4,-84 -27,-73 M20,-101 C26.6,-94 28,-84 27.4,-73",
    undefined,
    line(hairLine, 0.8),
  );
  return trace(
    g,
    "M-22.6,-93.6 Q-25,-89.6 -25.4,-86 M-16.6,-95 Q-19.4,-91 -20.2,-87 M22.8,-94 Q25.4,-90 25.8,-86 M16.8,-95.4 Q19.8,-91.4 20.6,-87.4",
    undefined,
    line(SHINE, 1.3),
  );
}

// --- His saber -------------------------------------------------------------------

export function drawScabbard(): Graphics {
  const g = trace(new Graphics(), "M0,-2.3 L41,-1.9 L41,2 L0,2.4 Z", SCABBARD, line(ink, 1.2));
  trace(g, "M2,-0.9 L40,-0.7", undefined, line(0x5f8ad2, 0.8));
  return trace(g, "M39.5,-2.5 L45,-2.2 Q48,0 45,2.4 L39.5,2.6 Z", gold, line(goldLine, 1));
}

/** The grip and its golden guard, along -x from the mouth of the scabbard. */
export function drawHilt(): Graphics {
  const g = new Graphics();
  trace(g, "M-0.4,5.6 C-8,11 -15,7 -14,1", undefined, line(goldLine, 3.3));
  trace(g, "M-0.4,5.6 C-8,11 -15,7 -14,1", undefined, line(gold, 1.7));
  trace(g, "M-14.6,-1.8 L-1,-1.9 L-1,1.9 L-14.6,1.8 Z", 0x1d7a5c, line(ink, 1.1));
  trace(g, "M-12,-1.4 l1,2.8 M-9.4,-1.4 l1,2.8 M-6.8,-1.4 l1,2.8 M-4.2,-1.4 l1,2.8", undefined, line(0x0e4635, 0.7));
  g.circle(-16, 0, 2.6).fill(gold).stroke(line(goldLine, 1)).circle(-16.7, -0.8, 0.8).fill(0xfff3c4);
  return g
    .ellipse(0, 0, 2.7, 6.4)
    .fill(gold)
    .stroke(line(goldLine, 1.1))
    .ellipse(-0.4, 0, 1.1, 4.1)
    .stroke(line(0xb98429, 0.9));
}

/** The drawn saber, held at (0, 0) and pointing up. */
export function drawSaber(): Container {
  const blade = trace(
    new Graphics(),
    "M-2,-7 C-2.4,-28 -1.6,-44 3.6,-58 C4,-42 3,-24 2.2,-7 Z",
    0xe9f0fb,
    line(ink, 1.2),
  );
  trace(blade, "M0.7,-8 C0.8,-26 1.6,-42 3.2,-54 C3.6,-40 2.8,-24 2,-8 Z", 0xa9b8d4);
  trace(blade, "M-1,-10 C-1.2,-24 -0.6,-36 0.8,-44", undefined, line(0xffffff, 0.8));
  const hilt = drawHilt();
  // Lying along -x in the drawing: stood up here, the hand in the middle of the grip.
  hilt.scale.set(0.82);
  hilt.rotation = -Math.PI / 2;
  hilt.y = -7;
  return new Container({ children: [blade, hilt] });
}

// --- Clothes ---------------------------------------------------------------------

export function drawLeg(s: -1 | 1): Container {
  const g = new Graphics();
  trace(g, `M${s * 3.6},-12 L${s * 4},-3 L${s * 9.6},-3 L${s * 10},-12 Z`, skin, line(skinLine, 1.1));
  trace(g, `M${s * 5.2},-7.2 v1.3 M${s * 7.4},-6 v1.3 M${s * 8.6},-7.8 v1.1`, undefined, line(skinLine, 0.45, 0.8));
  trace(
    g,
    `M${s * 3.2},-1.6 Q${s * 3},-4.6 ${s * 6.6},-4.8 Q${s * 12.4},-4.4 ${s * 12.8},-1.6 Z`,
    skin,
    line(skinLine, 1),
  );
  trace(g, `M${s * 8.6},-1.8 v-0.9 M${s * 10.4},-1.8 v-0.8`, undefined, line(skinLine, 0.6));
  trace(g, `M${s * 2.6},-2 L${s * 13.4},-2 L${s * 13.2},0 L${s * 2.8},0 Z`, LEATHER, line(LEATHER_LINE, 1.1));
  for (const strap of [`M${s * 3.4},-3.4 Q${s * 7},-6.2 ${s * 11.4},-2.6`, `M${s * 3.8},-7 L${s * 9.8},-7`]) {
    trace(g, strap, undefined, line(LEATHER_LINE, 2.2));
    trace(g, strap, undefined, line(0x7a4d3c, 1));
  }
  // Baggy trousers with golden bursts on green vines.
  const shape = `M${s * 0.2},-27 L${s * 11},-27 C${s * 13.6},-20 ${s * 14},-15 ${s * 13},-11.5 Q${s * 11},-8.8 ${s * 7},-9 Q${s * 2.6},-8.8 ${s * 1.7},-11.5 L${s * 0.2},-19 Z`;
  trace(g, shape, TROUSERS);
  const print = new Graphics();
  trace(
    print,
    `M${s * 4},-26 C${s},-20 ${s * 9},-21 ${s * 7},-16 S${s * 3},-14 ${s * 5},-9 M${s * 11},-24 C${s * 14},-18 ${s * 9},-15 ${s * 11},-9`,
    undefined,
    line(0x5d6b2f, 0.8),
  );
  for (const [x, y, r] of [
    [8.6, -22.4, 2.7],
    [3.6, -17.8, 2.5],
    [10.4, -15.4, 2.6],
    [5.4, -11.4, 2.3],
  ]) {
    print
      .star(s * x, y, 9, r, r * 0.58)
      .fill(0xe6bf4a)
      .stroke(line(0x7a5a1c, 0.4));
    trace(print, `M${s * x - 1.2},${y} h2.4 M${s * x},${y - 1.2} v2.4`, undefined, line(0x7a5a1c, 0.4));
  }
  const mask = trace(new Graphics(), shape, 0xffffff);
  print.mask = mask;
  const edge = trace(new Graphics(), shape, undefined, cloth);
  trace(
    edge,
    `M${s * 4},-10 l${s * 0.6},-1.6 M${s * 8},-9.8 l${s * -0.2},-1.6 M${s * 11},-10.6 l${s * -0.6},-1.4`,
    undefined,
    line(TROUSERS_DEEP, 0.9),
  );
  return hinge(new Container({ children: [g, print, mask, edge] }), s * 6, HIP_Y);
}

export function drawTorso(): Graphics {
  const g = trace(new Graphics(), "M-8,-56 L8,-56 L7,-36 L-7,-36 Z", skin);
  trace(
    g,
    "M0,-47.6 L0,-43.6 M-5,-44.6 Q-2.4,-42 0,-43.6 Q2.4,-42 5,-44.6 M-1.4,-39.6 Q0,-38.8 1.4,-39.6",
    undefined,
    line(skinLine, 0.75, 0.85),
  );
  trace(g, "M-7.4,-53 L7.4,-53 L6.4,-49.4 Q0,-46.6 -6.4,-49.4 Z", skinDeep);
  trace(g, "M-10.6,-27.6 L10.6,-27.6 L11.2,-23.4 L-11.2,-23.4 Z", SASH, line(ink, 1.2));
  trace(
    g,
    "M6,-53.6 Q10.6,-52.6 11.2,-48 C10.4,-40 10,-34 11.2,-24.6 L3.4,-22.6 L0.4,-26.4 L0.6,-35.6 Q4.4,-43 5.4,-53 Z",
    LINEN,
    cloth,
  );
  trace(
    g,
    "M-6,-53.6 Q-10.6,-52.6 -11.2,-48 C-10.4,-40 -10,-34 -11.2,-24.6 L-3.6,-21.6 L1.4,-26.6 L0.8,-35.4 Q-4.4,-43 -5.4,-53 Z",
    LINEN,
    cloth,
  );
  trace(
    g,
    "M-9.4,-31 L-4,-32.4 M-9.6,-28 L-3.4,-28.6 M9.2,-32 L4,-33.4 M9.4,-28.6 L4.2,-29.4 M9.4,-38 L6.6,-37",
    undefined,
    line(LINEN_SHADE, 1),
  );
  for (const [x, y] of [
    [-3.4, -42.4],
    [-1.5, -37.6],
    [-0.8, -33],
    [-0.8, -29],
  ])
    g.circle(x, y, 0.62).fill(0x6d6a7c);
  // The knot of the sash, where the scabbard hangs.
  return trace(g, "M-14.5,-29.8 Q-11.5,-28.6 -9.6,-24.4 L-12.4,-22.6 Q-15.6,-24.6 -17,-27 Z", SASH, line(ink, 1.1));
}

/** The sleeve of the arm he lost, tied with a strip of his sash. */
export function drawTiedSleeve(): Graphics {
  const g = trace(new Graphics(), "M7.6,-53 Q13,-52.6 16,-49 L21.4,-44 L16.6,-38.6 L10,-43 Z", LINEN, cloth);
  trace(g, "M20,-42.6 L27.6,-41.8 L25.4,-38.6 L26.6,-35.4 L19,-38.6 Z", LINEN, line(ink, 1.2));
  trace(g, "M22.4,-44.8 Q24.4,-42.8 22.6,-40.6 L18.8,-37 Q16.6,-36.8 16.2,-39.2 Z", SASH, line(ink, 1.1));
  return trace(g, "M12,-46 L16,-43.6 M22.6,-40.4 L25,-39.4", undefined, line(LINEN_SHADE, 1));
}
