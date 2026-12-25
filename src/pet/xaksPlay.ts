/**
 * What Xaks does between storms: his six hobbies, how he arrives (on foot,
 * and the room goes quiet) and how he leaves (by sea, of course). His
 * ultimate has a file of its own: xaksWill.ts.
 */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp, pick, randomBetween } from "../shared/math";
import { ease, every, Sequence, type Activity, type PetHandle, type Step } from "./hobbies";
import { drawCrack } from "./knightArt";
import { easeIn, easeOut, overshoot, part, Props } from "./showKit";
import { sounds } from "./sounds";
import { drawBarrel, drawFruit, drawGlass, drawMap, drawMug, drawPoster, drawStrawHat, drawTreasure } from "./xaksArt";
import { LittleThirst } from "./xaksBeast";
import { XaksBody, type XaksPose } from "./xaksBody";
import { Aura, HAKI, pulse } from "./xaksHaki";
import { launch, Voyage } from "./xaksSea";

const PI = Math.PI;
const SPRAY = [0xffffff, 0xbfeaff, 0x6fc8f5] as const;

/** His body, unless he's wearing one of the user's pictures. */
const captain = (pet: PetHandle): XaksBody | null => (pet.body instanceof XaksBody ? pet.body : null);
export const hold = (pet: PetHandle, pose: XaksPose | null, snap = false): void => captain(pet)?.hold(pose, snap);
/** Puts something in his hand; null takes it away. */
export const carry = (pet: PetHandle, thing: Container | null): void => captain(pet)?.carry(thing);
/** Empty hand, feet still, calm. */
export function atEase(pet: PetHandle): void {
  const body = captain(pet);
  body?.hold(null);
  body?.carry(null);
  body?.march(false);
}

const drops = (pet: PetHandle, at: Point, count: number, spread: number): void =>
  pet.effects.sparkles(at, count, spread, SPRAY);

/** The side with more room: -1 or 1. */
export function roomySide(pet: PetHandle): 1 | -1 {
  const area = pet.screens.areaAt(pet.x);
  return pet.x < area.x + area.width / 2 ? 1 : -1;
}

/** A barrel to sit on. */
export function barrelFor(pet: PetHandle, props: Props): { sit(t: number, hop?: number): void; view: Container } {
  const s = pet.scale;
  const view = props.add(drawBarrel(), { x: pet.x, y: pet.ground });
  view.scale.set(s * 1.3, 0.01);
  return {
    view,
    /** From standing (0) to sitting on it (1). */
    sit: (t, hop = 20) => {
      view.visible = t > 0;
      view.scale.y = Math.max(0.01, s * 1.3 * overshoot(t));
      pet.pose.hover = 31.5 * s * ease(t) + Math.sin(t * PI) * hop * s;
      pet.pose.sit = ease(t);
    },
  };
}

// --- By sea ---------------------------------------------------------------------

