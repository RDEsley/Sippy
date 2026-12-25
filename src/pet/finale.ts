/**
 * The grand finale of a mastered pet (level 99): night falls over the
 * screen, a world of its own rises (finaleScenes.ts), rockets go up, the pet's giant spirit rises and gets crowned, the
 * sky fills with fireworks in the pet's own colors and shape, and it ends
 * with something only that pet would say to you.
 */
import { AlphaFilter, Container, Graphics, Rectangle } from "pixi.js";

import type { Point } from "../shared/bridge";
import { L } from "../shared/i18n";
import { pick, randomBetween } from "../shared/math";
import { ACCESSORIES } from "./accessories";
import { SCENES } from "./finaleScenes";
import { ease, every, Sequence, type Activity, type PetHandle } from "./hobbies";
import { bodyOf, faceOf } from "./petImages";
import { sounds } from "./sounds";
import { banner } from "./specials";

export type ShellShape = "drop" | "flower" | "star" | "heart" | "snowflake" | "moon";

export interface FinaleStyle {
  /** The fireworks' colors, from the pet's own palette. */
  colors: readonly number[];
  /** What its signature shells draw in the sky. */
  shape: ShellShape;
  /** What it says as the lights go down... */
  opening: string;
  /** ...and once the show is over. */
  message: string;
}

