import { Container, Graphics } from "pixi.js";

import { randomBetween } from "../shared/math";
import { PALETTE } from "./palette";

export type Eyes =
  | "normal"
  | "half"
  | "wide"
  | "sparkle"
  | "squeeze"
  | "happy"
  | "closed"
  | "dizzy"
  | "star"
  | "heart"
  | "teary"
  | "tiny"
  | "wink"
  | "confused";
export type Mouth =
  | "smile"
  | "grin"
  | "flat"
  | "pout"
  | "shout"
  | "smirk"
  | "drool"
  | "inhale"
  | "full"
  | "o"
  | "wavy"
  | "blep"
  | "cat"
  | "frown"
  | "laugh"
  | "scream";
export type Brows = "none" | "worried" | "sly" | "raised" | "confused" | "focused";

/** Everything the face can show at once. */
export interface Expression {
  eyes: Eyes;
  mouth: Mouth;
  brows: Brows;
  /** Puffed-out cheeks, for pouting and for a full belly. */
  puffed?: boolean;
  /** A nervous drop of sweat sliding down the side. */
  sweat?: boolean;
  /** Tears rolling down from both eyes. */
  tears?: boolean;
  /** Extra-rosy cheeks: shy, flattered or in love. */
  blush?: boolean;
}

/** Where a character's features sit, relative to its feet at (0, 0). */
export interface FaceLayout {
  eyesY: number;
  eyeSpacing: number;
  mouthY: number;
  cheekX: number;
  cheekY: number;
  /** Skin color, used for eyelids. */
  skin: number;
  /** Iris color for anime-style eyes with lashes; a deep blue cartoon pupil when left out. */
  iris?: number;
  /** Plain ink eyes, for pets whose body already draws the whites (Ribbit's bulging eyes). */
  plainEyes?: boolean;
}

const BLINK_MS = 140;
const LOOK_RANGE = { x: 3, y: 2 };

/** Eye styles that open and close, and so can blink. */
const BLINKING: ReadonlySet<Eyes> = new Set(["normal", "half", "wide", "sparkle", "teary", "tiny", "confused"]);

const ink = (width: number) => ({ width, color: PALETTE.ink, cap: "round", join: "round" }) as const;

/**
 * A character's face: eyes, brows, mouth, cheeks and a sweat drop.
 * Redrawn only when the expression changes; blinking, looking around and
 * spinning dizzy eyes are just transforms.
 */
export class Face extends Container {
  private readonly eyes = new Container();
  private readonly leftEye: Eye;
  private readonly rightEye: Eye;
  private readonly brows = new Graphics();
  private readonly mouth = new Graphics();
  private readonly cheeks = new Graphics();
  private readonly sweat = new Graphics();
  private readonly tears = [new Graphics(), new Graphics()];

  private current: Expression | null = null;
  private nextBlinkMs = randomBetween(2000, 5000);
  private blinkMs = 0;

  constructor(private readonly layout: FaceLayout) {
    super();
    const iris = layout.plainEyes ? undefined : (layout.iris ?? CARTOON_IRIS);
    this.leftEye = new Eye(-1, layout.skin, iris, layout.iris !== undefined);
    this.rightEye = new Eye(1, layout.skin, iris, layout.iris !== undefined);
    this.eyes.position.set(0, layout.eyesY);
    this.leftEye.x = -layout.eyeSpacing;
    this.rightEye.x = layout.eyeSpacing;
    this.eyes.addChild(this.leftEye, this.rightEye);
    this.mouth.position.set(0, layout.mouthY);

    drawSweat(this.sweat);
    for (const tear of this.tears) drawTear(tear);
    this.addChild(this.cheeks, this.eyes, this.brows, this.mouth, this.sweat, ...this.tears);
  }