export function setSail(pet: PetHandle): Activity {
  const props = new Props(pet);
  const area = pet.screens.areaAt(pet.x);
  const from = pet.x;
  const margin = 150 * pet.scale;
  const shores = { [-1]: Math.min(from, area.x + margin), 1: Math.max(from, area.x + area.width - margin) };
  // Left or right, whatever the wind says, all the way to the end. Unless he's already there.
  const wind = pick([-1, 1] as const);
  const direction = Math.abs(shores[wind] - from) > area.width * 0.22 ? wind : roomySide(pet);
  const to = shores[direction];
  const crossing = clamp(Math.abs(to - from) / 0.2, 5200, 11_000);
  let ship: Voyage;
  const start = (): Voyage => (ship = new Voyage(pet, props, direction));
  // Somebody follows every ship he sails.
  const friend = new LittleThirst(direction);
  const size = pet.scale;
  let ms = 0;
  let noticed = false;
  const swim = (up: number, deltaMs: number): void => {
    ms += deltaMs;
    const behind = 222 + Math.sin(ms / 900) * 14;
    friend.view.position.set(pet.x - direction * behind * size, pet.ground + 1);
    friend.view.rotation = -direction * Math.sin(ms / 300) * 0.07;
    friend.pose({ up: up * (0.78 + 0.22 * Math.sin(ms / 300)), ms });
    if (up > 0.5 && Math.random() < 0.16)
      pet.effects.sparkles({ x: friend.view.x, y: pet.ground - 6 }, 1, 26 * size, SPRAY);
  };
  return new Sequence(
    [
      launch(pet, start, () => {
        friend.view.scale.set(0.9 * size);
        friend.show("thirsty");
        props.add(friend.view, { x: pet.x, y: pet.ground }, { front: true });
        swim(0, 0);
        pet.say(pick(["All aboard! Destination: anywhere. ⛵", "Raise the sails! ⛵"]), 2200);
        pet.react({ eyes: "normal", mouth: "grin", brows: "raised" }, 1600);
      }),
      {
        ms: crossing,
        enter: () => {
          hold(pet, { hand: { x: -20, y: -72 }, will: 0.3 });
          pet.react({ eyes: "sparkle", mouth: "grin", brows: "none" }, crossing * 0.8);
          sounds.play("whoosh");
        },
        tick: (t, deltaMs) => {
          pet.setX(from + (to - from) * ease(t));
          ship.sail(1, deltaMs, Math.sin(t * PI));
          swim(easeOut(part(t, 0.12, 0.3)), deltaMs);
          if (t > 0.3 && !noticed) {
            noticed = true;
            pet.say(pick(["He's following us again.", "Hey, little guy! Race you to the next island!"]), 2400);
            friend.show("happy");
          }
        },
      },
      {
        ms: 1500,
        enter: () => {
          hold(pet, null);
          pet.react({ eyes: "happy", mouth: "laugh", brows: "none" }, 2400);
          pet.say(
            pick([
              "Land ho! ...It's the same desktop. Still counts.",
              "The best part of any trip is who you come back to.",
              "Not a single drop in the boat. Drink one for me. 💧",
            ]),
            2600,
          );
          sounds.play("splash");
        },
        tick: (t, deltaMs) => {
          ship.sail(1 - ease(t), deltaMs);
          swim(1 - ease(t), deltaMs);
        },
      },
      { ms: 900, enter: () => props.clear() },
    ],
    () => {
      props.clear();
      atEase(pet);
    },
  );
}

/** How crooked it sits on a cursor. */
const CROOKED = -0.16;

// --- The hat ------------------------------------------------------------------------

/** A value on a spring. It takes small steps, so it's as smooth on a slow computer. */
class Spring {
  velocity = 0;

  /** `pace`: how fast it gets there, in 1/ms. `damping`: 1 never goes past it, less bounces. */
  constructor(
    public value: number,
    private readonly pace: number,
    private readonly damping: number,
  ) {}

  follow(target: number, deltaMs: number): number {
    for (let left = Math.min(deltaMs, 100); left > 0; left -= 4) {
      const step = Math.min(4, left);
      const pull = (target - this.value) * this.pace * this.pace;
      this.velocity += (pull - 2 * this.damping * this.pace * this.velocity) * step;
      this.value += this.velocity * step;
    }
    return this.value;
  }
}

