/**
 * Zip's body: a white plush bunny in a red shirt, with a bow on one ear and a
 * bandana tied behind. It turns towards where it's
 * going like a ball would: whatever is on its front slides around to that
 * side, and its ears line up with it. Its things are in bunnyArt.ts.
 */
import { Container, Graphics, Rectangle } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp } from "../shared/math";
import type { FaceLayout } from "./Face";
import type { BodyMotion } from "./spiderBody";
import { VisorFace } from "./VisorFace";

export const PLUSH = {
  white: 0xfffdfa,
  pink: 0xffc2cb,
  red: 0xcf2433,
  redShade: 0x96182a,
  yellow: 0xf6b42c,
  yellowLight: 0xfbdf9c,
  yellowShade: 0xead6a4,
  line: 0x17171d,
  stitch: 0x3a3b45,
  cream: 0xf8ecd8,
  brass: 0xf4bc4e,
  dark: 0x0d0f15,
  glow: 0x1fd4ff,
} as const;

const pen = (width = 3, color: number = PLUSH.line) => ({ width, color, join: "round", cap: "round" }) as const;

export const BUNNY_FACE: FaceLayout = {
  eyesY: -67.5,
  eyeSpacing: 10.4,
  mouthY: -56,
  cheekX: 15.5,
  cheekY: -58.5,
  skin: PLUSH.dark,
  visor: true,
  rings: PLUSH.glow,
};

/** Where its hands are, relative to the feet, for whatever it's doing. */
export interface Paws {
  left?: Point;
  right?: Point;
  /** Its hands are inside something, out of sight. */
  inside?: boolean;
}

const REST = { left: { x: -37.5, y: -25 }, right: { x: 37.5, y: -25 } } as const;
const FLAIL = { left: { x: -45, y: -54 }, right: { x: 45, y: -54 } } as const;
/** Hands higher than this go up behind its body. */
const RAISED = -45;
/** How far around it turns when it walks, in radians. */
const TURN = 0.72;
/** How far it gets with two steps. */
const STRIDE = 46;

export class BunnyBody extends Container {
  /** What it's holding, drawn between its body and its hands (or over them, on a tray). */
  readonly held = new Container();
  private readonly tail = drawTail();
  private readonly ends = drawEnds();
  private readonly knot = drawKnot();
  private readonly bandana = new Graphics();
  private readonly bow = drawBow();
  private readonly legs = [drawLeg(), drawLeg()] as const;
  private readonly arms = [new Graphics(), new Graphics()] as const;
  private readonly ears = [drawEar(-1), drawEar(1)] as const;
  private readonly torso = drawTorso();
  private readonly chest = drawChest();
  private readonly paws = { left: { ...REST.left }, right: { ...REST.right } };
  private reaching: Paws = {};
  private looking: number | null = null;
  private marching = false;
  private perked = 0;

  private clockMs = 0;
  private walk = 0;
  private stride = 0;
  private heading = 0;
  /** -1 to 1: how far to each side it's turned. */
  private turned = 0;
  private flight = 0;
  private speed = { x: 0, y: 0 };
  private readonly ear = { swing: 0, speed: 0 };
  private seat = 0;
  private order = "";
  private onTop = false;

  constructor() {
    super();
    // Fixed, or the pet would jitter against walls as its ears and hands move.
    this.boundsArea = new Rectangle(-40, -132, 80, 134);
    this.place();
  }

  /** Puts its hands somewhere, until told otherwise. Nothing: back to its sides. `snap`: at once. */
  reach(paws: Paws = {}, snap = false): void {
    this.reaching = paws;
    if (!snap) return;
    for (const part of ["left", "right"] as const) Object.assign(this.paws[part], paws[part] ?? REST[part]);
    this.place();
  }

  /** Whether what it's holding goes over its hands. */
  carry(onTop: boolean): void {
    this.onTop = onTop;
  }

  /** Looks to a side (-1 to 1) until told otherwise. Null: wherever it's going. */
  lookTo(side: number | null): void {
    this.looking = side;
  }

  /** Steps along with however far a scene moves it. */
  march(on: boolean): void {
    this.marching = on;
  }

  /** Pricks up its ears (1), or lays them back (-1). */
  perk(amount: number): void {
    this.perked = amount;
  }

