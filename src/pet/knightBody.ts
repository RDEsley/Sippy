/**
 * Ferris's body: a small suit of armour with jointed arms and legs, a cape
 * and a greatsword. Standing, it faces you; to go anywhere it turns its whole
 * body to the side and walks heel to toe. A pose says where the hands, the
 * feet and the sword go, and the elbows and knees follow; the hobbies and the
 * ultimate (knightPlay.ts) hold it in poses of their own.
 */
import { Container, Graphics } from "pixi.js";

import type { Accessories, Point } from "../shared/bridge";
import { clamp, randomBetween } from "../shared/math";
import type { FaceLayout } from "./Face";
import {
  drawBoot,
  drawCape,
  drawElbow,
  drawFingers,
  drawFist,
  drawHelm,
  drawKnee,
  drawPauldron,
  drawPlate,
  drawPlume,
  drawSideCape,
  drawSideHelm,
  drawSideKnee,
  drawSidePlume,
  drawSideTorso,
  drawSleeve,
  drawSword,
  drawTorso,
  LIMB,
  STEEL,
} from "./knightArt";
import type { BodyMotion } from "./spiderBody";
import { VisorFace } from "./VisorFace";

/** Where the upper body leans from, the shoulders in profile and the chin. */
const HIP = -28;
const SHOULDER = -47;
export const NECK = -53;
const SOLE = 5;

export const KNIGHT_FACE: FaceLayout = {
  eyesY: -82.6,
  eyeSpacing: 9.2,
  mouthY: -66,
  cheekX: 14,
  cheekY: -71,
  skin: STEEL.body,
  visor: true,
};

/** A foot: where its ankle is, and how its sole tilts. */
export interface Foot extends Point {
  turn?: number;
}

export interface SwordPose extends Point {
  /** 0: blade up. */
  turn: number;
  /**
   * `held`: in front of the chest, under the hands. `over`: closer still, in
   * front of the shoulders and the helmet. `back`: behind the body. `behind`:
   * behind the cape too.
   */
  layer?: "held" | "over" | "back" | "behind";
  /** How much of its tip is in the ground. */
  cut?: number;
  glow?: boolean;
}

/** Everything is drawn facing right in profile, and mirrored for the left. */
export interface KnightPose {
  view: "front" | "side";
  /** Left and right from the front; far and near in profile. */
  feet: readonly [Foot, Foot];
  hands: readonly [Point, Point];
  /** Which way, and how much, each elbow bends. */
  elbows: readonly [number, number];
  knees?: readonly [number, number];
  /** How low the hips are. */
  y?: number;
  lean?: number;
  head?: number;
  /** Where the helmet looks, from the front: -6 to 6. */
  turn?: number;
  wind?: number;
  lift?: number;
  sword: SwordPose | null;
}

const PI = Math.PI;
const TAU = PI * 2;
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const ease = (t: number): number => t * t * (3 - 2 * t);

/** Ankles at rest, feet flat on the floor. */
const flat = (x: number, y = 0): Foot => ({ x, y: y - SOLE });

/** Standing, hands free: the greatsword rests across its back, the grip over one shoulder. */
export const STAND: KnightPose = {
  view: "front",
  feet: [flat(-8), flat(8)],
  hands: [
    { x: -20.5, y: -26 },
    { x: 20.5, y: -26 },
  ],
  elbows: [0.45, -0.45],
  sword: { x: 34, y: -73, turn: PI + 0.85, layer: "back" },
};

/** On a cushion, hands on his knees, at ease for once. */
const SEATED: KnightPose = {
  view: "front",
  y: 9,
  lift: 0.5,
  feet: [flat(-17), flat(17)],
  hands: [
    { x: -15, y: -25 },
    { x: 15, y: -25 },
  ],
  elbows: [0.5, -0.5],
  sword: null,
};

/** A sword upright in the ground at `x`, for a body that leans and sits `y` lower: it stays straight. */
function standing(x: number, cut: number, lean: number, y: number): SwordPose {
  const up = cut - 104 - HIP - y;
  return {
    x: x * Math.cos(lean) + up * Math.sin(lean),
    y: up * Math.cos(lean) - x * Math.sin(lean) + HIP,
    turn: PI - lean,
    cut,
    layer: "behind",
  };
}

