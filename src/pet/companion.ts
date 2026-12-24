/**
 * The cat that lives in Kaboo's hat, once it decides to come along: it trots
 * after her along the floor for a few minutes, sits down when she stops, washes
 * a paw, naps, and then goes back to the hat.
 */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp, pick, randomBetween } from "../shared/math";
import type { Effects } from "./Effects";
import type { PetHandle } from "./hobbies";
import { easeIn } from "./showKit";
import { sounds } from "./sounds";

const FUR = 0x3a3146;
const SHADE = 0x2c2437;
const INK = 0x1d1626;
const LINE = { width: 2.4, color: INK, join: "round", cap: "round" } as const;

type Eyes = "open" | "closed";

/** Its head, a little to one side. The middle is at (0, 0). */
function catHead(): { view: Container; eyes(kind: Eyes): void } {
  const view = new Container();
  const open = new Graphics();
  const shut = new Graphics();
  const skull = new Graphics()
    .poly([-12.5, -4, -11, -18.5, -2.5, -10.5])
    .poly([13, -4, 12.5, -18.5, 3.5, -10.5])
    .fill(FUR)
    .stroke(LINE)
    .poly([-10, -8, -9.6, -14.4, -5.2, -10])
    .poly([10.8, -8, 11, -14.4, 6.2, -10])
    .fill(0xd96a86)
    .ellipse(0, 0, 14.5, 11.8)
    .fill(FUR)
    .stroke(LINE)
    // A soft light on top of the head, and the mark it says it was born with.
    .ellipse(-4, -7, 6, 2.4)
    .fill({ color: 0xffffff, alpha: 0.1 })
    .poly([1.4, -10.4, 3, -7.6, 6, -7.2, 3.8, -5.2, 4.4, -2.4, 1.4, -3.9, -1.6, -2.4, -1, -5.2, -3.2, -7.2, -0.2, -7.6])
    .fill(0xffc14d);
  for (const x of [-4.8, 7.4]) {
    open
      .ellipse(x, 2, 3.4, 4)
      .fill(0xffd84d)
      .ellipse(x + 0.4, 2.1, 1.7, 3.4)
      .fill(INK)
      .circle(x - 0.8, 0.4, 1)
      .fill(0xffffff);
    shut
      .moveTo(x - 3.2, 2)
      .quadraticCurveTo(x, 4.8, x + 3.2, 2)
      .stroke({ width: 1.8, color: 0xffd84d, cap: "round" });
  }
  const muzzle = new Graphics()
    .poly([0.2, 4.6, 3, 4.6, 1.6, 6.2])
    .fill(0xff9db0)
    .moveTo(-1.6, 7.2)
    .quadraticCurveTo(0.2, 9, 1.6, 6.6)
    .quadraticCurveTo(3, 9, 4.8, 7.2)
    .stroke({ width: 1.4, color: 0xf6dbe4, cap: "round" });
  view.addChild(skull, open, shut, muzzle);
  shut.visible = false;
  return {
    view,
    eyes: (kind) => {
      open.visible = kind === "open";
      shut.visible = kind === "closed";
    },
  };
}

/** Small bat wing, folded; hinged at (0, 0). */
const foldedWing = (): Graphics =>
  new Graphics()
    .moveTo(0, 0)
    .bezierCurveTo(-4, -10, -14, -15, -23, -11)
    .quadraticCurveTo(-19, -7, -20, -3)
    .quadraticCurveTo(-14, -4, -12, 1)
    .quadraticCurveTo(-6, -2, 0, 3)
    .closePath()
    .fill(0xb3364a)
    .stroke(LINE);

const collar = (g: Graphics, x: number, y: number, tilt: number): Graphics =>
  g
    .moveTo(x - 6, y - tilt)
    .quadraticCurveTo(x, y + 3.4, x + 6, y + tilt)
    .stroke({ width: 4, color: 0xd8344a, cap: "round" })
    .circle(x + 2, y + 4.6, 2.9)
    .fill(0xffc94d)
    .stroke({ width: 1.4, color: INK });

export type CatPose = "walk" | "sit" | "wash" | "nap";

