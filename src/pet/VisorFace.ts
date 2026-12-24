/**
 * Ferris's face: all you see of it is two lights in the dark of the visor, so
 * they do the work of the brows and the mouth too. In profile only one shows.
 * Zip has the same kind of face in the dark, with rings of light.
 */
import { Container, Graphics } from "pixi.js";

import { randomBetween } from "../shared/math";
import { Face, type Brows, type Expression, type Eyes, type FaceLayout } from "./Face";

const GLOW = 0xff5b52;
const SOFT = 0xff8a7c;
const CORE = 0xffc2b4;
const TEAR = 0x9be3ff;
const ROUND = { cap: "round", join: "round" } as const;
const BLINK_MS = 140;
/** Lights that are open, and so can blink and look around. */
const OPEN: ReadonlySet<Eyes> = new Set(["normal", "half", "wide", "sparkle", "teary", "tiny", "confused"]);
/** Where the only eye of the profile is. */
const PROFILE_X = 14;

/** One light, around (0, 0). `s` is the side of the face it's on, so brows slant towards the middle. */
function drawLight(g: Graphics, eyes: Eyes, brows: Brows, s: -1 | 1): void {
  g.clear().ellipse(0, 0, 7, 6.4).fill({ color: GLOW, alpha: 0.2 });
  const line = (width: number) => ({ width, color: SOFT, ...ROUND });
  const small = eyes === "confused" && s < 0;
  switch (eyes) {
    case "happy":
      g.moveTo(-4, 1.8).quadraticCurveTo(0, -5, 4, 1.8).stroke(line(2.5));
      return;
    case "closed":
      g.moveTo(-4, 0).quadraticCurveTo(0, 2.6, 4, 0).stroke(line(2.2));
      return;
    case "squeeze":
      g.moveTo(3.4 * s, -3.6)
        .lineTo(-3 * s, 0)
        .lineTo(3.4 * s, 3.6)
        .stroke(line(2.4));
      return;
    case "wink":
      if (s > 0) {
        g.moveTo(-4, 1).quadraticCurveTo(0, -4, 4, 1).stroke(line(2.5));
        return;
      }
      break;
    case "star":
      g.star(0, 0, 5, 6, 2.6).fill(0xffd166).star(0, 0, 5, 3, 1.3).fill(0xfff6da);
      return;
    case "heart":
      g.moveTo(0, 4.6).bezierCurveTo(-8, -1, -4, -6, 0, -2).bezierCurveTo(4, -6, 8, -1, 0, 4.6).fill(0xff7d92);
      return;
    case "dizzy":
      g.moveTo(0, 0);
      for (let t = 0; t <= Math.PI * 4; t += 0.35) g.lineTo(Math.cos(t) * 0.42 * t, Math.sin(t) * 0.42 * t);
      g.stroke(line(1.6));
      return;
    default:
      break;
  }

  // Slanted by the brows it doesn't have: towards the middle when cross, away from it when sad.
  const slant = brows === "angry" || brows === "focused" ? 1 : brows === "worried" || eyes === "teary" ? -1 : 0;
  if (slant && eyes !== "tiny") {
    const k = slant * s;
    const steep = brows === "focused" ? 1.5 : 2.4;
    g.poly([-4.4, -1.6 + k * steep, 4.4, -1.6 - k * steep, 3.6, 3.6, -3.6, 3.6]);
    g.fill(GLOW).ellipse(0, 1.6, 1.7, 1.5).fill(0xffe9e2);
    return;
  }
  if (eyes === "half" || brows === "sly") {
    g.moveTo(-4, -0.6)
      .lineTo(4, -0.6)
      .quadraticCurveTo(3.6, 4.4, 0, 4.4)
      .quadraticCurveTo(-3.6, 4.4, -4, -0.6)
      .fill(GLOW);
    g.ellipse(0, 1.6, 1.8, 1.7).fill(CORE);
    return;
  }
  const k = eyes === "wide" ? 1.25 : eyes === "sparkle" ? 1.2 : eyes === "tiny" ? 0.6 : small ? 0.7 : 1;
  g.ellipse(0, 0, 3.5 * k, 4.6 * k)
    .fill(GLOW)
    .ellipse(0, 0.3, 1.9 * k, 2.8 * k)
    .fill(CORE);
  if (eyes === "sparkle") g.star(-0.6, -1.4, 4, 2.6, 0.9).fill(0xffffff);
  else g.circle(-1, -1.8, 1.1 * k).fill(0xffffff);
}

