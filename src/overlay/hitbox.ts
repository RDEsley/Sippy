import type { Point, Rect } from "../shared/bridge";

/** Movement below this many CSS pixels is not worth a round trip to Rust. */
const TOLERANCE = 0.5;

export interface PetBounds {
  /** Null while the pet is away: the whole overlay is click-through. */
  hitbox: Rect | null;
  mouth: Point | null;
  /** Anything else to click, away from the pet. */
  extras: Rect[];
}

/**
 * Forwards the pet's position to the core, skipping updates that would
 * not change anything so an idle pet costs no IPC traffic at all.
 */
export class BoundsReporter {
  private last: PetBounds | null = null;

  constructor(private readonly send: (hitbox: Rect | null, mouth: Point | null, extras: Rect[]) => Promise<void>) {}

  report(bounds: PetBounds): void {
    if (
      this.last &&
      sameRect(this.last.hitbox, bounds.hitbox) &&
      samePoint(this.last.mouth, bounds.mouth) &&
      sameRects(this.last.extras, bounds.extras)
    ) {
      return;
    }
    this.last = bounds;
    this.send(bounds.hitbox, bounds.mouth, bounds.extras).catch((error) =>
      console.error("Could not report pet bounds:", error),
    );
  }
}

function samePoint(a: Point | null, b: Point | null): boolean {
  if (!a || !b) return a === b;
  return Math.abs(a.x - b.x) < TOLERANCE && Math.abs(a.y - b.y) < TOLERANCE;
}

function sameRects(a: Rect[], b: Rect[]): boolean {
  return a.length === b.length && a.every((rect, i) => sameRect(rect, b[i]));
}

function sameRect(a: Rect | null, b: Rect | null): boolean {
  if (!a || !b) return a === b;
  return samePoint(a, b) && Math.abs(a.width - b.width) < TOLERANCE && Math.abs(a.height - b.height) < TOLERANCE;
}
