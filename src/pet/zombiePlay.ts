/**
 * What Remi does with his afterlife: his three hobbies (following a light,
 * putting his arm back on, a brain made of jelly), his ultimate (the whole
 * gang comes out of the ground) and how he comes and goes, always through the floor.
 */
import { Container, Graphics } from "pixi.js";

import { clamp, pick, randomBetween } from "../shared/math";
import type { Face } from "./Face";
import { ease, Sequence, type Activity, type PetHandle, type Step } from "./hobbies";
import { easeIn, easeOut, overshoot, part, Props, stageFor, type Stage } from "./showKit";
import { sounds } from "./sounds";
import {
  drawBrain,
  drawBulb,
  drawBulbGlow,
  drawForearm,
  drawHole,
  drawLooseArm,
  drawMound,
  drawTombstone,
  EARTH_EDGE,
  EARTHS,
  REMI,
} from "./zombieArt";
import {
  armInHand,
  reachFor,
  STAND,
  ZombieBody,
  zombieFriend,
  type ArmPose,
  type FrontPose,
  type Grip,
  type ZombiePose,
} from "./zombieBody";

const PI = Math.PI;
const PROP = { lifeMs: 60_000, fade: "none" } as const;

/** Remi himself, unless he's wearing one of the user's pictures. */
const remi = (pet: PetHandle): ZombieBody | null => (pet.body instanceof ZombieBody ? pet.body : null);
const hold = (pet: PetHandle, pose: ZombiePose | null, snap = false): void => remi(pet)?.hold(pose, snap);
/** Puts something in his hands. With a picture there are no hands, so it's thrown away. */
function give(pet: PetHandle, item: Container, grip: Grip = "chest"): void {
  const body = remi(pet);
  if (body) body.give(item, grip);
  else item.destroy({ children: true });
}
/** Hands empty, both feet on the floor, and moving on his own again. */
export function pullTogether(pet: PetHandle): void {
  const body = remi(pet);
  body?.hold(null);
  body?.give(null);
  body?.bury(0);
}

const front = (left: ArmPose, right: ArmPose, rest: Partial<FrontPose> = {}): FrontPose => ({
  view: "front",
  ...rest,
  arms: [left, right],
});
const LOOSE: ArmPose = { out: 0.4, bend: 0 };
const GONE: ArmPose = { out: 0.45, bend: 0, off: true };
/** A hand up in the air, going from side to side. */
const waving = (ms: number): ArmPose => ({ out: 2.2, bend: 0.45 + Math.sin(ms / 110) * 0.28, over: true });

/** Takes a prop away, even one that never made it to the screen. */
function discard(pet: PetHandle, prop: Container): void {
  if (prop.destroyed) return;
  if (prop.parent) pet.effects.remove(prop);
  else prop.destroy({ children: true });
}

/** Earth thrown up where something comes through the floor. */
function dig(pet: PetHandle, x: number, amount: number, y = pet.ground): void {
  pet.effects.chips({ x, y: y - 6 }, 0, -1, amount * 2, [...EARTHS], EARTH_EDGE);
  pet.effects.dust({ x, y }, 0, -1, Math.ceil(amount / 2), 40 * pet.scale);
}

// --- Hobbies ---------------------------------------------------------------------

