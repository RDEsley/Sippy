/**
 * What the big firework from the bag turns into once it opens. There are
 * several shows, and they take turns: none comes back until all have been seen.
 */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { pick, randomBetween } from "../shared/math";
import { bloom, FINALES, launch, peony, signature, spark, SPARK_DRAG, speedFor, willow, type Shell } from "./finale";
import { ease, every, type PetHandle, type Step } from "./hobbies";
import { glow, type Props, TAU, type Stage } from "./showKit";
import { sounds } from "./sounds";

const GOLD = 0xffd166;
const PALE_GOLD = 0xffe9a8;
const LEAF = 0x7ed492;

export interface Sky {
  pet: PetHandle;
  stage: Stage;
  /** Things that stay until they're taken away, even if the show is cut short. */
  props: Props;
  /** Where the rocket opens, and how wide its shell is. */
  goal: Point;
  size: number;
  colors: readonly number[];
}

/** A boom with its light, and a little shake. */
function boom({ pet }: Sky, at: Point, color: number, size: number): void {
  sounds.play("firework");
  bloom(pet, at, color, size);
}

/** A ring seen at an angle, for a shell inside another. */
function tiltedRing(pet: PetHandle, at: Point, size: number, tilt: number, color: number): void {
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * TAU;
    const [x, y] = [Math.cos(a) * size, Math.sin(a) * size * 0.3];
    const to = { x: x * Math.cos(tilt) - y * Math.sin(tilt), y: x * Math.sin(tilt) + y * Math.cos(tilt) };
    spark(pet, at, to, color, 1700, size * 0.017, 0.00004, size * 0.05);
  }
}

/** Little white pops all over the place, where the sparks were. */
function crackle(pet: PetHandle, at: Point, size: number, count = 26, spreadMs = 750, drop = 0): void {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * TAU;
    const r = size * Math.sqrt(Math.random()) * 1.05;
    const view = new Graphics().star(0, 0, 4, 9, 1.8).fill(0xffffff).circle(0, 0, 7).fill({ color: GOLD, alpha: 0.25 });
    view.visible = false;
    const wait = randomBetween(0, spreadMs);
    pet.effects.thing(
      view,
      { x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r * 0.9 + (wait / spreadMs) * drop },
      {
        lifeMs: wait + 240,
        fade: "none",
        tick: (p) => {
          const left = p.lifeMs / 240;
          view.visible = left < 1;
          view.scale.set(Math.sin(Math.min(1, left) * Math.PI) * 1.2);
          view.rotation = left * 2;
        },
      },
    );
  }
}

/** A light that stays where it's left and goes out slowly. */
function ember(pet: PetHandle, at: Point, color: number, radius: number, lifeMs: number, fall = 0): void {
  const view = new Graphics()
    .circle(0, 0, radius * 2)
    .fill({ color, alpha: 0.22 })
    .circle(0, 0, radius)
    .fill(color)
    .circle(0, 0, radius * 0.45)
    .fill(0xffffff);
  pet.effects.thing(view, at, { vy: fall, lifeMs, fade: "linear", grow: -0.0004 });
}

/** A long streak of light that slows down, hangs there and droops, always pointing where it's going. */
function streamer(
  pet: PetHandle,
  at: Point,
  to: Point,
  color: number,
  lifeMs: number,
  width: number,
  tail: number,
): void {
  const view = new Graphics();
  for (const [long, thick, alpha] of [
    [1, 0.8, 0.25],
    [0.6, 1.1, 0.4],
    [0.25, 1.4, 0.7],
  ])
    view
      .moveTo(0, 0)
      .lineTo(-tail * long, 0)
      .stroke({ width: width * thick, color, alpha, cap: "round" });
  view
    .circle(0, 0, width * 2)
    .fill({ color, alpha: 0.25 })
    .circle(0, 0, width)
    .fill(0xffffff);
  pet.effects.thing(view, at, {
    vx: speedFor(to.x),
    vy: speedFor(to.y),
    gravity: 0.00016,
    drag: SPARK_DRAG,
    lifeMs,
    tick: (p) => (view.rotation = Math.atan2(p.vy, p.vx)),
  });
}

