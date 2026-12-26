/**
 * Xaks's body: a one-armed pirate captain. His cape does half the talking (see
 * xaksCape.ts), and his hand the rest: it stays on the hilt of his saber,
 * reaches for things and draws. When he walks he turns to
 * the side (xaksStroll.ts), and his head goes with it.
 */
import { Container, Graphics, Rectangle } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp } from "../shared/math";
import { Face } from "./Face";
import { SideGlasses } from "./sideGlasses";
import { FOLD } from "./sitting";
import type { BodyMotion } from "./spiderBody";
import { hinge } from "./swayBody";
import { Cape } from "./xaksCape";
import { XaksFace } from "./XaksFace";
import {
  drawBackHair,
  drawFrontHair,
  drawHilt,
  drawLeg,
  drawMarks,
  drawSaber,
  drawScabbard,
  drawSkull,
  drawTiedSleeve,
  drawTorso,
  HIP_Y,
  line,
  XAKS,
} from "./xaksLook";
import { SideHead } from "./xaksProfile";
import { strideOf, Stroll } from "./xaksStroll";

const { skin, skinLine, ink, linen, linenShade } = XAKS;
const ROUND = { join: "round", cap: "round" } as const;
const S = [-1, 1] as const;

const NECK = -53;
const SHOULDER: Point = { x: -13, y: -47.6 };
/** Seen from the side, walking to the right. */
const SIDE_SHOULDER: Point = { x: -1.6, y: -47.4 };
/** Where he holds things up while he walks: in front of him. */
const CARRY: Readonly<Point> = { x: 15, y: -40 };
/** What he holds goes this much further forward then, clear of his face. */
const CARRY_AHEAD = 16;
const UPPER = 11.4;
const FORE = 11.6;
/** Where the saber hangs, and which way. */
const HILT: Point = { x: -12.4, y: -29.4 };
const HILT_TURN = 0.6;
/** Where his hand goes when nobody asks for it: around the grip. */
const REST: Readonly<Point> = { x: -19.4, y: -34.2 };
/** From the hip to the sole. */
const LEG = 24;
const STRIDE = 0.36;
const STEP_HEIGHT = 3.8;
/** How long he takes to turn to the side. */
const TURN_MS = 170;
/** How far his face goes to one side while he turns back to you. */
const GLANCE = 2.7;
/** From the side: where the middle of his head and his eye are. */
const SIDE_HAT = -6;
const SIDE_EYE = 10.2;

/** What his arm, his cape and his will are up to. */
export interface XaksPose {
  /** Where the hand goes. Without one, it rests on the saber. */
  hand?: Point;
  /** The saber is out, turned this much from pointing up, in radians. */
  blade?: number;
  /** How hard the air moves around him: 0 is a calm day, 1 is his will unleashed. */
  will?: number;
  /** Wrapped in his cape: only the collar, the hem and his feet show. */
  cloak?: boolean;
}

/** One arm, drawn from the shoulder to wherever the hand is. */
class Arm extends Container {
  private readonly g = new Graphics();
  readonly saber = drawSaber();
  readonly held = new Container();

  constructor() {
    super();
    this.addChild(this.saber, this.held, this.g);
  }

