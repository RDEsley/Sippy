/**
 * Remi's body. Standing, he faces you; to go anywhere he turns to the side,
 * arms first, and drags the leg that isn't really his. From the right you
 * only see his dark half, and from the left the striped one. The hobbies and
 * the ultimate (zombiePlay.ts) hold him in poses of their own, and can bury him.
 */
import { Container, Graphics } from "pixi.js";

import type { Accessories, Point } from "../shared/bridge";
import { clamp, lerp, randomBetween } from "../shared/math";
import { Face, type FaceLayout, type IrisTones } from "./Face";
import { FOLD } from "./sitting";
import type { BodyMotion } from "./spiderBody";
import {
  BONE_LENGTH,
  drawForearm,
  drawHead,
  drawLeg,
  drawLooseArm,
  drawMane,
  drawSideHead,
  drawSideLook,
  drawSideTie,
  drawSideTorso,
  drawSleeve,
  drawStump,
  drawTorso,
  drawTuft,
  FRIENDS,
  HIP,
  NECK,
  REMI,
  SHOULDER,
  SideArm,
  SideLeg,
  SLEEVE,
  type ZombieColors,
} from "./zombieArt";

const GREEN: IrisTones = {
  bands: [0x1f7a4a, 0x38a866, 0x63cc84, 0xb4f0b0],
  rays: 0x1c5c38,
  shade: 0x0e2a1c,
  halo: 0x1c6a40,
  pupil: 0x0b1f16,
  edge: 0x10402a,
};
const PINK: IrisTones = {
  bands: [0xa8305f, 0xd4568a, 0xee86ae, 0xffc4d8],
  rays: 0x7a2048,
  shade: 0x3a0f22,
  halo: 0x8a2450,
  pupil: 0x240a17,
  edge: 0x4a1430,
};

const faceFor = (c: ZombieColors): FaceLayout => ({
  eyesY: -73.4,
  eyeSpacing: 12,
  eyeScale: 1.03,
  mouthY: -60.4,
  mouthScale: 0.55,
  cheekX: 16,
  cheekY: -64.6,
  cheekScale: 0.58,
  skin: c.skin,
  iris: 0x3fae6a,
  irises: [GREEN, PINK],
  delicate: true,
  boyish: true,
  brow: { fill: c.dark, line: c.darkLine },
});
export const ZOMBIE_FACE = faceFor(REMI);

/** An arm from the front: how far out it goes, and how much more the forearm does. */
export interface ArmPose {
  out: number;
  bend: number;
  /** In front of the head. */
  over?: boolean;
  /** It fell off. */
  off?: boolean;
}
export interface FrontPose {
  view: "front";
  arms: readonly [ArmPose, ArmPose];
  /** How far each leg turns out from under him, and how short it looks pointing at you. */
  legs?: readonly [Leg, Leg];
  lean?: number;
  head?: number;
  y?: number;
}
interface Leg {
  turn: number;
  fold: number;
}

/** A leg in profile: hip, knee and foot. */
type Angles = readonly [hip: number, knee: number, foot: number];
export interface SidePose {
  view: "side";
  good: Angles;
  /** The bare one. */
  dragged: Angles;
  lean: number;
  head: number;
  /** Near and far. */
  arms: readonly [{ raise: number; fore: number }, { raise: number; fore: number }];
}
export type ZombiePose = FrontPose | SidePose;

const PI = Math.PI;
const LEGS: readonly [Leg, Leg] = [
  { turn: 0, fold: 1 },
  { turn: 0, fold: 1 },
];
const both = (out: number, bend = 0, over = false): readonly [ArmPose, ArmPose] => [
  { out, bend, over },
  { out, bend, over },
];

export const STAND: FrontPose = { view: "front", arms: both(0.32) };
/** Hands dangling, chin down. He sleeps wherever he stops. */
const ASLEEP: FrontPose = { view: "front", arms: both(0.16), lean: 0.05, head: 0.15, y: 1 };
const SEATED: FrontPose = {
  view: "front",
  arms: both(0.42, -0.5),
  legs: [
    { turn: FOLD.turn, fold: FOLD.length },
    { turn: -FOLD.turn, fold: FOLD.length },
  ],
};

