/**
 * More pastimes for two of the event pets: Wisp's goldfish of light and paper
 * cranes, and Azul's pink snow, terrible hiding places and emergency fluff.
 */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp, pick, randomBetween } from "../shared/math";
import { ease, every, NEUTRAL_POSE, Sequence, type Activity, type PetHandle } from "./hobbies";
import { easeIn, easeOut, glow, overshoot, part, Props, stageFor, TAU } from "./showKit";
import { drawSeal } from "./soulBody";
import { sounds } from "./sounds";

const SOUL = 0x9ff5e6;

const settle = (pet: PetHandle, props: Props) => (): void => {
  props.clear();
  Object.assign(pet.pose, NEUTRAL_POSE);
};

// --- Wisp: goldfish of light ----------------------------------------------------------

interface Fish {
  view: Container;
  tail: Graphics;
  fins: Graphics;
  speed: number;
  phase: number;
  size: number;
  height: number;
}

/** A goldfish made of lantern light, swimming to the right. */
function goldfish(color: number, light: number): Pick<Fish, "view" | "tail" | "fins"> {
  const view = new Container();
  const halo = glow(46, color, light);
  halo.alpha = 0.55;
  const tail = new Graphics()
    .moveTo(0, 0)
    .bezierCurveTo(-14, -20, -34, -25, -46, -17)
    .quadraticCurveTo(-35, -8, -37, 0)
    .quadraticCurveTo(-35, 8, -46, 17)
    .bezierCurveTo(-34, 25, -14, 20, 0, 0)
    .fill({ color, alpha: 0.7 })
    .moveTo(-4, 0)
    .lineTo(-34, -13)
    .moveTo(-4, 0)
    .lineTo(-30, 0)
    .moveTo(-4, 0)
    .lineTo(-34, 13)
    .stroke({ width: 1.6, color: light, alpha: 0.8, cap: "round" });
  tail.x = -16;
  const fins = new Graphics()
    .moveTo(4, 7)
    .quadraticCurveTo(-2, 22, -16, 23)
    .quadraticCurveTo(-10, 13, -8, 6)
    .closePath()
    .moveTo(7, -10)
    .quadraticCurveTo(-4, -26, -17, -20)
    .quadraticCurveTo(-12, -12, -10, -8)
    .closePath()
    .fill({ color, alpha: 0.8 });
  const body = new Graphics()
    .moveTo(26, 0)
    .bezierCurveTo(20, -15, -6, -16, -20, 0)
    .bezierCurveTo(-6, 16, 20, 15, 26, 0)
    .fill(color)
    .moveTo(23, -1)
    .bezierCurveTo(16, -11, -2, -11, -12, -2)
    .bezierCurveTo(0, -5, 14, -5, 23, -1)
    .fill({ color: light, alpha: 0.75 });
  for (const [x, y] of [
    [-7, 4],
    [0, 7],
    [1, 1],
    [8, 5],
  ])
    body.arc(x, y, 3.6, -1.2, 1.2).stroke({ width: 1.2, color: light, alpha: 0.7 });
  body.circle(17, -3, 2.9).fill(0x3a1420).circle(17.9, -4, 1).fill(0xffffff);
  view.addChild(halo, tail, fins, body);
  return { view, tail, fins };
}

