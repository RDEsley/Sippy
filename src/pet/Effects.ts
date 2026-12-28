import { Container, Graphics, Text } from "pixi.js";

import type { Point } from "../shared/bridge";
import { pick, randomBetween } from "../shared/math";
import { PALETTE } from "./palette";
import { sounds } from "./sounds";

export interface Particle {
  view: Container;
  vx: number;
  vy: number;
  gravity: number;
  spin: number;
  grow: number;
  /** Velocity kept per ms, for air resistance (1: none). */
  drag: number;
  lifeMs: number;
  maxLifeMs: number;
  /** How the particle fades: in its last half, steadily, or not at all. */
  fade: "end" | "linear" | "none";
  /** Bounces on the floor with this restitution (undefined: falls through). */
  bounce?: number;
  /** Lands and stays put instead of bouncing. */
  sticky?: boolean;
  /** Tips over onto its wide side once on the floor (an oval stone never rests standing up). */
  settles?: boolean;
  /** Distance from the drawing's center to its bottom, so it lands on the floor instead of sinking into it. */
  radius: number;
  /** Custom per-frame animation. */
  tick?: (particle: Particle, deltaMs: number) => void;
  onEnd?: (particle: Particle) => void;
}

export interface Motion {
  vx?: number;
  vy?: number;
  gravity?: number;
  spin?: number;
  grow?: number;
  drag?: number;
  lifeMs: number;
  fade?: Particle["fade"];
  bounce?: number;
  sticky?: boolean;
  settles?: boolean;
  radius?: number;
  /** Drawn in front of the pet instead of behind it. */
  front?: boolean;
  tick?: Particle["tick"];
  onEnd?: Particle["onEnd"];
}

const CONFETTI_COLORS = [0x7fd4ff, PALETTE.water, PALETTE.blush, 0xffd166, 0x9b8cff] as const;
const MAGIC_COLORS = [0xb48cff, 0x7cf0ff, 0xffd166, 0xff8fd8, 0xffffff] as const;
const PETAL_COLORS = [0xffffff, 0xffd6e8, 0xfff1a8, 0xd9c8ff, 0xbfe9ff] as const;
const STONE_COLORS = [0xc6ccd6, 0xa8aeba, 0x8d94a3] as const;
const EMBER_COLORS = [0xff7b3d, 0xffb347, 0xffe08a] as const;

/**
 * Short-lived particles drawn in screen space around the pet: confetti
 * when you drink, a spray when it spits the cursor out, wind while it
 * falls, splashes, goo, lightning and spells. Kept out of the pet's own
 * container so they never count towards its clickable area.
 */
export class Effects extends Container {
  /** Effects that pass in front of the pet: a tongue, bubbles, orbiting stones... */
  readonly front = new Container();
  private readonly particles: Particle[] = [];
  private readonly flashLayer = new Graphics();
  private flashMs = 0;
  private flashStrength = 0.3;
  private flashMaxMs = 1;
  private quake = { ms: 0, forMs: 1, px: 0 };

  /** Where the floor is at `x`, for particles that land. */
  floorAt: (x: number) => number = () => Infinity;
  /** The overlay's size, for full-screen flashes. */
  screenSize: () => { width: number; height: number } = () => ({ width: 0, height: 0 });

  constructor() {
    super();
    this.eventMode = "none";
    this.front.eventMode = "none";
    this.addChild(this.flashLayer);
  }

  get count(): number {
    return this.particles.length;
  }

  /** Shakes everything drawn here, for a heavy hit. */
  shake(px: number, forMs: number): void {
    this.quake = { ms: forMs, forMs, px };
  }

