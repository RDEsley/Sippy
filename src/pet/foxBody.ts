/**
 * Nix's body: a small red fox with a white muzzle, black stockings,
 * ears that turn towards every noise and a tail that lives its own life. The tail is a chain that
 * lags behind the body. It sits facing you; to walk, it stands up sideways,
 * the body stretching out behind the head on four trotting legs.
 */
import { Container, Graphics, Rectangle } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp, lerp, randomBetween } from "../shared/math";
import type { BodyMotion } from "./spiderBody";

const FUR = 0xee7b30;
const FUR_SHADE = 0xcf5c1e;
/** The far legs, in the shade of the body. */
const FUR_FAR = 0xb9501c;
const CREAM = 0xfff6ec;
const CREAM_SHADE = 0xd9d0cf;
/** Stockings, ear tips and the smoky edge of the tail. */
const SOOT = 0x3a2a2c;
const SOOT_FAR = 0x2c2023;
const LINE = 0x6a3222;
/** Light enough to tell the toes apart on black paws. */
const TOE = 0x8a6f6c;
const PAD = 0xf59aa8;
const NOSE = 0x241b20;

const outline = { width: 3, color: LINE, join: "round", cap: "round" } as const;

/** Half the tail's width along its length, from the root to the tip. */
const TAIL = [5, 10, 15, 18, 19, 17, 12, 5] as const;
const TAIL_STEP = 11.5;
/** Where the white tip starts along the tail. */
const TAIL_WHITE = 5;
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
const STRIDE = 40;
/** How high the shoulders and hips are above the floor. */
const HIP = 34;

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
    const bib = new Graphics();
    drawBib(bib, 0, -20);
    this.sitting.addChild(...this.hindLegs, drawTorso(), ...this.paws, bib);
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
    const top = this.tailCount > 1 ? 140 : 100;
    this.rear.boundsArea = new Rectangle(0, -top, 88, top);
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
      paw.position.set(side * 7.5 + (trail ? trail.x * 0.3 : 0), -PAW_LENGTH + (trail ? 1 : 0));
      paw.rotation = trail ? clamp(this.speed.x * 0.3 - side * 0.13, -0.6, 0.6) : 0;
    });
    this.hindLegs.forEach((leg, i) => {
      const side = i === 0 ? -1 : 1;
      drawHindLeg(leg.clear(), side, { x: side * 22 + (trail?.x ?? 0), y: trail ? 3 + trail.y : 0 }, trail !== null);
    });
  }

  /** Where the rump is: it slides out from behind the head as the fox stands up. */
  private get rump(): number {
    return 12 + 42 * this.stand;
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
      drawWalkingLeg(g, hip, foot, swing * this.stand, hind, far);
    };
    leg(4, 0.5, false, true);
    leg(rump - 5, 0, true, true);
    const trunk = (): Graphics =>
      g
        .moveTo(-12, -62)
        .quadraticCurveTo(rump * 0.4, -53, rump - 10, -54)
        .bezierCurveTo(rump + 6, -54, rump + 10, -42, rump + 5, -28)
        .bezierCurveTo(rump - 4, -23, rump - 12, -30, rump * 0.45, -25)
        .quadraticCurveTo(-4, -20, -14, -30)
        .closePath();
    trunk().fill(FUR);
    // The white belly.
    g.moveTo(-14, -30)
      .quadraticCurveTo(-4, -20, rump * 0.45, -25)
      .quadraticCurveTo(rump - 16, -29, rump - 10, -27)
      .quadraticCurveTo(rump * 0.45, -34, 2, -31)
      .closePath()
      .fill(CREAM);
    trunk().stroke(line);
    leg(rump - 10, 0.5, true, false);
    leg(-6, 0, false, false);
    // The ruff on its chest, under the chin.
    drawBib(g, -9, -23);
  }

  private drawTails(): void {
    this.tailArt.clear();
    // Sitting, the ones in the middle are at the back; walking, the ones on the far side are.
    const depth = (tail: Tail): number => (this.stand > 0.5 ? tail.spot : Math.abs(tail.spot));
    for (const tail of [...this.tails].sort((a, b) => depth(a) - depth(b))) this.drawTail(tail);
  }

  private drawTail({ spot, size, bend }: Tail): void {
    if (size <= 0) return;
    // Sitting, they open like a fan; walking, they stream behind the end of the back.
    // One tail lies curled on the floor beside it; the more there are, the straighter they spread.
    const back = (1 - spot) / 2;
    const open = clamp((this.fan - 1) / 3, 0, 1);
    const sitCurl = lerp(-0.17, -0.13, open) * spot * Math.abs(spot);
    let angle = lerp(-Math.PI / 2 + spot * (Math.PI / 2 - 0.04), lerp(0.34, 0.2 - back * 1.7, open), this.stand);
    let curl = lerp(sitCurl, lerp(-0.09, -0.08 + back * 0.09, open), this.stand);
    // Headfirst, the fan opens towards its feet, up in the air.
    angle = lerp(angle, Math.PI / 2 - spot * 1.15 - (spot < 0 ? Math.PI * 2 : 0), this.dive);
    curl = lerp(curl, 0.07 * spot, this.dive);

    const root = {
      x: lerp(6 * spot, 6 + (this.rump - 12) * 0.95, this.stand),
      y: lerp(-16 - 8 * open, -46, this.stand),
    };
    // Many tails are a little slimmer, so each one can be told apart.
    const width = size * (1 - 0.034 * (this.fan - 1));
    // Longer in a fan, to show above the head.
    const step = TAIL_STEP * size * (1 + 0.14 * open);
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
    // Smoky fur along the outer side, darker towards the tip.
    const upper = spot >= 0 ? left : [...right].reverse();
    const lower = spot >= 0 ? [...right].reverse() : left;
    g.moveTo(lower[1].x, lower[1].y);
    for (let i = 2; i <= TAIL_WHITE; i++) g.lineTo(lower[i].x, lower[i].y);
    for (let i = TAIL_WHITE; i > 1; i--) {
      const depth = i === TAIL_WHITE ? 0.55 : 0.12 + i * 0.05;
      g.lineTo(lerp(lower[i].x, upper[i].x, depth), lerp(lower[i].y, upper[i].y, depth));
    }
    g.closePath().fill({ color: SOOT, alpha: 0.82 });
    // The white tip, its edge ragged like fur.
    const from = TAIL_WHITE - 1;
    const across = (k: number, along: number): Point => ({
      x: lerp(lerp(upper[from].x, lower[from].x, k), lerp(upper[from + 1].x, lower[from + 1].x, k), along),
      y: lerp(lerp(upper[from].y, lower[from].y, k), lerp(upper[from + 1].y, lower[from + 1].y, k), along),
    });
    g.moveTo(upper[from + 1].x, upper[from + 1].y);
    for (const [k, along] of [
      [0.18, 0.2],
      [0.34, 0.85],
      [0.5, 0.05],
      [0.66, 0.85],
      [0.82, 0.2],
    ]) {
      const point = across(k, along);
      g.lineTo(point.x, point.y);
    }
    for (let i = from + 1; i < TAIL.length; i++) g.lineTo(lower[i].x, lower[i].y);
    g.quadraticCurveTo(
      lerp(lower[7].x, tip.x, 0.6),
      lerp(lower[7].y, tip.y, 0.6),
      lerp(at.x, tip.x, 0.6),
      lerp(at.y, tip.y, 0.6),
    );
    for (let i = TAIL.length - 1; i > from; i--) g.lineTo(upper[i].x, upper[i].y);
    g.closePath().fill(CREAM);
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

/** One ear, turning around where it meets the head: black at the tip, pale fur inside. */
function drawEar(side: number): Graphics {
  const shape = (g: Graphics): Graphics =>
    g
      .moveTo(-14 * side, 8)
      .quadraticCurveTo(-7 * side, -20, 8 * side, -37)
      .quadraticCurveTo(16 * side, -20, 14 * side, 14)
      .closePath();
  const g = shape(new Graphics())
    .fill(FUR)
    .moveTo(-3.6 * side, -19.5)
    .quadraticCurveTo(1.5 * side, -29.5, 8 * side, -37)
    .quadraticCurveTo(13 * side, -27, 14 * side, -14)
    .quadraticCurveTo(7 * side, -20, -3.6 * side, -19.5)
    .fill(SOOT)
    .moveTo(-6 * side, 6)
    .quadraticCurveTo(-1 * side, -16, 7 * side, -27)
    .quadraticCurveTo(11 * side, -14, 10 * side, 8)
    .closePath()
    .fill(CREAM_SHADE)
    // Darker deep inside, with tufts of white fur in front.
    .moveTo(1 * side, 4)
    .quadraticCurveTo(3 * side, -12, 7 * side, -21)
    .quadraticCurveTo(9.5 * side, -10, 9 * side, 6)
    .closePath()
    .fill({ color: 0x8d7476, alpha: 0.75 })
    .moveTo(-6 * side, 8)
    .quadraticCurveTo(-2 * side, -9, 1 * side, -14)
    .quadraticCurveTo(1.5 * side, -7, 3 * side, -4)
    .lineTo(5 * side, -8)
    .quadraticCurveTo(6 * side, 0, 8 * side, 8)
    .closePath()
    .fill(CREAM);
  shape(g).stroke(outline);
  g.position.set(side * 20, -91);
  return g;
}

/** From the shoulder, where a front leg hangs from, to the floor. */
const PAW_LENGTH = 38;

/** A front leg in its black stocking, with its toes, or its pads when the feet are off the floor. */
function drawPaw(g: Graphics, pads: boolean): void {
  const y = PAW_LENGTH;
  const line = { ...outline, width: 2.4 };
  const leg = (): Graphics =>
    g
      .moveTo(-6.5, 4)
      .quadraticCurveTo(-6, y - 18, -5.4, y - 8)
      .quadraticCurveTo(-8, y - 1, -3, y - 1)
      .lineTo(3, y - 1)
      .quadraticCurveTo(8, y - 1, 5.4, y - 8)
      .quadraticCurveTo(6, y - 18, 6.5, 4);
  leg().fill(FUR);
  // The stocking climbs up in points, like fur does.
  g.moveTo(-5.9, y - 20)
    .lineTo(-3, y - 24)
    .lineTo(-1.5, y - 20)
    .lineTo(0.8, y - 27)
    .lineTo(3, y - 20)
    .lineTo(5.9, y - 23)
    .quadraticCurveTo(5.7, y - 14, 5.4, y - 8)
    .quadraticCurveTo(8, y - 1, 3, y - 1)
    .lineTo(-3, y - 1)
    .quadraticCurveTo(-8, y - 1, -5.4, y - 8)
    .closePath()
    .fill(SOOT);
  leg().stroke(line);
  if (pads) {
    g.ellipse(0, y - 4.4, 3.1, 2.1).fill(PAD);
    for (const [x, up] of [
      [-3.8, 7.6],
      [0, 8.9],
      [3.8, 7.6],
    ])
      g.circle(x, y - up, 1.25).fill(PAD);
    return;
  }
  for (const toe of [-2, 2]) g.moveTo(toe, y - 2.5).lineTo(toe, y - 5);
  g.stroke({ width: 1.3, color: TOE, cap: "round" });
}

/**
 * A leg from the side, walking to the left. `swing` (0 to 1) is how far it's
 * off the floor: the joint folds and the paw hangs.
 */
function drawWalkingLeg(g: Graphics, hip: number, foot: Point, swing: number, hind: boolean, far: boolean): void {
  const { x, y } = foot;
  // The leg as a chain of joints, each with half its width. Front legs fold forward, hind legs backward.
  const joints = hind
    ? [
        { x: hip, y: -HIP - 6, half: 9 },
        { x: hip - 1 - swing * 2, y: -HIP + 6, half: 9 },
        { x: lerp(hip, x, 0.5) + 2, y: lerp(-HIP, y, 0.48), half: 5.4 },
        { x: x + 5 + swing * 4, y: y - 11, half: 3.7 },
        { x: x + 1.5 + swing * 2, y: y - 5, half: 3.8 },
      ]
    : [
        { x: hip, y: -HIP - 6, half: 7.5 },
        { x: hip, y: -HIP + 6, half: 6.6 },
        { x: lerp(hip, x, 0.5) - 1 - swing * 5, y: lerp(-HIP, y, 0.5), half: 4.8 },
        { x: x - swing * 2, y: y - 11, half: 3.8 },
        { x: x + swing, y: y - 5, half: 3.8 },
      ];
  const paw = [
    { x: x + 4.5, y: y + 0.5 },
    { x: x - 3, y: y + 1 },
    { x: x - 9.5, y: y + swing * 2 },
    { x: x - 7, y: y - 5 + swing * 2 },
  ];
  const outlineFrom = (first: number): Point[] => [
    ...joints.slice(first).map((joint) => ({ x: joint.x + joint.half, y: joint.y })),
    ...paw,
    ...joints
      .slice(first)
      .reverse()
      .map((joint) => ({ x: joint.x - joint.half, y: joint.y })),
  ];
  smooth(g, outlineFrom(0));
  g.fill(far ? FUR_FAR : FUR);
  smooth(g, outlineFrom(2));
  g.fill(far ? SOOT_FAR : SOOT);
  // Open at the top, where it blends into the body.
  const [first, ...rest] = outlineFrom(1);
  g.moveTo(first.x, first.y);
  rest.forEach((point, i) => {
    const next = rest[i + 1];
    if (next) g.quadraticCurveTo(point.x, point.y, (point.x + next.x) / 2, (point.y + next.y) / 2);
    else g.lineTo(point.x, point.y);
  });
  g.stroke({ ...outline, width: 2.4 })
    .moveTo(x - 5, y - 1 + swing)
    .lineTo(x - 4.6, y - 3.2 + swing)
    .stroke({ width: 1.3, color: TOE, cap: "round" });
}

/** A hind leg: a round thigh and a long black foot with its toes, or its pads when the feet are off the floor. */
function drawHindLeg(g: Graphics, side: number, foot: Point, pads: boolean): void {
  const line = { ...outline, width: 2.4 };
  const { x, y } = foot;
  g.moveTo(side * 6, -38)
    .bezierCurveTo(side * 22, -40, x + side * 11, y - 24, x + side * 6, y - 6)
    .lineTo(x - side * 9, y - 5)
    .quadraticCurveTo(side * 8, -12, side * 6, -38)
    .closePath()
    .fill(FUR)
    .stroke(line)
    .roundRect(x - 9.5, y - 9.5, 19, 9.5, 4.8)
    .fill(SOOT)
    .stroke(line);
  if (pads) {
    g.ellipse(x, y - 3.6, 3.6, 2.3).fill(PAD);
    for (const toe of [-5, 0, 5]) g.circle(x + toe, y - 7.2, 1.3).fill(PAD);
    return;
  }
  for (const toe of [-3, 3]) g.moveTo(x + toe, y - 1.5).lineTo(x + toe, y - 5);
  g.stroke({ width: 1.3, color: TOE, cap: "round" });
}

/** The thick pale ruff from the chin down the chest, ending in points. */
function drawBib(g: Graphics, x: number, bottom: number): void {
  const top = -56;
  const tall = bottom - top;
  g.moveTo(x - 14, top)
    .quadraticCurveTo(x - 16, top + tall * 0.4, x - 11, top + tall * 0.55)
    .lineTo(x - 9, top + tall * 0.5)
    .quadraticCurveTo(x - 8, top + tall * 0.75, x - 5, top + tall * 0.82)
    .lineTo(x - 3.5, top + tall * 0.76)
    .quadraticCurveTo(x - 2, top + tall * 0.95, x, bottom)
    .quadraticCurveTo(x + 2, top + tall * 0.95, x + 3.5, top + tall * 0.76)
    .lineTo(x + 5, top + tall * 0.82)
    .quadraticCurveTo(x + 8, top + tall * 0.75, x + 9, top + tall * 0.5)
    .lineTo(x + 11, top + tall * 0.55)
    .quadraticCurveTo(x + 16, top + tall * 0.4, x + 14, top)
    .closePath()
    .fill(CREAM);
  // Greyer in the middle, with a few strands.
  g.moveTo(x - 7, top)
    .quadraticCurveTo(x - 6, top + tall * 0.5, x, top + tall * 0.8)
    .quadraticCurveTo(x + 6, top + tall * 0.5, x + 7, top)
    .closePath()
    .fill({ color: CREAM_SHADE, alpha: 0.75 });
}

/** The body, sitting up behind its front legs. */
function drawTorso(): Graphics {
  const shape = (g: Graphics): Graphics =>
    g
      .moveTo(-13, -58)
      .bezierCurveTo(-19, -46, -19, -18, -14, -5)
      .lineTo(14, -5)
      .bezierCurveTo(19, -18, 19, -46, 13, -58)
      .closePath();
  const g = shape(new Graphics()).fill(FUR);
  // In the shade between the legs.
  g.moveTo(-9, -30).lineTo(9, -30).lineTo(8, -5).lineTo(-8, -5).closePath().fill(FUR_SHADE);
  return shape(g).stroke(outline);
}

function drawHead(): Graphics {
  // Wide cheeks with two tufts a side, narrowing to a small chin.
  const shape = (g: Graphics): Graphics =>
    g
      .moveTo(0, -100)
      .bezierCurveTo(17, -100, 28, -95, 32, -82)
      .quadraticCurveTo(35, -74, 43, -69)
      .quadraticCurveTo(38, -65, 34, -64)
      .quadraticCurveTo(34, -59, 36, -55)
      .quadraticCurveTo(27, -55, 19, -52)
      .quadraticCurveTo(9, -45, 0, -45)
      .quadraticCurveTo(-9, -45, -19, -52)
      .quadraticCurveTo(-27, -55, -36, -55)
      .quadraticCurveTo(-34, -59, -34, -64)
      .quadraticCurveTo(-38, -65, -43, -69)
      .quadraticCurveTo(-35, -74, -32, -82)
      .bezierCurveTo(-28, -95, -17, -100, 0, -100)
      .closePath();
  const g = shape(new Graphics()).fill(FUR);
  for (const side of [-1, 1]) {
    // White cheeks and muzzle, on both sides of the orange bridge of the nose.
    g.moveTo(0, -45)
      .quadraticCurveTo(9 * side, -45, 19 * side, -52)
      .quadraticCurveTo(27 * side, -55, 36 * side, -55)
      .quadraticCurveTo(34 * side, -59, 34 * side, -64)
      .quadraticCurveTo(38 * side, -65, 43 * side, -69)
      .quadraticCurveTo(33 * side, -74, 26 * side, -68.5)
      .quadraticCurveTo(18 * side, -64, 12 * side, -67)
      .quadraticCurveTo(7 * side, -71, 4 * side, -68)
      .lineTo(0, -64)
      .closePath()
      .fill(CREAM);
  }
  // Darker fur down the middle of the forehead.
  g.moveTo(-5, -98).quadraticCurveTo(-3, -88, 0, -83).quadraticCurveTo(3, -88, 5, -98).closePath();
  g.fill({ color: FUR_SHADE, alpha: 0.45 });
  return (
    shape(g)
      .stroke(outline)
      // The nose.
      .moveTo(-5, -65.5)
      .quadraticCurveTo(0, -68.5, 5, -65.5)
      .quadraticCurveTo(4.4, -61, 0, -60)
      .quadraticCurveTo(-4.4, -61, -5, -65.5)
      .closePath()
      .fill(NOSE)
      .ellipse(-1.4, -65, 1.5, 0.9)
      .fill({ color: 0xffffff, alpha: 0.85 })
  );
}