// --- The shows -----------------------------------------------------------------

/** The pet's own: its colours, shell inside shell, and its shape in the middle of it all. */
const ownShape = (sky: Sky): Step[] => {
  const { pet, goal, size, colors } = sky;
  const { shape } = FINALES[pet.character.id] ?? FINALES.droplet;
  return [
    {
      ms: 420,
      enter: () => {
        boom(sky, goal, colors[0], size * 1.2);
        peony(pet, goal, size, colors);
        peony(pet, goal, size * 0.72, colors);
      },
    },
    {
      ms: 700,
      enter: () => {
        sounds.play("firework");
        tiltedRing(pet, goal, size * 1.15, -0.45, colors[1] ?? GOLD);
        tiltedRing(pet, goal, size * 1.15, 0.6, colors[2] ?? 0xffffff);
      },
    },
    {
      ms: 750,
      enter: () => {
        sounds.play("chime");
        signature(shape)(pet, goal, size * 0.78, [0xffffff]);
        signature(shape)(pet, goal, size * 0.7, colors);
      },
    },
    {
      ms: 850,
      enter: () => {
        for (const s of [-1, 1]) {
          const at = { x: goal.x + s * size * 0.85, y: goal.y + size * 0.42 };
          boom(sky, at, colors[1] ?? GOLD, size * 0.6);
          peony(pet, at, size * 0.5, colors);
        }
      },
    },
    {
      ms: 1100,
      enter: () => {
        sounds.play("firework");
        willow(pet, goal, size * 1.15, colors);
      },
    },
    { ms: 1500, enter: () => crackle(pet, goal, size) },
  ];
};

/** A golden crown: a dome of light that hangs over the desktop and comes down glittering. */
const goldenCrown = (sky: Sky): Step[] => {
  const { pet, goal, size, colors } = sky;
  const dome = (reach: number, count: number, lifeMs: number, color: number): void => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + randomBetween(-0.05, 0.05);
      const to = { x: Math.cos(a) * reach, y: Math.sin(a) * reach * 0.82 };
      streamer(pet, goal, to, color, lifeMs * randomBetween(0.85, 1), size * 0.018, size * 0.42);
    }
  };
  return [
    {
      ms: 260,
      enter: () => {
        boom(sky, goal, GOLD, size * 1.5);
        dome(size * 1.35, 40, 3300, PALE_GOLD);
      },
    },
    { ms: 260, enter: () => dome(size * 1.02, 30, 3100, GOLD) },
    {
      ms: 900,
      enter: () => {
        sounds.play("firework");
        dome(size * 0.68, 20, 2800, 0xffb347);
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * TAU;
          const r = size * 0.32;
          spark(pet, goal, { x: Math.cos(a) * r, y: Math.sin(a) * r }, colors[0], 1500, size * 0.03);
        }
      },
    },
    {
      ms: 2300,
      enter: () => {
        sounds.play("sparkle");
        crackle(pet, { x: goal.x, y: goal.y + size * 0.3 }, size * 1.25, 60, 2000, size * 0.9);
      },
    },
  ];
};

