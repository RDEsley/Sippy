/**
 * Nix's body: a small albino fox with a big head, ears that turn towards
 * every noise and a tail that lives its own life. The tail is a chain that
 * lags behind the body. It sits facing you; to walk, it stands up sideways,
 * the body stretching out behind the head on four trotting legs.
 */
import { Container, Graphics, Rectangle } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp, lerp, randomBetween } from "../shared/math";
import type { BodyMotion } from "./spiderBody";

export const FUR = 0xfffbfa;
const SHADE = 0xf3e3ea;
const LINE = 0xb0879b;
const PINK = 0xffb6c6;
const NOSE = 0xf07f9c;

const outline = { width: 3, color: LINE, join: "round", cap: "round" } as const;

/** Half the tail's width along its length, from the root to the tip. */
const TAIL = [5, 9, 13, 16, 17, 15, 10, 4] as const;
const TAIL_STEP = 11.5;
/** As in the old tales: a fox grows a new tail as it gets wiser, up to nine. */
export const MAX_TAILS = 9;
/** Pet levels between one tail and the next. */
export const LEVELS_PER_TAIL = 10;

/** How many tails it has at a pet level: one more every 10 levels. */
export const tailsAt = (level: number): number =>
  Math.min(MAX_TAILS, 1 + Math.floor(Math.max(0, level) / LEVELS_PER_TAIL));

/** One of its tails. */
interface Tail {
  /** Its place in the fan: 1 is low on its own side, 0 straight up, -1 low on the other side. */
  spot: number;
  /** 0: just sprouting, 1: fully grown. */
  size: number;
  /** How far each joint is bent away from its resting curl. */
  bend: number[];
}

const sprout = (spot: number): Tail => ({ spot, size: 0, bend: TAIL.map(() => 0) });

/** The distance covered by one full step of all four legs. */
const STRIDE = 34;

export class FoxBody extends Container {
  private readonly tailArt = new Graphics();
  private tails: Tail[] = [{ ...sprout(1), size: 1 }];
  private tailCount = 1;
  /** `tailCount` on its way to a new number, for a fan that opens smoothly. */
  private fan = 1;
  /** The body on its four legs, seen from the side. */
  private readonly standing = new Graphics();
  /** The tail and the standing body, drawn as if it walked to the left and mirrored to the right. */
  private readonly rear = new Container();
  /** Sitting, facing you. */
  private readonly sitting = new Container();
  private readonly ears = [-1, 1].map((side) => drawEar(side));
  private readonly paws = [-1, 1].map(() => new Graphics());
  private readonly hindLegs = [-1, 1].map(() => new Graphics());
  private clockMs = randomBetween(0, 5000);
  private step = 0;
  /** The side the tail is on, away from where it walks: -1 or 1. */
  private side = 1;
  /** The same, while it's still turning. */
  private turn = 1;
  /** 0: sitting, 1: standing on all fours. */
  private stand = 0;
  private speed = { x: 0, y: 0 };
  /** Diving headfirst, the tails stick up in the air: 0 to 1. */
  private dive = 0;
  /** An ear that flicks now and then. */
  private flick = { ear: 0, ms: 0, waitMs: 1200 };

  constructor() {
    super();
    this.rear.addChild(this.tailArt, this.standing);
    this.fitBounds();
    this.sitting.addChild(...this.hindLegs, drawTorso(), ...this.paws);
    this.addChild(this.rear, this.sitting, ...this.ears, drawHead());
    this.pose(0, false, false);
  }

  /** How many tails it shows. They sprout one by one unless `instantly`. */
  setTails(count: number, instantly = false): void {
    this.tailCount = clamp(Math.round(count), 1, MAX_TAILS);
    while (this.tails.length < this.tailCount) this.tails.push(sprout(this.tails[this.tails.length - 1].spot));
    this.fitBounds();
    if (!instantly) return;
    this.fan = this.tailCount;
    this.tails.length = this.tailCount;
    this.tails.forEach((tail, i) => {
      tail.spot = this.spotOf(i);
      tail.size = 1;
    });
    this.drawTails();
  }

  /** Tails share the fan evenly, from its own side to the other. */
  private spotOf(index: number): number {
    return this.tailCount === 1 ? 1 : 1 - (2 * Math.min(index, this.tailCount - 1)) / (this.tailCount - 1);
  }

