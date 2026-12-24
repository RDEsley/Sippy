/**
 * Azul's body: a small brown reindeer with a blue nose, a backpack, a
 * stethoscope and big antlers. Its arms reach for things (a candy, a patient),
 * its feet step and its ears flop. Also what it needs for its scenes: the
 * giant it turns into, the way it lies in the grass, its candy and its patient.
 */
import { Container, Graphics, Rectangle } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp } from "../shared/math";
import { Face, type Expression, type FaceLayout } from "./Face";
import type { BodyMotion } from "./spiderBody";

export const FUR = 0xd6a472;
const FUR_SHADE = 0xa87a56;
const FUR_DARK = 0x86604a;
const CREAM = 0xfff3e2;
const LINE = 0x44302b;
const HOOF = 0x4b4549;
const HOOF_LIGHT = 0xa39a9c;
const ANTLER = 0x8a6045;
const INNER_EAR = 0xffc9d6;
const NOSE = 0x2f5fc4;
const SHORTS = 0xd9654f;
const SHORTS_SHADE = 0xb94f3f;
const PACK = 0x3fae97;
const TUBE = 0x2f8f83;
const STEEL = 0xb9c6d6;
const HAT = 0xf78fb8;
const HAT_SHADE = 0xdf6f9f;
export const PINK = 0xffc0de;
export const LILAC = 0xd8bdf8;

const outline = (width = 3) => ({ width, color: LINE, join: "round", cap: "round" }) as const;

type Pair = readonly [number, number];

/** What its hands do: where each one is, and where the end of the stethoscope goes. */
export interface Reach {
  left?: Point;
  right?: Point;
  scope?: Point;
}

const REST = { left: { x: -25, y: -20 }, right: { x: 25, y: -20 }, scope: { x: 9, y: -17 } };
/** Arms up in the air, for a flight. */
const FLYING = { left: { x: -38, y: -45 }, right: { x: 38, y: -45 }, scope: { x: 9, y: -20 } };

/** How long two steps take, in ms. */
const STEP_MS = 520;

export class AzulBody extends Container {
  private readonly legs = [-1, 1].map(() => drawLeg());
  private readonly arms = [-1, 1].map(() => new Graphics());
  private readonly scope = new Graphics();
  private readonly ears = [-1, 1].map((side) => drawEar(side));
  private readonly hands = { left: { ...REST.left }, right: { ...REST.right }, scope: { ...REST.scope } };
  private reaching: Reach = {};
  private clockMs = 0;
  private walk = 0;
  private flight = 0;
  private drift = 0;
  private fall = 0;
  private seat = 0;

  constructor() {
    super();
    this.addChild(drawPack(), ...this.legs, drawTorso(), ...this.arms, this.scope);
    this.addChild(...[-1, 1].map((side) => drawAntler(new Graphics(), side, 36, -108)), ...this.ears, drawHead());
    // Fixed, or the pet would jitter against walls as its ears and arms move.
    this.boundsArea = new Rectangle(-80, -150, 160, 152);
    this.place();
  }

  /** Puts its hands somewhere, until told otherwise. Nothing: back to its sides. */
  reach(reach: Reach = {}): void {
    this.reaching = reach;
  }

  /** Where a hand is right now (-1: left, 1: right), relative to the feet. */
  hand(side: number): Point {
    return side < 0 ? this.hands.left : this.hands.right;
  }

  animate({ deltaMs, dx, dy, gait, airborne, asleep, seat = 0 }: BodyMotion): void {
    if (deltaMs <= 0) return;
    this.clockMs += deltaMs * (asleep ? 0.4 : 1);
    this.seat = seat;
    const k = (ms: number): number => 1 - Math.exp(-deltaMs / ms);
    this.walk += (gait - this.walk) * k(90);
    this.flight += (Number(airborne) - this.flight) * k(120);
    this.drift += (clamp((dx / deltaMs) * 2, -1, 1) - this.drift) * k(120);
    this.fall += (clamp((dy / deltaMs) * 2, -1, 1) - this.fall) * k(120);
    const base = airborne ? FLYING : REST;
    for (const part of ["left", "right", "scope"] as const) {
      const goal = this.reaching[part] ?? base[part];
      this.hands[part].x += (goal.x - this.hands[part].x) * k(110);
      this.hands[part].y += (goal.y - this.hands[part].y) * k(110);
    }
    this.place();
  }

