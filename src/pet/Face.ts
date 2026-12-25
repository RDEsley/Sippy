import { Container, Graphics } from "pixi.js";

import { randomBetween } from "../shared/math";
import { PALETTE } from "./palette";
import type { Action } from "./poses";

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
export type Brows = "none" | "worried" | "sly" | "raised" | "confused" | "focused" | "angry";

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

/**
 * Kawaii bead eyes: a glossy dark bead with a big highlight, sized for each
 * body. Only the bead rolls towards the cursor; the highlights barely move,
 * like a reflection of a light that stays put.
 */
export interface BeadEyes {
  /** Half width and half height of the bead, in px at scale 1. */
  rx: number;
  ry: number;
  /** Bead color: a near-black tinted to match the pet. */
  color: number;
}

/** White eyeballs with a big pupil and no shine (Burg). Only the pupil rolls towards the cursor. */
export interface BallEyes {
  /** Radius of the white and of the pupil, in px at scale 1. */
  radius: number;
  pupil: number;
}

/** A beak instead of a mouth (Waddle): it can only open and close. */
export interface Beak {
  color: number;
  line: number;
}

/** The colors of a boyish iris, that burns from dark at the top to light at the bottom. */
export interface IrisTones {
  /** From the top to the bottom. */
  bands: readonly [number, number, number, number];
  rays: number;
  shade: number;
  halo: number;
  pupil: number;
  edge: number;
}

const AMBER: IrisTones = {
  bands: [0xb9480f, 0xe27a17, 0xf5a727, 0xffd45c],
  rays: 0x8a3d10,
  shade: 0x3a1214,
  halo: 0x8a2a10,
  pupil: 0x240b12,
  edge: 0x4a1a10,
};

/** Where a character's features sit, relative to its feet at (0, 0). */
export interface FaceLayout {
  eyesY: number;
  eyeSpacing: number;
  mouthY: number;
  cheekX: number;
  cheekY: number;
  /** Skin color, used for eyelids. */
  skin: number;
  /** Iris color for anime-style eyes with lashes (Lumi and Kaboo). */
  iris?: number;
  /** A finer anime face: calm eyes with thin lashes, brows over the fringe, a tiny nose and a thin mouth (Lumi, Kaboo). */
  delicate?: boolean;
  /** Brow colors of a delicate face (silver by default). */
  brow?: { fill: number; line: number };
  /** Plain ink eyes, for pets whose body already draws the whites (Ribbit's bulging eyes). */
  plainEyes?: boolean;
  /** A delicate face with amber eyes, no flick in the lashes and mouths of its own (Wisp). */
  boyish?: boolean;
  /** Other colors than amber for boyish eyes, left and right (Remi's don't match). */
  irises?: readonly [left: IrisTones, right: IrisTones];
  /** Scales the eyes and the brows above them (1: normal). */
  eyeScale?: number;
  /** Scales the rosy cheeks, for narrow faces (1: normal). */
  cheekScale?: number;
  /** Long, narrow eyes in two strokes of ink, and a mouth only when there's something to say (Gloop). */
  slits?: boolean;
  /** How far to the side the face looks, for a body drawn at an angle (0: straight ahead). */
  facing?: number;
  /** Glossy bead eyes, for every other pet. */
  bead?: BeadEyes;
  /** White eyeballs (Burg). */
  ball?: BallEyes;
  /** Wears a mask with no mouth on it: the mouth only shows once it's lifted (see `Face.unmask`). */
  masked?: boolean;
  /** Scales the mouth, for small faces (1: normal). */
  mouthScale?: number;
  /** A light edge around the brows, for pets with dark fur or hair behind them. */
  browGlow?: number;
  /** Draws a beak in place of every mouth. */
  beak?: Beak;
  /** Two lights in the dark of a helmet, and nothing else (Ferris; see VisorFace.ts). */
  visor?: boolean;
  /** Narrow, sure eyes and a lopsided smile (Xaks; see XaksFace.ts). */
  captain?: boolean;
  /** Makes those lights rings of this color (Zip). */
  rings?: number;
}

const BLINK_MS = 140;
const LOOK_RANGE = { x: 3, y: 2 };
const BEAD_REACH = 0.8;
const GLINT_REACH = 0.25;
const TALK_FLAP_MS = 120;

/** Eye styles that open and close, and so can blink. */
const BLINKING: ReadonlySet<Eyes> = new Set(["normal", "half", "wide", "sparkle", "teary", "tiny", "confused"]);

/** Eyes that slits draw as narrow strokes: already shut, they never blink. */
const SLIT: ReadonlySet<Eyes> = new Set(["normal", "half", "teary"]);
/** Mouths that aren't worth drawing on a calm face with slits. */
const QUIET: ReadonlySet<Mouth> = new Set(["smile", "flat", "full"]);
const SLIT_INK = 0x0b0b0f;
const BALL_INK = 0x1c1420;
/** Which way brows would tilt the slits: 1 for a frown, -1 for a worried look. */
const tiltOf = (brows: Brows): number => (brows === "angry" || brows === "focused" ? 1 : brows === "worried" ? -1 : 0);

/** Line colors of a delicate face: softer than the ink of the others. */
const DELICATE = {
  lash: 0x35304a,
  lowerLash: 0x6d5566,
  crease: 0xb57f74,
  lip: 0x5a3a48,
  brow: 0xf4f2fa,
  browLine: 0x5d5976,
};

const ink = (width: number) => ({ width, color: PALETTE.ink, cap: "round", join: "round" }) as const;

const browStyle = (width: number, color: number = PALETTE.ink) => ({ ...ink(width), color });

/** How open a beak is for each mouth: a beak can only open and close. */
export type BeakState = "closed" | "open" | "wide";