/** Wisp opens the lantern, and the festival comes out: goldfish swimming through the air. */
export function lanternGoldfish(pet: PetHandle): Activity {
  const stage = stageFor(pet);
  const props = new Props(pet);
  const u = stage.unit;
  const side = pet.x < stage.middle ? 1 : -1;
  const lantern = (): Point => pet.toGlobal(pet.character.wand ?? { x: -34, y: -34 });
  const fish: Fish[] = [];
  let clock = 0;
  const release = (i: number): void => {
    const [color, light] = [
      [0xff6a4d, 0xffe0b0],
      [0xffa33c, 0xfff2c4],
      [0xff8fa0, 0xffffff],
      [SOUL, 0xffffff],
    ][i % 4];
    const drawn = goldfish(color, light);
    drawn.view.scale.set(0);
    props.add(drawn.view, lantern(), { front: i % 3 === 0 });
    fish.push({
      ...drawn,
      speed: randomBetween(0.75, 1.2),
      phase: (i / 9) * TAU,
      size: randomBetween(0.85, 1.5) * u,
      height: randomBetween(0.16, 0.5),
    });
    pet.effects.ring(lantern(), light, 40, 300, 2);
    sounds.play("pop");
  };
  const swim = (deltaMs: number, home = 0): void => {
    clock += deltaMs;
    fish.forEach((one, i) => {
      const born = 900 * 0.2 * i;
      const out = easeOut((clock - born) / 1500) * (1 - home);
      const from = lantern();
      const a = one.phase + (clock / 2600) * one.speed;
      const wide = Math.min(stage.width * 0.3, 520 * u);
      const at = {
        x: clamp(pet.x, stage.left + wide, stage.right - wide) + Math.cos(a) * wide,
        y: stage.floor - stage.height * one.height + Math.sin(a * 2) * 58 * u,
      };
      const x = from.x + (at.x - from.x) * out;
      const y = from.y + (at.y - from.y) * out;
      const dx = x - one.view.x;
      const dy = y - one.view.y;
      const facing = Math.abs(dx) > 0.05 ? Math.sign(dx) : Math.sign(one.view.scale.x) || 1;
      one.view.position.set(x, y);
      const size = one.size * Math.min(1, out * 1.6);
      one.view.scale.set(size * facing, size);
      one.view.rotation = clamp(Math.atan2(dy, Math.abs(dx) + 0.4), -0.5, 0.5) * facing;
      one.tail.scale.set(1 + Math.sin(clock / 90 + i) * 0.14, 1 - Math.sin(clock / 90 + i) * 0.24);
      one.fins.skew.x = Math.sin(clock / 150 + i) * 0.22;
    });
  };
  const bubbles = every(170, () => {
    const one = pick(fish.length ? fish : [null]);
    if (!one) return;
    const drop = new Graphics()
      .circle(0, 0, randomBetween(2.5, 5) * u)
      .stroke({ width: 1.6, color: 0xffffff, alpha: 0.9 });
    pet.effects.thing(drop, { x: one.view.x, y: one.view.y }, { vy: -0.05, lifeMs: 1200, fade: "end" });
  });
  return new Sequence(
    [
      {
        ms: 1900,
        enter: () => {
          pet.react({ eyes: "closed", mouth: "smile", brows: "none" }, 1100);
          pet.say(pick(["Want to see where the festival went?", "Shh. They only come out if it's quiet."]), 2300);
          sounds.play("chime");
        },
        tick: (t, deltaMs) => {
          pet.pose.hover = ease(t) * 34 * pet.scale;
          while (fish.length < Math.min(9, Math.floor(t * 10))) release(fish.length);
          swim(deltaMs);
        },
      },
      {
        ms: 6200,
        enter: () => {
          pet.react({ eyes: "sparkle", mouth: "grin", brows: "none" }, 6200);
          pet.pose.scaleX = side;
        },
        tick: (t, deltaMs) => {
          pet.pose.hover = (34 + Math.sin(t * TAU * 2) * 7) * pet.scale;
          swim(deltaMs);
          bubbles(t, deltaMs);
          if (t > 0.4 && t - deltaMs / 6200 <= 0.4)
            pet.say(pick(["You don't have to win them. Just look.", "They never forget who feeds them. 🐟"]), 2600);
        },
      },
      {
        // The lantern calls them home.
        ms: 1500,
        enter: () => sounds.play("sparkle"),
        tick: (t, deltaMs) => swim(deltaMs, easeIn(t)),
      },
      {
        ms: 1500,
        enter: () => {
          for (const { view } of fish) props.remove(view);
          pet.effects.ring(lantern(), 0xffe0b0, 90, 420, 3);
          pet.effects.sparkles(lantern(), 12, 30, [0xffe0b0, 0xff8a5c, SOUL]);
          pet.react({ eyes: "wink", mouth: "smirk", brows: "none" }, 1500);
        },
        tick: (t) => (pet.pose.hover = 34 * pet.scale * (1 - ease(t))),
      },
    ],
    settle(pet, props),
  );
}

// --- Wisp: paper cranes ------------------------------------------------------------------

