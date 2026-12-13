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
import { PALETTE } from "./palette";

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
}

export interface Pose {
  /** Height above the floor, in px. */
  hover: number;
  lean: number;
  scaleX: number;
  scaleY: number;
  alpha: number;
}

export const NEUTRAL_POSE: Readonly<Pose> = { hover: 0, lean: 0, scaleX: 1, scaleY: 1, alpha: 1 };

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
        pet.effects.soapBubble(pet.mouth(), randomBetween(-0.04, 0.04));
      }),
    },
    { ms: 900, enter: () => pet.react({ eyes: "sparkle", mouth: "grin", brows: "none" }, 900) },
  ]);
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
        ms: 500,
        enter: () => pet.react({ eyes: "squeeze", mouth: "inhale", brows: "none" }, 500),
        tick: (t) => (pet.pose.scaleX = 1 + Math.sin(t * Math.PI) * 0.15),
      },
      {
        ms: 1400,
        enter: () => {
          pet.effects.remove(food);
          pet.effects.crumbs({ x: target, y: pet.ground - 10 }, 0xd9a066);
          pet.react({ eyes: "happy", mouth: "full", brows: "none", puffed: true }, 1400);
          pet.say(pick(["Nom! 😋", "Delicious!", "*munch munch*"]), 1500);
        },
        tick: (t) => (pet.pose.scaleY = 1 + Math.sin(t * Math.PI * 4) * 0.05),
      },
    ],
    () => pet.effects.remove(food),
  );
}

function thunderstorm(pet: PetHandle): Activity {
  const rain = every(70, () => pet.effects.rain(pet.toGlobal({ x: 0, y: -8 }), 60 * pet.scale));
  let targetX = pet.x;
  return new Sequence([
    {
      ms: 900,
      enter: () => pet.say(pick(["Storm incoming! ⛈️", "Feeling a bit... charged. ⚡"]), 1500),
      tick: (t) => (pet.pose.hover = ease(t) * 140),
    },
    {
      ms: 2600,
      enter: () => {
        const area = pet.screens.areaAt(pet.x);
        targetX = clamp(pet.cursor?.x ?? pet.x, area.x + 60, area.x + area.width - 60);
      },
      tick: (t, deltaMs) => {
        rain(t, deltaMs);
        pet.walkTowards(targetX, 0.25, deltaMs);
        pet.pose.hover = 140 + Math.sin(t * Math.PI * 4) * 6;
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
        pet.say(pick(["ZAP! ⚡", "Bzzzt! Drink water! ⚡", "Thunder says: hydrate!"]), 1800);
        if (cursor) pet.pushCursor(Math.sign(cursor.x - pet.x || 1) * randomBetween(40, 70), randomBetween(20, 50));
      },
    },
    { ms: 900, tick: (t) => (pet.pose.hover = 140 * (1 - ease(t))) },
  ]);
}

function pearls(pet: PetHandle): Activity {
  return new Sequence([
    {
      ms: 700,
      enter: () => {
        pet.react({ eyes: "squeeze", mouth: "full", brows: "none", puffed: true }, 700);
        pet.say("Pearl fountain! 🧋", 1500);
      },
      tick: (t) => (pet.pose.lean = Math.sin(t * 50) * 0.06),
    },
    {
      ms: 1100,
      enter: () => pet.react({ eyes: "happy", mouth: "grin", brows: "none" }, 1600),
      tick: every(110, () => {
        pet.effects.ball(pet.mouth(), randomBetween(-0.3, 0.3), randomBetween(-0.85, -0.55), 0x4a2f24, 4.5);
      }),
    },
    { ms: 1400 },
  ]);
}