  show(expression: Expression): void {
    const previous = this.current;
    if (previous && sameExpression(previous, expression)) return;
    this.current = { ...expression };

    if (previous?.eyes !== expression.eyes) {
      this.leftEye.draw(expression.eyes);
      this.rightEye.draw(expression.eyes);
    }
    if (previous?.brows !== expression.brows) this.drawBrows(expression.brows);
    if (previous?.mouth !== expression.mouth) drawMouth(this.mouth, expression.mouth);
    if (!previous || !!previous.puffed !== !!expression.puffed || !!previous.blush !== !!expression.blush) {
      this.drawCheeks(expression.puffed ?? false, expression.blush ?? false);
    }

    if (expression.sweat && !previous?.sweat) this.resetSweat();
    this.sweat.visible = expression.sweat ?? false;
    if (expression.tears && !previous?.tears) this.tears.forEach((tear, i) => this.resetTear(tear, i, 0));
    for (const tear of this.tears) tear.visible = expression.tears ?? false;
  }

  /** Points the eyes towards a direction; each axis is in [-1, 1]. */
  look(x: number, y: number): void {
    this.leftEye.look(x * LOOK_RANGE.x, y * LOOK_RANGE.y);
    this.rightEye.look(x * LOOK_RANGE.x, y * LOOK_RANGE.y);
  }

  update(deltaMs: number): void {
    this.updateBlink(deltaMs);

    const dizzy = this.current?.eyes === "dizzy";
    this.leftEye.rotation = dizzy ? this.leftEye.rotation + deltaMs * 0.012 : 0;
    this.rightEye.rotation = dizzy ? this.rightEye.rotation - deltaMs * 0.012 : 0;

    if (this.sweat.visible) {
      const bottom = this.layout.eyesY + 18;
      this.sweat.y += deltaMs * 0.02;
      if (this.sweat.y > bottom) this.resetSweat(); // Another drop.
      this.sweat.alpha = Math.min(1, (bottom - this.sweat.y) / 10);
    }

    this.tears.forEach((tear, i) => {
      if (!tear.visible) return;
      const bottom = this.layout.mouthY + 10;
      tear.y += deltaMs * 0.03;
      if (tear.y > bottom) this.resetTear(tear, i, randomBetween(0, 6));
      tear.alpha = Math.min(1, (bottom - tear.y) / 8);
    });
  }

  private resetSweat(): void {
    this.sweat.position.set(-this.layout.eyeSpacing - 18, this.layout.eyesY - 16);
  }

  private resetTear(tear: Graphics, index: number, delay: number): void {
    const side = index === 0 ? -1 : 1;
    tear.position.set(side * (this.layout.eyeSpacing + 4), this.layout.eyesY + 4 - delay);
  }

  private updateBlink(deltaMs: number): void {
    this.nextBlinkMs -= deltaMs;
    if (this.nextBlinkMs <= 0) {
      this.blinkMs = BLINK_MS;
      this.nextBlinkMs = randomBetween(2500, 6000);
    }

    const canBlink = this.current ? BLINKING.has(this.current.eyes) : false;
    if (this.blinkMs > 0 && canBlink) {
      this.blinkMs = Math.max(0, this.blinkMs - deltaMs);
      const progress = this.blinkMs / BLINK_MS; // 1 → 0: open, shut, open
      this.eyes.scale.y = Math.max(0.1, Math.abs(progress * 2 - 1));
    } else {
      this.blinkMs = 0;
      this.eyes.scale.y = 1;
    }
  }

