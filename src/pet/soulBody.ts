/**
 * Wisp's body. In the air a dark cape opens behind it, a leg tucks up and its
 * two little souls circle around it; gliding along, its legs, arm and lantern
 * trail behind. Standing still, the souls bob at its sides in their own time.
 */
import { Container, Graphics, Rectangle } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp } from "../shared/math";
import type { BodyMotion } from "./spiderBody";

const WHITE = 0xffffff;
const INK = 0x3f3350;
const GREEN = 0x2fae7b;
const RED = 0xd8283f;

/** How far a soul bobs, and how far behind it falls when the pet moves. */
const BOB = 2.6;
const LAG = 11;
/** How far each leg swings from the knee in the air, in radians: one tucks up, the other trails. */
const BEND = [1.15, 0.16] as const;
/** The arm hanging at its side, and how much higher it goes in the air. */
const ARM_REST = 0.44;
const ARM_FLYING = 0.5;
/** The souls' path around the body in the air. */
const ORBIT = { x: 50, y: 11, middle: -36, speed: 0.0024 };
const CAPE = 0x1c1a27;
const CAPE_TRIM = 0xc4283c;

interface Soul {
  view: Graphics;
  home: Point;
  phase: number;
  lag: Point;
}

/** The pieces of the drawing, from back to front. */
export interface SoulBodyParts {
  back: Container;
  legs: readonly Container[];
  arm: Container;
  front: Container;
  lantern: Container;
  seal: Container;
}

export class SoulBody extends Container {
  private readonly souls: Soul[];
  private readonly cape = new Graphics();
  /** The souls pass behind the body and in front of it. */
  private readonly behind = new Container();
  private readonly ahead = new Container();
  private clockMs = 0;
  /** 0: standing, 1: flying. */
  private flight = 0;
  /** How fast it's moving sideways, from -1 to 1, smoothed. */
  private drift = 0;
  /** 0: standing, 1: on its way somewhere. */
  private walking = 0;
  private orbit = 0;
  private swing = 0;
  private swingSpeed = 0;

  constructor(private readonly parts: SoulBodyParts) {
    super();
    this.souls = [
      { view: drawSoul(-1, drawRing), home: { x: -54, y: -42 }, phase: 0, lag: { x: 0, y: 0 } },
      { view: drawSoul(1, drawSmudge), home: { x: 55, y: -52 }, phase: 2.2, lag: { x: 0, y: 0 } },
    ];
    // Fixed, or the pet would jitter against walls as its loose parts sway.
    this.behind.boundsArea = new Rectangle(-68, -76, 137, 50);
    this.ahead.boundsArea = this.behind.boundsArea;
    this.cape.boundsArea = new Rectangle(-44, -50, 88, 48);
    this.behind.addChild(...this.souls.map((soul) => soul.view));
    const { back, legs, arm, front, lantern, seal } = parts;
    this.addChild(this.behind, this.cape, back, ...legs, arm, front, lantern, this.ahead, seal);
    this.place();
  }

  animate({ deltaMs, dx, dy, gait, airborne, asleep }: BodyMotion): void {
    if (deltaMs <= 0) return;
    this.clockMs += deltaMs * (asleep ? 0.5 : 1);
    const vx = dx / deltaMs;
    const vy = dy / deltaMs;
    const follow = 1 - Math.exp(-deltaMs / 160);
    for (const { lag } of this.souls) {
      lag.x += (clamp(-vx * 70, -LAG, LAG) - lag.x) * follow;
      lag.y += (clamp(-vy * 40, -LAG, LAG) - lag.y) * follow;
    }
    this.drift += (clamp(vx * 18, -1, 1) - this.drift) * follow;
    this.flight += (Number(airborne) - this.flight) * (1 - Math.exp(-deltaMs / 130));
    this.walking = gait;
    // They start from their own sides every time it takes off.
    this.orbit = this.flight < 0.03 ? 0 : this.orbit + deltaMs * ORBIT.speed;

    // The lantern is a little pendulum, pushed by every move. Small steps keep it steady.
    const pull = this.drift * 0.55;
    for (let left = Math.min(deltaMs, 200); left > 0; left -= 16) {
      const step = Math.min(16, left) / 1000;
      this.swingSpeed += ((pull - this.swing) * 60 - this.swingSpeed * 3.2) * step;
      this.swing += this.swingSpeed * step;
    }
    this.place();
  }

