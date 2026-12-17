/**
 * Pebble's stones: the ones that circle it while it meditates, the flat ones
 * it skips, and its whole family. All drawn around their own center, with a
 * dark outline and a lit top so they read on any wallpaper.
 */
import { Graphics } from "pixi.js";

/** A stone's colors: lit top, body, shaded side and outline. */
export interface StoneTone {
  light: number;
  body: number;
  shade: number;
  line: number;
}

export const GRANITE: StoneTone = { light: 0xc9ced8, body: 0xa9afbb, shade: 0x8c93a2, line: 0x4e5461 };
export const SANDSTONE: StoneTone = { light: 0xf3d9b1, body: 0xe0b98a, shade: 0xc4966a, line: 0x7d5433 };
export const SLATE: StoneTone = { light: 0xb4cbe6, body: 0x8fabcd, shade: 0x7089b0, line: 0x3b4f74 };
export const ROSE: StoneTone = { light: 0xf6cfd2, body: 0xe2a9b0, shade: 0xc5868f, line: 0x7f4752 };
export const JADE: StoneTone = { light: 0xc2e6cb, body: 0x97cba8, shade: 0x74ab88, line: 0x3a6a50 };
export const BASALT: StoneTone = { light: 0x949aab, body: 0x737a8d, shade: 0x5a6072, line: 0x2c303d };

export const STONE_TONES = [GRANITE, SANDSTONE, SLATE, ROSE, JADE, BASALT] as const;

/** Outline of a hand-picked lump: angle by angle, how far it sticks out (1: a perfect ellipse). */
const LUMPS = [
  [1, 0.96, 1.02, 0.97, 1.03, 0.95, 1, 0.98],
  [1.02, 0.93, 0.99, 1.04, 0.94, 1.02, 0.97, 1.03],
  [0.96, 1.03, 0.95, 1, 1.04, 0.98, 1.02, 0.94],
] as const;

/** A smooth closed shape through a lump's points. */
function lump(g: Graphics, rx: number, ry: number, shape: number): Graphics {
  const bumps = LUMPS[shape % LUMPS.length];
  const at = (i: number): [number, number] => {
    const k = ((i % 8) + 8) % 8;
    const a = (k / 8) * Math.PI * 2;
    return [Math.cos(a) * rx * bumps[k], Math.sin(a) * ry * bumps[k]];
  };
  const middle = (i: number): [number, number] => {
    const [a, b] = [at(i), at(i + 1)];
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  };
  const [x0, y0] = middle(-1);
  g.moveTo(x0, y0);
  for (let i = 0; i < 8; i++) {
    const [cx, cy] = at(i);
    const [x, y] = middle(i);
    g.quadraticCurveTo(cx, cy, x, y);
  }
  return g.closePath();
}

/** Half the height of a stone of radius `rx`, for landing on the floor and stacking. */
export const stoneHalfHeight = (rx: number, flat = 0.78): number => rx * flat * 0.94;

/** A plain stone. `flat` squeezes it: 0.78 is a pebble, 0.45 is one for skipping. */
export function drawStone(rx: number, tone: StoneTone = GRANITE, shape = 0, flat = 0.78): Graphics {
  const ry = rx * flat;
  const g = new Graphics();
  lump(g, rx, ry, shape).fill(tone.shade);
  // The body and the lit top sit a little higher, leaving the shade as a rim underneath.
  g.ellipse(-rx * 0.05, -ry * 0.14, rx * 0.88, ry * 0.8).fill(tone.body);
  g.ellipse(-rx * 0.14, -ry * 0.42, rx * 0.62, ry * 0.42).fill(tone.light);
  for (const [x, y, r] of [
    [0.5, 0.25, 0.06],
    [-0.55, 0.3, 0.05],
    [0.3, -0.5, 0.045],
  ]) {
    g.circle(x * rx, y * ry, Math.max(0.8, r * rx)).fill({ color: tone.line, alpha: 0.35 });
  }
  g.ellipse(-rx * 0.4, -ry * 0.55, rx * 0.17, ry * 0.13).fill({ color: 0xffffff, alpha: 0.8 });
  lump(g, rx, ry, shape).stroke({ width: Math.max(2, rx * 0.13), color: tone.line, join: "round" });
  return g;
}

/** What makes each relative its own stone. */
export type Trinket = "none" | "moustache" | "bow" | "glasses" | "moss" | "dummy";

