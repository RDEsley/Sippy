/**
 * What Zip pulls out of the zippers it opens in the air: breakfast for you, a metal detector, two
 * glow sticks and, as its ultimate, every coin it ever found. It comes and
 * goes through a zipper it opens in the air.
 */
import { Graphics, type Container } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp, pick, randomBetween } from "../shared/math";
import { DOOR_HEIGHT, drawCoin, drawDetector, drawDoor, drawGlowStick, drawTrail, Tray } from "./bunnyArt";
import { BunnyBody, type Paws } from "./bunnyBody";
import { ease, every, Sequence, type Activity, type PetHandle, type Step } from "./hobbies";
import { sounds } from "./sounds";

const GOLD = [0xffcf4d, 0xffe9a8, 0xffffff] as const;

/** Its body, unless it's wearing one of the user's pictures. */
const plush = (pet: PetHandle): BunnyBody | null => (pet.body instanceof BunnyBody ? pet.body : null);
/** Puts everything away. */
export const packUp = (pet: PetHandle): void => plush(pet)?.relax();

const reach = (pet: PetHandle, paws?: Paws): void => plush(pet)?.reach(paws);
/** Holds a thing until it puts everything away; without a body to hold it, it never shows. */
function hold(pet: PetHandle, ...things: Container[]): void {
  const body = plush(pet);
  if (body) body.held.addChild(...things);
  else for (const thing of things) thing.destroy({ children: true });
}

/** Between two points, `t` of the way. */
const between = (from: Point, to: Point, t: number): Point => ({
  x: from.x + (to.x - from.x) * t,
  y: from.y + (to.y - from.y) * t,
});

function roomySide(pet: PetHandle): number {
  const area = pet.screens.areaAt(pet.x);
  return pet.x < area.x + area.width / 2 ? 1 : -1;
}

/** The hand on `side`, somewhere. */
const paw = (side: number, at: Point, inside = false): Paws =>
  side > 0 ? { right: at, inside } : { left: at, inside };

/** A small zipper in the air next to it, that keeps everything it owns. `at`: the middle of the opening. */
function stash(pet: PetHandle, side: number) {
  const SIZE = 0.44;
  const view = new Graphics();
  const at: Point = { x: side * 52, y: -42 };
  const show = (open: number): void => {
    if (view.destroyed) return;
    view.visible = open > 0.02;
    if (view.visible) drawDoor(view, ease(open), 0.15 + 0.85 * ease(open));
  };
  view.scale.set(SIZE);
  view.position.set(at.x, at.y + DOOR_HEIGHT * SIZE * 0.54);
  show(0);
  return { at, show, put: () => hold(pet, view) };
}
type Stash = ReturnType<typeof stash>;

/** Opens the zipper, puts a whole arm in and feels around. */
const rummage = (pet: PetHandle, zipper: Stash, side: number, line: string): Step => ({
  ms: 1250,
  enter: () => {
    zipper.put();
    sounds.play("whoosh");
    plush(pet)?.lookTo(side * 0.6);
    pet.say(line, 2200);
    pet.react({ eyes: "normal", mouth: "flat", brows: "raised" }, 1250);
  },
  tick: (t) => {
    zipper.show(clamp(t * 3.4, 0, 1));
    if (t < 0.24) return;
    const feel = Math.sin(t * Math.PI * 9);
    reach(pet, paw(side, { x: zipper.at.x + feel * 3, y: zipper.at.y + Math.cos(t * Math.PI * 7) * 2 }, t > 0.36));
    pet.pose.lean = side * 0.07 * clamp((t - 0.24) * 5, 0, 1) + feel * 0.012;
  },
});

/** While something goes back in: how open the zipper is, and how far in the thing is. */
const putBack = (zipper: Stash, t: number): number => {
  zipper.show(t < 0.7 ? clamp(t * 4, 0, 1) : (1 - t) / 0.3);
  return ease(clamp((t - 0.2) / 0.5, 0, 1));
};