/** He lends his hat to your cursor. He wants it back. Someday. */
export function lendHat(pet: PetHandle): Activity {
  const props = new Props(pet);
  const s = pet.scale;
  let hat: Container | null = null;
  let from: Point = { x: 0, y: 0 };
  let ride: { x: Spring; y: Spring; tilt: Spring; lift: Spring };
  const nearby = (): Point => pet.toGlobal({ x: roomySide(pet) * 96, y: -70 });
  /** On top of the arrow. */
  const target = (): Point => {
    const cursor = pet.chaseCursor();
    return cursor ? { x: cursor.x + 5, y: cursor.y - 1 } : nearby();
  };
  const inHand = (): Point => pet.toGlobal({ x: -40, y: -56 });
  const fly = (t: number, a: Point, b: Point, high: number): void => {
    if (!hat) return;
    const k = ease(t);
    hat.position.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k - Math.sin(t * PI) * high * s);
    // Twice around, and it lands the way it will stay.
    hat.rotation = CROOKED + (k - 1) * PI * 4;
  };
  return new Sequence(
    [
      {
        ms: 2300,
        enter: () => {
          hold(pet, { hand: { x: -32, y: -50 } });
          hat = props.add(drawStrawHat(), inHand(), { front: true });
          pet.react({ eyes: "half", mouth: "smile", brows: "none" }, 2300);
          pet.say("This hat means a lot to me. 👒", 2100);
        },
        tick: (t) => {
          hat!.scale.set(s * overshoot(part(t, 0.05, 0.3)));
          hat!.position.copyFrom(inHand());
          hat!.rotation = Math.sin(t * 7) * 0.06;
        },
      },
      {
        ms: 850,
        enter: () => {
          from = inHand();
          hold(pet, { hand: { x: -6, y: -74 } });
          pet.react({ eyes: "wink", mouth: "grin", brows: "none" }, 1400);
          sounds.play("whoosh");
        },
        tick: (t) => fly(t, from, target(), 90),
      },
      {
        ms: 9000,
        enter: () => {
          hold(pet, null);
          const at = target();
          ride = {
            x: new Spring(at.x, 0.085, 1),
            y: new Spring(at.y, 0.085, 1),
            tilt: new Spring(CROOKED, 0.014, 0.42),
            lift: new Spring(0, 0.018, 0.7),
          };
          sounds.play("pop");
          pet.effects.sparkles(target(), 10, 26, [0xf6d474, 0xffffff, 0xcf2f3c]);
          pet.say("Take care of it for me. You're going to be great one day.", 3400);
          pet.react({ eyes: "happy", mouth: "smile", brows: "none" }, 3000);
        },
        tick: (t, deltaMs) => {
          const at = target();
          const { x, y, tilt, lift } = ride;
          x.follow(at.x, deltaMs);
          y.follow(at.y, deltaMs);
          // The wind takes it by the brim: it leans back when you run, and floats when you dive.
          tilt.follow(CROOKED - clamp(x.velocity * 0.22, -0.42, 0.42), deltaMs);
          lift.follow(clamp(y.velocity * 6, 0, 8) * s, deltaMs);
          hat!.position.set(x.value, y.value - lift.value);
          hat!.rotation = tilt.value;
          const squash = Math.sin(Math.min(1, t * 26) * PI) * 0.16;
          hat!.scale.set(s * (1 + squash), s * (1 - squash));
        },
      },
      {
        ms: 950,
        enter: () => {
          from = { x: hat!.x, y: hat!.y };
          hold(pet, { hand: { x: -32, y: -50 } });
          sounds.play("whoosh");
        },
        tick: (t) => fly(t, from, inHand(), 70),
      },
      {
        ms: 2100,
        enter: () => {
          sounds.play("pop");
          pet.say(
            pick([
              "Next time, bring it back when you've had eight glasses. That's our promise.",
              "It suits you. I'll lend it again. 👒",
            ]),
            3000,
          );
          pet.react({ eyes: "normal", mouth: "grin", brows: "none" }, 2100);
        },
        tick: (t) => {
          hat!.position.copyFrom(inHand());
          hat!.rotation = CROOKED * (1 - part(t, 0, 0.2));
          hat!.scale.set(s * (1 - easeIn(part(t, 0.7, 1))));
        },
      },
    ],
    () => {
      props.clear();
      atEase(pet);
    },
  );
}

// --- The banquet -----------------------------------------------------------------------