/** The cat seen from the side, facing right, with its paws on (0, 0). */
export class Cat extends Container {
  private readonly head = catHead();
  private readonly tail = new Graphics();
  private readonly standing = new Container();
  private readonly sitting = new Container();
  private readonly napping = new Container();
  private readonly legs: Graphics[] = [];
  private readonly torso = new Container();
  private readonly paw = new Graphics();
  private readonly wings = [foldedWing(), foldedWing(), foldedWing()];
  private shown: CatPose = "sit";
  private stride = 0;
  /** From 1 to 0 after a change of pose: a small squash hides the cut. */
  private settle = 0;

  constructor() {
    super();
    // On all fours: the far legs, the body, the near legs.
    [
      [-10, SHADE],
      [12, SHADE],
      [-14, FUR],
      [8, FUR],
    ].forEach(([x, color]) => {
      const leg = new Graphics()
        .roundRect(-3.4, -3, 6.8, 15, 3.2)
        .fill(color)
        .stroke(LINE)
        .ellipse(1.2, 11, 4.4, 2.8)
        .fill(color)
        .stroke(LINE);
      leg.position.set(x, -13);
      this.legs.push(leg);
    });
    const barrel = new Graphics()
      .moveTo(-18, -20)
      .bezierCurveTo(-20, -30, -4, -28, 6, -28)
      .bezierCurveTo(18, -29, 20, -20, 15, -14)
      .bezierCurveTo(8, -9, -10, -9, -16, -13)
      .closePath()
      .fill(FUR)
      .stroke(LINE);
    this.wings[0].position.set(3, -26);
    this.torso.addChild(barrel, this.wings[0]);
    this.standing.addChild(this.legs[0], this.legs[1], this.torso, this.legs[2], this.legs[3]);
    collar(barrel, 14, -23, 1);

    // Sitting: a drop, a haunch and two front paws.
    this.sitting.addChild(
      new Graphics()
        .moveTo(-14, -2)
        .bezierCurveTo(-20, -16, -8, -34, 5, -33)
        .bezierCurveTo(15, -32, 13, -12, 12, -2)
        .quadraticCurveTo(-1, 1, -14, -2)
        .fill(FUR)
        .stroke(LINE)
        .roundRect(3, -17, 7, 17, 3.4)
        .fill(FUR)
        .stroke(LINE)
        .ellipse(-7, -7, 9, 7.6)
        .fill(FUR)
        .stroke(LINE)
        .ellipse(-1, -1.6, 6, 2.8)
        .fill(FUR)
        .stroke(LINE),
      this.wings[1],
      this.paw,
    );
    this.wings[1].position.set(-5, -24);
    collar(this.sitting.children[0] as Graphics, 5, -29, 1);
    // Asleep: a loaf with the tail around it.
    this.napping.addChild(
      new Graphics()
        .moveTo(-22, -3)
        .bezierCurveTo(-26, -20, -8, -23, 4, -20)
        .bezierCurveTo(18, -18, 21, -8, 18, -2)
        .quadraticCurveTo(-2, 1, -22, -3)
        .fill(FUR)
        .stroke(LINE),
      this.wings[2],
    );
    this.wings[2].position.set(-3, -18);
    this.addChild(this.tail, this.standing, this.sitting, this.napping, this.head.view);
    this.animate(0, "sit", 0);
    this.settle = 0;
  }