  /**
   * The space the tails count for: always about one tail's, so a full fan
   * doesn't push the glass away or block clicks on what's behind it.
   */
  private fitBounds(): void {
    const top = this.tailCount > 1 ? 122 : 100;
    this.rear.boundsArea = new Rectangle(0, -top, 78, top);
  }

  private animateTails(deltaMs: number, gait: number, asleep: boolean): void {
    // A wave runs down each tail, and every joint trails the one before it.
    this.fan += (this.tailCount - this.fan) * (1 - Math.exp(-deltaMs / 260));
    const pace = asleep ? 1500 : gait > 0 ? 260 : 620;
    this.tails.forEach((tail, n) => {
      const kept = n < this.tailCount;
      tail.spot += (this.spotOf(n) - tail.spot) * (1 - Math.exp(-deltaMs / 260));
      tail.size = clamp(tail.size + (kept ? deltaMs : -deltaMs) / 900, 0, 1);
      tail.bend.forEach((bend, i) => {
        const wave = Math.sin(this.clockMs / pace - i * 0.55 - n * 0.8) * (asleep ? 0.02 : 0.055);
        const drag = this.speed.x * this.side * 0.16 + this.speed.y * 0.13 * tail.spot;
        const goal = wave + drag * (0.4 + i * 0.1);
        tail.bend[i] = bend + (goal - bend) * (1 - Math.exp(-deltaMs / (60 + i * 22)));
      });
    });
    this.tails = this.tails.filter((tail, n) => n < this.tailCount || tail.size > 0);
  }

  animate({ deltaMs, dx, dy, gait, lift, airborne, asleep }: BodyMotion): void {
    if (deltaMs <= 0) return;
    this.clockMs += deltaMs;
    const settle = 1 - Math.exp(-deltaMs / 110);
    this.speed.x += (clamp(dx / deltaMs, -2, 2) - this.speed.x) * settle;
    this.speed.y += (clamp(dy / deltaMs, -2, 2) - this.speed.y) * settle;
    if (gait > 0) this.step = (this.step + Math.abs(clamp(dx, -20, 20)) / STRIDE) % 1;
    if (gait > 0 && Math.abs(dx) > 0.01) this.side = -Math.sign(dx);
    this.turn += (this.side - this.turn) * (1 - Math.exp(-deltaMs / 45));
    this.stand += (Math.min(1, gait * 1.5) - this.stand) * (1 - Math.exp(-deltaMs / 70));

    if (this.flick.ms > 0) this.flick.ms = Math.max(0, this.flick.ms - deltaMs);
    else if (!asleep && (this.flick.waitMs -= deltaMs) <= 0) {
      this.flick = { ear: Math.random() < 0.5 ? 0 : 1, ms: 420, waitMs: randomBetween(900, 3600) };
    }

    const headfirst = airborne && gait === 0 && Math.cos(this.rotation) < -0.7;
    this.dive += ((headfirst ? 1 : 0) - this.dive) * (1 - Math.exp(-deltaMs / 120));
    this.animateTails(deltaMs, gait, asleep);
    this.pose(lift, airborne, asleep);
  }

  private pose(lift: number, airborne: boolean, asleep: boolean): void {
    // Turns quickly, and never so thin that it vanishes.
    this.rear.scale.x = Math.sign(this.turn || 1) * Math.max(0.25, Math.abs(this.turn));
    const up = this.stand > 0.12;
    this.sitting.visible = !up;
    this.standing.visible = up;
    this.drawTails();
    if (up) this.drawStanding(lift);
    this.ears.forEach((ear, i) => {
      const side = i === 0 ? -1 : 1;
      const flick = this.flick.ear === i ? Math.sin((this.flick.ms / 420) * Math.PI * 3) * 0.13 : 0;
      // Folded back by the wind, drooping in its sleep.
      const fold = Math.min(0.5, Math.hypot(this.speed.x, this.speed.y) * 0.3) + (asleep ? 0.35 : 0);
      ear.rotation = side * fold + flick - clamp(this.speed.x, -1, 1) * 0.12;
    });
    // Trailing behind it in the air, folded under it asleep.
    const trail = airborne ? { x: clamp(-this.speed.x, -1, 1) * 7, y: clamp(-this.speed.y, -1, 1) * 5 } : null;
    this.paws.forEach((paw, i) => {
      const side = i === 0 ? -1 : 1;
      drawPaw(paw.clear(), trail !== null);
      paw.position.set(side * 8 + (trail ? trail.x * 0.5 : 0), trail ? 2 : 0);
      paw.rotation = trail ? clamp(-this.speed.x * 0.3 + side * 0.12, -0.6, 0.6) : 0;
    });
    this.hindLegs.forEach((leg, i) => {
      const side = i === 0 ? -1 : 1;
      drawHindLeg(leg.clear(), side, { x: side * 24 + (trail?.x ?? 0), y: trail ? 3 + trail.y : 0 }, trail !== null);
    });
  }