/** A light! He has to go to it. He doesn't know why, and by the time he gets there he doesn't care. */
export function towardsTheLight(pet: PetHandle): Activity {
  const s = pet.scale;
  const area = pet.screens.areaAt(pet.x);
  const side = pet.x < area.x + area.width / 2 ? 1 : -1;
  const spot = clamp(pet.x + side * 260 * s, area.x + 70 * s, area.x + area.width - 70 * s);
  const lamp = new Container();
  const glow = drawBulbGlow();
  lamp.addChild(glow, drawBulb(44));
  let clock = 0;
  const shine = (light: Container): void => {
    if (!light.destroyed) light.scale.set(1 + Math.sin(clock / 240) * 0.07);
  };
  const hug = (sway: number): FrontPose =>
    front({ out: 0.85, bend: -1.75, over: true }, { out: 0.85, bend: -1.75, over: true }, { head: sway, lean: sway });
  let small: Graphics | null = null;
  return new Sequence(
    [
      {
        ms: 1300,
        enter: () => {
          pet.effects.thing(lamp, { x: spot, y: pet.ground - 84 * s }, PROP);
          lamp.scale.set(s * 0.8);
          lamp.alpha = 0;
          sounds.play("click");
          pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, 1300);
          pet.say(pick(["Ooh. A light. 💡", "Do you see that? It's... so... bright..."]), 2200);
        },
        tick: (t, deltaMs) => {
          clock += deltaMs;
          shine(glow);
          if (!lamp.destroyed) lamp.alpha = ease(Math.min(1, t * 3));
          hold(pet, { ...STAND, head: side * 0.1 * ease(Math.min(1, t * 2)) });
        },
      },
      {
        ms: 9000,
        enter: () => {
          remi(pet)?.march();
          pet.react({ eyes: "star", mouth: "drool", brows: "none" }, 9000);
          pet.say(pick(["Must... go... to the light...", "Liiiiight..."]), 2600);
        },
        tick: (_t, deltaMs) => {
          clock += deltaMs;
          shine(glow);
          if (!lamp.destroyed) lamp.rotation = Math.sin(clock / 600) * 0.05;
        },
        until: (deltaMs) => pet.walkTowards(spot - side * 30 * s, 0.07 * s, deltaMs),
      },
      {
        // Got it. It's his now.
        ms: 3600,
        enter: () => {
          pet.effects.sparkles({ x: spot, y: pet.ground - 84 * s }, 10, 34 * s, [0xffe27a, 0xfff3b0, 0xffffff]);
          discard(pet, lamp);
          const bulb = new Container();
          small = drawBulbGlow();
          bulb.addChild(small, drawBulb());
          bulb.scale.set(0.6);
          bulb.position.set(0, -35);
          hold(pet, hug(0));
          give(pet, bulb);
          sounds.play("pop");
          pet.react({ eyes: "happy", mouth: "cat", brows: "none", blush: true }, 3600);
          pet.say(pick(["So warm... like a tiny sun. ♥", "Mine. Little light. Mine. ♥"]), 2600);
        },
        tick: (_t, deltaMs) => {
          clock += deltaMs;
          if (small) shine(small);
          hold(pet, hug(Math.sin(clock / 420) * 0.06));
        },
      },
      {
        ms: 1500,
        enter: () => {
          small = null;
          pullTogether(pet);
          sounds.play("click");
          pet.effects.sparkles(pet.toGlobal({ x: 0, y: -36 }), 6, 18 * s, [0xffe27a, 0xffffff]);
          pet.react({ eyes: "half", mouth: "o", brows: "raised" }, 1500);
          pet.say(pick(["It went out. ...What was I doing?", "Oh. It was a light bulb. I knew that."]), 2200);
        },
      },
    ],
    () => {
      small = null;
      pullTogether(pet);
      discard(pet, lamp);
    },
  );
}

