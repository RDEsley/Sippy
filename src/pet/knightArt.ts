/**
 * How Ferris is drawn: every plate of its armour, the greatsword and the
 * crescents it cuts in the air. knightBody.ts puts the pieces together and
 * moves them; nothing here knows about poses.
 */
import { Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";

export const STEEL = {
  ink: 0x1d1f2b,
  body: 0xc2cad8,
  light: 0xf1f5fb,
  shade: 0x8a94a8,
  deep: 0x5d6579,
  black: 0x2b2d3b,
  blackLight: 0x4b4e62,
  red: 0xc9283a,
  redDark: 0x8c1829,
  redLight: 0xf0596a,
  glow: 0xff5b52,
} as const;
const C = STEEL;

const ROUND = { cap: "round", join: "round" } as const;
export const pen = (width = 1.5, color: number = C.ink) => ({ width, color, ...ROUND });

/** Lengths of its limbs, from joint to joint. */
export const LIMB = { thigh: 12.5, shin: 12.5, arm: 13.5, forearm: 13.5 } as const;

// Limbs are drawn hanging straight down from (0, 0); the body turns them.

/** The dark cloth between two joints. */
export function drawSleeve(length: number, width: number): Graphics {
  const g = new Graphics();
  for (const style of [pen(width + 2.8), pen(width, C.black)]) g.moveTo(0, 0).lineTo(0, length).stroke(style);
  return g;
}

/** A tapered plate, `top` and `bottom` being half its width at each end. */
export function drawPlate(length: number, top: number, bottom: number): Graphics {
  const g = new Graphics();
  const shape = (): Graphics =>
    g
      .moveTo(-top, 0)
      .quadraticCurveTo(-top - 1, length * 0.45, -bottom, length)
      .lineTo(bottom, length)
      .quadraticCurveTo(top + 1, length * 0.45, top, 0)
      .quadraticCurveTo(0, -2.5, -top, 0)
      .closePath();
  shape().fill(C.body);
  g.moveTo(0.8, -1)
    .lineTo(top, 0)
    .quadraticCurveTo(top + 1, length * 0.45, bottom, length)
    .lineTo(0.8, length)
    .closePath()
    .fill(C.shade)
    .moveTo(-top * 0.5, 2)
    .lineTo(-bottom * 0.55, length - 2)
    .stroke(pen(1.3, C.light));
  return shape().stroke(pen(1.4));
}

/** A steel boot around the ankle, pointing right; the sole is 5 below. */
export function drawBoot(): Graphics {
  return new Graphics()
    .moveTo(-5.6, 5)
    .lineTo(-5.2, -2)
    .quadraticCurveTo(0, -4.6, 4, -2)
    .quadraticCurveTo(11, 0.2, 11.6, 5)
    .closePath()
    .fill(C.shade)
    .stroke(pen())
    .moveTo(2, -2.4)
    .quadraticCurveTo(4.5, 1, 3.7, 4.6)
    .moveTo(5.6, -1)
    .quadraticCurveTo(7.7, 2, 7.3, 4.6)
    .stroke(pen(0.9));
}

export function drawKnee(): Graphics {
  return new Graphics().poly([0, -5.6, 5, -1, 2.6, 4, 0, 6, -2.6, 4, -5, -1]).fill(C.light).stroke(pen(1.3));
}

/** The knee seen from the side, its point to the right. */
export function drawSideKnee(): Graphics {
  return new Graphics().poly([-3.4, -5, 2, -5.4, 5.6, 0, 2, 5.4, -3.4, 4]).fill(C.light).stroke(pen(1.3));
}

export function drawElbow(): Graphics {
  return new Graphics().circle(0, 0, 3.9).fill(C.light).stroke(pen(1.3));
}

/** A closed steel fist with a flared black cuff, in line with the forearm. */
export function drawFist(): Graphics {
  return new Graphics()
    .roundRect(-4.5, 0.6, 9, 7.6, 3.4)
    .fill(C.body)
    .stroke(pen(1.4))
    .moveTo(-1.6, 4.6)
    .lineTo(-1.6, 7.6)
    .moveTo(1.4, 4.6)
    .lineTo(1.4, 7.6)
    .moveTo(-3.6, 3.8)
    .lineTo(3.6, 3.8)
    .stroke(pen(0.9))
    .poly([-5.6, -3.4, 5.6, -3.4, 4.6, 1.4, -4.6, 1.4])
    .fill(C.black)
    .stroke(pen(1.3))
    .moveTo(-4.4, -1.6)
    .lineTo(4.4, -1.6)
    .stroke(pen(1.1, C.red));
}

/** Fingers closed over the grip, drawn on top of the sword. */
export function drawFingers(): Graphics {
  return new Graphics()
    .roundRect(-4.6, -4.4, 9.2, 8.8, 3.6)
    .fill(C.body)
    .stroke(pen(1.4))
    .moveTo(0, -1.6)
    .lineTo(4.2, -1.6)
    .moveTo(0, 1)
    .lineTo(4.2, 1)
    .stroke(pen(0.9));
}

/** Three layered plates over the shoulder at (0, 0). */
export function drawPauldron(): Graphics {
  const g = new Graphics();
  for (const [y, r, fill] of [
    [4.6, 8.1, C.black],
    [1.6, 9, C.shade],
    [-1.6, 9.8, C.body],
  ] as const)
    g.moveTo(-r, y + 3)
      .bezierCurveTo(-r, y - r * 0.95, r, y - r * 0.95, r, y + 3)
      .quadraticCurveTo(0, y + 6, -r, y + 3)
      .closePath()
      .fill(fill)
      .stroke(pen(1.4));
  return g
    .moveTo(-8.4, 1.6)
    .quadraticCurveTo(0, 4.4, 8.4, 1.6)
    .stroke(pen(1.5, C.red))
    .moveTo(-5.2, -3.6)
    .quadraticCurveTo(-3, -6.4, 1, -6.6)
    .stroke(pen(1.6, C.light));
}

// --- Seen from the front -------------------------------------------------------

export function drawTorso(): Graphics {
  const b = new Graphics().poly([-10.5, -35, 10.5, -35, 12.5, -22, -12.5, -22]).fill(C.black).stroke(pen());
  for (const s of [-1, 1])
    b.moveTo(s * 2, -33.5)
      .lineTo(s * 11, -34)
      .lineTo(s * 14.6, -23.4)
      .quadraticCurveTo(s * 9, -20.4, s * 3, -22.6)
      .closePath()
      .fill(s < 0 ? C.body : C.shade)
      .stroke(pen(1.4))
      .moveTo(s * 2.6, -27.8)
      .quadraticCurveTo(s * 8, -26.6, s * 13, -28.6)
      .stroke(pen(1))
      .moveTo(s * 3.6, -24.4)
      .quadraticCurveTo(s * 9, -22.4, s * 13.4, -24.8)
      .stroke(pen(1.2, C.red));
  const chest = (): Graphics =>
    b
      .moveTo(-13.5, -54)
      .quadraticCurveTo(0, -57, 13.5, -54)
      .bezierCurveTo(16, -46, 14, -39, 10.6, -33.5)
      .quadraticCurveTo(0, -30.5, -10.6, -33.5)
      .bezierCurveTo(-14, -39, -16, -46, -13.5, -54)
      .closePath();
  chest().fill(C.body);
  b.moveTo(0, -55.5)
    .quadraticCurveTo(8, -56, 13.5, -54)
    .bezierCurveTo(16, -46, 14, -39, 10.6, -33.5)
    .quadraticCurveTo(5, -32, 0, -32)
    .closePath()
    .fill(C.shade);
  chest().stroke(pen(1.6));
  b.moveTo(-9.6, -50)
    .quadraticCurveTo(-11, -44, -8.8, -39)
    .stroke(pen(2.2, C.light))
    .moveTo(0, -55)
    .lineTo(0, -34)
    .stroke(pen(1, C.deep))
    .moveTo(-12.6, -41)
    .quadraticCurveTo(-5, -43, 0, -39.6)
    .quadraticCurveTo(5, -43, 12.6, -41)
    .stroke(pen(1.1));
  for (const style of [pen(4.4), pen(2, C.blackLight)])
    b.moveTo(-11, -34).quadraticCurveTo(0, -31, 11, -34).stroke(style);
  return b
    .roundRect(-3.4, -35.4, 6.8, 5.6, 1.4)
    .fill(C.light)
    .stroke(pen(1.2))
    .moveTo(-10, -55)
    .quadraticCurveTo(0, -48, 10, -55)
    .lineTo(8, -60)
    .lineTo(-8, -60)
    .closePath()
    .fill(C.black)
    .stroke(pen(1.4));
}

/** The red crest, seen from the front. */
export function drawPlume(): Graphics {
  const p = new Graphics();
  const shape = (): Graphics =>
    p
      .moveTo(-5, -53)
      .bezierCurveTo(-9, -72, 9, -79, 20, -72)
      .quadraticCurveTo(16, -70, 15, -68)
      .bezierCurveTo(27, -69, 35, -60, 36, -48)
      .quadraticCurveTo(32, -52, 28, -52)
      .bezierCurveTo(35, -44, 36, -35, 32, -27)
      .bezierCurveTo(28, -42, 19, -50, 6, -51)
      .closePath();
  shape().fill(C.red);
  p.moveTo(6, -51)
    .bezierCurveTo(19, -50, 28, -42, 32, -27)
    .bezierCurveTo(30, -46, 20, -58, 2, -58)
    .closePath()
    .fill(C.redDark)
    .moveTo(0, -61)
    .bezierCurveTo(3, -69, 10, -71, 15, -70)
    .stroke(pen(2, C.redLight))
    .moveTo(8, -60)
    .quadraticCurveTo(22, -60, 29, -50)
    .stroke(pen(1.1, C.redDark));
  return shape().stroke(pen());
}

/** The helmet from the front, its chin at (0, 0), looking `t` to one side (0: at you). */
export function drawHelm(g: Graphics, t: number): Graphics {
  g.clear();
  const chin = t * 0.75;
  const far = Math.sign(t);
  // The jaw is one curve, used by the skull and by the visor, so they always meet.
  const jaw = (): Graphics =>
    g
      .bezierCurveTo(24.4, -13, 13 + t * 0.7, -4, chin, 0)
      .bezierCurveTo(-13 + t * 0.7, -4, -24.4, -13, -24.5, -25)
      .closePath();
  const skull = (): Graphics => {
    g.moveTo(-24.5, -25)
      .bezierCurveTo(-25.5, -43, -13, -52, t * 0.2, -55.5)
      .bezierCurveTo(13, -52, 25.5, -43, 24.5, -25);
    return jaw();
  };
  skull().stroke(pen(3.6));
  skull().fill(C.body);
  const crown = -53 + Math.abs(t) * 0.35;
  g.moveTo(8 + t, crown)
    .bezierCurveTo(17, -50, 25.5, -42, 24.5, -25)
    .lineTo(15 + t * 0.6, -25)
    .bezierCurveTo(17 + t * 0.6, -40, 13 + t, -48, 8 + t, crown)
    .closePath()
    .fill(C.shade)
    .moveTo(-18, -38)
    .quadraticCurveTo(-14, -46, -5, -49.5)
    .stroke(pen(3, C.light))
    .poly([-2.4 + t * 0.3, -54.4, 2.4 + t * 0.3, -54.4, 3.4 + t, -38, -3.4 + t, -38])
    .fill(C.black)
    .stroke(pen(1.1));
  // The slit it looks through stops at the edge of the helmet on the side it's facing.
  const left = Math.max(-21, -21 + t);
  const right = Math.min(21, 21 + t);
  g.moveTo(left, -36.4)
    .quadraticCurveTo(t, -40.5, right, -36.4)
    .lineTo(right + 0.6, -24)
    .quadraticCurveTo(9 + t, -22.4, t, -18.8)
    .quadraticCurveTo(-9 + t, -22.4, left - 0.6, -24)
    .closePath()
    .fill(SLIT)
    .stroke(pen(1.6));
  const visor = (): Graphics =>
    g
      .moveTo(-24.5, -25)
      .quadraticCurveTo(-9 + t, -22.4, t, -18.6)
      .quadraticCurveTo(9 + t, -22.4, 24.5, -25);
  visor();
  jaw().fill(0xd5dce8);
  g.moveTo(t, -18.6)
    .quadraticCurveTo(9 + t, -22.4, 24.5, -25)
    .bezierCurveTo(24.4, -13, 13 + t * 0.7, -4, chin, 0)
    .closePath()
    .fill(0x9aa4b8);
  visor().stroke(pen()).moveTo(t, -18.6).lineTo(chin, -0.6).stroke(pen(1.1, C.deep));
  for (const s of [-1, 1])
    for (const [x, y] of BREATHS) g.circle(s * x * (s === far ? 0.78 : 1) + t * 0.9, y, 1.05).fill(C.ink);
  for (const style of [pen(5), pen(2.6, C.red)])
    g.moveTo(-24, -36.2).quadraticCurveTo(t, -42.8, 24, -36.2).stroke(style);
  // Turned, only the near hinge shows, further into the cheek.
  for (const s of [-1, 1])
    if (s !== far) {
      const x = s * 23.4 + t * 0.7;
      g.circle(x, -25, 3.2)
        .fill(C.black)
        .stroke(pen(1.2))
        .circle(x - 0.7, -25.8, 0.9)
        .fill(C.blackLight);
    }
  return g;
}
const SLIT = 0x14151f;
const BREATHS = [
  [5, -13.6],
  [9, -14.8],
  [13, -16],
  [5.4, -9.2],
  [9.2, -10.4],
] as const;

// --- Seen from the side, facing right --------------------------------------------

export function drawSideTorso(): Graphics {
  const b = new Graphics()
    .poly([-8, -36, 8, -36, 9, -24, -9, -24])
    .fill(C.black)
    .stroke(pen())
    .moveTo(-8.4, -34)
    .lineTo(8.6, -34)
    .quadraticCurveTo(11.4, -28, 11, -23)
    .quadraticCurveTo(0, -18.6, -10.4, -23)
    .quadraticCurveTo(-10.4, -29, -8.4, -34)
    .closePath()
    .fill(C.body)
    .stroke(pen(1.4))
    .moveTo(-8.4, -34)
    .lineTo(-3, -34)
    .quadraticCurveTo(-5, -27, -4.4, -21.6)
    .lineTo(-10.4, -23)
    .quadraticCurveTo(-10.4, -29, -8.4, -34)
    .closePath()
    .fill(C.shade)
    .moveTo(-9.6, -28.6)
    .quadraticCurveTo(0, -25, 10.4, -28.6)
    .stroke(pen(1))
    .moveTo(-9.6, -24.2)
    .quadraticCurveTo(0, -20.4, 10.2, -24.2)
    .stroke(pen(1.2, C.red));
  const chest = (): Graphics =>
    b
      .moveTo(-7, -55)
      .quadraticCurveTo(1, -57.5, 7, -55)
      .bezierCurveTo(14.6, -50, 14.6, -41, 8.6, -33.5)
      .quadraticCurveTo(0, -31, -8, -33.5)
      .bezierCurveTo(-11.6, -40, -11.4, -49, -7, -55)
      .closePath();
  chest().fill(C.body);
  b.moveTo(-7, -55)
    .bezierCurveTo(-11.4, -49, -11.6, -40, -8, -33.5)
    .lineTo(-1, -32.4)
    .quadraticCurveTo(-5, -43, -2, -56.4)
    .closePath()
    .fill(C.shade);
  chest().stroke(pen(1.6));
  b.moveTo(9, -50)
    .quadraticCurveTo(11.4, -45, 9, -40)
    .stroke(pen(2, C.light))
    .moveTo(-9.6, -40)
    .quadraticCurveTo(2, -37.6, 12, -42)
    .stroke(pen(1.1));
  for (const style of [pen(4.4), pen(2, C.blackLight)])
    b.moveTo(-8.6, -34).quadraticCurveTo(0, -31, 8.8, -34).stroke(style);
  return b
    .roundRect(5.6, -36, 4, 5.4, 1.2)
    .fill(C.light)
    .stroke(pen(1.2))
    .poly([-7, -54, 7, -54, 6, -60, -6, -60])
    .fill(C.black)
    .stroke(pen(1.4));
}

/** The crest from the side, streaming back; `wind` goes up to about 1. */
export function drawSidePlume(p: Graphics, wind: number): Graphics {
  p.clear();
  const d = wind * 7;
  const shape = (): Graphics =>
    p
      .moveTo(6, -54)
      .bezierCurveTo(6, -73, -14, -80, -27 - d * 0.5, -70 + d * 0.6)
      .quadraticCurveTo(-23, -69, -22, -67)
      .bezierCurveTo(-36 - d, -66 + d, -43 - d, -54 + d, -42 - d * 1.3, -41 + d * 0.6)
      .quadraticCurveTo(-38 - d, -46, -34, -46)
      .bezierCurveTo(-40 - d, -36, -40 - d, -27, -35 - d * 1.3, -18 - d * 0.6)
      .bezierCurveTo(-31, -33, -23, -44, -12, -50)
      .closePath();
  shape().fill(C.red);
  p.moveTo(-12, -50)
    .bezierCurveTo(-23, -44, -31, -33, -35 - d * 1.3, -18 - d * 0.6)
    .bezierCurveTo(-35, -38, -24, -54, -4, -57)
    .closePath()
    .fill(C.redDark)
    .moveTo(0, -63)
    .bezierCurveTo(-4, -70, -12, -72, -18, -70)
    .stroke(pen(2, C.redLight))
    .moveTo(-10, -60)
    .quadraticCurveTo(-26, -58, -33 - d * 0.6, -46)
    .stroke(pen(1.1, C.redDark));
  return shape().stroke(pen());
}

/** The helmet from the side, its chin near (0, 0). */
export function drawSideHelm(): Graphics {
  const g = new Graphics();
  const shell = (): Graphics =>
    g
      .moveTo(-23, -26)
      .bezierCurveTo(-25.5, -45, -13, -55, 1, -55)
      .bezierCurveTo(13, -55, 22.5, -47, 23.6, -36)
      .lineTo(24, -24.6)
      .lineTo(27, -18)
      .quadraticCurveTo(25.6, -7, 14, -0.6)
      .quadraticCurveTo(5, 1.6, -5, -1)
      .bezierCurveTo(-15, -4, -22, -12, -23, -26)
      .closePath();
  shell().stroke(pen(3.6));
  shell().fill(C.body);
  g.moveTo(-23, -26)
    .bezierCurveTo(-22, -12, -15, -4, -5, -1)
    .quadraticCurveTo(-2, -0.3, 2, 0)
    .bezierCurveTo(-9, -8, -14, -18, -14, -30)
    .lineTo(-22.8, -34)
    .closePath()
    .fill(C.shade)
    .moveTo(-14, -42)
    .quadraticCurveTo(-9, -49.5, 0, -51)
    .stroke(pen(3, C.light))
    // The black ridge over the crown.
    .moveTo(-15, -50)
    .bezierCurveTo(-10, -54, -5, -55, 1, -55)
    .bezierCurveTo(11, -55, 20, -49, 23, -40.5)
    .lineTo(18.6, -40)
    .bezierCurveTo(16, -47, 9, -50.6, 1, -50.6)
    .bezierCurveTo(-5, -50.6, -9, -49.6, -13, -46.6)
    .closePath()
    .fill(C.black)
    .stroke(pen(1))
    .moveTo(-3, -36.6)
    .quadraticCurveTo(11, -39.4, 23.7, -36.6)
    .lineTo(24, -24.4)
    .quadraticCurveTo(12, -21.4, -4, -24.6)
    .closePath()
    .fill(SLIT)
    .stroke(pen(1.6));
  const visor = (): Graphics =>
    g
      .moveTo(-6, -25)
      .quadraticCurveTo(12, -21.4, 24, -24.6)
      .lineTo(27, -18)
      .quadraticCurveTo(25.6, -7, 14, -0.6)
      .quadraticCurveTo(6, 1.4, -2, -0.4)
      .quadraticCurveTo(-7, -11, -6, -25)
      .closePath();
  visor().fill(0xd5dce8);
  g.moveTo(27, -18)
    .quadraticCurveTo(25.6, -7, 14, -0.6)
    .quadraticCurveTo(6, 1.4, -2, -0.4)
    .lineTo(-3.6, -5)
    .quadraticCurveTo(16, -4.5, 27, -18)
    .closePath()
    .fill(0x9aa4b8);
  visor().stroke(pen());
  for (const [x, y] of [
    [22, -17.4],
    [18, -16.4],
    [14, -15.8],
    [20, -12.8],
    [16, -11.8],
  ])
    g.circle(x, y, 1.05).fill(C.ink);
  for (const style of [pen(5), pen(2.6, C.red)])
    g.moveTo(-23.4, -33.4).quadraticCurveTo(2, -41.6, 24, -36.6).stroke(style);
  return g.circle(-6.4, -26, 4).fill(C.black).stroke(pen(1.3)).circle(-7.4, -27, 1.1).fill(C.blackLight);
}

// --- The cape: redrawn as it blows ------------------------------------------------

/** From behind both shoulders. `wind` pushes it aside, `lift` raises its hem. */
export function drawCape(g: Graphics, wind: number, lift: number): Graphics {
  g.clear();
  const w = wind * 26;
  const l = lift * 22;
  const shape = (): Graphics =>
    g
      .moveTo(-12, -53)
      .bezierCurveTo(-22 - w * 0.2, -42, -27 - w * 0.8, -24 - l * 0.4, -27 - w, -6 - l)
      .lineTo(-21 - w, -10 - l)
      .lineTo(-16 - w, -3 - l)
      .lineTo(-9 - w * 0.9, -9 - l)
      .lineTo(-2 - w * 0.9, -2 - l)
      .lineTo(5 - w * 0.8, -8 - l)
      .lineTo(12 - w * 0.8, -3 - l * 0.9)
      .lineTo(18 - w * 0.7, -9 - l * 0.9)
      .lineTo(26 - w * 0.6, -5 - l * 0.8)
      .bezierCurveTo(26 - w * 0.4, -24 - l * 0.3, 21, -42, 12, -53)
      .closePath();
  shape().fill(C.redDark);
  shape().stroke(pen(1.6));
  for (const x of [-16, -7, 5, 15])
    g.moveTo(x * 0.7, -40)
      .quadraticCurveTo(x - w * 0.4, -24 - l * 0.3, x - w * 0.85, -13 - l)
      .stroke(pen(1, FOLD));
  return g
    .moveTo(-15, -46)
    .bezierCurveTo(-21 - w * 0.4, -34, -23 - w * 0.8, -22 - l * 0.4, -24 - w, -12 - l)
    .stroke(pen(1.5, C.red));
}
const FOLD = 0x5f0f1d;

/** From the side: it hangs from the back and trails behind. */
export function drawSideCape(g: Graphics, wind: number, flutter: number): Graphics {
  g.clear();
  const w = wind * 34;
  const l = wind * 13;
  const f = flutter;
  const shape = (): Graphics =>
    g
      .moveTo(2, -54)
      .quadraticCurveTo(-9, -54, -12, -44)
      .bezierCurveTo(-16 - w * 0.3, -32, -19 - w * 0.7, -20 - l + f, -22 - w, -5 - l + f * 2)
      .lineTo(-15 - w * 0.9, -8 - l + f * 1.6)
      .lineTo(-11 - w * 0.8, -2.5 - l + f)
      .lineTo(-5 - w * 0.65, -7 - l * 0.8)
      .lineTo(-w * 0.5, -3 - l * 0.7 - f)
      .quadraticCurveTo(5 - w * 0.2, -24, 6, -40)
      .closePath();
  shape().fill(C.redDark);
  return shape()
    .stroke(pen(1.6))
    .moveTo(-10, -42)
    .bezierCurveTo(-14 - w * 0.3, -31, -16 - w * 0.7, -20 - l + f, -18.6 - w * 0.95, -10 - l + f * 1.8)
    .stroke(pen(1.5, C.red))
    .moveTo(-5, -36)
    .quadraticCurveTo(-8 - w * 0.3, -22 - l * 0.4, -10 - w * 0.75, -9 - l + f)
    .stroke(pen(1, FOLD));
}

// --- The greatsword ---------------------------------------------------------------

/** From the middle of the grip to the tip of the blade. */
export const BLADE = 106;

/**
 * Drawn around the middle of its grip, blade up. `cut` hides that much of the
 * tip, for a sword stuck in the ground; `glow` lights up its runes.
 */
export function drawSword(g: Graphics = new Graphics(), cut = 0, glow = false): Graphics {
  g.clear();
  const end = -104 + cut;
  const blade = (): Graphics =>
    cut > 0
      ? g.poly([-7.5, -11, -7.5, end, 7.5, end, 7.5, -11])
      : g.poly([-7.5, -11, -8, -88, -6.4, -93, 0, -BLADE, 6.4, -93, 8, -88, 7.5, -11]);
  if (glow)
    for (const [width, alpha] of [
      [17, 0.13],
      [10, 0.25],
      [5, 0.5],
    ])
      blade().stroke({ width, color: C.glow, alpha, ...ROUND });
  blade().fill(C.body);
  if (cut > 0) g.rect(0, end, 7.5, -end - 11).fill(C.shade);
  else g.poly([0, -11, 0, -BLADE, 6.4, -93, 8, -88, 7.5, -11]).fill(C.shade);
  const top = cut > 0 ? end : -80;
  g.moveTo(-5.4, -14)
    .lineTo(-5.6, cut > 0 ? end : -88)
    .stroke(pen(1.3, C.light))
    .poly([-2.1, -12, -2.1, top, 0, cut > 0 ? top : top - 5, 2.1, top, 2.1, -12])
    .fill(C.black);
  for (let y = -21; y > top + 4; y -= 11)
    g.poly([0, y - 3.4, 1.5, y, 0, y + 3.4, -1.5, y]).fill(glow ? 0xffd9cf : C.red);
  blade().stroke(pen(1.7));
  for (const style of [pen(6.6), pen(4, C.red)]) g.moveTo(0, -4).lineTo(0, 12).stroke(style);
  for (let y = -3; y < 12; y += 3.6) g.moveTo(-2, y + 1.4).lineTo(2, y - 0.6);
  return g
    .stroke(pen(0.9, C.redDark))
    .poly([-17, -13.5, -13, -7, 13, -7, 17, -13.5, 11, -11.6, -11, -11.6])
    .fill(C.black)
    .stroke(pen())
    .poly([0, -14, 4, -9.4, 0, -4.8, -4, -9.4])
    .fill(C.red)
    .stroke(pen(1.1))
    .circle(-1, -10.4, 0.9)
    .fill(0xffc9cc)
    .circle(0, 15, 3.8)
    .fill(C.body)
    .stroke(pen(1.4))
    .circle(-1, 14, 1.1)
    .fill(C.light);
}

/** The path of the blade in the air: a crescent around (0, 0), from one angle to the other. */
export function drawSlash(
  radius: number,
  from: number,
  to: number,
  thick: number,
  { squash = 1, even = false }: { squash?: number; even?: boolean } = {},
): Graphics {
  const g = new Graphics();
  const steps = 36;
  for (const [k, color, alpha] of [
    [1.5, C.redDark, 0.35],
    [1, C.red, 0.85],
    [0.6, 0xff8f88, 0.95],
    [0.26, 0xffffff, 1],
  ] as const) {
    const points: number[] = [];
    const add = (angle: number, r: number): number => points.push(Math.cos(angle) * r, Math.sin(angle) * r * squash);
    for (let i = 0; i <= steps; i++) add(from + ((to - from) * i) / steps, radius);
    for (let i = steps; i >= 0; i--) {
      const u = i / steps;
      add(from + (to - from) * u, radius - thick * k * Math.sin(Math.PI * Math.pow(u, even ? 1 : 1.5)));
    }
    g.poly(points).fill({ color, alpha });
  }
  return g;
}

/** Cracks in the floor around (0, 0), `width` to each side; glowing when a blow leaves them hot. */
export function drawCrack(width: number, hot = false): Graphics {
  const g = new Graphics();
  const points: Point[] = [
    { x: -1, y: 1 },
    { x: -0.6, y: 5 },
    { x: -0.35, y: 2 },
    { x: 0, y: 7 },
    { x: 0.4, y: 3 },
    { x: 0.65, y: 6 },
    { x: 1, y: 1 },
  ];
  const path = (): Graphics => {
    points.forEach(({ x, y }, i) => (i ? g.lineTo(x * width, y) : g.moveTo(x * width, y)));
    for (const x of [-0.6, 0, 0.65]) g.moveTo(x * width, 5).lineTo(x * width * 1.25, 12);
    return g;
  };
  if (!hot) return path().stroke({ width: 2, color: 0x5d6b7d, ...ROUND });
  path().stroke({ width: 7, color: C.glow, alpha: 0.35, ...ROUND });
  return path().stroke({ width: 3, color: 0xffb3a5, ...ROUND });
}