/** One stride, from the good foot landing to the bare one catching up. The arms lead the way. */
const STRIDE: readonly { at: number; pose: SidePose }[] = [
  step(0, [0.5, 0.12, 0], [-0.3, -0.45, 0.25], 0.09, 0, 0),
  step(0.3, [0.16, 0.02, 0], [-0.68, -0.95, 0.62], 0.2, 0.07, 1),
  step(0.55, [-0.1, -0.12, 0], [-0.42, -0.75, 0.5], 0.17, 0.04, 0),
  step(0.75, [-0.2, -0.28, 0], [0, -0.1, 0], 0.07, -0.03, 1),
];
function step(at: number, good: Angles, dragged: Angles, lean: number, head: number, beat: number) {
  const arms = [
    { raise: 1.42 + beat * 0.1, fore: 1.5 + beat * 0.12 },
    { raise: 1.6 - beat * 0.1, fore: 1.72 - beat * 0.1 },
  ] as const;
  return { at, pose: { view: "side", good, dragged, lean, head, arms } satisfies SidePose };
}
/** How far he gets with each stride. More than his legs reach: he shuffles. */
const STRIDE_LENGTH = 34;

export function strideAt(phase: number): SidePose {
  const p = ((phase % 1) + 1) % 1;
  let i = STRIDE.length - 1;
  while (STRIDE[i].at > p) i--;
  const next = STRIDE[(i + 1) % STRIDE.length];
  const until = next.at || 1;
  return mix(STRIDE[i].pose, next.pose, (p - STRIDE[i].at) / (until - STRIDE[i].at));
}

/** Everything about a pose that's a number goes from `from` to `to`; the rest is already `to`'s. */
function mix<T>(from: T, to: T, t: number): T {
  if (typeof to === "number") return lerp(typeof from === "number" ? from : to, to, t) as T;
  if (typeof to !== "object" || to === null) return to;
  const [a, b] = [(from ?? {}) as Record<string, unknown>, to as Record<string, unknown>];
  const out = (Array.isArray(to) ? [] : {}) as Record<string, unknown>;
  for (const key of Object.keys(b)) out[key] = mix(a[key], b[key], t);
  return out as T;
}
const complete = (pose: FrontPose): Required<FrontPose> => ({ legs: LEGS, lean: 0, head: 0, y: 0, ...pose });

/** Turns an arm so that its hand gets to `hand`, elbow out. */
export function reachFor(side: -1 | 1, hand: Point): ArmPose {
  const [x, y] = [hand.x * side - SHOULDER.x, hand.y - SHOULDER.y];
  const palm = 12;
  const length = clamp(Math.hypot(x, y), Math.abs(SLEEVE - palm) + 0.1, SLEEVE + palm - 0.1);
  const at = (a: number, b: number, c: number): number =>
    Math.acos(clamp((a * a + b * b - c * c) / (2 * a * b), -1, 1));
  const out = Math.atan2(x, y) + at(SLEEVE, length, palm);
  return { out, bend: at(SLEEVE, palm, length) - PI, over: true };
}

/** An arm bent this much folds over its own sleeve. */
const FOLDED = 1.6;

class FrontArm extends Container {
  readonly forearm = new Container();
  private readonly sleeve: Graphics;
  private readonly bone: Graphics;
  private readonly stump = drawStump();

  constructor(
    c: ZombieColors,
    private readonly side: -1 | 1,
  ) {
    super();
    this.position.set(side * SHOULDER.x, SHOULDER.y);
    this.sleeve = drawSleeve(c, side);
    this.bone = drawForearm(c, side > 0);
    this.forearm.y = SLEEVE;
    this.forearm.addChild(this.bone, this.stump);
    this.addChild(this.forearm, this.sleeve);
  }

  pose({ out, bend }: ArmPose, off: boolean, folded: boolean): void {
    this.rotation = -this.side * out;
    this.forearm.rotation = -this.side * bend;
    this.bone.visible = !off;
    this.stump.visible = off;
    this.setChildIndex(this.forearm, folded ? 1 : 0);
  }
}

/** What turns together above the hips. */
function upper(): Container {
  const part = new Container();
  part.pivot.set(0, HIP);
  return part;
}

class SideView extends Container {
  private readonly up = upper();
  private readonly head = new Container();
  private readonly look = new Graphics();
  private readonly tie: Graphics;
  private readonly arms: readonly [SideArm, SideArm];
  private readonly good: SideLeg;
  private readonly dragged: SideLeg;
  private shown = "";
  readonly tuft: Graphics;