/** His arm falls off. It happens. He picks it up and clicks it back in. */
export function armBackOn(pet: PetHandle): Activity {
  const s = pet.scale;
  const loose = drawLooseArm();
  /** Where it drops, next to his other hand. */
  const rest = { x: -21, y: -5, turn: 1.32 };
  const place = (t: number): void => {
    if (loose.destroyed) return;
    const u = 1 - t;
    loose.position.set(
      pet.x + (21 * u + rest.x * t) * s,
      pet.ground + (-37 * u + rest.y * t - Math.sin(t * PI) * 46) * s,
    );
    loose.rotation = -0.45 * u + (rest.turn - PI * 2) * t;
  };
  let clock = 0;
  return new Sequence(
    [
      {
        ms: 500,
        enter: () => pet.react({ eyes: "normal", mouth: "flat", brows: "raised" }, 500),
        tick: (t) => hold(pet, front(LOOSE, { out: 0.4 + Math.sin(t * PI * 5) * 0.14, bend: 0 })),
      },
      {
        ms: 620,
        enter: () => {
          hold(pet, front(LOOSE, GONE), true);
          loose.scale.set(s);
          pet.effects.thing(loose, { x: pet.x, y: pet.ground }, { ...PROP, front: true });
          place(0);
          sounds.play("pop");
          pet.react({ eyes: "wide", mouth: "o", brows: "worried" }, 1500);
        },
        tick: (t) => place(t),
      },
      {
        ms: 1100,
        enter: () => {
          sounds.play("clack");
          pet.effects.dust({ x: pet.x - 28 * s, y: pet.ground }, 0, -1, 3, 14 * s);
          hold(pet, front(LOOSE, GONE, { head: -0.12 }));
          pet.say(pick(["Oops. There goes the arm. Again.", "Not again... Nobody move."]), 2000);
        },
      },
      {
        ms: 620,
        enter: () => {
          hold(pet, front({ out: 0.92, bend: 0, over: true }, GONE, { lean: -0.62, head: 0.12, y: 8 }));
          pet.react({ eyes: "half", mouth: "flat", brows: "focused" }, 1800);
        },
      },
      {
        ms: 1000,
        enter: () => {
          discard(pet, loose);
          give(pet, armInHand(), "left");
          hold(pet, front({ out: 1.2, bend: 0.9, over: true }, GONE, { head: -0.05 }));
          pet.say(pick(["Got you.", "Come here, you."]), 1300);
        },
      },
      {
        ms: 420,
        enter: () => hold(pet, front(reachFor(-1, { x: 5, y: -42 }), GONE, { head: 0.08 })),
      },
      {
        // Clack!
        ms: 2100,
        enter: () => {
          remi(pet)?.give(null);
          hold(pet, front(LOOSE, LOOSE), true);
          sounds.play("clack");
          const lines = new Graphics();
          for (const angle of [-1.5, -0.9, -0.3, 0.3]) {
            const [x, y] = [Math.cos(angle), Math.sin(angle)];
            lines.moveTo(x * 11, y * 11).lineTo(x * 20, y * 20);
          }
          lines.stroke({ width: 2.6, color: 0xf58a3c, cap: "round" });
          lines.scale.set(s);
          pet.effects.thing(lines, pet.toGlobal({ x: 20, y: -46 }), { lifeMs: 420, front: true });
          pet.react({ eyes: "happy", mouth: "grin", brows: "none", blush: true }, 2100);
          pet.say(pick(["Clack! Good as new. Good as old, at least.", "Clack! See? Some assembly required."]), 2600);
        },
        tick: (t, deltaMs) => {
          clock += deltaMs;
          if (t > 0.18) hold(pet, front(LOOSE, waving(clock), { head: 0.05 }));
        },
      },
    ],
    () => {
      pullTogether(pet);
      discard(pet, loose);
    },
  );
}

/** Both hands to his mouth, folded all the way up. */
const EATING: ArmPose = { out: 0.55, bend: -3.08, over: true };

