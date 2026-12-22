/** Aracnídeo's silk: the thread it climbs and hangs from, and the little orb web it weaves. */
import { Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import type { PetHandle } from "./hobbies";

const SILK = 0xf4f1ff;
const SILK_EDGE = 0x8f83bd;

export interface Thread {
  cut(): void;
}

/** A thread from the top of the screen to `end`, followed on every frame until it's cut. */
export function hangThread(pet: PetHandle, end: () => Point): Thread {
  const view = new Graphics();
  const top = pet.screens.areaAt(pet.x).y - 10;
  const anchorX = pet.x;
  const draw = (): void => {
    const to = end();
    view.clear();
    // A darker edge first, so it reads on any wallpaper.
    for (const [width, color] of [
      [3.6, SILK_EDGE],
      [1.8, SILK],
    ])
      view.moveTo(anchorX, top).lineTo(to.x, to.y).stroke({ width, color, cap: "round" });
  };
  pet.effects.thing(view, { x: 0, y: 0 }, { lifeMs: 20_000, fade: "none", tick: draw });
  return { cut: () => pet.effects.remove(view) };
}

/** A small orb web around (0, 0), with dewdrops caught in it. */
export function drawWeb(radius: number): Graphics {
  const spokes = 8;
  const at = (i: number, r: number): Point => ({
    x: Math.cos((i / spokes) * Math.PI * 2) * r,
    y: Math.sin((i / spokes) * Math.PI * 2) * r,
  });
  const g = new Graphics();
  for (const [width, color] of [
    [3.4, SILK_EDGE],
    [1.6, SILK],
  ]) {
    for (let i = 0; i < spokes; i++) {
      const tip = at(i, radius);
      g.moveTo(0, 0).lineTo(tip.x, tip.y);
    }
    for (const ring of [0.3, 0.58, 0.86]) {
      for (let i = 0; i < spokes; i++) {
        const from = at(i, radius * ring);
        const to = at(i + 1, radius * ring);
        const sag = at(i + 0.5, radius * ring * 0.8);
        g.moveTo(from.x, from.y).quadraticCurveTo(sag.x, sag.y, to.x, to.y);
      }
    }
    g.stroke({ width, color, cap: "round" });
  }
  for (const [i, ring] of [
    [0, 0.86],
    [2, 0.58],
    [3, 0.86],
    [5, 0.86],
    [6, 0.3],
    [7, 0.58],
  ]) {
    const { x, y } = at(i, radius * ring);
    g.circle(x, y, 3.6)
      .fill(0x7fd4ff)
      .stroke({ width: 1.2, color: 0x2a8fd6 })
      .circle(x - 1, y - 1.2, 1.1)
      .fill(0xffffff);
  }
  return g;
}
