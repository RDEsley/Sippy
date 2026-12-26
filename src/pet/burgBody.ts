/**
 * Burg's body: a round plush guardian with a small head in a red helmet, a
 * brown leather jacket and a pistol on each hip. His face plate slides up
 * when it's time to eat, and only his eyes peek out of his jacket when he rolls.
 * His things are in burgArt.ts.
 */
import { Container, Graphics, Rectangle } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp } from "../shared/math";
import { drawPistol, GEAR, pen } from "./burgArt";
import { BurgSide, type SideLook } from "./burgSide";
import { Face, type FaceLayout } from "./Face";
import type { BodyMotion } from "./spiderBody";

export const BURG_FACE: FaceLayout = {
  eyesY: -84,
  eyeSpacing: 8.3,
  mouthY: -74.8,
  mouthScale: 0.6,
  cheekX: 11.6,
  cheekY: -77.6,
  cheekScale: 0.47,
  skin: GEAR.red,
  ball: { radius: 5.2, pupil: 3.5 },
  masked: true,
};

/** Where the arms turn, from the middle. */
const SHOULDER = { x: 32, y: -57 } as const;
/** The end of a barrel, along an arm that hangs straight down. */
const MUZZLE = { x: 8, y: 52 } as const;
/** How far each arm hangs away from the body. */
const REST = 0.45;
/** Both hands in front of the chest, under what they hold. */
const HOLDING = 0.92;
/** Rolled up: hugging his belly, with his feet pulled in this much. */
const HUG = -0.72;
const FEET_IN = 11;
/** Where the jacket opens for his head to go in. */
const NECK = { y: -69, half: 25, deep: 4.5 } as const;
/** How far his head goes in, eyes still out, and how much the collar gives way. */
const HEAD_IN = 19;
const COLLAR_DOWN = 7;
const SCARF_DOWN = 12;
/** The parts of him that touch the floor as he rolls, from the middle of the ball, and how thick they are. */
const BUMPS = [
  { x: 32, y: -15, r: 10 },
  { x: 24, y: 42, r: 0 },
  { x: 0, y: -21, r: 20 },
] as const;

/** Where each arm points, in radians: 0 is down, and positive goes away from the body. */
export interface Arms {
  left?: number;
  right?: number;
}

export class BurgBody extends Container {
  /** What he holds in both hands, in front of his face. */
  readonly held = new Container();
  private readonly legs = [new Graphics(), new Graphics()] as const;
  private readonly tag = drawTag();
  private readonly torso = drawTorso();
  /** The dark inside of the jacket, and its edge in front of his head. */
  private readonly neckHole = new Graphics();
  private readonly neckEdge = new Graphics();
  private readonly arms = [drawArm(-1), drawArm(1)] as const;
  private readonly pistols = [drawPistol(new Graphics(), -1, 27), drawPistol(new Graphics(), 1, 27)] as const;
  private readonly holsters = drawHolsters();
  private readonly helmet = drawHelmet();
  private readonly shell = drawShell();
  private readonly plate = new Graphics();
  private readonly collar = drawCollar();
  private readonly profile = new BurgSide();

  private readonly angles = { left: REST, right: REST };
  private aiming: Arms = {};
  private armed = false;
  private eating = false;
  private braced = false;
  private lifted = false;
  private open = 0;
  private sitting = false;
  /** Seen from the side: which way he faces, or 0 from the front. */
  private turned = 0;
  /** How far he's rolled up: 0 not at all, 1 a ball. */
  private tucked = 0;
  /** What goes into the jacket with his head: where it was, and what hides it on the way. */
  private readonly sunk = new Map<Container, { y: number; mask: Graphics }>();
  /** His hat and his scarf, as they were before he rolled up. */
  private readonly worn = new Map<Container, { y: number; scale: number }>();

  private clockMs = 0;
  private walk = 0;
  private flight = 0;
  private seat = 0;

  constructor() {
    super();
    this.legs.forEach((leg) => drawLeg(leg, false));
    this.arms.forEach((arm, i) => {
      arm.addChildAt(this.pistols[i], 0);
      arm.position.set((i ? 1 : -1) * SHOULDER.x, SHOULDER.y);
    });
    this.addChild(...this.legs, this.tag, this.torso, this.holsters, ...this.arms);
    this.addChild(this.neckHole, this.shell, this.plate, this.helmet, this.neckEdge, this.collar, this.profile);
    this.profile.visible = false;
    // Fixed, or the pet would jitter against walls as his arms move.
    this.boundsArea = new Rectangle(-46, -104, 92, 106);
    this.place();
  }