/** Asleep on its feet: its back against the sword, arms and legs crossed. */
export const DOZING: KnightPose = {
  view: "front",
  y: 1.5,
  lean: -0.09,
  head: -0.09,
  lift: 0.2,
  feet: [flat(1), { ...flat(-9, -3.6), turn: 0.35 }],
  knees: [0.2, -0.25],
  hands: [
    { x: 7, y: -39 },
    { x: -7, y: -34 },
  ],
  elbows: [0.95, -0.95],
  sword: standing(-25, 14, -0.09, 1.5),
};

/** At a desk: its own hands, on the keyboard `y` high and `x` to each side. */
const typingAt = (x: number, y: number): KnightPose => ({
  ...SEATED,
  hands: [
    { x: -x, y },
    { x, y },
  ],
  elbows: [0.8, -0.8],
});

/** On guard: the sword's tip in the ground, both hands on the grip. */
export const GUARD: KnightPose = {
  view: "front",
  feet: [flat(-12), flat(12)],
  hands: [
    { x: -2.5, y: -34 },
    { x: 3, y: -27 },
  ],
  elbows: [0.75, -0.75],
  sword: { x: 0, y: -30, turn: PI, cut: 73, layer: "over" },
};

/** Coming down from the sky, blade first. */
export const PLUNGE: KnightPose = {
  view: "front",
  feet: [
    { x: -13, y: -12 },
    { x: 12, y: -16 },
  ],
  knees: [0.8, -0.8],
  hands: [
    { x: -3, y: -34 },
    { x: 4, y: -27 },
  ],
  elbows: [0.75, -0.75],
  lift: 1.25,
  sword: { x: 0, y: -31, turn: PI, layer: "over" },
};

/** The moment the blade goes into the ground. */
export const LANDED: KnightPose = {
  ...PLUNGE,
  feet: [flat(-17), flat(17)],
  knees: [0.9, -0.9],
  y: 9,
  lift: 1.1,
  sword: { x: 0, y: -31, turn: PI, cut: 81, layer: "over" },
};

/** In the air: both arms out for balance. */
const TOSSED: KnightPose = {
  ...STAND,
  feet: [
    { x: -11, y: -8 },
    { x: 11, y: -11 },
  ],
  knees: [0.8, -0.8],
  hands: [
    { x: -34, y: -48 },
    { x: 34, y: -45 },
  ],
  elbows: [0.6, -0.6],
};

/** Ankle height that rests the lowest corner of a tilted sole on the floor. */
const rest = (turn: number): number =>
  -Math.max(-5.6 * Math.sin(turn) + SOLE * Math.cos(turn), 11.6 * Math.sin(turn) + SOLE * Math.cos(turn));

/** How a stride looks at `speed`, in body units per ms: longer and with less time on the floor when it hurries. */
export function strideFor(speed: number): { reach: number; planted: number; length: number } {
  const reach = clamp(10 + speed * 45, 10, 17);
  const planted = clamp(0.64 - speed * 0.9, 0.4, 0.62);
  return { reach, planted, length: (reach * 2) / planted };
}

/** One foot at `phase` (0 to 1): planted and going back with the floor, then lifted and swung forward. */
export function footAt(phase: number, speed: number): Required<Foot> {
  const { reach, planted } = strideFor(speed);
  const p = ((phase % 1) + 1) % 1;
  if (p < planted) {
    const u = p / planted;
    const heel = Math.max(0, 1 - u / 0.18);
    const toe = Math.max(0, (u - 0.68) / 0.32);
    const turn = toe * 0.5 - heel * 0.3;
    return { x: mix(reach, -reach, u), y: rest(turn), turn };
  }
  const u = (p - planted) / (1 - planted);
  const turn = mix(0.5, -0.3, ease(u));
  const height = 5 + Math.min(6, speed * 25);
  return { x: mix(-reach, reach, ease(u)), y: rest(turn) - Math.sin(PI * u) * height, turn };
}