/** One ring of light around (0, 0), for the dark Zip looks out of. */
function drawRing(g: Graphics, eyes: Eyes, brows: Brows, s: -1 | 1, color: number): void {
  g.clear();
  for (const r of [13, 10.5, 8]) g.circle(0, 0, r).fill({ color, alpha: 0.045 });
  const line = (width = 2.8) => ({ width, color, ...ROUND });
  switch (eyes) {
    case "happy":
      g.moveTo(-6, 3).bezierCurveTo(-5, -6.5, 5, -6.5, 6, 3).stroke(line(3));
      return;
    case "closed":
      g.moveTo(-5.5, -1).bezierCurveTo(-4, 4, 4, 4, 5.5, -1).stroke(line());
      return;
    case "squeeze":
      g.moveTo(4.6 * s, -5)
        .lineTo(-4 * s, 0)
        .lineTo(4.6 * s, 5)
        .stroke(line());
      return;
    case "wink":
      if (s > 0) {
        g.moveTo(-6, 2).bezierCurveTo(-4, -5, 4, -5, 6, 2).stroke(line(3));
        return;
      }
      break;
    case "star":
      g.star(0, 0.4, 5, 8.6, 4.2).fill({ color, alpha: 0.35 }).stroke(line(2.2));
      return;
    case "heart":
      g.moveTo(0, 6.4)
        .bezierCurveTo(-11, -1, -5.5, -9, 0, -3)
        .bezierCurveTo(5.5, -9, 11, -1, 0, 6.4)
        .closePath()
        .fill({ color: 0xff7d9c, alpha: 0.35 })
        .stroke({ ...line(2.4), color: 0xff8fab });
      return;
    case "dizzy":
      g.moveTo(0, 0);
      for (let t = 0; t <= Math.PI * 4.6; t += 0.3) g.lineTo(Math.cos(t) * 0.5 * t, Math.sin(t) * 0.5 * t);
      g.stroke(line(1.9));
      return;
    default:
      break;
  }

  // A lid across the ring, tilted like the brow it doesn't have.
  const cross = brows === "angry" || brows === "focused";
  const sad = brows === "worried" || eyes === "teary";
  if (eyes !== "tiny" && (cross || sad || eyes === "half" || brows === "sly")) {
    const tilt = s * (cross ? (brows === "angry" ? -0.45 : -0.25) : sad ? 0.4 : 0);
    const shut = eyes === "half" || brows === "sly" ? 0.05 : 0.42;
    g.moveTo(Math.cos(tilt - shut) * 6.6, Math.sin(tilt - shut) * 6.6)
      .arc(0, 0, 6.6, tilt - shut, tilt + Math.PI + shut)
      .closePath()
      .stroke(line());
    if (eyes === "teary") g.ellipse(0, 3, 2.6, 1.6).fill(0xe2fbff);
    return;
  }
  const small = eyes === "confused" && s < 0;
  const r =
    eyes === "wide" || eyes === "sparkle" ? 7.8 : eyes === "tiny" ? 3.4 : small ? 4.4 : brows === "raised" ? 7.2 : 6.6;
  // Tall rings, except when they shrink to a dot.
  g.ellipse(0, 0, r * 0.95, r * (eyes === "tiny" ? 1 : 1.24)).stroke(line(eyes === "tiny" ? 2.4 : 2.8));
  if (eyes === "sparkle") g.star(0, 0, 4, 4.6, 1.5).fill(0xe2fbff);
}

export class VisorFace extends Face {
  private readonly own = new Container();
  private readonly lights = [new Graphics(), new Graphics()] as const;
  private readonly extras = new Graphics();
  private readonly drops = [new Graphics(), new Graphics()] as const;
  private profile = 0;
  private looking = 0;
  private gaze = { x: 0, y: 0 };
  private clockMs = 0;
  private blinkInMs = randomBetween(2000, 5000);
  private speaking = false;

