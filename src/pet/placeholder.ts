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
  anger: 0xff6b6b,
  shine: 0xffffff,
  ink: 0x1b2a4a,
  blush: 0xff8fb1,
  glass: 0xe8f6ff,
  water: 0x7fd4ff,
} as const;

/** Height of the droplet in CSS pixels. */
export const DROPLET_HEIGHT = 96;
const HALF_WIDTH = 40;

export type Mouth = "happy" | "flat" | "shout";

export interface DropletParts {
  body: Container;
  /** Kept separate so the eyes can blink by scaling vertically. */
  eyes: Container;
  /** Frowning eyebrows, shown when the pet is annoyed. */
  brows: Graphics;
  /** A red copy of the body whose opacity shows how angry the pet is. */
  anger: Graphics;
  mouths: Record<Mouth, Graphics>;
}

function dropletPath(g: Graphics): Graphics {
  return g
    .moveTo(0, -DROPLET_HEIGHT)
    .bezierCurveTo(14, -72, HALF_WIDTH, -56, HALF_WIDTH, -34)
    .bezierCurveTo(HALF_WIDTH, -12, 22, 0, 0, 0)
    .bezierCurveTo(-22, 0, -HALF_WIDTH, -12, -HALF_WIDTH, -34)
    .bezierCurveTo(-HALF_WIDTH, -56, -14, -72, 0, -DROPLET_HEIGHT)
    .closePath();
}

export function createDroplet(): DropletParts {
  const body = new Container();

  const fill = dropletPath(new Graphics()).fill(COLORS.body);
  const anger = dropletPath(new Graphics()).fill(COLORS.anger);
  anger.alpha = 0;
  const outline = dropletPath(new Graphics()).stroke({ width: 3, color: COLORS.outline, join: "round" });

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

  const brows = new Graphics()
    .moveTo(-20, -47)
    .lineTo(-7, -42)
    .moveTo(20, -47)
    .lineTo(7, -42)
    .stroke({ width: 3, color: COLORS.ink, cap: "round" });

  const mouths: Record<Mouth, Graphics> = {
    happy: new Graphics()
      .moveTo(-5, -21)
      .quadraticCurveTo(0, -16, 5, -21)
      .stroke({ width: 2.5, color: COLORS.ink, cap: "round" }),
    flat: new Graphics().moveTo(-5, -19).lineTo(5, -19).stroke({ width: 2.5, color: COLORS.ink, cap: "round" }),
    shout: new Graphics().ellipse(0, -18, 5, 4).fill(COLORS.ink),
  };

  body.addChild(fill, anger, outline, shine, cheeks, eyes, brows, ...Object.values(mouths));
  return { body, eyes, brows, anger, mouths };
}

/** The glass of water the pet holds out during a reminder. */
export function createGlass(): Graphics {
  return new Graphics()
    .poly([-13, -36, 13, -36, 10, 0, -10, 0])
    .fill({ color: COLORS.glass, alpha: 0.9 })
    .poly([-11.5, -24, 11.5, -24, 10, 0, -10, 0])
    .fill(COLORS.water)
    .poly([-13, -36, 13, -36, 10, 0, -10, 0])
    .stroke({ width: 2, color: COLORS.outline, join: "round" })
    .ellipse(-6, -14, 1.5, 6)
    .fill({ color: COLORS.shine, alpha: 0.8 });
}