  update(deltaMs: number): void {
    this.quake.ms = Math.max(0, this.quake.ms - deltaMs);
    const jolt = this.quake.px * (this.quake.ms / this.quake.forMs);
    this.position.set(randomBetween(-jolt, jolt), randomBetween(-jolt, jolt));
    this.front.position.copyFrom(this.position);
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.lifeMs -= deltaMs;
      if (p.lifeMs <= 0) {
        p.onEnd?.(p);
        p.view.destroy({ children: true });
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * deltaMs;
      if (p.drag !== 1) {
        const keep = Math.pow(p.drag, deltaMs);
        p.vx *= keep;
        p.vy *= keep;
      }
      p.view.x += p.vx * deltaMs;
      p.view.y += p.vy * deltaMs;
      p.view.rotation += p.spin * deltaMs;
      if (p.grow) p.view.scale.set(Math.max(0, p.view.scale.x + p.grow * deltaMs));

      if (p.bounce !== undefined || p.sticky) {
        const floor = this.floorAt(p.view.x) - p.radius;
        if (p.view.y >= floor && p.vy > 0) {
          p.view.y = floor;
          if (p.sticky) {
            p.vx = 0;
            p.vy = 0;
            p.gravity = 0;
            p.spin = 0;
          } else {
            p.vy = -p.vy * (p.bounce ?? 0);
            p.vx *= 0.7;
            p.spin *= 0.6;
            if (Math.abs(p.vy) < 0.05) p.vy = 0;
          }
        }
        if (p.settles && p.view.y > floor - 3) {
          const flat = Math.round(p.view.rotation / Math.PI) * Math.PI;
          p.view.rotation += (flat - p.view.rotation) * Math.min(1, deltaMs * 0.012);
        }
      }

      p.tick?.(p, deltaMs);
      const life = p.lifeMs / p.maxLifeMs;
      if (p.fade === "end") p.view.alpha = Math.min(1, life * 2);
      else if (p.fade === "linear") p.view.alpha = life;
    }

    if (this.flashMs > 0) {
      this.flashMs = Math.max(0, this.flashMs - deltaMs);
      this.flashLayer.alpha = (this.flashMs / this.flashMaxMs) * this.flashStrength;
      this.flashLayer.visible = this.flashMs > 0;
    }
  }

  // --- Water and drinks ----------------------------------------------------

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

  /**
   * A splash of liquid flying in direction (dx, dy): drops that arc,
   * land on the floor and leave a small puddle.
   */
  splash(at: Point, dx: number, dy: number, color: number = PALETTE.water, count = 14, spread = 0.5): void {
    if (count >= 10) sounds.play("splash");
    const angle = Math.atan2(dy, dx);
    const strength = Math.min(1.4, Math.hypot(dx, dy) || 0.5);
    for (let i = 0; i < count; i++) {
      const size = randomBetween(2, 5);
      const drop = new Graphics()
        .circle(0, 0, size)
        .fill(color)
        .circle(-size * 0.3, -size * 0.3, size * 0.3)
        .fill({ color: PALETTE.shine, alpha: 0.7 });
      const a = angle + randomBetween(-spread, spread) * Math.PI;
      const speed = randomBetween(0.15, 0.45) * (0.6 + strength);
      this.spawn(drop, at, {
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 0.1,
        gravity: 0.0016,
        lifeMs: randomBetween(900, 1400),
        sticky: true,
        tick: (p) => {
          // Flatten into a little puddle once landed.
          if (p.vy === 0 && p.gravity === 0) p.view.scale.set(1.6, 0.45);
        },
      });
    }
  }

  /**
   * Water bursting against a wall: a film spreads over it, two waves run along
   * it, and little streams trickle down, each led by a fat drop.
   * @param side Where the wall is: -1 on the left, 1 on the right.
   * @param size Half the height of the film, in px.
   */
  wallSplash(at: Point, side: -1 | 1, color: number, size: number): void {
    const LIFE = 1900;
    const room = Math.max(0, this.floorAt(at.x) - at.y);
    const streams = Array.from({ length: 4 }, (_, i) => ({
      x: 2.5 + i * 3.5 + randomBetween(-1, 1),
      delay: randomBetween(120, 420),
      length: size * randomBetween(0.7, 1.6),
      width: randomBetween(2.4, 4),
    }));
    this.spawn(new Graphics(), at, {
      lifeMs: LIFE,
      front: true,
      tick: (p) => {
        const age = LIFE - p.lifeMs;
        const spread = 1 - Math.pow(1 - Math.min(1, age / 220), 3);
        const thin = 1 - Math.min(1, age / LIFE) * 0.65; // It drains away as it runs down.
        const h = size * spread;
        const depth = size * 0.3 * spread * thin;
        const wave = Math.sin(age / 60) * depth * 0.35 * Math.exp(-age / 350);
        const low = Math.min(h, room);
        const g = p.view as Graphics;
        g.clear();
        for (const { x, delay, length, width } of streams) {
          const run = 1 - Math.pow(1 - Math.min(1, Math.max(0, age - delay) / 1300), 2);
          if (run === 0) continue;
          const end = Math.min(room, low * 0.4 + length * run);
          g.moveTo(-side * x, 0)
            .lineTo(-side * x, end)
            .stroke({ width: width * thin, color, alpha: 0.75, cap: "round" })
            .circle(-side * x, end, width * 0.9)
            .fill(color)
            .circle(-side * x - 0.8, end - 1, width * 0.3)
            .fill({ color: PALETTE.shine, alpha: 0.8 });
        }
        g.moveTo(0, -h)
          .bezierCurveTo(-side * depth * 0.3, -h * 0.7, -side * (depth + wave), -h * 0.5, -side * depth, 0)
          .bezierCurveTo(-side * (depth - wave), low * 0.5, -side * depth * 0.4, low * 0.8, 0, low)
          .closePath()
          .fill({ color, alpha: 0.7 })
          .moveTo(-side * depth * 0.35, -h * 0.55)
          .quadraticCurveTo(-side * depth * 0.75, -h * 0.35, -side * depth * 0.7, -h * 0.05)
          .stroke({ width: 2, color: PALETTE.shine, alpha: 0.7 * thin, cap: "round" });
        // Waves racing along the wall, flat against it.
        for (const lag of [0, 110]) {
          const t = (age - lag) / 480;
          if (t <= 0 || t >= 1) continue;
          const reach = size * (0.5 + t * 1.2);
          const out = size * (0.2 + t * 0.35);
          g.moveTo(0, -reach)
            .bezierCurveTo(
              -side * out,
              -reach * 0.7,
              -side * out,
              Math.min(room, reach * 0.7),
              0,
              Math.min(room, reach),
            )
            .stroke({ width: 3 * (1 - t) + 0.5, color: PALETTE.shine, alpha: 0.85 * (1 - t) });
        }
      },
    });
  }

