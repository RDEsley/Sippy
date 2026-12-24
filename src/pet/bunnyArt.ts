/** What Zip keeps in its zippers: a tray, a metal detector, two glow sticks, too many coins and a door. */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { PLUSH } from "./bunnyBody";

const pen = (width = 2.4, color: number = PLUSH.line) => ({ width, color, join: "round", cap: "round" }) as const;

const GOLD = 0xffcf4d;
const GOLD_DARK = 0xd9962b;
const GOLD_LINE = 0x7d5210;

/** A coin with a drop of water stamped on it. */
export function drawCoin(radius = 8): Graphics {
  const r = radius;
  const k = r / 8;
  return (
    new Graphics()
      .circle(0, 0, r)
      .fill(GOLD)
      .stroke(pen(Math.max(1.8, r * 0.13), GOLD_LINE))
      .circle(0, 0, r * 0.7)
      .stroke({ width: Math.max(1, r * 0.09), color: GOLD_DARK })
      .moveTo(0, -4 * k)
      .bezierCurveTo(1.8 * k, -1.4 * k, 3 * k, -0.4 * k, 3 * k, 1.2 * k)
      .bezierCurveTo(3 * k, 4.4 * k, -3 * k, 4.4 * k, -3 * k, 1.2 * k)
      .bezierCurveTo(-3 * k, -0.4 * k, -1.8 * k, -1.4 * k, 0, -4 * k)
      .fill(GOLD_DARK)
      // Start the shine on its own, or a line would join it to the drop.
      .moveTo(Math.cos(-2.7) * r * 0.82, Math.sin(-2.7) * r * 0.82)
      .arc(0, 0, r * 0.82, -2.7, -1.9)
      .stroke({ width: Math.max(1.2, r * 0.13), color: 0xfff6d6, cap: "round" })
  );
}

/** The tray, held by its rim at (±33, 0): a stack of pancakes and a cup of tea. */
export class Tray extends Container {
  readonly pancakes = new Container();
  private readonly steam = new Graphics();
  private clockMs = 0;

  constructor() {
    super();
    const tray = new Graphics()
      .ellipse(0, 0, 35, 7)
      .fill(0xaeb8ca)
      .stroke(pen())
      .ellipse(0, -1.2, 28, 4.4)
      .fill(0xdfe6f0);
    const plate = new Graphics().ellipse(-13, -2, 17, 3.8).fill(0xffffff).stroke(pen(1.8));
    this.pancakes.addChild(drawPancakes());
    this.pancakes.position.set(-13, -4);
    const cup = new Graphics()
      .ellipse(17, -1.6, 11, 2.8)
      .fill(PLUSH.red)
      .stroke(pen(1.8))
      .ellipse(26, -9, 4, 4)
      .stroke(pen(4.4))
      .ellipse(26, -9, 4, 4)
      .stroke(pen(1.8, PLUSH.red))
      .moveTo(8.5, -15)
      .quadraticCurveTo(9.5, -2.5, 17, -2.5)
      .quadraticCurveTo(24.5, -2.5, 25.5, -15)
      .closePath()
      .fill(PLUSH.red)
      .stroke(pen(2.2))
      .ellipse(17, -15, 8.5, 2.5)
      .fill(0xc4713a)
      .stroke(pen(1.8));
    this.addChild(tray, plate, this.pancakes, cup, this.steam);
  }

  update(deltaMs: number): void {
    this.clockMs += deltaMs;
    const g = this.steam.clear();
    for (const [x, late] of [
      [14, 0],
      [20, 0.5],
    ]) {
      const t = (this.clockMs / 1700 + late) % 1;
      const y = -19 - t * 11;
      const bend = Math.sin(this.clockMs / 260 + late * 9) * 2;
      g.moveTo(x, y)
        .bezierCurveTo(x + 3 + bend, y - 3, x - 3 + bend, y - 6, x + bend, y - 9)
        .stroke({ width: 2.2, color: 0xffffff, alpha: Math.sin(t * Math.PI) * 0.9, cap: "round" });
    }
  }
}

/** Three pancakes with butter and syrup, sitting on (0, 0). */
function drawPancakes(): Graphics {
  const g = new Graphics();
  for (let i = 0; i < 3; i++) {
    const y = -i * 5;
    g.roundRect(-13 + (i % 2), y - 5, 26, 6, 3)
      .fill(0xe9a552)
      .stroke(pen(2, 0x6b3d1c));
  }
  return g
    .ellipse(0, -14.6, 12, 3.2)
    .fill(0xf8d08a)
    .moveTo(-9, -14.6)
    .bezierCurveTo(-6, -18, 7, -18, 9.5, -14.6)
    .bezierCurveTo(10, -8, 6.5, -6, 6, -12)
    .bezierCurveTo(4, -11, 2, -11, 0.5, -12)
    .bezierCurveTo(0, -3, -5, -3, -5, -11.5)
    .quadraticCurveTo(-8, -11.5, -9, -14.6)
    .fill(0xb5601f)
    .poly([-3.5, -17.5, 2.5, -18.5, 4, -15.5, -2.5, -14.5])
    .fill(0xfff0a3)
    .stroke(pen(1.4, 0x9a6a1c));
}