/** Walking or running in profile. `drag`: the sword trails on the floor behind it, ready to swing. */
export function strideAt(step: number, speed: number, drag = false): KnightPose {
  const bob = Math.cos(step * TAU * 2);
  const swing = Math.cos(step * TAU);
  const hurry = clamp(speed / 0.3, 0, 1);
  return {
    view: "side",
    feet: [footAt(step + 0.5, speed), footAt(step, speed)],
    y: 1.3 + hurry * 1.4 + bob * (1.2 + hurry * 0.8),
    lean: 0.045 + hurry * 0.23,
    head: -0.03 - hurry * 0.15,
    wind: 0.24 + hurry * 0.75 + bob * 0.03,
    lift: Math.sin(step * TAU * 2 - 1) * (1.6 + hurry * 1.2),
    hands: drag
      ? [
          { x: 7 + swing * 12, y: -33 },
          { x: -17, y: -32 + bob },
        ]
      : [
          { x: 18, y: -39 },
          { x: -1 - swing * (11 + hurry * 3), y: -26 - Math.abs(swing) * 2.5 - hurry * 4 },
        ],
    elbows: drag ? [1, 0.8] : [1, 1],
    sword: drag
      ? { x: -20, y: -31.5 + bob, turn: -2.02 }
      : { x: 18.5, y: -39.5, turn: -1.2 + bob * 0.012, layer: "back" },
  };
}

/** The joint between `a` and `b`, for two pieces `l1` and `l2` long. */
function jointOf(a: Point, b: Point, l1: number, l2: number, bend: number): Point {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy) || 0.01;
  const reach = Math.min(length, l1 + l2 - 0.01);
  const along = (l1 * l1 - l2 * l2 + reach * reach) / (2 * reach);
  const out = Math.sqrt(Math.max(0, l1 * l1 - along * along)) * bend;
  return {
    x: a.x + (dx / length) * along - (dy / length) * out,
    y: a.y + (dy / length) * along + (dx / length) * out,
  };
}

/** Lays a piece drawn `length` long from `a` to `b`. */
function span(view: Container, a: Point, b: Point, length: number): number {
  const angle = Math.atan2(b.y - a.y, b.x - a.x) - PI / 2;
  view.position.set(a.x, a.y);
  view.rotation = angle;
  view.scale.y = Math.hypot(b.x - a.x, b.y - a.y) / length;
  return angle;
}

/** Pieces further from you are a little darker. */
const FAR = 0xb4b8c8;

class Arm extends Container {
  private readonly sleeve = drawSleeve(LIMB.arm, 7);
  private readonly plate = drawPlate(LIMB.forearm, 4.7, 4.1);
  private readonly elbow = drawElbow();
  /** Can come in front of the shoulder plates, when the rest of the arm stays under them. */
  readonly fist = drawFist();

  constructor() {
    super();
    this.addChild(this.sleeve, this.plate, this.elbow, this.fist);
  }

  /** Returns how far the upper arm turned from hanging straight down. */
  reach(shoulder: Point, hand: Point, bend: number): number {
    const elbow = jointOf(shoulder, hand, LIMB.arm, LIMB.forearm, bend);
    const angle = span(this.sleeve, shoulder, elbow, LIMB.arm);
    this.fist.rotation = span(this.plate, elbow, hand, LIMB.forearm);
    this.elbow.position.set(elbow.x, elbow.y);
    this.fist.position.set(hand.x, hand.y);
    return angle;
  }
}

class Leg extends Container {
  private readonly sleeve: Graphics;
  private readonly cuisse: Graphics | null;
  private readonly greave = drawPlate(LIMB.shin, 5.7, 4.4);
  private readonly boot = drawBoot();
  private readonly knee: Graphics;

  constructor(private readonly profile: boolean) {
    super();
    this.sleeve = drawSleeve(LIMB.thigh, profile ? 9.4 : 8.6);
    this.cuisse = profile ? drawPlate(LIMB.thigh * 0.9, 6, 5) : null;
    this.knee = profile ? drawSideKnee() : drawKnee();
    this.addChild(this.sleeve);
    if (this.cuisse) this.addChild(this.cuisse);
    this.addChild(this.boot, this.greave, this.knee);
  }