  /** `bent`: how much longer than it needs to be the arm may look (the elbow points away from you). */
  reach({ x, y }: Point, SHOULDER: Point, bent = 9): void {
    const reach = Math.max(1, Math.hypot(x - SHOULDER.x, y - SHOULDER.y));
    // Anime arms: they get there.
    const stretch = clamp(
      (reach * bent) / (UPPER + FORE),
      reach / (UPPER + FORE - 0.4),
      Math.max(1, reach / (UPPER + FORE - 0.4)),
    );
    const upper = UPPER * stretch;
    const fore = FORE * stretch;
    const along = Math.atan2(y - SHOULDER.y, x - SHOULDER.x);
    const bend = Math.acos(
      clamp((upper * upper + reach * reach - fore * fore) / (2 * upper * Math.max(1, reach)), -1, 1),
    );
    // The elbow points down and out.
    const [a, b] = S.map((s) => ({
      x: SHOULDER.x + Math.cos(along + s * bend) * upper,
      y: SHOULDER.y + Math.sin(along + s * bend) * upper,
    }));
    const elbow = a.y - a.x * 0.4 > b.y - b.x * 0.4 ? a : b;
    const g = this.g.clear();
    const limb = (from: Point, to: Point, width: number, color: number, edge: number): void => {
      for (const [w, c] of [
        [width + 2.4, edge],
        [width, color],
      ])
        g.moveTo(from.x, from.y)
          .lineTo(to.x, to.y)
          .stroke({ width: w, color: c, ...ROUND });
    };
    limb(elbow, { x, y }, 5.4, skin, skinLine);
    limb(SHOULDER, elbow, 8.2, linen, ink);
    // Sewn to the shirt: no line between them.
    g.moveTo(SHOULDER.x + 4.5, SHOULDER.y + 0.5)
      .lineTo(SHOULDER.x, SHOULDER.y)
      .stroke({ width: 7.8, color: linen, ...ROUND });
    // Folds where it bends, and the rolled-up cuff.
    const [ux, uy] = [(elbow.x - SHOULDER.x) / upper, (elbow.y - SHOULDER.y) / upper];
    for (const [k, w] of [
      [0.42, 3.4],
      [0.68, 3.6],
    ]) {
      const m = { x: SHOULDER.x + ux * upper * k, y: SHOULDER.y + uy * upper * k };
      g.moveTo(m.x - uy * w, m.y + ux * w).lineTo(m.x + ux * 1.4 + uy * 0.4, m.y + uy * 1.4 - ux * 0.4);
    }
    g.stroke(line(linenShade, 0.9));
    const cuff = (along: number, wide: number): [number, number] => [
      elbow.x + ux * along - uy * wide,
      elbow.y + uy * along + ux * wide,
    ];
    g.poly([...cuff(2.4, 4.6), ...cuff(2.4, -4.6), ...cuff(-0.8, -5), ...cuff(-0.8, 5)])
      .fill(linen)
      .stroke(line(ink, 1.1));
    // A round little hand, like everybody else's.
    g.circle(x, y, 4.2).fill(skin).stroke(line(skinLine, 1.1));
    this.saber.position.set(x, y);
    this.held.position.set(x, y);
  }
}

export class XaksBody extends Container {
  private readonly cape = new Cape();
  private readonly backHair = hinge(drawBackHair(), 0, -84);
  private readonly legs = [drawLeg(-1), drawLeg(1)] as const;
  private readonly scabbard = drawScabbard();
  private readonly hilt = drawHilt();
  private readonly arm = new Arm();
  private readonly sleeve = drawTiedSleeve();
  /** The arm goes in one of these: at his side, or in front of everything. */
  private readonly middle = new Container();
  private readonly over = new Container();
  private readonly front = new Container();
  private readonly stroll = new Stroll();
  private readonly collars = new Container();
  private readonly head = new Container();
  private readonly marks = drawMarks();
  private readonly frontHair = drawFrontHair();
  private readonly sideHead = new SideHead();

  private pose: XaksPose = {};
  private readonly at: Point = { ...REST };
  private bladeTurn = 0;
  private will = 0;
  private cloak = 0;
  private clockMs = 0;
  private drift = 0;
  private fall = 0;
  private flight = 0;
  private walking = 0;
  private marching = false;
  /** Seen from the side, which way he goes, and how far into turning he is (1 to 0). */
  private sideways = false;
  private heading = 1;
  private turning = 0;
  /** Where he is in his stride, and how fast he goes, in body units per ms. */
  private step = 0;
  private speed = 0;
  /** How far his head is turned: -1 (left) to 1. */
  private glance = 0;

  constructor() {
    super();
    // The face goes on top later on, and his hand on top of that.
    this.sortableChildren = true;
    this.over.zIndex = 1;
    for (const part of [this.scabbard, this.hilt]) {
      part.position.copyFrom(HILT);
      part.rotation = HILT_TURN;
    }
    const { back, shoulder, drape, wrap, collar, highCollar } = this.cape;
    this.front.addChild(
      this.scabbard,
      ...this.legs,
      drawTorso(),
      this.hilt,
      this.middle,
      this.sleeve,
      shoulder,
      drape,
      wrap,
    );
    this.collars.addChild(highCollar, collar);
    this.head.addChild(drawSkull(), this.marks, this.frontHair);
    this.addChild(
      back,
      this.stroll.rear,
      this.backHair,
      this.sideHead.back,
      this.front,
      this.stroll.body,
      this.collars,
      this.head,
      this.sideHead.front,
      this.over,
    );
    this.middle.addChild(this.arm);
    // His locks swing from the top of his head.
    this.frontHair.pivot.y = this.frontHair.y = -98;
    this.place(0, 0, 0);
    // Fixed, or he would jitter against walls as his cape moves.
    this.boundsArea = new Rectangle(-37, -111, 74, 111);
  }

  /** Puts the cape on, or takes it off. */
  setCape(worn: boolean): void {
    this.cape.worn = worn;
  }

  /** Takes a pose; null goes back to resting. `snap` doesn't ease into it. */
  hold(pose: XaksPose | null, snap = false): void {
    if (pose?.blade !== undefined && this.pose.blade === undefined) this.bladeTurn = pose.blade;
    this.pose = pose ?? {};
    if (!snap) return;
    Object.assign(this.at, this.goal);
    this.bladeTurn = this.pose.blade ?? 0;
    this.cloak = Number(this.pose.cloak ?? false);
  }