  private place(): void {
    const step = Math.sin((this.clockMs / STEP_MS) * Math.PI * 2) * this.walk;
    this.legs.forEach((leg, i) => {
      const side = i === 0 ? -1 : 1;
      const swing = side * step;
      leg.position.set(side * 10 + swing * 2.5, -Math.max(0, swing) * 4 + this.flight * (2 + side * 1.2));
      leg.rotation = this.flight * (-side * 0.16 + this.drift * 0.35);
      // Sitting, both hooves point at you.
      leg.x += side * 7 * this.seat;
      leg.y += Math.sin(this.clockMs / 520 + i * 2.2) * 0.8 * this.seat;
      leg.rotation -= side * 0.45 * this.seat;
    });
    this.ears.forEach((ear, i) => {
      const side = i === 0 ? -1 : 1;
      const breeze = Math.sin(this.clockMs / 800 + i) * 0.03;
      ear.rotation = side * (breeze - this.fall * 0.35) - this.drift * 0.2;
    });
    const { left, right, scope } = this.hands;
    const breath = Math.sin(this.clockMs / 700) * 0.4;
    drawArm(this.arms[0].clear(), -1, { x: left.x + step * 3, y: left.y + breath });
    drawArm(this.arms[1].clear(), 1, { x: right.x + step * 3, y: right.y + breath });
    const dangle = this.reaching.scope ? 0 : -this.drift * 5 + step;
    drawScope(this.scope.clear(), { x: scope.x + dangle, y: scope.y });
  }
}

// --- Pieces ------------------------------------------------------------------

/** A leg of its own, standing on (0, 0). */
function drawLeg(): Graphics {
  return new Graphics()
    .roundRect(-6, -14, 12, 12, 4)
    .fill(FUR)
    .stroke(outline())
    .poly([-7.5, -7, 7.5, -7, 9, 0, -9, 0])
    .fill(HOOF)
    .stroke(outline(2.6))
    .moveTo(0, -4)
    .lineTo(0, 0)
    .stroke({ width: 2, color: HOOF_LIGHT });
}

const drawPack = (): Graphics => new Graphics().roundRect(-25, -40, 50, 25, 9).fill(PACK).stroke(outline());

function drawTorso(): Graphics {
  const g = new Graphics();
  const body = (): Graphics =>
    g
      .moveTo(-13, -43)
      .bezierCurveTo(-19, -34, -21, -26, -20, -16)
      .lineTo(20, -16)
      .bezierCurveTo(21, -26, 19, -34, 13, -43)
      .closePath();
  body().fill(FUR);
  g.ellipse(0, -25, 12.5, 13).fill(CREAM);
  body().stroke(outline());
  // Shorts.
  g.moveTo(-20.5, -21)
    .quadraticCurveTo(0, -17, 20.5, -21)
    .lineTo(22, -8)
    .lineTo(3, -7)
    .lineTo(0, -11)
    .lineTo(-3, -7)
    .lineTo(-22, -8)
    .closePath()
    .fill(SHORTS)
    .stroke(outline());
  g.moveTo(9, -8.6).lineTo(20, -9.4).lineTo(19, -18).quadraticCurveTo(17, -11, 9, -8.6).fill(SHORTS_SHADE);
  // The straps of the backpack.
  for (const s of [-1, 1]) {
    for (const style of [outline(6.4), { width: 2.6, color: PACK, cap: "round" } as const]) {
      g.moveTo(s * 13, -40)
        .quadraticCurveTo(s * 18, -31, s * 18, -22)
        .stroke(style);
    }
  }
  return g;
}

function drawArm(g: Graphics, side: number, hand: Point): void {
  const from = { x: side * 13, y: -34 };
  const elbow = { x: (from.x + hand.x) / 2 + side * 3, y: (from.y + hand.y) / 2 + 2 };
  for (const style of [outline(13), { width: 8, color: FUR, cap: "round" } as const])
    g.moveTo(from.x, from.y).quadraticCurveTo(elbow.x, elbow.y, hand.x, hand.y).stroke(style);
  g.circle(hand.x, hand.y, 6.2)
    .fill(HOOF)
    .stroke(outline(2.4))
    .moveTo(hand.x, hand.y + 1)
    .lineTo(hand.x, hand.y + 5.5)
    .stroke({ width: 1.8, color: HOOF_LIGHT, cap: "round" });
}