  /** Points his arms somewhere until told otherwise. Nothing: back to his sides. `snap`: at once. */
  aim(arms: Arms = {}, snap = false): void {
    this.aiming = arms;
    if (!snap) return;
    for (const part of ["left", "right"] as const) this.angles[part] = arms[part] ?? REST;
    this.place();
  }

  /** Points an arm (-1: left, 1: right) at a spot relative to his feet, and says where the barrel ends. */
  aimAt(side: number, at: Point, other?: number): Point {
    // The barrel isn't in line with the shoulder, so the arm turns a little less.
    const from = { x: side * SHOULDER.x, y: SHOULDER.y };
    const far = Math.max(60, Math.hypot(at.x - from.x, at.y - from.y));
    const angle = Math.atan2(side * (at.x - from.x), at.y - from.y) - Math.asin(MUZZLE.x / far);
    this.aim(side < 0 ? { left: angle, right: other } : { left: other, right: angle }, true);
    return this.muzzle(side);
  }

  /** The end of a barrel, relative to his feet. */
  muzzle(side: number): Point {
    const angle = side < 0 ? this.angles.left : this.angles.right;
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    return {
      x: side * (SHOULDER.x + MUZZLE.y * sin + MUZZLE.x * cos),
      y: SHOULDER.y + MUZZLE.y * cos - MUZZLE.x * sin,
    };
  }

  /** Draws both pistols, or puts them back. */
  draw(on: boolean): void {
    this.armed = on;
    this.place();
  }

  /** Lifts the face plate, or lowers it. */
  lift(on: boolean): void {
    this.lifted = on;
  }

  /** Both hands in front of him, around whatever is in `held`. */
  hold(on: boolean): void {
    if (this.eating === on) return;
    this.eating = on;
    if (on) this.raise(0, true);
    else this.aim();
    this.stack();
  }

  /** Brings what he holds up to his mouth (1), or back down (0). */
  raise(k: number, snap = false): void {
    const angle = -HOLDING - k * 0.32;
    this.aim({ left: angle, right: angle }, snap);
  }

  /** In the air on purpose: no flailing. */
  brace(on: boolean): void {
    this.braced = on;
  }

  /** Rolls up into a ball (1), peeking out of the jacket, or stands back up (0). */
  tuck(k: number): void {
    if (k === this.tucked) return;
    this.tucked = k;
    if (k > 0) this.aim({ left: HUG, right: HUG });
    else this.aim();
    this.sink(k);
    this.place();
  }

  /** Turns his side to you, arms folded, facing left (-1) or right (1). 0: back to the front. */
  aside(side: number, look: SideLook = "away"): void {
    this.profile.show(look);
    if (side === this.turned) return;
    this.turned = side;
    this.profile.visible = side !== 0;
    this.profile.scale.x = side || 1;
    // From here on place() keeps the front hidden; coming back, all of it shows again.
    if (side === 0) for (const part of this.front()) part.visible = true;
    this.place();
  }

  /** All that's only seen from the front. */
  private front(): Container[] {
    const glasses = this.getChildByLabel("outfit")?.children.filter((item) => item.label === "glasses") ?? [];
    const face = this.children.filter((part) => part instanceof Face);
    const own = [...this.legs, this.tag, this.torso, this.holsters, ...this.arms, this.collar];
    return [...own, this.neckHole, this.neckEdge, this.shell, this.plate, this.helmet, ...face, ...glasses];
  }

  /** How far the floor is below the middle of the ball, turned this much. */
  underneath(angle: number): number {
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    const bumps = BUMPS.map(({ x, y, r }) => Math.abs(x * sin) + (y > 0 ? y - FEET_IN * this.tucked : y) * cos + r);
    return Math.max(Math.hypot((WIDE + 1.5) * sin, (TALL + 1.5) * cos), ...bumps);
  }

  /** Pistols away, plate down, hands empty. */
  relax(): void {
    this.aside(0);
    this.tuck(0);
    this.hold(false);
    this.aim();
    this.draw(false);
    this.lift(false);
    this.brace(false);
    for (const thing of this.held.removeChildren()) thing.destroy({ children: true });
  }