  /** Empty hands, ears at ease, and back to walking on its own. */
  relax(): void {
    this.reach();
    this.lookTo(null);
    this.march(false);
    this.perk(0);
    this.carry(false);
    for (const thing of this.held.removeChildren()) thing.destroy({ children: true });
  }

  animate({ deltaMs, dx, dy, gait, airborne, asleep, seat = 0 }: BodyMotion): void {
    if (deltaMs <= 0) return;
    this.clockMs += deltaMs * (asleep ? 0.4 : 1);
    this.seat = seat;
    const k = (ms: number): number => 1 - Math.exp(-deltaMs / ms);
    this.speed.x += (clamp(dx / deltaMs, -2, 2) - this.speed.x) * k(90);
    this.speed.y += (clamp(dy / deltaMs, -2, 2) - this.speed.y) * k(90);
    const walking = !airborne && (this.marching || gait > 0.35);
    this.walk += (Number(walking) - this.walk) * k(80);
    this.flight += (Number(airborne) - this.flight) * k(110);
    if (walking) {
      if (Math.abs(dx) > 0.01) this.heading = Math.sign(dx);
      // Steps follow the distance covered, not the clock, so the feet never skate.
      this.stride = (this.stride + Math.abs(clamp(dx, -40, 40)) / (STRIDE * (1 + Math.abs(this.speed.x)))) % 1;
    }
    const goal = this.looking ?? (walking ? this.heading : airborne ? clamp(this.speed.x, -0.6, 0.6) : 0);
    this.turned += (goal - this.turned) * k(100);

    const base = airborne ? FLAIL : REST;
    for (const part of ["left", "right"] as const) {
      const to = this.reaching[part] ?? base[part];
      this.paws[part].x += (to.x - this.paws[part].x) * k(70);
      this.paws[part].y += (to.y - this.paws[part].y) * k(70);
    }
    // The ears hang from springs: they arrive late, and overshoot.
    const pull = clamp(-this.speed.x * 0.75, -0.8, 0.8);
    const steps = Math.ceil(deltaMs / 8);
    for (let i = 0; i < steps; i++) {
      const ms = deltaMs / steps;
      this.ear.speed += ((pull - this.ear.swing) * 0.00022 - this.ear.speed * 0.011) * ms;
      this.ear.swing += this.ear.speed * ms;
    }
    this.place(asleep);
  }