/** Pulls a brain out of his pocket and eats it. It's jelly. He checked. */
export function brainSnack(pet: PetHandle): Activity {
  const s = pet.scale;
  let clock = 0;
  const serve = (bites: number): void => {
    const brain = drawBrain(bites);
    brain.position.set(0, -52);
    give(pet, brain);
  };
  const bite = (bites: number): Step => ({
    ms: 1250,
    enter: () => {
      serve(bites);
      sounds.play("chomp");
      pet.effects.crumbs(pet.toGlobal({ x: 0, y: -54 }), 0xf9a8c0);
      pet.react({ eyes: "closed", mouth: "full", brows: "none", puffed: true }, 1250);
    },
    tick: (t) => {
      const chew = Math.abs(Math.sin(t * PI * 4));
      hold(pet, front(EATING, EATING, { head: chew * 0.025, y: chew * 0.6 }));
    },
  });
  return new Sequence(
    [
      {
        ms: 750,
        enter: () => {
          hold(pet, front(LOOSE, reachFor(1, { x: 11, y: -26 }), { head: 0.08 }));
          pet.react({ eyes: "half", mouth: "smile", brows: "raised" }, 750);
        },
      },
      {
        ms: 1600,
        enter: () => {
          const brain = drawBrain();
          brain.position.set(0, 22);
          brain.rotation = 2.7;
          hold(pet, front(LOOSE, { out: 1.5, bend: 1.2, over: true }));
          give(pet, brain, "right");
          sounds.play("pop");
          pet.react({ eyes: "sparkle", mouth: "drool", brows: "none" }, 1600);
          pet.say(pick(["Brain break! 🧠", "Snack time. It's strawberry jelly. I checked. 🧠"]), 2300);
        },
      },
      {
        ms: 350,
        enter: () => {
          serve(0);
          hold(pet, front(EATING, EATING));
        },
      },
      bite(1),
      bite(2),
      {
        ms: 2400,
        enter: () => {
          pullTogether(pet);
          sounds.play("gulp");
          pet.effects.crumbs(pet.toGlobal({ x: 0, y: -54 }), 0xf9a8c0);
          pet.react({ eyes: "heart", mouth: "cat", brows: "none", blush: true }, 2400);
          pet.say(
            pick([
              "Mmm. I feel smarter already.",
              "Braaains... with whipped cream, next time.",
              "Your brain is mostly water, by the way. Feed it.",
            ]),
            2800,
          );
        },
        tick: (t, deltaMs) => {
          const before = clock;
          clock += deltaMs;
          if (t < 0.7 && Math.floor(clock / 380) !== Math.floor(before / 380)) {
            const tiny = drawBrain();
            tiny.scale.set(0.4 * s);
            const at = pet.toGlobal({ x: randomBetween(-42, 42), y: -randomBetween(62, 90) });
            pet.effects.thing(tiny, at, { vy: -0.03, vx: randomBetween(-0.01, 0.01), lifeMs: 1100, front: true });
          }
        },
      },
    ],
    () => pullTogether(pet),
  );
}

// --- Through the floor --------------------------------------------------------------

/** A hole that opens under him, and a hand that sticks out of it. */
class Grave {
  private readonly hole = drawHole(44);
  private readonly mound = drawMound(44);
  private readonly hand = new Container();
  private readonly arm = drawForearm(REMI, false);
  private readonly x: number;

  constructor(private readonly pet: PetHandle) {
    this.x = pet.x;
    // Nothing below the floor shows.
    const floor = new Graphics().rect(-40, -80, 80, 80).fill(0xffffff);
    this.hand.addChild(this.arm, floor);
    this.hand.mask = floor;
  }

  /** `earth`: whatever is thrown up while it opens. */
  open(): void {
    const { pet, x } = this;
    const at = { x, y: pet.ground };
    pet.effects.thing(this.hole, at, PROP);
    pet.effects.thing(this.hand, at, { ...PROP, front: true });
    pet.effects.thing(this.mound, at, { ...PROP, front: true });
    this.hand.scale.set(pet.scale * 1.15);
    this.grow(0);
    this.reach(0);
    sounds.play("rubble");
    dig(pet, x, 6);
  }

  /** From closed (0) to open (1). */
  grow(k: number): void {
    const s = this.pet.scale;
    if (this.mound.destroyed || this.hole.destroyed) return;
    this.mound.scale.set(s * (0.6 + 0.4 * k), Math.max(0.001, s * k));
    this.hole.scale.set(Math.max(0.001, s * k));
  }

  /** How far the hand is out, and which way it leans. */
  reach(out: number, turn = 0): void {
    if (this.hand.destroyed) return;
    this.hand.visible = out > 0;
    this.arm.position.set(0, 18 - out * 26);
    this.arm.rotation = PI + turn;
  }