export const FINALES: Record<string, FinaleStyle> = {
  droplet: {
    colors: [0x7fd4ff, 0x3fa9f5, 0xc9f1ff, 0x9b8cff],
    shape: "drop",
    opening: "Lights down. It's about to rain light. 💧",
    message: "Level 99... I started out as a single drop. With you, I became a whole ocean. 🌊",
  },
  mochi: {
    colors: [0xffb3cf, 0xff7fae, 0xfff0f5, 0xb7e08a],
    shape: "flower",
    opening: "Close your eyes... okay, open them! 🌸",
    message: "Hard days came and went, and I never got any harder. That's because of you. Level 99, still soft. 🌸",
  },
  cloud: {
    colors: [0xffffff, 0xa9d4ff, 0xffe28a, 0xffb0d0],
    shape: "star",
    opening: "I cleared the sky. Just for this. ☁️",
    message:
      "I've drifted over the whole world, and this is still my favorite piece of sky: the one with you under it. ☁️",
  },
  elf: {
    colors: [0xf4f1ff, 0xffd97a, 0x9be8c8, 0xc3b4ff],
    shape: "flower",
    opening: "I saved one spell for tonight. It's completely useless. You'll love it. ✨",
    message: "I've filled whole grimoires, but the page I'll reread the most is the one about our afternoons. ✨",
  },
  mage: {
    colors: [0xff4d5e, 0xff9a3d, 0xffd166, 0xff7bd0],
    shape: "star",
    opening: "Stand back! Tonight the sky itself is my target! 💥",
    message:
      "Did you see that?! The biggest blast of my career... and you're still the best thing that ever happened to it! 💥",
  },
  frog: {
    colors: [0x9be36f, 0xffe066, 0x5cc9a0, 0xff9fb8],
    shape: "heart",
    opening: "Tonight, the fireflies are HUGE. 🐸",
    message:
      "I used to think my pond was the whole world. Then you came along, and the world got a lot bigger. Ribbit. 🐸",
  },
  penguin: {
    colors: [0x8fd3ff, 0xffffff, 0xffa94d, 0x7a9bff],
    shape: "snowflake",
    opening: "Dressed for the occasion. As always. 🐧",
    message:
      "Penguins cross all that ice to get back to the one they picked. I picked you. Level 99 and I'd waddle it again. 🐧",
  },
  slime: {
    colors: [0x7fd4ff, 0x9a7cff, 0xffd35c, 0xffffff],
    shape: "drop",
    opening: "The whole town closed early. Tonight is the Harvest Festival, and I'm the harvest! 🏮",
    message:
      "I woke up alone in a dark cave. Now I have a town, a wolf, a dragon who borrows my comics... and you. Level 99, and still not a bad slime. 💧",
  },
  ghost: {
    colors: [0x8df0e4, 0xb9aaff, 0xffd36b, 0xffffff],
    shape: "moon",
    opening: "Lanterns up. The night shift begins. 🏮",
    message: "They say ghosts leave once their business is done. Mine is done... and I'm staying anyway. For you. 👻",
  },
  rock: {
    colors: [0xffc857, 0x9ddb7c, 0xc9d2e3, 0xff8a5c],
    shape: "heart",
    opening: "...Something is about to happen. I may even blink.",
    message: "I'm a rock. Nothing moves me. ...You did. 🪨",
  },
  fox: {
    colors: [0xffffff, 0xff9a4d, 0xbfe3ff, 0xee7b30],
    shape: "snowflake",
    opening: "Shh... listen. Do you hear it? The sky is about to snow light. ❄️",
    message:
      "I can hear a mouse under the snow, but my favorite sound is you coming back every day. Level 99, and I'm all ears. 🧡",
  },
  reindeer: {
    colors: [0xffc0de, 0xd8bdf8, 0x58b8f0, 0xffd166],
    shape: "heart",
    opening: "Doctor's orders: tonight, just look up. 🩺",
    message:
      "I've listened to a lot of hearts, and yours is still my favorite. Level 99, and I'm prescribing you one more day together. Every day. 💙",
  },
  knight: {
    colors: [0xc9283a, 0xf1f5fb, 0xff8a7c, 0xffd166],
    shape: "star",
    opening: "Look up. Tonight the sky is taking the oath with me. ⚔️",
    message:
      "I've knelt before kings and none of them drank enough water. You, I'd follow anywhere. Level 99, and my sword is still yours. ❤️",
  },
  zombie: {
    colors: [0xf58a3c, 0xc6e09a, 0xb48cff, 0xffd08a],
    shape: "moon",
    opening: "The moon is full, and so are the pumpkins. Look up. 🎃",
    message:
      "They told me zombies don't have a heartbeat. Then you came back, day after day, and I heard one. Level 99. Whatever I'm made of, all my pieces are yours. 🧡",
  },
  bunny: {
    colors: [0xffcf4d, 0xcf2433, 0xff6fae, 0xffffff],
    shape: "star",
    opening: "I've been saving this one at the back of the zipper. 🌟",
    message:
      "All this time I was hunting for treasure, and it was sitting right there, drinking its water. Level 99. I wouldn't trade you for all the coins in the world. 💛",
  },
  guardian: {
    colors: [0xe4574f, 0xffc94d, 0x86c950, 0xffffff],
    shape: "star",
    opening: "They lit the signal. Somebody needs me... or lunch is ready. 🍔",
    message:
      "I've guarded this city for a long time and never knew who I was doing it for. Then you sat down, had some water, and stayed. Level 99. The last bite is always yours. ❤️",
  },
  spider: {
    colors: [0xa58be8, 0x46d3c3, 0xffc45c, 0xffffff],
    shape: "star",
    opening: "I hung every star up there myself. By a thread. 🌟",
    message:
      "I've tied a thousand threads in my life, and the strongest one goes from me to you. Level 99, little hero. 💜",
  },
  pirate: {
    colors: [0xd0122c, 0xffd166, 0xffffff, 0x6fc8f5],
    shape: "star",
    opening: "Everybody on deck! Tonight the whole sea is watching. 🏴‍☠️",
    message:
      "They told me a captain needs two arms. Then you came along, one glass at a time, and I never needed another hand. Level 99. There's a place on my ship with your name on it. ❤️",
  },
};

/** How dark the night gets, so each world stands out over any window. */
const DARK = 0.78;

const styleOf = (pet: PetHandle): FinaleStyle => FINALES[pet.character.id] ?? FINALES.droplet;

const TAU = Math.PI * 2;
const NIGHT = 0x0b1030;
const GOLD = 0xffd166;
const easeOut = (t: number): number => 1 - (1 - t) * (1 - t);