/** Opens the zipper, has a look inside and closes it. All there. */
export function checkStash(pet: PetHandle): Step[] {
  const side = roomySide(pet);
  const zipper = stash(pet, side);
  return [
    {
      ms: 1900,
      enter: () => {
        zipper.put();
        plush(pet)?.lookTo(side * 0.8);
        pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, 1900);
      },
      tick: (t) => {
        zipper.show(Math.min(1, t * 5, (1 - t) * 5));
        pet.pose.lean = side * 0.12 * Math.sin(t * Math.PI);
      },
    },
  ];
}

/** Pancakes and a cup of tea, on a tray, for you. You don't seem to be taking them. */
export function roomService(pet: PetHandle): Activity {
  const side = pet.cursor ? Math.sign(pet.cursor.x - pet.x) || 1 : roomySide(pet);
  const zipper = stash(pet, side);
  const tray = new Tray();
  const near: Point = { x: 0, y: -21 };
  const out: Point = { x: side * 25, y: -25 };
  /** One hand is enough until it's out of the zipper. */
  const carry = (at: Point, size = 1, both = true): void => {
    if (tray.destroyed) return;
    tray.position.set(at.x, at.y);
    tray.scale.set(size);
    if (both) reach(pet, { left: { x: at.x - 25 * size, y: at.y + 6 }, right: { x: at.x + 25 * size, y: at.y + 6 } });
    else reach(pet, paw(side, { x: at.x, y: at.y + 6 * size }));
  };
  const steam = (_t: number, deltaMs: number): void => {
    if (!tray.destroyed) tray.update(deltaMs);
  };
  return new Sequence(
    [
      rummage(pet, zipper, side, pick(["One moment. It's in here somewhere...", "Someone ordered breakfast?"])),
      {
        ms: 450,
        enter: () => {
          hold(pet, tray);
          plush(pet)?.carry(true);
          sounds.play("pop");
          pet.react({ eyes: "sparkle", mouth: "smile", brows: "none" }, 1200);
        },
        tick: (t, deltaMs) => {
          steam(t, deltaMs);
          zipper.show(1 - t * 1.2);
          carry(between(zipper.at, near, ease(t)), 0.25 + 0.75 * ease(t), t > 0.65);
          pet.pose.lean = side * 0.07 * (1 - t);
        },
      },
      {
        ms: 700,
        enter: () => plush(pet)?.lookTo(side * 0.45),
        tick: (t, deltaMs) => {
          steam(t, deltaMs);
          carry(between(near, out, ease(t)));
          pet.pose.lean = ease(t) * side * 0.09;
        },
      },
      {
        ms: 3600,
        enter: () => {
          sounds.play("chime");
          pet.say(pick(["Pancakes and tea, on the house. ☕🥞", "Room service! No tip needed. ☕🥞"]), 3200);
          pet.react({ eyes: "happy", mouth: "smile", brows: "none", blush: true }, 1700);
        },
        tick: (t, deltaMs) => {
          steam(t, deltaMs);
          carry({ x: out.x, y: out.y - Math.abs(Math.sin(t * Math.PI * 5)) * 2.5 });
          pet.pose.lean = side * (0.09 + Math.sin(t * Math.PI * 4) * 0.015);
          if (t > 0.5 && t - deltaMs / 3600 <= 0.5) pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, 1700);
        },
      },
      {
        ms: 700,
        enter: () => {
          plush(pet)?.lookTo(0);
          pet.react({ eyes: "half", mouth: "flat", brows: "sly" }, 700);
        },
        tick: (t, deltaMs) => {
          steam(t, deltaMs);
          carry(between(out, near, ease(t)));
          pet.pose.lean = (1 - ease(t)) * side * 0.09;
        },
      },
      {
        // More for it. They go into the dark, and nobody knows what happens next.
        ms: 700,
        enter: () => {
          pet.say(pick(["No? More for me, then.", "Going once, going twice..."]), 2000);
          pet.react({ eyes: "wide", mouth: "inhale", brows: "none" }, 700);
        },
        tick: (t, deltaMs) => {
          steam(t, deltaMs);
          if (tray.destroyed) return;
          const k = ease(t);
          tray.pancakes.position.set(-13 + 13 * k, -4 - 24 * k - Math.sin(t * Math.PI) * 8);
          tray.pancakes.scale.set(1 - 0.85 * k);
          tray.pancakes.alpha = t < 0.85 ? 1 : (1 - t) / 0.15;
        },
      },
      {
        ms: 2100,
        enter: () => {
          sounds.play("chomp");
          pet.effects.crumbs(pet.mouth(), 0xe9a552);
          pet.react({ eyes: "happy", mouth: "full", brows: "none", blush: true }, 1700);
        },
        tick: (t, deltaMs) => {
          steam(t, deltaMs);
          pet.pose.scaleY = 1 + Math.sin(t * Math.PI * 8) * 0.025 * (1 - t);
          const away = t < 0.45 ? 0 : putBack(zipper, (t - 0.45) / 0.55);
          carry(between(near, zipper.at, away), 1 - 0.8 * away, away < 0.2);
          if (!tray.destroyed) tray.visible = away < 0.98;
        },
      },
    ],
    () => packUp(pet),
  );
}