  /** `bright`: seen from his striped half, with the bare leg on this side. */
  constructor(
    private readonly colors: ZombieColors,
    private readonly bright: boolean,
  ) {
    super();
    this.good = new SideLeg(colors, false);
    this.dragged = new SideLeg(colors, true);
    const legs = bright ? [this.good, this.dragged] : [this.dragged, this.good];
    legs[0].tint = 0xdcdce6;
    legs[0].x = 1;
    legs[1].x = -1;
    this.arms = [new SideArm(colors, bright), new SideArm(colors, !bright)];
    this.tie = drawSideTie(colors);
    this.tie.position.set(6, -49);
    const { head, tuft } = drawSideHead(colors, bright);
    this.tuft = tuft;
    this.head.pivot.set(0, NECK - 1);
    this.head.position.set(1, NECK - 1);
    this.head.addChild(head, this.look);
    this.up.addChild(this.arms[1], drawSideTorso(colors), this.tie, this.head, this.arms[0]);
    this.addChild(...legs, this.up);
  }

  /** Returns how low the hips are and how the head is turned. */
  pose({ good, dragged, lean, head, arms }: SidePose): { y: number; lean: number; head: number } {
    // The leg that reaches lower is the one he's standing on.
    const reach = ([hip, knee]: Angles): number => (Math.cos(hip) + Math.cos(knee)) * BONE_LENGTH;
    const y = BONE_LENGTH * 2 - Math.max(reach(good), reach(dragged));
    this.good.pose(...good);
    this.dragged.pose(...dragged);
    this.good.y = this.dragged.y = y;
    this.up.position.set(0, HIP + y);
    this.up.rotation = lean;
    this.tie.rotation = -lean - 0.12;
    const turn = head - lean * 0.55;
    this.head.rotation = turn;
    this.arms.forEach((arm, i) => arm.pose(arms[i].raise, arms[i].fore, 0.35));
    return { y, lean, head: turn };
  }

  feel(face: Face | null, shut: boolean): void {
    const expression = face?.expression ?? { eyes: "half", mouth: "flat", brows: "none" };
    const key = JSON.stringify(expression) + shut;
    if (key === this.shown) return;
    this.shown = key;
    drawSideLook(this.look, this.colors, this.bright, expression, shut);
  }
}

/** Ms a pose takes to settle in, and a turn to the side. */
const SETTLE_MS = 80;
const TURN_MS = 150;
const BLINK_MS = 150;

/** Something he's holding: against his chest, or in one of his hands. */
export type Grip = "chest" | "left" | "right";

export class ZombieBody extends Container {
  private readonly front = new Container();
  /** His arms when they're in front of his face, which the pet adds later on. */
  private readonly over = new Container();
  private readonly up = upper();
  private readonly upOver = upper();
  private readonly head = new Container();
  private readonly mane = new Container();
  private readonly tuft: Graphics;
  private readonly arms: readonly [FrontArm, FrontArm];
  private readonly legs: readonly [Graphics, Graphics];
  private readonly right: SideView;
  private readonly left: SideView;
  /** What's below the floor doesn't show. */
  private readonly ground = new Graphics().rect(-120, -260, 240, 260).fill(0xffffff);

  private pose: ZombiePose = STAND;
  private now = complete(STAND);
  private nowSide: SidePose = STRIDE[0].pose;
  private held: ZombiePose | null = null;
  private item: Container | null = null;
  private grip: Grip = "chest";
  private depth = 0;
  private facing = 1;
  private turning = 0;
  private step = 0;
  private marching = false;
  private clockMs = randomBetween(0, 4000);
  private blinkInMs = randomBetween(2000, 5000);
  private speed = { x: 0, y: 0 };

  constructor(readonly colors: ZombieColors = REMI) {
    super();
    // The face goes on top later on, and his hands on top of that.
    this.sortableChildren = true;
    this.over.zIndex = 1;
    this.tuft = drawTuft(colors);
    const head = drawHead(colors);
    head.addChildAt(this.tuft, 1);
    for (const [part, view] of [
      [this.head, head],
      [this.mane, drawMane(colors)],
    ] as const) {
      part.pivot.set(0, NECK);
      part.position.set(0, NECK);
      part.addChild(view);
    }
    this.arms = [new FrontArm(colors, -1), new FrontArm(colors, 1)];
    this.legs = [drawLeg(colors, -1), drawLeg(colors, 1)];
    this.legs.forEach((leg, i) => leg.position.set(i ? 5 : -5, HIP));
    this.up.addChild(this.mane, drawTorso(colors), ...this.arms, this.head);
    this.front.addChild(...this.legs, this.up);
    this.over.addChild(this.upOver);
    this.right = new SideView(colors, false);
    this.left = new SideView(colors, true);
    this.addChild(this.front, this.right, this.left, this.over);
    this.draw();
  }

