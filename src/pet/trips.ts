/**
 * Going to get a glass of water. Mochi and Ribbit simply walk off the
 * screen and back, each with its own gait; the others have better ways to
 * travel. Pebble, who can't walk, takes one enormous jump through the top of
 * the screen and comes back as a (small, polite) meteor.
 */
import { Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { randomBetween } from "../shared/math";
import { burrowWay } from "./burrow";
import { ease, every, Sequence, SLIDE_HEIGHT, type Activity, type PetHandle } from "./hobbies";
import { PALETTE } from "./palette";
import { hangThread, type Thread } from "./silk";
import { sounds } from "./sounds";
import { castCircle } from "./spellCircle";

export interface Trip {
  /** Off it goes: the pet is out of sight when this ends. */
  leave(pet: PetHandle): Activity;
  /** Back with the glass, landing at `home` (overlay x). */
  arrive(pet: PetHandle, home: number): Activity;
}

/** How high the pet has to be for its feet to clear the top of its screen. */
const skyHeight = (pet: PetHandle): number => pet.ground - pet.screens.areaAt(pet.x).y + 60;
const floor = (pet: PetHandle): Point => ({ x: pet.x, y: pet.ground - 2 });
const middle = (pet: PetHandle): Point => pet.toGlobal({ x: 0, y: -pet.character.height / 2 });

/** One puff of a meteor's tail, left in the air as it cools down. */
function ember(pet: PetHandle, at: Point): void {
  const size = randomBetween(7, 15) * pet.scale;
  const puff = new Graphics()
    .circle(0, 0, size)
    .fill({ color: Math.random() < 0.5 ? 0xffb347 : 0xff8a4c, alpha: 0.5 })
    .circle(0, 0, size * 0.5)
    .fill({ color: 0xffe9b0, alpha: 0.8 });
  pet.effects.thing(
    puff,
    { x: at.x + randomBetween(-12, 12) * pet.scale, y: at.y + randomBetween(-26, -8) * pet.scale },
    { vy: -0.03, lifeMs: randomBetween(300, 480), grow: -0.0018, fade: "linear" },
  );
}

/** Leaves embers all along the way, however far the meteor fell in one frame. */
function emberTail(pet: PetHandle): () => void {
  let last: Point | null = null;
  return () => {
    // From the pose, not from the drawn body: that one is still a frame behind.
    const at = { x: pet.x, y: pet.ground - pet.pose.hover - (pet.character.height / 2) * pet.scale };
    const from = last ?? at;
    const puffs = Math.max(1, Math.round(Math.hypot(at.x - from.x, at.y - from.y) / (14 * pet.scale)));
    for (let i = 1; i <= puffs; i++) {
      ember(pet, { x: from.x + ((at.x - from.x) * i) / puffs, y: from.y + ((at.y - from.y) * i) / puffs });
    }
    last = at;
  };
}

const meteor: Trip = {
  leave: (pet) =>
    new Sequence([
      {
        // It trembles with effort. It does not bend: it's a rock.
        ms: 650,
        enter: () => pet.react({ eyes: "squeeze", mouth: "flat", brows: "focused" }, 1400),
        tick: (t) => {
          pet.pose.lean = Math.sin(t * 70) * 0.03 * t;
          if (Math.random() < 0.25) pet.effects.dust(floor(pet), 0, -1, 1, 40 * pet.scale);
        },
      },
      {
        ms: 620,
        enter: () => {
          pet.pose.lean = 0;
          sounds.play("whoosh");
          pet.effects.dust(floor(pet), 0, -1, 10, 42 * pet.scale);
          pet.effects.ring(floor(pet), 0xb9c4d6, 70 * pet.scale, 380, 3, 0.24);
        },
        tick: (t) => (pet.pose.hover = (1 - (1 - t) * (1 - t)) * skyHeight(pet)),
      },
    ]),
  arrive: (pet, home) => {
    const tail = emberTail(pet);
    // Falls in at an angle, from whichever side has more sky.
    const area = pet.screens.areaAt(home);
    const from = home < area.x + area.width / 2 ? 260 : -260;
    return new Sequence([
      {
        ms: 780,
        enter: () => {
          pet.react({ eyes: "half", mouth: "flat", brows: "none" }, 2600);
          sounds.play("whoosh");
          pet.setX(home + from);
          pet.pose.hover = skyHeight(pet);
        },
        tick: (t) => {
          const fallen = t * (0.45 + 0.55 * t);
          pet.setX(home + from * (1 - fallen));
          pet.pose.hover = (1 - fallen) * skyHeight(pet);
          pet.pose.lean = Math.sign(from) * 0.22 * (1 - fallen);
          tail();
        },
      },
      {
        // A light landing: some dust, a few chips, and it rocks to a stop.
        ms: 700,
        enter: () => {
          pet.setX(home);
          pet.pose.hover = 0;
          sounds.play("thud");
          pet.effects.dust(floor(pet), 0, -1, 10, 42 * pet.scale);
          pet.effects.chips(floor(pet), 0, -0.7, 4);
          pet.effects.ring(floor(pet), 0xb9c4d6, 80 * pet.scale, 380, 3, 0.22);
        },
        tick: (t) => (pet.pose.lean = Math.sin(t * Math.PI * 4) * 0.09 * (1 - t)),
      },
    ]);
  },
};

const puddle: Trip = {
  leave: (pet) =>
    new Sequence([
      {
        ms: 480,
        enter: () => pet.effects.puddle(floor(pet), PALETTE.water, 84 * pet.scale),
        tick: (t) => {
          pet.pose.scaleY = 1 - ease(t) * 0.94;
          pet.pose.scaleX = 1 + ease(t) * 0.7;
        },
      },
      { ms: 180, tick: (t) => (pet.pose.alpha = 1 - t) },
    ]),
  // Back the way water comes back: as rain.
  arrive: (pet, home) => {
    const rain = every(120, () => pet.effects.rain({ x: home, y: pet.screens.areaAt(home).y + 10 }, 90));
    return new Sequence([
      {
        ms: 620,
        enter: () => {
          pet.setX(home);
          pet.pose.hover = skyHeight(pet);
          pet.pose.scaleY = 1.18;
          pet.pose.scaleX = 0.88;
          pet.react({ eyes: "happy", mouth: "laugh", brows: "none" }, 900);
        },
        tick: (t, deltaMs) => {
          pet.pose.hover = (1 - t * t) * skyHeight(pet);
          rain(t, deltaMs);
        },
      },
      {
        ms: 620,
        enter: () => {
          pet.pose.hover = 0;
          pet.effects.splash(floor(pet), 0, -0.8, PALETTE.water, 12);
        },
        tick: (t) => {
          const k = Math.cos(t * Math.PI * 3) * (1 - t);
          pet.pose.scaleY = 1 - k * 0.42;
          pet.pose.scaleX = 1 + k * 0.36;
        },
      },
    ]);
  },
};

const floating: Trip = {
  leave: (pet) =>
    new Sequence([
      {
        ms: 1500,
        enter: () => pet.react({ eyes: "closed", mouth: "smile", brows: "none", puffed: true }, 1500),
        tick: (t) => {
          pet.pose.hover = t * t * skyHeight(pet);
          pet.pose.lean = Math.sin(t * Math.PI * 3) * 0.06;
        },
      },
    ]),
  // It filled the glass itself.
  arrive: (pet, home) => {
    const rain = every(70, () => pet.effects.rain(pet.toGlobal({ x: 0, y: -8 }), 56 * pet.scale));
    return new Sequence([
      {
        ms: 1800,
        enter: () => {
          pet.setX(home);
          pet.pose.hover = skyHeight(pet);
        },
        tick: (t, deltaMs) => {
          pet.pose.hover = (1 - t) * (1 - t) * skyHeight(pet);
          pet.pose.lean = Math.sin(t * Math.PI * 4) * 0.07 * (1 - t);
          rain(t, deltaMs);
        },
      },
    ]);
  },
};

const teleport: Trip = {
  leave: (pet) =>
    new Sequence([
      {
        ms: 800,
        enter: () => {
          pet.react({ eyes: "closed", mouth: "smile", brows: "none" }, 1100);
          castCircle(pet, floor(pet), 58 * pet.scale, 0xb48cff, 1100, { flatten: 0.26, spin: 0.003 });
        },
        tick: (t) => (pet.pose.hover = ease(t) * 12 * pet.scale),
      },
      {
        ms: 260,
        enter: () => {
          pet.effects.sparkles(middle(pet), 18, 40);
          sounds.play("sparkle");
        },
        tick: (t) => {
          pet.pose.alpha = 1 - t;
          pet.pose.scaleX = 1 - t * 0.8;
          pet.pose.scaleY = 1 + t * 0.4;
        },
      },
    ]),
  arrive: (pet, home) =>
    new Sequence([
      {
        ms: 650,
        enter: () => {
          pet.setX(home);
          pet.pose.alpha = 0;
          castCircle(pet, floor(pet), 58 * pet.scale, 0xb48cff, 1500, { flatten: 0.26, spin: 0.003 });
        },
      },
      {
        ms: 650,
        enter: () => {
          pet.effects.sparkles(middle(pet), 16, 40);
          sounds.play("sparkle");
        },
        tick: (t) => {
          pet.pose.alpha = Math.min(1, t * 2);
          pet.pose.hover = (1 - ease(t)) * 14 * pet.scale;
        },
      },
    ]),
};

/** Kaboo travels by explosion. It works. Nobody knows why. */
const explosion: Trip = {
  leave: (pet) =>
    new Sequence([
      {
        ms: 750,
        enter: () => pet.react({ eyes: "half", mouth: "smirk", brows: "focused" }, 800),
        tick: every(90, () => pet.effects.charge(pet.toGlobal(pet.character.wand ?? { x: 0, y: -90 }), 45)),
      },
      {
        ms: 160,
        enter: () => {
          pet.effects.puff(middle(pet), 2.4 * pet.scale);
          sounds.play("boom");
        },
        tick: (t) => (pet.pose.alpha = 1 - t),
      },
    ]),
  arrive: (pet, home) =>
    new Sequence([
      {
        ms: 60,
        enter: () => {
          pet.setX(home);
          pet.pose.alpha = 0;
        },
      },
      {
        ms: 800,
        enter: () => {
          pet.effects.puff(middle(pet), 2.4 * pet.scale);
          pet.react({ eyes: "star", mouth: "laugh", brows: "none" }, 1500);
        },
        tick: (t) => {
          pet.pose.alpha = Math.min(1, t * 5);
          pet.pose.hover = Math.sin(Math.min(1, t * 1.4) * Math.PI) * 22 * pet.scale;
        },
      },
    ]),
};

const slide: Trip = {
  leave: (pet) => {
    const { left, right } = pet.screens.span;
    const direction = pet.x - left < right - pet.x ? -1 : 1;
    let speed = 0.25;
    return new Sequence([
      {
        ms: 280,
        enter: () => pet.react({ eyes: "squeeze", mouth: "grin", brows: "focused" }, 2000),
        tick: (t) => {
          pet.pose.lean = direction * ease(t) * 1.45;
          pet.pose.hover = ease(t) * SLIDE_HEIGHT * pet.scale;
        },
      },
      {
        ms: 8000,
        tick: (_t, deltaMs) => {
          speed = Math.min(1.3, speed + deltaMs * 0.0016);
          pet.setX(pet.x + direction * speed * deltaMs);
          if (Math.random() < 0.4) pet.effects.snow({ x: pet.x - direction * 24, y: pet.ground - 8 });
        },
        until: () => pet.x < left - 130 || pet.x > right + 130,
      },
    ]);
  },
  arrive: (pet, home) => {
    const { left, right } = pet.screens.span;
    const from = home - left < right - home ? left - 120 : right + 120;
    const direction = Math.sign(home - from);
    return new Sequence([
      {
        ms: 1400,
        enter: () => {
          pet.setX(from);
          pet.pose.lean = direction * 1.45;
          pet.pose.hover = SLIDE_HEIGHT * pet.scale;
          pet.react({ eyes: "sparkle", mouth: "grin", brows: "none" }, 1800);
        },
        tick: (t) => {
          pet.setX(from + (home - from) * (1 - (1 - t) * (1 - t)));
          if (Math.random() < 0.4 * (1 - t)) pet.effects.snow({ x: pet.x - direction * 24, y: pet.ground - 8 });
        },
      },
      {
        ms: 360,
        tick: (t) => {
          pet.pose.lean = direction * 1.45 * (1 - ease(t));
          pet.pose.hover = SLIDE_HEIGHT * pet.scale * (1 - ease(t));
        },
      },
    ]);
  },
};

const melt: Trip = {
  leave: (pet) =>
    new Sequence([
      {
        ms: 1000,
        enter: () => {
          pet.react({ eyes: "happy", mouth: "wavy", brows: "none" }, 1000);
          pet.effects.puddle(floor(pet), pet.character.traits.goo, 110 * pet.scale);
        },
        tick: (t) => {
          pet.pose.scaleY = 1 - ease(t) * 0.95;
          pet.pose.scaleX = 1 + ease(t) * 0.7 + Math.sin(t * 24) * 0.04;
          pet.pose.alpha = 1 - Math.max(0, t - 0.75) / 0.25;
        },
      },
    ]),
  arrive: (pet, home) =>
    new Sequence([
      {
        ms: 1100,
        enter: () => {
          pet.setX(home);
          pet.effects.puddle(floor(pet), pet.character.traits.goo, 110 * pet.scale);
        },
        tick: (t) => {
          const k = ease(Math.min(1, t * 1.3));
          const jelly = Math.sin(t * 20) * 0.08 * (1 - t);
          pet.pose.alpha = Math.min(1, t * 4);
          pet.pose.scaleY = Math.max(0.04, 0.06 + k * 0.94 + jelly);
          pet.pose.scaleX = 1.7 - k * 0.7 - jelly;
        },
      },
    ]),
};

const fading: Trip = {
  leave: (pet) =>
    new Sequence([
      {
        ms: 900,
        enter: () => pet.react({ eyes: "wink", mouth: "smile", brows: "none" }, 900),
        tick: (t) => {
          pet.pose.alpha = 1 - ease(t);
          pet.pose.hover = ease(t) * 50 * pet.scale;
          pet.pose.lean = Math.sin(t * Math.PI * 3) * 0.12;
        },
      },
    ]),
  arrive: (pet, home) =>
    new Sequence([
      {
        ms: 1200,
        enter: () => {
          pet.setX(home);
          pet.pose.alpha = 0;
        },
        tick: (t) => {
          pet.pose.alpha = ease(t);
          pet.pose.hover = (1 - ease(t)) * 50 * pet.scale;
        },
      },
    ]),
};

/** Aracnídeo takes the thread: up through the top of the screen, and back down with the glass. */
const thread = (pet: PetHandle, x: number | null): Activity => {
  let silk: Thread | null = null;
  const height = skyHeight(pet) + 20;
  return new Sequence(
    [
      {
        ms: 1300,
        enter: () => {
          if (x !== null) {
            pet.setX(x);
            pet.pose.hover = height;
          }
          silk = hangThread(pet, () => pet.headTop());
        },
        tick: (t) => {
          pet.pose.hover = height * (x === null ? ease(t) : 1 - ease(t));
          pet.pose.lean = Math.sin(t * Math.PI * 5) * 0.07 * (1 - t);
        },
      },
    ],
    () => silk?.cut(),
  );
};
const silkLift: Trip = { leave: (pet) => thread(pet, null), arrive: (pet, home) => thread(pet, home) };

/** Nix goes underground, and digs its way back up with the glass. */
const tunnel: Trip = {
  leave: (pet) => {
    const way = burrowWay(pet, true);
    return new Sequence(way.steps, way.cleanup);
  },
  arrive: (pet, home) => {
    const way = burrowWay(pet, false, home);
    return new Sequence(way.steps, way.cleanup);
  },
};

/** Azul runs across the sky, as reindeer do when nobody's looking. */
const sleighless = (pet: PetHandle, up: boolean): Activity => {
  const height = skyHeight(pet) + 40;
  const dust = every(90, () =>
    pet.effects.sparkles(pet.toGlobal({ x: 0, y: -4 }), 2, 26 * pet.scale, [0xffc0de, 0xffd166, 0xffffff]),
  );
  return new Sequence([
    {
      ms: 1400,
      enter: () => {
        if (!up) pet.pose.hover = height;
      },
      tick: (t, deltaMs) => {
        pet.pose.hover = height * (up ? t * t : (1 - t) * (1 - t));
        pet.pose.lean = Math.sin(t * Math.PI * 6) * 0.08 * (up ? 1 : 1 - t);
        dust(t, deltaMs);
      },
    },
  ]);
};
const skyRun: Trip = {
  leave: (pet) => sleighless(pet, true),
  arrive: (pet, home) => {
    pet.setX(home);
    return sleighless(pet, false);
  },
};

/** The pets with a way of their own; the rest walk. */
export const TRIPS: Record<string, Trip> = {
  rock: meteor,
  droplet: puddle,
  cloud: floating,
  elf: teleport,
  mage: explosion,
  penguin: slide,
  slime: melt,
  ghost: fading,
  spider: silkLift,
  fox: tunnel,
  reindeer: skyRun,
};
