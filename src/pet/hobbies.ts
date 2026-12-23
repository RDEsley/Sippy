/**
 * Hobbies: what each pet does for fun when it is left alone (or asked to
 * show a trick). Each one is a short scripted sequence that drives the
 * pet's pose and the effects, and may poke at the cursor.
 */
import { Container, Graphics, Text } from "pixi.js";

import type { Point } from "../shared/bridge";
import type { ScreenLayout } from "../overlay/screens";
import { L } from "../shared/i18n";
import { clamp, pick, randomBetween } from "../shared/math";
import type { Character } from "./characters";
import type { Effects } from "./Effects";
import type { Expression } from "./Face";
import { azulHobby } from "./azulPlay";
import { PALETTE } from "./palette";
import { drawBurrow, drawPeek, HOLE, raiseBurrow, earthBurst, throughTheHole } from "./burrow";
import { drawWeb, hangThread, type Thread } from "./silk";
import { sounds } from "./sounds";
import { castCircle } from "./spellCircle";
import { drawStone, ROSE, SANDSTONE, SLATE, STONE_TONES, stoneHalfHeight } from "./stones";

/** What a hobby may read and change about the pet. */
export interface PetHandle {
  readonly effects: Effects;
  readonly screens: ScreenLayout;
  readonly character: Character;
  readonly cursor: Point | null;
  /** The feet, in overlay coordinates. */
  readonly x: number;
  readonly ground: number;
  readonly scale: number;
  /** Pose overrides, reset when the hobby ends. */
  readonly pose: Pose;
  /** A point given relative to the character's feet, in overlay coordinates. */
  toGlobal(local: Point): Point;
  mouth(): Point;
  headTop(): Point;
  say(text: string, durationMs?: number): void;
  react(expression: Expression, durationMs: number): void;
  setX(x: number): void;
  /** Steps towards `x`; true once there. */
  walkTowards(x: number, speed: number, deltaMs: number): boolean;
  pushCursor(dx: number, dy: number): void;
  /** Key presses since the last call (just a count, never which keys). */
  takeKeys(): number;
  /** Drawn in front of the pet, in overlay coordinates (a desk...). */
  readonly front: Container;
  /** Its body, for a hobby that moves a part of it (Azul's arms). */
  readonly body: Container;
  /** A new copy of the hat it wears, placed for its own head (empty without one). */
  drawHat(): Container;
  /** The pet's own level, from its time with you. */
  readonly level: number;
}

export interface Pose {
  /** Height above the floor, in px. */
  hover: number;
  /** Extra space over its head, so the bubble clears whatever it's balancing there. */
  headroom: number;
  /** Tilt from the feet, in radians. */
  lean: number;
  /** Turn around its middle, in radians. */
  spin: number;
  scaleX: number;
  scaleY: number;
  alpha: number;
}

export const NEUTRAL_POSE: Readonly<Pose> = { hover: 0, headroom: 0, lean: 0, spin: 0, scaleX: 1, scaleY: 1, alpha: 1 };

export interface Activity {
  /** Advances the activity; false once it's over. */
  update(deltaMs: number): boolean;
  /** Stops early, cleaning up anything it left on screen. */
  cancel(): void;
}

export interface Step {
  ms: number;
  enter?: () => void;
  /** `t` goes from 0 to 1 over the step. */
  tick?: (t: number, deltaMs: number) => void;
  /** Ends the step early. */
  until?: (deltaMs: number) => boolean;
}

/** Runs steps one after the other. */
export class Sequence implements Activity {
  private index = 0;
  private elapsed = 0;
  private entered = false;

  constructor(
    private readonly steps: Step[],
    private readonly cleanup: () => void = () => {},
  ) {}

  update(deltaMs: number): boolean {
    const step = this.steps[this.index];
    if (!step) return false;
    if (!this.entered) {
      this.entered = true;
      step.enter?.();
    }
    this.elapsed += deltaMs;
    step.tick?.(Math.min(1, this.elapsed / step.ms), deltaMs);
    if (this.elapsed >= step.ms || step.until?.(deltaMs)) {
      this.index++;
      this.elapsed = 0;
      this.entered = false;
    }
    if (this.index >= this.steps.length) {
      this.cleanup();
      return false;
    }
    return true;
  }

  cancel(): void {
    this.index = this.steps.length;
    this.cleanup();
  }
}

/** Does something every `everyMs` while a step runs. */
export function every(everyMs: number, action: () => void): (t: number, deltaMs: number) => void {
  let wait = 0;
  return (_t, deltaMs) => {
    wait -= deltaMs;
    if (wait <= 0) {
      wait = everyMs;
      action();
    }
  };
}

export const ease = (t: number): number => t * t * (3 - 2 * t);

// --- The hobbies -------------------------------------------------------------

function bubbles(pet: PetHandle): Activity {
  let side = 1;
  return new Sequence([
    {
      ms: 600,
      enter: () => {
        pet.react({ eyes: "closed", mouth: "o", brows: "none", puffed: true }, 600);
        pet.say(pick(["Watch this! 🫧", "Bubble time!"]), 1500);
      },
      tick: (t) => (pet.pose.scaleY = 1 + Math.sin(t * Math.PI) * 0.08),
    },
    {
      ms: 2600,
      tick: every(260, () => {
        pet.react({ eyes: "happy", mouth: "o", brows: "none" }, 300);
        side = -side;
        pet.effects.soapBubble(pet.mouth(), side * randomBetween(0.12, 0.2)); // Past its cheeks, clear of its eyes.
      }),
    },
    { ms: 900, enter: () => pet.react({ eyes: "sparkle", mouth: "grin", brows: "none" }, 900) },
  ]);
}

/** Drip blows a bubble around itself, floats up in it, and it pops. Of course it pops. */
function bubbleRide(pet: PetHandle): Activity {
  const radius = pet.character.height * 0.66;
  const bubble = new Graphics()
    .circle(0, 0, radius)
    .fill({ color: 0xe8f6ff, alpha: 0.16 })
    .stroke({ width: 2.5, color: 0x9be3ff, alpha: 0.95 })
    // Start the shine on its own, or a line would join it to the middle.
    .moveTo(Math.cos(Math.PI * 1.1) * radius * 0.8, Math.sin(Math.PI * 1.1) * radius * 0.8)
    .arc(0, 0, radius * 0.8, Math.PI * 1.1, Math.PI * 1.4)
    .stroke({ width: 5, color: 0xffffff, alpha: 0.85, cap: "round" })
    .circle(radius * 0.5, radius * 0.52, 5)
    .fill({ color: 0xffffff, alpha: 0.7 });
  const height = 150 * pet.scale;
  const area = pet.screens.areaAt(pet.x);
  const from = pet.x;
  const drift = (pet.x < area.x + area.width / 2 ? 1 : -1) * 120 * pet.scale;
  const follow = (size: number, t = 0): void => {
    if (bubble.destroyed) return;
    const at = pet.toGlobal({ x: 0, y: -pet.character.height * 0.46 });
    bubble.position.set(at.x, at.y);
    const jelly = Math.sin(t * Math.PI * 10) * 0.03;
    bubble.scale.set(size * pet.scale * (1 + jelly), size * pet.scale * (1 - jelly));
  };
  return new Sequence(
    [
      {
        ms: 900,
        enter: () => {
          pet.react({ eyes: "closed", mouth: "o", brows: "none", puffed: true }, 900);
          pet.say(pick(["This one's a big one! 🫧", "All aboard the bubble!"]), 1600);
          pet.effects.thing(bubble, { x: pet.x, y: pet.ground }, { lifeMs: 20_000, fade: "none", front: true });
          bubble.scale.set(0);
        },
        tick: (t) => follow(ease(t), t),
      },
      {
        ms: 2800,
        enter: () => pet.react({ eyes: "sparkle", mouth: "grin", brows: "raised" }, 2800),
        tick: (t) => {
          pet.setX(clamp(from + drift * ease(t), area.x + 60, area.x + area.width - 60));
          pet.pose.hover = ease(Math.min(1, t * 1.3)) * height + Math.sin(t * Math.PI * 4) * 5;
          pet.pose.lean = Math.sin(t * Math.PI * 4) * 0.08;
          follow(1, t);
        },
      },
      {
        // Pop! A moment of realising it, then down.
        ms: 260,
        enter: () => {
          pet.effects.pop(bubble.position);
          pet.effects.sparkles(bubble.position, 10, 40 * pet.scale, [0xbfe9ff, 0xffffff]);
          pet.effects.remove(bubble);
          sounds.play("pop");
          pet.pose.lean = 0;
          pet.react({ eyes: "tiny", mouth: "o", brows: "worried" }, 700);
        },
      },
      { ms: 360, tick: (t) => (pet.pose.hover = height * (1 - t * t)) },
      {
        ms: 900,
        enter: () => {
          pet.effects.splash({ x: pet.x, y: pet.ground - 4 }, 0, -0.8, PALETTE.water, 14);
          pet.effects.puddle({ x: pet.x, y: pet.ground }, PALETTE.water, 60 * pet.scale);
          pet.react({ eyes: "happy", mouth: "laugh", brows: "none" }, 1400);
          pet.say(pick(["Worth it! 💦", "Again! Again!"]), 1600);
        },
        tick: (t) => {
          const k = Math.cos(t * Math.PI * 4) * (1 - t) * 0.38;
          pet.pose.scaleY = 1 - k;
          pet.pose.scaleX = 1 + k * 0.85;
        },
      },
    ],
    () => pet.effects.remove(bubble),
  );
}