/** A dragon of light swims across the sky, bites its own tail and bursts. */
const lightDragon = (sky: Sky): Step[] => {
  const { pet, stage, props, goal, size, colors } = sky;
  const way = goal.x < stage.middle ? 1 : -1;
  const head = new Container();
  const body = size * 0.085;
  const [main, second] = [colors[0], colors[1] ?? GOLD];
  head.addChild(
    glow(body * 3.4, main),
    new Graphics()
      // Horns and whiskers, swept back.
      .moveTo(-body * 0.4, -body * 0.8)
      .quadraticCurveTo(-body * 1.8, -body * 2.3, -body * 3, -body * 2)
      .moveTo(body * 0.2, -body * 0.9)
      .quadraticCurveTo(-body * 0.6, -body * 2.7, -body * 1.9, -body * 2.9)
      .stroke({ width: body * 0.34, color: GOLD, cap: "round" })
      .moveTo(body * 2, body * 0.3)
      .quadraticCurveTo(body * 1.5, body * 2, -body * 0.6, body * 2.1)
      .moveTo(body * 2, 0)
      .quadraticCurveTo(body * 2.8, -body * 1.4, body * 1.6, -body * 2)
      .stroke({ width: body * 0.18, color: 0xffffff, cap: "round" })
      .poly([
        -body * 1.2,
        -body,
        body * 0.7,
        -body * 1.05,
        body * 2.4,
        -body * 0.35,
        body * 2.5,
        body * 0.15,
        body,
        body * 0.35,
      ])
      .poly([
        body * 0.8,
        body * 0.5,
        body * 2,
        body * 0.62,
        body * 1.5,
        body * 1.05,
        -body * 0.9,
        body * 1.1,
        -body * 1.2,
        -body,
      ])
      .fill(0xffffff)
      .circle(body * 0.7, -body * 0.42, body * 0.24)
      .fill(second),
  );
  /** Up and down across the sky, then a loop around where the shell opened. */
  const path = (t: number): Point => {
    if (t < 0.62) {
      const k = t / 0.62;
      const reach = stage.width * 0.34;
      return {
        x: goal.x + way * Math.sin(k * Math.PI) * reach,
        y: goal.y + Math.sin(k * TAU * 1.5) * size * 0.42 + Math.sin(k * Math.PI) * size * 0.35,
      };
    }
    const a = ((t - 0.62) / 0.38) * TAU * 1.25;
    const r = size * 0.72 * Math.min(1, a * 0.9) * (1 - 0.25 * ((t - 0.62) / 0.38));
    return { x: goal.x + way * Math.sin(-a) * r, y: goal.y - (1 - Math.cos(a)) * r * 0.5 + Math.sin(a) * r * 0.2 };
  };
  let clock = 0;
  const scales = every(16, () => {
    const wave = Math.sin(clock / 55);
    ember(pet, { x: head.x, y: head.y }, clock % 128 < 64 ? main : second, body * (0.75 + wave * 0.12), 1050);
    if (Math.random() < 0.5) {
      const off = { x: head.x + randomBetween(-1, 1) * body, y: head.y - body * randomBetween(0.8, 1.6) };
      ember(pet, off, pick([GOLD, 0xffffff]), body * 0.2, 700, 0.04);
    }
  });
  return [
    {
      ms: 3000,
      enter: () => {
        boom(sky, goal, main, size * 0.9);
        peony(pet, goal, size * 0.5, colors);
        props.add(head, goal);
        sounds.play("whoosh");
        sounds.play("gather");
      },
      tick: (t, deltaMs) => {
        const at = path(t);
        const ahead = path(Math.min(1, t + 0.012));
        const angle = Math.atan2(ahead.y - at.y, ahead.x - at.x);
        head.position.set(at.x, at.y);
        if (t < 0.985) head.rotation = angle;
        // Never upside down.
        head.scale.set(1, Math.abs(head.rotation) > Math.PI / 2 ? -1 : 1);
        clock += deltaMs;
        scales(t, deltaMs);
      },
    },
    {
      ms: 500,
      enter: () => {
        const at = { x: head.x, y: head.y };
        props.remove(head);
        pet.effects.shake(7, 380);
        boom(sky, at, main, size * 1.5);
        peony(pet, at, size * 1.1, colors);
        tiltedRing(pet, at, size * 1.3, way * 0.35, GOLD);
      },
    },
    {
      ms: 1500,
      enter: () => {
        sounds.play("chime");
        signature("star")(pet, goal, size * 0.6, [GOLD]);
        crackle(pet, goal, size * 1.1, 34, 1000);
      },
    },
  ];
};