  /** Where the rump is: it slides out from behind the head as the fox stands up. */
  private get rump(): number {
    return 12 + 28 * this.stand;
  }

  /** The body from the side, walking to the left: far legs, trunk, near legs. */
  private drawStanding(lift: number): void {
    const g = this.standing.clear();
    const rump = this.rump;
    const line = { ...outline, width: 2.6 };
    // A trot: each front leg moves together with the hind one across from it.
    const leg = (hip: number, offset: number, hind: boolean, far: boolean): void => {
      const phase = (this.step + offset) * Math.PI * 2;
      const swing = Math.max(0, Math.sin(phase));
      const foot = {
        x: hip - 1 + Math.cos(phase) * (STRIDE / 4) * this.stand,
        // Planted feet stay on the floor while the body bobs.
        y: lift - swing * 7 * this.stand,
      };
      drawWalkingLeg(g, hip, foot, swing * this.stand, hind, far ? SHADE : FUR);
    };
    leg(5, 0.5, false, true);
    leg(rump - 4, 0, true, true);
    g.moveTo(-9, -36)
      .lineTo(rump - 8, -35)
      .bezierCurveTo(rump + 6, -35, rump + 9, -24, rump + 5, -14)
      .bezierCurveTo(rump - 4, -11, rump - 12, -14, rump * 0.45, -12)
      .quadraticCurveTo(-4, -8, -11, -15)
      .closePath()
      .fill(FUR)
      .stroke(line);
    leg(-5, 0, false, false);
    leg(rump - 9, 0.5, true, false);
  }

  private drawTails(): void {
    this.tailArt.clear();
    // Sitting, the ones in the middle are at the back; walking, the ones on the far side are.
    const depth = (tail: Tail): number => (this.stand > 0.5 ? tail.spot : Math.abs(tail.spot));
    for (const tail of [...this.tails].sort((a, b) => depth(a) - depth(b))) this.drawTail(tail);
  }

  private drawTail({ spot, size, bend }: Tail): void {
    if (size <= 0) return;
    // Sitting, they open like a fan; walking, they stream up from the end of the back.
    // One tail curls up beside it; the more there are, the straighter they spread.
    const back = (1 - spot) / 2;
    const open = clamp((this.fan - 1) / 3, 0, 1);
    const sitCurl = lerp(-0.24, -0.13, open) * spot * Math.abs(spot);
    let angle = lerp(-Math.PI / 2 + spot * (Math.PI / 2 - 0.12), lerp(-0.42, -0.2 - back * 1.6, open), this.stand);
    let curl = lerp(sitCurl, lerp(-0.24, -0.08 + back * 0.09, open), this.stand);
    // Headfirst, the fan opens towards its feet, up in the air.
    angle = lerp(angle, Math.PI / 2 - spot * 1.15 - (spot < 0 ? Math.PI * 2 : 0), this.dive);
    curl = lerp(curl, 0.07 * spot, this.dive);

    const root = { x: lerp(6 * spot, 6 + (this.rump - 12) * 0.95, this.stand), y: -11 - 15 * this.stand };
    // Many tails are a little slimmer, so each one can be told apart.
    const width = size * (1 - 0.034 * (this.fan - 1));
    const step = TAIL_STEP * size * (1 - 0.012 * (this.fan - 1));
    let at: Point = { x: root.x + Math.cos(angle) * 2, y: root.y + Math.sin(angle) * 2 };
    const left: Point[] = [];
    const right: Point[] = [];
    TAIL.forEach((full, i) => {
      const half = full * width;
      angle += (i === 0 ? 0 : curl) + bend[i] * 0.8;
      at = { x: at.x + Math.cos(angle) * step, y: at.y + Math.sin(angle) * step };
      left.push({ x: at.x + Math.sin(angle) * half, y: at.y - Math.cos(angle) * half });
      right.unshift({ x: at.x - Math.sin(angle) * half, y: at.y + Math.cos(angle) * half });
    });
    // The tip leans the way the tail curls.
    const lean = angle - 0.3 * clamp(-curl / 0.24, -1, 1);
    const tip = { x: at.x + Math.cos(lean) * 13 * size, y: at.y + Math.sin(lean) * 13 * size };
    const shape = [{ x: root.x, y: root.y - 5 * size }, ...left, tip, ...right, { x: root.x, y: root.y + 5 * size }];
    const g = this.tailArt;
    smooth(g, shape);
    g.fill(FUR);
    // A soft shade along the outer side.
    const outer = spot >= 0 ? right.slice(1, 7) : left.slice(1, 7).reverse();
    const inner = spot >= 0 ? left.slice(1, 7).reverse() : right.slice(1, 7);
    g.moveTo(outer[0].x, outer[0].y);
    for (const point of outer.slice(1)) g.lineTo(point.x, point.y);
    for (let i = outer.length - 1; i >= 0; i--) {
      g.lineTo(lerp(outer[i].x, inner[i].x, 0.3), lerp(outer[i].y, inner[i].y, 0.3));
    }
    g.closePath().fill({ color: SHADE, alpha: 0.9 });
    smooth(g, shape);
    g.stroke(outline);
  }
}

