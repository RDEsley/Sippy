export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

export function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

/** From `from` (t = 0) to `to` (t = 1). */
export function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}