  animate({ deltaMs, gait, airborne, asleep, step = 0, seat = 0 }: BodyMotion): void {
    if (deltaMs <= 0) return;
    this.clockMs += deltaMs * (asleep ? 0.4 : 1);
    const k = (ms: number): number => 1 - Math.exp(-deltaMs / ms);
    this.seat = seat;
    this.walk += (gait - this.walk) * k(90);
    this.flight += (Number(airborne && !this.braced) - this.flight) * k(110);
    this.open = clamp(this.open + ((this.lifted ? 1 : -1) * deltaMs) / 260, 0, 1);

    // The gait leans the whole body (gaits.ts); the arms swing to keep its balance.
    const sway = Math.sin(step * Math.PI * 2) * this.walk;
    (["left", "right"] as const).forEach((part, i) => {
      const s = i ? 1 : -1;
      const breath = Math.sin(this.clockMs / 750 + i) * 0.02;
      const loose = REST + breath + this.walk * 0.12 + s * sway * 0.4 + this.flight * (1.75 + wobble(this.clockMs, i));
      this.angles[part] += ((this.aiming[part] ?? loose) - this.angles[part]) * k(60);
    });
    this.place(sway);
  }

  private place(sway = 0): void {
    // Sitting, his soles point at you.
    const sitting = this.seat > 0.5;
    if (sitting !== this.sitting) {
      this.sitting = sitting;
      this.legs.forEach((leg) => drawLeg(leg.clear(), sitting));
      this.stack();
    }
    this.legs.forEach((leg, i) => {
      const s = i ? 1 : -1;
      if (sitting) {
        leg.position.set(s * 21, -19 + Math.sin(this.clockMs / 520 + i * 2.2) * 0.7);
        leg.rotation = s * 0.25;
        return;
      }
      // Leaning to one side frees the other foot.
      const up = Math.max(0, -s * sway) * 7 + this.flight * (2 + s);
      leg.position.set(s * 14, -up - this.tucked * FEET_IN);
      leg.rotation = s * (up * 0.025 + this.flight * 0.2);
    });
    this.arms[0].rotation = this.angles.left;
    this.arms[1].rotation = -this.angles.right;
    for (const pistol of this.pistols) pistol.visible = this.armed;
    this.holsters.visible = !this.armed;

    const { open } = this;
    this.helmet.visible = open === 0;
    this.shell.visible = this.plate.visible = open > 0;
    if (open > 0) drawPlate(this.plate.clear(), open);
    for (const part of this.children) if (part instanceof Face) part.unmask(open > 0.5);
    if (this.turned) for (const part of this.front()) part.visible = false;
  }

  /** Lowers his head into the jacket until only his eyes peek out. */
  private sink(k: number): void {
    const down = ease(k);
    const collar = COLLAR_DOWN * down;
    this.collar.y = this.neckHole.y = this.neckEdge.y = collar;
    this.neckHole.clear();
    this.neckEdge.clear();
    if (k > 0) {
      const deep = NECK.deep * Math.min(1, k * 6);
      this.neckHole.ellipse(0, NECK.y, NECK.half - 1, deep).fill(GEAR.line);
      this.neckEdge
        .moveTo(-NECK.half, NECK.y)
        .quadraticCurveTo(0, NECK.y + deep * 2, NECK.half, NECK.y)
        .stroke(pen(3.4, GEAR.leatherDark));
    }
    // Folded against his side, or he'd roll over it.
    const gone = Math.max(0.001, 1 - down);
    this.tag.scale.set(gone);
    // What he carries on his back, or on his head, is tucked behind the ball by the time he rolls.
    const back = this.getChildByLabel("back");
    back?.scale.set(gone);
    if (back) back.y = MIDDLE * down;
    const outfit = this.getChildByLabel("outfit");
    for (const item of outfit?.children ?? []) {
      if (item.label !== "hat" && item.label !== "neck") continue;
      const was = this.worn.get(item) ?? { y: item.y, scale: item.scale.x };
      this.worn.set(item, was);
      // A scarf gives way like the collar does, a bit more, so it never covers his eyes.
      const hat = item.label === "hat";
      if (hat) item.scale.set(was.scale * gone);
      item.y = was.y + (hat ? HEAD_IN : SCARF_DOWN) * down;
    }

    if (k === 0) {
      for (const [part, { y, mask }] of this.sunk) {
        if (!part.destroyed) {
          part.mask = null;
          part.y = y;
        }
        mask.destroy();
      }
      this.sunk.clear();
      this.worn.clear();
      this.stack();
      return;
    }
    const face = this.children.filter((part) => part instanceof Face);
    const glasses = outfit?.children.filter((item) => item.label === "glasses") ?? [];
    // The collar goes in front of what's coming down, but never over a scarf.
    if (this.sunk.size === 0) {
      const scarf = outfit?.children.some((item) => item.label === "neck");
      const over = scarf ? this.children.indexOf(face[0]) + 1 : this.children.length;
      for (const part of [this.neckEdge, this.collar]) this.addChildAt(part, over - 1);
    }
    for (const part of [this.shell, this.plate, this.helmet, ...face, ...glasses]) {
      let was = this.sunk.get(part);
      if (!was) {
        was = { y: part.y, mask: this.addChild(drawOpening()) };
        this.sunk.set(part, was);
        part.mask = was.mask;
      }
      part.y = was.y + HEAD_IN * down;
      was.mask.y = collar;
    }
  }