  /** `speed` in px per ms, for the step. */
  animate(ms: number, pose: CatPose, speed: number, deltaMs = 0): void {
    const low = pose === "wash" ? "sit" : pose;
    if (low !== (this.shown === "wash" ? "sit" : this.shown)) this.settle = 1;
    this.shown = pose;
    this.settle = Math.max(0, this.settle - deltaMs / 220);
    const squash = Math.sin(this.settle * Math.PI) * 0.16;
    this.standing.scale.y = this.sitting.scale.y = this.napping.scale.y = 1 - squash;
    this.standing.visible = low === "walk";
    this.sitting.visible = low === "sit";
    this.napping.visible = low === "nap";
    this.stride += deltaMs * Math.min(0.02, 0.006 + speed * 0.055);
    const breath = Math.sin(ms / 620);
    const head = this.head.view;
    const blink = ms % 4300 < 130;
    head.rotation = 0;
    let tail: readonly [Point, Point, Point, Point];
    if (low === "walk") {
      // A trot: legs go in diagonal pairs.
      const s = this.stride;
      [0, Math.PI, Math.PI, 0].forEach((phase, i) => {
        const swing = Math.sin(s + phase);
        this.legs[i].rotation = -swing * 0.5;
        this.legs[i].y = -13 - Math.max(0, Math.cos(s + phase)) * 2.6;
      });
      this.torso.y = Math.sin(s * 2) * 0.9;
      head.position.set(21 + Math.sin(s * 2 + 0.6) * 0.6, -32 + Math.sin(s * 2 + 0.8) * 1.1);
      this.wings[0].rotation = Math.sin(s * 2) * 0.1;
      const w = Math.sin(ms / 300) * 4;
      tail = [
        { x: -17, y: -21 },
        { x: -27, y: -23 },
        { x: -31 - w * 0.4, y: -36 },
        { x: -25 + w, y: -45 },
      ];
      this.head.eyes(blink ? "closed" : "open");
    } else if (low === "sit") {
      const wash = pose === "wash";
      const lick = Math.sin(ms / 130);
      head.position.set(8 + (wash ? 1 : 0), -41 + breath * 0.5 + (wash ? 3 + lick * 1.3 : 0));
      head.rotation = wash ? 0.2 : 0;
      this.paw.clear();
      if (wash) {
        const to = { x: 14, y: -30 + lick * 2 };
        for (const [width, color] of [
          [9.6, INK],
          [5.6, FUR],
        ])
          this.paw.moveTo(6, -18).quadraticCurveTo(17, -18, to.x, to.y).stroke({ width, color, cap: "round" });
      }
      const w = Math.sin(ms / 520) * 3;
      tail = [
        { x: -12, y: -5 },
        { x: -24, y: 0 },
        { x: -33, y: -5 },
        { x: -31 + w, y: -15 - Math.abs(w) },
      ];
      this.head.eyes(wash || blink ? "closed" : "open");
    } else {
      this.napping.scale.y *= 1 + breath * 0.03;
      head.position.set(12, -12 - breath * 0.5);
      head.rotation = 0.12;
      tail = [
        { x: -19, y: -5 },
        { x: -30, y: -2 },
        { x: -16, y: 2 },
        { x: -2, y: -2 },
      ];
      this.head.eyes("closed");
    }
    head.y += squash * 34;
    this.tail.clear();
    const [a, b, c, d] = tail;
    for (const [width, color] of [
      [8.6, INK],
      [4.6, FUR],
    ])
      this.tail.moveTo(a.x, a.y).bezierCurveTo(b.x, b.y, c.x, c.y, d.x, d.y).stroke({ width, color, cap: "round" });
    // Curled around itself, the tail goes over the paws.
    this.setChildIndex(this.tail, low === "nap" ? this.children.length - 2 : 0);
  }
}

/** The cat that is out right now. There is only one hat, so there is only one cat. */
const outside = new WeakMap<Effects, { leave(): void }>();

/** Sends the cat back to the hat, if it's out. */
export const callBack = (effects: Effects): void => outside.get(effects)?.leave();

const MINUTE = 60_000;

