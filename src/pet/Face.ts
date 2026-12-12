import { Container, Graphics } from "pixi.js";

import { randomBetween } from "../utils/math";
import { PALETTE } from "./palette";
import { MOUTH_POSITION } from "./placeholder";

export type Eyes = "normal" | "half" | "wild" | "squeeze" | "happy" | "closed" | "dizzy";
export type Mouth = "smile" | "grin" | "flat" | "pout" | "shout" | "suck" | "evil" | "strain";
export type Brows = "none" | "annoyed" | "angry" | "worried";

/** Everything the face can show at once. */
export interface Expression {
  eyes: Eyes;
  mouth: Mouth;
  brows: Brows;
  /** Puffed-out cheeks, for sucking and straining. */
  puffed?: boolean;
  /** The comic anger mark on the forehead. */
  vein?: boolean;
  /** A nervous drop of sweat sliding down the side. */
  sweat?: boolean;
}

const EYE_Y = -32;
const EYE_SPACING = 13;
const BLINK_MS = 140;
const LOOK_RANGE = { x: 3, y: 2 };

/** Eye styles that open and close, and so can blink. */
const BLINKING: ReadonlySet<Eyes> = new Set(["normal", "half", "wild"]);

const ink = (width: number) => ({ width, color: PALETTE.ink, cap: "round", join: "round" }) as const;

/**
 * The pet's face: eyes, brows, mouth, cheeks and a few comic extras.
 * Drawn in the body's coordinates (feet at 0, 0) and redrawn only when the
 * expression changes; blinking, looking around and wobbles are transforms.
 */
export class Face extends Container {
  private readonly eyes = new Container();
  private readonly leftEye = new Eye(-1);
  private readonly rightEye = new Eye(1);
  private readonly brows = new Graphics();
  private readonly mouth = new Graphics();
  private readonly cheeks = new Graphics();
  private readonly vein = new Graphics();
  private readonly sweat = new Graphics();

  private current: Expression | null = null;
  private clockMs = 0;
  private nextBlinkMs = randomBetween(2000, 5000);
  private blinkMs = 0;

  constructor() {
    super();
    this.eyes.position.set(0, EYE_Y);
    this.leftEye.x = -EYE_SPACING;
    this.rightEye.x = EYE_SPACING;
    this.eyes.addChild(this.leftEye, this.rightEye);

    drawVein(this.vein);
    this.vein.position.set(21, -70);
    drawSweat(this.sweat);

    this.addChild(this.cheeks, this.eyes, this.brows, this.mouth, this.vein, this.sweat);
  }

  show(expression: Expression): void {
    const previous = this.current;
    if (previous && sameExpression(previous, expression)) return;
    this.current = { ...expression };

    if (previous?.eyes !== expression.eyes) {
      this.leftEye.draw(expression.eyes);
      this.rightEye.draw(expression.eyes);
    }
    if (previous?.brows !== expression.brows) drawBrows(this.brows, expression.brows);
    if (previous?.mouth !== expression.mouth) drawMouth(this.mouth, expression.mouth);
    if (!previous || !!previous.puffed !== !!expression.puffed) drawCheeks(this.cheeks, expression.puffed ?? false);

    this.vein.visible = expression.vein ?? false;
    if (expression.sweat && !previous?.sweat) this.sweat.position.set(-34, -66);
    this.sweat.visible = expression.sweat ?? false;
  }

  /** Points the eyes towards a direction; each axis is in [-1, 1]. */
  look(x: number, y: number): void {
    this.leftEye.look(x * LOOK_RANGE.x, y * LOOK_RANGE.y);
    this.rightEye.look(x * LOOK_RANGE.x, y * LOOK_RANGE.y);
  }

  update(deltaMs: number): void {
    this.clockMs += deltaMs;
    this.updateBlink(deltaMs);

    if (this.current?.eyes === "dizzy") {
      this.leftEye.rotation += deltaMs * 0.012;
      this.rightEye.rotation -= deltaMs * 0.012;
    } else {
      this.leftEye.rotation = 0;
      this.rightEye.rotation = 0;
    }

    if (this.vein.visible) {
      this.vein.scale.set(1 + Math.max(0, Math.sin(this.clockMs / 120)) * 0.25);
    }

    if (this.sweat.visible) {
      this.sweat.y += deltaMs * 0.02;
      if (this.sweat.y > -30) this.sweat.y = -66; // Another drop.
      this.sweat.alpha = Math.min(1, (-30 - this.sweat.y) / 10);
    }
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
}

/** One eye, drawn around its own center so it can spin and look around. */
class Eye extends Container {
  private readonly shape = new Graphics();
  private readonly pupil = new Graphics();
  private style: Eyes = "normal";

  /** @param side -1 for the left eye, 1 for the right one. */
  constructor(private readonly side: -1 | 1) {
    super();
    this.pupil.circle(0, 0, 2.3).fill(PALETTE.ink);
    this.addChild(this.shape, this.pupil);
  }

