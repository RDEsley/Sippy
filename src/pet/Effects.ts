import { Container, Graphics, Text } from "pixi.js";

import type { Point } from "../shared/bridge";
import { pick, randomBetween } from "../shared/math";
import { PALETTE } from "./palette";

interface Particle {
  view: Container;
  vx: number;
  vy: number;
  gravity: number;
  spin: number;
  grow: number;
  lifeMs: number;
  maxLifeMs: number;
}

const CONFETTI_COLORS = [0x7fd4ff, PALETTE.water, PALETTE.blush, 0xffd166, 0x9b8cff] as const;

/**
 * Short-lived particles drawn in screen space around the pet: confetti
 * when you drink, a spray when it spits the cursor out, burp bubbles,
 * hearts, and so on. Kept out of the pet's own container so they never
 * count towards its clickable area.
 */
export class Effects extends Container {
  private readonly particles: Particle[] = [];

  constructor() {
    super();
    this.eventMode = "none";
  }

  update(deltaMs: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.lifeMs -= deltaMs;
      if (p.lifeMs <= 0) {
        p.view.destroy();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * deltaMs;
      p.view.x += p.vx * deltaMs;
      p.view.y += p.vy * deltaMs;
      p.view.rotation += p.spin * deltaMs;
      p.view.scale.set(p.view.scale.x + p.grow * deltaMs);
      p.view.alpha = Math.min(1, (p.lifeMs / p.maxLifeMs) * 2);
    }
  }

  /** Droplets spraying out of the mouth when the pet spits the cursor out. */
  spit(at: Point, dx: number, dy: number): void {
    const length = Math.hypot(dx, dy) || 1;
    for (let i = 0; i < 8; i++) {
      const drop = new Graphics().circle(0, 0, randomBetween(2, 3.5)).fill(PALETTE.water);
      const speed = randomBetween(0.3, 0.6);
      const wobble = randomBetween(-0.3, 0.3);
      this.spawn(drop, at, {
        vx: (dx / length) * speed + wobble,
        vy: (dy / length) * speed + wobble,
        gravity: 0.0012,
        lifeMs: 600,
      });
    }
  }

  /** A celebratory burst of confetti. */
  confetti(at: Point): void {
    for (let i = 0; i < 26; i++) {
      const piece = new Graphics().rect(-3, -1.5, 6, 3).fill(pick(CONFETTI_COLORS));
      const angle = randomBetween(-Math.PI * 0.9, -Math.PI * 0.1);
      const speed = randomBetween(0.25, 0.55);
      this.spawn(piece, at, {
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        gravity: 0.0012,
        spin: randomBetween(-0.02, 0.02),
        lifeMs: 1300,
      });
    }
  }

  /** Little bubbles floating up after a satisfied burp. */
  burp(at: Point): void {
    for (let i = 0; i < 5; i++) {
      const bubble = new Graphics()
        .circle(0, 0, randomBetween(2.5, 5))
        .fill({ color: PALETTE.glass, alpha: 0.5 })
        .stroke({ width: 1.2, color: PALETTE.outline, alpha: 0.8 });
      this.spawn(
        bubble,
        { x: at.x + randomBetween(-6, 6), y: at.y },
        {
          vx: randomBetween(-0.02, 0.02),
          vy: randomBetween(-0.07, -0.04),
          lifeMs: randomBetween(700, 1200),
        },
      );
    }
  }

  /** A heart floating up, when the pet is petted. */
  heart(at: Point): void {
    const heart = new Graphics()
      .moveTo(0, 4)
      .bezierCurveTo(-9, -2, -5, -10, 0, -5)
      .bezierCurveTo(5, -10, 9, -2, 0, 4)
      .fill(PALETTE.blush);
    this.spawn(heart, at, { vx: randomBetween(-0.02, 0.02), vy: -0.05, grow: 0.0004, lifeMs: 1100 });
  }

  /** A sleepy "z" drifting up and away. */
  snore(at: Point): void {
    const z = new Text({
      text: "z",
      style: { fontFamily: "Segoe UI, sans-serif", fontSize: 16, fontWeight: "700", fill: PALETTE.outline },
    });
    z.anchor.set(0.5);
    this.spawn(z, at, { vx: 0.025, vy: -0.035, grow: 0.0008, lifeMs: 1800 });
  }

  /** Little stars circling a dizzy pet. */
  star(at: Point): void {
    const star = new Graphics().star(0, 0, 5, 5, 2.2).fill(0xffd166);
    this.spawn(star, at, {
      vx: randomBetween(-0.06, 0.06),
      vy: randomBetween(-0.06, -0.02),
      spin: 0.01,
      lifeMs: 700,
    });
  }

  private spawn(
    view: Container,
    at: Point,
    motion: { vx?: number; vy?: number; gravity?: number; spin?: number; grow?: number; lifeMs: number },
  ): void {
    view.position.set(at.x, at.y);
    this.addChild(view);
    this.particles.push({
      view,
      vx: motion.vx ?? 0,
      vy: motion.vy ?? 0,
      gravity: motion.gravity ?? 0,
      spin: motion.spin ?? 0,
      grow: motion.grow ?? 0,
      lifeMs: motion.lifeMs,
      maxLifeMs: motion.lifeMs,
    });
  }
}