  /** Water drops dripping from a sloshing glass, or from a slime. */
  drip(at: Point, vx = 0, color: number = PALETTE.water): void {
    const drop = new Graphics().circle(0, 0, randomBetween(1.8, 3)).fill(color);
    this.spawn(drop, at, {
      vx: vx * 0.3 + randomBetween(-0.03, 0.03),
      vy: 0,
      gravity: 0.0015,
      lifeMs: 900,
      sticky: true,
    });
  }

  /** The pet's glass, flying away and breaking... well, bouncing. */
  flyingGlass(glass: Container, at: Point, vx: number, vy: number): void {
    this.spawn(glass, at, {
      vx,
      vy,
      gravity: 0.0022,
      spin: vx * 0.01 + randomBetween(-0.01, 0.01),
      drag: 0.9995,
      lifeMs: 2200,
      bounce: 0.35,
    });
  }

  /** A puddle of liquid on the floor that slowly dries out. */
  puddle(at: Point, color: number = PALETTE.water, width = 40): void {
    const puddle = new Graphics()
      .ellipse(0, 0, width / 2, 4)
      .fill({ color, alpha: 0.75 })
      .ellipse(-width / 6, -1, width / 8, 1.2)
      .fill({ color: PALETTE.shine, alpha: 0.6 });
    puddle.scale.set(0.2, 1);
    this.spawn(puddle, at, {
      lifeMs: 6000,
      tick: (p) => {
        const age = p.maxLifeMs - p.lifeMs;
        p.view.scale.x = Math.min(1, 0.2 + age / 300);
      },
    });
  }

  // --- Celebrations and feelings -------------------------------------------