function snack(pet: PetHandle): Activity {
  const area = pet.screens.areaAt(pet.x);
  const side = Math.random() < 0.5 ? -1 : 1;
  let target = pet.x + side * randomBetween(140, 260);
  if (target < area.x + 60 || target > area.x + area.width - 60) target = pet.x - side * randomBetween(140, 260);
  target = clamp(target, area.x + 60, area.x + area.width - 60);

  const treat = pick(["🍡", "🍙", "🍪", "🍩", "🍓"]);
  const food = new Text({ text: treat, style: { fontFamily: "Segoe UI Emoji", fontSize: 26 } });
  food.anchor.set(0.5, 1);
  let landed = false;
  let start = { x: 0, y: 0 };
  /** Moves the snack in front of the pet, so it gets eaten instead of hiding behind it. */
  const bringToFront = (): void => {
    if (food.destroyed || food.parent === pet.front) return;
    pet.effects.release(food);
    const at = pet.front.toLocal(food.getGlobalPosition());
    food.removeFromParent();
    food.anchor.set(0.5, 0.5);
    food.position.set(at.x, at.y - 13);
    food.rotation = 0;
    pet.front.addChild(food);
    start = { x: food.x, y: food.y };
  };
  const dropFood = (): void => {
    if (food.destroyed) return;
    if (food.parent === pet.front) food.destroy();
    else pet.effects.remove(food);
  };

  return new Sequence(
    [
      {
        ms: 1300,
        enter: () => {
          pet.effects.thing(
            food,
            { x: target, y: area.y + 10 },
            {
              vy: 0.1,
              gravity: 0.0016,
              spin: 0.004,
              lifeMs: 12_000,
              fade: "none",
              sticky: true,
              tick: (p) => {
                if (p.vy === 0) {
                  landed = true;
                  p.view.rotation = 0;
                }
              },
            },
          );
          pet.react({ eyes: "star", mouth: "o", brows: "raised" }, 1300);
          pet.say(pick(["Is that... a snack?! 🤩", "FOOD!", "Something's falling! 👀"]), 1500);
        },
      },
      { ms: 6000, until: (deltaMs) => landed && pet.walkTowards(target, 0.3, deltaMs) },
      {
        // Picks it up and swallows it: the snack flies into the mouth, shrinking.
        ms: 600,
        enter: () => {
          bringToFront();
          pet.react({ eyes: "squeeze", mouth: "inhale", brows: "none" }, 600);
        },
        tick: (t) => {
          pet.pose.scaleX = 1 + Math.sin(t * Math.PI) * 0.15;
          if (food.destroyed || food.parent !== pet.front) return;
          const mouth = pet.front.toLocal(pet.mouth());
          const k = ease(t);
          food.position.set(
            start.x + (mouth.x - start.x) * k,
            start.y + (mouth.y - start.y) * k - Math.sin(t * Math.PI) * 18,
          );
          food.scale.set(1 - 0.8 * k);
          food.alpha = t < 0.8 ? 1 : 1 - (t - 0.8) / 0.2;
        },
      },
      {
        ms: 1400,
        enter: () => {
          dropFood();
          sounds.play("chomp");
          pet.effects.crumbs(pet.mouth(), 0xd9a066);
          pet.react({ eyes: "happy", mouth: "full", brows: "none", puffed: true }, 1400);
          pet.say(pick(["Nom! 😋", "Delicious!", "*munch munch*"]), 1500);
        },
        tick: (t) => (pet.pose.scaleY = 1 + Math.sin(t * Math.PI * 4) * 0.05),
      },
    ],
    dropFood,
  );
}

function thunderstorm(pet: PetHandle): Activity {
  const rain = every(40, () => pet.effects.rain(pet.toGlobal({ x: 0, y: -8 }), 66 * pet.scale));
  let targetX = pet.x;
  // It storms from above the cursor, so the lightning has somewhere to go.
  let height = 140;
  const aim = (): void => {
    const area = pet.screens.areaAt(pet.x);
    const cursor = pet.cursor;
    const highest = Math.max(140, pet.ground - area.y - (pet.character.height + 20) * pet.scale);
    const wanted = cursor ? pet.ground - cursor.y + 110 : 140;
    height = clamp(wanted, 140, highest);
    // No room above it (the cursor is at the top of the screen): strike from the side.
    const side = cursor && wanted > highest ? (cursor.x < area.x + area.width / 2 ? 1 : -1) * 130 : 0;
    targetX = clamp((cursor?.x ?? pet.x) + side, area.x + 60, area.x + area.width - 60);
  };
  return new Sequence([
    {
      ms: 900,
      enter: () => {
        aim();
        pet.say(pick(["Storm incoming! ⛈️", "Feeling a bit... charged. ⚡"]), 1500);
      },
      tick: (t) => (pet.pose.hover = ease(t) * height),
    },
    {
      ms: 2600,
      tick: (t, deltaMs) => {
        rain(t, deltaMs);
        pet.walkTowards(targetX, 0.25, deltaMs);
        pet.pose.hover = height + Math.sin(t * Math.PI * 4) * 6;
      },
    },
    {
      ms: 700,
      enter: () => pet.react({ eyes: "half", mouth: "smirk", brows: "focused" }, 900),
      tick: (t, deltaMs) => {
        rain(t, deltaMs);
        pet.pose.lean = Math.sin(t * 60) * 0.04;
        if (Math.random() < 0.2) pet.effects.sparkles(pet.toGlobal({ x: 0, y: -10 }), 1, 30, [0xfff3a6]);
      },
    },
    {
      ms: 900,
      enter: () => {
        const from = pet.toGlobal({ x: 0, y: -6 });
        const cursor = pet.cursor;
        const to = cursor ?? { x: pet.x, y: pet.ground };
        pet.effects.lightning(from, to);
        pet.effects.flash(140);
        pet.react({ eyes: "happy", mouth: "laugh", brows: "none" }, 1200);
        pet.say(pick(["ZAP! ⚡", "Bzzzt! Hair-raising, isn't it? ⚡", "Thunder is only the applause. ⚡"]), 1800);
        if (cursor) pet.pushCursor(Math.sign(cursor.x - pet.x || 1) * randomBetween(40, 70), randomBetween(20, 50));
      },
    },
    { ms: 900, tick: (t) => (pet.pose.hover = height * (1 - ease(t))) },
  ]);
}

function arcaneBlast(pet: PetHandle): Activity {
  const staffTip = (): Point => pet.toGlobal(pet.character.wand ?? { x: 0, y: -pet.character.height });
  const violet = 0xb48cff;
  let target: Point = { x: pet.x, y: pet.ground - 200 };
  let fired = 0;
  const charge = every(70, () => pet.effects.charge(staffTip(), 70));
  const push = (at: Point, strength: number): void => {
    const cursor = pet.cursor;
    if (!cursor) return;
    const dx = cursor.x - at.x;
    const dy = cursor.y - at.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 320) {
      const force = strength * (1 - distance / 320) + 30;
      pet.pushCursor((dx / (distance || 1)) * force, (dy / (distance || 1)) * force);
    }
  };
  // Two little warning shots, then the real one.
  const volley = (index: number): void => {
    const main = index === 2;
    const at = main ? target : { x: target.x + randomBetween(-110, 110), y: target.y + randomBetween(-70, 40) };
    pet.effects.bolt(staffTip(), at, main ? 420 : 300, main ? violet : 0x7cf0ff, () => {
      if (main) {
        pet.effects.explosion(at);
        push(at, 140);
      } else {
        pet.effects.ring(at, 0x7cf0ff, 34, 300, 2);
        pet.effects.sparkles(at, 8, 18);
        sounds.play("zap");
      }
    });
  };
  return new Sequence([
    {
      ms: 1500,
      enter: () => {
        const area = pet.screens.areaAt(pet.x);
        target = pet.cursor ?? {
          x: randomBetween(area.x + 100, area.x + area.width - 100),
          y: randomBetween(area.y + 100, area.y + area.height - 150),
        };
        castCircle(pet, { x: pet.x, y: pet.ground - 2 }, 58 * pet.scale, violet, 3800, { flatten: 0.26, spin: 0.002 });
        castCircle(pet, staffTip(), 22, 0xffffff, 2300, { spin: -0.006 });
        pet.react({ eyes: "wide", mouth: "o", brows: "focused" }, 1500);
        pet.say(pick(["Arcane... BLAST! ✨", "A thousand years of magic, coming up.", "Stand back. Or don't."]), 2000);
      },
      tick: (t, deltaMs) => {
        charge(t, deltaMs);
        pet.pose.lean = -0.08 * ease(t);
        pet.pose.hover = ease(t) * 10;
      },
    },
    {
      ms: 900,
      tick: (t) => {
        // Three shots, a beat apart.
        while (fired < 3 && t >= fired * 0.26) volley(fired++);
        pet.pose.lean = -0.08 + t * 0.16;
      },
    },
    {
      ms: 1600,
      enter: () => {
        pet.react({ eyes: "star", mouth: "laugh", brows: "none" }, 1600);
        pet.say(pick(["Hehe, oops. ✨", "Still got it.", "Was that too much? ...No."]), 1800);
      },
      tick: (t) => {
        pet.pose.lean = 0.08 * (1 - t);
        pet.pose.hover = 10 * (1 - t);
      },
    },
  ]);
}

/**
 * The best spell ever: warms up a cup of tea. A cup appears out of the
 * staff, floats to her, steams, and she takes a long, satisfied sip.
 */