/** Sweeps the floor until something beeps, digs, and there's always just the one coin. */
export function treasureHunt(pet: PetHandle): Activity {
  const s = pet.scale;
  const side = roomySide(pet);
  const area = pet.screens.areaAt(pet.x);
  const target = clamp(pet.x + side * randomBetween(170, 260) * s, area.x + 110 * s, area.x + area.width - 110 * s);
  const zipper = stash(pet, side);
  const detector = new Graphics();
  const coin = drawCoin(9);
  const GRIP: Point = { x: side * 26, y: -31 };
  const REACH = 34;
  /** Where the coin is, once it steps closer to dig. */
  const spot: Point = { x: side * 46, y: 0 };
  const up: Point = { x: side * 45, y: -68 };
  let clock = 0;
  let lit = 0;
  const beep = (loud: boolean, at: number): void => {
    lit = 130;
    sounds.play("click");
    const coil = pet.toGlobal({ x: at, y: -3 });
    pet.effects.ring(coil, loud ? 0xffcf4d : 0x1fd4ff, (loud ? 40 : 26) * s, 420, loud ? 4 : 2.5, 0.3);
  };
  /** Holds it out in front, the coil swinging from side to side by `swing`. */
  const sweep = (deltaMs: number, swing: number, out = 1): number => {
    clock += deltaMs;
    lit -= deltaMs;
    const off = Math.sin(clock / 210) * swing;
    if (!detector.destroyed) {
      drawDetector(detector, REACH + off, 31, lit > 0);
      const at = between(zipper.at, GRIP, out);
      detector.position.set(at.x, at.y);
      detector.scale.set(side * (0.2 + 0.8 * out), 0.2 + 0.8 * out);
    }
    const hand = between(zipper.at, GRIP, out);
    reach(pet, paw(side, { x: hand.x - side * 2, y: hand.y }));
    return side * (26 + REACH + off);
  };
  let digAt = 0;
  /** From standing (0) to all the way down over the coin (1). */
  const crouch = (k: number): void => {
    pet.pose.lean = side * 0.3 * k;
    pet.pose.scaleY = 1 - 0.24 * k;
    pet.pose.scaleX = 1 + 0.1 * k;
  };
  let coil = 0;
  let sinceBeep = 0;
  const beeping = (deltaMs: number, gap: number, loud: boolean): void => {
    sinceBeep += deltaMs;
    if (sinceBeep < gap) return;
    sinceBeep = 0;
    beep(loud, coil);
  };
  const dig = every(130, () => {
    pet.effects.dust(pet.toGlobal(spot), randomBetween(-1, 1), -1, 3, 16 * s);
    pet.effects.chips(pet.toGlobal({ x: spot.x, y: -3 }), -side * 0.4, -1, 1, [0xa9835c, 0x8a6848], 0x4a3626);
  });
  return new Sequence(
    [
      rummage(pet, zipper, side, pick(["My nose for money says... here.", "Time to get rich. Slowly."])),
      {
        ms: 420,
        enter: () => {
          hold(pet, detector);
          sounds.play("pop");
          plush(pet)?.lookTo(side * 0.7);
          pet.react({ eyes: "normal", mouth: "flat", brows: "focused" }, 5000);
        },
        tick: (t, deltaMs) => {
          zipper.show(1 - t * 1.2);
          pet.pose.lean = side * 0.07 * (1 - t);
          coil = sweep(deltaMs, 0, ease(t));
        },
      },
      {
        ms: 7000,
        enter: () => plush(pet)?.march(true),
        tick: (_t, deltaMs) => {
          coil = sweep(deltaMs, 11);
          beeping(deltaMs, 620, false);
        },
        until: (deltaMs) => pet.walkTowards(target, 0.055 * s, deltaMs),
      },
      {
        // There!
        ms: 1300,
        enter: () => {
          plush(pet)?.march(false);
          plush(pet)?.perk(1);
          pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, 1300);
          pet.say(pick(["Beep beep beep! 📡", "It's a big one. I can feel it."]), 1700);
        },
        tick: (t, deltaMs) => {
          coil = sweep(deltaMs, 3);
          beeping(deltaMs, 230 - t * 110, true);
        },
      },
      {
        // Right up to it, so its short arms get there.
        ms: 900,
        enter: () => {
          detector.destroy();
          reach(pet);
          plush(pet)?.march(true);
          digAt = pet.x + side * 14 * s;
          pet.react({ eyes: "sparkle", mouth: "smile", brows: "none" }, 900);
        },
        until: (deltaMs) => pet.walkTowards(digAt, 0.07 * s, deltaMs),
      },
      {
        // Down on the floor, digging with both paws.
        ms: 1700,
        enter: () => {
          plush(pet)?.march(false);
          plush(pet)?.perk(0);
          plush(pet)?.lookTo(side);
          pet.react({ eyes: "squeeze", mouth: "flat", brows: "focused" }, 1700);
        },
        tick: (t, deltaMs) => {
          crouch(ease(Math.min(1, t * 6)));
          if (t < 0.12) return;
          const scoop = Math.sin(t * Math.PI * 16);
          reach(pet, {
            ...paw(side, { x: side * 43, y: -18 - scoop * 5 }),
            ...paw(-side, { x: side * 25, y: -12 + scoop * 5 }),
          });
          dig(t, deltaMs);
        },
      },
      {
        // Up it goes, and into its paw.
        ms: 750,
        enter: () => {
          hold(pet, coin);
          sounds.play("sparkle");
          plush(pet)?.lookTo(0);
          reach(pet, paw(side, up));
          pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, 750);
        },
        tick: (t) => {
          crouch(1 - ease(Math.min(1, t * 2)));
          if (coin.destroyed) return;
          const at = between({ x: spot.x, y: -2 }, { x: up.x, y: up.y - 13 }, t);
          coin.position.set(at.x, at.y - Math.sin(t * Math.PI) * 46);
          coin.scale.x = Math.cos(t * Math.PI * 6);
        },
      },
      {
        ms: 2300,
        enter: () => {
          if (!coin.destroyed) coin.scale.x = 1;
          sounds.play("chime");
          pet.effects.sparkles(pet.toGlobal({ x: up.x, y: up.y - 13 }), 12, 26 * s, GOLD);
          pet.react({ eyes: "star", mouth: "grin", brows: "none" }, 2300);
          pet.say(
            pick([
              "A coin! I'm rich! 🪙",
              "One whole coin. Drinks are on me. 🪙",
              "Finders keepers. That's the law. 🪙",
            ]),
            2600,
          );
        },
        tick: (t) => (pet.pose.hover = Math.abs(Math.sin(t * Math.PI * 4)) * 9 * s * (1 - t)),
      },
      {
        ms: 800,
        enter: () => plush(pet)?.lookTo(side * 0.5),
        tick: (t) => {
          const k = putBack(zipper, t);
          const at = between(up, zipper.at, k);
          reach(pet, paw(side, at, k > 0.9 && t < 0.75));
          if (coin.destroyed) return;
          coin.position.set(at.x, at.y - 13 * (1 - k));
          coin.scale.set(1 - 0.4 * k);
          coin.visible = k < 0.95;
        },
      },
    ],
    () => {
      for (const thing of [detector, coin]) if (!thing.destroyed && !thing.parent) thing.destroy();
      packUp(pet);
    },
  );
}