  /** Which way he looks in profile: -1 or 1. */
  get heading(): number {
    return this.facing;
  }

  /** Takes this pose until he's given another, or none. `snap`: at once. */
  hold(pose: ZombiePose | null, snap = false): void {
    this.held = pose;
    this.marching = false;
    if (!pose || !snap) return;
    this.pose = pose;
    if (pose.view === "front") this.now = complete(pose);
    else this.nowSide = pose;
    this.draw();
  }

  /** Walks along with however far something else moves him. */
  march(): void {
    this.held = null;
    this.marching = true;
  }

  /** At a desk: his own hands on the keyboard, `y` high and `x` to each side. */
  typeAt(x: number, y: number): void {
    this.hold({ ...SEATED, arms: [reachFor(-1, { x: -x, y }), reachFor(1, { x, y })] });
  }

  /** Puts something in his hands, in place of whatever was there (`null`: nothing). */
  give(item: Container | null, grip: Grip = "chest"): void {
    this.item?.destroy({ children: true });
    this.item = item;
    this.grip = grip;
    this.stack();
  }

  /** How deep in the ground he is, in his own units. */
  bury(depth: number): void {
    this.depth = Math.max(0, depth);
    if (this.depth > 0 && !this.mask) {
      this.addChild(this.ground);
      this.mask = this.ground;
    } else if (!this.depth && this.mask) {
      this.mask = null;
      this.removeChild(this.ground);
    }
    this.draw();
  }

  /** A hat flattens the hair that stands up. */
  dress(worn: Accessories): void {
    this.tuft.visible = this.left.tuft.visible = this.right.tuft.visible = !worn.hat;
  }

  override destroy(options?: Parameters<Container["destroy"]>[0]): void {
    if (!this.ground.parent) this.ground.destroy();
    super.destroy(options);
  }

  animate(motion: BodyMotion): void {
    const { deltaMs } = motion;
    if (deltaMs <= 0) return;
    this.clockMs += deltaMs;
    this.blinkInMs -= deltaMs;
    if (this.blinkInMs < -BLINK_MS) this.blinkInMs = randomBetween(2500, 6000);
    const calm = 1 - Math.exp(-deltaMs / 90);
    this.speed.x += (clamp(motion.dx / deltaMs, -2, 2) - this.speed.x) * calm;
    this.speed.y += (clamp(motion.dy / deltaMs, -2, 2) - this.speed.y) * calm;

    const next = this.choose(motion);
    const turned = next.view !== this.pose.view;
    if (turned) this.turning = 1;
    this.pose = next;
    const k = 1 - Math.exp(-deltaMs / SETTLE_MS);
    if (next.view === "front") this.now = mix(turned ? complete(next) : this.now, complete(next), k);
    else this.nowSide = mix(this.nowSide, next, turned ? 1 : 1 - Math.exp(-deltaMs / 40));
    this.turning = Math.max(0, this.turning - deltaMs / TURN_MS);
    this.draw();
  }

  private choose(motion: BodyMotion): ZombiePose {
    if (this.held) return this.held;
    if (this.marching || (motion.gait > 0.35 && !motion.airborne)) {
      const moved = clamp(motion.dx, -40, 40);
      if (Math.abs(moved) > 0.01) this.face(Math.sign(moved));
      this.step = (this.step + Math.abs(moved) / STRIDE_LENGTH) % 1;
      return strideAt(this.step);
    }
    const slow = Math.sin(this.clockMs / 1100);
    if (motion.airborne) {
      // Limp as a rag doll: the arms go wherever the wind takes them.
      const flap = Math.sin(this.clockMs / 90) * 0.12;
      const fall = clamp(this.speed.y * 0.9, -0.5, 1);
      const drift = clamp(this.speed.x * 0.3, -0.3, 0.3);
      const out = 1.5 + fall * 0.8;
      const swing = Math.sin(this.clockMs / 210) * 0.12;
      return {
        view: "front",
        arms: [
          { out: out + flap - drift, bend: 0.25, over: true },
          { out: out - flap + drift, bend: 0.25, over: true },
        ],
        legs: [
          { turn: 0.16 + drift + swing, fold: 1 },
          { turn: -0.2 + drift + swing, fold: 1 },
        ],
        head: -drift * 0.4,
      };
    }
    if ((motion.seat ?? 0) > 0.5) return { ...SEATED, head: slow * 0.03 };
    if (motion.asleep) return { ...ASLEEP, head: ASLEEP.head! + slow * 0.03 };
    const arms = [
      { out: 0.32 + slow * 0.03, bend: slow * 0.05 },
      { out: 0.32 - slow * 0.03, bend: -slow * 0.05 },
    ] as const;
    return { ...STAND, arms, head: Math.sin(this.clockMs / 1700) * 0.035 };
  }