  /** `toes`: which way they point, -1 or 1. */
  stand(hip: Point, foot: Foot, bend: number, toes: number): void {
    const knee = jointOf(hip, foot, LIMB.thigh, LIMB.shin, bend);
    const thigh = span(this.sleeve, hip, knee, LIMB.thigh);
    if (this.cuisse)
      span(this.cuisse, hip, { x: mix(hip.x, knee.x, 0.9), y: mix(hip.y, knee.y, 0.9) }, LIMB.thigh * 0.9);
    const shin = span(this.greave, knee, foot, LIMB.shin);
    this.boot.position.set(foot.x, foot.y);
    this.boot.scale.x = toes;
    this.boot.rotation = foot.turn ?? 0;
    this.knee.position.set(knee.x, knee.y);
    this.knee.rotation = this.profile ? (thigh + shin) / 2 : 0;
  }
}

/** What both views share: the numbers of a pose, all of them easy to blend. */
interface Numbers {
  y: number;
  lean: number;
  head: number;
  turn: number;
  wind: number;
  lift: number;
  feet: [Required<Foot>, Required<Foot>];
  hands: [Point, Point];
  elbows: [number, number];
  knees: [number, number];
  sword: { x: number; y: number; turn: number; cut: number };
}

const foot = ({ x, y, turn = 0 }: Foot): Required<Foot> => ({ x, y, turn });

function numbersOf(pose: KnightPose, sword: SwordPose): Numbers {
  const { feet, hands, elbows, knees = [0.35, -0.35] } = pose;
  return {
    y: pose.y ?? 0,
    lean: pose.lean ?? 0,
    head: pose.head ?? 0,
    turn: pose.turn ?? 0,
    wind: pose.wind ?? 0,
    lift: pose.lift ?? 0,
    feet: [foot(feet[0]), foot(feet[1])],
    hands: [{ ...hands[0] }, { ...hands[1] }],
    elbows: [...elbows],
    knees: [...knees],
    sword: { x: sword.x, y: sword.y, turn: sword.turn, cut: sword.cut ?? 0 },
  };
}

/** Moves every number of `from` towards `to`, by `k`. */
function blend<T>(from: T, to: T, k: number): T {
  if (typeof from === "number") return (from + ((to as number) - from) * k) as T;
  const out = (Array.isArray(from) ? [] : {}) as Record<string, unknown>;
  for (const key of Object.keys(from as object))
    out[key] = blend((from as Record<string, unknown>)[key], (to as Record<string, unknown>)[key], k);
  return out as T;
}

/** Which piece covers which above the hips, from the front. */
const DEPTH = { behind: -1, back: 0, held: 1, arm: 2, pauldron: 3, fist: 4, head: 5, over: 6, grip: 7 } as const;
/** How the upper arm hangs at rest, and how much of its swing the shoulder plate follows. */
const HANG = 0.46;
const FOLLOW = 0.62;

/** Ms a pose takes to settle in, a stride to catch up, and a turn to the side. */
const SETTLE_MS = 60;
const TURN_MS = 130;

export class KnightBody extends Container {
  private readonly front = new Container();
  private readonly side = new Container();
  /** Everything above the hips leans together; the cape, behind the legs, too. */
  private readonly frontUp = [upper(), upper()] as const;
  private readonly sideUp = [upper(), upper()] as const;

  private readonly cape = new Graphics();
  private readonly arms = [new Arm(), new Arm()] as const;
  private readonly pauldrons = [drawPauldron(), drawPauldron()] as const;
  private readonly legs = [new Leg(false), new Leg(false)] as const;
  private readonly helm = new Graphics();
  private readonly plume = drawPlume();
  private readonly head = new Container();

  private readonly sideCape = new Graphics();
  private readonly sideArms = [new Arm(), new Arm()] as const;
  private readonly sideLegs = [new Leg(true), new Leg(true)] as const;
  private readonly sidePlume = new Graphics();
  private readonly sideHead = new Container();
  private readonly fingers = drawFingers();
  private readonly farPauldron = drawPauldron();
  private readonly nearPauldron = drawPauldron();
  private readonly sideTorso = drawSideTorso();