function teaTime(pet: PetHandle): Activity {
  const gold = 0xf2c14e;
  const ink = 0x4a4f6a;
  const cup = new Container();
  const body = new Graphics()
    // Saucer.
    .ellipse(0, 9, 19, 4.5)
    .fill(0xffffff)
    .stroke({ width: 2, color: ink })
    // Cup.
    .moveTo(-12, -8)
    .lineTo(12, -8)
    .quadraticCurveTo(11, 7, 0, 7)
    .quadraticCurveTo(-11, 7, -12, -8)
    .fill(0xffffff)
    .stroke({ width: 2, color: ink })
    // Gold rim and tea.
    .ellipse(0, -8, 12, 3)
    .fill(0xb86b3a)
    .stroke({ width: 2, color: gold })
    // Handle.
    .circle(15, -2, 4.5)
    .stroke({ width: 2.4, color: ink })
    // A little gold band.
    .moveTo(-10.5, -2)
    .quadraticCurveTo(0, 1, 10.5, -2)
    .stroke({ width: 1.6, color: gold });
  cup.addChild(body);
  let from: Point = { x: 0, y: 0 };
  const held = (): Point => pet.toGlobal({ x: 46, y: -pet.character.height * 0.3 });
  const steam = every(260, () => {
    const at = cup.position;
    const wisp = new Graphics()
      .moveTo(0, 0)
      .bezierCurveTo(-5, -6, 5, -12, 0, -18)
      .stroke({ width: 4.5, color: 0x9aa8b8, alpha: 0.35, cap: "round" })
      .moveTo(0, 0)
      .bezierCurveTo(-5, -6, 5, -12, 0, -18)
      .stroke({ width: 2.4, color: 0xffffff, alpha: 0.9, cap: "round" });
    pet.effects.thing(
      wisp,
      { x: at.x + randomBetween(-5, 5), y: at.y - 12 * pet.scale },
      {
        vy: -0.03,
        vx: randomBetween(-0.006, 0.006),
        lifeMs: 1100,
        fade: "linear",
        front: true,
      },
    );
  });
  return new Sequence(
    [
      {
        ms: 1000,
        enter: () => {
          pet.react({ eyes: "half", mouth: "smile", brows: "none" }, 1000);
          pet.say(pick(["Time for my favourite spell.", "Cold tea is a tragedy. Watch."]), 1800);
          from = pet.toGlobal(pet.character.wand ?? { x: 0, y: -pet.character.height });
          castCircle(pet, from, 20, 0xffffff, 1400, { spin: 0.006 });
        },
        tick: every(110, () => pet.effects.charge(from, 40)),
      },
      {
        ms: 900,
        enter: () => {
          cup.scale.set(0);
          pet.effects.thing(cup, from, { lifeMs: 6200, fade: "end", front: true });
          pet.effects.sparkles(from, 10, 18, [0xffffff, gold, 0xffe7a8]);
          sounds.play("sparkle");
        },
        tick: (t) => {
          const to = held();
          cup.position.set(
            from.x + (to.x - from.x) * ease(t),
            from.y + (to.y - from.y) * ease(t) - Math.sin(t * Math.PI) * 30,
          );
          cup.scale.set(Math.min(1, t * 2.5) * pet.scale);
        },
      },
      {
        ms: 1500,
        enter: () => {
          pet.react({ eyes: "closed", mouth: "smile", brows: "none", blush: true }, 1500);
          castCircle(pet, held(), 16, gold, 1300, { flatten: 0.35, spin: 0.008 });
          pet.say("Warm again. ✨", 1600);
        },
        tick: (t, deltaMs) => {
          const to = held();
          cup.position.set(to.x, to.y + Math.sin(t * Math.PI * 2) * 2);
          steam(t, deltaMs);
        },
      },
      {
        ms: 1600,
        enter: () => pet.react({ eyes: "happy", mouth: "cat", brows: "none", blush: true }, 1600),
        tick: (t, deltaMs) => {
          // A long sip: the cup tips towards her.
          const to = held();
          cup.position.set(to.x - ease(Math.min(1, t * 2)) * 10, to.y - ease(Math.min(1, t * 2)) * 8);
          cup.rotation = -0.5 * Math.sin(Math.min(1, t * 1.6) * Math.PI);
          steam(t, deltaMs);
        },
      },
      {
        ms: 1300,
        enter: () => {
          cup.rotation = 0;
          pet.react({ eyes: "half", mouth: "smile", brows: "none" }, 1300);
          pet.say(
            pick(["Best spell ever.", "A thousand years of study. Worth it.", "A little warmth fixes a lot."]),
            2000,
          );
        },
        tick: (t) => {
          cup.scale.set((1 - ease(t)) * pet.scale);
          if (t > 0.6 && cup.visible) {
            pet.effects.sparkles(cup.position, 6, 14, [0xffffff, gold]);
            cup.visible = false;
          }
        },
      },
    ],
    () => pet.effects.remove(cup),
  );
}

/**
 * Defensive magic: a dome of light with a honeycomb pattern. A cursor
 * that gets too close bounces off it.
 */
function barrier(pet: PetHandle): Activity {
  const blue = 0x9fd8ff;
  const dome = new Graphics();
  const radius = (): number => pet.character.height * 1.08 * pet.scale;
  // A dome sitting on the floor, with a honeycomb inside so it reads as a shield.
  const draw = (alpha: number): void => {
    const r = radius();
    dome.clear();
    dome
      .arc(0, 0, r, Math.PI, 0)
      .closePath()
      .fill({ color: blue, alpha: 0.12 * alpha });
    const size = 15;
    const h = size * Math.sqrt(3);
    for (let row = -Math.ceil(r / h); row <= 0; row++) {
      for (let col = -Math.ceil(r / (size * 1.5)); col <= Math.ceil(r / (size * 1.5)); col++) {
        const cx = col * size * 1.5;
        const cy = row * h + (col % 2 ? h / 2 : 0);
        if (cy > -size || Math.hypot(cx, cy) > r - size) continue;
        for (let i = 0; i < 6; i++) {
          const a1 = (i / 6) * Math.PI * 2;
          const a2 = ((i + 1) / 6) * Math.PI * 2;
          dome.moveTo(cx + Math.cos(a1) * size * 0.9, cy + Math.sin(a1) * size * 0.9);
          dome.lineTo(cx + Math.cos(a2) * size * 0.9, cy + Math.sin(a2) * size * 0.9);
        }
      }
    }
    dome.stroke({ width: 1.2, color: 0x6fb8e8, alpha: 0.45 * alpha });
    dome.arc(0, 0, r + 5, Math.PI, 0).stroke({ width: 7, color: blue, alpha: 0.3 * alpha });
    dome.arc(0, 0, r, Math.PI, 0).stroke({ width: 3, color: 0xffffff, alpha: 0.9 * alpha });
  };
  const center = (): Point => ({ x: pet.x, y: pet.ground });
  let lastBounce = 0;
  let clock = 0;
  const guard = (deltaMs: number): void => {
    clock += deltaMs;
    dome.position.copyFrom(center());
    const cursor = pet.cursor;
    if (!cursor || clock - lastBounce < 500) return;
    const c = center();
    const dx = cursor.x - c.x;
    const dy = cursor.y - c.y;
    const distance = Math.hypot(dx, dy);
    if (dy < 0 && distance < radius() + 12) {
      lastBounce = clock;
      const at = { x: c.x + (dx / (distance || 1)) * radius(), y: c.y + (dy / (distance || 1)) * radius() };
      pet.effects.ring(at, 0xffffff, 26, 320, 2);
      pet.effects.sparkles(at, 5, 10, [0xffffff, blue]);
      pet.pushCursor((dx / (distance || 1)) * 90, (dy / (distance || 1)) * 90);
      sounds.play("zap");
    }
  };
  return new Sequence(
    [
      {
        ms: 900,
        enter: () => {
          pet.react({ eyes: "half", mouth: "flat", brows: "focused" }, 900);
          pet.say(pick(["Defensive magic. Boring, but it works.", "Barrier.", "Try to touch me. Go on."]), 1800);
          castCircle(pet, { x: pet.x, y: pet.ground - 2 }, 64 * pet.scale, blue, 6600, { flatten: 0.24, spin: 0.0015 });
          dome.alpha = 1;
          pet.effects.thing(dome, center(), { lifeMs: 6400, fade: "none", front: true });
          sounds.play("sparkle");
        },
        tick: (t, deltaMs) => {
          draw(ease(t));
          dome.scale.set(0.3 + 0.7 * ease(t));
          guard(deltaMs);
        },
      },
      {
        ms: 4200,
        enter: () => pet.react({ eyes: "half", mouth: "smirk", brows: "sly" }, 4200),
        tick: (t, deltaMs) => {
          draw(0.85 + Math.sin(t * Math.PI * 8) * 0.15);
          dome.scale.set(1);
          guard(deltaMs);
        },
      },
      {
        ms: 700,
        enter: () => {
          pet.effects.ring(center(), 0xffffff, radius() * 1.3, 500, 3);
          pet.say(pick(["Mm. Nobody got through.", "Dispelled."]), 1600);
        },
        tick: (t) => {
          draw(1 - t);
          dome.scale.set(1 + t * 0.15);
        },
      },
    ],
    () => pet.effects.remove(dome),
  );
}

/** A useless spell from her collection: it makes your cursor sparkle for a while. */
function shinyCursor(pet: PetHandle): Activity {
  const colors = [0xffffff, 0xfff1a8, 0xbfe9ff, 0xffd6e8] as const;
  const where = (): Point => pet.cursor ?? pet.headTop();
  return new Sequence([
    {
      ms: 1000,
      enter: () => {
        pet.react({ eyes: "normal", mouth: "smile", brows: "raised" }, 1000);
        pet.say(pick(["A spell to make your cursor shiny. Completely useless.", "Hold still, cursor."]), 2000);
      },
      tick: every(110, () => pet.effects.charge(pet.toGlobal(pet.character.wand ?? { x: 0, y: -100 }), 45)),
    },
    {
      ms: 600,
      enter: () => {
        const tip = pet.toGlobal(pet.character.wand ?? { x: 0, y: -100 });
        pet.effects.bolt(tip, where(), 380, 0xfff1a8, () => {
          pet.effects.ring(where(), 0xffffff, 30, 320, 2);
          sounds.play("sparkle");
        });
      },
    },
    {
      ms: 4200,
      enter: () => pet.react({ eyes: "sparkle", mouth: "smile", brows: "none", blush: true }, 4200),
      tick: every(70, () => pet.effects.sparkles(where(), 2, 14, colors)),
    },
    {
      ms: 1500,
      enter: () => pet.say(pick(["Pretty. Useless, but pretty.", "It wears off. Like most good things."]), 2000),
    },
  ]);
}

/** Lumi's favourite kind of spell: completely useless and very pretty. Flowers bloom all around her. */
function flowerField(pet: PetHandle): Activity {
  const petals = [0xffffff, 0xffd6e8, 0xfff1a8, 0xd9c8ff, 0xbfe9ff] as const;
  const bloom = (x: number, delay: number): void => {
    const color = pick(petals);
    const r = randomBetween(4, 6.5);
    const flower = new Graphics()
      .moveTo(0, 0)
      .quadraticCurveTo(randomBetween(-4, 4), -9, 0, -16)
      .stroke({ width: 2, color: 0x5fae6e, cap: "round" })
      .ellipse(4, -6, 4, 2)
      .fill(0x7cc98a);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      flower.circle(Math.cos(a) * r * 0.8, -16 + Math.sin(a) * r * 0.8, r * 0.62).fill(color);
    }
    flower.circle(0, -16, r * 0.45).fill(0xffc84a);
    flower.scale.set(0);
    const size = randomBetween(1.6, 2.4);
    pet.effects.thing(
      flower,
      { x, y: pet.ground },
      {
        lifeMs: 5200 + delay,
        fade: "end",
        tick: (p) => {
          const age = p.maxLifeMs - p.lifeMs - delay;
          const t = clamp(age / 320, 0, 1);
          flower.scale.set((1 - (1 - t) * (1 - t)) * pet.scale * size);
          flower.rotation = Math.sin((p.lifeMs + x) / 400) * 0.08;
        },
      },
    );
  };
  return new Sequence([
    {
      ms: 1200,
      enter: () => {
        pet.react({ eyes: "closed", mouth: "smile", brows: "none" }, 1200);
        pet.say(
          pick([
            "A spell that makes flowers bloom. Useless. My favourite.",
            "Found this one in an old grimoire.",
            "Watch. This one's important.",
          ]),
          2000,
        );
      },
      tick: every(120, () => pet.effects.charge(pet.toGlobal(pet.character.wand ?? { x: 0, y: -100 }), 50)),
    },
    {
      ms: 1600,
      enter: () => {
        pet.effects.ring({ x: pet.x, y: pet.ground - 2 }, 0xffffff, 110 * pet.scale, 600, 3, 0.26);
        for (let i = 0; i < 44; i++) {
          const side = i % 2 ? 1 : -1;
          const distance = (i / 44) * 300 + randomBetween(10, 30);
          bloom(pet.x + side * distance * pet.scale, (distance / 260) * 900);
        }
      },
      tick: every(160, () =>
        pet.effects.sparkles({ x: pet.x + randomBetween(-200, 200), y: pet.ground - 20 }, 2, 10, petals),
      ),
    },
    {
      ms: 2200,
      enter: () => {
        pet.react({ eyes: "happy", mouth: "smile", brows: "none", blush: true }, 2200);
        pet.say(
          pick(["See? Beautiful.", "Someone I knew loved this spell.", "Now you have a garden. You're welcome."]),
          2400,
        );
      },
    },
  ]);
}