/** Stars that split in four, and split again, until the sky is a net of light. */
const crossette = (sky: Sky): Step[] => {
  const { pet, goal, size, colors } = sky;
  const fly = 520;
  let tips: Point[] = [goal];
  const split = (arms: number, reach: number, turn: number, color: number): void => {
    const next: Point[] = [];
    for (const from of tips) {
      bloom(pet, from, color, reach * 0.45);
      for (let i = 0; i < arms; i++) {
        const a = (i / arms) * TAU + turn;
        const to = { x: Math.cos(a) * reach, y: Math.sin(a) * reach };
        next.push({ x: from.x + to.x, y: from.y + to.y });
        const comet = new Graphics()
          .moveTo(0, 0)
          .lineTo(-reach * 0.34, 0)
          .stroke({ width: size * 0.022, color, alpha: 0.45, cap: "round" })
          .circle(0, 0, size * 0.026)
          .fill(0xffffff);
        comet.rotation = a;
        const start = { ...from };
        pet.effects.thing(comet, start, {
          lifeMs: fly,
          fade: "none",
          tick: (p) => {
            const k = 1 - Math.pow(p.lifeMs / fly, 2);
            comet.position.set(start.x + to.x * k, start.y + to.y * k);
            if (Math.random() < 0.3) ember(pet, { x: comet.x, y: comet.y }, color, size * 0.011, 520, 0.02);
          },
        });
      }
    }
    tips = next;
    sounds.play("firework");
  };
  return [
    { ms: fly, enter: () => split(6, size * 0.72, -Math.PI / 2, colors[0]) },
    { ms: fly, enter: () => split(4, size * 0.38, Math.PI / 4, colors[1] ?? GOLD) },
    { ms: fly, enter: () => split(4, size * 0.2, 0, colors[2] ?? 0xffffff) },
    {
      ms: 700,
      enter: () => {
        sounds.play("sparkle");
        for (const tip of tips) ember(pet, tip, pick(colors), size * 0.022, randomBetween(900, 1700), 0.03);
      },
    },
    {
      ms: 1500,
      enter: () => {
        boom(sky, goal, colors[0], size);
        peony(pet, goal, size * 0.8, colors);
        crackle(pet, goal, size * 1.2, 40, 1100);
      },
    },
  ];
};

