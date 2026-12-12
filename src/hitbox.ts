import type { Rect } from "./bridge";

/** Movement below this many CSS pixels is not worth a round trip to Rust. */
const TOLERANCE = 0.5;

export interface PetBounds {
  hitbox: Rect;
  body: Rect;
}

/**
 * Forwards the pet's bounds to the core, skipping updates that would not
 * change anything so an idle pet costs no IPC traffic at all.
 */
export class BoundsReporter {
  private last: PetBounds | null = null;

  constructor(private readonly send: (hitbox: Rect, body: Rect) => Promise<void>) {}

  report(bounds: PetBounds): void {
    if (this.last && sameRect(this.last.hitbox, bounds.hitbox) && sameRect(this.last.body, bounds.body)) {
      return;
    }
    this.last = bounds;
    this.send(bounds.hitbox, bounds.body).catch((error) => console.error("Could not report pet bounds:", error));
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