function drawScope(g: Graphics, end: Point): void {
  const tube = { width: 3.4, color: TUBE, cap: "round", join: "round" } as const;
  const lean = Math.sign(end.x) * 4;
  g.moveTo(-12, -39)
    .quadraticCurveTo(-9, -26, 0, -26)
    .quadraticCurveTo(9, -26, 12, -39)
    .stroke(tube)
    .moveTo(0, -26)
    .bezierCurveTo(0, -14, end.x - lean, end.y - (Math.abs(end.x) > 30 ? 2 : 14), end.x, end.y)
    .stroke(tube)
    .circle(end.x, end.y, 5)
    .fill(STEEL)
    .stroke(outline(2))
    .circle(end.x, end.y, 2)
    .fill(0xffffff);
}

/** One antler growing out of (x0, y0): a beam curving up, with two more prongs. */
function drawAntler(g: Graphics, side: number, x0: number, y0: number, size = 1): Graphics {
  const at = (x: number, y: number): [number, number] => [side * (x0 + x * size), y0 + y * size];
  const width = 8 * Math.pow(size, 0.8);
  for (const style of [outline(width + 5), { width, color: ANTLER, cap: "round", join: "round" } as const]) {
    g.moveTo(...at(-14, 20))
      .quadraticCurveTo(...at(-9, 6), ...at(-2, 3))
      .quadraticCurveTo(...at(16, 1), ...at(20, -14))
      .quadraticCurveTo(...at(22, -24), ...at(15, -36))
      .stroke(style)
      .moveTo(...at(9, 0))
      .quadraticCurveTo(...at(30, 2), ...at(37, -11))
      .stroke(style)
      .moveTo(...at(18, -9))
      .quadraticCurveTo(...at(29, -14), ...at(31, -26))
      .stroke(style);
  }
  return g;
}

/** An ear, turning around where it meets the head. */
function drawEar(side: number): Graphics {
  const s = side;
  const g = new Graphics()
    .moveTo(s * 32, -80)
    .bezierCurveTo(s * 42, -88, s * 56, -80, s * 55, -69)
    .bezierCurveTo(s * 48, -63, s * 40, -64, s * 33, -68)
    .closePath()
    .fill(FUR_SHADE)
    .stroke(outline())
    .moveTo(s * 38, -76)
    .bezierCurveTo(s * 44, -80, s * 51, -76, s * 50.5, -70.5)
    .bezierCurveTo(s * 46, -67, s * 41, -69, s * 38, -76)
    .fill(INNER_EAR);
  g.pivot.set(s * 34, -74);
  g.position.copyFrom(g.pivot);
  return g;
}

function drawHead(): Graphics {
  return new Graphics()
    .moveTo(0, -98)
    .bezierCurveTo(24, -98, 37, -84, 37, -66)
    .bezierCurveTo(37, -47, 22, -37, 0, -37)
    .bezierCurveTo(-22, -37, -37, -47, -37, -66)
    .bezierCurveTo(-37, -84, -24, -98, 0, -98)
    .closePath()
    .fill(FUR)
    .stroke(outline())
    .moveTo(0, -65)
    .bezierCurveTo(8, -65, 11, -62, 14, -59)
    .bezierCurveTo(23, -53, 20, -39.5, 0, -39.5)
    .bezierCurveTo(-20, -39.5, -23, -53, -14, -59)
    .bezierCurveTo(-11, -62, -8, -65, 0, -65)
    .fill(CREAM)
    .ellipse(0, -60.5, 5.6, 4.1)
    .fill(NOSE)
    .stroke(outline(1.6))
    .ellipse(-1.8, -61.9, 1.7, 1)
    .fill({ color: 0xffffff, alpha: 0.9 });
}