/** A garden in the sky: flowers of light open one after another, each on its stem. */
const skyGarden = (sky: Sky): Step[] => {
  const { pet, stage, goal, size, colors } = sky;
  const middle = Math.min(stage.right - size * 1.9, Math.max(stage.left + size * 1.9, goal.x));
  const root = { x: middle, y: stage.floor - 6 };
  const petals =
    (color: number, turn: number): Shell =>
    (of, at, reach) => {
      for (let i = 0; i < 50; i++) {
        const a = (i / 50) * TAU;
        const r = reach * (0.5 + 0.5 * Math.abs(Math.cos(a * 2.5 + turn)));
        spark(
          of,
          at,
          { x: Math.cos(a) * r, y: Math.sin(a) * r },
          color,
          randomBetween(2300, 2800),
          reach * 0.036,
          0.00002,
        );
      }
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU;
        const r = reach * 0.2;
        spark(of, at, { x: Math.cos(a) * r, y: Math.sin(a) * r }, GOLD, 2500, reach * 0.05, 0.00001);
      }
    };
  const stem = (to: Point): void => {
    const bend = { x: (root.x + to.x) / 2 + (root.x - to.x) * 0.3, y: (root.y + to.y) / 2 };
    const view = new Graphics();
    let grown = 0;
    pet.effects.thing(
      view,
      { x: 0, y: 0 },
      {
        lifeMs: 3000,
        fade: "linear",
        tick: (_p, deltaMs) => {
          // It grows with its flower's rocket, a bead of light at a time.
          for (const end = Math.min(1, grown + deltaMs / 620); grown < end; grown += 0.025) {
            const [u, v] = [1 - grown, grown];
            view
              .circle(
                u * u * root.x + 2 * u * v * bend.x + v * v * to.x,
                u * u * root.y + 2 * u * v * bend.y + v * v * to.y,
                size * 0.013,
              )
              .fill({ color: LEAF, alpha: 0.85 });
          }
        },
      },
    );
  };
  const flower = (order: number): Step => ({
    ms: order === 4 ? 1000 : 330,
    enter: () => {
      const side = [0, -1, 1, -2, 2][order];
      const at = { x: middle + side * size * 0.86, y: goal.y + Math.abs(side) * size * 0.34 + (side ? size * 0.1 : 0) };
      stem(at);
      launch(pet, at, petals(colors[order % colors.length], order), size * (side ? 0.42 : 0.55), colors);
    },
  });
  return [
    {
      ms: 350,
      enter: () => {
        boom(sky, goal, colors[0], size);
        peony(pet, goal, size * 0.55, colors);
      },
    },
    ...[0, 1, 2, 3, 4].map(flower),
    {
      ms: 1700,
      enter: () => {
        sounds.play("chime");
        // The petals come loose.
        for (let i = 0; i < 34; i++) {
          const view = new Graphics().ellipse(0, 0, 6, 3.4).fill({ color: pick(colors), alpha: 0.9 });
          pet.effects.thing(
            view,
            { x: middle + randomBetween(-2, 2) * size, y: goal.y + randomBetween(-0.3, 0.9) * size },
            {
              vx: randomBetween(-0.03, 0.03),
              vy: randomBetween(0.05, 0.12),
              spin: randomBetween(-0.004, 0.004),
              lifeMs: randomBetween(1200, 2000),
              fade: "linear",
            },
          );
        }
      },
    },
  ];
};

/** A small galaxy: two arms of stars winding around a bright heart, which gives out in the end. */
const galaxy = (sky: Sky): Step[] => {
  const { pet, props, goal, size, colors } = sky;
  const heart = glow(size * 0.34, colors[0]);
  let turn = 0;
  let clock = 0;
  const arms = every(16, () => {
    for (const arm of [0, Math.PI]) {
      const born = clock;
      const angle = turn + arm + randomBetween(-0.16, 0.16);
      const color = pick([...colors, 0xffffff]);
      const radius = size * randomBetween(0.008, 0.02);
      const star = new Graphics()
        .circle(0, 0, radius * 2)
        .fill({ color, alpha: 0.25 })
        .circle(0, 0, radius)
        .fill(color);
      pet.effects.thing(star, goal, {
        lifeMs: 2400,
        fade: "linear",
        tick: () => {
          const age = Math.min(1, (clock - born) / 2100);
          const r = size * 1.35 * Math.sqrt(age);
          const a = angle + age * 2.6;
          // Seen at an angle, leaning a little.
          const [x, y] = [Math.cos(a) * r, Math.sin(a) * r * 0.42];
          star.position.set(goal.x + x * 0.95 + y * 0.32, goal.y + y * 0.95 - x * 0.32);
        },
      });
    }
  });
  const run = (deltaMs: number): void => {
    clock += deltaMs;
    turn += deltaMs * 0.0032;
  };
  return [
    {
      ms: 2600,
      enter: () => {
        boom(sky, goal, colors[0], size);
        sounds.play("gather");
        props.add(heart, goal);
      },
      tick: (t, deltaMs) => {
        run(deltaMs);
        arms(t, deltaMs);
        heart.scale.set(ease(Math.min(1, t * 3)) * (1 + Math.sin(t * 40) * 0.05));
      },
    },
    {
      ms: 420,
      enter: () => sounds.play("whoosh"),
      tick: (t, deltaMs) => {
        run(deltaMs);
        heart.scale.set(1 - ease(t) * 0.85);
      },
    },
    {
      ms: 2000,
      enter: () => {
        props.remove(heart);
        pet.effects.flash(240, 0xffffff, 0.18);
        pet.effects.shake(8, 420);
        boom(sky, goal, 0xffffff, size * 1.6);
        tiltedRing(pet, goal, size * 1.7, -0.32, colors[1] ?? GOLD);
        tiltedRing(pet, goal, size * 1.3, -0.32, 0xffffff);
        signature("star")(pet, goal, size * 0.8, colors);
        crackle(pet, goal, size * 1.4, 44, 1300);
      },
      tick: (_t, deltaMs) => run(deltaMs),
    },
  ];
};

