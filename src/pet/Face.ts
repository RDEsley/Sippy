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
  /** Iris color for anime-style eyes; plain ink when left out. */
  iris?: number;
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
    this.leftEye = new Eye(-1, layout.skin, layout.iris);
    this.rightEye = new Eye(1, layout.skin, layout.iris);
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

/** One eye, drawn around its own center so it can spin and look around. */
class Eye extends Container {
  private readonly shape = new Graphics();
  private style: Eyes = "normal";

  /** @param side -1 for the left eye, 1 for the right one. */
  constructor(
    private readonly side: -1 | 1,
    private readonly skin: number,
    private readonly iris?: number,
  ) {
    super();
    this.addChild(this.shape);
  }

  /** A colored iris with a darker top, drawn over the ink of an open eye. */
  private drawIris(g: Graphics, x: number, y: number, rx: number, ry: number): void {
    if (this.iris === undefined) return;
    g.ellipse(x, y + ry * 0.18, rx, ry * 0.8)
      .fill(this.iris)
      .ellipse(x, y - ry * 0.35, rx * 0.95, ry * 0.4)
      .fill({ color: PALETTE.ink, alpha: 0.35 })
      .ellipse(x, y + ry * 0.2, rx * 0.42, ry * 0.42)
      .fill({ color: PALETTE.ink, alpha: 0.7 });
  }

  draw(style: Eyes): void {
    this.style = style;
    const g = this.shape.clear();
    const s = this.side;

    switch (style) {
      case "normal":
        g.ellipse(0, 0, 5, 7).fill(PALETTE.ink);
        this.drawIris(g, 0, 0.5, 3.6, 5.4);
        g.circle(2, -3, 2).fill(PALETTE.shine);
        break;
      case "half":
        // Unimpressed (or up to something): the upper lid covers half the eye.
        g.ellipse(0, 1, 5, 6).fill(PALETTE.ink);
        this.drawIris(g, 0, 2, 3.5, 4.5);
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
        this.drawIris(g, 0, 0.8, 4.4, 6.6);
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
        this.drawIris(g, 0, 0.8, 4.2, 6);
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
