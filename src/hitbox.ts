import type { Rect } from "./bridge";

/** Movement below this many CSS pixels is not worth a round trip to Rust. */
const TOLERANCE = 0.5;

/**
 * Forwards the pet's hitbox to the core, skipping updates that would not
 * change anything so an idle pet costs no IPC traffic at all.
 */
export class HitboxReporter {
  private last: Rect | null = null;

  constructor(private readonly send: (rect: Rect) => Promise<void>) {}

  report(rect: Rect): void {
    if (this.last && sameRect(this.last, rect)) return;
    this.last = rect;
    this.send(rect).catch((error) => console.error("Could not update hitbox:", error));
  }
}

function sameRect(a: Rect, b: Rect): boolean {
  return (
    Math.abs(a.x - b.x) < TOLERANCE &&
    Math.abs(a.y - b.y) < TOLERANCE &&
    Math.abs(a.width - b.width) < TOLERANCE &&
    Math.abs(a.height - b.height) < TOLERANCE
  );
}