  private place(asleep = false): void {
    const angle = this.turned * TURN;
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    const phase = this.stride * Math.PI * 2;
    const breath = Math.sin(this.clockMs / 750) * 0.5;
    this.stack();

    this.legs.forEach((leg, i) => {
      const s = i ? 1 : -1;
      const beat = phase + (i ? Math.PI : 0);
      const forward = Math.cos(beat) * this.walk * this.heading;
      leg.position.set(
        s * 12.5 * (1 - 0.45 * Math.abs(sin)) + forward * 9 + s * 5 * this.seat,
        -Math.max(0, -Math.sin(beat)) * 7 * this.walk +
          this.flight * (2 + s) +
          Math.sin(this.clockMs / 520 + i * 2.2) * 0.8 * this.seat,
      );
      // Sitting, both feet point at you.
      leg.rotation = -forward * 0.22 + this.flight * (-s * 0.2 + this.speed.x * 0.2) - s * 0.4 * this.seat;
    });

    this.torso.y = this.chest.y = breath * 0.5;
    this.chest.position.x = sin * 14.5;
    this.chest.scale.x = 0.35 + 0.65 * cos;
    this.tail.position.set(-sin * 46, -24);
    this.tail.visible = Math.abs(sin) > 0.25;
    this.placeBandana(sin, breath * 0.5);

    const swing = Math.sin(phase) * this.walk * 6 * this.heading;
    const around = Math.abs(this.turned);
    [this.paws.left, this.paws.right].forEach((paw, i) => {
      const s = i ? 1 : -1;
      const busy = i ? this.reaching.right : this.reaching.left;
      const free = busy ? 0 : 1;
      // Turned, the near arm comes to the front of its body.
      const near = around * Number(s !== Math.sign(this.turned));
      const hand = { x: paw.x - s * (8 * near * free + 3 * around * free + swing * free * s), y: paw.y + breath };
      // Reaching out in front, it starts lower, where the bandana doesn't get to.
      const shoulder =
        paw.y < RAISED
          ? { x: s * 27, y: -38 }
          : busy
            ? { x: s * (31 - 33 * near), y: -31 }
            : { x: s * (30 - 7 * near), y: -39 + 2 * near };
      drawArm(this.arms[i].clear(), shoulder, hand, s, !(busy && this.reaching.inside));
    });

    const flop = this.ear.swing;
    const rise = clamp(this.speed.y * 0.5, -0.35, 0.6);
    const step = Math.cos(phase * 2) * this.walk * 0.055 * this.heading;
    this.ears.forEach((ear, i) => {
      const s = i ? 1 : -1;
      const far = s === Math.sign(this.turned);
      const mix = (from: number, to: number): number => from + (to - from) * Math.min(1, around);
      const breeze = Math.sin(this.clockMs / 900 + i * 1.7) * 0.035;
      // Turned, both lean back, and the far one is smaller and stands straighter.
      ear.position.set(s * mix(17, far ? 14.5 : 8.5), mix(-86, far ? -84 : -87.5));
      const lean = this.perked < 0 ? 0.2 - this.perked * 0.5 : 0.2 - this.perked * 0.12;
      ear.rotation =
        s * (mix(lean, far ? 0.02 : 0.33) - rise * 0.6 + (asleep ? 0.45 : 0)) +
        flop * (far ? 0.35 : 0.5) +
        breeze -
        step;
      ear.scale.set(mix(1, far ? 0.8 : 0.92), mix(1, far ? 0.9 : 1) * (1 + Math.max(0, this.perked) * 0.06));
    });
    const [left] = this.ears;
    this.bow.position.copyFrom(left.position);
    this.bow.rotation = left.rotation;
    this.bow.scale.copyFrom(left.scale);

    // Its eyes, and glasses, go around with the front of its head.
    for (const part of this.children) {
      const eyes = part instanceof VisorFace;
      const glasses = part.label === "outfit" ? part.getChildByLabel("glasses") : null;
      const front = eyes ? part : glasses;
      if (!front) continue;
      front.x = this.chest.x;
      front.scale.x = Math.abs(front.scale.y) * this.chest.scale.x;
      if (eyes) part.y = this.chest.y;
    }
  }

  /** The point of the bandana goes around to the front, and the knot shows up behind. */
  private placeBandana(sin: number, breath: number): void {
    const back = -Math.sign(sin);
    const shown = clamp((Math.abs(sin) - 0.3) / 0.25, 0, 1);
    drawBandana(this.bandana.clear(), sin * 20);
    this.bandana.y = this.knot.y = this.ends.y = breath;
    for (const part of [this.ends, this.knot]) {
      part.visible = shown > 0;
      part.x = back * (27 + 7 * shown);
      part.scale.set((back || 1) * shown, shown);
    }
    this.ends.y -= 48;
    this.knot.y -= 47;
    const flutter = Math.sin(this.clockMs / 110) * 0.13 * this.walk + Math.sin(this.clockMs / 700) * 0.04;
    this.ends.rotation = back * (0.3 - Math.min(0.35, Math.abs(this.speed.x) * 1.2) + flutter);
  }

  /** What goes over what: arms out of sight behind it, resting at its sides, or busy in front. */
  private stack(): void {
    const side = Math.abs(this.turned) < 0.3 ? 0 : Math.sign(this.turned);
    const layer = (["left", "right"] as const).map((part, i) => {
      if (this.paws[part].y < RAISED) return "behind";
      if (this.reaching[part]) return "busy";
      return side === (i ? 1 : -1) ? "behind" : "resting";
    });
    const order = `${layer.join()},${String(this.onTop)}`;
    if (order === this.order) return;
    this.order = order;
    const arms = (which: string): Graphics[] => this.arms.filter((_, i) => layer[i] === which);
    // Pet adds the face and the clothes after these, so only its own parts are reordered.
    const parts: Container[] = [
      ...[this.ends, this.tail, ...arms("behind"), ...this.legs, ...this.ears, this.torso, this.chest, this.bow],
      ...[...arms("resting"), this.bandana, this.knot],
      ...(this.onTop ? [...arms("busy"), this.held] : [this.held, ...arms("busy")]),
    ];
    parts.forEach((part, i) => this.addChildAt(part, Math.min(i, this.children.length)));
  }
}