/** The hat it came with: a candy-pink top hat with a lilac ribbon and a drop of water. */
export function drawTopHat(): Graphics {
  const g = new Graphics();
  const crown = (): Graphics =>
    g
      .moveTo(-28, -88)
      .quadraticCurveTo(-29, -112, -34, -134)
      .quadraticCurveTo(0, -143, 34, -134)
      .quadraticCurveTo(29, -112, 28, -88)
      .closePath();
  crown().fill(HAT);
  g.moveTo(28, -88)
    .quadraticCurveTo(29, -112, 34, -134)
    .quadraticCurveTo(27, -137, 19, -138)
    .quadraticCurveTo(19, -112, 15, -90)
    .closePath()
    .fill(HAT_SHADE)
    .moveTo(-28, -88)
    .lineTo(-28.8, -103)
    .quadraticCurveTo(0, -110, 28.8, -103)
    .lineTo(28, -88)
    .closePath()
    .fill(LILAC)
    .stroke(outline(2.4));
  crown().stroke(outline());
  g.moveTo(0, -132)
    .bezierCurveTo(6, -123, 10.5, -118, 10.5, -111)
    .bezierCurveTo(10.5, -98.5, -10.5, -98.5, -10.5, -111)
    .bezierCurveTo(-10.5, -118, -6, -123, 0, -132)
    .closePath()
    .fill(0x58b8f0)
    .stroke(outline(2.4))
    .moveTo(-6.4, -111)
    .quadraticCurveTo(-6.2, -106.6, -2.6, -105.4)
    .stroke({ width: 2.2, color: 0xffffff, cap: "round" })
    // The brim.
    .moveTo(-46, -83)
    .bezierCurveTo(-50, -91, -42, -94, -34, -93)
    .quadraticCurveTo(0, -101, 34, -93)
    .bezierCurveTo(42, -94, 50, -91, 46, -83)
    .bezierCurveTo(42, -77, 32, -81, 24, -83)
    .quadraticCurveTo(0, -89, -24, -83)
    .bezierCurveTo(-32, -81, -42, -77, -46, -83)
    .closePath()
    .fill(HAT)
    .stroke(outline());
  g.y = -6;
  return g;
}

export const AZUL_FACE: FaceLayout = {
  eyesY: -69,
  eyeSpacing: 18,
  mouthY: -51.5,
  cheekX: 27,
  cheekY: -57,
  skin: FUR,
  bead: { rx: 5.4, ry: 7, color: 0x2a1d20 },
  mouthScale: 0.72,
};

// --- Lying in the grass --------------------------------------------------------

/** Lying down on its side of the grass, asleep. Wears `hat`. */
export class AzulNap extends Container {
  private readonly head = new Container();
  private clockMs = 0;

  constructor(hat: Container) {
    super();
    const g = new Graphics();
    const body = (): Graphics =>
      g.moveTo(-6, -2).bezierCurveTo(-4, -44, 30, -48, 56, -42).bezierCurveTo(84, -36, 88, -14, 82, -2).closePath();
    body().fill(FUR);
    g.moveTo(50, -43)
      .bezierCurveTo(84, -38, 90, -16, 82, -2)
      .lineTo(48, -2)
      .quadraticCurveTo(42, -22, 50, -43)
      .fill(SHORTS)
      .stroke(outline(2.4));
    body().stroke(outline());
    g.roundRect(80, -12, 14, 12, 4).fill(FUR).stroke(outline(2.6));
    g.roundRect(90, -13, 15, 13, 4).fill(HOOF).stroke(outline(2.6));
    g.roundRect(6, -50, 34, 24, 9).fill(PACK).stroke(outline());
    for (const [arm, hoof] of [
      [-50, -60],
      [20, 40],
    ]) {
      g.roundRect(arm, -11, 25, 11, 5).fill(FUR).stroke(outline(2.6));
      g.roundRect(hoof, -11, 13, 11, 4.5).fill(HOOF).stroke(outline(2.6));
    }
    const face = new Face(AZUL_FACE);
    face.show({ eyes: "closed", mouth: "smile", brows: "none", blush: true });
    const ears = [-1, 1].map((side) => {
      const ear = drawEar(side);
      ear.rotation = side * 0.35;
      return ear;
    });
    const antlers = [-1, 1].map((side) => drawAntler(new Graphics(), side, 36, -108));
    this.head.addChild(...antlers, ...ears, drawHead(), face, hat);
    this.head.pivot.set(0, -40);
    this.head.position.set(-6, -7);
    this.addChild(g, this.head);
  }

  /** Slow, deep breaths. */
  breathe(deltaMs: number): void {
    this.clockMs += deltaMs;
    const breath = Math.sin(this.clockMs / 750);
    this.head.rotation = -0.06 + breath * 0.012;
    this.head.y = -7 + breath * 0.9;
  }
}