const PINK_LIGHT = 0xff6fae;
const TEAL_LIGHT = 0x4ff0d8;
const BEAT = 520;

/** The best fan any song ever had. */
export function frontRow(pet: PetHandle): Activity {
  const s = pet.scale;
  const side = roomySide(pet);
  const zipper = stash(pet, side);
  const sticks = [drawGlowStick(TEAL_LIGHT), drawGlowStick(PINK_LIGHT)] as const;
  const trails = new Graphics();
  const paths: [Point[], Point[]] = [[], []];
  let clock = 0;
  /** Both arms up, sticks tilted by `tilts`, and the light they leave behind. */
  const wave = (tilts: readonly [number, number], lift: readonly [number, number], glow = true): void => {
    const paws = [-1, 1].map((side, i) => ({
      x: side * 47 + Math.sin(tilts[i]) * 9,
      y: -52 - lift[i],
    }));
    reach(pet, { left: paws[0], right: paws[1] });
    if (trails.destroyed) return;
    trails.clear();
    sticks.forEach((stick, i) => {
      stick.position.set(paws[i].x, paws[i].y);
      stick.rotation = tilts[i];
      const tip = { x: paws[i].x + Math.sin(tilts[i]) * 38, y: paws[i].y - Math.cos(tilts[i]) * 38 };
      paths[i].push(tip);
      if (paths[i].length > 14 || !glow) paths[i].shift();
      drawTrail(trails, paths[i], i ? PINK_LIGHT : TEAL_LIGHT);
    });
  };
  const notes = every(480, () =>
    pet.effects.note(pet.toGlobal({ x: randomBetween(40, 70) * pick([-1, 1]), y: -randomBetween(90, 115) })),
  );
  const dance = (deltaMs: number): number => {
    clock += deltaMs;
    const beat = (clock / BEAT) * Math.PI;
    pet.pose.hover = Math.abs(Math.sin(beat)) * 6 * s;
    return beat;
  };
  return new Sequence(
    [
      rummage(pet, zipper, side, pick(["The show's about to start!", "I got us front row seats. 🎶"])),
      {
        ms: 400,
        enter: () => {
          hold(pet, trails, ...sticks);
          sounds.play("pop");
          plush(pet)?.perk(1);
          pet.react({ eyes: "sparkle", mouth: "grin", brows: "none" }, 2600);
        },
        tick: (t) => {
          wave([-0.3, 0.3], [0, 0], false);
          zipper.show(1 - t * 1.2);
          for (const stick of sticks) {
            if (stick.destroyed) continue;
            const at = between(zipper.at, stick.position, ease(t));
            stick.position.set(at.x, at.y);
            stick.scale.set(0.3 + 0.7 * ease(t));
          }
        },
      },
      {
        // Together, from side to side.
        ms: BEAT * 6,
        enter: () => sounds.play("chime"),
        tick: (t, deltaMs) => {
          const beat = dance(deltaMs);
          const tilt = Math.sin(beat) * 0.75;
          wave([tilt, tilt], [Math.cos(beat) * 5, -Math.cos(beat) * 5]);
          pet.pose.lean = Math.sin(beat) * 0.09;
          notes(t, deltaMs);
        },
      },
      {
        // Then out and in, faster.
        ms: BEAT * 5,
        enter: () => {
          pet.say(pick(["WOOO! Louder! 🎶", "I know all the words! La la la! 🎶"]), 2400);
          pet.react({ eyes: "happy", mouth: "laugh", brows: "none", blush: true }, BEAT * 5);
        },
        tick: (t, deltaMs) => {
          const beat = dance(deltaMs) * 2;
          const open = 0.35 + Math.sin(beat) * 0.6;
          wave([-open, open], [Math.cos(beat) * 6, Math.cos(beat) * 6]);
          pet.pose.lean = Math.sin(beat / 2) * 0.05;
          notes(t, deltaMs);
        },
      },
      {
        // The big finish: both up high.
        ms: 1500,
        enter: () => {
          pet.pose.lean = 0;
          sounds.play("sparkle");
          pet.effects.confetti(pet.headTop(), 22);
          pet.effects.sparkles(pet.toGlobal({ x: 0, y: -110 }), 14, 60 * s, [TEAL_LIGHT, PINK_LIGHT, 0xffffff]);
          pet.react({ eyes: "star", mouth: "grin", brows: "none" }, 1500);
          pet.say(pick(["ENCORE! ENCORE!", "Best concert ever. I was the concert."]), 2400);
        },
        tick: (t) => {
          pet.pose.hover = Math.sin(Math.min(1, t * 3) * Math.PI) * 22 * s;
          wave([0.42, -0.42], [14, 14]);
        },
      },
      {
        ms: 800,
        enter: () => {
          if (!trails.destroyed) trails.clear();
          pet.pose.hover = 0;
          plush(pet)?.lookTo(side * 0.5);
        },
        tick: (t) => {
          const k = putBack(zipper, t);
          reach(pet, paw(side, between({ x: side * 47, y: -60 }, zipper.at, k), k > 0.9 && t < 0.75));
          sticks.forEach((stick, i) => {
            if (stick.destroyed) return;
            const at = between({ x: (i ? 1 : -1) * 47, y: -62 }, zipper.at, k);
            stick.position.set(at.x, at.y);
            stick.scale.set(1 - 0.75 * k);
            stick.visible = k < 0.95;
          });
        },
      },
    ],
    () => packUp(pet),
  );
}