/** A folded crane, flying to the right. The wings are separate, so they can flap. */
function crane(): { view: Container; wings: [Graphics, Graphics] } {
  const line = { width: 1.8, color: 0x5a3a36, join: "round" } as const;
  const wing = (color: number): Graphics =>
    new Graphics().poly([-9, 0, 9, 0, -4, -34]).fill(color).stroke(line).moveTo(1, -2).lineTo(-3, -28).stroke({
      width: 1.2,
      color: 0xd8483f,
      alpha: 0.7,
    });
  const back = wing(0xe6d9c8);
  const near = wing(0xfffaf0);
  const body = new Graphics()
    .poly([-12, 0, -34, -17, -16, 8])
    .fill(0xefe3d3)
    .stroke(line)
    .poly([10, 0, 26, -21, 15, 8])
    .fill(0xefe3d3)
    .stroke(line)
    .poly([26, -21, 37, -15, 23, -14])
    .fill(0xd8483f)
    .stroke(line)
    .poly([-16, 2, 0, -8, 16, 2, 0, 12])
    .fill(0xfffaf0)
    .stroke(line);
  const view = new Container();
  view.addChild(back, body, near);
  return { view, wings: [back, near] };
}

/** Wisp folds his spare seals into cranes. One of them always finds your cursor. */
export function paperCranes(pet: PetHandle): Activity {
  const stage = stageFor(pet);
  const props = new Props(pet);
  const s = pet.scale;
  const count = 6;
  const papers: Graphics[] = [];
  const cranes: { view: Container; wings: [Graphics, Graphics] }[] = [];
  let clock = 0;
  const spot = (i: number): Point => {
    const middle = pet.toGlobal({ x: 0, y: -pet.character.height * 0.62 });
    const a = Math.PI + ((i + 0.5) / count) * Math.PI;
    return { x: middle.x + Math.cos(a) * 128 * s, y: middle.y + Math.sin(a) * 104 * s };
  };
  const flap = (one: (typeof cranes)[number], i: number): void => {
    const beat = Math.sin(clock / 95 + i * 1.3);
    one.wings[0].scale.y = 0.35 + beat * 0.75;
    one.wings[1].scale.y = 0.35 + beat * 0.85;
  };
  let from: Point[] = [];
  return new Sequence(
    [
      {
        ms: 1500,
        enter: () => {
          pet.pose.headroom = 74 * s;
          for (let i = 0; i < count; i++) {
            const paper = drawSeal();
            paper.scale.set(0);
            papers.push(props.add(paper, spot(i), { front: true }));
          }
          pet.react({ eyes: "normal", mouth: "smirk", brows: "none" }, 1500);
          pet.say(pick(["I had some seals left over.", "Paper can be a prison. Or a bird."]), 2200);
          sounds.play("whoosh");
        },
        tick: (t, deltaMs) => {
          clock += deltaMs;
          papers.forEach((paper, i) => {
            paper.scale.set(3 * s * overshoot(part(t, i * 0.08, i * 0.08 + 0.4)));
            paper.rotation = Math.sin(clock / 260 + i) * 0.12;
          });
        },
      },
      {
        // Fold, fold, fold.
        ms: 1300,
        enter: () => pet.react({ eyes: "half", mouth: "flat", brows: "focused" }, 1300),
        tick: (t, deltaMs) => {
          clock += deltaMs;
          papers.forEach((paper, i) => {
            if (cranes[i]) return;
            const k = part(t, i * 0.09, i * 0.09 + 0.5);
            paper.scale.set(3 * s * Math.cos(k * Math.PI * 2.5) * (1 - k * 0.4), 3 * s * (1 - k * 0.6));
            paper.rotation = k * Math.PI;
            if (k < 1) return;
            props.remove(paper);
            const one = crane();
            one.view.scale.set(s);
            props.add(one.view, spot(i), { front: true });
            cranes[i] = one;
            pet.effects.ring(spot(i), SOUL, 34 * s, 280, 2);
            sounds.play("pop");
          });
          cranes.forEach((one, i) => {
            flap(one, i);
            one.view.position.copyFrom(spot(i));
          });
        },
      },
      {
        ms: 4600,
        enter: () => {
          from = cranes.map(({ view }) => ({ x: view.x, y: view.y }));
          pet.pose.headroom = 0;
          pet.react({ eyes: "happy", mouth: "smile", brows: "none", blush: true }, 4600);
          pet.say(pick(["Go on. Say hello.", "A thousand of these and you get a wish. I'm on six."]), 2600);
          sounds.play("sparkle");
        },
        tick: (t, deltaMs) => {
          clock += deltaMs;
          const goal = pet.cursor ?? pet.headTop();
          cranes.forEach((one, i) => {
            flap(one, i);
            const lands = i === 0;
            const a = clock / 640 + (i / count) * TAU;
            const r = lands ? 0 : (92 + i * 13) * s;
            const to = {
              x: clamp(goal.x + Math.cos(a) * r, stage.left + 20, stage.right - 20),
              y: goal.y - (lands ? 20 : 34) * s + Math.sin(a) * r * 0.55,
            };
            const k = ease(part(t, i * 0.02, i * 0.02 + 0.32));
            const x = from[i].x + (to.x - from[i].x) * k;
            const y = from[i].y + (to.y - from[i].y) * k - Math.sin(k * Math.PI) * 70 * s;
            if (Math.abs(x - one.view.x) > 0.3) one.view.scale.x = s * Math.sign(x - one.view.x);
            one.view.position.set(x, y);
          });
        },
      },
      {
        // And off they go.
        ms: 1500,
        enter: () => {
          from = cranes.map(({ view }) => ({ x: view.x, y: view.y }));
          pet.react({ eyes: "normal", mouth: "smile", brows: "none" }, 1500);
        },
        tick: (t, deltaMs) => {
          clock += deltaMs;
          cranes.forEach((one, i) => {
            flap(one, i);
            const way = i % 2 ? 1 : -1;
            one.view.scale.x = s * way;
            one.view.position.set(
              from[i].x + way * 260 * s * easeIn(t),
              from[i].y - (stage.height * 0.5 + i * 20) * easeIn(t),
            );
            one.view.alpha = 1 - part(t, 0.6, 1);
          });
        },
      },
    ],
    settle(pet, props),
  );
}