  private drawBrows(brows: Brows): void {
    const g = this.brows.clear();
    const y = this.layout.eyesY - 12;
    const s = this.layout.eyeSpacing;
    switch (brows) {
      case "worried":
        g.moveTo(-s - 6, y + 2)
          .lineTo(-s + 5, y - 3)
          .moveTo(s + 6, y + 2)
          .lineTo(s - 5, y - 3)
          .stroke(ink(2.5));
        break;
      case "sly":
        // One brow cocked up, the other flat: "hehe, I have a plan".
        g.moveTo(-s - 6, y - 4)
          .quadraticCurveTo(-s, y - 8, -s + 6, y - 4)
          .moveTo(s - 6, y)
          .lineTo(s + 6, y)
          .stroke(ink(2.5));
        break;
      case "raised":
        // Curious: both brows high up.
        g.moveTo(-s - 6, y - 4)
          .quadraticCurveTo(-s, y - 9, -s + 6, y - 5)
          .moveTo(s - 6, y - 5)
          .quadraticCurveTo(s, y - 9, s + 6, y - 4)
          .stroke(ink(2.5));
        break;
      case "confused":
        // One up, one down: "huh?"
        g.moveTo(-s - 6, y - 6)
          .lineTo(-s + 6, y - 2)
          .moveTo(s - 6, y - 7)
          .quadraticCurveTo(s, y - 11, s + 6, y - 7)
          .stroke(ink(2.5));
        break;
      case "focused":
        // Slanted towards the middle: concentrating on a spell.
        g.moveTo(-s - 6, y - 4)
          .lineTo(-s + 5, y + 1)
          .moveTo(s + 6, y - 4)
          .lineTo(s - 5, y + 1)
          .stroke(ink(2.5));
        break;
      case "none":
        break;
    }
  }

  private drawCheeks(puffed: boolean, blush: boolean): void {
    const { cheekX, cheekY } = this.layout;
    const g = this.cheeks.clear();
    if (blush && !puffed) {
      g.ellipse(-cheekX, cheekY, 8, 4.5).ellipse(cheekX, cheekY, 8, 4.5).fill({ color: PALETTE.blush, alpha: 0.9 });
      for (const x of [-cheekX, cheekX]) {
        g.moveTo(x - 4, cheekY + 1)
          .lineTo(x - 2, cheekY - 2)
          .moveTo(x, cheekY + 1)
          .lineTo(x + 2, cheekY - 2)
          .moveTo(x + 4, cheekY + 1)
          .lineTo(x + 6, cheekY - 2)
          .stroke({ width: 1.2, color: 0xe0607f, cap: "round" });
      }
    } else if (puffed) {
      g.ellipse(-cheekX - 2, cheekY + 1, 9, 6)
        .ellipse(cheekX + 2, cheekY + 1, 9, 6)
        .fill({ color: PALETTE.blush, alpha: 0.75 });
    } else {
      g.ellipse(-cheekX, cheekY, 6, 3.5).ellipse(cheekX, cheekY, 6, 3.5).fill({ color: PALETTE.blush, alpha: 0.6 });
    }
  }
}

/** Open-eye styles that anime-eyed characters draw with a white eye, an iris and lashes. */
const ANIME: ReadonlySet<Eyes> = new Set(["normal", "half", "wide", "sparkle", "teary", "wink", "confused"]);

/** Iris for pets without their own eye color: a deep, inky blue. */
const CARTOON_IRIS = 0x2c3b63;

/** Mixes a color towards white (amount > 0) or black (amount < 0). */
function shade(color: number, amount: number): number {
  const target = amount > 0 ? 255 : 0;
  const t = Math.abs(amount);
  const mix = (c: number): number => Math.round(c + (target - c) * t);
  return (mix((color >> 16) & 255) << 16) | (mix((color >> 8) & 255) << 8) | mix(color & 255);
}

/** One eye, drawn around its own center so it can spin and look around. */
class Eye extends Container {
  private readonly shape = new Graphics();
  /** Anime eyes only: the iris, which moves inside the white of the eye. */
  private readonly irisShape = new Graphics();
  private readonly irisMask = new Graphics();
  /** Anime eyes only: lashes and lids, drawn over the iris. */
  private readonly lids = new Graphics();
  private style: Eyes = "normal";
  private anime = false;