  private place(): void {
    const { flight, drift, clockMs } = this;
    const { legs, arm, lantern } = this.parts;
    const glide = Math.abs(drift);
    legs.forEach((leg, i) => {
      const kick = Math.sin(clockMs / 260 + i * 1.8) * 0.09;
      // Gliding, both feet trail behind; hanging in the air, one tucks up.
      const trailing = drift * (0.55 + i * 0.15);
      leg.rotation = trailing + kick * Math.max(flight, glide) + flight * (1 - glide) * BEND[i];
    });
    arm.rotation =
      ARM_REST +
      Math.sin(clockMs / 900) * 0.03 +
      flight * (ARM_FLYING + Math.sin(clockMs / 330) * 0.12) +
      (drift > 0 ? drift * 0.4 : drift * 0.2);
    lantern.rotation = this.swing + Math.sin(clockMs / 800) * 0.04;

    this.souls.forEach(({ view, home, phase, lag }, i) => {
      const t = clockMs / 620 + phase;
      const angle = this.orbit + (i === 0 ? Math.PI : 0);
      const ring = {
        x: Math.cos(angle) * ORBIT.x,
        y: ORBIT.middle + Math.sin(angle) * ORBIT.y,
      };
      view.position.set(
        home.x + (ring.x - home.x) * flight + Math.cos(t * 0.6) * 1.2 + lag.x,
        home.y + (ring.y - home.y) * flight + Math.sin(t) * BOB + lag.y,
      );
      view.rotation = Math.sin(t * 0.8) * 0.09 - drift * 0.3;
      // Smaller on the far side of the ring.
      view.scale.set(1 + Math.sin(angle) * 0.14 * flight);
      const layer = flight > 0.5 && Math.sin(angle) > 0 ? this.ahead : this.behind;
      if (view.parent !== layer) layer.addChild(view);
    });
    this.drawCape();
  }

  /** The cape weaves itself out of nothing when it takes off, and streams behind it. */
  private drawCape(): void {
    const { cape, drift, clockMs } = this;
    const open = Math.max(this.flight, this.walking * 0.7, Math.abs(drift) * 0.85);
    cape.clear();
    cape.visible = open > 0.03;
    if (!cape.visible) return;
    cape.alpha = Math.min(1, open * 1.4);
    const wide = 17 + 25 * open;
    const hem = -46 + 39 * open;
    const wind = -drift * 24;
    const flap = (i: number): number => Math.sin(clockMs / 170 + i * 1.5) * 3 * open;
    const points = [-1, -0.5, 0, 0.5, 1].map((side, i) => ({
      x: side * wide + wind + flap(i) * 0.6,
      y: hem - Math.abs(side) * 4 + flap(i),
    }));
    const [a, b, c, d, e] = points;
    cape
      .moveTo(-12, -49)
      .quadraticCurveTo(-27 + wind * 0.4, -38, a.x, a.y)
      .quadraticCurveTo((a.x + b.x) / 2, a.y + 5, b.x, b.y)
      .quadraticCurveTo((b.x + c.x) / 2, b.y + 5, c.x, c.y)
      .quadraticCurveTo((c.x + d.x) / 2, c.y + 5, d.x, d.y)
      .quadraticCurveTo((d.x + e.x) / 2, d.y + 5, e.x, e.y)
      .quadraticCurveTo(27 + wind * 0.4, -38, 12, -49)
      .closePath()
      .fill(CAPE)
      .stroke({ width: 1.8, color: 0x17161f, join: "round" })
      .moveTo(a.x, a.y)
      .quadraticCurveTo((a.x + b.x) / 2, a.y + 5, b.x, b.y)
      .quadraticCurveTo((b.x + c.x) / 2, b.y + 5, c.x, c.y)
      .quadraticCurveTo((c.x + d.x) / 2, c.y + 5, d.x, d.y)
      .quadraticCurveTo((d.x + e.x) / 2, d.y + 5, e.x, e.y)
      .stroke({ width: 2.4, color: CAPE_TRIM, cap: "round", join: "round" });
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
