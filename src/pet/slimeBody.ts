/**
 * Gloop's body: a clear dome of jelly with a darker core and two wet shines,
 * in flat colors and no outline. The dome leans back when it sets off and
 * swings past when it stops, with the core and a few bubbles sloshing inside.
 */
import { Container, Graphics, Rectangle } from "pixi.js";

import { clamp } from "../shared/math";
import type { BodyMotion } from "./spiderBody";

const JELLY = 0xc9e8f4;
const CORE = 0xa7c8ec;
const SHINE = 0xf9fdff;
/** Drawing units to pet units. */
const SCALE = 0.16;

/** Where each bubble rises, its size and how long it takes, in drawing units and ms. */
const BUBBLES = [
  { x: 215, r: 10, ms: 5200, delay: 0 },
  { x: 330, r: 7, ms: 4100, delay: 1700 },
  { x: 425, r: 12, ms: 6300, delay: 3100 },
] as const;

export class SlimeBody extends Container {
  private readonly drawing: Container;
  private readonly bubbles = BUBBLES.map(({ r }) => new Graphics().circle(0, 0, r).fill(SHINE));
  private clockMs = 0;
  private drift = 0;
  private swing = 0;
  private swingSpeed = 0;
  private fall = 0;

  constructor(
    jelly: Graphics,
    private readonly core: Graphics,
    private readonly shines: Container,
  ) {
    super();
    this.drawing = new Container({ children: [jelly, core, ...this.bubbles, shines] });
    this.drawing.pivot.set(303, 452);
    this.drawing.scale.set(SCALE);
    this.addChild(this.drawing);
    // Fixed, or it would jitter against walls as it sways.
    const { x, y, width, height } = this.getLocalBounds();
    this.boundsArea = new Rectangle(x, y, width, height);
    this.place();
  }

  animate({ deltaMs, dx, dy, asleep }: BodyMotion): void {
    if (deltaMs <= 0) return;
    this.clockMs += deltaMs * (asleep ? 0.4 : 1);
    const towards = (from: number, to: number, ms: number): number =>
      from + (to - from) * (1 - Math.exp(-deltaMs / ms));
    this.drift = towards(this.drift, clamp((dx / deltaMs) * 12, -1, 1), 90);
    this.fall = towards(this.fall, clamp((dy / deltaMs) * 2, -1, 1), 110);
    // Loose jelly: it swings past a few times before settling.
    for (let left = Math.min(deltaMs, 200); left > 0; left -= 16) {
      const step = Math.min(16, left) / 1000;
      this.swingSpeed += ((this.drift - this.swing) * 110 - this.swingSpeed * 6) * step;
      this.swing = clamp(this.swing + this.swingSpeed * step, -1.5, 1.5);
    }
    this.place();
  }

  private place(): void {
    const { clockMs, swing, fall } = this;
    // The feet lead and the top follows.
    this.drawing.skew.x = swing * 0.09 + Math.sin(clockMs / 1300) * 0.012;
    this.core.position.set(-swing * 20 + Math.sin(clockMs / 1500) * 5, -fall * 14 + Math.sin(clockMs / 1100) * 4);
    this.shines.position.set(swing * 7, fall * 5);
    this.bubbles.forEach((bubble, i) => {
      const { x, ms, delay } = BUBBLES[i];
      const t = ((clockMs + delay) % ms) / ms;
      bubble.position.set(x + Math.sin(t * 9 + i) * 9 - swing * 26 * t, 405 - t * 250);
      bubble.scale.set(0.6 + t * 0.4);
      bubble.alpha = Math.sin(t * Math.PI) * 0.6;
    });
  }
}

export function drawSlime(): SlimeBody {
  const jelly = new Graphics()
    .moveTo(-3, 300)
    .bezierCurveTo(-3, 140, 120, -6, 330, -6)
    .bezierCurveTo(500, -6, 612, 150, 612, 300)
    .bezierCurveTo(612, 400, 480, 452, 303, 452)
    .bezierCurveTo(110, 452, -3, 400, -3, 300)
    .closePath()
    .fill(JELLY);
  const core = new Graphics()
    .moveTo(140, 205)
    .bezierCurveTo(145, 140, 240, 78, 340, 78)
    .bezierCurveTo(420, 78, 520, 120, 520, 180)
    .bezierCurveTo(520, 240, 500, 275, 470, 292)
    .bezierCurveTo(455, 305, 499, 330, 499, 370)
    .bezierCurveTo(499, 420, 380, 433, 290, 433)
    .bezierCurveTo(160, 433, 58, 390, 58, 335)
    .bezierCurveTo(58, 295, 95, 275, 145, 280)
    .bezierCurveTo(200, 290, 235, 295, 260, 291)
    .bezierCurveTo(275, 285, 140, 270, 140, 205)
    .closePath()
    .fill(CORE)
    .ellipse(419, 156, 22, 12)
    .fill(JELLY);
  const shines = new Container({ children: [shine(193, 72, 122, 44, -0.42), shine(58, 177, 22, 42, 0.36)] });
  return new SlimeBody(jelly, core, shines);
}

function shine(x: number, y: number, rx: number, ry: number, angle: number): Graphics {
  const g = new Graphics().ellipse(0, 0, rx, ry).fill(SHINE);
  g.position.set(x, y);
  g.rotation = angle;
  return g;
}