  /** @param side -1 for the left eye, 1 for the right one. */
  constructor(
    private readonly side: -1 | 1,
    private readonly skin: number,
    private readonly iris?: number,
    /** Anime lashes (Lumi and Kaboo); everyone else gets a round, outlined eye. */
    private readonly lashes = false,
  ) {
    super();
    this.addChild(this.shape);
    if (iris !== undefined) {
      this.addChild(this.irisMask, this.irisShape, this.lids);
      this.irisShape.mask = this.irisMask;
    }
  }

  /**
   * Anime eye: a white eye with a thin outline, a big iris that fades from
   * dark at the top to light at the bottom, a pupil, two highlights and a
   * thick upper lash that flicks out at the outer corner.
   */
  private drawAnime(style: Eyes, size = 1): void {
    const color = this.iris!;
    const s = this.side;
    const rx = 5.8 * size;
    const ry = 7.4 * size;
    const white = this.shape.clear();
    const mask = this.irisMask.clear();
    const iris = this.irisShape.clear();
    const lids = this.lids.clear();

    // White of the eye, a little flatter on top where the lash sits. Half-shut
    // eyes only show the lower half, under a straight lid.
    const half = style === "half";
    if (!this.lashes) {
      this.drawCartoon(style, size);
      return;
    }
    const outline = (g: Graphics): Graphics =>
      half
        ? g
            .moveTo(-rx, -ry * 0.05)
            .quadraticCurveTo(0, -ry * 0.18, rx, -ry * 0.05)
            .bezierCurveTo(rx, ry * 1.05, -rx, ry * 1.05, -rx, -ry * 0.05)
            .closePath()
        : g
            .moveTo(-rx, -ry * 0.15)
            .bezierCurveTo(-rx, -ry * 0.95, rx, -ry * 0.95, rx, -ry * 0.15)
            .bezierCurveTo(rx, ry * 1.05, -rx, ry * 1.05, -rx, -ry * 0.15)
            .closePath();
    outline(white).fill(0xffffff).stroke({ width: 1, color: PALETTE.ink, alpha: 0.45 });
    outline(mask).fill(0xffffff);

    // Iris: smaller when surprised.
    const ix = (style === "wide" ? 3.6 : 4.5) * size;
    const iy = (style === "wide" ? 5 : 6.2) * size;
    const cy = 0.8 * size;
    iris
      .ellipse(0, cy, ix, iy)
      .fill(shade(color, -0.15))
      .ellipse(0, cy + iy * 0.25, ix * 0.85, iy * 0.62)
      .fill(color)
      .ellipse(0, cy + iy * 0.55, ix * 0.62, iy * 0.3)
      .fill(shade(color, 0.35))
      .ellipse(0, cy - iy * 0.5, ix, iy * 0.5)
      .fill({ color: shade(color, -0.6), alpha: 0.55 })
      .ellipse(0, cy + iy * 0.05, ix * 0.45, iy * 0.48)
      .fill({ color: shade(color, -0.75), alpha: 0.9 })
      .ellipse(0, cy, ix, iy)
      .stroke({ width: 0.8, color: shade(color, -0.7) });
    // Highlights.
    if (style === "sparkle") {
      iris.star(ix * 0.35, cy - iy * 0.35, 4, 2.8 * size, 1.1 * size).fill(0xffffff);
    } else {
      iris.ellipse(ix * 0.38, cy - iy * 0.38, 1.7 * size, 2.1 * size).fill(0xffffff);
    }
    iris.circle(-ix * 0.4, cy + iy * 0.45, 0.9 * size).fill({ color: 0xffffff, alpha: 0.9 });
    if (style === "teary") {
      iris
        .circle(-ix * 0.2, cy - iy * 0.1, 1.1 * size)
        .fill({ color: 0xffffff, alpha: 0.85 })
        .ellipse(0, cy + iy * 0.75, ix * 0.9, iy * 0.25)
        .fill({ color: 0xffffff, alpha: 0.35 });
    }

    if (half) {
      // Unimpressed: a straight, heavy lid across the middle of the eye.
      lids
        .moveTo(-rx - 0.6, -ry * 0.05)
        .quadraticCurveTo(0, -ry * 0.18, rx + 0.6, -ry * 0.05)
        .stroke({ width: 2.6 * size, color: PALETTE.ink, cap: "round" })
        .moveTo((rx - 0.2) * s, -ry * 0.08)
        .lineTo((rx + 2 * size) * s, -ry * 0.3)
        .stroke({ width: 1.6 * size, color: PALETTE.ink, cap: "round" });
    } else {
      // Upper lash: thick, with a little flick at the outer corner.
      lids
        .moveTo(-rx - 0.6, -ry * 0.05)
        .bezierCurveTo(-rx * 0.9, -ry * 1.05, rx * 0.9, -ry * 1.05, rx + 0.6, -ry * 0.05)
        .stroke({ width: 2.6 * size, color: PALETTE.ink, cap: "round" })
        .moveTo((rx - 0.4) * s, -ry * 0.3)
        .lineTo((rx + 2.2 * size) * s, -ry * 0.62)
        .stroke({ width: 1.8 * size, color: PALETTE.ink, cap: "round" });
    }
    // Lower lash: a short, soft line.
    lids
      .moveTo(-rx * 0.35, ry * 0.88)
      .quadraticCurveTo(0, ry * 0.97, rx * 0.35, ry * 0.88)
      .stroke({ width: 0.9, color: PALETTE.ink, alpha: 0.35, cap: "round" });
    if (style === "teary") {
      lids
        .moveTo(-rx * 0.9, ry * 0.75)
        .quadraticCurveTo(0, ry * 1.15, rx * 0.9, ry * 0.75)
        .stroke({ width: 1.6, color: PALETTE.sweat });
    }
  }