/** Lumi tries something from her collection of spells. */
function spellCollection(pet: PetHandle): Activity {
  const spell = pick([flowerField, flowerField, arcaneBlast, arcaneBlast, teaTime, barrier, shinyCursor]);
  return spell(pet);
}

function flyCatcher(pet: PetHandle): Activity {
  const head = pet.headTop();
  // It buzzes beside the frog, so it never crosses the speech bubble.
  const area = pet.screens.areaAt(pet.x);
  const away = randomBetween(130, 165) * pet.scale;
  const room = { left: head.x - area.x, right: area.x + area.width - head.x };
  const side =
    Math.min(room.left, room.right) > away + 60 ? (Math.random() < 0.5 ? -1 : 1) : room.left > room.right ? -1 : 1;
  const center = { x: head.x + side * away, y: head.y - randomBetween(0, 35) };
  const fly = new Graphics()
    .ellipse(-5, -6, 5.5, 4)
    .ellipse(5, -6, 5.5, 4)
    .fill({ color: 0xf4fbff, alpha: 0.9 })
    .stroke({ width: 1.2, color: 0x8fa6bd })
    .ellipse(0, 0, 6, 5)
    .fill(0x3a3a4d)
    .circle(-2.6, -1.6, 1.9)
    .circle(2.6, -1.6, 1.9)
    .fill(0xe8605a);
  const tongue = new Graphics();
  let phase = Math.random() * 10;
  let caught = false;
  let aimAtCursor = false;
  let aim: Point = center;

  const flyAt = (): Point => ({ x: fly.x, y: fly.y });
  const drawTongue = (reach: number, carryFly: boolean): void => {
    const from = pet.mouth();
    const tip = { x: from.x + (aim.x - from.x) * reach, y: from.y + (aim.y - from.y) * reach };
    tongue
      .clear()
      .moveTo(from.x, from.y)
      .lineTo(tip.x, tip.y)
      .stroke({ width: 5, color: PALETTE.tongue, cap: "round" })
      .circle(tip.x, tip.y, 5)
      .fill(PALETTE.tongue);
    if (carryFly) fly.position.set(tip.x, tip.y);
  };

  return new Sequence(
    [
      {
        ms: 2600,
        enter: () => {
          pet.effects.thing(
            fly,
            { x: center.x + side * 160, y: center.y - 60 },
            {
              lifeMs: 20_000,
              fade: "none",
              front: true,
              tick: (p, deltaMs) => {
                if (caught) return;
                phase += deltaMs / 260;
                const goal = { x: center.x + Math.cos(phase) * 34, y: center.y + Math.sin(phase * 1.7) * 18 };
                p.view.x += (goal.x - p.view.x) * 0.05 + randomBetween(-1.5, 1.5);
                p.view.y += (goal.y - p.view.y) * 0.05 + randomBetween(-1.5, 1.5);
                p.view.scale.y = Math.random() < 0.5 ? 1 : 0.85; // Buzzing wings.
              },
            },
          );
          pet.effects.thing(tongue, { x: 0, y: 0 }, { lifeMs: 20_000, fade: "none", front: true });
          pet.react({ eyes: "wide", mouth: "smile", brows: "raised" }, 2600);
          pet.say(pick(["Bzzz...? 👀", "Do you hear that?", "Shh... a fly."]), 1800);
        },
      },
      {
        ms: 140,
        enter: () => {
          const cursor = pet.cursor;
          const mouth = pet.mouth();
          aimAtCursor = !!cursor && Math.hypot(cursor.x - mouth.x, cursor.y - mouth.y) < 280 && Math.random() < 0.5;
          aim = aimAtCursor && cursor ? cursor : flyAt();
          pet.react({ eyes: "squeeze", mouth: "inhale", brows: "none" }, 600);
        },
        tick: (t) => drawTongue(t, false),
      },
      {
        ms: 180,
        enter: () => {
          caught = !aimAtCursor;
          if (aimAtCursor) {
            const mouth = pet.mouth();
            pet.pushCursor((mouth.x - aim.x) * 0.25, (mouth.y - aim.y) * 0.25);
          }
        },
        tick: (t) => drawTongue(1 - t, caught),
      },
      {
        ms: 1400,
        enter: () => {
          tongue.clear();
          if (caught) {
            pet.effects.remove(fly);
            pet.react({ eyes: "happy", mouth: "full", brows: "none", puffed: true }, 1400);
            pet.say(pick(["Gulp! 🪰", "Ribbit! Delicious.", "Protein! 💪"]), 1600);
          } else {
            pet.react({ eyes: "squeeze", mouth: "blep", brows: "none" }, 1400);
            pet.say(pick(["Blegh, that's not a fly! 😝", "Your cursor tastes like plastic."]), 1800);
          }
        },
      },
    ],
    () => {
      pet.effects.remove(fly);
      pet.effects.remove(tongue);
    },
  );
}

/** How high Waddle's middle is when it lies down to slide, at scale 1. */
export const SLIDE_HEIGHT = 22;

function bellySlide(pet: PetHandle): Activity {
  const area = pet.screens.areaAt(pet.x);
  const direction = pet.x - area.x < area.x + area.width - pet.x ? 1 : -1;
  let speed = 0.75;
  return new Sequence([
    {
      ms: 500,
      enter: () => {
        pet.say(pick(["Belly slide! 🐧", "Weeeee~", "Watch me go!"]), 1500);
        pet.react({ eyes: "sparkle", mouth: "grin", brows: "none" }, 2000);
      },
      tick: (t) => (pet.pose.scaleY = 1 - Math.sin(t * Math.PI) * 0.15),
    },
    {
      ms: 250,
      tick: (t) => {
        pet.pose.lean = direction * ease(t) * 1.45;
        pet.pose.hover = ease(t) * SLIDE_HEIGHT * pet.scale;
      },
    },
    {
      ms: 4000,
      tick: (_t, deltaMs) => {
        const limit = direction > 0 ? area.x + area.width - 60 : area.x + 60;
        pet.setX(clamp(pet.x + direction * speed * deltaMs, Math.min(limit, pet.x), Math.max(limit, pet.x)));
        speed *= Math.pow(0.9985, deltaMs);
        if (Math.random() < 0.5) pet.effects.snow({ x: pet.x - direction * 20, y: pet.ground - randomBetween(6, 34) });
      },
      until: () => speed < 0.06 || Math.abs(pet.x - (direction > 0 ? area.x + area.width - 60 : area.x + 60)) < 1,
    },
    {
      ms: 400,
      tick: (t) => {
        pet.pose.lean = direction * 1.45 * (1 - ease(t));
        pet.pose.hover = SLIDE_HEIGHT * pet.scale * (1 - ease(t));
      },
    },
    { ms: 800, enter: () => pet.react({ eyes: "happy", mouth: "laugh", brows: "none" }, 800) },
  ]);
}

function mitosis(pet: PetHandle): Activity {
  const color = pet.character.traits.goo ?? 0x5cbcf8;
  const minis: Container[] = [];
  const makeMini = (): Graphics =>
    new Graphics()
      .moveTo(-10, 0)
      .bezierCurveTo(-11, -14, 11, -14, 10, 0)
      .closePath()
      .fill({ color, alpha: 0.92 })
      .stroke({ width: 1.8, color: 0x3fae6a })
      .circle(-3.5, -6, 1.6)
      .circle(3.5, -6, 1.6)
      .fill(PALETTE.ink);

  return new Sequence(
    [
      {
        ms: 600,
        enter: () => pet.say(pick(["Mitosis! 💧", "Divide and conquer!", "There's more of me!"]), 1500),
        tick: (t) => {
          pet.pose.scaleX = 1 + Math.sin(t * Math.PI * 3) * 0.2;
          pet.pose.scaleY = 1 - Math.sin(t * Math.PI * 3) * 0.15;
        },
      },
      {
        ms: 2200,
        enter: () => {
          pet.pose.scaleX = 0.55;
          pet.pose.scaleY = 0.55;
          for (let i = 0; i < 4; i++) {
            const mini = makeMini();
            minis.push(mini);
            pet.effects.thing(
              mini,
              { x: pet.x, y: pet.ground - 20 },
              {
                vx: randomBetween(-0.35, 0.35),
                vy: randomBetween(-0.7, -0.4),
                gravity: 0.0018,
                lifeMs: 4000,
                bounce: 0.6,
                fade: "none",
              },
            );
          }
          pet.effects.splash({ x: pet.x, y: pet.ground - 20 }, 0, -1, color, 8);
          pet.react({ eyes: "happy", mouth: "cat", brows: "none" }, 2200);
        },
      },
      {
        ms: 700,
        enter: () => pet.react({ eyes: "closed", mouth: "o", brows: "none" }, 900),
        tick: (t) => {
          const home = { x: pet.x, y: pet.ground - 20 };
          for (const mini of minis) {
            mini.x += (home.x - mini.x) * Math.min(1, t * 0.5 + 0.1);
            mini.y += (home.y - mini.y) * Math.min(1, t * 0.5 + 0.1);
          }
        },
      },
      {
        ms: 900,
        enter: () => {
          for (const mini of minis) pet.effects.remove(mini);
          pet.say(pick(["...and we're back.", "One slime again! 💧"]), 1500);
          pet.react({ eyes: "sparkle", mouth: "grin", brows: "none" }, 900);
        },
        tick: (t) => {
          const s = 0.55 + ease(t) * 0.45 + Math.sin(t * Math.PI * 3) * 0.1 * (1 - t);
          pet.pose.scaleX = s;
          pet.pose.scaleY = s;
        },
      },
    ],
    () => {
      for (const mini of minis) pet.effects.remove(mini);
    },
  );
}

