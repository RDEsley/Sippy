import { Container, Graphics } from "pixi.js";

/**
 * Temporary character: a hand-drawn water droplet built from vector
 * shapes, used until the sprite-sheet art pipeline is in place.
 *
 * Everything is drawn around the character's feet at (0, 0), so scaling
 * the returned container squashes and stretches it from the ground up.
 */

const COLORS = {
  body: 0x5ec8ff,
  outline: 0x2a8fd6,
  shine: 0xffffff,
  ink: 0x1b2a4a,
  blush: 0xff8fb1,
} as const;

/** Height of the droplet in CSS pixels. */
export const DROPLET_HEIGHT = 96;
const HALF_WIDTH = 40;

export interface DropletParts {
  body: Container;
  /** Kept separate so the eyes can blink by scaling vertically. */
  eyes: Container;
}

export function createDroplet(): DropletParts {
  const body = new Container();

  const shape = new Graphics()
    .moveTo(0, -DROPLET_HEIGHT)
    .bezierCurveTo(14, -72, HALF_WIDTH, -56, HALF_WIDTH, -34)
    .bezierCurveTo(HALF_WIDTH, -12, 22, 0, 0, 0)
    .bezierCurveTo(-22, 0, -HALF_WIDTH, -12, -HALF_WIDTH, -34)
    .bezierCurveTo(-HALF_WIDTH, -56, -14, -72, 0, -DROPLET_HEIGHT)
    .closePath()
    .fill(COLORS.body)
    .stroke({ width: 3, color: COLORS.outline, join: "round" });

  const shine = new Graphics()
    .ellipse(-18, -52, 5, 10)
    .fill({ color: COLORS.shine, alpha: 0.75 })
    .circle(-15, -66, 2.5)
    .fill({ color: COLORS.shine, alpha: 0.75 });

  const cheeks = new Graphics()
    .ellipse(-23, -22, 6, 3.5)
    .ellipse(23, -22, 6, 3.5)
    .fill({ color: COLORS.blush, alpha: 0.6 });

  const eyes = new Container();
  eyes.position.set(0, -32);
  eyes.addChild(
    new Graphics()
      .ellipse(-13, 0, 5, 7)
      .ellipse(13, 0, 5, 7)
      .fill(COLORS.ink)
      .circle(-11, -3, 2)
      .circle(15, -3, 2)
      .fill(COLORS.shine),
  );

  const mouth = new Graphics()
    .moveTo(-5, -21)
    .quadraticCurveTo(0, -16, 5, -21)
    .stroke({ width: 2.5, color: COLORS.ink, cap: "round" });

  body.addChild(shape, shine, cheeks, eyes, mouth);
  return { body, eyes };
}
