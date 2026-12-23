/**
 * Wisp's body, with the two little souls that keep it company: white orbs
 * wrapped in dusk, one on each side. They bob in their own time and trail a
 * little behind when it moves.
 */
import { Container, Graphics, Rectangle } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp } from "../shared/math";
import type { BodyMotion } from "./spiderBody";

const DUSK = 0x9a8bb0;
const DUSK_LIGHT = 0xc3b7d3;
const INK = 0x3f3350;
const GREEN = 0x2fae7b;
const RED = 0xd8283f;

/** How far a soul drifts from its place, so the pet's own size never changes. */
const BOB = 2.6;
const LAG = 5;
const RADIUS = 11;

interface Soul {
  view: Graphics;
  home: Point;
  phase: number;
  lag: Point;
}

export class SoulBody extends Container {
  private readonly souls: Soul[];
  private clockMs = 0;

  constructor(body: Container) {
    super();
    this.souls = [
      { view: drawSoul(-1, drawRing), home: { x: -54, y: -42 }, phase: 0, lag: { x: 0, y: 0 } },
      { view: drawSoul(1, drawSmudge), home: { x: 55, y: -52 }, phase: 2.2, lag: { x: 0, y: 0 } },
    ];
    const layer = new Container();
    // Fixed, or the pet would jitter against walls as the souls sway.
    layer.boundsArea = new Rectangle(-68, -76, 137, 50);
    layer.addChild(...this.souls.map((soul) => soul.view));
    this.addChild(layer, body);
    this.place();
  }

  animate({ deltaMs, dx, dy, asleep }: BodyMotion): void {
    if (deltaMs <= 0) return;
    this.clockMs += deltaMs * (asleep ? 0.5 : 1);
    const follow = 1 - Math.exp(-deltaMs / 140);
    for (const { lag } of this.souls) {
      lag.x += (clamp((-dx / deltaMs) * 16, -LAG, LAG) - lag.x) * follow;
      lag.y += (clamp((-dy / deltaMs) * 16, -LAG, LAG) - lag.y) * follow;
    }
    this.place();
  }

  private place(): void {
    for (const { view, home, phase, lag } of this.souls) {
      const t = this.clockMs / 620 + phase;
      view.position.set(home.x + Math.cos(t * 0.6) * 1.2 + lag.x, home.y + Math.sin(t) * BOB + lag.y);
      view.rotation = Math.sin(t * 0.8) * 0.09;
    }
  }
}

/** An orb wrapped in dusk that ends in a curl, leaning away from the pet. */
function drawSoul(side: -1 | 1, drawMark: (g: Graphics) => void): Graphics {
  const g = new Graphics();
  const s = side;
  g.circle(0, 0, RADIUS + 1.5).fill({ color: DUSK_LIGHT, alpha: 0.3 });
  g.moveTo(-s * 10.6, 1)
    .bezierCurveTo(-s * 11, -8, -s * 5, -10, -s * 2.5, -13)
    .bezierCurveTo(-s * 0.5, -16, s * 2, -19, s * 7, -18)
    .bezierCurveTo(s * 4, -16.5, s * 4.2, -13.5, s * 6, -10.5)
    .bezierCurveTo(s * 9, -7.5, s * 11, -4, s * 10.6, 1)
    .bezierCurveTo(s * 10, 14.4, -s * 10, 14.4, -s * 10.6, 1)
    .closePath()
    .fill(DUSK)
    .stroke({ width: 1.8, color: INK, join: "round" })
    .moveTo(-s * 1, -11.4)
    .quadraticCurveTo(s * 0.4, -14.4, s * 3, -15.8)
    .stroke({ width: 1.2, color: DUSK_LIGHT, cap: "round" })
    .circle(0, 1.2, 8.7)
    .fill(0xfffdfb);
  drawMark(g);
  return g;
}

/** A dab of green, with loose brush strokes at the edges. */
function drawSmudge(g: Graphics): void {
  g.moveTo(-4.2, 0.2)
    .bezierCurveTo(-3.6, -3.4, 2.6, -3.8, 4.2, -0.8)
    .bezierCurveTo(5.4, 2.4, 2.4, 5.2, -0.6, 4.9)
    .bezierCurveTo(-3.8, 4.8, -5, 2.6, -4.2, 0.2)
    .closePath()
    .fill(GREEN)
    .moveTo(-5.2, -0.6)
    .quadraticCurveTo(-4, -3.2, -1.4, -3.8)
    .moveTo(5.4, 2.6)
    .quadraticCurveTo(4.4, 5, 1.8, 5.8)
    .stroke({ width: 1, color: GREEN, alpha: 0.75, cap: "round" })
    .moveTo(-2, 0.6)
    .quadraticCurveTo(-0.4, -1.4, 2, -0.6)
    .stroke({ width: 1.2, color: 0x8fe3c0, cap: "round" });
}

/** A red circle, empty in the middle. */
function drawRing(g: Graphics): void {
  g.circle(0, 1.2, 4.3).stroke({ width: 2.2, color: RED });
}