// --- Azul: pink snow -----------------------------------------------------------------------

/** A bare winter tree, and the blossoms it has been waiting for. */
function winterTree(): { view: Container; blossoms: Graphics[] } {
  const bark = 0x7a5a50;
  const branch = (g: Graphics, x1: number, y1: number, x2: number, y2: number, w: number): Graphics =>
    g.moveTo(x1, y1).lineTo(x2, y2).stroke({ width: w, color: bark, cap: "round" });
  const wood = new Graphics();
  wood
    .moveTo(-13, 0)
    .quadraticCurveTo(-5, -40, -7, -92)
    .lineTo(7, -92)
    .quadraticCurveTo(6, -40, 15, 0)
    .closePath()
    .fill(bark);
  for (const [x1, y1, x2, y2, w] of [
    [0, -88, -44, -134, 9],
    [0, -88, 42, -140, 9],
    [0, -70, 34, -96, 6],
    [0, -92, 2, -158, 8],
    [-26, -116, -60, -120, 5],
    [26, -120, 62, -118, 5],
    [-6, -66, -36, -88, 6],
  ])
    branch(wood, x1, y1, x2, y2, w);
  const blossoms = (
    [
      [-46, -136, 31],
      [44, -142, 32],
      [1, -164, 36],
      [-66, -114, 24],
      [66, -112, 24],
      [0, -126, 34],
      [38, -98, 21],
      [-38, -92, 20],
    ] as const
  ).map(([x, y, r]) => {
    const g = new Graphics();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU;
      g.circle(Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.5, r * 0.52);
    }
    g.fill(0xffb3d1);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.4;
      g.circle(Math.cos(a) * r * 0.42 - 3, Math.sin(a) * r * 0.36 - 5, r * 0.36);
    }
    g.fill(0xffd3e6);
    for (let i = 0; i < 9; i++) g.circle(randomBetween(-r, r) * 0.7, randomBetween(-r, r) * 0.6, 2.2);
    g.fill(0xff8fbe);
    g.position.set(x, y);
    g.scale.set(0);
    return g;
  });
  const view = new Container();
  view.addChild(wood, ...blossoms);
  return { view, blossoms };
}