/** Throws a coin in the air at `at`, that bounces around for a while. */
function tossCoin(pet: PetHandle, at: Point, vx: number, vy: number, lifeMs = 2600): void {
  const coin = drawCoin(randomBetween(6.5, 9.5));
  const size = pet.scale;
  const turn = randomBetween(0.008, 0.016);
  coin.scale.set(size);
  pet.effects.thing(coin, at, {
    vx,
    vy,
    gravity: 0.0014,
    bounce: 0.52,
    radius: 8 * size,
    lifeMs: lifeMs * randomBetween(0.85, 1.15),
    // It flips in the air, and lies still once it stops bouncing.
    tick: (p) => {
      const flat = p.vy === 0 && p.gravity !== 0 && p.lifeMs < p.maxLifeMs * 0.6;
      if (!flat) coin.scale.x = size * (0.25 + 0.75 * Math.abs(Math.cos((p.maxLifeMs - p.lifeMs) * turn)));
      else coin.scale.x += (size - coin.scale.x) * 0.2;
    },
  });
}

/** From one side of the screen to the other, raining coins out of nowhere. */
export function coinRush(pet: PetHandle): Activity {
  const s = pet.scale;
  const area = pet.screens.areaAt(pet.x);
  const home = pet.x;
  const side = roomySide(pet);
  const far = side > 0 ? area.x + area.width - 70 * s : area.x + 70 * s;
  const near = side > 0 ? area.x + 70 * s : area.x + area.width - 70 * s;
  const speed = 1.05 * Math.max(0.8, s);
  // Wide screens get as many coins as small ones, just further apart.
  const spill = every(62, () => {
    const heading = Math.sign(pet.pose.lean) || side;
    tossCoin(
      pet,
      pet.toGlobal({ x: -heading * randomBetween(8, 34), y: -randomBetween(20, 80) }),
      -heading * randomBetween(-0.12, 0.2),
      -randomBetween(0.28, 0.62),
    );
  });
  const jingle = every(190, () => sounds.play("sparkle"));
  const dust = every(90, () =>
    pet.effects.dust({ x: pet.x, y: pet.ground }, -Math.sign(pet.pose.lean), -0.4, 2, 12 * s),
  );
  const giant = drawCoin(40);
  const dash = (to: number, enter?: () => void): Step => ({
    ms: 5000,
    enter: () => {
      enter?.();
      pet.pose.lean = Math.sign(to - pet.x) * 0.2;
      sounds.play("whoosh");
    },
    tick: (t, deltaMs) => {
      spill(t, deltaMs);
      jingle(t, deltaMs);
      dust(t, deltaMs);
      const flap = Math.sin((t * 5000) / 45) * 9;
      reach(pet, { left: { x: -42, y: -56 + flap }, right: { x: 42, y: -56 - flap } });
    },
    until: (deltaMs) => pet.walkTowards(to, speed, deltaMs),
  });
  return new Sequence(
    [
      {
        // Looks one way, then the other: something's coming.
        ms: 1100,
        enter: () => {
          pet.say(pick(["Uh-oh. I feel a coin coming on...", "It's payday! Everybody stand back!"]), 2200);
          pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, 1100);
        },
        tick: (t) => plush(pet)?.lookTo((t < 0.5 ? -side : side) * 0.6),
      },
      {
        ms: 800,
        enter: () => {
          pet.react({ eyes: "star", mouth: "grin", brows: "none" }, 800);
          plush(pet)?.lookTo(null);
          plush(pet)?.perk(1);
          sounds.play("rocket");
        },
        tick: (t, deltaMs) => {
          pet.pose.scaleY = 1 - Math.sin(t * Math.PI) * 0.12;
          pet.pose.lean = Math.sin(t * Math.PI * 14) * 0.05;
          if (t > 0.2) spill(t, deltaMs);
        },
      },
      dash(far, () => {
        plush(pet)?.march(true);
        plush(pet)?.perk(-1);
        pet.say(pick(["COINS! COINS! COINS! 🪙", "Free money! Mostly shiny! 🪙"]), 2600);
        pet.react({ eyes: "star", mouth: "laugh", brows: "none" }, 9000);
      }),
      dash(near),
      dash(home),
      {
        // Stops, very proud, and forgets what goes up.
        ms: 900,
        enter: () => {
          plush(pet)?.march(false);
          plush(pet)?.perk(0);
          reach(pet);
          pet.pose.lean = 0;
          pet.effects.dust({ x: pet.x, y: pet.ground }, side, -0.5, 8, 22 * s);
          pet.react({ eyes: "happy", mouth: "grin", brows: "none" }, 900);
        },
        tick: (t) => (pet.pose.scaleY = 1 + Math.cos(t * Math.PI * 5) * 0.06 * (1 - t)),
      },
      {
        // The biggest one was still up there.
        ms: 620,
        enter: () => {
          pet.react({ eyes: "tiny", mouth: "o", brows: "raised" }, 620);
          giant.scale.set(s);
          pet.effects.thing(
            giant,
            { x: pet.x + side * 62 * s, y: area.y - 60 * s },
            {
              lifeMs: 4200,
              tick: () => {},
            },
          );
        },
        tick: (t) => {
          if (giant.destroyed) return;
          giant.position.set(pet.x + side * 62 * s, area.y - 60 * s + (pet.ground - 40 * s - area.y + 60 * s) * t * t);
          giant.rotation = (1 - t) * 5;
        },
      },
      {
        ms: 2600,
        enter: () => {
          sounds.play("boom");
          const hit = { x: pet.x + side * 62 * s, y: pet.ground - 2 };
          pet.effects.flash(180, 0xffe9a8, 0.2);
          pet.effects.ring(hit, 0xffcf4d, 170 * s, 560, 5, 0.24);
          pet.effects.dust(hit, 0, -1, 12, 40 * s);
          pet.effects.sparkles({ x: hit.x, y: hit.y - 40 * s }, 20, 70 * s, GOLD);
          for (let i = 0; i < 16; i++)
            tossCoin(
              pet,
              { x: hit.x + randomBetween(-30, 30) * s, y: hit.y - 20 },
              randomBetween(-0.4, 0.4),
              -randomBetween(0.45, 0.95),
              2300,
            );
          plush(pet)?.lookTo(side * 0.5);
          pet.react({ eyes: "sparkle", mouth: "grin", brows: "none", blush: true }, 2600);
          pet.say(pick(["...I'm framing that one.", "And THAT is why bunnies have big ears."]), 2800);
        },
        tick: (t) => (pet.pose.hover = Math.sin(Math.min(1, t * 5) * Math.PI) * 20 * s),
      },
    ],
    () => {
      if (!giant.destroyed && !giant.parent) giant.destroy();
      packUp(pet);
    },
  );
}