/** A strip of grass blades growing from y = 0, from `from` to `to`. */
export function drawGrass(from: number, to: number, color: number, height: number, flowers: readonly Pair[] = []) {
  const g = new Graphics();
  for (let x = from, i = 0; x <= to; x += 6, i++) {
    const tall = height * (0.7 + 0.5 * Math.abs(Math.sin(i * 2.3)));
    g.moveTo(x - 5, 0)
      .quadraticCurveTo(x - 1, -tall * 0.6, x + Math.sin(i * 1.7) * 6, -tall)
      .quadraticCurveTo(x + 3, -tall * 0.5, x + 5, 0)
      .fill(color);
  }
  for (const [x, petals] of flowers) {
    for (const [dx, dy] of [
      [-4, 0],
      [4, 0],
      [0, -4],
      [0, 4],
    ])
      g.circle(x + dx, -14 + dy, 3.6).fill(petals);
    g.circle(x, -14, 2.6).fill(0xf5a93b);
  }
  return g;
}

// --- The cotton candy, the ball and the patient ----------------------------------

/** Overlapping puffs with a single line around all of them. */
function puffs(g: Graphics, list: readonly (readonly [x: number, y: number, r: number, color: number])[]): void {
  for (const [x, y, r] of list) g.circle(x, y, r + 1.5).fill(LINE);
  for (const [x, y, r, color] of list) g.circle(x, y, r - 1.5).fill(color);
}

/** How many bites a cotton candy takes. */
export const CANDY_BITES = 4;
/** From the last puff eaten to the first one. */
const FLUFF = [
  [3, -36, 11, PINK],
  [14, -38, 11, PINK],
  [-9, -36, 11, LILAC],
  [2, -46, 12, PINK],
  [13, -51, 12, LILAC],
  [-8, -51, 12, PINK],
  [2, -59, 11, PINK],
] as const;

/** A cotton candy held at (0, 0), after some bites (`CANDY_BITES`: only the stick is left). */
export function drawCandy(g: Graphics, bites: number): Graphics {
  g.clear();
  for (const style of [outline(6), { width: 3, color: CREAM, cap: "round" } as const])
    g.moveTo(0, 6).lineTo(3, -32).stroke(style);
  const left = FLUFF.slice(0, Math.ceil(FLUFF.length * (1 - bites / CANDY_BITES)));
  puffs(g, left);
  if (left.length > 3)
    g.moveTo(-10, -52)
      .quadraticCurveTo(-7, -58, -2, -57)
      .stroke({ width: 2.4, color: 0xffffff, alpha: 0.85, cap: "round" });
  return g;
}

/** The little golden ball that makes it huge. */
export const drawBall = (): Graphics =>
  new Graphics()
    .circle(0, 0, 11)
    .fill({ color: 0xffe9a8, alpha: 0.45 })
    .circle(0, 0, 6.5)
    .fill(0xffb52e)
    .stroke(outline(2.2))
    .circle(-2, -2, 1.8)
    .fill(0xffffff);

/** The patient: a duckling facing left, being very brave. */
export function drawDuckling(): Graphics {
  const yellow = 0xffdc6b;
  const orange = 0xf58b3c;
  const g = new Graphics();
  for (const foot of [-5, 6])
    g.moveTo(foot, -6)
      .lineTo(foot, -2)
      .stroke(outline(5))
      .ellipse(foot - 2, -1.8, 5.4, 2.6)
      .fill(orange)
      .stroke(outline(2));
  return g
    .moveTo(-14, -18)
    .bezierCurveTo(-15, -4, 12, -1, 18, -12)
    .quadraticCurveTo(22, -19, 24, -27)
    .quadraticCurveTo(16, -25, 11, -25)
    .lineTo(-8, -30)
    .closePath()
    .fill(yellow)
    .stroke(outline(2.6))
    .moveTo(-2, -20)
    .quadraticCurveTo(9, -23, 15, -17)
    .quadraticCurveTo(9, -8, 1, -11)
    .quadraticCurveTo(-3, -14, -2, -20)
    .closePath()
    .fill(0xf2bd45)
    .stroke(outline(2.2))
    .moveTo(-3, -52)
    .quadraticCurveTo(-5, -59, 1, -60)
    .moveTo(-2, -52)
    .quadraticCurveTo(1, -57, 6, -57)
    .stroke(outline(2.4))
    .circle(-3, -39, 14)
    .fill(yellow)
    .stroke(outline(2.6))
    .moveTo(-10, -29)
    .quadraticCurveTo(-3, -24, 6, -28)
    .lineTo(4, -22)
    .lineTo(-9, -22)
    .closePath()
    .fill(yellow)
    .moveTo(-12, -39)
    .quadraticCurveTo(-23, -39, -22, -35.5)
    .quadraticCurveTo(-18, -32, -11, -34)
    .closePath()
    .fill(orange)
    .stroke(outline(2))
    .ellipse(-6, -42, 2.5, 3.2)
    .fill(0x2a1d20)
    .circle(-6.8, -43.3, 1.1)
    .fill(0xffffff)
    .ellipse(1, -36, 3.4, 2.2)
    .fill({ color: 0xff8fa3, alpha: 0.7 });
}