function haunt(pet: PetHandle): Activity {
  return new Sequence([
    {
      ms: 600,
      enter: () => pet.say(pick(["Now you see me...", "Oooooh~ 👻"]), 1200),
      tick: (t) => (pet.pose.alpha = 1 - ease(t)),
    },
    {
      ms: 700,
      enter: () => {
        const area = pet.screens.areaAt(pet.cursor?.x ?? pet.x);
        const near = (pet.cursor?.x ?? pet.x) + pick([-1, 1]) * randomBetween(60, 110);
        pet.setX(clamp(near, area.x + 60, area.x + area.width - 60));
      },
    },
    {
      ms: 250,
      enter: () => {
        pet.react({ eyes: "wide", mouth: "scream", brows: "raised" }, 1000);
        pet.say(pick(["BOO! 👻", "BOOOO!", "Surprise! 👻"]), 1600);
        pet.effects.emote(pet.headTop(), "!", 0x9b8cff);
        pet.effects.ring(pet.toGlobal({ x: 0, y: -40 }), 0xb9aaff, 70, 400, 3);
        const cursor = pet.cursor;
        if (cursor) pet.pushCursor(Math.sign(cursor.x - pet.x || 1) * 30, -20);
      },
      tick: (t) => {
        pet.pose.alpha = ease(t);
        pet.pose.scaleX = 1 + (1 - t) * 0.3;
        pet.pose.scaleY = 1 + (1 - t) * 0.3;
      },
    },
    {
      ms: 1400,
      enter: () => pet.react({ eyes: "happy", mouth: "laugh", brows: "none" }, 1400),
      tick: (t) => (pet.pose.lean = Math.sin(t * Math.PI * 6) * 0.06),
    },
  ]);
}

/** An old school door with a "3" on it, hinged on its left edge. */
function drawSchoolDoor(): { frame: Container; leaf: Container } {
  const ink = { width: 2.4, color: 0x3a2418, join: "round" } as const;
  const inside = new Graphics()
    .rect(-36, -138, 72, 138)
    .fill(0x14101f)
    .ellipse(0, -52, 25, 48)
    .fill({ color: 0x7cecdc, alpha: 0.16 });
  const leaf = new Container();
  const panel = new Graphics()
    .rect(0, -138, 72, 138)
    .fill(0xb23a42)
    .stroke(ink)
    .roundRect(9, -128, 54, 50, 3)
    .roundRect(9, -66, 54, 54, 3)
    .fill(0x982d36)
    .stroke({ width: 1.6, color: 0x6e1c26 })
    .circle(63, -70, 4)
    .fill(0xf2c14e)
    .stroke({ width: 1.6, color: 0x7a5418 })
    .roundRect(24, -119, 24, 28, 3)
    .fill(0xfffaf0)
    .stroke({ width: 1.6, color: 0x6e1c26 })
    .moveTo(31, -112)
    .bezierCurveTo(43, -117, 43, -105, 34, -105.5)
    .bezierCurveTo(45, -106, 43, -93, 31, -98)
    .stroke({ width: 3, color: 0x3a2418, cap: "round", join: "round" });
  leaf.addChild(panel);
  leaf.x = -36;
  const posts = new Graphics()
    .poly([-44, 0, -44, -147, 44, -147, 44, 0, 36, 0, 36, -138, -36, -138, -36, 0])
    .fill(0x8a5a3a)
    .stroke(ink);
  const frame = new Container();
  frame.addChild(inside, leaf, posts);
  return { frame, leaf };
}

/** The old school tale: knock three times on the third door, and somebody answers. */
function threeKnocks(pet: PetHandle): Activity {
  const { frame, leaf } = drawSchoolDoor();
  let knocks = 0;
  const place = (rise: number, alpha: number): void => {
    if (frame.destroyed) return;
    frame.position.set(pet.x, pet.ground);
    frame.scale.set(pet.scale, pet.scale * rise);
    frame.alpha = alpha;
  };
  return new Sequence(
    [
      {
        ms: 900,
        enter: () => {
          pet.react({ eyes: "wink", mouth: "smirk", brows: "sly" }, 900);
          pet.say(pick(["Do you know the tale of the third door?", "Knock three times. Go on. 🚪"]), 2000);
        },
        tick: (t) => (pet.pose.alpha = 1 - ease(t)),
      },
      {
        ms: 500,
        enter: () => {
          sounds.play("whoosh");
          pet.effects.thing(frame, { x: pet.x, y: pet.ground }, { lifeMs: 20_000, fade: "none" });
          place(0, 1);
        },
        tick: (t) => place(ease(t), 1),
      },
      {
        ms: 1800,
        tick: (t) => {
          // Three knocks, and the door shakes with each one.
          const beat = t * 3.6;
          if (knocks < 3 && beat > knocks + 0.3) {
            knocks++;
            sounds.play("clack");
            const at = pet.toGlobal({ x: [-26, 24, -4][knocks - 1], y: -148 });
            pet.effects.emote(at, L("knock", "toc"), 0xd8283f);
          }
          const since = beat - (knocks - 1 + 0.3);
          const shake = knocks > 0 && since < 0.35 ? Math.sin(since * 50) * 1.6 : 0;
          if (!frame.destroyed) frame.x = pet.x + shake * pet.scale;
        },
      },
      {
        ms: 550,
        enter: () => {
          sounds.play("whoosh");
          pet.react({ eyes: "wide", mouth: "laugh", brows: "raised" }, 900);
        },
        tick: (t) => {
          // The leaf swings open: it narrows towards its hinge.
          leaf.scale.x = 1 - ease(t) * 0.86;
          leaf.skew.y = ease(t) * 0.14;
          pet.pose.alpha = ease(t);
          pet.pose.scaleX = pet.pose.scaleY = 0.55 + ease(t) * 0.45;
        },
      },
      {
        ms: 1900,
        enter: () => {
          pet.say(pick(["You called? 👻", "Here I am! What's your wish?", "Who knocked? Was it you?"]), 2200);
          pet.react({ eyes: "happy", mouth: "laugh", brows: "none" }, 1900);
          pet.effects.sparkles(pet.toGlobal({ x: 0, y: -60 }), 12, 50, [0x7cecdc, 0xffffff, 0xf2c14e]);
        },
        tick: (t) => {
          pet.pose.hover = Math.sin(t * Math.PI) * 34 * pet.scale;
          pet.pose.lean = Math.sin(t * Math.PI * 4) * 0.08;
        },
      },
      {
        ms: 600,
        tick: (t) => {
          leaf.scale.x = 0.14 + ease(Math.min(1, t * 2)) * 0.86;
          leaf.skew.y = 0.14 * (1 - Math.min(1, t * 2));
          place(1, 1 - ease(t));
        },
      },
    ],
    () => {
      pet.effects.remove(frame);
      pet.pose.alpha = 1;
    },
  );
}

/** Meditation: stones rise and circle around it, then balance on its head. For a moment. */
function zenStones(pet: PetHandle): Activity {
  const count = 5;
  const lift = 30;
  const stones = Array.from({ length: count }, (_, i) => {
    const r = (19 - i * 2) * pet.scale;
    return { view: drawStone(r, STONE_TONES[i % STONE_TONES.length], i), r, half: stoneHalfHeight(r) };
  });
  let turn = 0;
  let stacked = 0;
  let from: (Point & { depth: number })[] = [];
  const onFloor = (i: number): Point => ({
    x: pet.x + (i - (count - 1) / 2) * 46 * pet.scale,
    y: pet.ground - stones[i].half,
  });
  const inOrbit = (i: number): Point & { depth: number } => {
    const a = turn + (i / count) * Math.PI * 2;
    return {
      x: pet.x + Math.cos(a) * 84 * pet.scale,
      y: pet.ground - (lift + 15) * pet.scale + Math.sin(a) * 16 * pet.scale, // Below its face on the near side.
      depth: Math.sin(a),
    };
  };
  /** Where each stone sits in the pile on its head, swaying more the higher it is. */
  const inPile = (i: number, sway: number): Point => {
    let y = -STONE_HEAD * pet.scale;
    for (let k = 0; k < i; k++) y -= stones[k].half * 1.84;
    const base = pet.toGlobal({ x: 0, y: 0 });
    return { x: base.x + sway * (i + 1) * 2.2 * pet.scale, y: base.y + y - stones[i].half };
  };
  const place = (i: number, at: Point, depth = 1): void => {
    const { view } = stones[i];
    if (view.destroyed) return;
    // Stones pass behind it on the far side, a little smaller, and in front on the near side.
    const layer = depth >= 0 ? pet.effects.front : pet.effects;
    if (view.parent !== layer) layer.addChildAt(view, 0);
    view.position.set(at.x, at.y);
    view.scale.set(1 + depth * 0.12);
  };
  const ripples = every(650, () => pet.effects.ripple({ x: pet.x, y: pet.ground - 2 }, 0xb9c4d6, 80 * pet.scale));
  const dropAll = (): void => {
    for (const { view, r, half } of stones) {
      if (view.destroyed) continue;
      const at = { x: view.x, y: view.y };
      pet.effects.release(view);
      view.removeFromParent();
      view.scale.set(1);
      pet.effects.thing(view, at, {
        vx: randomBetween(0.06, 0.2) * (Math.random() < 0.5 ? -1 : 1),
        vy: randomBetween(-0.2, -0.05),
        gravity: 0.002,
        spin: randomBetween(-0.006, 0.006),
        bounce: 0.35,
        settles: true,
        radius: half,
        front: r > 14 * pet.scale,
        lifeMs: 2600,
      });
    }
  };
  let done = false;

  return new Sequence(
    [
      {
        // Stones pop out of the floor around it.
        ms: 1000,
        enter: () => {
          pet.react({ eyes: "closed", mouth: "flat", brows: "none" }, 9000);
          pet.say("...", 1600);
          stones.forEach(({ view }, i) => {
            pet.effects.thing(view, onFloor(i), { lifeMs: 20_000, fade: "none", front: true });
            view.scale.set(0);
            pet.effects.dust(onFloor(i), 0, -1, 2, 8);
          });
          sounds.play("clack");
        },
        tick: (t) => {
          stones.forEach((stone, i) => {
            const own = clamp(t * 2.2 - i * 0.22, 0, 1);
            place(i, onFloor(i), 0);
            stone.view.scale.set(backOut(own));
            stone.view.rotation = Math.sin(own * Math.PI * 3) * 0.12;
          });
        },
      },
      {
        // Everything leaves the ground, very calmly.
        ms: 1300,
        tick: (t, deltaMs) => {
          const k = ease(t);
          turn += deltaMs * 0.0016 * k;
          pet.pose.hover = lift * pet.scale * k;
          stones.forEach((_, i) => {
            const [a, b] = [onFloor(i), inOrbit(i)];
            place(i, { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }, b.depth * k);
          });
          ripples(t, deltaMs);
        },
      },
      {
        ms: 3400,
        enter: () =>
          pet.say(pick(["Ommm...", "I have achieved inner peace. 🪨", "Breathe in. Be a rock. Breathe out."]), 2600),
        tick: (t, deltaMs) => {
          turn += deltaMs * (0.0016 + Math.sin(t * Math.PI) * 0.0016);
          pet.pose.hover = (lift + Math.sin(t * Math.PI * 4) * 5) * pet.scale;
          stones.forEach((stone, i) => {
            const at = inOrbit(i);
            place(i, { x: at.x, y: at.y + Math.sin(t * Math.PI * 6 + i) * 3 }, at.depth);
            stone.view.rotation = Math.sin(turn + i) * 0.2;
          });
          ripples(t, deltaMs);
        },
      },
      {
        // One by one, biggest first, they stack up on its head.
        ms: 2200,
        enter: () => (from = stones.map(({ view }, i) => ({ x: view.x, y: view.y, depth: inOrbit(i).depth }))),
        tick: (t) => {
          pet.pose.hover = lift * pet.scale * (1 - ease(Math.min(1, t * 2)));
          stones.forEach((stone, i) => {
            const own = clamp(t * (count + 1) * 0.92 - i, 0, 1);
            if (own === 0) {
              place(i, { x: from[i].x, y: from[i].y + Math.sin(t * 12 + i) * 2 }, from[i].depth);
              return;
            }
            const to = inPile(i, 0);
            const k = ease(own);
            place(i, {
              // Around its face, not across it.
              x:
                from[i].x +
                (to.x - from[i].x) * k +
                Math.sin(own * Math.PI) * (from[i].x < pet.x ? -50 : 50) * pet.scale,
              y: from[i].y + (to.y - from[i].y) * k - Math.sin(own * Math.PI) * 60 * pet.scale,
            });
            stone.view.rotation *= 0.85;
            stone.view.scale.set(1);
            if (own === 1 && stacked === i) {
              stacked++;
              sounds.play("clack");
              pet.effects.sparkles(to, 3, 12, [0xffffff, 0xfff1a8]);
            }
          });
        },
      },
      {
        ms: 2000,
        enter: () => {
          pet.react({ eyes: "normal", mouth: "smile", brows: "raised" }, 2000);
          pet.pose.headroom = stones.reduce((sum, { half }) => sum + half * 1.84, 0) - 20 * pet.scale;
          pet.say(pick(["Balance.", "Nobody sneeze.", "That was my trick. You're welcome."]), 1900);
        },
        tick: (t) => {
          // It holds... it sways... it's going...
          const sway = Math.sin(t * Math.PI * 5) * (0.4 + t * t * 3.4);
          stones.forEach((stone, i) => {
            place(i, inPile(i, sway));
            stone.view.scale.set(1);
            stone.view.rotation = sway * 0.02 * (i + 1);
          });
        },
      },
      {
        ms: 1700,
        enter: () => {
          done = true;
          pet.pose.headroom = 0;
          dropAll();
          // The whole pile comes down at once: one short crash of rubble.
          sounds.play("rubble");
          pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, 600);
        },
      },
      {
        ms: 1500,
        enter: () => {
          pet.react({ eyes: "half", mouth: "flat", brows: "none" }, 1500);
          pet.say(pick(["Still a rock.", "*rock noises*", "Impermanence."]), 1900);
        },
      },
    ],
    () => {
      if (!done) for (const { view } of stones) pet.effects.remove(view);
    },
  );
}