  /**
   * Big, anime-style cartoon eye for every other pet: a tall white eye with
   * an ink outline and a large shaded iris (dark on top, lighter at the
   * bottom) with a pupil and two big highlights. Only the iris moves.
   */
  private drawCartoon(style: Eyes, size: number): void {
    const color = this.iris!;
    const rx = 6.8 * size;
    const ry = 8.8 * size;
    const white = this.shape.clear();
    const mask = this.irisMask.clear();
    const iris = this.irisShape.clear();
    const lids = this.lids.clear();
    const half = style === "half";

    const outline = (g: Graphics): Graphics =>
      half
        ? g
            .moveTo(-rx, 0)
            .bezierCurveTo(-rx, ry * 1.33, rx, ry * 1.33, rx, 0)
            .closePath()
        : g.ellipse(0, 0, rx, ry);
    outline(white).fill(0xffffff);
    outline(mask).fill(0xffffff);

    const px = (style === "wide" ? 3.8 : 5.2) * size;
    const py = (style === "wide" ? 5 : 6.9) * size;
    const cy = 0.9 * size;
    iris
      .ellipse(0, cy, px, py)
      .fill(color)
      .ellipse(0, cy + py * 0.55, px * 0.7, py * 0.32)
      .fill({ color: shade(color, 0.45), alpha: 0.9 })
      .ellipse(0, cy - py * 0.5, px, py * 0.5)
      .fill({ color: shade(color, -0.5), alpha: 0.6 })
      .ellipse(0, cy + py * 0.05, px * 0.42, py * 0.45)
      .fill({ color: shade(color, -0.6), alpha: 0.9 });
    if (style === "sparkle") {
      iris.star(px * 0.32, cy - py * 0.36, 4, 3.2 * size, 1.2 * size).fill(0xffffff);
    } else {
      iris.ellipse(px * 0.36, cy - py * 0.38, 2.2 * size, 2.6 * size).fill(0xffffff);
    }
    iris.circle(-px * 0.4, cy + py * 0.45, 1.1 * size).fill({ color: 0xffffff, alpha: 0.9 });
    if (style === "teary") {
      iris.circle(-px * 0.15, cy - py * 0.1, 1.3 * size).fill({ color: 0xffffff, alpha: 0.85 });
    }

    // The outline goes on top, so the iris never pokes out of it.
    outline(lids).stroke({ width: 2, color: PALETTE.ink });
    if (half) {
      lids
        .moveTo(-rx - 0.8, 0)
        .lineTo(rx + 0.8, 0)
        .stroke({ width: 2.6, color: PALETTE.ink, cap: "round" });
    }
    if (style === "teary") {
      lids
        .moveTo(-rx * 0.9, ry * 0.7)
        .quadraticCurveTo(0, ry * 1.12, rx * 0.9, ry * 0.7)
        .stroke({ width: 1.6, color: PALETTE.sweat });
    }
  }