  draw(style: Eyes): void {
    this.style = style;
    const g = this.shape.clear();
    const s = this.side;
    this.pupil.visible = style === "wild";

    switch (style) {
      case "normal":
        g.ellipse(0, 0, 5, 7).fill(PALETTE.ink).circle(2, -3, 2).fill(PALETTE.shine);
        break;
      case "half":
        // Unimpressed: the upper lid covers the top half of the eye.
        g.ellipse(0, 1, 5, 6)
          .fill(PALETTE.ink)
          .circle(2, 2, 1.5)
          .fill(PALETTE.shine)
          .rect(-7, -8, 14, 8)
          .fill(PALETTE.body)
          .moveTo(-6, 0)
          .lineTo(6, 0)
          .stroke(ink(2.5));
        break;
      case "wild":
        g.circle(0, 0, 7.5).fill(PALETTE.shine).stroke(ink(2));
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
    if (this.style === "wild") {
      this.shape.position.set(0, 0);
      this.pupil.position.set(x * 1.5, y * 1.8);
    } else if (BLINKING.has(this.style)) {
      this.shape.position.set(x, y);
    } else {
      this.shape.position.set(0, 0);
    }
  }
}

function drawBrows(g: Graphics, brows: Brows): void {
  g.clear();
  const pair = (outer: [number, number], inner: [number, number]) =>
    g
      .moveTo(-outer[0], outer[1])
      .lineTo(-inner[0], inner[1])
      .moveTo(outer[0], outer[1])
      .lineTo(inner[0], inner[1])
      .stroke(ink(3));

  switch (brows) {
    case "annoyed":
      pair([19, -45], [7, -42]);
      break;
    case "angry":
      pair([20, -49], [7, -41]);
      break;
    case "worried":
      pair([19, -41], [8, -46]);
      break;
    case "none":
      break;
  }
}

function drawMouth(g: Graphics, mouth: Mouth): void {
  g.clear();
  g.position.set(MOUTH_POSITION.x, MOUTH_POSITION.y);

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
      g.moveTo(-5, 2).quadraticCurveTo(0, -3, 5, 2).stroke(ink(2.5));
      break;
    case "shout":
      g.ellipse(0, 1, 5, 4).fill(PALETTE.ink);
      break;
    case "suck":
      // Puckered "o" with little pucker lines on the sides.
      g.circle(0, 0, 3.4)
        .fill(PALETTE.ink)
        .circle(0, 0, 3.4)
        .stroke(ink(2))
        .moveTo(-7, -2)
        .lineTo(-5.2, -0.8)
        .moveTo(-7, 2)
        .lineTo(-5.2, 0.8)
        .moveTo(7, -2)
        .lineTo(5.2, -0.8)
        .moveTo(7, 2)
        .lineTo(5.2, 0.8)
        .stroke(ink(1.5));
      break;
    case "evil":
      g.moveTo(-11, -3)
        .quadraticCurveTo(0, 8, 11, -3)
        .closePath()
        .fill(PALETTE.shine)
        .stroke(ink(2))
        .moveTo(-4, -1)
        .lineTo(-4, 2.5)
        .moveTo(0, -1)
        .lineTo(0, 3.5)
        .moveTo(4, -1)
        .lineTo(4, 2.5)
        .stroke(ink(1.5));
      break;
    case "strain":
      // Clenched teeth.
      g.roundRect(-8, -3.5, 16, 7, 3)
        .fill(PALETTE.shine)
        .stroke(ink(2))
        .moveTo(-7, 0)
        .lineTo(7, 0)
        .moveTo(-3, -3)
        .lineTo(-3, 3)
        .moveTo(3, -3)
        .lineTo(3, 3)
        .stroke(ink(1.2));
      break;
  }
}

function drawCheeks(g: Graphics, puffed: boolean): void {
  g.clear();
  if (puffed) {
    g.ellipse(-25, -21, 9, 6).ellipse(25, -21, 9, 6).fill({ color: PALETTE.blush, alpha: 0.75 });
  } else {
    g.ellipse(-23, -22, 6, 3.5).ellipse(23, -22, 6, 3.5).fill({ color: PALETTE.blush, alpha: 0.6 });
  }
}

/** The comic "throbbing vein" anger mark. */
function drawVein(g: Graphics): void {
  g.moveTo(-7, -2)
    .quadraticCurveTo(-2, -2, -2, -7)
    .moveTo(2, -7)
    .quadraticCurveTo(2, -2, 7, -2)
    .moveTo(7, 2)
    .quadraticCurveTo(2, 2, 2, 7)
    .moveTo(-2, 7)
    .quadraticCurveTo(-2, 2, -7, 2)
    .stroke({ width: 2.5, color: PALETTE.vein, cap: "round" });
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
    !!a.vein === !!b.vein &&
    !!a.sweat === !!b.sweat
  );
}