  clear(): void {
    for (const view of [this.hole, this.hand, this.mound]) discard(this.pet, view);
  }
}

const DEEP = 128;
const CLIMBING: FrontPose = front({ out: 1.5, bend: 0.9, over: true }, { out: 1.5, bend: 0.9, over: true });
const between = (from: number, to: number, t: number): number => from + (to - from) * ease(clamp(t, 0, 1));

/** Out of the ground: a hand first, then two very surprised eyes, then all of him. */
export function climbOut(pet: PetHandle, hello: () => void): Activity {
  const grave = new Grave(pet);
  /** A picture can't be buried: it fades in instead. */
  const show = (depth: number): void => {
    const body = remi(pet);
    body?.bury(depth);
    pet.pose.alpha = body ? 1 : 1 - depth / DEEP;
  };
  let clock = 0;
  return new Sequence(
    [
      {
        ms: 450,
        enter: () => {
          hold(pet, CLIMBING, true);
          show(DEEP);
          grave.open();
        },
        tick: (t) => grave.grow(ease(t)),
      },
      {
        ms: 1300,
        enter: () => dig(pet, pet.x, 3),
        tick: (t) => grave.reach(overshoot(part(t, 0, 0.3)) * (1 - part(t, 0.86, 1)), Math.sin(t * PI * 6) * 0.3),
      },
      {
        ms: 700,
        enter: () => {
          grave.reach(0);
          sounds.play("rubble");
          dig(pet, pet.x, 6);
          pet.react({ eyes: "wide", mouth: "flat", brows: "raised" }, 1500);
        },
        tick: (t) => show(DEEP - (DEEP - 46) * easeOut(t)),
      },
      { ms: 600, tick: (t) => hold(pet, { ...CLIMBING, head: Math.sin(t * PI * 2) * 0.1 }) },
      {
        ms: 750,
        enter: () => {
          dig(pet, pet.x, 5);
          sounds.play("whoosh");
        },
        tick: (t) => {
          show(between(46, 0, t));
          grave.grow(1 - ease(part(t, 0.5, 1)));
        },
      },
      {
        ms: 1700,
        enter: () => {
          show(0);
          pet.react({ eyes: "happy", mouth: "grin", brows: "none", blush: true }, 1700);
          hello();
        },
        tick: (_t, deltaMs) => hold(pet, front(waving((clock += deltaMs)), LOOSE)),
      },
    ],
    () => {
      pet.pose.alpha = 1;
      pullTogether(pet);
      grave.clear();
    },
  );
}

/** Back into the ground, waving all the way down. The hand goes last. */
export function sinkIn(pet: PetHandle, goodbye: () => void): Activity {
  const grave = new Grave(pet);
  const hide = (depth: number): void => {
    const body = remi(pet);
    body?.bury(depth);
    if (!body) pet.pose.alpha = 1 - depth / DEEP;
  };
  let clock = 0;
  const wave = (deltaMs: number): void => hold(pet, front(waving((clock += deltaMs)), LOOSE));
  return new Sequence(
    [
      {
        ms: 1100,
        enter: () => {
          goodbye();
          pet.react({ eyes: "half", mouth: "smile", brows: "none" }, 2600);
        },
        tick: (_t, deltaMs) => wave(deltaMs),
      },
      {
        ms: 1100,
        enter: () => grave.open(),
        tick: (t, deltaMs) => {
          wave(deltaMs);
          grave.grow(ease(Math.min(1, t * 2)));
          hide(between(0, 24, part(t, 0.35, 1)));
        },
      },
      {
        ms: 1300,
        enter: () => {
          sounds.play("rubble");
          dig(pet, pet.x, 4);
          pet.react({ eyes: "closed", mouth: "smile", brows: "none" }, 1300);
        },
        tick: (t, deltaMs) => {
          wave(deltaMs);
          hide(between(24, DEEP, t));
        },
      },
      {
        ms: 1300,
        enter: () => (pet.pose.alpha = 0),
        tick: (t) =>
          grave.reach(easeOut(part(t, 0, 0.18)) * (1 - easeIn(part(t, 0.78, 1))), Math.sin(t * PI * 7) * 0.35),
      },
      {
        ms: 350,
        enter: () => {
          grave.reach(0);
          dig(pet, pet.x, 3);
        },
        tick: (t) => grave.grow(1 - ease(t)),
      },
    ],
    () => {
      pullTogether(pet);
      grave.clear();
    },
  );
}