// --- Coming and going ---------------------------------------------------------------

/** A zipper in the air next to it: `show(open, slide)` draws it. */
function door(pet: PetHandle) {
  const view = new Graphics();
  let placed = false;
  return {
    view,
    show(open: number, slide: number): void {
      if (view.destroyed) return;
      if (!placed) {
        placed = true;
        view.scale.set(pet.scale);
        pet.effects.thing(view, { x: pet.x, y: pet.ground - 4 }, { lifeMs: 20_000, fade: "none" });
      }
      drawDoor(view, open, slide);
    },
    fade(alpha: number): void {
      if (!view.destroyed) view.alpha = alpha;
    },
    remove(): void {
      if (view.destroyed) return;
      if (placed) pet.effects.remove(view);
      else view.destroy();
    },
  };
}

const zipping = every(70, () => sounds.play("click"));

/** Unzips the air and hops out of it. */
export function unzip(pet: PetHandle, hello: () => void): Activity {
  const way = door(pet);
  const middle = DOOR_HEIGHT * 0.32 * pet.scale;
  return new Sequence(
    [
      {
        ms: 850,
        enter: () => (pet.pose.alpha = 0),
        tick: (t, deltaMs) => {
          way.show(ease(clamp(t * 1.6 - 0.6, 0, 1)), ease(Math.min(1, t * 1.25)));
          zipping(t, deltaMs);
        },
      },
      {
        // Two lights in the dark, coming closer.
        ms: 420,
        enter: () => {
          pet.pose.alpha = 1;
          pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, 900);
        },
        tick: (t) => {
          pet.pose.hover = middle;
          pet.pose.scaleX = pet.pose.scaleY = 0.15 + 0.4 * ease(t);
        },
      },
      {
        ms: 420,
        enter: () => {
          sounds.play("boing");
          reach(pet, { left: { x: -46, y: -60 }, right: { x: 46, y: -60 } });
        },
        tick: (t) => {
          pet.pose.hover = middle * (1 - t) + Math.sin(t * Math.PI) * 46 * pet.scale;
          pet.pose.scaleX = pet.pose.scaleY = 0.55 + 0.45 * ease(t);
        },
      },
      {
        ms: 700,
        enter: () => {
          pet.pose.hover = 0;
          reach(pet);
          pet.effects.dust({ x: pet.x, y: pet.ground }, 0, -1, 8, 30 * pet.scale);
          pet.react({ eyes: "happy", mouth: "grin", brows: "none" }, 1500);
          hello();
        },
        tick: (t, deltaMs) => {
          pet.pose.scaleX = 1 + Math.cos(t * Math.PI * 4) * 0.1 * (1 - t);
          pet.pose.scaleY = 1 - Math.cos(t * Math.PI * 4) * 0.12 * (1 - t);
          way.show(1 - ease(Math.min(1, t * 1.6)), 1 - 0.98 * ease(t));
          if (t < 0.8) zipping(t, deltaMs);
          way.fade(clamp((1 - t) * 4, 0, 1));
        },
      },
    ],
    () => {
      way.remove();
      packUp(pet);
    },
  );
}