/** Pink snow, from a doctor who was told it couldn't be done. */
export function pinkSnow(pet: PetHandle): Activity {
  const stage = stageFor(pet);
  const props = new Props(pet);
  const u = stage.unit;
  const side = pet.x < stage.middle ? 1 : -1;
  const s = pet.scale * 1.5;
  const { view: tree, blossoms } = winterTree();
  const treeAt = { x: clamp(pet.x + side * 260 * pet.scale, stage.left + 110, stage.right - 110), y: stage.floor };
  const hill = new Graphics();
  hill
    .moveTo(-stage.width * 0.7, 6)
    .bezierCurveTo(-stage.width * 0.3, -34 * u, stage.width * 0.2, -46 * u, stage.width * 0.7, 6)
    .closePath()
    .fill({ color: 0xffffff, alpha: 0.92 })
    .stroke({ width: 3, color: 0xffd9ea, alpha: 0.9 });
  const flake = (color: number, y = stage.top - 10): void => {
    const g = new Graphics();
    const r = randomBetween(4, 9) * u;
    // A petal, with the little notch.
    g.moveTo(0, r)
      .bezierCurveTo(-r, r * 0.4, -r * 0.9, -r * 0.9, -r * 0.2, -r)
      .lineTo(0, -r * 0.66)
      .lineTo(r * 0.2, -r)
      .bezierCurveTo(r * 0.9, -r * 0.9, r, r * 0.4, 0, r)
      .fill(color);
    const phase = randomBetween(0, TAU);
    pet.effects.thing(
      g,
      { x: randomBetween(stage.left, stage.right), y },
      {
        vy: randomBetween(0.1, 0.18) * u,
        spin: randomBetween(-0.002, 0.002),
        lifeMs: randomBetween(4200, 5600),
        fade: "end",
        front: Math.random() < 0.35,
        tick: (p) => (g.x += Math.sin(p.lifeMs / 520 + phase) * 0.7),
      },
    );
  };
  const white = every(70, () => flake(0xffffff));
  const pink = every(26, () => flake(pick([0xffb3d1, 0xffd3e6, 0xff9cc6, 0xffffff])));
  return new Sequence(
    [
      {
        ms: 2200,
        enter: () => {
          hill.scale.y = 0.001;
          tree.scale.set(s, 0.001);
          props.add(hill, { x: treeAt.x, y: stage.floor });
          props.add(tree, treeAt);
          pet.pose.scaleX = 1;
          pet.react({ eyes: "normal", mouth: "smile", brows: "worried" }, 2200);
          pet.say(
            pick(["Everyone said it couldn't bloom in the snow.", "I had a teacher who made the snow pink."]),
            2600,
          );
        },
        tick: (t, deltaMs) => {
          white(t, deltaMs);
          hill.scale.y = Math.max(0.001, easeOut(t * 1.4));
          tree.scale.set(s, Math.max(0.001, s * overshoot(part(t, 0.2, 0.6))));
        },
      },
      {
        // A flask of thirty years of research, thrown straight up.
        ms: 1300,
        enter: () => {
          pet.react({ eyes: "sparkle", mouth: "shout", brows: "focused" }, 1300);
          sounds.play("rocket");
          const top = pet.headTop();
          const flask = new Graphics()
            .poly([-5, -16, 5, -16, 5, -4, 14, 12, -14, 12, -5, -4])
            .fill({ color: 0xffffff, alpha: 0.9 })
            .stroke({ width: 2.4, color: 0x4d4a6a, join: "round" })
            .poly([-8, 1, 8, 1, 12.6, 10.6, -12.6, 10.6])
            .fill(0xff9cc6);
          flask.scale.set(pet.scale * 1.2);
          pet.effects.thing(flask, top, {
            vy: -(top.y - stage.top - stage.height * 0.2) / 1150,
            spin: 0.012,
            lifeMs: 1150,
            fade: "none",
            onEnd: () => {
              const at = { x: top.x, y: stage.top + stage.height * 0.2 };
              pet.effects.flash(360, 0xffd9ea, 0.4);
              pet.effects.ring(at, 0xff9cc6, 420 * u, 1100, 8);
              pet.effects.ring(at, 0xffffff, 260 * u, 800, 5);
              pet.effects.petals(at, 34, 260 * u, [0xffb3d1, 0xffd3e6, 0xff9cc6]);
              sounds.play("firework");
              // The first ones are already on their way down.
              for (let i = 0; i < 40; i++)
                flake(pick([0xffb3d1, 0xffd3e6, 0xff9cc6]), randomBetween(stage.top, stage.floor - 200));
            },
          });
        },
        tick: white,
      },
      {
        ms: 6200,
        enter: () => {
          pet.react({ eyes: "teary", mouth: "grin", brows: "none", blush: true }, 6200);
          pet.say(pick(["Look! It's blooming! 🌸", "He was right. There's a cure for everything. 🌸"]), 3200);
          sounds.play("chime");
        },
        tick: (t, deltaMs) => {
          if (t < 0.8) pink(t, deltaMs);
          blossoms.forEach((bunch, i) => {
            bunch.scale.set(overshoot(part(t, i * 0.035, i * 0.035 + 0.14)));
            bunch.rotation = Math.sin(t * 14 + i) * 0.05;
          });
          hill.tint = t > 0.1 ? 0xffeef6 : 0xffffff;
          pet.pose.lean = Math.sin(t * TAU * 1.5) * 0.03;
        },
      },
      {
        ms: 1400,
        enter: () => pet.react({ eyes: "happy", mouth: "smile", brows: "none", blush: true }, 1400),
        tick: (t) => {
          tree.alpha = 1 - ease(t);
          hill.alpha = 1 - ease(t);
        },
      },
    ],
    settle(pet, props),
  );
}