  /** A celebratory burst of confetti. */
  confetti(at: Point, count = 26): void {
    sounds.play("chime");
    for (let i = 0; i < count; i++) {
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

  /** A big soap bubble that wobbles up and pops. */
  soapBubble(at: Point, vx = 0): void {
    const r = randomBetween(7, 14);
    const bubble = new Graphics()
      .circle(0, 0, r)
      .fill({ color: 0xe8f6ff, alpha: 0.18 })
      .stroke({ width: 1.5, color: 0x9be3ff, alpha: 0.9 })
      .moveTo(Math.cos(Math.PI * 1.1) * r * 0.65, Math.sin(Math.PI * 1.1) * r * 0.65) // No line to the middle.
      .arc(0, 0, r * 0.65, Math.PI * 1.1, Math.PI * 1.45)
      .stroke({ width: 2, color: PALETTE.shine, alpha: 0.9 });
    const phase = Math.random() * 10;
    this.spawn(bubble, at, {
      vx,
      vy: randomBetween(-0.06, -0.035),
      lifeMs: randomBetween(1800, 3200),
      fade: "none",
      front: true,
      tick: (p, deltaMs) => {
        p.vx *= Math.pow(0.9975, deltaMs); // Blown out, then it just floats.
        p.vx += Math.sin((p.maxLifeMs - p.lifeMs) / 220 + phase) * 0.0008;
      },
      onEnd: (p) => this.pop({ x: p.view.x, y: p.view.y }),
    });
  }

  /** A bubble popping: a quick ring and a few specks. */
  pop(at: Point): void {
    this.ring(at, 0x9be3ff, 16, 250, 1.5);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const speck = new Graphics().circle(0, 0, 1.4).fill(0xbfe9ff);
      this.spawn(speck, at, { vx: Math.cos(a) * 0.12, vy: Math.sin(a) * 0.12, lifeMs: 260 });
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
  snore(at: Point, size = 16, glyph = "z"): void {
    this.floatText(glyph, at, { size, color: PALETTE.outline, vx: 0.025, lifeMs: 1800 });
  }

  /** A floating symbol over the pet's head: "?", "!", "♪", "💢"... */
  emote(at: Point, symbol: string, color: number = PALETTE.outline): void {
    this.floatText(symbol, at, { size: 22, color, vx: 0, vy: -0.03, lifeMs: 1400, pop: true });
  }

  /** Musical notes, for a happy humming pet. */
  note(at: Point): void {
    this.floatText(pick(["♪", "♫", "♬"]), at, {
      size: 16,
      color: 0x9b8cff,
      vx: randomBetween(-0.03, 0.03),
      vy: -0.04,
      lifeMs: 1500,
    });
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

  // --- Motion and impacts --------------------------------------------------

  /**
   * Soft wind streaks rushing past a falling pet: thin, faint curves moving
   * against its motion, so the fall reads as fast but stays gentle.
   */
  wind(at: Point, vx: number, vy: number, spread: number): void {
    const speed = Math.hypot(vx, vy) || 1;
    const ux = vx / speed;
    const uy = vy / speed;
    const length = randomBetween(14, 30) * Math.min(1.6, 0.6 + speed);
    const side = randomBetween(-spread, spread);
    const start = {
      x: at.x - uy * side + ux * randomBetween(-10, 30),
      y: at.y + ux * side + uy * randomBetween(-10, 30),
    };
    const streak = new Graphics()
      .moveTo(0, 0)
      .quadraticCurveTo(-ux * length * 0.5 + uy * 3, -uy * length * 0.5 - ux * 3, -ux * length, -uy * length)
      .stroke({ width: randomBetween(1.2, 2), color: 0xffffff, alpha: 0.55, cap: "round" });
    this.spawn(streak, start, {
      vx: -vx * 0.35,
      vy: -vy * 0.35,
      lifeMs: randomBetween(280, 420),
      fade: "linear",
    });
  }

  /**
   * Puffs of dust where the pet hits the floor or a wall, rolling out to both
   * sides. `spread` is how far from the middle they start: the edges of
   * whatever landed, or they'd be hidden behind it.
   */
  dust(at: Point, normalX: number, normalY: number, count = 6, spread = 30): void {
    for (let i = 0; i < count; i++) {
      const r = randomBetween(4, 8);
      const puff = new Graphics()
        .circle(0, 0, r)
        .fill({ color: 0xcfc6b8, alpha: 0.85 })
        .circle(-r * 0.12, -r * 0.16, r * 0.82)
        .fill({ color: 0xfffaf1, alpha: 0.95 });
      const tangent = (i % 2 ? 1 : -1) * randomBetween(0.55, 1);
      this.spawn(
        puff,
        {
          x: at.x - normalY * tangent * spread + normalX * r,
          y: at.y + normalX * tangent * spread + normalY * r * 0.7,
        },
        {
          front: i % 3 === 0,
          vx: normalX * randomBetween(0.03, 0.08) + -normalY * tangent * 0.12,
          vy: normalY * randomBetween(0.03, 0.08) + normalX * tangent * 0.12,
          grow: 0.0012,
          drag: 0.996,
          lifeMs: randomBetween(400, 700),
          fade: "linear",
        },
      );
    }
  }

  /** Comic impact lines bursting from a point. */
  impact(at: Point, normalX: number, normalY: number): void {
    const base = Math.atan2(normalY, normalX);
    for (let i = 0; i < 5; i++) {
      const a = base + randomBetween(-1.1, 1.1);
      const line = new Graphics()
        .moveTo(0, 0)
        .lineTo(Math.cos(a) * 10, Math.sin(a) * 10)
        .stroke({ width: 2.5, color: 0xffd166, cap: "round" });
      this.spawn(
        line,
        { x: at.x + Math.cos(a) * 14, y: at.y + Math.sin(a) * 14 },
        { vx: Math.cos(a) * 0.15, vy: Math.sin(a) * 0.15, lifeMs: 220, fade: "linear" },
      );
    }
  }

  /**
   * An expanding ring, for shockwaves, pops and spells. `flatten` under 1 lays
   * it on the floor, like a ripple.
   */
  ring(at: Point, color: number, radius: number, durationMs: number, width = 3, flatten = 1): void {
    const ring = new Graphics().circle(0, 0, radius).stroke({ width, color });
    ring.scale.set(0.1);
    this.spawn(ring, at, {
      lifeMs: durationMs,
      fade: "linear",
      tick: (p) => {
        const k = 0.1 + (1 - p.lifeMs / p.maxLifeMs) * 0.9;
        p.view.scale.set(k, k * flatten);
      },
    });
  }

  /** Ripples spreading on the floor, as if it were water. */
  ripple(at: Point, color: number = 0x9be3ff, radius = 46): void {
    this.ring(at, color, radius, 620, 3.5, 0.24);
    this.ring(at, 0xffffff, radius * 0.6, 460, 2.5, 0.24);
  }

  /** Little chips of stone flying off something hard. */
  chips(
    at: Point,
    normalX: number,
    normalY: number,
    count = 6,
    colors: readonly number[] = STONE_COLORS,
    outline = 0x4e5461,
  ): void {
    const base = Math.atan2(normalY, normalX);
    for (let i = 0; i < count; i++) {
      const r = randomBetween(2.5, 4.5);
      const chip = new Graphics()
        .poly([-r, r * 0.3, -r * 0.3, -r * 0.9, r, -r * 0.2, r * 0.4, r * 0.8])
        .fill(pick(colors))
        .stroke({ width: 1.4, color: outline, join: "round" });
      const a = base + randomBetween(-1.15, 1.15);
      const speed = randomBetween(0.16, 0.36);
      this.spawn(chip, at, {
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 0.08,
        gravity: 0.0016,
        spin: randomBetween(-0.02, 0.02),
        lifeMs: randomBetween(800, 1200),
        bounce: 0.35,
        radius: r * 0.7,
        front: true,
      });
    }
  }

  /** A little label that floats up and fades, like "+10 💧" for a reward. */
  rewardLabel(at: Point, text: string, color = 0x23304d): void {
    const label = new Text({
      text,
      style: {
        fontFamily: "Segoe UI, Segoe UI Emoji, sans-serif",
        fontSize: 18,
        fontWeight: "900",
        fill: color,
        stroke: { color: 0xffffff, width: 4, join: "round" },
      },
    });
    label.anchor.set(0.5);
    label.scale.set(0.4);
    this.spawn(
      label,
      { x: at.x, y: at.y - 10 },
      {
        vy: -0.05,
        lifeMs: 1800,
        fade: "end",
        front: true,
        tick: (p) => {
          const age = p.maxLifeMs - p.lifeMs;
          p.view.scale.set(Math.min(1, 0.4 + age / 200) + Math.max(0, 0.15 - Math.abs(age - 260) / 900));
        },
      },
    );
  }

  /** A soft flash over the whole desktop, white unless told otherwise. */
  flash(durationMs = 220, color = 0xffffff, strength = 0.3): void {
    const { width, height } = this.screenSize();
    this.flashLayer.clear().rect(0, 0, width, height).fill(color);
    this.flashStrength = strength;
    this.flashMs = durationMs;
    this.flashMaxMs = durationMs;
    this.flashLayer.visible = true;
    this.addChild(this.flashLayer); // On top of everything else.
  }

  // --- Hobbies -------------------------------------------------------------

  /** Glittering sparkles, for magic. */
  sparkles(at: Point, count = 10, radius = 20, colors: readonly number[] = MAGIC_COLORS): void {
    for (let i = 0; i < count; i++) {
      const size = randomBetween(2.5, 5);
      const s = new Graphics().star(0, 0, 4, size, size * 0.35).fill(pick(colors));
      const a = Math.random() * Math.PI * 2;
      this.spawn(
        s,
        { x: at.x + Math.cos(a) * randomBetween(0, radius), y: at.y + Math.sin(a) * randomBetween(0, radius) },
        {
          vx: Math.cos(a) * randomBetween(0.02, 0.1),
          vy: Math.sin(a) * randomBetween(0.02, 0.1) - 0.02,
          spin: randomBetween(-0.01, 0.01),
          lifeMs: randomBetween(500, 900),
        },
      );
    }
  }

  /** A little flower that pops open and floats away: Lumi's favourite useless spell. */
  blossom(at: Point, colors: readonly number[] = PETAL_COLORS): void {
    const color = pick(colors);
    const r = randomBetween(4.5, 6.5);
    const flower = new Graphics();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      flower.ellipse(Math.cos(a) * r, Math.sin(a) * r, r * 0.75, r * 0.6).fill(color);
    }
    flower.circle(0, 0, r * 0.5).fill(0xffc84a);
    flower.scale.set(0);
    const drift = randomBetween(-0.025, 0.025);
    this.spawn(
      flower,
      { x: at.x + randomBetween(-8, 8), y: at.y + randomBetween(-6, 6) },
      {
        vx: drift,
        vy: -0.035,
        spin: drift * 0.12,
        lifeMs: 1500,
        tick: (p) => {
          const age = p.maxLifeMs - p.lifeMs;
          const t = Math.min(1, age / 260);
          p.view.scale.set(1 - (1 - t) * (1 - t) + Math.sin(Math.min(1, age / 420) * Math.PI) * 0.15);
        },
      },
    );
  }

  /** Petals drifting down, swaying like leaves. */
  petals(at: Point, count = 14, spread = 90, colors: readonly number[] = PETAL_COLORS): void {
    for (let i = 0; i < count; i++) {
      const petal = new Graphics().ellipse(0, 0, 4, 2.4).fill(pick(colors));
      const phase = Math.random() * Math.PI * 2;
      const sway = randomBetween(0.05, 0.09);
      this.spawn(
        petal,
        { x: at.x + randomBetween(-spread, spread), y: at.y - randomBetween(0, 50) },
        {
          vy: randomBetween(0.03, 0.06),
          lifeMs: randomBetween(1800, 2600),
          tick: (p, deltaMs) => {
            const age = p.maxLifeMs - p.lifeMs;
            p.view.x += Math.sin(phase + age / 300) * sway * deltaMs * 0.3;
            p.view.rotation = Math.sin(phase + age / 300) * 0.9;
          },
        },
      );
    }
  }

  /**
   * A tiny cartoon explosion: a hot flash, a ring and a cloud of smoke
   * puffs. Kaboo's way of saying something is great.
   */
  puff(at: Point, size = 1): void {
    sounds.play("pop");
    const flash = new Graphics()
      .star(0, 0, 8, 16 * size, 8 * size)
      .fill(0xffd166)
      .circle(0, 0, 7 * size)
      .fill(0xfff3c4);
    this.spawn(flash, at, { lifeMs: 220, grow: 0.003, spin: 0.004, fade: "linear" });
    this.ring(at, 0xff8a4c, 22 * size, 320, 2.5);
    // A soft cloud: overlapping puffs of uneven size, growing as they drift out.
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = randomBetween(6, 11) * size;
      const smoke = new Graphics()
        .circle(0, 0, r)
        .fill({ color: pick([0xf4efe8, 0xe8e0d6, 0xfffaf2]), alpha: 0.9 })
        .circle(-r * 0.3, -r * 0.3, r * 0.45)
        .fill({ color: 0xffffff, alpha: 0.6 });
      smoke.scale.set(0.5);
      const reach = randomBetween(0, 5) * size;
      this.spawn(
        smoke,
        { x: at.x + Math.cos(a) * reach, y: at.y + Math.sin(a) * reach },
        {
          vx: Math.cos(a) * randomBetween(0.025, 0.06) * size,
          vy: Math.sin(a) * randomBetween(0.025, 0.06) * size - 0.025,
          drag: 0.996,
          grow: 0.0014,
          lifeMs: randomBetween(550, 800),
          fade: "linear",
        },
      );
    }
    for (let i = 0; i < 5; i++) {
      const a = Math.random() * Math.PI * 2;
      const ember = new Graphics().circle(0, 0, 1.8).fill(pick(EMBER_COLORS));
      this.spawn(ember, at, {
        vx: Math.cos(a) * randomBetween(0.1, 0.2) * size,
        vy: Math.sin(a) * randomBetween(0.1, 0.2) * size - 0.05,
        gravity: 0.0005,
        lifeMs: 600,
      });
    }
  }

  /** A firework: a spark shoots up and bursts into a ring of stars. */
  firework(from: Point, height = 160, colors: readonly number[] = MAGIC_COLORS): void {
    const rocket = new Graphics().circle(0, 0, 2.6).fill(0xfff3c4);
    const flight = 520;
    this.spawn(rocket, from, {
      vx: randomBetween(-0.04, 0.04),
      vy: -height / flight,
      lifeMs: flight,
      fade: "none",
      tick: (p) => {
        if (Math.random() < 0.6) {
          const trail = new Graphics().circle(0, 0, 1.4).fill(0xffd166);
          this.spawn(trail, { x: p.view.x, y: p.view.y }, { vy: 0.02, lifeMs: 260, fade: "linear" });
        }
      },
      onEnd: (p) => {
        const at = { x: p.view.x, y: p.view.y };
        sounds.play("sparkle");
        this.ring(at, pick(colors), 34, 420, 2);
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          const speed = randomBetween(0.1, 0.16);
          const star = new Graphics().star(0, 0, 4, 3.6, 1.3).fill(pick(colors));
          this.spawn(star, at, {
            vx: Math.cos(a) * speed,
            vy: Math.sin(a) * speed,
            gravity: 0.00018,
            drag: 0.997,
            lifeMs: randomBetween(700, 1000),
          });
        }
      },
    });
  }

  /** Sparkles pulled in towards a point, for charging a spell. */
  charge(at: Point, radius = 60, colors: readonly number[] = MAGIC_COLORS): void {
    const a = Math.random() * Math.PI * 2;
    const from = { x: at.x + Math.cos(a) * radius, y: at.y + Math.sin(a) * radius };
    const s = new Graphics().star(0, 0, 4, 4, 1.4).fill(pick(colors));
    this.spawn(s, from, {
      vx: (at.x - from.x) / 350,
      vy: (at.y - from.y) / 350,
      lifeMs: 350,
      fade: "none",
      spin: 0.02,
    });
  }

  /** A magic explosion: flash, shockwaves and a storm of sparkles. */
  explosion(at: Point): void {
    sounds.play("boom");
    this.flash(260);
    this.ring(at, 0xffffff, 140, 500, 6);
    this.ring(at, 0xb48cff, 220, 700, 4);
    this.ring(at, 0x7cf0ff, 300, 900, 2);
    const core = new Graphics().circle(0, 0, 40).fill({ color: 0xfff3a6, alpha: 0.9 });
    this.spawn(core, at, { lifeMs: 300, grow: 0.004, fade: "linear" });
    for (let i = 0; i < 46; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = randomBetween(0.2, 0.8);
      const size = randomBetween(3, 7);
      const s = new Graphics().star(0, 0, 4, size, size * 0.35).fill(pick(MAGIC_COLORS));
      this.spawn(s, at, {
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        gravity: 0.0006,
        drag: 0.998,
        spin: randomBetween(-0.02, 0.02),
        lifeMs: randomBetween(800, 1500),
      });
    }
  }

  /** A glowing orb flying from one point to another, then calling back. */
  bolt(from: Point, to: Point, durationMs: number, color: number, onHit: () => void): void {
    const orb = new Graphics().circle(0, 0, 12).fill({ color, alpha: 0.35 }).circle(0, 0, 6).fill(0xffffff);
    const trail = (p: Particle): void => {
      if (Math.random() < 0.6) this.sparkles({ x: p.view.x, y: p.view.y }, 1, 4);
    };
    this.spawn(orb, from, {
      vx: (to.x - from.x) / durationMs,
      vy: (to.y - from.y) / durationMs,
      lifeMs: durationMs,
      fade: "none",
      tick: trail,
      onEnd: onHit,
    });
  }

  /** A jagged lightning bolt between two points. */
  lightning(from: Point, to: Point): void {
    sounds.play("zap");
    const bolt = new Graphics();
    const draw = (width: number, color: number, alpha: number): void => {
      bolt.moveTo(from.x, from.y);
      const steps = 9;
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        bolt.lineTo(
          from.x + (to.x - from.x) * t + randomBetween(-14, 14),
          from.y + (to.y - from.y) * t + randomBetween(-6, 6),
        );
      }
      bolt.lineTo(to.x, to.y).stroke({ width, color, alpha, join: "miter", cap: "round" });
    };
    draw(9, 0x9b8cff, 0.35);
    draw(4, 0xfff3a6, 1);
    draw(1.5, 0xffffff, 1);
    this.spawn(bolt, { x: 0, y: 0 }, { lifeMs: 260, fade: "linear" });
    this.ring(to, 0xfff3a6, 30, 300, 3);
    this.sparkles(to, 8, 10, [0xfff3a6, 0xffffff, 0x9be3ff]);
  }