/** Unzips the air, hops in and closes it from the inside. */
export function zipAway(pet: PetHandle, goodbye: () => void): Activity {
  const way = door(pet);
  const middle = DOOR_HEIGHT * 0.32 * pet.scale;
  return new Sequence(
    [
      {
        ms: 1300,
        enter: () => {
          goodbye();
          pet.react({ eyes: "happy", mouth: "smile", brows: "none" }, 1300);
        },
        tick: (t) => reach(pet, { right: { x: 45 + Math.sin(t * Math.PI * 7) * 6, y: -62 } }),
      },
      {
        ms: 750,
        enter: () => reach(pet),
        tick: (t, deltaMs) => {
          way.show(ease(clamp(t * 1.6 - 0.6, 0, 1)), ease(Math.min(1, t * 1.25)));
          zipping(t, deltaMs);
        },
      },
      {
        ms: 520,
        enter: () => {
          sounds.play("boing");
          pet.react({ eyes: "squeeze", mouth: "grin", brows: "none" }, 520);
        },
        tick: (t) => {
          pet.pose.hover = middle * t + Math.sin(t * Math.PI) * 40 * pet.scale;
          pet.pose.scaleX = pet.pose.scaleY = 1 - 0.85 * ease(t);
          pet.pose.alpha = clamp((1 - t) * 5, 0, 1);
        },
      },
      {
        ms: 650,
        enter: () => (pet.pose.alpha = 0),
        tick: (t, deltaMs) => {
          way.show(1 - ease(Math.min(1, t * 1.6)), 1 - 0.98 * ease(t));
          if (t < 0.8) zipping(t, deltaMs);
          way.fade(clamp((1 - t) * 4, 0, 1));
        },
      },
    ],
    () => {
      way.remove();
      packUp(pet);
    },
  );
}