/** How high above its feet a pile starts on Pebble's head, at scale 1. */
const STONE_HEAD = 69;

/** Grows a little past its size, then settles. */
const backOut = (t: number): number => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2);

/**
 * Stone skipping, with the desktop as the lake: it lifts a flat stone, winds
 * up and flings it, and the stone hops along the floor leaving ripples until
 * it runs out of speed and sinks with a plop.
 */
function skipStone(pet: PetHandle): Activity {
  const area = pet.screens.areaAt(pet.x);
  const direction = pet.x < area.x + area.width / 2 ? 1 : -1;
  const s = pet.scale;
  const r = 19 * s;
  const half = stoneHalfHeight(r, 0.5);
  const stone = drawStone(r, pick([SLATE, SANDSTONE, ROSE]), 0, 0.5);
  const held = (): Point => {
    const { x, y } = pet.toGlobal({ x: direction * 62, y: -40 });
    return { x, y };
  };
  // The hops: each one shorter and lower than the last, as far as there's room.
  const room = Math.min(direction > 0 ? area.x + area.width - 50 - pet.x : pet.x - area.x - 50, 1100);
  const skips = 5;
  const total = room - 62 * s;
  const weights = Array.from({ length: skips + 1 }, (_, i) => Math.pow(0.76, i));
  const sum = weights.reduce((a, b) => a + b, 0);
  const hops = weights.map((weight, i) => ({
    length: (weight / sum) * total,
    height: i === 0 ? 0 : 78 * Math.pow(0.7, i - 1) * s,
    ms: 190 + 230 * Math.pow(0.82, i),
  }));
  let start: Point = { x: 0, y: 0 };
  let hop = 0;
  let sunk = false;
  const floor = (): number => pet.ground - half;

  const trail = (): void => {
    const ghost = new Graphics().ellipse(0, 0, r * 0.95, half).fill({ color: 0xffffff, alpha: 0.55 });
    ghost.stroke({ width: 2, color: 0x7d93b5, alpha: 0.5 });
    ghost.rotation = stone.rotation;
    pet.effects.thing(ghost, { x: stone.x, y: stone.y }, { lifeMs: 240, fade: "linear", grow: -0.0022 });
  };
  const trailing = every(26, trail);

  const touch = (): void => {
    const at = { x: stone.x, y: pet.ground - 2 };
    if (hop <= skips) {
      pet.effects.ripple(at, 0x7fd4ff, (62 - hop * 6) * s);
      pet.effects.splash(at, direction * 0.5, -0.75, PALETTE.water, 9 - hop, 0.28);
      pet.effects.emote({ x: at.x, y: at.y - 46 * s }, `${hop}!`, 0x2a8fd6);
      sounds.play("clack");
    }
  };

  const flight: Step[] = hops.map((own, i) => ({
    ms: own.ms,
    enter: () => {
      start = { x: stone.x, y: stone.y };
    },
    tick: (t, deltaMs) => {
      if (stone.destroyed) return;
      // The first one is the throw itself: down from where it's held, flat and fast.
      stone.position.set(
        start.x + direction * own.length * t,
        i === 0 ? start.y + (floor() - start.y) * t * t : floor() - Math.sin(t * Math.PI) * own.height,
      );
      stone.rotation = direction * (0.14 - Math.cos(t * Math.PI) * 0.16);
      trailing(t, deltaMs);
      if (i === 0) pet.pose.lean = direction * 0.2 * (1 - t);
      if (t >= 1) {
        hop++;
        touch();
      }
    },
  }));

  return new Sequence(
    [
      {
        // A good flat one. It comes out of the ground and floats up, as stones do for a rock.
        ms: 1100,
        enter: () => {
          pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, 1100);
          pet.say(pick(["Ooh. A flat one.", "Perfect skipping stone.", "Cousin, hold on tight."]), 1700);
          stone.scale.set(0);
          pet.effects.thing(stone, held(), { lifeMs: 12_000, fade: "none", front: true });
          pet.effects.dust({ x: pet.x + direction * 62 * s, y: pet.ground }, 0, -1, 5, 14);
          sounds.play("pop");
        },
        tick: (t) => {
          const to = held();
          stone.scale.set(backOut(Math.min(1, t * 2.4)));
          stone.position.set(to.x, floor() + (to.y - floor()) * ease(t));
          stone.rotation = Math.sin(t * Math.PI * 4) * 0.12 * (1 - t);
        },
      },
      {
        // The wind-up: slow back, hold.
        ms: 750,
        enter: () => pet.react({ eyes: "half", mouth: "flat", brows: "focused" }, 1400),
        tick: (t) => {
          const k = ease(Math.min(1, t * 1.5));
          pet.pose.lean = -direction * 0.24 * k;
          const to = held();
          stone.position.set(to.x - direction * 26 * s * k, to.y - 12 * s * k);
          stone.rotation = -direction * 0.35 * k;
          if (t > 0.6) stone.x += Math.sin(t * 90) * 1.2;
        },
      },
      {
        ms: 60,
        enter: () => {
          sounds.play("whoosh");
          pet.react({ eyes: "star", mouth: "grin", brows: "raised" }, 2600);
          pet.effects.dust({ x: pet.x, y: pet.ground }, 0, -1, 6, 40 * s);
        },
        tick: (t) => (pet.pose.lean = direction * (-0.24 + 0.44 * t)),
      },
      ...flight,
      {
        // And down it goes.
        ms: 700,
        enter: () => {
          const at = { x: stone.x, y: pet.ground - 2 };
          pet.effects.ripple(at, 0x7fd4ff, 70 * s);
          pet.effects.splash(at, 0, -1.1, PALETTE.water, 16, 0.2);
          sounds.play("gulp");
          sunk = true;
          pet.effects.remove(stone);
          pet.pose.lean = 0;
        },
      },
      {
        ms: 1700,
        enter: () => {
          pet.react({ eyes: "happy", mouth: "smile", brows: "none", blush: true }, 1700);
          pet.say(
            pick([
              L(`${skips} skips. Not bad, for a rock. 🪨`, `${skips} pulos. Nada mal, pra uma pedra. 🪨`),
              L("It's with the water now.", "Agora ela é da água."),
              L("That was my nephew. He loves it.", "Era meu sobrinho. Ele adora."),
            ]),
            2200,
          );
        },
      },
    ],
    () => {
      if (!sunk) pet.effects.remove(stone);
    },
  );
}

/** Pebble's garden: a quiet moment with stones, or a stone with somewhere to go. */
function zenGarden(pet: PetHandle): Activity {
  return Math.random() < 0.5 ? zenStones(pet) : skipStone(pet);
}

const CHAIR_LINE = 0xb4553a;
const MONITOR_LINE = 0x2b3048;
const WOOD_LINE = 0x7d4c2b;
const KEYBOARD_LINE = 0x9a9078;

const ink = (color: number) => ({ width: 2, color, join: "round" }) as const;

