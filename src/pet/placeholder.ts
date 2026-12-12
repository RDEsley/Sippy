import { Container, Graphics } from "pixi.js";

import { PALETTE } from "./palette";

/**
 * Temporary character: a hand-drawn water droplet built from vector
 * shapes, used until the sprite-sheet art pipeline is in place. The face
 * is drawn separately (see `Face.ts`) so it can change expression.
 *
 * Everything is drawn around the character's feet at (0, 0), so scaling
 * the returned container squashes and stretches it from the ground up.
 */

/** Height of the droplet in CSS pixels. */
export const DROPLET_HEIGHT = 96;
const HALF_WIDTH = 40;

/** Where the mouth sits, relative to the feet. The cursor gets sucked here. */
export const MOUTH_POSITION = { x: 0, y: -19 } as const;

export function createDropletBody(): Container {
  const body = new Container();

  const shape = new Graphics()
    .moveTo(0, -DROPLET_HEIGHT)
    .bezierCurveTo(14, -72, HALF_WIDTH, -56, HALF_WIDTH, -34)
    .bezierCurveTo(HALF_WIDTH, -12, 22, 0, 0, 0)
    .bezierCurveTo(-22, 0, -HALF_WIDTH, -12, -HALF_WIDTH, -34)
    .bezierCurveTo(-HALF_WIDTH, -56, -14, -72, 0, -DROPLET_HEIGHT)
    .closePath()
    .fill(PALETTE.body)
    .stroke({ width: 3, color: PALETTE.outline, join: "round" });

  const shine = new Graphics()
    .ellipse(-18, -52, 5, 10)
    .fill({ color: PALETTE.shine, alpha: 0.75 })
    .circle(-15, -66, 2.5)
    .fill({ color: PALETTE.shine, alpha: 0.75 });

  body.addChild(shape, shine);
  return body;
}

/** The glass of water the pet holds out during a reminder. */
export function createGlass(): Graphics {
  return new Graphics()
    .poly([-13, -36, 13, -36, 10, 0, -10, 0])
    .fill({ color: PALETTE.glass, alpha: 0.9 })
    .poly([-11.5, -24, 11.5, -24, 10, 0, -10, 0])
    .fill(PALETTE.water)
    .poly([-13, -36, 13, -36, 10, 0, -10, 0])
    .stroke({ width: 2, color: PALETTE.outline, join: "round" })
    .ellipse(-6, -14, 1.5, 6)
    .fill({ color: PALETTE.shine, alpha: 0.8 });
}