  /** Walks on his own two feet while a show moves him around. */
  march(on: boolean): void {
    this.marching = on;
  }

  /** Puts something in his hand (nothing takes it away). */
  carry(thing: Container | null): void {
    for (const old of this.arm.held.removeChildren()) old.destroy({ children: true });
    if (thing) this.arm.held.addChild(thing);
  }

  /** Where the hand is, relative to the feet. */
  get hand(): Point {
    return { ...this.at };
  }

  /** At a desk: his only hand on the keyboard, `y` high and `x` to the side. */
  typeAt(x: number, y: number): void {
    this.hold({ hand: { x, y } }, true);
  }

  private get goal(): Point {
    return this.pose.hand ?? REST;
  }

  animate(motion: BodyMotion): void {
    const { deltaMs, dx, dy, airborne, asleep, casting, gait, seat = 0 } = motion;
    if (deltaMs <= 0) return;
    this.clockMs += deltaMs * (asleep ? 0.5 : 1);
    const towards = (from: number, to: number, ms: number): number =>
      from + (to - from) * (1 - Math.exp(-deltaMs / ms));
    this.drift = towards(this.drift, clamp((dx / deltaMs) * 12, -1, 1), 120);
    this.fall = towards(this.fall, clamp((dy / deltaMs) * 3, -0.4, 1), 110);
    this.flight = towards(this.flight, Number(airborne), 150);
    this.walking = towards(this.walking, airborne ? 0 : this.marching ? 1 : gait, 110);
    this.will = towards(this.will, this.pose.will ?? (casting ? 0.35 : 0), 190);
    this.cloak = towards(this.cloak, Number(this.pose.cloak ?? asleep), asleep ? 420 : 140);

    // Steps follow the distance covered, not the clock, so his feet never skate.
    const moved = Math.min(40, Math.abs(dx));
    this.speed = towards(this.speed, moved / deltaMs, 120);
    this.step = (this.step + moved / strideOf(this.speed).length) % 1;
    const strolling =
      !airborne && seat < 0.3 && this.pose.blade === undefined && (this.marching || gait > 0.3) && moved > 0.01;
    this.face(strolling || (this.sideways && this.marching), Math.sign(dx));
    this.turning = Math.max(0, this.turning - deltaMs / TURN_MS);
    this.glance = towards(this.glance, this.sideways ? this.heading : 0, 90);

    const goal = !this.sideways
      ? this.goal
      : this.pose.hand
        ? CARRY
        : Stroll.handAt(this.step, this.speed, this.heading > 0);
    const swift = this.sideways && !this.pose.hand ? 24 : 55;
    this.at.x = towards(this.at.x, goal.x, swift);
    this.at.y = towards(this.at.y, goal.y, swift);
    this.bladeTurn = towards(this.bladeTurn, this.pose.blade ?? this.bladeTurn, 45);
    this.cape.blow({ deltaMs, drift: this.drift, fall: this.fall, flight: this.flight, will: this.will });
    this.place(motion.step ?? 0, motion.lift, seat);
  }

  /** Turns him to the side he's going, or back towards you. */
  private face(sideways: boolean, heading: number): void {
    const around = sideways && heading !== 0 && heading !== this.heading;
    if (sideways === this.sideways && !around) return;
    // From the side everything is drawn walking to the right: his hand stays where it was.
    const mirrored = this.sideways && this.heading < 0;
    this.sideways = sideways;
    if (heading) this.heading = heading;
    if (this.pose.hand && mirrored !== (sideways && this.heading < 0)) this.at.x *= -1;
    this.turning = 1;
  }

  private place(step: number, lift: number, seat: number): void {
    const { clockMs, will, flight, walking, sideways, heading } = this;
    // Seen edge-on for a moment while he turns.
    const narrow = 1 - Math.sin(this.turning * Math.PI) * 0.26;
    this.front.renderable = !sideways;
    this.stroll.rear.renderable = this.stroll.body.renderable = sideways;
    if (sideways) {
      this.cape.back.renderable = false;
      const drawn = this.pose.blade !== undefined;
      this.stroll.pose(this.step, this.speed, this.cape, heading < 0, drawn);
      this.stroll.rear.scale.x = this.stroll.body.scale.x = heading * narrow;
    } else {
      this.cape.paint(this.cloak);
      this.front.scale.x = this.cape.back.scale.x = narrow;
      this.placeLegs(step, lift, seat);
    }
    // Under the cape there's nothing to see.
    this.sleeve.visible = !this.cape.worn;
    this.placeHead(sideways ? this.stroll.bob : 0, walking);
    this.backHair.rotation = -this.drift * 0.1 + Math.sin(clockMs / 900) * 0.012 + Math.sin(clockMs / 70) * 0.02 * will;
    this.backHair.scale.set(1 + will * 0.1 + flight * 0.04, 1 - will * 0.12 - Math.max(0, this.fall) * 0.12);
    this.frontHair.skew.x =
      -this.drift * 0.05 + Math.sin(clockMs / 1000) * 0.008 + Math.sin(clockMs / 84) * 0.022 * will + will * 0.03;
    this.sideHead.shown = sideways;
    this.head.renderable = this.backHair.renderable = !sideways;
    if (sideways) {
      const { back } = this.sideHead;
      back.position.copyFrom(this.backHair.position);
      back.rotation = this.backHair.rotation;
      back.scale.copyFrom(this.backHair.scale);
      this.sideHead.pose(heading, this.frontHair.skew.x);
    }
    this.placeArm();
  }