/** A darker tone of a colour, for its outline. */
const shade = (color: number, keep: number): number =>
  [16, 8, 0].reduce((sum, bits) => sum | (Math.round(((color >> bits) & 0xff) * keep) << bits), 0);

/**
 * Focus mode: the pet sits down at a little desk, with a keyboard, a
 * monitor and a glass of water, and types along with you: one paw tap per
 * key you press, and a line of "code" grows on its screen. It only learns
 * *that* a key was pressed, never which one.
 */
export function focusMode(pet: PetHandle): Activity {
  const s = pet.scale;
  const height = pet.character.height * s;
  const color = pet.character.color;
  const span = pet.screens.span;
  const side = pet.x < (span.left + span.right) / 2 ? 1 : -1; // the monitor sits towards the middle
  const halfBody = Math.max(30 * s, height * 0.42);
  const deskTop = -clamp(height * 0.36, 24 * s, 42 * s);
  // Short pets get a taller chair, so the paws and the desk never hide their face.
  const chin = -pet.character.face.mouthY * s;
  const seat = clamp(-deskTop + 19 * s - chin, 8 * s, -deskTop - 2 * s);
  const deskLeft = side > 0 ? -halfBody - 26 * s : -halfBody - 96 * s;
  const deskRight = side > 0 ? halfBody + 96 * s : halfBody + 26 * s;
  const monitorX = side * (halfBody + 52 * s);
  const glassX = -side * (halfBody + 6 * s);
  const codeColors = [0x7cf0ff, 0xffd166, 0xff8fb1, 0x8ef0a8, 0xb48cff];

  const rig = new Container(); // desk, keyboard, monitor: in front of the pet
  const back = new Graphics(); // the chair's backrest: behind the pet
  const desk = new Graphics();
  const screen = new Graphics();
  const paws = new Graphics();
  rig.addChild(desk, screen, paws);

  let pop = 0;
  let left = false;
  let tapMs = [0, 0];
  let typed = 0;
  let quietMs = 0;
  let glow = 0;
  const lines: { width: number; color: number }[] = [{ width: 0, color: codeColors[0] }];

  const drawStatic = (): void => {
    back
      .clear()
      .roundRect(-halfBody * 0.95, -height * 0.86, halfBody * 1.9, height * 0.86 + deskTop + 6 * s, 14 * s)
      .fill(0xff8a65)
      .stroke(ink(CHAIR_LINE))
      .roundRect(-halfBody * 0.7, -height * 0.8, halfBody * 1.4, 10 * s, 5 * s)
      .fill({ color: 0xffffff, alpha: 0.25 });
    desk.clear();
    // Monitor on a stand, facing out a little so we can peek at the screen.
    desk
      .rect(monitorX - 3 * s, deskTop - 14 * s, 6 * s, 14 * s)
      .fill(0x4a5068)
      .stroke(ink(MONITOR_LINE))
      .roundRect(monitorX - 14 * s, deskTop - 3 * s, 28 * s, 4 * s, 2 * s)
      .fill(0x4a5068)
      .stroke(ink(MONITOR_LINE))
      .roundRect(monitorX - 36 * s, deskTop - 58 * s, 72 * s, 46 * s, 6 * s)
      .fill(0x4a5068)
      .stroke(ink(MONITOR_LINE))
      .roundRect(monitorX - 31 * s, deskTop - 53 * s, 62 * s, 36 * s, 3 * s)
      .fill(0x1e2740);
    // A glass of water on the desk, of course.
    desk
      .poly([
        glassX - 8 * s,
        deskTop - 22 * s,
        glassX + 8 * s,
        deskTop - 22 * s,
        glassX + 6 * s,
        deskTop,
        glassX - 6 * s,
        deskTop,
      ])
      .fill({ color: 0xe8f7ff, alpha: 0.9 })
      .stroke(ink(PALETTE.outline))
      .poly([
        glassX - 7 * s,
        deskTop - 13 * s,
        glassX + 7 * s,
        deskTop - 13 * s,
        glassX + 6 * s,
        deskTop - 1,
        glassX - 6 * s,
        deskTop - 1,
      ])
      .fill({ color: PALETTE.water, alpha: 0.85 });
    // The desk: a wooden top and a front panel that hides the pet's lap.
    desk
      .roundRect(deskLeft + 6 * s, deskTop + 4 * s, deskRight - deskLeft - 12 * s, -deskTop - 4 * s, 4 * s)
      .fill(0xb97a4a)
      .stroke(ink(WOOD_LINE))
      .moveTo(deskLeft + 18 * s, deskTop * 0.45)
      .lineTo(deskRight - 18 * s, deskTop * 0.45)
      .stroke({ width: 1.5, color: 0x8a5634 })
      .roundRect(-8 * s, deskTop * 0.45 + 4 * s, 16 * s, 4 * s, 2 * s)
      .fill(0x8a5634)
      .roundRect(deskLeft, deskTop - 3 * s, deskRight - deskLeft, 9 * s, 4 * s)
      .fill(0xd99a63)
      .stroke(ink(WOOD_LINE))
      .moveTo(deskLeft + 6 * s, deskTop)
      .lineTo(deskRight - 6 * s, deskTop)
      .stroke({ width: 1.5, color: 0xffffff, alpha: 0.35 });
  };

  /** Keyboard, paws and the code on the screen, which change while typing. */
  const drawLive = (): void => {
    const kbWidth = Math.min(halfBody * 1.6, 70 * s);
    const kbTop = deskTop - 7 * s;
    paws.clear();
    paws
      .roundRect(-kbWidth / 2, kbTop, kbWidth, 7 * s, 3 * s)
      .fill(0xf4efe3)
      .stroke(ink(KEYBOARD_LINE));
    // Keys: a row of little caps, the tapped ones light up.
    const keys = 7;
    for (let i = 0; i < keys; i++) {
      const lit = (tapMs[0] > 0 && i === 2) || (tapMs[1] > 0 && i === 4);
      paws
        .roundRect(
          -kbWidth / 2 + 4 * s + i * ((kbWidth - 8 * s) / keys),
          kbTop + 1.5 * s,
          (kbWidth - 8 * s) / keys - 2 * s,
          3 * s,
          1 * s,
        )
        .fill(lit ? 0x7cf0ff : 0xd9d2c0);
    }
    // Two paws on the keys; a paw dips when it taps.
    for (const [i, dx] of [-kbWidth * 0.22, kbWidth * 0.22].entries()) {
      const dip = tapMs[i] > 0 ? 3 * s : 0;
      paws
        .ellipse(dx, kbTop - 2 * s + dip, 8 * s, 5.5 * s)
        .fill(color)
        .stroke(ink(shade(color, 0.62)));
    }

    // The code on the screen: colorful lines that grow as you type.
    screen.clear();
    const x0 = monitorX - 27 * s;
    const maxWidth = 50 * s;
    lines.slice(-6).forEach((line, row) => {
      screen
        .roundRect(
          x0 + (row % 2) * 6 * s,
          deskTop - 49 * s + row * 5.5 * s,
          Math.min(maxWidth, line.width),
          3 * s,
          1.5 * s,
        )
        .fill(line.color);
    });
    // A blinking cursor and a soft glow when typing.
    if (Math.floor(performance.now() / 400) % 2 === 0) {
      const row = Math.min(5, lines.length - 1);
      const last = lines[lines.length - 1];
      screen
        .rect(
          x0 + (row % 2) * 6 * s + Math.min(maxWidth, last.width) + 1.5 * s,
          deskTop - 49 * s + row * 5.5 * s,
          2 * s,
          3.5 * s,
        )
        .fill(0xffffff);
    }
    if (glow > 0.01)
      screen
        .roundRect(monitorX - 31 * s, deskTop - 53 * s, 62 * s, 36 * s, 3 * s)
        .fill({ color: 0x7cf0ff, alpha: glow * 0.12 });
  };

  const place = (): void => {
    const k = pop <= 0 ? 0.001 : pop * (1 + Math.sin(pop * Math.PI) * 0.12);
    rig.position.set(pet.x, pet.ground);
    rig.scale.set(k);
    back.position.set(pet.x, pet.ground);
    back.scale.set(k);
  };

  const tap = (): void => {
    left = !left;
    tapMs[left ? 0 : 1] = 90;
    glow = 1;
    typed += 1;
    quietMs = 0;
    pet.pose.scaleY = 0.97;
    const line = lines[lines.length - 1];
    line.width += randomBetween(3, 6) * s;
    if (line.width > randomBetween(30, 50) * s) {
      lines.push({ width: 0, color: pick(codeColors) });
      if (lines.length > 6) lines.shift();
    }
    if (typed % 25 === 0) pet.effects.emote(pet.headTop(), pick(["⌨️", "💻", "✨", "🔥"]));
  };

  const focused = { eyes: "half", mouth: "cat", brows: "focused" } as const;

  return new Sequence(
    [
      {
        ms: 700,
        enter: () => {
          drawStatic();
          pet.effects.thing(back, { x: pet.x, y: pet.ground }, { lifeMs: 3 * 60 * 60_000, fade: "none" });
          pet.front.addChild(rig);
          pet.say(pick(["Focus mode. 💻", "Let's get to work!", "Typing buddy reporting in!", "I'll help. ⌨️"]), 1800);
          pet.react({ eyes: "sparkle", mouth: "grin", brows: "raised" }, 900);
        },
        tick: (t) => {
          pop = ease(t);
          pet.pose.hover = seat * pop;
          place();
          drawLive();
        },
      },
      {
        // Asked for from the menu: it stays as long as you keep working
        // (up to two hours), and packs up after a few quiet minutes.
        ms: 2 * 60 * 60_000,
        enter: () => pet.takeKeys(),
        tick: (_t, deltaMs) => {
          const keys = Math.min(pet.takeKeys(), 4);
          for (let i = 0; i < keys; i++) tap();
          tapMs = tapMs.map((ms) => ms - deltaMs);
          glow = Math.max(0, glow - deltaMs / 400);
          pet.pose.scaleY += (1 - pet.pose.scaleY) * 0.2;
          pet.pose.hover = seat;
          quietMs += deltaMs;
          if (quietMs > 60_000 && quietMs - deltaMs <= 60_000) {
            pet.react({ eyes: "normal", mouth: "flat", brows: "raised" }, 1800);
            pet.say(pick(["...writer's block?", "Hello? Keep typing!", "Need help? 👀"]), 2000);
          } else {
            pet.react(focused, 300);
          }
          place();
          drawLive();
        },
        // Nobody typing for a while: pack up.
        until: () => quietMs > 3 * 60_000,
      },
      {
        ms: 600,
        enter: () => {
          pet.react({ eyes: "happy", mouth: "smile", brows: "none" }, 1000);
          pet.say(
            typed > 50
              ? L(`${typed} keys! We make a great team. 💪`, `${typed} teclas! Somos uma ótima dupla. 💪`)
              : pick(["Break time!", "Good work today.", "Done! 💾"]),
            2200,
          );
        },
        tick: (t) => {
          pop = 1 - ease(t);
          pet.pose.hover = seat * pop;
          place();
          drawLive();
        },
      },
    ],
    () => {
      pet.effects.remove(back);
      rig.destroy({ children: true });
      pet.pose.hover = 0;
      pet.pose.scaleY = 1;
    },
  );
}
/** Kaboo: a small practice spell. It goes off. Mostly where she aimed. */
function practiceSpell(pet: PetHandle): Activity {
  const wandTip = (): Point => pet.toGlobal(pet.character.wand ?? { x: 0, y: -pet.character.height });
  let target: Point = { x: pet.x, y: pet.ground - 100 };
  let backfire = false;
  return new Sequence([
    {
      ms: 1000,
      enter: () => {
        backfire = Math.random() < 0.35;
        const area = pet.screens.areaAt(pet.x);
        target = {
          x: clamp(pet.x + randomBetween(-260, 260), area.x + 60, area.x + area.width - 60),
          y: pet.ground - randomBetween(80, 220),
        };
        pet.react({ eyes: "normal", mouth: "flat", brows: "focused" }, 1000);
        pet.say(pick(["Practice spell, take one!", "Tiny explosion. Very tiny. Promise.", "Fire, please!"]), 1500);
      },
      tick: every(110, () => pet.effects.charge(wandTip(), 40)),
    },
    {
      ms: 500,
      enter: () => {
        if (backfire) {
          pet.effects.explosion(wandTip());
          pet.effects.dust(wandTip(), 0, -1, 10);
        } else {
          pet.effects.bolt(wandTip(), target, 350, 0xff8a4c, () => {
            pet.effects.puff(target, 1.7);
            pet.effects.ring(target, 0xffb347, 70, 420, 4);
            pet.effects.sparkles(target, 18, 26, [0xff7b3d, 0xffb347, 0xffe08a, 0xffffff]);
          });
        }
      },
      tick: (t) => (pet.pose.lean = (backfire ? 0.15 : -0.06) * Math.sin(t * Math.PI)),
    },
    {
      ms: 1800,
      enter: () => {
        if (backfire) {
          pet.react({ eyes: "dizzy", mouth: "wavy", brows: "none", sweat: true }, 1800);
          pet.say(
            pick([
              "*cough* ...that was on purpose.",
              "Okay. Okay. Wrong end of the wand.",
              "My eyebrows! ...still there. Phew.",
            ]),
            2000,
          );
        } else {
          pet.react({ eyes: "star", mouth: "laugh", brows: "none" }, 1800);
          pet.say(pick(["Bullseye! 🔥", "Getting better every day!", "Next time: a BIG one."]), 1800);
        }
      },
    },
  ]);
}