// --- The giant -----------------------------------------------------------------

/** From the floor to the top of the giant's antlers. */
export const GIANT_HEIGHT = 340;

/** Upright on two legs: long arms, a shaggy mantle, huge antlers and a hat that's now far too small. */
export class AzulGiant extends Container {
  private readonly arms = [-1, 1].map((side) => drawGiantArm(side));
  private readonly top = new Container();
  private readonly face = new Face({
    eyesY: -234,
    eyeSpacing: 13,
    eyeScale: 0.68,
    mouthY: -207,
    mouthScale: 0.62,
    cheekX: 17,
    cheekY: -222,
    cheekScale: 0.45,
    skin: FUR,
    bead: { rx: 5.4, ry: 6.6, color: 0x2a1d20 },
  });
  private clockMs = 0;

  constructor(hat: Container) {
    super();
    hat.scale.set(0.62);
    hat.position.set(0, -194);
    const antlers = [-1, 1].map((side) => drawAntler(new Graphics(), side, 20, -254, 2.1));
    this.top.addChild(...antlers, drawGiantHead(), this.face, hat);
    this.top.pivot.set(0, -205);
    this.top.position.copyFrom(this.top.pivot);
    this.addChild(drawGiantLegs(), ...this.arms, drawGiantTorso(), this.top);
    this.feel({ eyes: "normal", mouth: "smile", brows: "none" });
  }

  feel(expression: Expression): void {
    this.face.show(expression);
  }

  /** `raise`: how far each arm is lifted out to its side (left, right), in radians. */
  update(deltaMs: number, raise: Pair = [0, 0], nod = 0): void {
    this.clockMs += deltaMs;
    const breath = Math.sin(this.clockMs / 520);
    this.arms.forEach((arm, i) => (arm.rotation = (i === 0 ? 1 : -1) * (raise[i] + breath * 0.012)));
    this.top.rotation = nod;
    this.top.y = -205 + breath * 1.2;
    this.face.update(deltaMs);
  }
}

function drawGiantLegs(): Graphics {
  const g = new Graphics();
  for (const s of [-1, 1]) {
    g.poly([s * 10, -70, s * 13, -8, s * 29, -8, s * 32, -70])
      .fill(FUR)
      .stroke(outline())
      .poly([s * 11, -13, s * 31, -13, s * 34, 0, s * 8, 0])
      .fill(HOOF)
      .stroke(outline())
      .moveTo(s * 21, -8)
      .lineTo(s * 21, 0)
      .stroke({ width: 2.4, color: HOOF_LIGHT });
  }
  return g;
}

/** Down to its knees, with three thick fingers and a thumb. Turns at the shoulder. */
function drawGiantArm(s: number): Graphics {
  const g = new Graphics()
    .moveTo(s * 46, -190)
    .bezierCurveTo(s * 84, -186, s * 80, -130, s * 82, -78)
    .lineTo(s * 60, -78)
    .bezierCurveTo(s * 58, -120, s * 56, -140, s * 40, -160)
    .closePath()
    .fill(FUR)
    .stroke(outline());
  for (const style of [outline(11), { width: 6, color: HOOF, cap: "round" } as const])
    g.moveTo(s * 60, -72)
      .lineTo(s * 53, -60)
      .stroke(style);
  for (const x of [64, 71.5, 79])
    g.roundRect(s * x - 5, -78, 10, 27, 5)
      .fill(HOOF)
      .stroke(outline(2.4));
  g.pivot.set(s * 58, -178);
  g.position.copyFrom(g.pivot);
  return g;
}