// --- Pieces ------------------------------------------------------------------

type Curve = readonly [Point, Point, Point, Point];

/** Points along a chain of curves: a start, then two handles and an end for each. */
function trace(start: readonly [number, number], ...curves: readonly (readonly number[])[]): Point[] {
  let from: Point = { x: start[0], y: start[1] };
  const points = [from];
  for (const [ax, ay, bx, by, x, y] of curves) {
    const curve: Curve = [from, { x: ax, y: ay }, { x: bx, y: by }, { x, y }];
    for (let i = 1; i <= 12; i++) {
      const t = i / 12;
      const u = 1 - t;
      const mix = (key: "x" | "y"): number =>
        u * u * u * curve[0][key] +
        3 * u * u * t * curve[1][key] +
        3 * u * t * t * curve[2][key] +
        t ** 3 * curve[3][key];
      points.push({ x: mix("x"), y: mix("y") });
    }
    from = curve[3];
  }
  return points;
}

/** A running stitch along some points. */
function stitch(g: Graphics, points: readonly Point[], long: number, gap: number, width: number, color: number): void {
  let left = long;
  let sewing = true;
  g.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    let from = points[i - 1];
    const to = points[i];
    for (let far = Math.hypot(to.x - from.x, to.y - from.y); far > 0;) {
      const step = Math.min(far, left);
      from = { x: from.x + ((to.x - from.x) * step) / far, y: from.y + ((to.y - from.y) * step) / far };
      if (sewing) g.lineTo(from.x, from.y);
      else g.moveTo(from.x, from.y);
      far -= step;
      left -= step;
      if (left > 1e-6) continue;
      sewing = !sewing;
      left = sewing ? long : gap;
    }
  }
  g.stroke(pen(width, color));
}

/** A stubby leg standing on (0, 0). */
function drawLeg(): Graphics {
  return new Graphics()
    .moveTo(-9.5, -24)
    .bezierCurveTo(-10, -12, -9, -6, -8, -3)
    .quadraticCurveTo(-7, 0, -3, 0)
    .lineTo(5, 0)
    .quadraticCurveTo(9, -0.5, 9, -5)
    .bezierCurveTo(9.5, -12, 9.5, -16, 9.5, -24)
    .closePath()
    .fill(PLUSH.white)
    .stroke(pen());
}

function drawTail(): Graphics {
  const g = new Graphics();
  const puffs = [
    [0, 0, 7.5],
    [-5, -3.5, 5],
    [5, -3.5, 5],
    [-4.5, 4, 5],
    [4.5, 4, 5],
  ] as const;
  for (const [x, y, r] of puffs) g.circle(x, y, r + 1.4);
  g.fill(PLUSH.line);
  for (const [x, y, r] of puffs) g.circle(x, y, r - 1.2);
  return g.fill(PLUSH.white);
}

/** A sleeve that grows out of the shirt, open at the shoulder so no line crosses it, and a paw. */
function drawArm(g: Graphics, from: Point, hand: Point, side: number, paw = true): void {
  const elbow = { x: (from.x + hand.x) / 2 + side * 2.5, y: (from.y + hand.y) / 2 - 1.5 };
  const steps = 8;
  const edges: [Point[], Point[]] = [[], []];
  const at = (t: number, across: number): Point => {
    const u = 1 - t;
    const dx = u * (elbow.x - from.x) + t * (hand.x - elbow.x);
    const dy = u * (elbow.y - from.y) + t * (hand.y - elbow.y);
    const long = Math.hypot(dx, dy) || 1;
    return {
      x: u * u * from.x + 2 * u * t * elbow.x + t * t * hand.x - (dy / long) * across,
      y: u * u * from.y + 2 * u * t * elbow.y + t * t * hand.y + (dx / long) * across,
    };
  };
  const wrist = 0.84;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * wrist;
    edges[0].push(at(t, -8));
    edges[1].push(at(t, 8));
  }
  const tip = at(wrist + 0.09, 0);
  const end = at(1, 0);
  if (paw) g.circle(end.x, end.y, 6.6).fill(PLUSH.white).stroke(pen());
  const outline = (): void => {
    edges[0].forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
    const last = edges[1][steps];
    g.quadraticCurveTo(tip.x, tip.y, last.x, last.y);
    for (let i = steps - 1; i >= 0; i--) g.lineTo(edges[1][i].x, edges[1][i].y);
  };
  outline();
  g.closePath().fill(PLUSH.red);
  const cuff = [at(wrist - 0.17, -6.3), at(wrist - 0.09, 0), at(wrist - 0.17, 6.3)];
  g.moveTo(cuff[0].x, cuff[0].y)
    .quadraticCurveTo(cuff[1].x, cuff[1].y, cuff[2].x, cuff[2].y)
    .stroke(pen(1.4, PLUSH.redShade));
  outline();
  g.stroke(pen());
}