// --- Azul: hiding -----------------------------------------------------------------------------

/** Azul hides. The idea is right. The side of the post isn't. */
export function badHiding(pet: PetHandle): Activity {
  const stage = stageFor(pet);
  const props = new Props(pet);
  const s = pet.scale;
  const side = pet.x < stage.middle ? 1 : -1;
  const post = new Graphics()
    .roundRect(-21, -190, 42, 194, 5)
    .fill(0xa9754a)
    .stroke({ width: 3, color: 0x4c2f22 })
    .roundRect(-26, -200, 52, 15, 5)
    .fill(0xc08a5a)
    .stroke({ width: 3, color: 0x4c2f22 })
    .moveTo(-9, -178)
    .bezierCurveTo(-13, -120, -5, -80, -10, -8)
    .moveTo(8, -170)
    .bezierCurveTo(12, -110, 4, -60, 9, -14)
    .stroke({ width: 2, color: 0x7c5233, cap: "round" })
    .ellipse(3, -108, 5, 8)
    .stroke({ width: 2, color: 0x7c5233 });
  const at = clamp(pet.x + side * 120 * s, stage.left + 80, stage.right - 80);
  // He hides the tip of one antler. The rest of him is right there.
  const spot = at - side * 46 * s;
  const cover = at;
  let looked = 0;
  return new Sequence(
    [
      {
        ms: 1200,
        enter: () => {
          post.scale.set(s, 0.001);
          // The post is taller than he is: what he says goes over it.
          pet.pose.headroom = 84 * s;
          props.add(post, { x: at, y: stage.floor }, { front: true });
          pet.react({ eyes: "wide", mouth: "o", brows: "worried", sweat: true }, 1200);
          pet.say(pick(["Somebody's looking! Hide!", "Eek! A person! ...Two eyes and everything!"]), 1700);
          sounds.play("boing");
        },
        tick: (t) => {
          post.scale.set(s, Math.max(0.001, s * overshoot(part(t, 0.1, 0.5))));
          pet.pose.hover = Math.abs(Math.sin(part(t, 0, 0.4) * TAU)) * 14 * s;
        },
      },
      {
        ms: 900,
        tick: (_, deltaMs) => pet.walkTowards(spot, 0.22, deltaMs),
        until: () => Math.abs(pet.x - spot) < 2,
      },
      {
        ms: 3600,
        enter: () => {
          pet.react({ eyes: "normal", mouth: "flat", brows: "worried" }, 3600);
          pet.say(pick(["You can't see me. I'm behind the post.", "Perfect. Completely invisible."]), 2800);
        },
        tick: (t, deltaMs) => {
          // Very slowly, he checks whether it is working.
          pet.pose.lean = -side * 0.07 * Math.sin(t * TAU * 1.5);
          looked += deltaMs;
          if (looked > 900) {
            looked = 0;
            pet.effects.emote(pet.headTop(), "…");
          }
        },
      },
      {
        ms: 1200,
        enter: () => {
          pet.pose.lean = 0;
          pet.react({ eyes: "wide", mouth: "o", brows: "raised", blush: true }, 1300);
          pet.say(pick(["...Wait. Is it the other way round?", "...This is the wrong side, isn't it."]), 1900);
        },
        tick: (t) => (pet.pose.scaleY = 1 + Math.sin(part(t, 0, 0.3) * Math.PI) * 0.08),
      },
      {
        ms: 700,
        tick: (_, deltaMs) => pet.walkTowards(cover, 0.2, deltaMs),
        until: () => Math.abs(pet.x - cover) < 2,
      },
      {
        // Better. He is still twice as wide as the post.
        ms: 2200,
        enter: () => {
          pet.react({ eyes: "happy", mouth: "smile", brows: "none", blush: true }, 2200);
          pet.say(pick(["Now I'm hidden. Mostly.", "There. Only my everything sticks out."]), 2400);
        },
        tick: (t) => (pet.pose.lean = Math.sin(t * TAU) * 0.05),
      },
      {
        ms: 700,
        enter: () => sounds.play("whoosh"),
        tick: (t) => post.scale.set(s, Math.max(0.001, s * (1 - easeIn(t)))),
      },
    ],
    settle(pet, props),
  );
}

