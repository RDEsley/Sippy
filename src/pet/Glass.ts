import { Container, Graphics, Rectangle } from "pixi.js";

import { clamp } from "../shared/math";
import { PALETTE } from "./palette";

const TOP = -36;
const BOTTOM = 0;
const TOP_HALF_WIDTH = 13;
const BOTTOM_HALF_WIDTH = 10;

/** Half the glass's width at height `y` (it tapers towards the bottom). */
function halfWidthAt(y: number): number {
  const t = (y - TOP) / (BOTTOM - TOP);
  return TOP_HALF_WIDTH + (BOTTOM_HALF_WIDTH - TOP_HALF_WIDTH) * t;
}

/**
 * The glass of water the pet holds out during a reminder. The water level
 * goes down when the pet is shaken or thrown, and the surface tilts against
 * the glass so the water looks like it stays level.
 */
export class Glass extends Container {
  private readonly shape = new Graphics();
  /** 0 (empty) to 1 (full). */
  private level = 1;
  private tilt = 0;
  private drawn = { level: -1, tilt: NaN };

  constructor() {
    super();
    this.addChild(this.shape);
    // The whole glass is clickable, not just its painted outline and water.
    this.hitArea = new Rectangle(-TOP_HALF_WIDTH - 8, TOP - 10, (TOP_HALF_WIDTH + 8) * 2, BOTTOM - TOP + 16);
    this.redraw();
  }

  get fill(): number {
    return this.level;
  }

  get isFull(): boolean {
    return this.level > 0.35;
  }

  /** Where water leaves the glass when it sloshes over the rim, locally. */
  get rim(): { x: number; y: number } {
    return { x: Math.sign(this.tilt || 1) * TOP_HALF_WIDTH, y: TOP };
  }

  refill(): void {
    this.level = 1;
    this.redraw();
  }

  /** Loses some water; returns how much was actually lost. */
  spill(amount: number): number {
    const before = this.level;
    this.level = clamp(this.level - amount, 0, 1);
    this.redraw();
    return before - this.level;
  }

  empty(): void {
    this.level = 0;
    this.redraw();
  }

  /** Tilts the water surface against the glass's own rotation (radians). */
  setTilt(rotation: number): void {
    this.tilt = clamp(rotation, -0.6, 0.6);
    this.redraw();
  }

  /** A standalone copy of the glass as it looks now, e.g. to throw it away. */
  snapshot(): Graphics {
    const copy = new Graphics();
    drawGlass(copy, this.level, this.tilt);
    return copy;
  }

  private redraw(): void {
    if (Math.abs(this.drawn.level - this.level) < 0.005 && Math.abs(this.drawn.tilt - this.tilt) < 0.01) return;
    this.drawn = { level: this.level, tilt: this.tilt };
    drawGlass(this.shape.clear(), this.level, this.tilt);
  }
}

function drawGlass(g: Graphics, level: number, tilt: number): void {
  const outline = [-TOP_HALF_WIDTH, TOP, TOP_HALF_WIDTH, TOP, BOTTOM_HALF_WIDTH, BOTTOM, -BOTTOM_HALF_WIDTH, BOTTOM];
  g.poly(outline).fill({ color: PALETTE.glass, alpha: 0.9 });

  if (level > 0.02) {
    // Water up to 2/3 of the glass when full, with a surface that leans
    // against the glass's rotation.
    const surface = BOTTOM - (BOTTOM - TOP) * 0.68 * level;
    const lean = Math.tan(-tilt) * 10;
    const leftY = clamp(surface - lean, TOP + 1, BOTTOM - 1);
    const rightY = clamp(surface + lean, TOP + 1, BOTTOM - 1);
    const inset = 1.5;
    g.poly([
      -halfWidthAt(leftY) + inset,
      leftY,
      halfWidthAt(rightY) - inset,
      rightY,
      BOTTOM_HALF_WIDTH - inset,
      BOTTOM,
      -BOTTOM_HALF_WIDTH + inset,
      BOTTOM,
    ]).fill(PALETTE.water);
    g.moveTo(-halfWidthAt(leftY) + inset + 1, leftY)
      .lineTo(halfWidthAt(rightY) - inset - 1, rightY)
      .stroke({ width: 1.5, color: PALETTE.shine, alpha: 0.7 });
  }

  g.poly(outline)
    .stroke({ width: 2, color: PALETTE.outline, join: "round" })
    .ellipse(-6, -14, 1.5, 6)
    .fill({ color: PALETTE.shine, alpha: 0.8 });
}