  /** Raindrops falling from a cloud. */
  rain(at: Point, width: number): void {
    const drop = new Graphics().moveTo(0, 0).lineTo(-1.5, 10).stroke({ width: 2.4, color: 0x5aa9f5, cap: "round" });
    this.spawn(
      drop,
      { x: at.x + randomBetween(-width / 2, width / 2), y: at.y },
      {
        vx: -0.02,
        vy: 0.35,
        gravity: 0.0006,
        lifeMs: 900,
        fade: "none",
        tick: (p) => {
          if (p.view.y >= this.floorAt(p.view.x)) {
            p.lifeMs = 0;
            this.ring({ x: p.view.x, y: p.view.y }, 0x7fb8ff, 10, 260, 1.5, 0.35);
          }
        },
      },
    );
  }

  /** Bouncy balls (mini slimes...) with real floor bounces. */
  ball(at: Point, vx: number, vy: number, color: number, radius = 5, lifeMs = 2600): void {
    const ball = new Graphics()
      .circle(0, 0, radius)
      .fill(color)
      .stroke({ width: Math.max(1.2, radius * 0.14), color: 0x2a1812, alpha: 0.55 })
      .circle(-radius * 0.35, -radius * 0.35, radius * 0.3)
      .fill({ color: PALETTE.shine, alpha: 0.6 });
    this.spawn(ball, at, { vx, vy, gravity: 0.0018, spin: vx * 0.02, lifeMs, bounce: 0.6, radius });
  }

