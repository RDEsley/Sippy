import { Container, Graphics } from "pixi.js";

import { randomBetween } from "../utils/math";
import { PALETTE } from "./palette";

export type Eyes = "normal" | "half" | "wide" | "sparkle" | "squeeze" | "happy" | "closed" | "dizzy";
export type Mouth = "smile" | "grin" | "flat" | "pout" | "shout" | "smirk" | "drool" | "inhale" | "full";
export type Brows = "none" | "worried" | "sly";

/** Everything the face can show at once. */
export interface Expression {
  eyes: Eyes;
  mouth: Mouth;
  brows: Brows;
  /** Puffed-out cheeks, for pouting and for a full belly. */
  puffed?: boolean;
  /** A nervous drop of sweat sliding down the side. */
  sweat?: boolean;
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
}

const BLINK_MS = 140;
const LOOK_RANGE = { x: 3, y: 2 };

/** Eye styles that open and close, and so can blink. */
const BLINKING: ReadonlySet<Eyes> = new Set(["normal", "half", "wide", "sparkle"]);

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

  private current: Expression | null = null;
  private nextBlinkMs = randomBetween(2000, 5000);
  private blinkMs = 0;

  constructor(private readonly layout: FaceLayout) {
    super();
    this.leftEye = new Eye(-1, layout.skin);
    this.rightEye = new Eye(1, layout.skin);
    this.eyes.position.set(0, layout.eyesY);
    this.leftEye.x = -layout.eyeSpacing;
    this.rightEye.x = layout.eyeSpacing;
    this.eyes.addChild(this.leftEye, this.rightEye);
    this.mouth.position.set(0, layout.mouthY);

    drawSweat(this.sweat);
    this.addChild(this.cheeks, this.eyes, this.brows, this.mouth, this.sweat);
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
    if (!previous || !!previous.puffed !== !!expression.puffed) this.drawCheeks(expression.puffed ?? false);

    if (expression.sweat && !previous?.sweat) this.resetSweat();
    this.sweat.visible = expression.sweat ?? false;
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
  }

  private resetSweat(): void {
    this.sweat.position.set(-this.layout.eyeSpacing - 18, this.layout.eyesY - 16);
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
      case "none":
        break;
    }
  }

  private drawCheeks(puffed: boolean): void {
    const { cheekX, cheekY } = this.layout;
    const g = this.cheeks.clear();
    if (puffed) {
      g.ellipse(-cheekX - 2, cheekY + 1, 9, 6)
        .ellipse(cheekX + 2, cheekY + 1, 9, 6)
        .fill({ color: PALETTE.blush, alpha: 0.75 });
    } else {
      g.ellipse(-cheekX, cheekY, 6, 3.5).ellipse(cheekX, cheekY, 6, 3.5).fill({ color: PALETTE.blush, alpha: 0.6 });
    }
  }
}

/** One eye, drawn around its own center so it can spin and look around. */
class Eye extends Container {
  private readonly shape = new Graphics();
  private style: Eyes = "normal";

  /** @param side -1 for the left eye, 1 for the right one. */
  constructor(
    private readonly side: -1 | 1,
    private readonly skin: number,
  ) {
    super();
    this.addChild(this.shape);
  }

  draw(style: Eyes): void {
    this.style = style;
    const g = this.shape.clear();
    const s = this.side;

    switch (style) {
      case "normal":
        g.ellipse(0, 0, 5, 7).fill(PALETTE.ink).circle(2, -3, 2).fill(PALETTE.shine);
        break;
      case "half":
        // Unimpressed (or up to something): the upper lid covers half the eye.
        g.ellipse(0, 1, 5, 6)
          .fill(PALETTE.ink)
          .circle(2, 2, 1.5)
          .fill(PALETTE.shine)
          .rect(-7, -8, 14, 8)
          .fill(this.skin)
          .moveTo(-6, 0)
          .lineTo(6, 0)
          .stroke(ink(2.5));
        break;
      case "wide":
        g.ellipse(0, 0, 6, 8.5).fill(PALETTE.ink).circle(2.5, -3.5, 2.5).fill(PALETTE.shine);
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
        .ellipse(0, 3.5, 3.5, 2)
        .fill(PALETTE.tongue);
      break;
    case "flat":
      g.moveTo(-5, 0).lineTo(5, 0).stroke(ink(2.5));
      break;
    case "pout":
      // A tiny pouty "3" lip.
      g.moveTo(-3, -3)
        .quadraticCurveTo(1, -2, -1, 0)
        .quadraticCurveTo(1, 2, -3, 3)
        .stroke(ink(2.2));
      break;
    case "shout":
      g.ellipse(0, 1, 5, 4).fill(PALETTE.ink);
      break;
    case "smirk":
      g.moveTo(-6, 0).quadraticCurveTo(1, 3, 6, -3).stroke(ink(2.5));
      break;
    case "drool":
      g.moveTo(-7, -2)
        .quadraticCurveTo(0, 8, 7, -2)
        .closePath()
        .fill(PALETTE.ink)
        .ellipse(0, 2.5, 3, 1.8)
        .fill(PALETTE.tongue)
        .moveTo(5, 1)
        .quadraticCurveTo(7.5, 6, 5.5, 8)
        .quadraticCurveTo(3.5, 6, 5, 1)
        .fill(PALETTE.drool)
        .stroke({ width: 1, color: PALETTE.outline });
      break;
    case "inhale":
      // Wide open, ready to swallow whatever comes close.
      g.ellipse(0, 2, 10, 9).fill(PALETTE.ink).ellipse(0, 7, 6, 3).fill(PALETTE.tongue);
      break;
    case "full":
      // Closed and satisfied, cheeks full: "mmm!".
      g.moveTo(-7, -1).quadraticCurveTo(0, 4, 7, -1).stroke(ink(2.5));
      break;
  }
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
    !!a.sweat === !!b.sweat
  );
}