/** Every good adventure ends in a banquet. Today there's a reason: your cursor is famous. */
export function banquet(pet: PetHandle): Activity {
  const props = new Props(pet);
  const s = pet.scale;
  const side = roomySide(pet);
  const barrel = barrelFor(pet, props);
  const notes = every(420, () => pet.effects.note(pet.toGlobal({ x: randomBetween(-44, 44), y: -96 })));
  // A guest who never misses a free drink, in a tub of its own.
  const guest = new LittleThirst(side < 0 ? 1 : -1);
  const tub = drawBarrel();
  const seat = { x: pet.x + side * 88 * s, y: pet.ground };
  const poster = drawPoster();
  const wall = { x: pet.x + side * 204 * s, y: pet.ground - 222 * s };
  let ms = 0;
  let read = false;
  const party = (deltaMs: number, up = 1): void => {
    ms += deltaMs;
    tub.scale.set(s * 1.25, Math.max(0.01, s * 0.95 * overshoot(up)));
    guest.view.position.set(seat.x, seat.y - 31 * s * up);
    guest.pose({ up: easeOut(part(up, 0.3, 1)), ms });
  };
  const cheers = (mug: Point): void => {
    sounds.play("clack");
    drops(pet, pet.toGlobal({ x: mug.x, y: mug.y - 10 }), 8, 16 * s);
  };
  return new Sequence(
    [
      {
        ms: 900,
        enter: () => {
          guest.view.scale.set(0.84 * s);
          guest.show("thirsty");
          props.add(guest.view, seat);
          props.add(tub, seat);
          pet.react({ eyes: "sparkle", mouth: "grin", brows: "raised" }, 1500);
          pet.say(pick(["Banquet time! The water's on me!", "Pull up a barrel. Tonight we celebrate!"]), 2400);
          sounds.play("pop");
        },
        tick: (t, deltaMs) => {
          barrel.sit(part(t, 0, 0.8), 26);
          party(deltaMs, part(t, 0.2, 1));
        },
      },
      {
        ms: 2000,
        enter: () => {
          carry(pet, drawMug());
          hold(pet, { hand: { x: -28, y: -62 } });
          cheers({ x: -28, y: -62 });
        },
        tick: (t, deltaMs) => {
          pet.pose.lean = Math.sin(t * PI * 6) * 0.05;
          notes(t, deltaMs);
          party(deltaMs);
        },
      },
      {
        // The news arrives in the middle of a toast.
        ms: 3900,
        enter: () => {
          props.add(poster, wall, { front: true });
          poster.scale.set(1.5 * s, 0.01);
          sounds.play("stamp");
          pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, 900);
        },
        tick: (t, deltaMs) => {
          poster.scale.y = Math.max(0.01, 1.5 * s * overshoot(part(t, 0, 0.13)));
          poster.rotation = Math.sin(ms / 420) * 0.03;
          party(deltaMs);
          if (t > 0.22 && !read) {
            read = true;
            guest.show("happy");
            hold(pet, { hand: { x: -28, y: -70 } });
            pet.react({ eyes: "sparkle", mouth: "laugh", brows: "raised" }, 3000);
            pet.say("Look at this! My friend got a bounty! Eight billion drops!", 3000);
            pet.effects.sparkles({ x: wall.x, y: wall.y + 70 * s }, 16, 90 * s, [0xffe9a0, 0xffffff, 0xcf2f3c]);
            sounds.play("fanfare");
          }
        },
      },
      {
        ms: 1500,
        enter: () => {
          hold(pet, { hand: { x: -9, y: -58 } });
          pet.react({ eyes: "closed", mouth: "full", brows: "raised" }, 1500);
          sounds.play("gulp");
        },
        tick: (t, deltaMs) => {
          pet.pose.lean = -ease(part(t, 0, 0.3)) * 0.1;
          poster.rotation = Math.sin(ms / 420) * 0.03;
          party(deltaMs);
          if (Math.random() < 0.012) sounds.play("gulp");
        },
      },
      {
        ms: 3000,
        enter: () => {
          hold(pet, { hand: { x: -28, y: -70 } });
          cheers({ x: -28, y: -70 });
          pet.effects.confetti(pet.headTop(), 34);
          sounds.play("chime");
          pet.react({ eyes: "happy", mouth: "laugh", brows: "none", blush: true }, 2900);
          pet.say(
            pick([
              "Nobody knows what the D. stands for. I think it's for 'drink'.",
              "To friends! The ones here, and the ones far away!",
              "Dahahaha! Now THAT is water!",
              "If anyone laughs at you, laugh louder. Then drink some water.",
            ]),
            3000,
          );
        },
        tick: (t, deltaMs) => {
          pet.pose.lean = Math.sin(t * PI * 8) * 0.06;
          poster.rotation = Math.sin(ms / 420) * 0.03;
          notes(t, deltaMs);
          party(deltaMs);
          if (Math.random() < 0.03) pet.effects.heart({ x: seat.x, y: seat.y - 116 * s });
        },
      },
      {
        ms: 800,
        enter: () => atEase(pet),
        tick: (t, deltaMs) => {
          barrel.sit(1 - part(t, 0, 0.8), 16);
          party(deltaMs, 1 - ease(t));
          pet.pose.lean *= 0.8;
          poster.scale.y = Math.max(0.01, 1.5 * s * (1 - easeIn(t)));
        },
      },
    ],
    () => {
      props.clear();
      atEase(pet);
    },
  );
}