/** A closed curve through the middle of each pair of points, so no corner shows. */
function smooth(g: Graphics, points: readonly Point[]): void {
  const middle = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const start = middle(points[points.length - 1], points[0]);
  g.moveTo(start.x, start.y);
  points.forEach((point, i) => {
    const to = middle(point, points[(i + 1) % points.length]);
    g.quadraticCurveTo(point.x, point.y, to.x, to.y);
  });
  g.closePath();
}

/** One ear, turning around where it meets the head. */
function drawEar(side: number): Graphics {
  const g = new Graphics()
    .moveTo(-13 * side, 6)
    .quadraticCurveTo(-8 * side, -22, 7 * side, -36)
    .quadraticCurveTo(15 * side, -20, 14 * side, 10)
    .closePath()
    .fill(FUR)
    .stroke(outline)
    .moveTo(-5 * side, 3)
    .quadraticCurveTo(-2 * side, -16, 6 * side, -26)
    .quadraticCurveTo(10 * side, -14, 9 * side, 6)
    .closePath()
    .fill(PINK)
    // A tuft of fur at the base.
    .moveTo(-6 * side, 6)
    .quadraticCurveTo(-1 * side, -8, 1 * side, -10)
    .quadraticCurveTo(2 * side, -2, 6 * side, 6)
    .closePath()
    .fill(FUR);
  g.position.set(side * 21, -67);
  return g;
}

/** A front paw, with its toes, or its pads when the feet are off the floor. */
function drawPaw(g: Graphics, pads: boolean): void {
  g.moveTo(-5.5, -15)
    .lineTo(-7, -5)
    .quadraticCurveTo(-7.5, -1, -3, -1)
    .lineTo(3, -1)
    .quadraticCurveTo(7.5, -1, 7, -5)
    .lineTo(5.5, -15)
    .fill(FUR)
    .stroke({ ...outline, width: 2.4 });
  if (pads) {
    g.ellipse(0, -4.4, 3.1, 2.1).fill(PINK);
    for (const [x, y] of [
      [-3.8, -7.6],
      [0, -8.9],
      [3.8, -7.6],
    ])
      g.circle(x, y, 1.25).fill(PINK);
    return;
  }
  for (const toe of [-2, 2]) g.moveTo(toe, -2.5).lineTo(toe, -5);
  g.stroke({ width: 1.4, color: LINE, cap: "round" });
}

/**
 * A leg from the side, walking to the left. `swing` (0 to 1) is how far it's
 * off the floor: the joint folds and the paw hangs.
 */
function drawWalkingLeg(g: Graphics, hip: number, foot: Point, swing: number, hind: boolean, fur: number): void {
  const line = { ...outline, width: 2.4 };
  const top = -23;
  const { x, y } = foot;
  // Front legs fold forward, hind legs backward.
  const bend = (hind ? 3.5 : -1) + swing * (hind ? 3 : -4);
  const thigh = hind ? 8 : 6;
  const middle = (top + y) / 2 + 3;
  g.moveTo(hip - thigh, top)
    .quadraticCurveTo((hip + x) / 2 + bend - 6, middle, x - 4, y - 5)
    .quadraticCurveTo(x - 9, y - 4.5, x - 8.5, y - 1.5 + swing * 2)
    .quadraticCurveTo(x - 7.5, y + swing, x - 4, y)
    .lineTo(x + 2, y)
    .quadraticCurveTo(x + 5, y, x + 4.5, y - 4)
    .quadraticCurveTo((hip + x) / 2 + bend + 6, middle, hip + thigh, top)
    .fill(fur)
    .stroke(line)
    .moveTo(x - 5, y - 1 + swing)
    .lineTo(x - 4.6, y - 3.2 + swing)
    .stroke({ width: 1.3, color: LINE, cap: "round" });
}