// --- The ultimate ----------------------------------------------------------------

const GLOW = 0x9dff8a;

/** Somebody from the gang: his own hole, his own pace. */
interface Friend {
  view: Container;
  body: ZombieBody;
  face: Face;
  mound: Graphics;
  hole: Graphics;
  /** When he comes up, from 0 to 1 of the step. */
  wait: number;
  pace: number;
  dug: boolean;
  depth: number;
}

/** Where each one stands: how far across the screen, how far back, and when he wakes up. */
const PLACES: readonly (readonly [across: number, back: number, wait: number])[] = [
  [0.14, 1, 0.3],
  [0.37, 1, 0.1],
  [0.62, 1, 0.42],
  [0.86, 1, 0.18],
  [0.05, 0, 0.5],
  [0.25, 0, 0.02],
  [0.75, 0, 0.24],
  [0.95, 0, 0.36],
];

function drawNight({ width, height, unit: u }: Stage): Graphics {
  // Drawn from the floor up, and a little below it.
  const g = new Graphics().rect(0, -height - 80, width, height + 160).fill({ color: 0x241d3f, alpha: 0.86 });
  const moon = { x: width * 0.8, y: -height * 0.72 };
  for (const [r, alpha] of [
    [190, 0.07],
    [146, 0.11],
  ])
    g.circle(moon.x, moon.y, r * u).fill({ color: 0xfff0b8, alpha });
  g.circle(moon.x, moon.y, 92 * u)
    .fill(0xfff0b8)
    .circle(moon.x - 28 * u, moon.y - 24 * u, 16 * u)
    .circle(moon.x + 30 * u, moon.y + 24 * u, 21 * u)
    .circle(moon.x + 22 * u, moon.y - 42 * u, 9 * u)
    .fill({ color: 0xe3cd86, alpha: 0.7 });
  for (let i = 0; i < 60; i++) {
    const [x, y] = [((i * 0.7549) % 1) * width, -height * (0.36 + ((i * 0.5698) % 1) * 0.62)];
    if (Math.hypot(x - moon.x, y - moon.y) > 110 * u) g.circle(x, y, (1.2 + (i % 3) * 0.6) * u);
  }
  return g.fill({ color: 0xffffff, alpha: 0.75 });
}

/** A graveyard on two hills, closest one last. */
function drawHills({ width }: Stage, s: number): Container {
  const view = new Container();
  const hill = (top: number, swell: number, color: number): Graphics => {
    const g = new Graphics().moveTo(0, 90);
    for (let i = 0; i <= 40; i++) g.lineTo((width * i) / 40, -top - Math.sin(i * 0.42 + top) * swell);
    return g.lineTo(width, 90).closePath().fill(color);
  };
  view.addChild(hill(72 * s, 7 * s, 0x3e4a3e));
  for (const [x, turn, size] of [
    [0.1, -0.08, 1.1],
    [0.31, 0.06, 0.95],
    [0.68, -0.05, 1],
    [0.92, 0.09, 1.15],
  ]) {
    const stone = drawTombstone();
    stone.position.set(width * x, -64 * s);
    stone.rotation = turn;
    stone.scale.set(size * s * 0.9);
    view.addChild(stone);
  }
  view.addChild(hill(26 * s, 5 * s, 0x4c5c47));
  return view;
}