function arcaneBlast(pet: PetHandle): Activity {
  const staffTip = (): Point => pet.toGlobal({ x: 46, y: -106 });
  let target: Point = { x: pet.x, y: pet.ground - 200 };
  const charge = every(90, () => pet.effects.charge(staffTip(), 70));
  const circle = every(400, () => pet.effects.ring({ x: pet.x, y: pet.ground - 2 }, 0xb48cff, 60 * pet.scale, 500, 2));
  return new Sequence([
    {
      ms: 1500,
      enter: () => {
        const area = pet.screens.areaAt(pet.x);
        target = pet.cursor ?? {
          x: randomBetween(area.x + 100, area.x + area.width - 100),
          y: randomBetween(area.y + 100, area.y + area.height - 150),
        };
        pet.react({ eyes: "wide", mouth: "o", brows: "focused" }, 1500);
        pet.say(pick(["Ex... plo... SION! ✨", "Behold, a thousand years of magic!", "Stand back, mortal."]), 2000);
      },
      tick: (t, deltaMs) => {
        charge(t, deltaMs);
        circle(t, deltaMs);
        pet.pose.lean = -0.08 * ease(t);
        pet.pose.hover = ease(t) * 8;
      },
    },
    {
      ms: 600,
      enter: () =>
        pet.effects.bolt(staffTip(), target, 450, 0xb48cff, () => {
          pet.effects.explosion(target);
          const cursor = pet.cursor;
          if (cursor) {
            const dx = cursor.x - target.x;
            const dy = cursor.y - target.y;
            const distance = Math.hypot(dx, dy);
            if (distance < 320) {
              const push = 140 * (1 - distance / 320) + 30;
              pet.pushCursor((dx / (distance || 1)) * push, (dy / (distance || 1)) * push);
            }
          }
        }),
      tick: (t) => (pet.pose.lean = -0.08 + t * 0.16),
    },
    {
      ms: 1600,
      enter: () => {
        pet.react({ eyes: "star", mouth: "laugh", brows: "none" }, 1600);
        pet.say(pick(["Hehe, oops. ✨", "Still got it.", "Was that too much? ...No."]), 1800);
      },
      tick: (t) => {
        pet.pose.lean = 0.08 * (1 - t);
        pet.pose.hover = 8 * (1 - t);
      },
    },
  ]);
}

function flyCatcher(pet: PetHandle): Activity {
  const head = pet.headTop();
  const center = { x: head.x + randomBetween(-70, 70), y: head.y - randomBetween(30, 70) };
  const fly = new Graphics()
    .ellipse(-3, -4, 3.5, 2.5)
    .ellipse(3, -4, 3.5, 2.5)
    .fill({ color: 0xffffff, alpha: 0.7 })
    .circle(0, 0, 3.2)
    .fill(0x2b2b3a);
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
            { x: center.x - 200, y: center.y },
            {
              lifeMs: 20_000,
              fade: "none",
              tick: (p, deltaMs) => {
                if (caught) return;
                phase += deltaMs / 260;
                const goal = { x: center.x + Math.cos(phase) * 40, y: center.y + Math.sin(phase * 1.7) * 18 };
                p.view.x += (goal.x - p.view.x) * 0.05 + randomBetween(-1.5, 1.5);
                p.view.y += (goal.y - p.view.y) * 0.05 + randomBetween(-1.5, 1.5);
                p.view.scale.y = Math.random() < 0.5 ? 1 : 0.85; // Buzzing wings.
              },
            },
          );
          pet.effects.thing(tongue, { x: 0, y: 0 }, { lifeMs: 20_000, fade: "none" });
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
        pet.pose.hover = ease(t) * 14;
      },
    },
    {
      ms: 4000,
      tick: (_t, deltaMs) => {
        const limit = direction > 0 ? area.x + area.width - 60 : area.x + 60;
        pet.setX(clamp(pet.x + direction * speed * deltaMs, Math.min(limit, pet.x), Math.max(limit, pet.x)));
        speed *= Math.pow(0.9985, deltaMs);
        if (Math.random() < 0.4) pet.effects.snow({ x: pet.x - direction * 30, y: pet.ground - randomBetween(0, 10) });
      },
      until: () => speed < 0.06 || Math.abs(pet.x - (direction > 0 ? area.x + area.width - 60 : area.x + 60)) < 1,
    },
    {
      ms: 400,
      tick: (t) => {
        pet.pose.lean = direction * 1.45 * (1 - ease(t));
        pet.pose.hover = 14 * (1 - ease(t));
      },
    },
    { ms: 800, enter: () => pet.react({ eyes: "happy", mouth: "laugh", brows: "none" }, 800) },
  ]);
}