function drawGiantTorso(): Graphics {
  const g = new Graphics();
  const body = (): Graphics =>
    g
      .moveTo(-42, -180)
      .bezierCurveTo(-44, -150, -38, -120, -38, -96)
      .lineTo(38, -96)
      .bezierCurveTo(38, -120, 44, -150, 42, -180)
      .closePath();
  body().fill(FUR);
  g.ellipse(0, -122, 27, 34).fill(CREAM);
  body().stroke(outline());
  g.moveTo(-40, -106)
    .quadraticCurveTo(0, -98, 40, -106)
    .lineTo(43, -56)
    .quadraticCurveTo(24, -51, 6, -55)
    .lineTo(0, -70)
    .lineTo(-6, -55)
    .quadraticCurveTo(-24, -51, -43, -56)
    .closePath()
    .fill(SHORTS)
    .stroke(outline())
    .moveTo(26, -56)
    .lineTo(41, -58)
    .lineTo(38.5, -100)
    .quadraticCurveTo(37, -74, 26, -56)
    .fill(SHORTS_SHADE);
  // The mantle: two rows of long tufts, from shoulder to shoulder.
  const row = (half: number, top: number, bottom: number, tufts: number, color: number): void => {
    g.moveTo(-half * 0.45, top).bezierCurveTo(-half * 0.8, top + 2, -half, top + 14, -half, bottom - 16);
    for (let i = 0; i < tufts; i++) {
      const from = -half + (2 * half * i) / tufts;
      const to = -half + (2 * half * (i + 1)) / tufts;
      const middle = (from + to) / 2;
      const tip = bottom + 12 * (1 - Math.abs(middle) / half) + (i % 2 ? 7 : 0);
      g.quadraticCurveTo(from + 1, tip - 9, middle + Math.sign(middle) * 2, tip).quadraticCurveTo(
        to - 1,
        tip - 12,
        to,
        bottom - 16,
      );
    }
    g.bezierCurveTo(half, top + 14, half * 0.8, top + 2, half * 0.45, top)
      .closePath()
      .fill(color)
      .stroke(outline());
  };
  row(86, -216, -140, 11, FUR_DARK);
  row(76, -219, -160, 9, FUR_SHADE);
  for (const [x, y] of [
    [-52, -192],
    [52, -192],
    [-34, -180],
    [36, -180],
    [-62, -178],
    [63, -178],
  ])
    g.moveTo(x - 3, y - 7)
      .quadraticCurveTo(x - 3, y + 1, x, y + 7)
      .quadraticCurveTo(x + 3, y + 1, x + 4, y - 5)
      .stroke({ width: 2.4, color: FUR_DARK, cap: "round", join: "round" });
  return g;
}

function drawGiantHead(): Graphics {
  const g = new Graphics();
  for (const s of [-1, 1])
    g.moveTo(s * 20, -240)
      .bezierCurveTo(s * 32, -250, s * 46, -240, s * 44, -230)
      .quadraticCurveTo(s * 32, -224, s * 21, -230)
      .closePath()
      .fill(FUR_SHADE)
      .stroke(outline());
  return g
    .moveTo(0, -262)
    .bezierCurveTo(20, -262, 26, -248, 24, -234)
    .bezierCurveTo(23, -222, 23, -212, 19, -204)
    .bezierCurveTo(12, -195, -12, -195, -19, -204)
    .bezierCurveTo(-23, -212, -23, -222, -24, -234)
    .bezierCurveTo(-26, -248, -20, -262, 0, -262)
    .closePath()
    .fill(FUR)
    .stroke(outline())
    .moveTo(0, -228)
    .bezierCurveTo(12, -228, 22, -214, 16, -205)
    .bezierCurveTo(10, -198, -10, -198, -16, -205)
    .bezierCurveTo(-22, -214, -12, -228, 0, -228)
    .fill(CREAM)
    .ellipse(0, -219, 7.6, 5.4)
    .fill(NOSE)
    .stroke(outline(1.8))
    .ellipse(-2.4, -220.8, 2.2, 1.3)
    .fill({ color: 0xffffff, alpha: 0.9 });
}