// --- Shells ------------------------------------------------------------------

/** The outline of a shape as points around (0, 0), about 1 in size. */
function shapePoints(shape: ShellShape, count = 40): Point[] {
  const around = (at: (a: number, i: number) => Point): Point[] =>
    Array.from({ length: count }, (_, i) => at((i / count) * TAU, i));
  const polar = (radius: (a: number) => number): Point[] =>
    around((a) => ({ x: Math.sin(a) * radius(a), y: -Math.cos(a) * radius(a) }));
  switch (shape) {
    case "heart":
      return around((a) => ({
        x: Math.pow(Math.sin(a), 3) * 0.95,
        y: -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 17,
      }));
    case "drop":
      return around((a) => ({ x: Math.sin(a) * Math.pow(Math.sin(a / 2), 1.6) * 0.8, y: -Math.cos(a) }));
    case "flower":
      return polar((a) => 0.62 + 0.38 * Math.cos(5 * a));
    case "star": {
      // Straight edges between the tips and the inner corners.
      const corner = (i: number): Point => {
        const r = i % 2 === 0 ? 1 : 0.42;
        return { x: Math.sin((i / 10) * TAU) * r, y: -Math.cos((i / 10) * TAU) * r };
      };
      return around((_a, i) => {
        const along = (i / count) * 10;
        const [from, to, t] = [corner(Math.floor(along)), corner(Math.floor(along) + 1), along % 1];
        return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
      });
    }
    case "snowflake":
      // Six arms: dots along each one.
      return around((_a, i) => {
        const a = ((i % 6) / 6) * TAU;
        const r = (Math.floor(i / 6) + 1) / Math.ceil(count / 6);
        return { x: Math.sin(a) * r, y: -Math.cos(a) * r };
      });
    case "moon":
      // The outside of a circle, then back along the bite taken out of it.
      return around((_a, i) => {
        const half = count / 2;
        const outside = i < half;
        const t = outside ? i / half : 1 - (i - half) / half;
        const a = -Math.PI * 0.7 + t * Math.PI * 1.4;
        const edge = { x: -Math.cos(a), y: Math.sin(a) };
        return outside ? edge : { x: edge.x * 0.45 + 0.32, y: edge.y };
      });
  }
}

export const SPARK_DRAG = 0.9965;
/** How fast a spark has to leave to end up `px` away, with that drag. */
export const speedFor = (px: number): number => px * -Math.log(SPARK_DRAG);

/** One spark, dragging a `tail` of light behind it. */
export function spark(
  pet: PetHandle,
  at: Point,
  to: Point,
  color: number,
  lifeMs: number,
  size: number,
  sag = 0.00006,
  tail = 0,
): void {
  const view = new Graphics();
  const far = Math.hypot(to.x, to.y) || 1;
  for (const part of tail > 0 ? [1, 0.55] : []) {
    view
      .moveTo(0, 0)
      .lineTo((-to.x / far) * tail * part, (-to.y / far) * tail * part)
      .stroke({ width: size * (1.5 - part * 0.7), color, alpha: 0.4, cap: "round" });
  }
  view
    .circle(0, 0, size * 2.1)
    .fill({ color, alpha: 0.22 })
    .circle(0, 0, size)
    .fill(color)
    .circle(0, 0, size * 0.45)
    .fill(0xffffff);
  pet.effects.thing(view, at, {
    vx: speedFor(to.x),
    vy: speedFor(to.y),
    gravity: sag,
    drag: SPARK_DRAG,
    lifeMs,
    grow: -0.00035,
  });
}

/** A soft flash of light where a shell opens. */
export function bloom(pet: PetHandle, at: Point, color: number, radius: number): void {
  const view = new Graphics()
    .circle(0, 0, radius)
    .fill({ color, alpha: 0.12 })
    .circle(0, 0, radius * 0.5)
    .fill({ color: 0xffffff, alpha: 0.35 });
  pet.effects.thing(view, at, { lifeMs: 260, fade: "linear", grow: 0.0015 });
}