  private clearAnime(): void {
    if (this.iris === undefined) return;
    this.irisShape.clear();
    this.irisMask.clear();
    this.lids.clear();
    this.irisShape.position.set(0, 0);
  }

  draw(style: Eyes): void {
    this.style = style;
    const s = this.side;

    // Anime-eyed characters: real eyes with whites and an iris.
    const open = style !== "wink" || s !== 1;
    const confusedSmall = style === "confused" && s !== 1;
    this.anime = this.iris !== undefined && ANIME.has(style) && open;
    if (this.anime) {
      const size = style === "wide" ? 1.12 : style === "confused" ? (confusedSmall ? 0.7 : 1.15) : 1;
      this.drawAnime(style === "wink" || style === "confused" ? "normal" : style, size);
      return;
    }
    this.clearAnime();
    const g = this.shape.clear();

    switch (style) {
      case "normal":
        g.ellipse(0, 0, 5, 7).fill(PALETTE.ink);
        g.circle(2, -3, 2).fill(PALETTE.shine);
        break;
      case "half":
        // Unimpressed (or up to something): the upper lid covers half the eye.
        g.ellipse(0, 1, 5, 6).fill(PALETTE.ink);
        g.circle(2, 2, 1.5)
          .fill(PALETTE.shine)
          .rect(-7, -8, 14, 8)
          .fill(this.skin)
          .moveTo(-6, 0)
          .lineTo(6, 0)
          .stroke(ink(2.5));
        break;
      case "wide":
        g.ellipse(0, 0, 6, 8.5).fill(PALETTE.ink);
        g.circle(2.5, -3.5, 2.5).fill(PALETTE.shine);
        break;
      case "sparkle":
        // Big hungry eyes with star-shaped highlights.
        g.ellipse(0, 0, 6.5, 8.5)
          .fill(PALETTE.ink)
          .star(1.5, -2.5, 4, 3.6, 1.4)
          .fill(PALETTE.sparkle)
          .circle(-2.5, 3.5, 1.3)
          .fill(PALETTE.shine);
        break;
      case "squeeze":
        // > < : pointing towards the middle of the face.
        g.moveTo(4 * s, -5)
          .lineTo(-4 * s, 0)
          .lineTo(4 * s, 5)
          .stroke(ink(3));
        break;
      case "happy":
        g.moveTo(-5, 2).quadraticCurveTo(0, -6, 5, 2).stroke(ink(3));
        break;
      case "closed":
        g.moveTo(-5, -1).quadraticCurveTo(0, 4, 5, -1).stroke(ink(2.5));
        break;
      case "star":
        // Starry-eyed wonder.
        g.star(0, 0, 5, 7.5, 3.2).fill(PALETTE.sparkle).stroke(ink(1.6));
        break;
      case "heart":
        g.moveTo(0, 5)
          .bezierCurveTo(-9, -1, -5, -9, 0, -4)
          .bezierCurveTo(5, -9, 9, -1, 0, 5)
          .fill(PALETTE.blush)
          .stroke({ width: 1.4, color: 0xd9486b, join: "round" });
        break;
      case "teary":
        // Big, wobbly, about-to-cry eyes.
        g.ellipse(0, 0, 6, 8).fill(PALETTE.ink);
        g.circle(2.5, -3, 2.4)
          .fill(PALETTE.shine)
          .circle(-2, 2.5, 1.4)
          .fill(PALETTE.shine)
          .moveTo(-5.5, 5)
          .quadraticCurveTo(0, 8.5, 5.5, 5)
          .stroke({ width: 1.6, color: PALETTE.sweat });
        break;
      case "tiny":
        // Shrunken pupils: pure fear.
        g.ellipse(0, 0, 6, 7.5).fill(PALETTE.shine).stroke(ink(1.8)).circle(0, 0, 1.8).fill(PALETTE.ink);
        break;
      case "wink":
        if (s === 1) g.moveTo(-5, 1).quadraticCurveTo(0, -5, 5, 1).stroke(ink(3));
        else g.ellipse(0, 0, 5, 7).fill(PALETTE.ink).circle(2, -3, 2).fill(PALETTE.shine);
        break;
      case "confused":
        // One big eye, one small: o_O
        if (s === 1) g.ellipse(0, -1, 6.5, 8.5).fill(PALETTE.ink).circle(2.5, -4, 2.4).fill(PALETTE.shine);
        else g.ellipse(0, 1, 3.5, 4.5).fill(PALETTE.ink).circle(1, -0.5, 1.2).fill(PALETTE.shine);
        break;
      case "dizzy": {
        g.moveTo(0, 0);
        for (let t = 0; t <= Math.PI * 5; t += 0.3) {
          const r = 0.6 * t;
          g.lineTo(Math.cos(t) * r, Math.sin(t) * r);
        }
        g.stroke(ink(1.8));
        break;
      }
    }
  }