function outlineTorso(g: Graphics): Graphics {
  return g
    .moveTo(0, -95)
    .bezierCurveTo(20, -95, 31, -81, 33.5, -62)
    .bezierCurveTo(35, -50, 38, -40, 37, -28)
    .bezierCurveTo(36, -15, 25, -10.5, 0, -10.5)
    .bezierCurveTo(-25, -10.5, -36, -15, -37, -28)
    .bezierCurveTo(-38, -40, -35, -50, -33.5, -62)
    .bezierCurveTo(-31, -81, -20, -95, 0, -95)
    .closePath();
}

/** One silhouette: white on top, and the red shirt below with no line in between. */
function drawTorso(): Graphics {
  const g = outlineTorso(new Graphics()).fill(PLUSH.white);
  g.moveTo(-36.2, -45)
    .bezierCurveTo(-26, -41, -14, -39.5, 0, -39.5)
    .bezierCurveTo(14, -39.5, 26, -41, 36.2, -45)
    .bezierCurveTo(37, -39.5, 37.5, -34, 37, -28)
    .bezierCurveTo(36, -15, 25, -10.5, 0, -10.5)
    .bezierCurveTo(-25, -10.5, -36, -15, -37, -28)
    .bezierCurveTo(-37.5, -34, -37, -39.5, -36.2, -45)
    .closePath()
    .fill(PLUSH.red);
  stitch(g, trace([-35, -21], [-18, -14.8, 18, -14.8, 35, -21]), 4, 2.8, 1.5, PLUSH.redShade);
  return outlineTorso(g).stroke(pen());
}

/** The opening for its face: an arch with a gently curved bottom, `grow` px bigger. */
function opening(grow = 0): Point[] {
  const w = 22 + grow;
  const top = -83.5 - grow;
  const low = -51.7 + grow;
  return trace(
    [0, top],
    [13.2, top, w + 1, -74, w, low - 4.8],
    [w, low - 2, w - 1.5, low - 0.9, w - 3.3, low - 0.9],
    [w - 10, low + 1.7, -w + 10, low + 1.7, -w + 3.3, low - 0.9],
    [-w + 1.5, low - 0.9, -w, low - 2, -w, low - 4.8],
    [-w - 1, -74, -13.2, top, 0, top],
  );
}

/** What goes around with its face: the dark it looks out of, and the seams around it. */
function drawChest(): Graphics {
  const g = new Graphics();
  stitch(g, opening(4), 3.5, 2.9, 1.5, PLUSH.stitch);
  g.moveTo(0, -88).lineTo(0, -93.4).stroke(pen(1.3, PLUSH.stitch));
  return g.poly(opening()).fill(PLUSH.dark).stroke(pen(2));
}

/** Five petals. */
function flower(g: Graphics, x: number, y: number, r: number): void {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    g.circle(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.72);
  }
  g.fill(PLUSH.white)
    .circle(x, y, r * 0.5)
    .fill(0xe6b04f);
}

/** From white to yellow, with its point at `x`. */
function drawBandana(g: Graphics, x: number): void {
  const shape = trace(
    [-35.8, -48.5],
    [-22, -39.8, 22, -39.8, 35.8, -48.5],
    [36.1, -47, 36.4, -45, 36.6, -43.5],
    [22 + x * 0.4, -37, x + 9, -24, x + 1.6, -18],
    [x + 0.6, -17, x - 0.6, -17, x - 1.6, -18],
    [x - 9, -24, -22 + x * 0.4, -37, -36.6, -43.5],
    [-36.4, -45, -36.1, -47, -35.8, -48.5],
  );
  // One color per strip, each painted over the lower part of the one before.
  const strips = 14;
  for (let i = 0; i < strips; i++) {
    const cut = i ? -43 + (i / strips) * 21 : -99;
    const below = clip(shape, cut);
    if (below.length > 2) g.poly(below).fill(blend(PLUSH.white, PLUSH.yellow, i / (strips - 1)));
  }
  for (const s of [-1, 1])
    g.moveTo(s * 31, -44)
      .quadraticCurveTo(s * 24 + x * 0.3, -40, s * 17 + x * 0.5, -38)
      .stroke(pen(1.3, PLUSH.yellowShade));
  flower(g, x, -25.6, 2.7);
  g.poly(shape).stroke(pen(2.6));
}