  private readonly sword = new Graphics();
  private forged = "";
  private layered = "";
  private shownTurn = NaN;

  private pose: KnightPose = STAND;
  private now: Numbers = numbersOf(STAND, STAND.sword!);
  private lastSword: SwordPose = STAND.sword!;
  /** A pose a hobby holds it in. */
  private held: KnightPose | null = null;
  /** Walks on its own while something else moves it. */
  private marching: "walk" | "drag" | null = null;
  private facing = 1;
  private turning = 0;
  private step = 0;
  private clockMs = randomBetween(0, 4000);
  /** Smoothed speed, for the stride and for how the cape blows. */
  private speed = { x: 0, y: 0 };

  constructor() {
    super();
    const [back, up] = this.frontUp;
    this.head.addChild(this.plume, this.helm);
    back.addChild(this.cape);
    up.sortableChildren = true;
    this.head.zIndex = DEPTH.head;
    for (const arm of this.arms) arm.zIndex = DEPTH.arm;
    for (const plate of this.pauldrons) plate.zIndex = DEPTH.pauldron;
    up.addChild(drawTorso(), ...this.arms, ...this.arms.map((arm) => arm.fist), ...this.pauldrons, this.head);
    this.front.addChild(back, ...this.legs, up);

    this.farPauldron.position.set(5, SHOULDER - 1);
    this.nearPauldron.position.set(-1, SHOULDER - 1);
    for (const far of [this.farPauldron, this.sideArms[0], this.sideLegs[0], this.fingers]) far.tint = FAR;
    this.sideHead.addChild(this.sidePlume, drawSideHelm());
    this.side.addChild(this.sideUp[0], ...this.sideLegs, this.sideUp[1]);
    this.addChild(this.front, this.side);
    this.draw();
  }

  /** Which way it looks in profile: -1 or 1. */
  get heading(): number {
    return this.facing;
  }

  /** Takes this pose until it's given another, or none. `snap`: at once. */
  hold(pose: KnightPose | null, facing = this.facing, snap = false): void {
    this.held = pose;
    this.marching = null;
    this.face(facing);
    if (!pose || !snap) return;
    this.take(pose);
    this.now = numbersOf(pose, this.lastSword);
    this.draw();
  }

  /** At a desk: its own hands on the keyboard, `y` high and `x` to each side. */
  typeAt(x: number, y: number): void {
    this.hold(typingAt(x, y));
  }

  /** Steps along with however far it's moved, for as long as it's asked to. */
  march(way: "walk" | "drag" | null): void {
    this.marching = way;
    if (way) this.held = null;
  }

  /** Hides the crest under a hat, and takes the cape off or puts it back on. */
  dress(worn: Accessories): void {
    this.cape.visible = this.sideCape.visible = !worn.capeless;
    this.plume.visible = this.sidePlume.visible = !worn.hat;
  }

  /** The tip of the blade, in the body's own coordinates. */
  tip(): Point {
    return this.toLocal({ x: 0, y: -106 }, this.sword);
  }

  animate(motion: BodyMotion): void {
    const { deltaMs } = motion;
    if (deltaMs <= 0) return;
    this.clockMs += deltaMs;
    const calm = 1 - Math.exp(-deltaMs / 90);
    this.speed.x += (clamp(motion.dx / deltaMs, -2, 2) - this.speed.x) * calm;
    this.speed.y += (clamp(motion.dy / deltaMs, -2, 2) - this.speed.y) * calm;

    const next = this.choose(motion);
    const turned = this.take(next);
    const goal = numbersOf(next, this.lastSword);
    // The breeze never quite stops.
    const breeze = Math.sin(this.clockMs / 900) * 0.05 + Math.sin(this.clockMs / 370) * 0.02;
    if (next.view === "front") goal.wind += breeze;
    // The sword goes from one pose to the next the short way round.
    this.now.sword.turn += TAU * Math.round((goal.sword.turn - this.now.sword.turn) / TAU);
    const striding = next.view === "side" && !this.held;
    const k = turned ? 1 : 1 - Math.exp(-deltaMs / (striding ? 14 : SETTLE_MS));
    this.now = blend(this.now, goal, k);
    // Out of the ground, the whole blade is there at once.
    if (!goal.sword.cut) this.now.sword.cut = 0;
    this.turning = Math.max(0, this.turning - deltaMs / TURN_MS);
    this.draw();
  }