export type Shell = (pet: PetHandle, at: Point, size: number, colors: readonly number[]) => void;

/** A full ball of sparks, with a core in another color. */
export const peony: Shell = (pet, at, size, colors) => {
  const [outer, inner] = [pick(colors), pick(colors)];
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * TAU + randomBetween(-0.08, 0.08);
    const r = size * randomBetween(0.86, 1);
    spark(
      pet,
      at,
      { x: Math.cos(a) * r, y: Math.sin(a) * r },
      outer,
      randomBetween(1200, 1700),
      size * 0.026,
      0.00006,
      size * 0.3,
    );
  }
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    const r = size * 0.5;
    spark(pet, at, { x: Math.cos(a) * r, y: Math.sin(a) * r }, inner, randomBetween(1000, 1400), size * 0.024);
  }
};

/** Golden branches that hang in the air and droop like a willow. */
export const willow: Shell = (pet, at, size) => {
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU;
    for (let k = 0; k < 3; k++) {
      const r = size * (1.1 - k * 0.16);
      const to = { x: Math.cos(a) * r, y: Math.sin(a) * r * 0.8 };
      spark(pet, at, to, k === 0 ? 0xffe9a8 : GOLD, 2100 - k * 260, size * (0.024 - k * 0.004), 0.00022, size * 0.16);
    }
  }
};

/** The pet's own shape, drawn in sparks. */
export const signature =
  (shape: ShellShape): Shell =>
  (pet, at, size, colors) => {
    const color = pick(colors);
    for (const point of shapePoints(shape)) {
      spark(pet, at, { x: point.x * size, y: point.y * size }, color, randomBetween(1700, 2000), size * 0.03, 0.00003);
    }
  };

/** A rocket from the floor to `at`, where the shell opens. */
export function launch(pet: PetHandle, at: Point, shell: Shell, size: number, colors: readonly number[]): void {
  const from = { x: at.x + randomBetween(-50, 50), y: pet.screens.groundAt(at.x) };
  const flight = 620;
  const rocket = new Graphics()
    .moveTo(0, 0)
    .lineTo(0, 16)
    .stroke({ width: 2.4, color: GOLD, alpha: 0.7, cap: "round" })
    .circle(0, 0, 2.6)
    .fill(0xfff3c4);
  rocket.rotation = Math.atan2(at.x - from.x, from.y - at.y);
  sounds.play("rocket");
  pet.effects.thing(rocket, from, {
    vx: (at.x - from.x) / flight,
    vy: (at.y - from.y) / flight,
    lifeMs: flight,
    fade: "none",
    tick: (p) => {
      if (Math.random() > 0.5) return;
      const ember = new Graphics().circle(0, 0, 1.6).fill(GOLD);
      pet.effects.thing(ember, { x: p.view.x, y: p.view.y + 14 }, { vy: 0.03, lifeMs: 320, fade: "linear" });
    },
    onEnd: () => {
      sounds.play("firework");
      bloom(pet, at, pick(colors), size * 0.8);
      shell(pet, at, size, colors);
    },
  });
}

// --- The show ----------------------------------------------------------------

