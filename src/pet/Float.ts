/** How long a weightless pet hangs where it was let go, in ms. */
export const HANG_MS: readonly [number, number] = [12_000, 18_000];
/** Its fastest way down, in px per ms: a feather, not a stone. */
const SINK_SPEED = 0.075;
/** The way down starts and ends gently over this many px. */
const EASE_PX = 90;

/**
 * How high above its usual spot a weightless pet (Wisp) hangs. Let go of it
 * in mid-air and it stays there for a while, then sinks back to the floor.
 */
export class Float {
  private height = 0;
  private from = 0;
  private hangMs = 0;

  /** Px above where it normally hovers. */
  get altitude(): number {
    return this.height;
  }

  get isUp(): boolean {
    return this.height > 0;
  }

  /** On its way down, after hanging around. */
  get isSinking(): boolean {
    return this.isUp && this.hangMs <= 0;
  }

  /** Hangs at `altitude` px for `ms`, then sinks. */
  hang(altitude: number, ms: number): void {
    this.height = this.from = Math.max(0, altitude);
    this.hangMs = this.height > 0 ? ms : 0;
  }

  /** Back to normal at once: picked up again, swapped for another pet... */
  reset(): void {
    this.hang(0, 0);
  }

  /** True on the frame it touches down. */
  update(deltaMs: number): boolean {
    if (!this.isUp) return false;
    if (this.hangMs > 0) {
      this.hangMs -= deltaMs;
      return false;
    }
    const edge = Math.min(this.from - this.height, this.height);
    const pace = 0.25 + 0.75 * Math.min(1, edge / EASE_PX);
    this.height = Math.max(0, this.height - SINK_SPEED * pace * deltaMs);
    return this.height === 0;
  }
}