  /** What goes over what. Pet adds the face and the clothes on top, and only what he eats goes over those. */
  private stack(): void {
    const own: Container[] = [
      ...(this.sitting
        ? [this.tag, this.torso, this.holsters, ...this.legs]
        : [...this.legs, this.tag, this.torso, this.holsters]),
      ...(this.eating ? [] : this.arms),
      ...[this.neckHole, this.shell, this.plate, this.helmet, this.neckEdge, this.collar, this.profile],
    ];
    const back = this.getChildByLabel("back") ? 1 : 0;
    if (this.eating) this.addChild(this.held, ...this.arms);
    else this.removeChild(this.held);
    own.forEach((part, i) => this.addChildAt(part, Math.min(back + i, this.children.length)));
  }
}

const ease = (t: number): number => t * t * (3 - 2 * t);
const wobble = (ms: number, i: number): number => Math.sin(ms / 70 + i * 2) * 0.12;

// --- Pieces ------------------------------------------------------------------------

/** A running stitch along a curve. */
function stitch(g: Graphics, from: Point, bend: Point, to: Point, count: number, width: number, color: number): void {
  const at = (t: number, key: "x" | "y"): number =>
    (1 - t) ** 2 * from[key] + 2 * t * (1 - t) * bend[key] + t * t * to[key];
  for (let i = 0; i < count; i++) {
    const [a, b] = [(i + 0.2) / count, (i + 0.75) / count];
    g.moveTo(at(a, "x"), at(a, "y")).lineTo(at(b, "x"), at(b, "y"));
  }
  g.stroke({ width, color, cap: "round" });
}

/** A leg of its own, standing on (0, 0), or with its sole towards you. */
function drawLeg(g: Graphics, sitting: boolean): void {
  if (sitting) {
    g.ellipse(0, -4, 12, 12).fill(GEAR.pants).stroke(pen());
    g.ellipse(0, 0, 11, 12).fill(GEAR.grey).stroke(pen());
    g.ellipse(0, 0.5, 6, 7).fill(GEAR.greyLight);
    stitch(g, { x: -6, y: 0 }, { x: 0, y: -14 }, { x: 6, y: 0 }, 5, 1.3, GEAR.greyShade);
    return;
  }
  g.roundRect(-10.5, -9, 21, 9, 4.5)
    .fill(GEAR.grey)
    .stroke(pen())
    .roundRect(-10, -20, 20, 14, 4)
    .fill(GEAR.pants)
    .stroke(pen())
    .moveTo(-7, -8.8)
    .lineTo(7, -8.8)
    .stroke(pen(1.6, GEAR.pantsLight));
}