export function beakFor(mouth: Mouth): BeakState {
  switch (mouth) {
    case "shout":
    case "scream":
    case "inhale":
      return "wide";
    case "grin":
    case "laugh":
    case "o":
    case "drool":
    case "blep":
      return "open";
    default:
      return "closed";
  }
}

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
  /** While talking, a beak flaps open and shut. */
  private talking = false;
  private flapMs = 0;
  private flapOpen = false;

  constructor(private readonly layout: FaceLayout) {
    super();
    this.x = layout.facing ?? 0;
    const kind: EyeKind = layout.iris !== undefined ? "anime" : layout.bead ? "bead" : layout.ball ? "ball" : "plain";
    this.leftEye = new Eye(-1, layout, kind);
    this.rightEye = new Eye(1, layout, kind);
    this.eyes.position.set(0, layout.eyesY);
    this.leftEye.x = -layout.eyeSpacing;
    this.rightEye.x = layout.eyeSpacing;
    this.leftEye.scale.set(layout.eyeScale ?? 1);
    this.rightEye.scale.set(layout.eyeScale ?? 1);
    this.eyes.addChild(this.leftEye, this.rightEye);
    this.mouth.position.set(0, layout.mouthY);
    this.mouth.scale.set(layout.mouthScale ?? 1);
    this.mouth.visible = !layout.masked;

    const nose = new Graphics();
    if (layout.delicate) {
      nose
        .moveTo(0.5, layout.eyesY + 6.6)
        .quadraticCurveTo(1.3, layout.eyesY + 8, -0.4, layout.eyesY + 8.2)
        .stroke({ width: 0.9, color: DELICATE.crease, cap: "round", join: "round" });
    }

    drawSweat(this.sweat);
    for (const tear of this.tears) drawTear(tear);
    this.addChild(this.cheeks, nose, this.eyes, this.brows, this.mouth, this.sweat, ...this.tears);
  }

  /** What the face shows right now, if anything yet. */
  get expression(): Readonly<Expression> | null {
    return this.current;
  }

  /** Shows the mouth behind a lifted mask, or hides it again (only for `masked` faces). */
  unmask(open: boolean): void {
    if (this.layout.masked) this.mouth.visible = open;
  }

  /** A beak opens and shuts while the pet talks; other mouths keep their expression. */
  setTalking(talking: boolean): void {
    if (!this.layout.beak || talking === this.talking) return;
    this.talking = talking;
    this.flapMs = 0;
    if (!talking && this.flapOpen) {
      this.flapOpen = false;
      if (this.current) this.drawMouth(this.current.mouth);
    }
  }

  show(expression: Expression): void {
    const previous = this.current;
    if (previous && sameExpression(previous, expression)) return;
    this.current = { ...expression };

    // Slits are eyes and brows in one, and hide the mouth when they're calm.
    const slits = !!this.layout.slits;
    const newEyes = previous?.eyes !== expression.eyes || (slits && previous.brows !== expression.brows);
    if (newEyes) {
      const tilt = slits ? tiltOf(expression.brows) : 0;
      this.leftEye.draw(expression.eyes, tilt);
      this.rightEye.draw(expression.eyes, tilt);
    }
    if (previous?.brows !== expression.brows) this.drawBrows(expression.brows);
    if (previous?.mouth !== expression.mouth || (slits && newEyes)) this.drawMouth(expression.mouth);
    if (!previous || !!previous.puffed !== !!expression.puffed || !!previous.blush !== !!expression.blush) {
      this.drawCheeks(expression.puffed ?? false, expression.blush ?? false);
    }

    if (expression.sweat && !previous?.sweat) this.resetSweat();
    this.sweat.visible = expression.sweat ?? false;
    if (expression.tears && !previous?.tears) this.tears.forEach((tear, i) => this.resetTear(tear, i, 0));
    for (const tear of this.tears) tear.visible = expression.tears ?? false;
  }

  /** Only pets drawn by the user have whole-body poses to change. */
  setAction(_action: Action | null, _direction: number): void {}

  /**
   * Slides a face that sits to one side of the body over to the side the pet
   * is heading (1: right, -1: left). `pace` goes from 0 (still) to 1 (on the
   * move): seen more from the side, the face gets narrower and stays on the body.
   */
  turn(side: number, deltaMs: number, pace = 0): void {
    const { facing } = this.layout;
    if (!facing) return;
    const target = facing * side * (1 + pace * 0.35);
    this.x += (target - this.x) * (1 - Math.exp(-deltaMs / 70));
    if (Math.abs(target - this.x) < 0.05) this.x = target;
    // Mirrored halfway, so the far eye stays the flatter one.
    this.scale.x = (this.x * facing < 0 ? -1 : 1) * (1 - pace * 0.2);
  }

  /** Points the eyes towards a direction; each axis is in [-1, 1]. */
  look(x: number, y: number): void {
    x *= this.scale.x;
    this.leftEye.look(x * LOOK_RANGE.x, y * LOOK_RANGE.y);
    this.rightEye.look(x * LOOK_RANGE.x, y * LOOK_RANGE.y);
  }

  update(deltaMs: number): void {
    this.updateBlink(deltaMs);

    if (this.talking && this.current && beakFor(this.current.mouth) === "closed") {
      this.flapMs -= deltaMs;
      if (this.flapMs <= 0) {
        this.flapMs = TALK_FLAP_MS;
        this.flapOpen = !this.flapOpen;
        drawBeak(this.mouth, this.flapOpen ? "open" : "closed", this.layout.beak!);
      }
    }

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

    const eyes = this.current?.eyes;
    const canBlink = !!eyes && BLINKING.has(eyes) && !(this.layout.slits && SLIT.has(eyes));
    if (this.blinkMs > 0 && canBlink) {
      this.blinkMs = Math.max(0, this.blinkMs - deltaMs);
      const progress = this.blinkMs / BLINK_MS; // 1 → 0: open, shut, open
      this.eyes.scale.y = Math.max(0.1, Math.abs(progress * 2 - 1));
    } else {
      this.blinkMs = 0;
      this.eyes.scale.y = 1;
    }
  }

  private drawMouth(mouth: Mouth): void {
    if (this.layout.beak) drawBeak(this.mouth, beakFor(mouth), this.layout.beak);
    else if (this.layout.slits && QUIET.has(mouth) && SLIT.has(this.current?.eyes ?? "normal")) this.mouth.clear();
    else if (!(this.layout.boyish && drawBoyMouth(this.mouth.clear(), mouth)))
      drawMouth(this.mouth, mouth, this.layout.delicate);
  }

  private drawBrows(brows: Brows): void {
    this.brows.clear();
    if (this.layout.slits) return;
    if (this.layout.delicate) {
      this.drawDelicateBrows(brows);
      return;
    }
    const { browGlow } = this.layout;
    if (browGlow !== undefined) this.strokeBrows(brows, browStyle(4.4, browGlow));
    this.strokeBrows(brows);
  }

  /** Thin silver brows that are always there, drawn over the fringe as anime does. */
  private drawDelicateBrows(brows: Brows): void {
    // How far the inner and outer ends move down, for each side (left, right).
    const moves: Record<Brows, readonly [readonly [number, number], readonly [number, number]]> = {
      none: [
        [0, 0],
        [0, 0],
      ],
      worried: [
        [-2, 1.8],
        [-2, 1.8],
      ],
      sly: [
        [-2, -2],
        [0.8, 0],
      ],
      raised: [
        [-2, -2],
        [-2, -2],
      ],
      confused: [
        [0.6, -0.4],
        [-2.6, -2.2],
      ],
      focused: [
        [1.4, -0.6],
        [1.4, -0.6],
      ],
      angry: [
        [3, -1.4],
        [3, -1.4],
      ],
    };
    const { eyesY, eyeSpacing, brow } = this.layout;
    ([-1, 1] as const).forEach((side, i) => {
      const [inner, outer] = moves[brows][i];
      const x = (dx: number): number => side * (eyeSpacing + dx);
      const start = eyesY - 8.4 + inner;
      const end = eyesY - 9.7 + outer;
      this.brows
        .moveTo(x(-3.6), start)
        .bezierCurveTo(x(-1.4), start - 2.5, x(3.2), end - 2, x(6), end)
        .bezierCurveTo(x(3.2), end - 0.5, x(0), start - 1, x(-3.6), start)
        .closePath()
        .fill(brow?.fill ?? DELICATE.brow)
        .stroke({ width: 0.6, color: brow?.line ?? DELICATE.browLine, join: "round" });
    });
  }

  private strokeBrows(brows: Brows, style?: ReturnType<typeof browStyle>): void {
    const g = this.brows;
    const { bead, ball } = this.layout;
    // Brows sit just above the eyes and are as wide as them: smaller eyes, smaller brows.
    const y = bead
      ? this.layout.eyesY - bead.ry - 4
      : ball
        ? this.layout.eyesY - ball.radius - 2.2
        : this.layout.eyesY - 12 * (this.layout.eyeScale ?? 1);
    const k = bead ? Math.max(0.7, Math.min(1, (bead.rx + 1.5) / 6)) : ball ? 0.72 : 1;
    const line = style ?? browStyle(bead ? 2.2 : ball ? 1.9 : 2.5);
    const s = this.layout.eyeSpacing;
    // Points are written as if the brow were 12 px wide, then narrowed by `k` around each eye.
    const at = (side: -1 | 1, dx: number): number => side * s + dx * k;
    switch (brows) {
      case "worried":
        g.moveTo(at(-1, -6), y + 2)
          .lineTo(at(-1, 5), y - 3)
          .moveTo(at(1, 6), y + 2)
          .lineTo(at(1, -5), y - 3)
          .stroke(line);
        break;
      case "sly":
        // One brow cocked up, the other flat: "hehe, I have a plan".
        g.moveTo(at(-1, -6), y - 4)
          .quadraticCurveTo(at(-1, 0), y - 8, at(-1, 6), y - 4)
          .moveTo(at(1, -6), y)
          .lineTo(at(1, 6), y)
          .stroke(line);
        break;
      case "raised":
        // Curious: both brows high up.
        g.moveTo(at(-1, -6), y - 4)
          .quadraticCurveTo(at(-1, 0), y - 9, at(-1, 6), y - 5)
          .moveTo(at(1, -6), y - 5)
          .quadraticCurveTo(at(1, 0), y - 9, at(1, 6), y - 4)
          .stroke(line);
        break;
      case "confused":
        // One up, one down: "huh?"
        g.moveTo(at(-1, -6), y - 6)
          .lineTo(at(-1, 6), y - 2)
          .moveTo(at(1, -6), y - 7)
          .quadraticCurveTo(at(1, 0), y - 11, at(1, 6), y - 7)
          .stroke(line);
        break;
      case "angry":
        if (this.layout.iris === undefined) {
          g.moveTo(at(-1, -6.5), y - 3.5)
            .lineTo(at(-1, 5.5), y + 2.5)
            .moveTo(at(1, 6.5), y - 3.5)
            .lineTo(at(1, -5.5), y + 2.5)
            .stroke(line);
          break;
        }
        // Fringes and hats hide the brows of anime eyes: the lids come down in a scowl instead.
        for (const side of [-1, 1] as const) {
          const e = this.layout.eyeScale ?? 1;
          const top = this.layout.eyesY;
          const x = (dx: number): number => side * (s + dx * e);
          g.poly([x(9), top - 6 * e, x(6), top - 9.5 * e, x(-6), top - 9.5 * e, x(-8), top - 1.5 * e])
            .fill(this.layout.skin)
            .moveTo(x(9), top - 6.2 * e)
            .lineTo(x(-7.5), top - 1.6 * e)
            .stroke({ ...line, width: line.width + 1 });
        }
        break;
      case "focused":
        // Slanted towards the middle: concentrating on a spell.
        g.moveTo(at(-1, -6), y - 4)
          .lineTo(at(-1, 5), y + 1)
          .moveTo(at(1, 6), y - 4)
          .lineTo(at(1, -5), y + 1)
          .stroke(line);
        break;
      case "none":
        break;
    }
  }

  private drawCheeks(puffed: boolean, blush: boolean): void {
    const { cheekX, cheekY } = this.layout;
    const g = this.cheeks.clear();
    const k = this.layout.cheekScale ?? 1;
    if (blush && !puffed) {
      g.ellipse(-cheekX, cheekY, 8 * k, 4.5 * k)
        .ellipse(cheekX, cheekY, 8 * k, 4.5 * k)
        .fill({ color: PALETTE.blush, alpha: 0.9 });
      for (const x of [-cheekX, cheekX]) {
        g.moveTo(x - 4 * k, cheekY + 1)
          .lineTo(x - 2 * k, cheekY - 2 * k)
          .moveTo(x, cheekY + 1)
          .lineTo(x + 2 * k, cheekY - 2 * k)
          .moveTo(x + 4 * k, cheekY + 1)
          .lineTo(x + 6 * k, cheekY - 2 * k)
          .stroke({ width: 1.2, color: 0xe0607f, cap: "round" });
      }
    } else if (puffed) {
      g.ellipse(-cheekX - 2, cheekY + 1, 9 * k, 6 * k)
        .ellipse(cheekX + 2, cheekY + 1, 9 * k, 6 * k)
        .fill({ color: PALETTE.blush, alpha: 0.75 });
    } else if (!this.layout.slits) {
      g.ellipse(-cheekX, cheekY, 6 * k, 3.5 * k)
        .ellipse(cheekX, cheekY, 6 * k, 3.5 * k)
        .fill({ color: PALETTE.blush, alpha: 0.6 });
    }
  }
}