/** The part of a shape lower than `y`. */
function clip(shape: readonly Point[], y: number): Point[] {
  return shape.flatMap((to, i) => {
    const from = shape[(i + shape.length - 1) % shape.length];
    const kept = to.y >= y ? [to] : [];
    if (from.y >= y === to.y >= y) return kept;
    return [{ x: from.x + ((to.x - from.x) * (y - from.y)) / (to.y - from.y), y }, ...kept];
  });
}

function blend(from: number, to: number, t: number): number {
  const part = (shift: number): number => {
    const [a, b] = [(from >> shift) & 255, (to >> shift) & 255];
    return Math.round(a + (b - a) * t) << shift;
  };
  return part(16) | part(8) | part(0);
}

/** The two loose ends of the bandana, pointing right from the knot at (0, 0). */
function drawEnds(): Graphics {
  return new Graphics()
    .moveTo(0, 0)
    .bezierCurveTo(5, 1, 10, 6, 16, 5)
    .bezierCurveTo(14, 8, 13, 10, 13.5, 13)
    .bezierCurveTo(7, 13, 2, 8, -2, 3)
    .closePath()
    .fill(PLUSH.yellow)
    .stroke(pen(2.2))
    .moveTo(0, -1)
    .bezierCurveTo(6, -4, 11, -3, 17, -6.5)
    .bezierCurveTo(16.4, -3, 17, 0, 18.6, 2.4)
    .bezierCurveTo(12, 4.6, 5, 4, -1, 3)
    .closePath()
    .fill(PLUSH.yellowLight)
    .stroke(pen(2.2));
}

const drawKnot = (): Graphics => new Graphics().ellipse(0, 0, 3.6, 4.6).fill(PLUSH.yellowLight).stroke(pen(2.2));

/** A red bow, tied near the bottom of an ear standing on (0, 0). */
function drawBow(): Container {
  const g = new Graphics();
  for (const s of [-1, 1])
    g.poly([0, 0, s * 10.5, 7.5, s * 7, 8.6, s * 5, 11.5])
      .fill(PLUSH.red)
      .stroke(pen(1.6));
  for (const s of [-1, 1])
    g.moveTo(0, 0)
      .bezierCurveTo(s * 4, -8, s * 13, -8.5, s * 12.6, -0.8)
      .bezierCurveTo(s * 12.4, 5.6, s * 4, 4.4, 0, 0)
      .closePath()
      .fill(PLUSH.red)
      .stroke(pen(2.1))
      .moveTo(s * 4, -0.6)
      .lineTo(s * 7.4, -1.8)
      .stroke(pen(1.2, PLUSH.redShade));
  g.roundRect(-2.8, -3.2, 5.6, 6.4, 2).fill(PLUSH.red).stroke(pen(2));
  g.position.y = -9;
  g.scale.set(0.86);
  const bow = new Container();
  bow.addChild(g);
  return bow;
}

/** A long ear standing on (0, 0), leaning towards its side. */
function drawEar(side: -1 | 1): Container {
  const g = new Graphics()
    .moveTo(-7.5, 5)
    .bezierCurveTo(-9.5, -12, -13, -43, -2, -43)
    .bezierCurveTo(9, -43, 9.5, -14, 7.5, 5)
    .closePath()
    .fill(PLUSH.white)
    .stroke(pen())
    .moveTo(-3.2, 2)
    .bezierCurveTo(-5, -12, -7.5, -36, -1.8, -36)
    .bezierCurveTo(4.5, -36, 5, -14, 3.2, 2)
    .closePath()
    .fill(PLUSH.pink);
  g.scale.x = -side;
  const ear = new Container();
  ear.addChild(g);
  return ear;
}