/** An arm hanging from (0, 0): a short sleeve, a bit of wrist and a snug glove. */
function drawArm(side: number): Container {
  const s = side;
  const g = new Graphics()
    .roundRect(-5.5, 8, 11, 17, 4)
    .fill(GEAR.skin)
    .stroke(pen(2.6))
    // The thumb first, so the palm covers where it starts.
    .moveTo(-s * 3, 22)
    .quadraticCurveTo(-s * 12.5, 21, -s * 12, 28)
    .quadraticCurveTo(-s * 9, 31.5, -s * 3, 29)
    .closePath()
    .fill(GEAR.glove)
    .stroke(pen(2.6))
    .moveTo(-5.8, 21)
    .lineTo(5.8, 21)
    .quadraticCurveTo(7.6, 26, 6.6, 30)
    .quadraticCurveTo(5, 34.5, 0, 34.5)
    .quadraticCurveTo(-5, 34.5, -6.6, 30)
    .quadraticCurveTo(-7.6, 26, -5.8, 21)
    .closePath()
    .fill(GEAR.glove)
    .stroke(pen(2.6))
    .moveTo(-s * 4.5, 24)
    .lineTo(-s * 4.5, 27)
    .stroke(pen(3.4, GEAR.glove))
    .moveTo(-1.8, 30)
    .lineTo(-1.8, 32.5)
    .moveTo(2, 30)
    .lineTo(2, 32.5)
    .stroke(pen(1.4, GEAR.gloveDark))
    .moveTo(-4, 23.6)
    .lineTo(4, 23.6)
    .stroke(pen(1.6, GEAR.gloveDark))
    .roundRect(-8.5, -4, 17, 19, 7)
    .fill(GEAR.leather)
    .stroke(pen());
  return new Container({ children: [g] });
}

const MIDDLE = -42;
const WIDE = 37;
const TALL = 33;

/** Points around the ball, from one angle to another. `grow`: a bit outside of it. */
function rim(from: number, to: number, side: number, grow = 0): number[] {
  return Array.from({ length: 21 }, (_, i) => {
    const a = from + ((to - from) * i) / 20;
    return [side * Math.cos(a) * (WIDE + grow), MIDDLE + Math.sin(a) * (TALL + grow)];
  }).flat();
}

/** Everything above the neck of the jacket: what's inside of it can't be seen. */
function drawOpening(): Graphics {
  const { half, y, deep } = NECK;
  const edge: number[] = [];
  for (let x = half; x >= -half; x -= 2.5) edge.push(x, y + deep * (1 - (x / half) ** 2));
  return new Graphics().poly([-120, -260, 120, -260, 120, y, ...edge, -120, y]).fill(0xffffff);
}

/** The label every plush toy has, sewn into its side. */
function drawTag(): Graphics {
  const g = new Graphics()
    .poly([2, -4, 15, 1, 12, 9, -1, 4])
    .fill(0xfffaf0)
    .stroke(pen(2.2))
    .moveTo(5, 1.5)
    .lineTo(10, 3.5)
    .stroke(pen(1.8, GEAR.red));
  g.position.set(30, -18);
  return g;
}

function drawTorso(): Graphics {
  const g = new Graphics();
  g.ellipse(0, MIDDLE, WIDE, TALL)
    .fill(GEAR.grey)
    .stroke(pen())
    .ellipse(0, MIDDLE + 6, 17, 20)
    .fill({ color: GEAR.greyLight, alpha: 0.75 });
  stitch(g, { x: 0, y: -66 }, { x: 2, y: -40 }, { x: 0, y: -12 }, 8, 1.6, GEAR.greyShade);
  // Trousers, and the belt that holds it all together.
  const seat = rim(0.4, Math.PI - 0.4, 1);
  g.moveTo(seat[0], seat[1]);
  for (let i = 2; i < seat.length; i += 2) g.lineTo(seat[i], seat[i + 1]);
  g.quadraticCurveTo(0, -17, seat[0], seat[1]).closePath().fill(GEAR.pants).stroke(pen());
  stitch(g, { x: 0, y: -19 }, { x: 0.5, y: -14 }, { x: 0, y: -11 }, 2, 1.6, GEAR.pantsLight);
  for (const [width, color] of [
    [11, GEAR.line],
    [6, GEAR.belt],
  ])
    g.moveTo(-31.5, -28).quadraticCurveTo(0, -18, 31.5, -28).stroke({ width, color });
  g.roundRect(-6.5, -29, 13, 11, 3).fill(GEAR.brass).stroke(pen(2.4)).roundRect(-3, -26, 6, 5, 1.5).fill(GEAR.beltDark);
  // The jacket, open: a panel hugging each side of the ball.
  for (const s of [-1, 1]) {
    const edge = rim(0.25 - Math.PI / 2, 1.87 - Math.PI / 2, s, 0.8);
    g.moveTo(edge[0], edge[1]);
    for (let i = 2; i < edge.length; i += 2) g.lineTo(edge[i], edge[i + 1]);
    g.quadraticCurveTo(s * 28, -27, s * 19, -27)
      .quadraticCurveTo(s * 20, -50, edge[0], edge[1])
      .closePath()
      .fill(GEAR.leather)
      .stroke(pen());
  }
  return g;
}