/** Open-eye styles that anime-eyed characters draw with a white eye, an iris and lashes. */
const ANIME: ReadonlySet<Eyes> = new Set(["normal", "half", "wide", "sparkle", "teary", "wink", "confused"]);

/** Open-eye styles that bead eyes draw as a glossy bead (the rest are shared drawings). */
const BEAD: ReadonlySet<Eyes> = new Set(["normal", "half", "wide", "sparkle", "teary", "wink", "confused", "tiny"]);

/** Anime eyes with lashes (Lumi, Kaboo), plain ink eyes (Ribbit), eyeballs (Burg) or bead eyes (everyone else). */
type EyeKind = "anime" | "plain" | "bead" | "ball";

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
  /** Anime eyes: the iris, which moves inside the white of the eye. Bead eyes: the bead. */
  private readonly irisShape = new Graphics();
  private readonly irisMask = new Graphics();
  /** Anime eyes: lashes and lids, drawn over the iris. Bead eyes: the highlights. */
  private readonly lids = new Graphics();
  private readonly skin: number;
  private readonly iris?: number;
  private readonly boyish: boolean;
  private readonly tones: IrisTones;
  private readonly slits: boolean;
  private readonly delicate: boolean;
  private readonly bead?: BeadEyes;
  private readonly ball?: BallEyes;
  private style: Eyes = "normal";
  /** Whether only an inner part (iris or bead) follows the cursor. */
  private anime = false;
  private beaded = false;
  /** How far the pupil of an eyeball may roll without leaving the white. */
  private roll = 0;

  /** @param side -1 for the left eye, 1 for the right one. */
  constructor(
    private readonly side: -1 | 1,
    layout: FaceLayout,
    private readonly kind: EyeKind,
  ) {
    super();
    this.skin = layout.skin;
    this.iris = layout.iris;
    this.boyish = layout.boyish ?? false;
    this.tones = layout.irises?.[side < 0 ? 0 : 1] ?? AMBER;
    this.slits = layout.slits ?? false;
    this.delicate = layout.delicate ?? false;
    this.bead = layout.bead;
    this.ball = layout.ball;
    this.addChild(this.shape);
    if (kind === "anime") {
      this.addChild(this.irisMask, this.irisShape, this.lids);
      this.irisShape.mask = this.irisMask;
    } else if (kind === "bead" || kind === "ball") {
      this.addChild(this.irisShape, this.lids);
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
      // Upper lash: thick, usually with a little flick at the outer corner.
      lids
        .moveTo(-rx - 0.6, -ry * 0.05)
        .bezierCurveTo(-rx * 0.9, -ry * 1.05, rx * 0.9, -ry * 1.05, rx + 0.6, -ry * 0.05)
        .stroke({ width: 2.6 * size, color: PALETTE.ink, cap: "round" });
      lids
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
   * Delicate anime eye: a tapered lash that sweeps up at the outer corner, a
   * fold above it, and a lid that rests a little low for a calm look.
   */
  /** Boyish eye: a tall iris that burns from red at the top to yellow at the bottom, under a heavy lid with no flick. */
  private drawAmber(style: Eyes, size: number): void {
    const x = (d: number): number => d * this.side * size,
      y = (d: number): number => d * size;
    const drop = style === "half" ? 3.4 : style === "wide" ? -0.8 : style === "normal" ? 2 : 0.4;
    const outline = (g: Graphics): Graphics =>
      g
        .moveTo(x(-6.2), y(0.4 + drop))
        .bezierCurveTo(x(-4), y(-6 + drop), x(3.6), y(-6.8 + drop), x(6.8), y(-0.6 + drop))
        .bezierCurveTo(x(6.8), y(3.4), x(5), y(5.8), x(2.6), y(6))
        .lineTo(x(-3), y(6))
        .bezierCurveTo(x(-5.2), y(5.4), x(-6.2), y(3.4), x(-6.2), y(0.4 + drop))
        .closePath();
    const { bands, rays, shade: top, halo, pupil, edge } = this.tones;
    outline(this.shape.clear()).fill(0xfffaf6);
    outline(this.irisMask.clear()).fill(0xffffff);
    const k = style === "wide" ? 0.86 : 1,
      rx = 5 * size * k,
      ry = 6.1 * size * k,
      i = this.irisShape.clear();
    i.ellipse(0, 0, rx, ry)
      .fill(bands[0])
      .ellipse(0, ry * 0.2, rx * 0.93, ry * 0.76)
      .fill(bands[1])
      .ellipse(0, ry * 0.4, rx * 0.82, ry * 0.54)
      .fill(bands[2])
      .ellipse(0, ry * 0.58, rx * 0.64, ry * 0.34)
      .fill(bands[3]);
    for (const a of [0.55, 0.95, 1.35, 1.8, 2.2, 2.6])
      i.moveTo(Math.cos(a) * rx * 0.74, Math.sin(a) * ry * 0.74).lineTo(
        Math.cos(a) * rx * 0.93,
        Math.sin(a) * ry * 0.93,
      );
    i.stroke({ width: 0.4, color: rays, alpha: 0.7 })
      .ellipse(0, -ry * 0.62, rx * 0.96, ry * 0.4)
      .fill({ color: top, alpha: 0.9 })
      .ellipse(0, -ry * 0.18, rx * 0.68, ry * 0.52)
      .fill({ color: halo, alpha: 0.85 })
      .ellipse(0, -ry * 0.24, rx * 0.5, ry * 0.46)
      .fill(pupil)
      .ellipse(0, 0, rx, ry)
      .stroke({ width: 0.9, color: edge });
    const shineY = -ry * 0.3 + drop * 0.75 * size;
    if (style === "sparkle") i.star(-rx * 0.35, shineY, 4, 2.6 * size, size).fill(0xffffff);
    else i.circle(-rx * 0.4, shineY, 1.1 * size).fill(0xffffff);
    i.ellipse(-rx * 0.3, ry * 0.66, 1 * size, 0.6 * size).fill({ color: 0xfff6d8, alpha: 0.95 });
    this.lids
      .clear()
      .moveTo(x(-6.7), y(1.2 + drop))
      .bezierCurveTo(x(-4.4), y(-7 + drop), x(4), y(-8.4 + drop), x(7.5), y(-0.4 + drop))
      .lineTo(x(7.2), y(1.6 + drop))
      .bezierCurveTo(x(3.8), y(-5.6 + drop), x(-3.8), y(-5 + drop), x(-6.7), y(1.2 + drop))
      .closePath()
      .fill(0x36191b)
      .moveTo(x(-4.2), y(-6.8 + drop))
      .quadraticCurveTo(x(1), y(-9.2 + drop), x(6), y(-6 + drop))
      .stroke({ width: 0.6, color: 0xa8604f, cap: "round" })
      .moveTo(x(-3), y(6.2))
      .lineTo(x(3), y(6.3))
      .quadraticCurveTo(x(5.4), y(5.8), x(6.4), y(3.6))
      .stroke({ width: 0.7, color: 0x8a4a40, cap: "round" });
    if (style === "teary") {
      this.lids
        .moveTo(x(-4.8), y(4.6))
        .quadraticCurveTo(0, y(7.8), x(5.6), y(3.8))
        .stroke({ width: 1.4, color: PALETTE.sweat, cap: "round" });
    }
  }

  private drawDelicate(style: Eyes, size: number): void {
    this.shape.scale.set(1);
    const color = this.iris!;
    const dark = shade(color, -0.55);
    // Drawn looking outwards to the right, and mirrored for the left eye.
    const x = (dx: number): number => dx * this.side * size;
    const y = (dy: number): number => dy * size;
    const drop = style === "half" ? 3.8 : style === "wide" ? -0.6 : style === "normal" ? 1.5 : 0.4;
    const lid = (dy: number): number => y(dy + drop);
    const flat = style === "half" ? 2.2 : 0;
    const outline = (g: Graphics): Graphics =>
      g
        .moveTo(x(-6), lid(-1.5 - flat))
        .bezierCurveTo(x(-3.5), lid(-5.6 + flat), x(3.5), lid(-6 + flat), x(6.8), lid(-2.2 - flat))
        .bezierCurveTo(x(6.4), y(3.5), x(3.6), y(5.8), 0, y(5.8))
        .bezierCurveTo(x(-3.8), y(5.8), x(-5.6), y(3), x(-6), lid(-1.5 - flat))
        .closePath();
    outline(this.shape.clear()).fill(0xffffff);
    outline(this.irisMask.clear()).fill(0xffffff);

    const small = style === "wide" ? 0.82 : 1;
    const rx = 4.5 * size * small;
    const ry = 5.7 * size * small;
    const iris = this.irisShape
      .clear()
      .ellipse(0, 0.2, rx, ry)
      .fill(color)
      .ellipse(0, ry * 0.52, rx * 0.78, ry * 0.47)
      .fill(shade(color, 0.45))
      .ellipse(0, -ry * 0.6, rx, ry * 0.46)
      .fill({ color: dark, alpha: 0.55 })
      .ellipse(0, 0.2, rx, ry)
      .stroke({ width: 0.8, color: dark })
      .ellipse(0, 0, rx * 0.38, ry * 0.47)
      .fill(dark);
    // The light comes from the same side for both eyes.
    const shineY = y(-1.9 + drop * 0.5);
    if (style === "sparkle") iris.star(-1.4 * size, shineY, 4, 2.6 * size, 1 * size).fill(0xffffff);
    else iris.circle(-1.6 * size, shineY, 1.45 * size).fill(0xffffff);
    iris.circle(1.7 * size, y(2.8), 0.75 * size).fill({ color: 0xffffff, alpha: 0.9 });

    this.lids
      .clear()
      .moveTo(x(-6.6), lid(-0.8 - flat))
      .bezierCurveTo(x(-3.8), lid(-6.4 + flat), x(3.6), lid(-7.4 + flat), x(7.2), lid(-2.8 - flat))
      .lineTo(x(9), lid(-3.6 - flat))
      .quadraticCurveTo(x(8.2), lid(-1.4 - flat), x(6.6), lid(-0.4 - flat))
      .bezierCurveTo(x(4), lid(-4.8 + flat), x(-3), lid(-4.6 + flat), x(-6.6), lid(-0.8 - flat))
      .closePath()
      .fill(DELICATE.lash)
      .moveTo(x(-3.8), lid(-7.4 + flat * 0.4))
      .quadraticCurveTo(x(1.5), lid(-9.4 + flat * 0.4), x(6), lid(-6.6 + flat * 0.2))
      .stroke({ width: 0.6, color: DELICATE.crease, cap: "round" })
      .moveTo(x(-1.5), y(6.3))
      .quadraticCurveTo(x(2.4), y(6.6), x(5), y(4))
      .stroke({ width: 0.8, color: DELICATE.lowerLash, cap: "round" });
    if (style === "teary") {
      iris.ellipse(0, ry * 0.75, rx * 0.8, ry * 0.22).fill({ color: 0xffffff, alpha: 0.5 });
      this.lids
        .moveTo(x(-4.8), y(4.6))
        .quadraticCurveTo(0, y(7.6), x(5.4), y(3.8))
        .stroke({ width: 1.4, color: PALETTE.sweat, cap: "round" });
    }
  }

  /** A long, tapered stroke with a crease by the nose. False for the styles it shares with the others. */
  private drawSlit(style: Eyes, tilt: number): boolean {
    const g = this.shape;
    const x = (dx: number): number => dx * this.side;
    const pen = (width: number) => ({ width, color: SLIT_INK, cap: "round", join: "round" }) as const;
    g.scale.set(1);
    const open = style === "wide" || style === "tiny" || style === "sparkle";
    if (open || (style === "confused" && this.side > 0)) {
      const k = style === "wide" ? 1.1 : style === "tiny" ? 0.6 : 1;
      g.ellipse(x(-3), -2, 4.3 * k, 6.1 * k).fill(SLIT_INK);
      if (style === "sparkle") g.star(x(-3) + 1.1, -4.4, 4, 2.8, 1.1).fill(0xffffff);
      else g.circle(x(-3) + 1.3 * k, -2 - 2.6 * k, 1.6 * k).fill(0xffffff);
      return true;
    }
    if (style === "happy" || style === "closed" || style === "wink") {
      if (style !== "wink" || this.side > 0) {
        g.moveTo(-10, 0).quadraticCurveTo(0, style === "closed" ? 7.4 : -12.8, 10, 0);
        g.stroke(pen(1.9));
        return true;
      }
    } else if (!SLIT.has(style) && style !== "confused") {
      return false;
    }
    const lean = style === "teary" ? -1 : tilt;
    const [inner, outer, middle] = lean > 0 ? [3.5, -4.2, 1.6] : lean < 0 ? [-8.3, 5.4, -3.5] : [0, 0, 0];
    // The far eye sits a little flatter.
    const end = (this.side < 0 ? -5.4 : -3.4) + outer;
    const low = style === "half" ? 1.2 : 0;
    g.moveTo(x(15.9), end + low)
      .bezierCurveTo(x(0.6), -2.9 + middle + outer / 2 + low, x(-7), -0.4 + middle, x(-15.9), 4.5 + inner - low)
      .lineTo(x(-15), 5.1 + inner - low)
      .bezierCurveTo(x(-6), 1.7 + middle, x(2.2), -0.9 + middle + outer / 2 + low, x(15.9), end + 0.5 + low)
      .closePath()
      .fill(SLIT_INK)
      .stroke(pen(0.8));
    if (lean >= 0) {
      const down = lean > 0 ? -0.8 : 0;
      g.moveTo(x(-12.3), 0.2 + down)
        .lineTo(x(-16.9), 3.2 + down)
        .stroke(pen(1));
    }
    return true;
  }

  /** Shut eyes of a delicate face, in thin lines. False if it has no drawing of its own for that style. */
  private drawDelicateShut(style: Eyes): boolean {
    const g = this.shape;
    const x = (dx: number): number => dx * this.side;
    g.scale.set(1);
    const line = { width: 1.5, color: this.boyish ? 0x36191b : DELICATE.lash, cap: "round", join: "round" } as const;
    switch (style) {
      case "happy":
        g.moveTo(x(-5.6), 2.4).bezierCurveTo(x(-3), -3.4, x(3), -3.8, x(6.2), 1.6);
        if (!this.boyish) g.lineTo(x(8), 0.6);
        g.stroke(line);
        return true;
      case "closed":
      case "wink":
        g.moveTo(x(-5.6), 0.4).bezierCurveTo(x(-3), 4.2, x(3), 4.2, x(6.2), 0.2).stroke(line);
        if (this.boyish) return true;
        g.moveTo(x(5), 1.6)
          .lineTo(x(7.8), 2)
          .moveTo(x(3), 2.8)
          .lineTo(x(4.8), 4.2)
          .stroke({ ...line, width: 0.9 });
        return true;
      case "squeeze":
        g.moveTo(x(5.4), -3.6).lineTo(x(-4.6), 0.6).lineTo(x(5.4), 4.2).stroke(line);
        return true;
      default:
        return false;
    }
  }

  /**
   * Bead eye: a glossy, near-black bead with one big highlight and one
   * small one. Surprise makes it bigger, mischief shuts it halfway, and
   * tears make it shine. Only the bead rolls towards the cursor.
   */
  private drawBead(style: Eyes): void {
    const { rx: brx, ry: bry, color } = this.bead!;
    const s = this.side;
    const bead = this.irisShape.clear();
    const glint = this.lids.clear();
    const lid = this.shape.clear();
    this.shape.scale.set(1);

    // Each eye of a confused face is a different size: o_O
    const size =
      style === "wide"
        ? 1.2
        : style === "sparkle" || style === "teary"
          ? 1.1
          : style === "confused"
            ? s === 1
              ? 1.15
              : 0.68
            : 1;
    const rx = brx * size;
    const ry = bry * size;
    const big = Math.min(rx, ry) * 0.46;

    if (style === "tiny") {
      // Fear: the bead shrinks to a dot inside a white, wide-open eye.
      lid
        .ellipse(0, 0, rx * 1.15, ry * 1.1)
        .fill(0xffffff)
        .stroke(ink(1.6));
      bead.circle(0, 0, Math.max(1.4, rx * 0.34)).fill(color);
      return;
    }

    if (style === "half") {
      // Unimpressed: only the lower half of the bead shows, under a heavy, straight lid.
      const top = -ry * 0.05;
      bead
        .moveTo(-rx, top)
        .bezierCurveTo(-rx, ry * 1.32, rx, ry * 1.32, rx, top)
        .closePath()
        .fill(color)
        .ellipse(0, ry * 0.62, rx * 0.55, ry * 0.2)
        .fill({ color: shade(color, 0.35), alpha: 0.55 });
      glint.circle(rx * 0.34, ry * 0.3, big * 0.62).fill({ color: 0xffffff, alpha: 0.95 });
      lid
        .moveTo(-rx - 1.2, top - 0.3 * s)
        .lineTo(rx + 1.2, top + 0.3 * s)
        .stroke(ink(2.4));
      return;
    }

    // The bead: dark, with a softer glow at the bottom, like light through glass.
    bead
      .ellipse(0, 0, rx, ry)
      .fill(color)
      .ellipse(0, ry * 0.5, rx * 0.62, ry * 0.32)
      .fill({ color: shade(color, 0.4), alpha: 0.5 });

    // Highlights: a big one up and to the right, a small one down and to the left.
    if (style === "sparkle") {
      glint
        .star(rx * 0.3, -ry * 0.32, 4, big * 1.5, big * 0.55)
        .fill(0xffffff)
        .circle(-rx * 0.38, ry * 0.36, big * 0.45)
        .fill(0xffffff)
        .circle(rx * 0.45, ry * 0.3, big * 0.28)
        .fill({ color: 0xffffff, alpha: 0.9 });
    } else {
      glint
        .ellipse(rx * 0.3, -ry * 0.34, big, big * 1.1)
        .fill(0xffffff)
        .circle(-rx * 0.36, ry * 0.38, big * 0.42)
        .fill({ color: 0xffffff, alpha: 0.92 });
    }
    if (style === "teary") {
      // Brimming with tears: an extra shine and a wet line under the eye.
      glint.circle(-rx * 0.1, -ry * 0.05, big * 0.5).fill({ color: 0xffffff, alpha: 0.85 });
      lid
        .moveTo(-rx * 1.05, ry * 0.72)
        .quadraticCurveTo(0, ry * 1.25, rx * 1.05, ry * 0.72)
        .stroke({ width: 1.6, color: PALETTE.sweat, cap: "round" });
    }
  }

  /** Eyeball: surprise shrinks the pupil, hunger makes it huge, and a lid comes halfway down when it's unimpressed. */
  private drawBall(style: Eyes): void {
    const { radius, pupil } = this.ball!;
    const small = style === "confused" && this.side < 0;
    const r = radius * (style === "wide" || style === "tiny" ? 1.12 : small ? 0.72 : 1);
    const p =
      pupil * (style === "wide" ? 0.82 : style === "tiny" ? 0.4 : style === "sparkle" ? 1.14 : small ? 0.72 : 1);
    const line = ink(1.5);
    this.shape.scale.set(1);
    this.roll = Math.max(0, r - p - 0.5);
    this.shape.clear().circle(0, 0, r).fill(0xffffff).stroke(line);
    this.irisShape.clear().circle(0, 0, p).fill(BALL_INK);
    const lid = this.lids.clear();
    if (style === "half")
      lid
        .arc(0, 0, r, Math.PI + 0.1, -0.1)
        .closePath()
        .fill(shade(this.skin, -0.14))
        .stroke(line);
    if (style === "teary")
      lid
        .moveTo(-r, r * 0.72)
        .quadraticCurveTo(0, r * 1.5, r, r * 0.72)
        .stroke({ width: 1.5, color: PALETTE.sweat, cap: "round" });
  }

  /** Clears the iris or bead layers, for the shared drawings (stars, hearts, > <...). */
  private clearInner(): void {
    if (this.kind === "plain") return;
    this.irisShape.clear();
    this.irisMask.clear();
    this.lids.clear();
    this.irisShape.position.set(0, 0);
    this.lids.position.set(0, 0);
  }

  draw(style: Eyes, tilt = 0): void {
    this.style = style;
    const s = this.side;

    // Anime-eyed characters: real eyes with whites and an iris.
    const open = style !== "wink" || s !== 1;
    const confusedSmall = style === "confused" && s !== 1;
    this.anime = this.kind === "anime" && ANIME.has(style) && open;
    if (this.anime) {
      const size = style === "wide" ? 1.12 : style === "confused" ? (confusedSmall ? 0.7 : 1.15) : 1;
      const open = style === "wink" || style === "confused" ? "normal" : style;
      if (this.boyish) this.drawAmber(open, size);
      else if (this.delicate) this.drawDelicate(open, size);
      else this.drawAnime(open, size);
      return;
    }
    this.beaded = this.kind === "bead" && BEAD.has(style) && open;
    if (this.beaded) {
      this.drawBead(style === "wink" ? "normal" : style);
      return;
    }
    if (this.kind === "ball" && BEAD.has(style) && open) {
      this.drawBall(style === "wink" ? "normal" : style);
      return;
    }
    this.roll = 0;
    this.clearInner();
    const g = this.shape.clear();
    if (this.slits && this.drawSlit(style, tilt)) return;
    // Bead-eyed pets draw the shared shapes at the size of their eyes.
    if (this.delicate && this.drawDelicateShut(style)) return;
    this.shape.scale.set(this.bead ? Math.max(0.7, Math.min(1.15, this.bead.ry / 7)) : 1);
    if (this.delicate) this.shape.scale.set(0.8);
    if (this.ball) this.shape.scale.set(0.78);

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
          .rect(-6, -6, 12, 6)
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
      this.irisShape.position.set(x * 0.55, y * 0.55);
      return;
    }
    if (this.beaded) {
      // The bead rolls; its highlights barely move, like a reflection of a light that stays put.
      this.shape.position.set(0, 0);
      this.irisShape.position.set(x * BEAD_REACH, y * BEAD_REACH);
      this.lids.position.set(x * GLINT_REACH, y * GLINT_REACH);
      return;
    }
    if (this.kind === "ball") {
      this.shape.position.set(0, 0);
      this.irisShape.position.set((x / LOOK_RANGE.x) * this.roll, (y / LOOK_RANGE.y) * this.roll);
      return;
    }
    this.shape.position.set(BLINKING.has(this.style) ? x : 0, BLINKING.has(this.style) ? y : 0);
  }
}