/**
 * Aracnídeo climbs a thread, turns upside down as spiders do, and weaves a
 * web beside it that catches the morning dew.
 */
function dewCatcher(pet: PetHandle): Activity {
  const height = 150 * pet.scale;
  const area = pet.screens.areaAt(pet.x);
  const side = pet.x < area.x + area.width / 2 ? 1 : -1;
  const web = drawWeb(46);
  let thread: Thread | null = null;
  let upsideDown = false;
  return new Sequence(
    [
      {
        ms: 1300,
        enter: () => {
          thread = hangThread(pet, () => (upsideDown ? pet.toGlobal({ x: 0, y: -13 }) : pet.headTop()));
          pet.react({ eyes: "sparkle", mouth: "grin", brows: "focused" }, 1300);
          pet.say(pick(["Up we go! 🕷️", "Time to catch some dew."]), 1500);
        },
        // Hand over hand over hand over hand...
        tick: (t) => (pet.pose.hover = height * (ease(t) + Math.sin(t * Math.PI * 8) * 0.015)),
      },
      {
        ms: 450,
        enter: () => (upsideDown = true),
        tick: (t) => (pet.pose.spin = ease(t) * Math.PI),
      },
      {
        ms: 2600,
        enter: () => {
          web.scale.set(0);
          const at = { x: pet.x + side * 125 * pet.scale, y: pet.ground - height - 40 * pet.scale };
          pet.effects.thing(web, at, { lifeMs: 20_000, fade: "none" });
          pet.react({ eyes: "happy", mouth: "smile", brows: "none" }, 2600);
        },
        tick: (t) => {
          pet.pose.lean = Math.sin(t * Math.PI * 4) * 0.12;
          if (web.destroyed) return;
          web.scale.set(ease(Math.min(1, t * 1.6)) * pet.scale);
          web.rotation = (1 - ease(Math.min(1, t * 1.6))) * 2;
        },
      },
      {
        ms: 1500,
        enter: () => {
          pet.effects.sparkles(web.position, 10, 40 * pet.scale, [0xbfe9ff, 0xffffff]);
          pet.react({ eyes: "star", mouth: "laugh", brows: "none" }, 1500);
          pet.say(pick(["Fresh dew! A necklace the morning made. 💧", "Look, water! It grows on webs."]), 2200);
        },
        tick: (t) => (pet.pose.lean = Math.sin(t * Math.PI * 2) * 0.08),
      },
      {
        ms: 420,
        enter: () => {
          thread?.cut();
          pet.effects.remove(web);
          pet.react({ eyes: "squeeze", mouth: "grin", brows: "none" }, 420);
        },
        tick: (t) => {
          pet.pose.lean = 0;
          pet.pose.spin = (1 + ease(t)) * Math.PI;
          pet.pose.hover = height * (1 - t * t);
        },
      },
      {
        ms: 600,
        enter: () => {
          pet.pose.spin = 0;
          pet.effects.dust({ x: pet.x, y: pet.ground }, 0, -1, 6, 34 * pet.scale);
          pet.react({ eyes: "happy", mouth: "grin", brows: "none" }, 900);
        },
        tick: (t) => (pet.pose.scaleY = 1 - Math.sin(t * Math.PI) * 0.18),
      },
    ],
    () => {
      thread?.cut();
      pet.effects.remove(web);
    },
  );
}

/** Nix digs a burrow in the ground and hides in it: only two eyes in the dark give it away. */
function denInTheGround(pet: PetHandle): Activity {
  const area = pet.screens.areaAt(pet.x);
  const home = pet.x;
  const side = home < area.x + area.width / 2 ? 1 : -1;
  const door = home + side * 125 * pet.scale;
  const burrow = drawBurrow();
  const eyes = new Graphics();
  const height = (k: number): void => {
    if (!burrow.destroyed) burrow.scale.y = Math.max(0.001, k) * pet.scale;
  };
  const digging = every(190, () => {
    earthBurst(pet, door, 3);
    sounds.play("rubble");
  });
  /** Where it looks and how open its eyes are over the time it hides. */
  const watch = (t: number): void => {
    if (eyes.destroyed) return;
    const looks = [0, -1, -1, 1, 1, 0, 0];
    const at = Math.min(looks.length - 1, Math.floor(t * looks.length));
    const into = t * looks.length - at;
    const from = looks[Math.max(0, at - 1)];
    const look = from + (looks[at] - from) * ease(Math.min(1, into * 4));
    const blink = into > 0.8 ? Math.abs(into - 0.9) * 10 : 1;
    drawPeek(eyes, Math.min(1, t * 12) * blink, { x: look, y: 0 });
  };
  return new Sequence(
    [
      {
        ms: 1500,
        enter: () => {
          raiseBurrow(pet, burrow, door);
          pet.say(pick(["This spot. Perfect dirt.", "Digging time! 🐾"]), 1500);
          pet.react({ eyes: "squeeze", mouth: "grin", brows: "focused" }, 1500);
        },
        tick: (t, deltaMs) => {
          digging(t, deltaMs);
          height(ease(t));
          pet.pose.lean = side * (0.16 + Math.sin(t * Math.PI * 16) * 0.05);
          pet.pose.hover = Math.abs(Math.sin(t * Math.PI * 8)) * 4 * pet.scale;
        },
      },
      { ms: 200, enter: () => ((pet.pose.lean = 0), (pet.pose.hover = 0)) },
      throughTheHole(pet, home, door, true),
      {
        ms: 5200,
        enter: () => {
          pet.pose.alpha = 0;
          pet.pose.hover = 0;
          earthBurst(pet, door, 5);
          eyes.scale.set(pet.scale);
          const at = { x: door + HOLE.x * pet.scale, y: pet.ground + (HOLE.y + 2) * pet.scale };
          pet.effects.thing(eyes, at, { lifeMs: 20_000, fade: "none" });
          pet.say(pick(["Nobody here. Just dirt.", "You can't see me. I'm a molehill."]), 2600);
        },
        tick: watch,
      },
      {
        ...throughTheHole(pet, door, home, false),
        enter: () => {
          pet.effects.remove(eyes);
          sounds.play("pop");
          earthBurst(pet, door, 10);
          pet.react({ eyes: "happy", mouth: "laugh", brows: "none" }, 1500);
          pet.say(pick(["Surprise! It was me all along! 🦊", "Boo! Did you miss me?"]), 2200);
        },
      },
      {
        ms: 900,
        enter: () => {
          pet.pose.alpha = 1;
          pet.pose.hover = 0;
          pet.pose.scaleX = 1;
          pet.effects.dust({ x: pet.x, y: pet.ground }, 0, -1, 5, 26 * pet.scale);
        },
        tick: (t) => {
          pet.pose.scaleY = 1 - Math.sin(Math.min(1, t * 3) * Math.PI) * 0.16;
          height(1 - ease(t));
        },
      },
    ],
    () => {
      pet.effects.remove(burrow);
      pet.effects.remove(eyes);
    },
  );
}

const HOBBIES: Record<string, (pet: PetHandle) => Activity> = {
  mage: practiceSpell,
  droplet: (pet) => pick([bubbles, bubbleRide])(pet),
  mochi: snack,
  cloud: thunderstorm,
  elf: spellCollection,
  frog: flyCatcher,
  penguin: bellySlide,
  slime: mitosis,
  ghost: (pet) => pick([haunt, threeKnocks])(pet),
  rock: zenGarden,
  spider: dewCatcher,
  fox: denInTheGround,
  reindeer: azulHobby,
};

export function startHobby(pet: PetHandle): Activity {
  return (HOBBIES[pet.character.id] ?? bubbles)(pet);
}