// --- The greatest treasure -----------------------------------------------------------

/** X marks the spot, and the spot is on your desktop. */
export function treasureMap(pet: PetHandle): Activity {
  const props = new Props(pet);
  const s = pet.scale;
  const side = roomySide(pet);
  const area = pet.screens.areaAt(pet.x);
  const goal = clamp(pet.x + side * randomBetween(230, 360) * s, area.x + 130 * s, area.x + area.width - 130 * s);
  const spot = goal + side * 62 * s;
  const treasure = drawTreasure();
  let cross: Graphics;
  let glass: Graphics;
  const fruit = drawFruit();
  return new Sequence(
    [
      {
        ms: 2300,
        enter: () => {
          const map = drawMap();
          map.position.set(-4, -6);
          captain(pet)?.carry(map);
          hold(pet, { hand: { x: -28, y: -50 } });
          cross = props.add(new Graphics(), { x: spot, y: pet.ground });
          for (const [width, color] of [
            [8, 0x5b1420],
            [4.6, 0xe0394a],
          ])
            cross.moveTo(-15, -7).lineTo(15, 5).moveTo(15, -7).lineTo(-15, 5).stroke({ width, color, cap: "round" });
          cross.scale.set(0);
          pet.react({ eyes: "normal", mouth: "smirk", brows: "raised" }, 2300);
          pet.say("This map leads to the greatest treasure in the world. 🗺️", 2800);
        },
        tick: (t) => cross.scale.set(s * overshoot(part(t, 0.6, 0.85))),
      },
      { ms: 5000, until: (deltaMs) => pet.walkTowards(goal, 0.13 * s, deltaMs) },
      {
        ms: 1500,
        enter: () => {
          captain(pet)?.carry(null);
          hold(pet, null);
          props.remove(cross);
          treasure.view.scale.set(s, 0.01);
          props.add(treasure.view, { x: spot, y: pet.ground });
          pet.react({ eyes: "sparkle", mouth: "o", brows: "raised" }, 1700);
          sounds.play("rubble");
        },
        tick: (t) => {
          treasure.view.scale.y = Math.max(0.01, s * overshoot(part(t, 0, 0.6)));
          if (t < 0.5 && Math.random() < 0.3) pet.effects.dust({ x: spot, y: pet.ground }, 0, -1, 2, 24 * s);
        },
      },
      {
        // Not this one.
        ms: 3000,
        enter: () => {
          sounds.play("creak");
          fruit.scale.set(0);
          props.add(fruit, { x: spot, y: pet.ground - 14 * s });
          treasure.view.parent?.addChild(treasure.view);
          pet.react({ eyes: "half", mouth: "flat", brows: "raised" }, 3000);
          pet.say("Oh. One of these. Eat it, and you'll never swim again.", 2700);
        },
        tick: (t) => {
          const open = ease(part(t, 0, 0.2));
          treasure.lid.scale.y = 1 - open * 0.55;
          treasure.lid.y = -18 - open * 5;
          const up = overshoot(part(t, 0.15, 0.4));
          // Over his shoulder it goes.
          const away = part(t, 0.78, 1);
          fruit.scale.set(1.05 * s * Math.max(0, up));
          fruit.x = spot + side * away * 190 * s;
          fruit.y = pet.ground - (14 + 32 * up + Math.sin(away * PI) * 90 - away * 46) * s;
          fruit.rotation = side * away * 7;
          fruit.alpha = 1 - part(away, 0.8, 1);
        },
      },
      {
        ms: 1500,
        enter: () => {
          props.remove(fruit);
          pet.react({ eyes: "sparkle", mouth: "o", brows: "raised" }, 1700);
          sounds.play("pop");
          glass = props.add(drawGlass(), { x: spot, y: pet.ground - 14 * s });
          glass.scale.set(0);
          // The lid goes behind the glass, the box in front of it.
          treasure.view.parent?.addChild(treasure.view);
        },
        tick: (t) => {
          const k = overshoot(part(t, 0.05, 0.6));
          glass.scale.set(s * Math.max(0, k));
          glass.y = pet.ground - (14 + 34 * k) * s;
          if (Math.random() < 0.2)
            pet.effects.sparkles({ x: spot, y: glass.y - 14 * s }, 1, 30 * s, [0xffe9a0, 0xffffff]);
        },
      },
      {
        ms: 3300,
        enter: () => {
          sounds.play("levelUp");
          pet.effects.sparkles({ x: spot, y: glass.y - 12 * s }, 18, 44 * s, [0xffe9a0, 0xffffff, 0x8fd3ff]);
          pet.react({ eyes: "happy", mouth: "laugh", brows: "none" }, 3200);
          pet.say(
            pick([
              "There it is. The greatest treasure in the world... and you have one on your desk. 💧",
              "Gold rusts. Well, no. But you can't drink it, can you? 💧",
            ]),
            3600,
          );
        },
        tick: (t) => {
          const leave = easeIn(part(t, 0.8, 1));
          glass.y = pet.ground - (48 + Math.sin(t * PI * 3) * 3) * s;
          glass.scale.set(s * (1 - leave));
          treasure.view.scale.y = Math.max(0.01, s * (1 - leave));
        },
      },
    ],
    () => {
      props.clear();
      atEase(pet);
    },
  );
}