// --- Azul: the fluff ----------------------------------------------------------------------------

/** All of Azul's winter coat at once. Two eyes and a blue nose, somewhere in there. */
function furBall(): { view: Container; coat: Graphics; eyes: Graphics } {
  const view = new Container();
  const antler = (side: number): Graphics =>
    new Graphics()
      .moveTo(side * 26, -112)
      .lineTo(side * 38, -144)
      .moveTo(side * 34, -131)
      .lineTo(side * 52, -139)
      .stroke({ width: 12, color: 0x4c2f22, cap: "round" })
      .moveTo(side * 26, -112)
      .lineTo(side * 38, -144)
      .moveTo(side * 34, -131)
      .lineTo(side * 52, -139)
      .stroke({ width: 7, color: 0x9a6a45, cap: "round" });
  const coat = new Graphics();
  // Tufts all the way round, layer over layer.
  for (const [r, n, color] of [
    [70, 26, 0xc08a55],
    [60, 22, 0xd6a472],
    [47, 18, 0xe4b98a],
    [33, 13, 0xf0cfa6],
  ] as const) {
    const points: number[] = [];
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * TAU + r;
      const far = i % 2 ? r * 0.84 : r * 1.06;
      points.push(Math.cos(a) * far, -64 + Math.sin(a) * far * 0.92);
    }
    coat.poly(points).fill(color);
    if (r === 70) coat.stroke({ width: 3, color: 0x4c2f22, join: "round" });
  }
  const eyes = new Graphics();
  for (const side of [-1, 1])
    eyes
      .ellipse(side * 17, -70, 6, 8)
      .fill(0x2c1c1a)
      .circle(side * 17 - 2, -73, 2.4)
      .fill(0xffffff)
      .ellipse(side * 30, -58, 7, 4)
      .fill({ color: 0xff9db0, alpha: 0.7 });
  eyes.ellipse(0, -59, 7, 5.4).fill(0x4f8fe0).ellipse(-2, -61, 2.4, 1.6).fill(0xd8ecff);
  view.addChild(antler(-1), antler(1), coat, eyes);
  return { view, coat, eyes };
}

