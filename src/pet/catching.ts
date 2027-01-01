/**
 * Catching a thrown pet before it lands. By the time a click arrives, a fast
 * pet is no longer where it was seen (and the overlay needs a moment to take
 * clicks at all), so in the air it can be caught a little around it, where it
 * just was and where it's heading.
 */
import type { Point, Rect } from "../shared/bridge";
import { clamp } from "../shared/math";

/** How far from its body a hand still gets it, in px. */
const SLACK = 26;
/** What you see, and click, is where it was up to this long ago. */
const BEHIND_MS = 90;
/** People also aim ahead of it, and the overlay has to be ready before it gets there. */
const AHEAD_MS = 60;
const READY_MS = 110;

/** A pet in the air: the middle of its body, its speed in px per ms and how far its body reaches. */
export interface Flyer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  reach: number;
}

/** The area that must take clicks for the pet to be caught. */
export function catchArea({ x, y, vx, vy, reach }: Flyer): Rect {
  const around = reach + SLACK;
  const xs = [x - vx * BEHIND_MS, x + vx * READY_MS];
  const ys = [y - vy * BEHIND_MS, y + vy * READY_MS];
  const left = Math.min(...xs) - around;
  const top = Math.min(...ys) - around;
  return { x: left, y: top, width: Math.max(...xs) + around - left, height: Math.max(...ys) + around - top };
}

/** Whether a click at `point` catches it: close to the path it's on right now. */
export function catches(point: Point, { x, y, vx, vy, reach }: Flyer): boolean {
  const speed = vx * vx + vy * vy;
  const ms = speed > 0 ? ((point.x - x) * vx + (point.y - y) * vy) / speed : 0;
  const t = clamp(ms, -BEHIND_MS, AHEAD_MS);
  return Math.hypot(point.x - (x + vx * t), point.y - (y + vy * t)) <= reach + SLACK;
}