  private face(side: number): void {
    if (side === this.facing) return;
    this.facing = side;
    this.turning = 1;
  }

  // --- Drawing ------------------------------------------------------------------

  private draw(): void {
    const front = this.pose.view === "front";
    const narrow = 1 - Math.sin(this.turning * PI) * 0.35;
    const side = this.facing > 0 ? this.right : this.left;
    this.front.visible = this.over.visible = front;
    this.right.visible = !front && this.facing > 0;
    this.left.visible = !front && this.facing < 0;
    for (const part of [this.front, this.over, side]) {
      part.scale.x = narrow * (part === side ? this.facing : 1);
      part.y = this.depth;
    }
    if (front) {
      this.drawFront(this.now);
      this.follow(this.now, { x: 0, y: NECK }, narrow, true);
    } else {
      const at = side.pose(this.nowSide);
      side.feel(this.children.find((part) => part instanceof Face) ?? null, this.blinkInMs < 0);
      this.follow(at, { x: 1, y: NECK - 1 }, narrow, false);
    }
  }

  private drawFront({ arms, legs, lean, head, y }: Required<FrontPose>): void {
    for (const part of [this.up, this.upOver]) {
      part.position.set(0, HIP + y);
      part.rotation = lean;
    }
    this.head.rotation = this.mane.rotation = head;
    this.legs.forEach((leg, i) => {
      leg.rotation = legs[i].turn;
      // Lower hips bend the knees, and the feet stay on the floor.
      leg.y = HIP + y;
      leg.scale.y = legs[i].fold * (1 + y / HIP);
    });
    this.arms.forEach((arm, i) => arm.pose(arms[i], !!arms[i].off, Math.abs(arms[i].bend) > FOLDED));
    this.stack();
  }

  /** What goes over what: his arms behind the head or in front of it, and what's in his hands under them. */
  private stack(): void {
    const { arms } = this.now;
    const order = this.up.getChildIndex(this.head);
    this.arms.forEach((arm, i) => {
      const home = arms[i].over ? this.upOver : this.up;
      if (arm.parent === home) return;
      if (home === this.up) this.up.addChildAt(arm, Math.min(order, this.up.children.length));
      else home.addChild(arm);
    });
    const { item } = this;
    if (!item) return;
    if (this.grip === "chest") {
      if (this.upOver.children[0] !== item) this.upOver.addChildAt(item, 0);
      return;
    }
    const { forearm } = this.arms[this.grip === "left" ? 0 : 1];
    if (item.parent !== forearm) forearm.addChildAt(item, 0);
  }

  /** The eyes and whatever he wears go where his head goes. */
  private follow(
    { lean, head, y }: { lean: number; head: number; y: number },
    neck: Point,
    narrow: number,
    front: boolean,
  ): void {
    const side = front ? 1 : this.facing;
    const up = neck.y - HIP;
    const x = narrow * side * (neck.x * Math.cos(lean) - up * Math.sin(lean));
    const height = HIP + y + this.depth + neck.x * Math.sin(lean) + up * Math.cos(lean);
    for (const part of this.children) {
      const eyes = part instanceof Face;
      if (!eyes && part.label !== "outfit") continue;
      part.pivot.set(0, neck.y);
      part.position.set(x, height);
      part.rotation = side * (lean + head);
      part.scale.x = narrow;
      if (eyes) part.renderable = front;
      const glasses = part.getChildByLabel("glasses");
      if (glasses) {
        glasses.x = front ? 0 : this.facing * 15;
        glasses.scale.x = Math.abs(glasses.scale.y) * (front ? 1 : 0.5);
      }
    }
  }
}

/** One of the gang, with a face of its own. Move it with `body.animate`. */
export function zombieFriend(index: number): { body: ZombieBody; face: Face } {
  const colors = FRIENDS[index % FRIENDS.length];
  const body = new ZombieBody(colors);
  const face = new Face(faceFor(colors));
  body.addChild(face);
  return { body, face };
}

/** The arm he's putting back, in his other hand, stump up. */
export function armInHand(): Container {
  const arm = drawLooseArm();
  arm.position.set(-1, 18);
  arm.rotation = PI - 0.5;
  return arm;
}