/** A hind leg: a round thigh and a long foot with its toes, or its pads when the feet are off the floor. */
function drawHindLeg(g: Graphics, side: number, foot: Point, pads: boolean): void {
  const line = { ...outline, width: 2.4 };
  const { x, y } = foot;
  g.moveTo(side * 6, -29)
    .bezierCurveTo(side * 20, -33, x + side * 8, y - 24, x + side * 5, y - 7)
    .lineTo(x - side * 9, y - 5)
    .quadraticCurveTo(side * 8, -12, side * 6, -29)
    .closePath()
    .fill(FUR)
    .stroke(line)
    .roundRect(x - 9.5, y - 10, 19, 10, 5)
    .fill(FUR)
    .stroke(line);
  if (pads) {
    g.ellipse(x, y - 3.6, 3.6, 2.3).fill(PINK);
    for (const toe of [-5, 0, 5]) g.circle(x + toe, y - 7.4, 1.3).fill(PINK);
    return;
  }
  for (const toe of [-3, 3]) g.moveTo(x + toe, y - 1.5).lineTo(x + toe, y - 5);
  g.stroke({ width: 1.4, color: LINE, cap: "round" });
}

/** The body, mostly hidden behind the head. */
function drawTorso(): Graphics {
  return new Graphics()
    .moveTo(-14, -34)
    .bezierCurveTo(-17, -22, -16, -8, -11, -6)
    .lineTo(11, -6)
    .bezierCurveTo(16, -8, 17, -22, 14, -34)
    .closePath()
    .fill(FUR)
    .stroke(outline);
}

function drawHead(): Graphics {
  const shape = (g: Graphics): Graphics =>
    g
      .moveTo(0, -77)
      .bezierCurveTo(20, -77, 33, -68, 35, -54)
      // Cheek fluff: two tufts a side.
      .quadraticCurveTo(38, -48, 45, -44)
      .quadraticCurveTo(39, -40, 34, -39)
      .quadraticCurveTo(34, -34, 37, -30)
      .quadraticCurveTo(28, -29, 21, -28)
      .quadraticCurveTo(10, -21, 0, -21)
      .quadraticCurveTo(-10, -21, -21, -28)
      .quadraticCurveTo(-28, -29, -37, -30)
      .quadraticCurveTo(-34, -34, -34, -39)
      .quadraticCurveTo(-39, -40, -45, -44)
      .quadraticCurveTo(-38, -48, -35, -54)
      .bezierCurveTo(-33, -68, -20, -77, 0, -77)
      .closePath();
  const g = new Graphics()
    // The chest ruff, under the chin.
    .moveTo(-15, -27)
    .quadraticCurveTo(-13, -17, -8, -17)
    .quadraticCurveTo(-5, -11, 0, -9)
    .quadraticCurveTo(5, -11, 8, -17)
    .quadraticCurveTo(13, -17, 15, -27)
    .closePath()
    .fill(SHADE)
    .stroke({ ...outline, width: 2.2 });
  return (
    shape(g)
      .fill(FUR)
      .stroke(outline)
      // A tuft between the ears.
      .moveTo(-6, -75)
      .quadraticCurveTo(-5, -83, 1, -86)
      .quadraticCurveTo(1, -81, 3, -80)
      .quadraticCurveTo(6, -83, 9, -82)
      .quadraticCurveTo(7, -78, 7, -75)
      .fill(FUR)
      .stroke({ ...outline, width: 2.4 })
      // The nose.
      .moveTo(-4, -43.5)
      .quadraticCurveTo(0, -45.5, 4, -43.5)
      .quadraticCurveTo(3, -39.5, 0, -39)
      .quadraticCurveTo(-3, -39.5, -4, -43.5)
      .closePath()
      .fill(NOSE)
      .circle(-1.2, -43, 0.9)
      .fill({ color: 0xffffff, alpha: 0.9 })
  );
}