  private choose(motion: BodyMotion): KnightPose {
    if (this.held) return this.held;
    const walking = this.marching !== null || (motion.gait > 0.35 && !motion.airborne);
    if (walking) {
      const pace = Math.abs(this.speed.x);
      const moved = Math.abs(clamp(motion.dx, -40, 40));
      if (moved > 0.01) this.face(Math.sign(motion.dx));
      // Steps follow the distance covered, not the clock, so the feet never skate.
      this.step = (this.step + moved / strideFor(pace).length) % 1;
      return strideAt(this.step, pace, this.marching === "drag");
    }
    if (motion.airborne) {
      return {
        ...TOSSED,
        wind: clamp(this.speed.x, -1, 1),
        lift: clamp(0.3 + this.speed.y * 1.4, 0, 1.5),
      };
    }
    if ((motion.seat ?? 0) > 0.5) return SEATED;
    if (motion.asleep) return { ...DOZING, head: DOZING.head! + Math.sin(this.clockMs / 900) * 0.03 };
    return STAND;
  }

  private face(side: number): void {
    if (!side || Math.sign(side) === this.facing) return;
    this.facing = Math.sign(side);
    this.turning = 1;
  }

  /** Makes `pose` the current one; true if it's seen from another side. */
  private take(pose: KnightPose): boolean {
    const turned = pose.view !== this.pose.view;
    if (turned) this.turning = 1;
    this.pose = pose;
    if (pose.sword) this.lastSword = pose.sword;
    return turned;
  }

  // --- Drawing ------------------------------------------------------------------

  private draw(): void {
    const { now, pose } = this;
    const front = pose.view === "front";
    this.front.visible = front;
    this.side.visible = !front;
    this.forge();
    if (front) this.drawFront(now);
    else this.drawSide(now);
    this.followHead(front);
  }

  /** Seen edge-on for a moment while it turns around. */
  private get narrow(): number {
    return 1 - Math.sin(this.turning * PI) * 0.3;
  }

  /** The sword as this pose needs it, in the right hands and at the right depth. */
  private forge(): void {
    const { sword, view } = this.pose;
    const cut = Math.round(this.now.sword.cut);
    const glow = !!sword?.glow;
    this.sword.visible = !!sword;
    if (this.forged !== `${cut}${glow}`) {
      this.forged = `${cut}${glow}`;
      drawSword(this.sword, cut, glow);
    }
    const { x, y, turn } = this.now.sword;
    this.sword.position.set(x, y);
    this.sword.rotation = turn;

    const layer = `${view}${sword?.layer ?? "held"}`;
    if (layer === this.layered) return;
    this.layered = layer;
    const behind = sword?.layer === "back" || sword?.layer === "behind";
    if (view === "front") {
      const [back, up] = this.frontUp;
      if (behind) back.addChild(this.sword);
      else up.addChild(this.sword);
      this.sword.zIndex = DEPTH[sword?.layer ?? "held"];
      return;
    }
    const [back, up] = this.sideUp;
    const [farArm, nearArm] = this.sideArms;
    back.removeChildren();
    up.removeChildren();
    // On the far shoulder, the blade goes behind the body and the far hand holds it in front of the chest.
    if (behind) {
      back.addChild(this.sideCape, this.sword);
      up.addChild(this.farPauldron, this.sideTorso, farArm, this.fingers);
    } else {
      back.addChild(this.sideCape, farArm, this.farPauldron);
      up.addChild(this.sideTorso, this.sword);
    }
    up.addChild(nearArm, this.nearPauldron, this.sideHead);
  }