/** Night falls, he raises his arms, and everybody he knows gets up and goes for a walk with him. */
export function bringTheGang(pet: PetHandle): Activity {
  const s = pet.scale;
  const stage = stageFor(pet);
  const props = new Props(pet);
  const side = pet.x < stage.middle ? 1 : -1;
  const night = drawNight(stage);
  const hills = drawHills(stage, s);
  const aura = new Graphics();
  const mist = new Graphics();
  const friends: Friend[] = [];
  let clock = 0;

  const meet = ([across, back, wait]: (typeof PLACES)[number], i: number): Friend => {
    const { body, face } = zombieFriend(i + (back ? 0 : 1));
    const view = new Container();
    const [hole, mound] = [drawHole(34), drawMound(34)];
    view.addChild(hole, body, mound);
    view.scale.set(s * (back ? 0.6 : 0.78));
    props.add(view, { x: stage.left + stage.width * across, y: stage.floor - (back ? 44 : 0) * s });
    face.show({ eyes: pick(["half", "wide", "happy"]), mouth: pick(["o", "flat", "drool"]), brows: "none" });
    body.hold(front({ out: 1.45, bend: -0.35, over: true }, { out: 1.35, bend: -0.35, over: true }), true);
    body.bury(DEEP);
    mound.scale.y = hole.scale.y = 0.001;
    return { view, body, face, mound, hole, wait, pace: randomBetween(0.85, 1.15), dug: false, depth: DEEP };
  };
  /** Every frame: the light, the mist and everybody's body. `speed`: how fast they walk, in px per ms. */
  const live = (deltaMs: number, speed = 0): void => {
    clock += deltaMs;
    if (!aura.destroyed) {
      aura.position.set(pet.x, pet.ground - 58 * s);
      aura.scale.set(s * (1 + Math.sin(clock / 260) * 0.05));
    }
    if (!mist.destroyed) mist.x = stage.left + Math.sin(clock / 1900) * 40 * s;
    for (const { view, body, face, pace } of friends) {
      const moved = speed * pace * deltaMs;
      view.x = clamp(view.x + moved, stage.left - 90 * s, stage.right + 90 * s);
      body.animate({
        deltaMs,
        dx: moved / view.scale.x,
        dy: 0,
        gait: speed ? 1 : 0,
        lift: 0,
        airborne: false,
        asleep: false,
      });
      face.update(deltaMs);
    }
  };
  const settle = (friend: Friend, depth: number, open: number): void => {
    if (depth !== friend.depth) friend.body.bury((friend.depth = depth));
    friend.mound.scale.y = friend.hole.scale.y = Math.max(0.001, open);
  };
  const digUp = (friend: Friend): void => {
    if (friend.dug) return;
    friend.dug = true;
    sounds.play("rubble");
    dig(pet, friend.view.x, 4, friend.view.y);
  };
  const edge = 130 * s;

  return new Sequence(
    [
      {
        ms: 1300,
        enter: () => {
          for (const [r, alpha] of [
            [92, 0.1],
            [70, 0.13],
            [50, 0.15],
          ])
            aura.ellipse(0, 0, r, r * 1.1).fill({ color: GLOW, alpha });
          const puffs = Math.ceil(stage.width / (120 * s)) + 2;
          for (let i = -1; i < puffs; i++)
            mist.ellipse(i * 120 * s, (i % 2 ? 2 : -5) * s, 95 * s, 13 * s).fill({ color: 0xc9f2bd, alpha: 0.15 });
          props.add(night, { x: stage.left, y: stage.floor });
          props.add(hills, { x: stage.left, y: stage.floor });
          PLACES.forEach((place, i) => friends.push(meet(place, i)));
          props.add(aura, { x: pet.x, y: pet.ground });
          props.add(mist, { x: stage.left, y: stage.floor }, { front: true });
          pet.react({ eyes: "half", mouth: "smile", brows: "sly" }, 1300);
          pet.say(pick(["It's getting dark... Finally.", "Do you hear that? They're waking up."]), 2000);
          sounds.play("gate");
        },
        tick: (t, deltaMs) => {
          live(deltaMs);
          night.alpha = ease(t);
          hills.alpha = mist.alpha = ease(part(t, 0.1, 1));
          hills.y = stage.floor + (1 - easeOut(t)) * 90 * s;
          aura.alpha = 0;
        },
      },
      {
        ms: 3600,
        enter: () => {
          pet.react({ eyes: "star", mouth: "laugh", brows: "raised" }, 3600);
          pet.say(pick(["RISE AND SHINE, GANG! 🧟", "Wakey wakey! It's party time! 🧟"]), 2600);
          pet.effects.shake(4, 1600);
          sounds.play("boom");
        },
        tick: (t, deltaMs) => {
          live(deltaMs);
          aura.alpha = ease(Math.min(1, t * 4));
          const shaking = Math.sin(clock / 60) * 0.04;
          const up = { out: 2.45 + shaking, bend: 0.15, over: true };
          hold(pet, front(up, up));
          for (const friend of friends) {
            const own = part(t, friend.wait * 1.1, friend.wait * 1.1 + 0.42);
            if (own > 0) digUp(friend);
            settle(friend, DEEP * (1 - easeOut(own)), easeOut(own * 3) * (1 - ease(part(own, 0.8, 1))));
          }
        },
      },
      {
        // Off they go, all the same way, more or less.
        ms: 6200,
        enter: () => {
          remi(pet)?.march();
          for (const friend of friends) {
            settle(friend, 0, 0);
            friend.body.march();
          }
          pet.react({ eyes: "happy", mouth: "grin", brows: "none", blush: true }, 6200);
          pet.say(pick(["Everybody follow me! Slowly!", "Evening walk! Mind your arms!"]), 2600);
        },
        tick: (t, deltaMs) => {
          const way = t < 0.5 ? side : -side;
          live(deltaMs, way * 0.055 * s);
          pet.setX(clamp(pet.x + way * 0.055 * s * deltaMs, stage.left + edge, stage.right - edge));
          if (t < 0.5 && t + deltaMs / 6200 >= 0.5)
            pet.say(pick(["Waaaater...", "Braaains! ...I mean, gooood evening!"]), 2200);
        },
      },
      {
        ms: 1500,
        enter: () => {
          pet.react({ eyes: "happy", mouth: "laugh", brows: "none", blush: true }, 1500);
          pet.say(pick(["Good walk! Back to bed, everyone!", "Same time tomorrow?"]), 2200);
          sounds.play("chime");
        },
        tick: (_t, deltaMs) => {
          live(deltaMs);
          hold(pet, front(waving(clock), LOOSE));
          friends.forEach(({ body }, i) => body.hold(front(LOOSE, waving(clock * 0.9 + i * 170))));
        },
      },
      {
        ms: 1700,
        enter: () => sounds.play("rubble"),
        tick: (t, deltaMs) => {
          live(deltaMs);
          hold(pet, front(waving(clock), LOOSE));
          for (const friend of friends) {
            const own = part(t, friend.wait * 0.7, friend.wait * 0.7 + 0.5);
            settle(friend, DEEP * easeIn(own), easeOut(own * 3) * (1 - ease(part(own, 0.85, 1))));
          }
          const left = 1 - ease(part(t, 0.7, 1));
          night.alpha = hills.alpha = mist.alpha = left;
          aura.alpha = 1 - ease(Math.min(1, t * 2));
        },
      },
      {
        ms: 1500,
        enter: () => {
          props.clear();
          pullTogether(pet);
          pet.react({ eyes: "half", mouth: "smile", brows: "none" }, 1500);
          pet.say(pick(["They're shy. But they liked you.", "I have a lot of friends in low places."]), 2400);
        },
      },
    ],
    () => {
      props.clear();
      pullTogether(pet);
      for (const view of [night, hills, aura, mist]) discard(pet, view);
    },
  );
}
