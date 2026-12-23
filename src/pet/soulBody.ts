/**
 * Wisp's body: legs that bend when it takes off, and the two little souls
 * that keep it company, one on each side. They bob in their own time and
 * trail a little behind when it moves.
 */
import { Container, Graphics, Rectangle } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp } from "../shared/math";
import type { BodyMotion } from "./spiderBody";

const WHITE = 0xffffff;
const INK = 0x3f3350;
const GREEN = 0x2fae7b;
const RED = 0xd8283f;

/** How far a soul drifts from its place, so the pet's own size never changes. */
const BOB = 2.6;
const LAG = 5;
/** How far each leg swings from the knee in the air, in radians: one tucks up, the other trails. */
const BEND = [1.15, 0.16] as const;

interface Soul {
  view: Graphics;
  home: Point;
  phase: number;
  lag: Point;
}

export class SoulBody extends Container {
  private readonly souls: Soul[];
  private clockMs = 0;
  /** 0: standing, 1: legs up, flying. */
  private flight = 0;

  constructor(
    back: Container,
    private readonly legs: readonly Container[],
    front: Container,
    seal: Container = new Container(),
  ) {
    super();
    this.souls = [
      { view: drawSoul(-1, drawRing), home: { x: -54, y: -42 }, phase: 0, lag: { x: 0, y: 0 } },
      { view: drawSoul(1, drawSmudge), home: { x: 55, y: -52 }, phase: 2.2, lag: { x: 0, y: 0 } },
    ];
    const layer = new Container();
    // Fixed, or the pet would jitter against walls as the souls sway.
    layer.boundsArea = new Rectangle(-68, -76, 137, 50);
    layer.addChild(...this.souls.map((soul) => soul.view));
    this.addChild(layer, back, ...legs, front, seal);
    this.place();
  }

  animate({ deltaMs, dx, dy, airborne, asleep }: BodyMotion): void {
    if (deltaMs <= 0) return;
    this.clockMs += deltaMs * (asleep ? 0.5 : 1);
    const follow = 1 - Math.exp(-deltaMs / 140);
    for (const { lag } of this.souls) {
      lag.x += (clamp((-dx / deltaMs) * 16, -LAG, LAG) - lag.x) * follow;
      lag.y += (clamp((-dy / deltaMs) * 16, -LAG, LAG) - lag.y) * follow;
    }
    this.flight += (Number(airborne) - this.flight) * (1 - Math.exp(-deltaMs / 110));
    this.place();
  }

  private place(): void {
    this.legs.forEach((leg, i) => {
      leg.rotation = this.flight * (BEND[i] + Math.sin(this.clockMs / 260 + i * 1.8) * 0.09);
    });
    for (const { view, home, phase, lag } of this.souls) {
      const t = this.clockMs / 620 + phase;
      view.position.set(home.x + Math.cos(t * 0.6) * 1.2 + lag.x, home.y + Math.sin(t) * BOB + lag.y);
      view.rotation = Math.sin(t * 0.8) * 0.09;
    }
  }
}

/** A round white soul that ends in a curl, leaning away from the pet. */
function drawSoul(side: -1 | 1, drawMark: (g: Graphics) => void): Graphics {
  const g = new Graphics();
  const s = side;
  g.moveTo(-s * 10.6, 1)
    .bezierCurveTo(-s * 11, -8, -s * 5, -10, -s * 2.5, -13)
    .bezierCurveTo(-s * 0.5, -16, s * 2, -19, s * 7, -18)
    .bezierCurveTo(s * 4, -16.5, s * 4.2, -13.5, s * 6, -10.5)
    .bezierCurveTo(s * 9, -7.5, s * 11, -4, s * 10.6, 1)
    .bezierCurveTo(s * 10, 14.4, -s * 10, 14.4, -s * 10.6, 1)
    .closePath()
    .fill(WHITE)
    .stroke({ width: 1.6, color: INK, join: "round" });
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

/** A red circle painted with a dry brush: uneven, ragged at the edges and empty in the middle. */
function drawRing(g: Graphics): void {
  g.poly(ragged(5.2, 6, 34, 0.28))
    .fill(RED)
    .poly(ragged(2.7, 3.4, 26, 0.16))
    .fill(WHITE)
    // Where the bristles ran out of paint.
    .moveTo(-4.6, -1.6)
    .quadraticCurveTo(-3.6, -3.6, -1.6, -4)
    .moveTo(4.5, 3)
    .quadraticCurveTo(3.4, 5.2, 1.4, 5.7)
    .moveTo(2.9, -2.6)
    .lineTo(4.4, -3.9)
    .stroke({ width: 0.6, color: WHITE, cap: "round" })
    // Stray strokes around it.
    .moveTo(5.9, -2.4)
    .quadraticCurveTo(6.5, -0.4, 6.2, 1.4)
    .moveTo(-6, 3.6)
    .quadraticCurveTo(-5.2, 5.8, -3.6, 6.8)
    .stroke({ width: 0.7, color: RED, cap: "round" });
}

function ragged(rx: number, ry: number, points: number, rough: number): number[] {
  return Array.from({ length: points }, (_, i) => {
    const angle = (i / points) * Math.PI * 2;
    const wobble = Math.sin(i * 2.7) * rough + Math.sin(i * 1.3) * rough * 0.5;
    return [0.2 + Math.cos(angle) * (rx + wobble), 1.2 + Math.sin(angle) * (ry + wobble)];
  }).flat();
}

/** The paper seal on its cheek, with the character for "seal". It was meant to hold Wisp back. It doesn't. */
export function drawSeal(): Graphics {
  const g = new Graphics()
    .poly([-4.6, -6, 4.6, -6, 4.6, 6, -4.6, 6])
    .fill(0xfffaf0)
    .stroke({ width: 1.2, color: 0x5a3a36, join: "round" })
    // Left half: two stacked "earth" strokes.
    .moveTo(-3.5, -3.2)
    .lineTo(-0.5, -3.2)
    .moveTo(-3.8, -0.9)
    .lineTo(-0.2, -0.9)
    .moveTo(-3.5, 1.5)
    .lineTo(-0.5, 1.5)
    .moveTo(-3.8, 4)
    .lineTo(-0.2, 3.7)
    .moveTo(-2, -4.7)
    .lineTo(-2, 3.8)
    // Right half: a hook with a dot.
    .moveTo(0.4, -2)
    .lineTo(3.8, -2.3)
    .moveTo(2.7, -4.7)
    .lineTo(2.7, 4.2)
    .lineTo(1.6, 3.4)
    .moveTo(0.9, 0)
    .lineTo(1.5, 1.2)
    .stroke({ width: 0.95, color: RED, cap: "round", join: "round" });
  g.zIndex = 1; // Over the face, so the rosy cheeks stay under the paper.
  g.position.set(20.8, -59);
  g.rotation = 0.1;
  return g;
}