  private placeLegs(step: number, lift: number, seat: number): void {
    const { clockMs, flight, walking } = this;
    const phase = step * Math.PI * 2;
    this.legs.forEach((leg, i) => {
      const side = i === 0 ? 1 : -1;
      const angle = Math.cos(phase) * STRIDE * side * this.heading * walking;
      const forward = Math.max(0, Math.sin(phase) * side);
      leg.rotation = angle + (i === 0 ? 0.2 : -0.1) * flight + Math.sin(clockMs / 300 + i * 1.8) * 0.06 * flight;
      const idle = Math.sin(clockMs / 520 + i * 2.2) * 0.07;
      leg.rotation += (side * FOLD.turn + idle - leg.rotation) * seat;
      leg.scale.y = 1 - (1 - FOLD.length) * seat;
      // A planted foot stays on the floor while the body goes up and down.
      leg.y = HIP_Y + (lift + LEG * (1 - Math.cos(angle)) - forward * STEP_HEIGHT) * walking;
    });
  }

  /** His head, his face and whatever he wears go together, and look where he's going. */
  private placeHead(y: number, walking: number): void {
    const { glance } = this;
    const nod = glance * walking * 0.03;
    this.collars.position.set(glance * 1.2, y);
    this.collars.scale.x = 1 - Math.abs(glance) * 0.1;
    this.backHair.x = -glance * 1.8;
    this.backHair.y = this.backHair.pivot.y + y;
    this.marks.x = glance * GLANCE;
    this.frontHair.x = glance * 0.7;
    const { sideways, heading } = this;
    const heads: readonly Container[] = [this.head, this.sideHead.front];
    for (const part of this.children) {
      const face = part instanceof Face;
      if (part instanceof XaksFace) part.see(sideways ? heading : 0);
      if (!heads.includes(part) && !face && part.label !== "outfit") continue;
      part.pivot.set(0, NECK);
      part.position.set(face && !sideways ? glance * GLANCE : 0, NECK + y);
      part.rotation = nod;
      const glasses = part.getChildByLabel("glasses");
      if (glasses) {
        glasses.x = glance * GLANCE;
        glasses.visible = !sideways;
      }
      const side = part.getChildByLabel("side-glasses");
      if (side instanceof SideGlasses) {
        side.x = heading * SIDE_EYE;
        side.see(sideways ? heading : 0);
      }
      const hat = part.getChildByLabel("hat");
      if (hat) {
        hat.x = sideways ? heading * SIDE_HAT : 0;
        // The peak of a cap goes first.
        hat.scale.x = Math.abs(hat.scale.y) * (sideways ? heading : 1);
      }
    }
  }

  private placeArm(): void {
    const { hand, blade } = this.pose;
    const wrapped = this.cape.worn && this.cloak > 0.55 && !this.sideways;
    const away = !this.sideways && Math.hypot(this.at.x - REST.x, this.at.y - REST.y) > 9;
    const { nearArm, farArm } = this.stroll;
    const layer = this.sideways ? (this.heading > 0 ? nearArm : farArm) : hand || away ? this.over : this.middle;
    if (this.arm.parent !== layer) layer.addChild(this.arm);
    this.arm.visible = !wrapped;
    this.arm.saber.visible = blade !== undefined;
    this.arm.saber.rotation = this.bladeTurn;
    this.hilt.visible = blade === undefined && !wrapped;
    // He breathes, and so does the arm at his side.
    const breath = hand || this.sideways ? 0 : Math.sin(this.clockMs / 900) * 0.3;
    const at = { x: this.at.x, y: this.at.y + breath };
    this.arm.reach(at, this.sideways ? SIDE_SHOULDER : SHOULDER, hand || this.sideways ? 9 : 1.1);
    if (this.sideways && hand) this.arm.held.x += CARRY_AHEAD;
  }
}