  constructor(private readonly visor: FaceLayout) {
    super(visor);
    for (const part of this.children) part.renderable = false;
    for (const tear of this.drops)
      tear
        .moveTo(0, -3)
        .quadraticCurveTo(2.6, 0.6, 0, 2.6)
        .quadraticCurveTo(-2.6, 0.6, 0, -3)
        .fill(TEAR)
        .stroke({ width: 0.8, color: 0x3f8fc4, ...ROUND });
    this.own.addChild(...this.lights, this.extras, ...this.drops);
    this.addChild(this.own);
    this.redraw();
  }

  /** From which side it's seen: -1 or 1 in profile, 0 from the front, looking `turn` aside. */
  see(profile: number, turn: number): void {
    const changed = profile !== this.profile;
    this.profile = profile;
    this.looking = turn;
    if (changed) this.redraw();
    this.place();
  }

  override show(expression: Expression): void {
    const before = this.expression;
    super.show(expression);
    if (this.expression !== before) this.redraw();
  }

  override setTalking(talking: boolean): void {
    this.speaking = talking;
  }

  override look(x: number, y: number): void {
    this.gaze = { x, y };
    this.place();
  }

  override update(deltaMs: number): void {
    this.clockMs += deltaMs;
    this.blinkInMs -= deltaMs;
    if (this.blinkInMs < -BLINK_MS) this.blinkInMs = randomBetween(2500, 6000);
    this.place();
    // There's no mouth to move: the lights flicker with its voice.
    this.own.alpha = this.speaking ? 0.86 + Math.sin(this.clockMs / 45) * 0.14 : 1;
  }

  private redraw(): void {
    const { eyes = "normal", brows = "none", blush, puffed, sweat } = this.expression ?? {};
    const { cheekX, cheekY, eyesY, rings } = this.visor;
    this.lights.forEach((light, i) => {
      if (rings === undefined) drawLight(light, eyes, brows, i ? 1 : -1);
      else drawRing(light, eyes, brows, i ? 1 : -1, rings);
    });
    const g = this.extras.clear();
    // Blushing, in steel: a warm shine on the cheeks.
    if (blush || puffed)
      for (const x of this.profile ? [this.profile * 15] : [-cheekX, cheekX])
        g.ellipse(x, cheekY + 1.5, 6, 3.2).fill({ color: 0xff8fa3, alpha: 0.55 });
    if (sweat) {
      const x = this.profile ? -this.profile * 12 : rings === undefined ? -19 : -cheekX - 11;
      g.moveTo(x, eyesY - 21)
        .quadraticCurveTo(x + 4, eyesY - 14.6, x, eyesY - 12.6)
        .quadraticCurveTo(x - 4, eyesY - 14.6, x, eyesY - 21)
        .fill(TEAR)
        .stroke({ width: 1, color: 0x3f8fc4, ...ROUND });
    }
    this.place();
  }

  /** Puts the lights where it's looking, and lets the tears run down the visor. */
  private place(): void {
    const { eyesY, eyeSpacing } = this.visor;
    const eyes = this.expression?.eyes ?? "normal";
    const open = OPEN.has(eyes);
    const far = Math.sign(this.looking);
    const reach = { x: open ? this.gaze.x * (this.profile ? 1.4 : 2.4) : 0, y: open ? this.gaze.y * 1.4 : 0 };
    const blinking = open && this.blinkInMs < 0;
    const shut = blinking ? Math.max(0.1, Math.abs(1 + (this.blinkInMs / BLINK_MS) * 2)) : 1;
    this.lights.forEach((light, i) => {
      const s = i ? 1 : -1;
      // Facing right, it's the left one that slants towards the front.
      light.visible = !this.profile || s === -this.profile;
      light.x = this.profile
        ? this.profile * PROFILE_X
        : s * (s === far ? eyeSpacing - 1.8 : eyeSpacing) + this.looking * 1.05;
      light.position.set(light.x + reach.x, eyesY + reach.y);
      light.scale.y = shut;
      light.rotation = eyes === "dizzy" ? (this.clockMs / 85) * s : 0;

      const tear = this.drops[i];
      const run = (this.clockMs / 1100 + i * 0.45) % 1;
      tear.visible = !!this.expression?.tears && light.visible;
      tear.position.set(light.x - reach.x + s * 1.5, eyesY + 9 + run * 16);
      tear.alpha = Math.min(1, run * 5, (1 - run) * 4);
    });
  }
}