/** One of the family: a stone with a little face, and something of its own. */
export function drawRelative(rx: number, tone: StoneTone, shape: number, trinket: Trinket, happy = false): Graphics {
  const g = drawStone(rx, tone, shape, 0.84);
  const ink = 0x232838;
  const ry = rx * 0.84;
  const eye = rx * 0.3;
  const eyeY = -ry * 0.1;
  const line = { width: Math.max(1.6, rx * 0.1), color: ink, cap: "round", join: "round" } as const;
  for (const s of [-1, 1]) {
    g.ellipse(s * rx * 0.55, ry * 0.2, rx * 0.15, rx * 0.09).fill({ color: 0xff7fa3, alpha: 0.6 });
    if (happy) {
      g.moveTo(s * eye - rx * 0.12, eyeY + rx * 0.05)
        .quadraticCurveTo(s * eye, eyeY - rx * 0.16, s * eye + rx * 0.12, eyeY + rx * 0.05)
        .stroke(line);
    } else {
      g.ellipse(s * eye, eyeY, rx * 0.11, rx * 0.15)
        .fill(ink)
        .circle(s * eye + rx * 0.035, eyeY - rx * 0.055, rx * 0.05)
        .fill(0xffffff);
    }
  }
  const mouthY = ry * 0.27;
  if (trinket === "moustache") {
    for (const s of [-1, 1]) {
      g.moveTo(0, mouthY - rx * 0.08)
        .bezierCurveTo(
          s * rx * 0.15,
          mouthY - rx * 0.2,
          s * rx * 0.36,
          mouthY - rx * 0.1,
          s * rx * 0.42,
          mouthY - rx * 0.14,
        )
        .bezierCurveTo(s * rx * 0.36, mouthY + rx * 0.14, s * rx * 0.1, mouthY + rx * 0.12, 0, mouthY)
        .closePath()
        .fill(0xf7f4ee)
        .stroke({ width: 1.2, color: ink, join: "round" });
    }
  } else if (trinket === "dummy") {
    g.circle(0, mouthY, rx * 0.17)
      .fill(0xffd166)
      .stroke({ width: 1.4, color: 0xa47a1e })
      .circle(0, mouthY, rx * 0.06)
      .fill(0xa47a1e);
  } else {
    g.moveTo(-rx * 0.12, mouthY - rx * 0.03)
      .quadraticCurveTo(0, mouthY + rx * 0.12, rx * 0.12, mouthY - rx * 0.03)
      .stroke(line);
  }
  if (trinket === "glasses") {
    for (const s of [-1, 1])
      g.circle(s * eye, eyeY, rx * 0.24)
        .fill({ color: 0xffffff, alpha: 0.22 })
        .stroke({ width: 1.6, color: 0x8a5a2b });
    g.moveTo(-rx * 0.08, eyeY)
      .lineTo(rx * 0.08, eyeY)
      .stroke({ width: 1.6, color: 0x8a5a2b });
  } else if (trinket === "bow") {
    const [x, y] = [rx * 0.38, -ry * 0.86];
    for (const s of [-1, 1])
      g.moveTo(x, y)
        .lineTo(x + s * rx * 0.34, y - rx * 0.2)
        .lineTo(x + s * rx * 0.34, y + rx * 0.2)
        .closePath()
        .fill(0xff6f9c)
        .stroke({ width: 1.4, color: 0xa8345c, join: "round" });
    g.circle(x, y, rx * 0.1)
      .fill(0xffa9c4)
      .stroke({ width: 1.2, color: 0xa8345c });
  } else if (trinket === "moss") {
    g.moveTo(-rx * 0.72, -ry * 0.58)
      .quadraticCurveTo(-rx * 0.4, -ry * 1.2, rx * 0.2, -ry * 1.06)
      .quadraticCurveTo(rx * 0.16, -ry * 0.74, -rx * 0.08, -ry * 0.82)
      .quadraticCurveTo(-rx * 0.2, -ry * 0.56, -rx * 0.4, -ry * 0.72)
      .quadraticCurveTo(-rx * 0.54, -ry * 0.42, -rx * 0.72, -ry * 0.58)
      .closePath()
      .fill(0x8fcd70)
      .stroke({ width: 1.6, color: 0x4a8a44, join: "round" });
  }
  return g;
}