/** From its grip at (0, 0) to the coil on the floor, `reach` px away and `drop` px down. */
export function drawDetector(g: Graphics, reach: number, drop: number, lit: boolean): void {
  g.clear();
  const back = { x: -reach * 0.3, y: -drop * 0.3 };
  for (const style of [pen(7), pen(2.8, 0xb9c6d6)])
    g.moveTo(back.x, back.y)
      .lineTo(reach, drop - 3)
      .stroke(style);
  g.ellipse(reach, drop - 2.5, 15, 4.6)
    .fill(PLUSH.red)
    .stroke(pen())
    .ellipse(reach, drop - 3, 7.5, 2)
    .fill(PLUSH.redShade);
  // The box with the light that says there's something down there.
  g.roundRect(back.x - 7, back.y - 7, 15, 11, 3.5)
    .fill(PLUSH.cream)
    .stroke(pen(2.2))
    .circle(back.x + 0.5, back.y - 1.5, 2.6)
    .fill(lit ? 0xff5f6d : 0x8a5560);
  if (lit) g.circle(back.x + 0.5, back.y - 1.5, 6).fill({ color: 0xff5f6d, alpha: 0.35 });
}

/** A glow stick held at (0, 0), pointing up. */
export function drawGlowStick(color: number): Graphics {
  return new Graphics()
    .roundRect(-8, -47, 16, 42, 8)
    .fill({ color, alpha: 0.16 })
    .roundRect(-6, -45, 12, 38, 6)
    .fill({ color, alpha: 0.25 })
    .roundRect(-3.6, -42, 7.2, 36, 3.6)
    .fill(color)
    .stroke({ width: 1.6, color: 0xffffff, alpha: 0.75 })
    .roundRect(-1.3, -39, 2.6, 28, 1.3)
    .fill({ color: 0xffffff, alpha: 0.9 })
    .roundRect(-3.8, -7, 7.6, 13, 2.6)
    .fill(0x3a3454)
    .stroke(pen(2));
}

/** Where the top of a glow stick has just been, as a ribbon of light. */
export function drawTrail(g: Graphics, points: readonly Point[], color: number): void {
  for (let i = 1; i < points.length; i++) {
    const k = i / points.length;
    g.moveTo(points[i - 1].x, points[i - 1].y)
      .lineTo(points[i].x, points[i].y)
      .stroke({ width: 1 + 8 * k, color, alpha: 0.5 * k * k, cap: "round" });
  }
}

/** How tall the way in and out is. */
export const DOOR_HEIGHT = 148;

/** A zipper in the middle of nowhere, standing on (0, 0) and open from 0 to 1, with the pull at `slide` (0: top). */
export function drawDoor(g: Graphics, open: number, slide: number): void {
  g.clear();
  const h = DOOR_HEIGHT;
  const cut = Math.max(0.02, slide) * h;
  const wide = 44 * open;
  const edge = (t: number): number => Math.sin(Math.PI * Math.pow(t, 0.85)) * wide;
  const at = (t: number): number => -h + cut * t;
  const N = 22;
  if (open > 0.02) {
    const rim: number[] = [];
    for (let i = 0; i <= N; i++) rim.push(-edge(i / N), at(i / N));
    for (let i = N; i >= 0; i--) rim.push(edge(i / N), at(i / N));
    g.poly(rim).fill(PLUSH.dark);
    for (const [x, t, r] of [
      [-0.45, 0.3, 1.6],
      [0.35, 0.22, 1.2],
      [0.5, 0.5, 1.8],
      [-0.3, 0.6, 1.1],
      [0.1, 0.42, 1.3],
      [0.2, 0.75, 1.5],
    ] as const)
      g.star(x * edge(t), at(t), 4, r * 2.2, r * 0.8);
    g.fill({ color: PLUSH.glow, alpha: 0.9 });
  }
  for (const s of [-1, 1]) {
    for (const style of [pen(7.4), pen(3.4, PLUSH.red)]) {
      g.moveTo(0, at(0));
      for (let i = 1; i <= N; i++) g.lineTo(s * edge(i / N), at(i / N));
      g.stroke(style);
    }
    for (let i = 1; i < N; i++) g.moveTo(s * edge(i / N), at(i / N)).lineTo(s * (edge(i / N) - 4.5), at(i / N));
    g.stroke(pen(2, PLUSH.brass));
  }
  const y = at(1);
  g.roundRect(-5, y - 5, 10, 8, 2.5)
    .fill(PLUSH.brass)
    .stroke(pen(2))
    .moveTo(0, y + 2)
    .bezierCurveTo(3, y + 7, 6, y + 9, 6, y + 13)
    .bezierCurveTo(6, y + 20, -6, y + 20, -6, y + 13)
    .bezierCurveTo(-6, y + 9, -3, y + 7, 0, y + 2)
    .fill(PLUSH.brass)
    .stroke(pen(2));
}