  /** Snowflakes drifting down. */
  snow(at: Point): void {
    const flake = new Graphics().star(0, 0, 6, 4.4, 1.7).fill(0xffffff).stroke({ width: 0.8, color: 0x8fc4ea });
    const phase = Math.random() * 10;
    this.spawn(flake, at, {
      vy: randomBetween(0.03, 0.06),
      spin: 0.003,
      lifeMs: 1600,
      sticky: true,
      radius: 2,
      tick: (p) => {
        if (p.vy === 0) return; // Settled on the floor.
        p.vx = Math.sin((p.maxLifeMs - p.lifeMs) / 200 + phase) * 0.04;
      },
    });
  }

  /** Crumbs flying off a snack. */
  crumbs(at: Point, color: number): void {
    for (let i = 0; i < 7; i++) {
      const crumb = new Graphics().rect(-1.5, -1.5, 3, 3).fill(color);
      this.spawn(crumb, at, {
        vx: randomBetween(-0.12, 0.12),
        vy: randomBetween(-0.25, -0.08),
        gravity: 0.0015,
        spin: randomBetween(-0.03, 0.03),
        lifeMs: 800,
        sticky: true,
      });
    }
  }

  /** Any drawing, falling with gravity and bouncing (snacks, needles...). */
  thing(view: Container, at: Point, motion: Motion): void {
    this.spawn(view, at, motion);
  }