function mitosis(pet: PetHandle): Activity {
  const color = pet.character.traits.goo ?? 0x8ef0a8;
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
        enter: () => pet.say(pick(["Mitosis! 🟢", "Divide and conquer!", "There's more of me!"]), 1500),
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
          pet.say(pick(["...and we're back.", "One slime again! 🟢"]), 1500);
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

function meditate(pet: PetHandle): Activity {
  return new Sequence([
    {
      ms: 3500,
      enter: () => {
        pet.react({ eyes: "closed", mouth: "flat", brows: "none" }, 3500);
        pet.say("...", 3000);
      },
    },
    {
      ms: 2000,
      enter: () =>
        pet.say(
          pick([
            "Still a rock.",
            "I have achieved inner peace. 🪨",
            "*rock noises*",
            "That was my trick. You're welcome.",
          ]),
          2200,
        ),
    },
  ]);
}

/**
 * Focus mode: the pet pulls up a chair and a laptop and types along with
 * you, one paw tap per key you press. It only learns *that* a key was
 * pressed, never which one.
 */
export function focusMode(pet: PetHandle): Activity {
  const s = pet.scale;
  const height = pet.character.height * s;
  const color = pet.character.color;
  const seat = 16 * s; // how high the chair lifts the pet
  const side = pet.x < (pet.screens.span.left + pet.screens.span.right) / 2 ? 1 : -1; // laptop faces the middle
  const laptopX = pet.x + side * (height * 0.42 + 26 * s);

  const chair = new Graphics();
  const laptop = new Graphics();
  const paws = new Graphics();
  let slide = 0; // 0 hidden, 1 in place
  let left = false;
  let tapMs = [0, 0];
  let typed = 0;
  let quietMs = 0;
  let glow = 0;

  const draw = (): void => {
    const ground = pet.ground;
    const offset = (1 - slide) * 220 * -side;
    // Chair: a seat under the pet and a backrest on the far side.
    const cx = pet.x + offset;
    const back = cx - side * height * 0.42;
    chair
      .clear()
      .roundRect(cx - height * 0.4, ground - seat, height * 0.8, 6 * s, 3 * s)
      .fill(0x6b4f3a)
      .rect(cx - 3 * s, ground - seat + 6 * s, 6 * s, seat - 6 * s)
      .fill(0x4a3729)
      .roundRect(back - 4 * s, ground - seat - height * 0.55, 8 * s, height * 0.55, 3 * s)
      .fill(0x6b4f3a)
      .ellipse(cx, ground - 1, height * 0.3, 3 * s)
      .fill({ color: 0x000000, alpha: 0.18 });

    // Laptop on a little stand, lid towards the pet.
    const lx = laptopX - offset;
    const top = ground - 30 * s;
    laptop
      .clear()
      .rect(lx - 2 * s, top, 4 * s, 30 * s)
      .fill(0x4a3729)
      .roundRect(lx - 26 * s, top - 4 * s, 52 * s, 5 * s, 2 * s)
      .fill(0x2b2f45)
      .moveTo(lx + side * 22 * s, top - 4 * s)
      .lineTo(lx + side * 30 * s, top - 34 * s)
      .stroke({ width: 4 * s, color: 0x2b2f45, cap: "round" })
      .moveTo(lx + side * 23 * s, top - 7 * s)
      .lineTo(lx + side * 29 * s, top - 31 * s)
      .stroke({ width: 2 * s, color: 0x7cf0ff, alpha: 0.35 + glow * 0.5, cap: "round" });

    // Two paws on the keyboard; a paw dips when it taps.
    paws.clear();
    if (slide > 0.95) {
      for (const [i, dx] of [-9, 9].entries()) {
        const dip = tapMs[i] > 0 ? 4 * s : 0;
        paws
          .ellipse(lx + dx * s - side * 4 * s, top - 9 * s + dip, 6 * s, 4.5 * s)
          .fill(color)
          .stroke({ width: 2, color: PALETTE.outline });
      }
    }
  };

  const tap = (): void => {
    left = !left;
    tapMs[left ? 0 : 1] = 90;
    glow = 1;
    typed += 1;
    quietMs = 0;
    pet.pose.scaleY = 0.97;
    if (typed % 25 === 0) pet.effects.emote(pet.headTop(), pick(["⌨️", "💻", "✨", "🔥"]));
    else if (Math.random() < 0.08) pet.effects.emote({ x: laptopX, y: pet.ground - 70 * s }, "tap", 0x7cf0ff);
  };

  const focused = { eyes: "half", mouth: "cat", brows: "focused" } as const;

  return new Sequence(
    [
      {
        ms: 900,
        enter: () => {
          pet.effects.thing(chair, { x: 0, y: 0 }, { lifeMs: 600_000, fade: "none" });
          pet.effects.thing(laptop, { x: 0, y: 0 }, { lifeMs: 600_000, fade: "none" });
          pet.effects.thing(paws, { x: 0, y: 0 }, { lifeMs: 600_000, fade: "none" });
          pet.say(pick(["Focus mode. 💻", "Let's get to work!", "Typing buddy reporting in!", "I'll help. ⌨️"]), 1800);
          pet.react({ eyes: "sparkle", mouth: "grin", brows: "raised" }, 900);
        },
        tick: (t) => {
          slide = ease(t);
          pet.pose.hover = seat * ease(Math.min(1, t * 1.5));
          draw();
        },
      },
      {
        ms: randomBetween(45_000, 90_000),
        enter: () => pet.takeKeys(),
        tick: (_t, deltaMs) => {
          const keys = Math.min(pet.takeKeys(), 4);
          for (let i = 0; i < keys; i++) tap();
          tapMs = tapMs.map((ms) => ms - deltaMs);
          glow = Math.max(0, glow - deltaMs / 400);
          pet.pose.scaleY += (1 - pet.pose.scaleY) * 0.2;
          pet.pose.hover = seat;
          quietMs += deltaMs;
          if (quietMs > 9000 && quietMs - deltaMs <= 9000) {
            pet.react({ eyes: "normal", mouth: "flat", brows: "raised" }, 1800);
            pet.say(pick(["...writer's block?", "Hello? Keep typing!", "Need help? 👀"]), 2000);
          } else {
            pet.react(focused, 300);
          }
          draw();
        },
        // Nobody typing for a while: pack up.
        until: () => quietMs > 25_000,
      },
      {
        ms: 1000,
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
          slide = 1 - ease(t);
          pet.pose.hover = seat * (1 - ease(Math.min(1, t * 2)));
          draw();
        },
      },
    ],
    () => {
      pet.effects.remove(chair);
      pet.effects.remove(laptop);
      pet.effects.remove(paws);
      pet.pose.hover = 0;
      pet.pose.scaleY = 1;
    },
  );
}

const HOBBIES: Record<string, (pet: PetHandle) => Activity> = {
  droplet: bubbles,
  mochi: snack,
  cloud: thunderstorm,
  boba: pearls,
  elf: arcaneBlast,
  frog: flyCatcher,
  penguin: bellySlide,
  slime: mitosis,
  ghost: haunt,
  rock: meditate,
};

export function startHobby(pet: PetHandle): Activity {
  return (HOBBIES[pet.character.id] ?? bubbles)(pet);
}