  private drawFront(now: Numbers): void {
    for (const part of this.frontUp) settle(part, now);
    [-1, 1].forEach((s, i) => {
      const hip = { x: s * 6, y: HIP + now.y };
      this.legs[i].stand(hip, now.feet[i], now.knees[i], Math.abs(now.turn) > 2 ? Math.sign(now.turn) : s);
      this.raise(i, s, now);
    });
    drawCape(this.cape, now.wind, now.lift);
    // Only redrawn when it looks somewhere else.
    const turn = Math.round(now.turn * 2) / 2;
    if (turn !== this.shownTurn) drawHelm(this.helm, (this.shownTurn = turn));
    this.head.position.set(now.turn * 0.3, NECK);
    this.head.rotation = now.head;
    this.plume.rotation = clamp(-now.wind * 0.08, -0.12, 0.12);
    this.front.scale.x = this.narrow;
  }

  /** One arm from the front, and the plate on its shoulder, which goes where the arm goes. */
  private raise(i: number, s: number, now: Numbers): void {
    const arm = this.arms[i];
    const plate = this.pauldrons[i];
    const angle = arm.reach({ x: s * 15.5, y: -48 }, now.hands[i], now.elbows[i]);
    // Up and out for the left arm is a positive turn, and a negative one for the right.
    const out = Math.atan2(Math.sin(-s * angle - HANG), Math.cos(-s * angle - HANG));
    const turn = clamp(out, -1.2, 2) * FOLLOW;
    plate.rotation = -s * turn;
    plate.position.set(s * (16 + Math.max(0, turn) * 1.5), -49 - Math.max(0, turn) * 1.5);
    arm.fist.zIndex = this.pose.sword?.layer === "over" ? DEPTH.grip : DEPTH.fist;
  }

  private drawSide(now: Numbers): void {
    for (const part of this.sideUp) settle(part, now);
    this.sideLegs[0].stand({ x: 1.5, y: HIP + now.y }, now.feet[0], -1, 1);
    this.sideLegs[1].stand({ x: -1, y: HIP + now.y }, now.feet[1], -1, 1);
    this.sideArms[0].reach({ x: 4, y: SHOULDER }, now.hands[0], now.elbows[0]);
    this.sideArms[1].reach({ x: -1, y: SHOULDER }, now.hands[1], now.elbows[1]);
    this.fingers.position.set(now.hands[0].x, now.hands[0].y);
    drawSideCape(this.sideCape, now.wind, now.lift);
    drawSidePlume(this.sidePlume, clamp(now.wind * 0.8 + now.lift * 0.08, -0.4, 1.1));
    this.sideHead.position.set(1, NECK);
    this.sideHead.rotation = now.head;
    this.side.scale.x = this.facing * this.narrow;
  }

  /** The eyes and whatever it wears go where the helmet goes. */
  private followHead(front: boolean): void {
    const { lean, head, y, turn } = this.now;
    const side = front ? 1 : this.facing;
    const narrow = this.narrow;
    const chin = { x: front ? turn * 0.3 : 1, y: NECK - HIP };
    const at = {
      x: narrow * side * (chin.x * Math.cos(lean) - chin.y * Math.sin(lean)),
      y: HIP + y + chin.x * Math.sin(lean) + chin.y * Math.cos(lean),
    };
    for (const part of this.children) {
      const eyes = part instanceof VisorFace;
      if (!eyes && part.label !== "outfit") continue;
      part.pivot.set(0, NECK);
      part.position.set(at.x, at.y);
      part.rotation = side * (lean + head);
      part.scale.x = narrow;
      if (eyes) part.see(front ? 0 : this.facing, front ? Math.round(turn) : 0);
      const glasses = part.getChildByLabel("glasses");
      if (glasses) {
        glasses.x = front ? turn : this.facing * 14;
        glasses.scale.x = Math.abs(glasses.scale.y) * (front ? 1 : 0.5);
      }
    }
  }
}

/** Leans around the hips. */
function upper(): Container {
  const part = new Container();
  part.pivot.set(0, HIP);
  return part;
}

function settle(part: Container, { y, lean }: Numbers): void {
  part.position.set(0, HIP + y);
  part.rotation = lean;
}