/** Emergency fluff: he turns into a ball of fur, and nothing can hurt him. Or be told apart from a cushion. */
export function fluffGuard(pet: PetHandle): Activity {
  const stage = stageFor(pet);
  const props = new Props(pet);
  const s = pet.scale * 1.2;
  const { view, coat, eyes } = furBall();
  const side = pet.x < stage.middle ? 1 : -1;
  const from = pet.x;
  const hops = 4;
  let landed = 0;
  const tufts = (count: number): void => {
    for (let i = 0; i < count; i++) {
      const tuft = new Graphics()
        .ellipse(0, 0, 6, 3)
        .ellipse(2, -2, 4, 2.4)
        .fill(pick([0xe4b98a, 0xf0cfa6, 0xd6a472]));
      tuft.scale.set(s);
      const a = randomBetween(0, TAU);
      pet.effects.thing(
        tuft,
        { x: pet.x + Math.cos(a) * 60 * s, y: pet.ground - 64 * s + Math.sin(a) * 50 * s },
        {
          vx: Math.cos(a) * 0.12,
          vy: Math.sin(a) * 0.1 - 0.06,
          gravity: 0.0001,
          spin: randomBetween(-0.004, 0.004),
          lifeMs: 1300,
          fade: "end",
        },
      );
    }
  };
  const place = (up = 0, squash = 0): void => {
    view.position.set(pet.x, pet.ground - up);
    view.scale.set(s * (1 + squash), s * (1 - squash));
    pet.pose.hover = up;
  };
  return new Sequence(
    [
      {
        ms: 1300,
        enter: () => {
          pet.react({ eyes: "squeeze", mouth: "full", brows: "focused", puffed: true }, 1300);
          pet.say(pick(["Defence mode... FLUFF!", "Cold? Scared? I have a coat for that."]), 1700);
        },
        tick: (t) => {
          pet.pose.scaleX = 1 + Math.sin(t * 60) * 0.05 * t;
          pet.pose.scaleY = 1 - 0.12 * ease(t);
        },
      },
      {
        ms: 700,
        enter: () => {
          pet.pose.alpha = 0;
          pet.pose.headroom = 46 * s;
          place();
          view.scale.set(0);
          props.add(view, { x: pet.x, y: pet.ground });
          tufts(16);
          pet.effects.ring({ x: pet.x, y: pet.ground - 60 * s }, 0xffffff, 120 * s, 380, 4);
          sounds.play("pop");
        },
        tick: (t) => {
          const k = overshoot(t);
          view.scale.set(s * k * 1.05, s * k);
        },
      },
      {
        ms: 1700,
        enter: () =>
          pet.say(pick(["(muffled) Nothing can hurt me in here.", "(muffled) I can't see. It's great."]), 2400),
        tick: (t) => {
          const breath = Math.sin(t * TAU * 2) * 0.03;
          place(0, breath);
          coat.rotation = 0;
          eyes.x = Math.sin(t * TAU) * 5;
        },
      },
      {
        // It turns out it also bounces.
        ms: hops * 620,
        enter: () => (eyes.x = side * 6),
        tick: (t) => {
          const run = Math.min(hops - 0.001, t * hops);
          const k = run % 1;
          pet.setX(clamp(from + side * run * 72 * s, stage.left + 90 * s, stage.right - 90 * s));
          place(Math.sin(k * Math.PI) * 84 * s, k < 0.12 ? 0.2 * (1 - k / 0.12) : k > 0.9 ? -0.05 : 0);
          view.rotation = side * Math.sin(k * Math.PI) * 0.16;
          if (Math.floor(run) > landed) {
            landed = Math.floor(run);
            sounds.play("boing");
            tufts(4);
            pet.effects.dust({ x: pet.x, y: pet.ground }, 0, -1, 4, 40);
          }
        },
      },
      {
        ms: 2300,
        enter: () => {
          props.remove(view);
          pet.pose.alpha = 1;
          pet.pose.hover = 0;
          pet.pose.headroom = 0;
          tufts(20);
          sounds.play("pop");
          pet.react({ eyes: "dizzy", mouth: "cat", brows: "none", blush: true }, 2300);
          pet.say(pick(["Now I have to brush ALL of it.", "Ten out of ten. Very soft. Would hide again."]), 2500);
        },
        tick: (t) => (pet.pose.scaleY = 1 - Math.sin(part(t, 0, 0.25) * Math.PI) * 0.16),
      },
    ],
    settle(pet, props),
  );
}