  /** Removes a particle early (e.g. a snack that just got eaten). */
  remove(view: Container): void {
    const index = this.particles.findIndex((p) => p.view === view);
    if (index >= 0) this.particles[index].lifeMs = 0;
  }

  /**
   * Stops moving a particle and hands it over, still alive, so the caller can
   * put it somewhere else (e.g. in front of the pet, to be eaten).
   */
  release(view: Container): void {
    const index = this.particles.findIndex((p) => p.view === view);
    if (index >= 0) this.particles.splice(index, 1);
  }

  // --- Internals -----------------------------------------------------------

  private floatText(
    text: string,
    at: Point,
    options: { size: number; color: number; vx?: number; vy?: number; lifeMs: number; pop?: boolean },
  ): void {
    const label = new Text({
      text,
      style: {
        fontFamily: "Segoe UI, Segoe UI Emoji, sans-serif",
        fontSize: options.size,
        fontWeight: "800",
        fill: options.color,
        stroke: { color: 0xffffff, width: 3 },
      },
    });
    label.anchor.set(0.5);
    this.spawn(label, at, {
      vx: options.vx ?? 0,
      vy: options.vy ?? -0.035,
      grow: options.pop ? 0 : 0.0006,
      lifeMs: options.lifeMs,
      tick: options.pop
        ? (p) => {
            const age = p.maxLifeMs - p.lifeMs;
            p.view.scale.set(age < 160 ? 0.4 + (age / 160) * 0.9 : 1.3 - Math.min(0.3, (age - 160) / 400));
          }
        : undefined,
    });
  }

  private spawn(view: Container, at: Point, motion: Motion): void {
    view.position.set(at.x, at.y);
    if (motion.front) this.front.addChild(view);
    else this.addChildAt(view, Math.max(0, this.children.length - 1)); // Below the flash.
    this.particles.push({
      view,
      vx: motion.vx ?? 0,
      vy: motion.vy ?? 0,
      gravity: motion.gravity ?? 0,
      spin: motion.spin ?? 0,
      grow: motion.grow ?? 0,
      drag: motion.drag ?? 1,
      lifeMs: motion.lifeMs,
      maxLifeMs: motion.lifeMs,
      fade: motion.fade ?? "end",
      bounce: motion.bounce,
      sticky: motion.sticky,
      settles: motion.settles,
      radius: motion.radius ?? 0,
      tick: motion.tick,
      onEnd: motion.onEnd,
    });
  }
}