// --- Fidgets ----------------------------------------------------------------------------

/** The wind finds him, even indoors. */
export const windRises = (pet: PetHandle): Step[] => [
  {
    ms: 2000,
    enter: () => {
      hold(pet, { will: 0.6 });
      pet.react({ eyes: "closed", mouth: "smile", brows: "none" }, 1900);
      sounds.play("whoosh");
    },
  },
  { ms: 400, enter: () => hold(pet, null) },
];

/** Tests the edge of the saber, and puts it away. */
export const checkBlade = (pet: PetHandle): Step[] => [
  {
    ms: 1400,
    enter: () => {
      hold(pet, { hand: { x: -28, y: -56 }, blade: -0.35 });
      pet.react({ eyes: "half", mouth: "smirk", brows: "raised" }, 1400);
      sounds.play("clack");
    },
  },
  { ms: 400, enter: () => hold(pet, null) },
];

// --- Coming and going ----------------------------------------------------------------------

/** He walks in from the side. Nobody announced him, and everybody noticed. */
export function makeEntrance(pet: PetHandle, hello: () => void): Activity {
  const area = pet.screens.areaAt(pet.x);
  const home = pet.x;
  const side = home < area.x + area.width / 2 ? -1 : 1;
  const edge = side < 0 ? area.x : area.x + area.width;
  // Never a long walk: he's already on his way when you notice.
  const far = Math.min(Math.abs(home - edge) + 90 * pet.scale, 520 * pet.scale);
  const start = home + side * far;
  const props = new Props(pet);
  let aura: Aura;
  // The floor remembers every other step.
  let left = false;
  const steps = every(430, () => {
    const at = { x: pet.x, y: pet.ground - 2 };
    pet.effects.ring(at, HAKI.bright, 62 * pet.scale, 520, 2.6, 0.24);
    pet.effects.dust(at, 0, -1, 2, 18 * pet.scale);
    left = !left;
    if (left) {
      const crack = drawCrack(22 * pet.scale, true);
      crack.tint = HAKI.red;
      pet.effects.thing(crack, at, { lifeMs: 1500, fade: "end" });
    }
    sounds.play("knock1");
  });
  return new Sequence(
    [
      {
        ms: Math.max(1600, far / (0.1 * pet.scale)),
        enter: () => {
          pet.setX(start);
          aura = new Aura(pet, props, 0.8);
          captain(pet)?.march(true);
          hold(pet, { will: 0.45 });
          pet.react({ eyes: "closed", mouth: "flat", brows: "none" }, 8000);
        },
        tick: (t, deltaMs) => {
          pet.pose.alpha = part(t, 0, 0.12);
          pet.setX(start + (home - start) * t);
          aura.update(0.55 * part(t, 0.1, 0.6), deltaMs);
          steps(t, deltaMs);
        },
      },
      {
        ms: 1400,
        enter: () => {
          pet.pose.alpha = 1;
          captain(pet)?.march(false);
          hold(pet, { will: 1 });
          pulse(pet, 1.7, 6);
          pet.effects.shake(6, 520);
          sounds.play("boom");
          sounds.play("greatBeam");
          pet.react({ eyes: "normal", mouth: "flat", brows: "focused" }, 1400);
        },
        tick: (t, deltaMs) => aura.update(1 - easeIn(part(t, 0.55, 1)), deltaMs),
      },
      {
        ms: 1100,
        enter: () => {
          aura.remove();
          hold(pet, null);
          pet.react({ eyes: "happy", mouth: "grin", brows: "none" }, 1600);
          hello();
        },
      },
    ],
    () => {
      props.clear();
      atEase(pet);
    },
  );
}

/** Off to the next island. */
export function sailAway(pet: PetHandle, goodbye: () => void): Activity {
  const props = new Props(pet);
  const area = pet.screens.areaAt(pet.x);
  const direction = pet.x - area.x < area.width / 2 ? -1 : 1;
  const from = pet.x;
  const out = (direction < 0 ? area.x : area.x + area.width) + direction * 260 * pet.scale;
  let ship: Voyage;
  return new Sequence(
    [
      launch(
        pet,
        () => (ship = new Voyage(pet, props, direction)),
        () => {
          goodbye();
          pet.react({ eyes: "happy", mouth: "grin", brows: "none" }, 3000);
        },
      ),
      {
        ms: clamp(Math.abs(out - from) / 0.42, 1400, 4200),
        enter: () => {
          hold(pet, { hand: { x: -30, y: -70 }, will: 0.3 });
          sounds.play("whoosh");
        },
        tick: (t, deltaMs) => {
          pet.setX(from + (out - from) * t * t);
          ship.sail(1, deltaMs, t);
        },
      },
    ],
    () => {
      props.clear();
      atEase(pet);
    },
  );
}