export function grandFinale(pet: PetHandle): Activity {
  const { effects } = pet;
  const area = pet.screens.areaAt(pet.x);
  const { colors, shape, opening, message } = styleOf(pet);
  const own = signature(shape);
  const unit = Math.min(area.width, area.height * 1.6) / 1000;
  const middle = { x: area.x + area.width / 2, floor: area.y + area.height * 0.95 };

  // Night falls, so the fireworks shine over any wallpaper or window.
  const night = new Graphics().rect(0, 0, area.width, area.height).fill(NIGHT);
  night.alpha = 0;

  // The pet's own world, between the night and its spirit.
  const world = new Container();
  const scene = SCENES[pet.character.id] ?? SCENES.droplet;
  const animate = scene({ pet, view: world, w: area.width, h: area.height, u: area.height / 1000 });
  // Its own screen only: not the taskbar, nor the monitor next to it.
  const frame = new Graphics().rect(0, 0, area.width, area.height).fill(NIGHT);
  world.addChild(frame);
  world.mask = frame;
  world.alpha = 0;
  let clock = 0;
  const live = (deltaMs: number): void => animate((clock += deltaMs), deltaMs);

  // The spirit is drawn whole and then made see-through, so its parts don't show through each other.
  const spirit = new Container();
  const veil = new AlphaFilter({ alpha: 0 });
  const crown = ACCESSORIES.find((accessory) => accessory.id === "crown")!.draw();
  const spiritScale = (area.height * 0.56) / Math.max(pet.character.height, pet.character.crown ?? 0);
  const head = pet.character.head;

  /** Somewhere in the sky, on either side of the spirit. */
  const spot = (): Point => ({
    x: middle.x + pick([-1, 1]) * randomBetween(0.16, 0.42) * area.width,
    y: area.y + randomBetween(0.14, 0.5) * area.height,
  });
  const gather = every(80, () => effects.charge(pet.headTop(), 70));
  let shells = 0;
  let crowned = false;
  const show = every(270, () => {
    const shell = [own, peony, willow, peony][shells++ % 4];
    launch(pet, spot(), shell, randomBetween(125, 175) * unit, colors);
  });
  const barrage = every(130, () => {
    const shell = shells++ % 3 === 0 ? own : peony;
    const at = {
      x: area.x + randomBetween(0.08, 0.92) * area.width,
      y: area.y + randomBetween(0.1, 0.45) * area.height,
    };
    launch(pet, at, shell, randomBetween(110, 165) * unit, colors);
  });

  return new Sequence(
    [
      {
        ms: 1800,
        enter: () => {
          effects.thing(night, { x: area.x, y: area.y }, { lifeMs: 60_000, fade: "none" });
          effects.thing(world, { x: area.x, y: area.y }, { lifeMs: 60_000, fade: "none" });
          pet.react({ eyes: "sparkle", mouth: "grin", brows: "raised" }, 2400);
          pet.say(opening, 2800);
          sounds.play("chime");
        },
        tick: (t, deltaMs) => {
          night.alpha = DARK * ease(t);
          world.alpha = Math.min(1, t * 3);
          live(deltaMs);
          pet.pose.hover = ease(t) * 20;
          gather(t, deltaMs);
        },
      },
      {
        // An opening salute: the pet's own shape, three times across the sky.
        ms: 1500,
        enter: () => {
          for (const side of [-1, 0, 1]) {
            const at = { x: middle.x + side * area.width * 0.28, y: area.y + area.height * (side ? 0.32 : 0.24) };
            launch(pet, at, own, 165 * unit, colors);
          }
        },
        tick: (_t, deltaMs) => live(deltaMs),
      },
      {
        ms: 2000,
        enter: () => {
          sounds.play("fanfare");
          const face = faceOf(pet.character);
          face.show({ eyes: "happy", mouth: "smile", brows: "none", blush: true });
          const body = bodyOf(pet.character);
          pet.character.growth?.apply(body, 99, true);
          spirit.addChild(body, face, crown);
          crown.position.set(head.x, head.y - 300);
          crown.scale.set(pet.character.hatScale);
          crown.visible = false;
          spirit.filters = [veil];
          spirit.filterArea = new Rectangle(-400, -500, 800, 700);
          spirit.scale.set(spiritScale * 0.6);
          effects.thing(spirit, { x: middle.x, y: middle.floor + 200 }, { lifeMs: 60_000, fade: "none" });
          const title = { x: middle.x, y: area.y + area.height * 0.12 };
          banner(pet, L("★ MASTER ★", "★ MESTRE ★"), title, GOLD, 7600, 46);
          const name = `${pet.character.name} · ${L("Lv", "Nv")} 99`;
          banner(pet, name, { x: title.x, y: title.y + 52 }, 0xffffff, 7400, 24);
        },
        tick: (t, deltaMs) => {
          live(deltaMs);
          veil.alpha = 0.92 * ease(t);
          spirit.y = middle.floor + 200 * (1 - easeOut(t));
          spirit.scale.set(spiritScale * (0.6 + 0.4 * easeOut(t)));
        },
      },
      {
        ms: 4200,
        tick: (t, deltaMs) => {
          live(deltaMs);
          // The crown drops out of the sky, bounces once and stays.
          crown.visible = true;
          const drop = Math.min(1, t / 0.2);
          const bounce = t > 0.2 && t < 0.3 ? Math.sin(((t - 0.2) / 0.1) * Math.PI) * 6 : 0;
          crown.y = head.y - 90 * (1 - drop * drop) - bounce;
          if (drop === 1 && !crowned) {
            crowned = true;
            sounds.play("levelUp");
            const at = spirit.toGlobal({ x: head.x, y: head.y });
            effects.ring(at, GOLD, 150 * unit, 700, 5);
            effects.sparkles(at, 26, 80 * unit, [GOLD, 0xffffff, ...colors]);
          }
          spirit.rotation = Math.sin(t * Math.PI * 4) * 0.05;
          spirit.scale.set(spiritScale * (1 + Math.sin(t * Math.PI * 8) * 0.015));
          pet.pose.lean = Math.sin(t * Math.PI * 8) * 0.12;
          show(t, deltaMs);
        },
      },
      {
        // Everything at once.
        ms: 2200,
        enter: () => pet.react({ eyes: "star", mouth: "laugh", brows: "raised" }, 3800),
        tick: (t, deltaMs) => {
          live(deltaMs);
          spirit.rotation *= 0.95;
          pet.pose.lean *= 0.95;
          if (t < 0.85) barrage(t, deltaMs);
        },
      },
      {
        ms: 1700,
        enter: () => {
          // The spirit turns into stars that rain back into the pet.
          const home = pet.toGlobal({ x: 0, y: -pet.character.height / 2 });
          for (let i = 0; i < 70; i++) {
            const size = randomBetween(3, 6.5);
            const star = new Graphics().star(0, 0, 4, size, size * 0.4).fill(pick([...colors, GOLD]));
            const from = {
              x: middle.x + randomBetween(-0.2, 0.2) * area.height,
              y: middle.floor - randomBetween(0, 0.56) * area.height,
            };
            const lifeMs = randomBetween(800, 1600);
            effects.thing(star, from, {
              vx: (home.x - from.x) / lifeMs,
              vy: (home.y - from.y) / lifeMs,
              spin: 0.01,
              lifeMs,
              fade: "none",
            });
          }
        },
        tick: (t, deltaMs) => {
          live(deltaMs);
          world.alpha = 1 - ease(t);
          veil.alpha = 0.92 * (1 - ease(t));
          spirit.scale.set(spiritScale * (1 + ease(t) * 0.12));
          night.alpha = DARK - (DARK - 0.35) * ease(t);
        },
      },
      {
        // The last word, just for you.
        ms: 7500,
        enter: () => {
          effects.confetti(pet.headTop(), 50);
          effects.ring(pet.headTop(), GOLD, 90, 700, 4);
          sounds.play("chime");
          pet.react({ eyes: "happy", mouth: "smile", brows: "none", blush: true }, 7500);
          pet.say(message, 9000);
        },
        tick: (t) => {
          night.alpha = 0.35 * (1 - ease(Math.min(1, t * 2.5)));
          pet.pose.hover = 20 * (1 - ease(Math.min(1, t * 4)));
          pet.pose.lean = 0;
          if (Math.random() < 0.05) effects.sparkles(pet.headTop(), 1, 46, [GOLD, ...colors]);
        },
      },
    ],
    () => {
      effects.remove(night);
      effects.remove(world);
      effects.remove(spirit);
    },
  );
}