function drawMouth(g: Graphics, mouth: Mouth, delicate = false): void {
  g.clear();
  const pen = (width: number) => (delicate ? { ...ink(width * 0.58), color: DELICATE.lip } : ink(width));
  if (delicate && (mouth === "smile" || mouth === "full")) {
    // A faint, calm smile.
    g.moveTo(-4.4, -1).quadraticCurveTo(0, 1.8, 4.4, -1).stroke(pen(2.5));
    return;
  }
  switch (mouth) {
    case "smile":
      g.moveTo(-5, -2).quadraticCurveTo(0, 3, 5, -2).stroke(pen(2.5));
      break;
    case "grin":
      g.moveTo(-8, -3)
        .quadraticCurveTo(0, 12, 8, -3)
        .closePath()
        .fill(PALETTE.ink)
        .ellipse(0, 2.3, 2.9, 1.5)
        .fill(PALETTE.tongue);
      break;
    case "flat":
      g.moveTo(-5, 0).lineTo(5, 0).stroke(pen(2.5));
      break;
    case "pout":
      // A tiny pouty "3" lip.
      g.moveTo(-3, -3).quadraticCurveTo(1, -2, -1, 0).quadraticCurveTo(1, 2, -3, 3).stroke(pen(2.2));
      break;
    case "shout":
      g.ellipse(0, 1, 5, 4).fill(PALETTE.ink);
      break;
    case "smirk":
      g.moveTo(-6, 0).quadraticCurveTo(1, 3, 6, -3).stroke(pen(2.5));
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
      g.moveTo(-7, -1).quadraticCurveTo(0, 4, 7, -1).stroke(pen(2.5));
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
        .stroke(pen(2.2));
      break;
    case "blep":
      g.moveTo(-5, -1)
        .lineTo(5, -1)
        .stroke(pen(2.2))
        .moveTo(-3, -1)
        .quadraticCurveTo(-3, 6, 1, 6)
        .quadraticCurveTo(4, 6, 3, -1)
        .fill(PALETTE.tongue)
        .stroke({ width: 1.4, color: 0xc9567c });
      break;
    case "cat":
      // :3
      g.moveTo(-7, -1).quadraticCurveTo(-3.5, 4, 0, -0.5).quadraticCurveTo(3.5, 4, 7, -1).stroke(pen(2.2));
      break;
    case "frown":
      g.moveTo(-5, 2).quadraticCurveTo(0, -3, 5, 2).stroke(pen(2.5));
      break;
    case "laugh":
      g.moveTo(-9, -3)
        .quadraticCurveTo(0, 16, 9, -3)
        .closePath()
        .fill(PALETTE.ink)
        .ellipse(0, 3.5, 3.6, 2)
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

/** Wisp's mouths: thin lines, and a crooked, toothy grin. False if it has no drawing of its own for that one. */
function drawBoyMouth(g: Graphics, mouth: Mouth): boolean {
  const lip = 0x5a2a2a,
    inside = 0x7a1f28,
    tongue = 0xd9707a;
  const pen = (width = 1) => ({ width, color: lip, cap: "round", join: "round" }) as const;
  const teeth = (tilt: number, w: number, h: number) => {
    const p = (x: number, y: number): [number, number] => [x, y - x * tilt];
    const shape = (k: number, up: number) =>
      g
        .moveTo(...p(-w * k, -h * 0.35 * k + up))
        .quadraticCurveTo(...p(0, h * 0.05 + (1 - k) * 2), ...p(w * k, -h * 0.35 * k + up))
        .quadraticCurveTo(...p(w * 0.86 * k, h * 0.75 * k), ...p(0, h * 0.95 * k))
        .quadraticCurveTo(...p(-w * 0.86 * k, h * 0.75 * k), ...p(-w * k, -h * 0.35 * k + up))
        .closePath();
    shape(1, 0).fill(inside).stroke(pen(0.9));
    shape(0.8, 0.3).fill(0xffffff);
  };
  switch (mouth) {
    case "smile":
    case "full":
      g.moveTo(-5.4, -1.6)
        .quadraticCurveTo(0, 3.2, 5.4, -1.6)
        .stroke(pen(1.1))
        .moveTo(-1, 3)
        .lineTo(0.8, 3)
        .stroke({ width: 0.6, color: 0xc48a78, cap: "round" });
      return true;
    case "grin":
      g.moveTo(-5.6, -1.4)
        .quadraticCurveTo(0, -0.9, 5.6, -1.4)
        .quadraticCurveTo(3.2, 3.4, 0, 3.4)
        .quadraticCurveTo(-3.2, 3.4, -5.6, -1.4)
        .closePath()
        .fill(inside)
        .ellipse(0, 2.1, 2.9, 1.1)
        .fill(tongue)
        .moveTo(-5.6, -1.4)
        .quadraticCurveTo(0, -0.9, 5.6, -1.4)
        .quadraticCurveTo(3.2, 3.4, 0, 3.4)
        .quadraticCurveTo(-3.2, 3.4, -5.6, -1.4)
        .closePath()
        .stroke(pen(0.9));
      return true;
    case "smirk":
      teeth(0.3, 6, 3.6);
      return true;
    case "laugh":
      g.moveTo(-6.6, -2.4)
        .quadraticCurveTo(0, -1.2, 6.6, -2.4)
        .quadraticCurveTo(5, 6, 0, 6)
        .quadraticCurveTo(-5, 6, -6.6, -2.4)
        .closePath()
        .fill(inside)
        .ellipse(0, 4.2, 3, 1.5)
        .fill(tongue)
        .moveTo(-5.6, -1.9)
        .quadraticCurveTo(0, -0.9, 5.6, -1.9)
        .lineTo(4.8, 0.2)
        .quadraticCurveTo(0, 1.2, -4.8, 0.2)
        .closePath()
        .fill(0xffffff)
        .moveTo(-6.6, -2.4)
        .quadraticCurveTo(0, -1.2, 6.6, -2.4)
        .quadraticCurveTo(5, 6, 0, 6)
        .quadraticCurveTo(-5, 6, -6.6, -2.4)
        .closePath()
        .stroke(pen(0.9));
      return true;
    case "flat":
      g.moveTo(-3.6, 0.2).lineTo(3.6, 0).stroke(pen(1.1));
      return true;
    case "pout":
      g.moveTo(-3.4, 1.2).quadraticCurveTo(0.4, -1.6, 3.6, 0.6).stroke(pen(1.1));
      return true;
    case "frown":
      g.moveTo(-4, 1.4).quadraticCurveTo(0, -2, 4, 1.4).stroke(pen(1.1));
      return true;
    case "o":
      g.ellipse(0, 0.8, 2, 2.6).fill(inside).stroke(pen(0.9));
      return true;
    case "shout":
      g.moveTo(-5, 2.8)
        .quadraticCurveTo(-4.4, -2.4, 0, -2.4)
        .quadraticCurveTo(4.4, -2.4, 5, 2.8)
        .quadraticCurveTo(0, 1.8, -5, 2.8)
        .closePath()
        .fill(inside)
        .stroke(pen(0.9))
        .moveTo(-3.4, -0.6)
        .quadraticCurveTo(0, -2.4, 3.4, -0.6)
        .lineTo(3, 0.4)
        .lineTo(-3, 0.4)
        .closePath()
        .fill(0xffffff);
      return true;
  }
  return false;
}

/**
 * A beak hinged at (0, 0). It can only open and shut, so a penguin never
 * grins, pouts or sticks out a tongue it doesn't have.
 */
function drawBeak(g: Graphics, state: BeakState, beak: Beak): void {
  g.clear();
  const line = { width: 1.5, color: beak.line, join: "round" } as const;
  if (state === "closed") {
    g.moveTo(-6, 0)
      .quadraticCurveTo(0, -4, 6, 0)
      .quadraticCurveTo(0, 7, -6, 0)
      .closePath()
      .fill(beak.color)
      .stroke(line)
      // Where the two halves meet.
      .moveTo(-3.8, 1.3)
      .quadraticCurveTo(0, 2.6, 3.8, 1.3)
      .stroke({ width: 1, color: beak.line, alpha: 0.7, cap: "round" });
  } else {
    const drop = state === "wide" ? 6.5 : 4.6;
    // The inside first, then the lower half, then the upper half over it.
    g.ellipse(0, 1 + drop / 2, 4.4, 1.6 + drop / 2)
      .fill(0x5b2333)
      .moveTo(-5, drop)
      .quadraticCurveTo(0, drop + 1.6, 5, drop)
      .quadraticCurveTo(0, drop + 7, -5, drop)
      .closePath()
      .fill(beak.color)
      .stroke(line)
      .moveTo(-6.5, 0)
      .quadraticCurveTo(0, -4.6, 6.5, 0)
      .quadraticCurveTo(0, 4, -6.5, 0)
      .closePath()
      .fill(beak.color)
      .stroke(line);
  }
  g.ellipse(-1.5, -0.6, 1.8, 0.9).fill({ color: 0xffffff, alpha: 0.7 });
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