  look(x: number, y: number): void {
    if (this.anime) {
      // The eye stays put; only the iris moves, inside the white.
      this.shape.position.set(0, 0);
      const reach = this.lashes ? 0.55 : 0.75;
      this.irisShape.position.set(x * reach, y * reach);
      return;
    }
    this.shape.position.set(BLINKING.has(this.style) ? x : 0, BLINKING.has(this.style) ? y : 0);
  }
}

function drawMouth(g: Graphics, mouth: Mouth): void {
  g.clear();
  switch (mouth) {
    case "smile":
      g.moveTo(-5, -2).quadraticCurveTo(0, 3, 5, -2).stroke(ink(2.5));
      break;
    case "grin":
      g.moveTo(-8, -3)
        .quadraticCurveTo(0, 9, 8, -3)
        .closePath()
        .fill(PALETTE.ink)
        .ellipse(0, 4.4, 2.8, 1.3)
        .fill(PALETTE.tongue);
      break;
    case "flat":
      g.moveTo(-5, 0).lineTo(5, 0).stroke(ink(2.5));
      break;
    case "pout":
      // A tiny pouty "3" lip.
      g.moveTo(-3, -3).quadraticCurveTo(1, -2, -1, 0).quadraticCurveTo(1, 2, -3, 3).stroke(ink(2.2));
      break;
    case "shout":
      g.ellipse(0, 1, 5, 4).fill(PALETTE.ink);
      break;
    case "smirk":
      g.moveTo(-6, 0).quadraticCurveTo(1, 3, 6, -3).stroke(ink(2.5));
      break;
    case "drool":
      // 😋 Yum: a wide grin with the tongue licking the corner of the lips.
      g.moveTo(-7, -2.5)
        .quadraticCurveTo(0, 6.5, 7, -2.5)
        .quadraticCurveTo(0, 1, -7, -2.5)
        .fill(PALETTE.ink)
        .moveTo(1.5, 0.5)
        .bezierCurveTo(3, -1.5, 7.5, -5.5, 9.5, -3)
        .bezierCurveTo(11, -1, 8.5, 3.5, 4.5, 3.2)
        .bezierCurveTo(2.5, 3, 1, 2, 1.5, 0.5)
        .fill(PALETTE.tongue)
        .stroke({ width: 1.3, color: 0xc9567c, join: "round" })
        .moveTo(4.5, 1.2)
        .quadraticCurveTo(6.5, -0.5, 8, -1.8)
        .stroke({ width: 0.9, color: 0xc9567c, alpha: 0.8, cap: "round" });
      break;
    case "inhale":
      // Wide open, ready to swallow whatever comes close.
      g.ellipse(0, 2, 10, 9).fill(PALETTE.ink).ellipse(0, 7, 6, 3).fill(PALETTE.tongue);
      break;
    case "full":
      // Closed and satisfied, cheeks full: "mmm!".
      g.moveTo(-7, -1).quadraticCurveTo(0, 4, 7, -1).stroke(ink(2.5));
      break;
    case "o":
      g.ellipse(0, 1, 3, 3.5).fill(PALETTE.ink);
      break;
    case "wavy":
      // A trembling, nervous mouth.
      g.moveTo(-8, 1)
        .quadraticCurveTo(-6, -2, -4, 1)
        .quadraticCurveTo(-2, 4, 0, 1)
        .quadraticCurveTo(2, -2, 4, 1)
        .quadraticCurveTo(6, 4, 8, 1)
        .stroke(ink(2.2));
      break;
    case "blep":
      g.moveTo(-5, -1)
        .lineTo(5, -1)
        .stroke(ink(2.2))
        .moveTo(-3, -1)
        .quadraticCurveTo(-3, 6, 1, 6)
        .quadraticCurveTo(4, 6, 3, -1)
        .fill(PALETTE.tongue)
        .stroke({ width: 1.4, color: 0xc9567c });
      break;
    case "cat":
      // :3
      g.moveTo(-7, -1).quadraticCurveTo(-3.5, 4, 0, -0.5).quadraticCurveTo(3.5, 4, 7, -1).stroke(ink(2.2));
      break;
    case "frown":
      g.moveTo(-5, 2).quadraticCurveTo(0, -3, 5, 2).stroke(ink(2.5));
      break;
    case "laugh":
      g.moveTo(-9, -3)
        .quadraticCurveTo(0, 12, 9, -3)
        .closePath()
        .fill(PALETTE.ink)
        .ellipse(0, 4.5, 4.5, 2.5)
        .fill(PALETTE.tongue)
        .rect(-6, -3, 12, 2)
        .fill(PALETTE.shine);
      break;
    case "scream":
      // Tall open mouth: "AAAAH!"
      g.ellipse(0, 3, 5.5, 8).fill(PALETTE.ink).ellipse(0, 8, 3.5, 2.2).fill(PALETTE.tongue);
      break;
  }
}

function drawTear(g: Graphics): void {
  g.moveTo(0, -4)
    .quadraticCurveTo(3.5, 1, 0, 3.5)
    .quadraticCurveTo(-3.5, 1, 0, -4)
    .fill({ color: PALETTE.sweat, alpha: 0.95 })
    .stroke({ width: 1, color: PALETTE.outline });
  g.visible = false;
}

function drawSweat(g: Graphics): void {
  g.moveTo(0, -7)
    .quadraticCurveTo(5, 0, 0, 4)
    .quadraticCurveTo(-5, 0, 0, -7)
    .fill(PALETTE.sweat)
    .stroke({ width: 1.5, color: PALETTE.outline });
}

function sameExpression(a: Expression, b: Expression): boolean {
  return (
    a.eyes === b.eyes &&
    a.mouth === b.mouth &&
    a.brows === b.brows &&
    !!a.puffed === !!b.puffed &&
    !!a.sweat === !!b.sweat &&
    !!a.tears === !!b.tears &&
    !!a.blush === !!b.blush
  );
}