/** A pistol waiting on each hip. */
function drawHolsters(): Graphics {
  const g = new Graphics();
  for (const s of [-1, 1])
    g.roundRect(s * 24 - 3.5, -33, 7, 9, 2.5)
      .fill(GEAR.grip)
      .stroke(pen(2))
      .poly([s * 24 - 5.5, -26, s * 24 + 5.5, -26, s * 24 + 4, -13, s * 24 - 4, -13])
      .fill(GEAR.leatherDark)
      .stroke(pen(2.2));
  return g;
}

function drawCollar(): Graphics {
  const g = new Graphics();
  for (const s of [-1, 1])
    g.poly([s * 4, -69, s * 20, -72, s * 19, -61, s * 10, -58])
      .fill(GEAR.leatherDark)
      .stroke(pen(2.4));
  return g;
}

/** Half a ball, sitting on the collar. Drawn bigger, and shrunk to its size. */
const HEAD = { y: -71, scale: 0.72 } as const;

function head(): Graphics {
  const g = new Graphics();
  g.y = HEAD.y;
  g.scale.set(HEAD.scale);
  return g
    .moveTo(-32, -5)
    .bezierCurveTo(-32, -29, -18, -43, 0, -43)
    .bezierCurveTo(18, -43, 32, -29, 32, -5)
    .quadraticCurveTo(32, 2, 25, 2)
    .lineTo(-25, 2)
    .quadraticCurveTo(-32, 2, -32, -5)
    .closePath()
    .fill(GEAR.red)
    .stroke(pen())
    .ellipse(-14, -33, 6, 3.4)
    .fill({ color: 0xffffff, alpha: 0.35 })
    .moveTo(-31, -1)
    .quadraticCurveTo(0, 1.5, 31, -1)
    .stroke(pen(4, GEAR.redShade));
}

/** The helmet with its face plate down: only the seams tell that it opens. */
function drawHelmet(): Graphics {
  const g = head();
  for (const s of [-1, 1])
    g.moveTo(s * 6, -1)
      .quadraticCurveTo(s * 7.5, -6.5, s * 11.5, -6.2)
      .lineTo(s * 19, -5.2)
      .quadraticCurveTo(s * 23, -5, s * 23.2, -9.5)
      .bezierCurveTo(s * 23.6, -21, s * 21, -31, s * 15, -38.5)
      .stroke(pen(2, GEAR.seam));
  return g;
}

/** The helmet without its face plate, and who's in there. */
function drawShell(): Graphics {
  const g = head()
    .moveTo(-24, 2)
    .lineTo(-24, -12)
    .bezierCurveTo(-24, -37, 24, -37, 24, -12)
    .lineTo(24, 2)
    .closePath()
    .fill(GEAR.skin)
    .stroke(pen(2.8));
  for (const s of [-1, 1])
    g.circle(s * 28, -9, 2.2)
      .fill(GEAR.brass)
      .stroke(pen(1.4));
  return g;
}

/** The face plate on its way up: over the face at 0, resting on the forehead at 1. */
function drawPlate(g: Graphics, open: number): void {
  const k = open * open * (3 - 2 * open);
  const mix = (down: number, up: number): number => down + (up - down) * k;
  g.y = HEAD.y;
  g.scale.set(HEAD.scale);
  const base = mix(-5, -33);
  g.moveTo(-23, base)
    .bezierCurveTo(mix(-25, -22), mix(-48, -56), mix(25, 22), mix(-48, -56), 23, base)
    .quadraticCurveTo(0, mix(3, -42), -23, base)
    .closePath()
    .fill(GEAR.red)
    .stroke(pen(2.8))
    .ellipse(-11, mix(-30, -45), 4.5, 2.2)
    .fill({ color: 0xffffff, alpha: 0.35 });
}
