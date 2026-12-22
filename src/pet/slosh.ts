/** How much a body is stretched along each axis. */
export interface Stretch {
  x: number;
  y: number;
}

const SPREAD_MS = 130;
const GATHER_MS = 380;

/**
 * A slime hitting a wall moves like water in a bag: it bursts out flat, the
 * wave rocks back and forth until it calms down, it sags a little while it
 * oozes, and then it gathers itself back into a drop.
 * @param ageMs Time since the hit.
 * @param lengthMs How long it stays on the wall.
 */
export function wallSplat(ageMs: number, lengthMs: number): Stretch {
  const age = Math.min(Math.max(ageMs, 0), lengthMs);
  const spread = 1 - Math.pow(1 - Math.min(1, age / SPREAD_MS), 2);
  const wave = Math.cos(age / 75) * Math.exp(-age / 420) * 0.16;
  const sag = (age / lengthMs) * 0.1;
  const left = Math.min(1, (lengthMs - age) / GATHER_MS);
  const hold = spread * left * left * (3 - 2 * left);
  return { x: 1 - (0.52 + wave) * hold, y: 1 + (0.32 + wave + sag) * hold };
}