/** Puts the cat on the floor at `from`, and lets it follow the pet around for five to seven minutes. */
export function followAround(pet: PetHandle, from: Point): void {
  callBack(pet.effects);
  const owner = pet.character.id;
  const s = pet.scale * 1.15;
  const cat = new Cat();
  const floor = (x: number): number => pet.screens.groundAt(x) - 2;
  let clock = 0;
  let stay = randomBetween(5, 7) * MINUTE;
  /** Pixels per ms, to the right when positive: the cat's, and hers (smoothed). */
  let speed = 0;
  let pace = 0;
  let lastX = pet.x;
  let turn = from.x > pet.x ? -1 : 1;
  let pose: CatPose = "sit";
  let poseMs = 2600;
  /** It likes one side, and changes its mind now and then. */
  let side = from.x > pet.x ? 1 : -1;
  let away: { ms: number; from: Point } | null = null;
  let gone = false;

  const rest = (): void => {
    pose = pick<CatPose>(stay > 0 ? ["sit", "sit", "wash", "wash", "nap"] : ["sit"]);
    poseMs = pose === "nap" ? randomBetween(12_000, 26_000) : randomBetween(3500, 8000);
    if (Math.random() < 0.18) side = -side;
  };
  const self = {
    leave: (): void => {
      if (gone) return;
      gone = true;
      pet.effects.puff({ x: cat.x, y: cat.y - 18 * s }, 0.8);
      pet.effects.remove(cat);
    },
  };
  outside.set(pet.effects, self);

  pet.effects.thing(cat, from, {
    lifeMs: 1000,
    fade: "none",
    tick: (p, deltaMs) => {
      if (gone) return;
      if (pet.character.id !== owner) return self.leave();
      // It stays for as long as this keeps being renewed.
      p.lifeMs = 1000;
      cat.visible = pet.front.visible;
      if (!cat.visible) return;
      clock += deltaMs;
      stay -= deltaMs;
      if (away) {
        // Up in an arc, and into the hat.
        away.ms += deltaMs;
        const t = Math.min(1, away.ms / 900);
        const hat = pet.headTop();
        cat.x = away.from.x + (hat.x - away.from.x) * t;
        cat.y = away.from.y + (hat.y - away.from.y) * t - Math.sin(t * Math.PI) * 60 * s;
        const size = s * (1 - easeIn(t) * 0.85);
        cat.scale.set(size * turn, size);
        cat.animate(clock, "walk", 0.2, deltaMs);
        if (t >= 1) {
          gone = true;
          pet.effects.sparkles(hat, 5, 16, [0xffb347, 0xfff0b8]);
          sounds.play("pop");
          pet.effects.remove(cat);
        }
        return;
      }

      // Out for a walk it keeps to her heels: never in front of her, never hidden behind her.
      pace += (clamp((pet.x - lastX) / Math.max(deltaMs, 1), -0.4, 0.4) - pace) * (1 - Math.exp(-deltaMs / 140));
      lastX = pet.x;
      const strolling = Math.abs(pace) > 0.015;
      if (strolling) side = -Math.sign(pace);
      const goal = pet.x + side * 78 * pet.scale;
      const off = goal - cat.x;
      const far = Math.abs(off);
      // Once it's comfortable it takes more than a step to get it up again.
      const go = strolling || far > (Math.abs(speed) > 0.004 ? 8 : pose === "nap" ? 190 : 90);
      const wish = go ? (strolling ? pace : 0) + clamp(off * 0.0016, -0.2, 0.2) * pet.scale : 0;
      speed += (wish - speed) * (1 - Math.exp(-deltaMs / 170));
      if (go || Math.abs(speed) > 0.012) {
        if (pose !== "walk") pose = "walk";
        cat.x += speed * deltaMs;
      } else {
        speed = 0;
        if (pose === "walk") rest();
        poseMs -= deltaMs;
        if (poseMs <= 0) {
          // Time's up: only from a sit, and only if the hat is within reach.
          if (stay <= 0 && far < 160 * pet.scale) {
            away = { ms: 0, from: { x: cat.x, y: cat.y } };
            sounds.play("boing");
            return;
          }
          rest();
        }
        if (pose === "nap" && Math.random() < deltaMs / 2600)
          pet.effects.sparkles({ x: cat.x + turn * 14 * s, y: cat.y - 28 * s }, 1, 6, [0xcfd8ff]);
      }
      // It looks where it goes; at rest, it looks at her.
      const looks = pose === "walk" ? Math.sign(Math.abs(speed) > 0.01 ? speed : turn) || 1 : pet.x >= cat.x ? 1 : -1;
      turn += (looks - turn) * (1 - Math.exp(-deltaMs / 80));
      const y = floor(cat.x);
      cat.y += (y - cat.y) * (1 - Math.exp(-deltaMs / 90));
      cat.animate(clock, pose, Math.abs(speed) / pet.scale, deltaMs);
      cat.scale.set(s * (Math.abs(turn) < 0.12 ? 0.12 * Math.sign(looks) : turn), s);
    },
  });
}
