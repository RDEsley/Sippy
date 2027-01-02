/** This close to the floor it simply lands: nobody hangs a hair above it, in px. */
const FLOOR_SNAP = 40;

/**
 * How high above its usual spot a weightless pet (Wisp) hangs. Let go of it
 * in mid-air and it stays there for good, until it's picked up and put down.
 */
export class Float {
  private height = 0;

  /** Px above where it normally hovers. */
  get altitude(): number {
    return this.height;
  }

  get isUp(): boolean {
    return this.height > 0;
  }

  hang(altitude: number): void {
    this.height = altitude < FLOOR_SNAP ? 0 : altitude;
  }

  /** Back to normal at once: picked up again, swapped for another pet... */
  reset(): void {
    this.height = 0;
  }
}
