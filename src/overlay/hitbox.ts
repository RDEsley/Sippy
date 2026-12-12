import type { Point, Rect } from "../shared/bridge";

/** Movement below this many CSS pixels is not worth a round trip to Rust. */
const TOLERANCE = 0.5;

export interface PetBounds {
  hitbox: Rect;
  mouth: Point;
}

/**
 * Forwards the pet's position to the core, skipping updates that would
 * not change anything so an idle pet costs no IPC traffic at all.
 */
export class BoundsReporter {
  private last: PetBounds | null = null;

  constructor(private readonly send: (hitbox: Rect, mouth: Point) => Promise<void>) {}

  report(bounds: PetBounds): void {
    if (this.last && sameRect(this.last.hitbox, bounds.hitbox) && samePoint(this.last.mouth, bounds.mouth)) {
      return;
    }
    this.last = bounds;
    this.send(bounds.hitbox, bounds.mouth).catch((error) => console.error("Could not report pet bounds:", error));
  }
}

function samePoint(a: Point, b: Point): boolean {
  return Math.abs(a.x - b.x) < TOLERANCE && Math.abs(a.y - b.y) < TOLERANCE;
}

function sameRect(a: Rect, b: Rect): boolean {
  return samePoint(a, b) && Math.abs(a.width - b.width) < TOLERANCE && Math.abs(a.height - b.height) < TOLERANCE;
}
