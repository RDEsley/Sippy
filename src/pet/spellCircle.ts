/**
 * Spell circles: the glowing rings the magic users open when they cast.
 */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp } from "../shared/math";
import type { PetHandle } from "./hobbies";

const easeOut = (t: number): number => 1 - (1 - t) * (1 - t);

/**
 * A spell circle: rings, a six-pointed star, rune ticks and glyphs.
 */
export function spellCircle(radius: number, color: number): Graphics {
  const g = new Graphics();
  // A soft glow behind the lines, so the circle reads as light.
  g.circle(0, 0, radius).fill({ color, alpha: 0.07 });
  g.circle(0, 0, radius).stroke({ width: Math.max(6, radius * 0.14), color, alpha: 0.16 });
  g.circle(0, 0, radius).stroke({ width: 3, color, alpha: 0.9 });
  g.circle(0, 0, radius * 1.08).stroke({ width: 1.2, color, alpha: 0.55 });
  // Glyphs around the rim: little blocks and dots, like written runes.
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    const r = radius * 1.03;
    if (i % 4 === 0)
      g.circle(Math.cos(a) * r, Math.sin(a) * r, Math.max(1.5, radius * 0.025)).fill({ color, alpha: 0.9 });
    else
      g.moveTo(Math.cos(a - 0.04) * r, Math.sin(a - 0.04) * r)
        .lineTo(Math.cos(a + 0.04) * r, Math.sin(a + 0.04) * r)
        .stroke({ width: 1.6, color, alpha: 0.75 });
  }
  g.circle(0, 0, radius * 0.82).stroke({ width: 1.5, color, alpha: 0.8 });
  g.circle(0, 0, radius * 0.38).stroke({ width: 2, color, alpha: 0.8 });
  for (const offset of [0, Math.PI]) {
    const points: number[] = [];
    for (let i = 0; i < 3; i++) {
      const a = offset + (i / 3) * Math.PI * 2 - Math.PI / 2;
      points.push(Math.cos(a) * radius * 0.8, Math.sin(a) * radius * 0.8);
    }
    g.poly(points).stroke({ width: 1.8, color, alpha: 0.85, join: "round" });
  }
  // Runes between the two outer rings: little ticks and dots.
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r1 = radius * 0.86;
    const r2 = radius * (i % 3 === 0 ? 0.97 : 0.92);
    g.moveTo(Math.cos(a) * r1, Math.sin(a) * r1)
      .lineTo(Math.cos(a) * r2, Math.sin(a) * r2)
      .stroke({ width: 1.5, color, alpha: 0.8 });
  }
  g.circle(0, 0, radius * 0.08).fill({ color, alpha: 0.9 });
  return g;
}

/** Shows a spell circle at `at` for `lifeMs`: it opens, spins and fades out. */
export function castCircle(
  pet: Pick<PetHandle, "effects">,
  at: Point,
  radius: number,
  color: number,
  lifeMs: number,
  options: { flatten?: number; spin?: number; tilt?: number } = {},
): Container {
  // Holder (tilt) > squash (perspective) > circle (spin), so it spins as a circle seen at an angle.
  const holder = new Container();
  const squash = new Container();
  const circle = spellCircle(radius, color);
  squash.scale.set(1, options.flatten ?? 1);
  squash.addChild(circle);
  holder.addChild(squash);
  holder.rotation = options.tilt ?? 0;
  const spin = options.spin ?? 0.0012;
  pet.effects.thing(holder, at, {
    lifeMs,
    fade: "none",
    tick: (p, deltaMs) => {
      const age = p.maxLifeMs - p.lifeMs;
      const open = easeOut(clamp(age / 350, 0, 1));
      const close = clamp(p.lifeMs / 300, 0, 1);
      holder.scale.set(open * (0.85 + 0.15 * close));
      holder.alpha = Math.min(open, close);
      // Spin inside the flattened ellipse, so it stays a circle in perspective.
      circle.rotation += spin * deltaMs;
    },
  });
  return holder;
}
