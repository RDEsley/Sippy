import type { Rect } from "../shared/bridge";

/**
 * The monitors' work areas inside the overlay. The pet walks on the bottom
 * edge of whichever work area it is over, so every monitor has its own floor.
 */
export class ScreenLayout {
  constructor(private areas: Rect[]) {}

  update(areas: Rect[]): void {
    if (areas.length > 0) this.areas = areas;
  }

  /** The work area under `x`, or the closest one. */
  areaAt(x: number): Rect {
    let best = this.areas[0];
    let bestDistance = Infinity;
    for (const area of this.areas) {
      const distance = x < area.x ? area.x - x : x > area.x + area.width ? x - (area.x + area.width) : 0;
      if (distance < bestDistance) {
        best = area;
        bestDistance = distance;
      }
    }
    return best;
  }

  /** Where the floor is at `x`: the bottom of that monitor's work area. */
  groundAt(x: number): number {
    const area = this.areaAt(x);
    return area.y + area.height;
  }

  /** A random spot to wander to, usually on the current monitor. */
  randomX(currentX: number, margin: number): number {
    const area =
      Math.random() < 0.8 ? this.areaAt(currentX) : this.areas[Math.floor(Math.random() * this.areas.length)];
    return area.x + margin + Math.random() * Math.max(0, area.width - margin * 2);
  }

  /** The horizontal range the pet may walk in. */
  get span(): { left: number; right: number } {
    return {
      left: Math.min(...this.areas.map((area) => area.x)),
      right: Math.max(...this.areas.map((area) => area.x + area.width)),
    };
  }
}