/** A row of bursts from side to side, and then a curtain of gold falls down to the taskbar. */
const waterfall = (sky: Sky): Step[] => {
  const { pet, stage, goal, size, colors } = sky;
  const top = stage.top + stage.height * 0.26;
  const reach = Math.min(stage.width * 0.4, size * 2.6);
  const middle = Math.min(stage.right - reach, Math.max(stage.left + reach, goal.x));
  let open = 0;
  const bursts = 7;
  const curtain = every(20, () => {
    for (let i = 0; i < 6; i++) {
      const x = middle + randomBetween(-1, 1) * reach * open;
      const fall = randomBetween(0.16, 0.3);
      const long = randomBetween(26, 80);
      const drop = new Graphics()
        .moveTo(0, 0)
        .lineTo(0, -long)
        .stroke({
          width: randomBetween(2, 4),
          color: pick([GOLD, PALE_GOLD, 0xffffff, 0xffb347]),
          alpha: 0.8,
          cap: "round",
        });
      const lifeMs = (stage.floor - top) / fall;
      pet.effects.thing(
        drop,
        { x, y: top + randomBetween(-8, 8) },
        { vy: fall, lifeMs: Math.min(2600, lifeMs), fade: "linear" },
      );
    }
    // Where it lands, it splashes light.
    const at = { x: middle + randomBetween(-1, 1) * reach * open, y: stage.floor - 8 };
    if (open > 0.6) pet.effects.sparkles(at, 1, 10, [GOLD, 0xffffff]);
  });
  let lit = 0;
  return [
    {
      ms: 1100,
      enter: () => boom(sky, goal, GOLD, size),
      tick: (t, deltaMs) => {
        open = ease(t);
        for (; lit < bursts && t >= lit / bursts; lit++) {
          const along = (lit + 1) >> 1;
          const at = { x: middle + (lit % 2 ? -1 : 1) * (along / 3) * reach, y: top };
          boom(sky, at, colors[lit % colors.length], size * 0.5);
          peony(pet, at, size * 0.36, colors);
        }
        curtain(t, deltaMs);
      },
    },
    { ms: 2600, enter: () => sounds.play("sparkle"), tick: curtain },
    {
      ms: 1900,
      enter: () => {
        for (const s of [-1, 0, 1]) {
          const at = { x: middle + s * reach * 0.62, y: top - size * (s ? 0.05 : 0.2) };
          boom(sky, at, colors[0], size * 0.8);
          willow(pet, at, size * (s ? 0.55 : 0.8), colors);
        }
      },
    },
  ];
};

export const SHOWS: readonly ((sky: Sky) => Step[])[] = [
  ownShape,
  goldenCrown,
  lightDragon,
  crossette,
  skyGarden,
  galaxy,
  waterfall,
];

let waiting: number[] = [];
let lastShow = -1;

/** The next show, in a shuffled order that starts over once all have been seen, never with the same one twice in a row. */
export function nextShow(): number {
  if (waiting.length === 0) waiting = SHOWS.map((_, index) => index);
  const options = waiting.filter((index) => index !== lastShow);
  lastShow = pick(options);
  waiting = waiting.filter((index) => index !== lastShow);
  return lastShow;
}
