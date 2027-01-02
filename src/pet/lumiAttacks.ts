/**
 * What Lumi does to your cursor when she's ignored. No stones for her: a
 * different spell each time to shove it from afar, and a different one to
 * catch it and hold on to it.
 */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { tr } from "../shared/i18n";
import { clamp, pick, randomBetween } from "../shared/math";
import type { Effects, Motion } from "./Effects";
import { easeIn, easeOut, overshoot, part, TAU } from "./showKit";
import { sounds } from "./sounds";
import { castCircle, spellCircle } from "./spellCircle";

const INK = 0x2d2348;
const GOLD = 0xf2c45a;
const GOLD_DARK = 0x9a7434;
const VIOLET = 0xb48cff;
const DEEP = 0x6b4bd8;
const ICE = 0xbfdcff;
const LINE = { width: 2.4, color: INK, join: "round", cap: "round" } as const;

// --- The shoves -------------------------------------------------------------------

/** A throw at the cursor: the core says when it lands, and only then does the cursor move. */
export interface Throw {
  /** 0 to 1 while winding up, for the pet to lean back with it. */
  readonly windup: number;
  /** Set once it's over: nothing left to animate. */
  readonly done: boolean;
  /** What it says as it lands, if it has words of its own. */
  readonly quip?: string;
  update(deltaMs: number): void;
  hit(dx: number, dy: number): void;
  drop(): void;
}

/** What a spell works with while it's on its way. */
interface Scene {
  readonly effects: Effects;
  /** The tip of her staff. */
  readonly hold: () => Point;
  /** The cursor, or where it was last. */
  readonly aim: () => Point;
  readonly u: number;
  /** Puts a drawing on screen until the spell is over. */
  keep<T extends Container>(view: T, at: Point): T;
  /** Something that goes away on its own. */
  leave(view: Container, at: Point, motion: Motion): void;
}

interface Spell {
  /** `wind` goes 0 to 1 while she casts, then `fly` 0 to 1 on the way there. */
  frame(wind: number, fly: number, deltaMs: number): void;
  /** It got there, pushing towards (nx, ny). */
  strike(at: Point, nx: number, ny: number): void;
}

interface Attack {
  quips: readonly string[];
  cast(scene: Scene): Spell;
}

const burst = (scene: Scene, at: Point, color: number, radius: number): void => {
  const flash = new Graphics()
    .star(0, 0, 8, radius, radius * 0.4)
    .fill({ color, alpha: 0.85 })
    .star(0, 0, 4, radius * 0.8, radius * 0.16)
    .fill(0xffffff);
  scene.leave(flash, at, { lifeMs: 300, grow: 0.0016, spin: 0.003, fade: "linear", front: true });
  scene.effects.ring(at, 0xffffff, radius * 2.2, 340, 3);
  scene.effects.ring(at, color, radius * 3, 520, 2.5);
};

const word = (scene: Scene, at: Point, text: string, color: number): void =>
  scene.effects.emote({ x: at.x, y: at.y - 56 * scene.u }, text, color);

const starShape = (r: number, fill: number, line: number): Graphics =>
  new Graphics()
    .star(0, 0, 5, r, r * 0.5)
    .fill(fill)
    .stroke({ width: 2, color: line, join: "round" });

/** A shooting star that winds its way over, with a ribbon of light behind it. */
const comet: Attack = {
  quips: ["A shooting star. Make a wish: water.", "Starlight delivery. ✨"],
  cast: (scene) => {
    const { u } = scene;
    const ribbon = scene.keep(new Graphics(), { x: 0, y: 0 });
    const orb = new Container();
    const star = starShape(17 * u, 0xffe27a, 0xc48a26);
    orb.addChild(new Graphics().circle(0, 0, 28 * u).fill({ color: 0x9fc4ff, alpha: 0.28 }), star);
    scene.keep(orb, scene.hold());
    orb.scale.set(0);
    let from: Point | null = null;
    let clock = 0;
    let tail: Point[] = [];
    return {
      frame: (wind, fly, deltaMs) => {
        clock += deltaMs;
        star.rotation = clock / 90;
        if (fly <= 0) {
          const at = scene.hold();
          orb.position.set(at.x, at.y - 12 * u * wind);
          orb.scale.set(overshoot(wind));
          if (Math.random() < 0.5) scene.effects.charge(orb.position, 60 * u, [0xffffff, ICE, 0xffe27a]);
          return;
        }
        from ??= { x: orb.x, y: orb.y };
        const aim = scene.aim();
        const dx = aim.x - from.x;
        const dy = aim.y - from.y;
        const length = Math.hypot(dx, dy) || 1;
        const t = easeIn(fly) * 0.4 + fly * 0.6;
        const swirl = Math.sin(t * TAU * 1.5) * 70 * u * (1 - t);
        orb.position.set(from.x + dx * t - (dy / length) * swirl, from.y + dy * t + (dx / length) * swirl);
        tail = [...tail.slice(-16), { x: orb.x, y: orb.y }];
        ribbon.clear();
        tail.slice(1).forEach((point, i) => {
          const k = (i + 1) / tail.length;
          ribbon
            .moveTo(tail[i].x, tail[i].y)
            .lineTo(point.x, point.y)
            .stroke({ width: 16 * u * k, color: 0x9fc4ff, alpha: 0.5 * k, cap: "round" })
            .moveTo(tail[i].x, tail[i].y)
            .lineTo(point.x, point.y)
            .stroke({ width: 5 * u * k, color: 0xffffff, alpha: k, cap: "round" });
        });
        if (Math.random() < 0.7) scene.effects.sparkles(orb.position, 1, 10 * u, [0xffffff, 0xffe27a, ICE]);
      },
      strike: (at) => {
        burst(scene, at, 0xffe27a, 38 * u);
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * TAU;
          scene.leave(starShape(randomBetween(5, 8) * u, pick([0xffe27a, 0xffffff, ICE]), DEEP), at, {
            vx: Math.cos(a) * randomBetween(0.18, 0.32),
            vy: Math.sin(a) * randomBetween(0.18, 0.32) - 0.06,
            gravity: 0.0007,
            spin: randomBetween(-0.02, 0.02),
            lifeMs: 800,
            front: true,
          });
        }
        word(scene, at, tr("PING!"), DEEP);
        sounds.play("sparkle");
        sounds.play("pop");
      },
    };
  },
};

/** A witch's broom drawn around the middle of its head, the stick up and to the right. */
function broomShape(u: number): Container {
  const view = new Container();
  const stick = new Graphics()
    .moveTo(0, -6 * u)
    .lineTo(8 * u, -78 * u)
    .stroke({ width: 9 * u, color: INK, cap: "round" })
    .moveTo(0, -6 * u)
    .lineTo(8 * u, -78 * u)
    .stroke({ width: 5 * u, color: 0x9a6a44, cap: "round" });
  const straw = new Graphics()
    .moveTo(-10 * u, -10 * u)
    .lineTo(9 * u, -9 * u)
    .quadraticCurveTo(26 * u, 14 * u, 22 * u, 28 * u)
    .lineTo(13 * u, 23 * u)
    .lineTo(8 * u, 32 * u)
    .lineTo(1 * u, 24 * u)
    .lineTo(-7 * u, 31 * u)
    .lineTo(-12 * u, 21 * u)
    .lineTo(-23 * u, 24 * u)
    .quadraticCurveTo(-22 * u, 6 * u, -10 * u, -10 * u)
    .fill(0xf0c566)
    .stroke(LINE)
    .moveTo(-4 * u, -2 * u)
    .lineTo(-13 * u, 20 * u)
    .moveTo(1 * u, -1 * u)
    .lineTo(1 * u, 23 * u)
    .moveTo(6 * u, -2 * u)
    .lineTo(14 * u, 21 * u)
    .stroke({ width: 1.4, color: 0xb98a2c, cap: "round" })
    .roundRect(-11 * u, -14 * u, 21 * u, 8 * u, 3 * u)
    .fill(0xd8344a)
    .stroke(LINE);
  view.addChild(stick, straw);
  return view;
}

/** A cleaning spell: a broom sweeps your cursor out of the way. */
const broom: Attack = {
  quips: ["Just tidying up. ✨", "A cleaning spell. You were in the way."],
  cast: (scene) => {
    const { u } = scene;
    const view = scene.keep(broomShape(u), scene.aim());
    view.scale.set(0);
    /** Which side of the cursor it comes from: hers. */
    let side: 1 | -1 = 1;
    return {
      frame: (wind, fly) => {
        const aim = scene.aim();
        side = scene.hold().x < aim.x ? -1 : 1;
        const back = easeOut(part(fly, 0, 0.7));
        const swing = easeIn(part(fly, 0.72, 1));
        view.position.set(aim.x + side * (58 + 26 * back - 74 * swing) * u, aim.y - (8 * back - 8 * swing) * u);
        view.scale.set(side * overshoot(wind), overshoot(wind));
        view.rotation = side * (0.15 + 0.85 * back - 1.45 * swing);
        if (Math.random() < 0.25) scene.effects.sparkles(view.position, 1, 30 * u, [0xffffff, 0xffe27a]);
      },
      strike: (at, nx, ny) => {
        // It follows through, and fades.
        const after = broomShape(u);
        after.scale.x = side;
        scene.leave(
          after,
          { x: at.x - side * 16 * u, y: at.y },
          {
            vx: -side * 0.22,
            spin: -side * 0.006,
            lifeMs: 460,
            fade: "end",
            front: true,
          },
        );
        for (let i = 0; i < 12; i++) {
          const size = randomBetween(4, 9) * u;
          scene.leave(
            new Graphics().circle(0, 0, size).fill({ color: pick([0xfffaf1, 0xe8e0f6, 0xcfe4ff]), alpha: 0.9 }),
            at,
            {
              vx: nx * randomBetween(0.1, 0.42) + randomBetween(-0.06, 0.06),
              vy: ny * randomBetween(0.1, 0.42) + randomBetween(-0.1, 0.04),
              drag: 0.995,
              grow: 0.0011,
              lifeMs: randomBetween(420, 720),
              fade: "linear",
              front: true,
            },
          );
        }
        scene.effects.sparkles(at, 12, 34 * u, [0xffffff, ICE, 0xffe27a]);
        word(scene, at, tr("SWISH!"), GOLD_DARK);
        sounds.play("whoosh");
      },
    };
  },
};

/** A boxing glove on a spring, out of a circle that opens right next to your cursor. */
const glove: Attack = {
  quips: ["Pow. A very old spell.", "I learned that one from a dwarf."],
  cast: (scene) => {
    const { u } = scene;
    const portal = new Container();
    const dial = spellCircle(34 * u, VIOLET);
    const squash = new Container({
      children: [new Graphics().circle(0, 0, 34 * u).fill({ color: INK, alpha: 0.75 }), dial],
    });
    squash.scale.x = 0.45;
    portal.addChild(squash);
    scene.keep(portal, scene.aim());
    const spring = scene.keep(new Graphics(), { x: 0, y: 0 });
    const fist = new Graphics()
      .roundRect(-26 * u, -11 * u, 14 * u, 22 * u, 4 * u)
      .fill(0xffffff)
      .stroke(LINE)
      .moveTo(-14 * u, -13 * u)
      .bezierCurveTo(2 * u, -23 * u, 24 * u, -15 * u, 22 * u, 2 * u)
      .bezierCurveTo(21 * u, 18 * u, -2 * u, 20 * u, -14 * u, 13 * u)
      .closePath()
      .fill(0xe5484d)
      .stroke(LINE)
      .moveTo(-6 * u, 1 * u)
      .bezierCurveTo(2 * u, 11 * u, 12 * u, 9 * u, 13 * u, 1 * u)
      .stroke({ width: 2, color: 0x9a1f2c, cap: "round" })
      .ellipse(3 * u, -10 * u, 7 * u, 3.4 * u)
      .fill({ color: 0xffffff, alpha: 0.6 });
    scene.keep(fist, scene.aim());
    portal.scale.set(0);
    fist.visible = false;
    let clock = 0;
    let side: 1 | -1 = 1;
    return {
      frame: (wind, fly, deltaMs) => {
        clock += deltaMs;
        const aim = scene.aim();
        side = scene.hold().x < aim.x ? -1 : 1;
        portal.position.set(aim.x + side * 120 * u, aim.y);
        portal.scale.set(overshoot(wind));
        dial.rotation = clock / 160;
        // It peeks out, shivers, and shoots.
        const peek = easeOut(part(fly, 0.2, 0.55)) * 22;
        const shot = easeIn(part(fly, 0.76, 1));
        const reach = (peek + shot * 78) * u;
        fist.visible = fly > 0.2;
        const shiver = fly > 0.55 && shot === 0 ? Math.sin(clock / 18) * 2 * u : 0;
        fist.position.set(portal.x - side * reach, aim.y + shiver);
        fist.scale.x = -side;
        spring.clear();
        if (!fist.visible) return;
        spring.moveTo(portal.x, aim.y);
        for (let i = 1; i < 12; i++)
          spring.lineTo(portal.x - side * (reach - 24 * u) * (i / 12), aim.y + (i % 2 ? -9 : 9) * u + shiver);
        spring.lineTo(fist.x + side * 24 * u, fist.y).stroke({ width: 3.4 * u, color: 0x8f97ad, join: "round" });
      },
      strike: (at) => {
        burst(scene, at, 0xff8a4c, 34 * u);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU;
          scene.leave(starShape(6 * u, 0xffe27a, GOLD_DARK), at, {
            vx: Math.cos(a) * 0.2,
            vy: Math.sin(a) * 0.2,
            spin: 0.015,
            lifeMs: 600,
            front: true,
          });
        }
        word(scene, at, tr("POW!"), 0xc0392b);
        sounds.play("thud");
        sounds.play("boing");
      },
    };
  },
};

/** A big squeaky toy hammer, drawn with the end of its handle at (0, 0) and the head above. */
function hammerShape(u: number): Graphics {
  return new Graphics()
    .roundRect(-6 * u, -62 * u, 12 * u, 66 * u, 5 * u)
    .fill(0xf2c45a)
    .stroke(LINE)
    .roundRect(-40 * u, -96 * u, 80 * u, 40 * u, 12 * u)
    .fill(0xff6f91)
    .stroke(LINE)
    .roundRect(-48 * u, -100 * u, 18 * u, 48 * u, 8 * u)
    .roundRect(30 * u, -100 * u, 18 * u, 48 * u, 8 * u)
    .fill(0x7fd4ff)
    .stroke(LINE)
    .star(0, -76 * u, 5, 12 * u, 5.5 * u)
    .fill(0xffe27a)
    .stroke({ width: 1.6, color: GOLD_DARK })
    .roundRect(-26 * u, -91 * u, 40 * u, 7 * u, 3 * u)
    .fill({ color: 0xffffff, alpha: 0.5 });
}

/** A toy hammer out of nowhere, over your cursor. */
const hammer: Attack = {
  quips: ["Bonk. Squeak. 🔨", "Diplomacy."],
  cast: (scene) => {
    const { u } = scene;
    const shadow = scene.keep(new Graphics(), scene.aim());
    const view = scene.keep(hammerShape(u), scene.aim());
    view.scale.set(0);
    let side: 1 | -1 = 1;
    return {
      frame: (wind, fly) => {
        const aim = scene.aim();
        side = scene.hold().x < aim.x ? -1 : 1;
        const raise = easeOut(part(fly, 0, 0.72));
        const slam = easeIn(part(fly, 0.78, 1));
        view.position.set(aim.x + side * 78 * u, aim.y + 26 * u);
        view.scale.set(overshoot(wind));
        // Back over its shoulder, and down: the head lands on the cursor.
        view.rotation = side * (-0.1 + 0.9 * raise - 2 * slam);
        shadow
          .clear()
          .ellipse(aim.x, aim.y + 22 * u, (14 + 22 * fly) * u, (4 + 4 * fly) * u)
          .fill({ color: INK, alpha: 0.22 * fly });
        shadow.position.set(0, 0);
      },
      strike: (at) => {
        const after = hammerShape(u);
        after.rotation = -side * 1.15;
        scene.leave(
          after,
          { x: at.x + side * 78 * u, y: at.y + 26 * u },
          {
            vy: -0.06,
            spin: side * 0.0035,
            lifeMs: 520,
            fade: "end",
            front: true,
          },
        );
        burst(scene, at, 0xff6f91, 30 * u);
        // Stars going round and round over it.
        for (let i = 0; i < 4; i++) {
          const star = starShape(7 * u, 0xffe27a, GOLD_DARK);
          scene.leave(star, at, {
            lifeMs: 1100,
            fade: "end",
            front: true,
            tick: (p) => {
              const age = p.maxLifeMs - p.lifeMs;
              const a = age / 130 + (i / 4) * TAU;
              star.position.set(at.x + Math.cos(a) * 30 * u, at.y - 26 * u + Math.sin(a) * 9 * u);
              star.rotation = age / 90;
            },
          });
        }
        scene.effects.shake(5, 220);
        word(scene, { x: at.x, y: at.y - 52 * u }, tr("BONK!"), 0xc0392b);
        sounds.play("clack");
        sounds.play("thud");
      },
    };
  },
};

/** A butterfly of light, seen from above. */
function butterfly(size: number, color: number): { view: Container; flap(ms: number): void } {
  const view = new Container();
  const wings = [-1, 1].map((side) => {
    const wing = new Graphics()
      .ellipse(side * size * 0.75, -size * 0.35, size * 0.75, size * 0.6)
      .ellipse(side * size * 0.55, size * 0.45, size * 0.5, size * 0.42)
      .fill({ color, alpha: 0.9 })
      .stroke({ width: 1.3, color: 0xffffff })
      .circle(side * size * 0.8, -size * 0.38, size * 0.2)
      .fill(0xffffff);
    view.addChild(wing);
    return wing;
  });
  view.addChild(new Graphics().ellipse(0, 0, size * 0.14, size * 0.65).fill(INK));
  return {
    view,
    flap: (ms) => {
      for (const wing of wings) wing.scale.x = 0.25 + 0.75 * Math.abs(Math.sin(ms / 60));
    },
  };
}

const WINGS = [0x9fc4ff, 0xc9a8ff, 0xffb3d9, 0x9ff0e0] as const;

/** A flock of butterflies that mobs your cursor. */
const butterflies: Attack = {
  quips: ["They like you. Aggressively. 🦋", "Shoo, little arrow. Shoo."],
  cast: (scene) => {
    const { u } = scene;
    const flock = Array.from({ length: 9 }, (_, i) => {
      const one = butterfly(randomBetween(12, 17) * u, WINGS[i % WINGS.length]);
      one.view.scale.set(0);
      scene.keep(one.view, scene.hold());
      return { ...one, turn: (i / 9) * TAU, beat: Math.random() * 400, bend: randomBetween(-110, 110) * u };
    });
    let clock = 0;
    return {
      frame: (wind, fly) => {
        clock += 16;
        const from = scene.hold();
        const aim = scene.aim();
        for (const one of flock) {
          const a = one.turn + clock / 300;
          const round = (30 + 24 * wind) * u * (1 - fly * 0.6);
          const t = fly * fly * (3 - 2 * fly);
          const x = from.x + (aim.x - from.x) * t + Math.cos(a) * round;
          const y = from.y + (aim.y - from.y) * t + Math.sin(a * 1.3) * round * 0.7;
          const arc = Math.sin(t * Math.PI) * one.bend;
          one.view.position.set(x + arc * 0.4, y - Math.abs(arc));
          one.view.scale.set(overshoot(part(wind, 0, 0.8)));
          one.view.rotation = Math.sin(a * 2) * 0.35;
          one.flap(clock + one.beat);
        }
        if (Math.random() < 0.4) scene.effects.sparkles(pick(flock).view.position, 1, 6, [...WINGS]);
      },
      strike: (at) => {
        burst(scene, at, 0xc9a8ff, 30 * u);
        flock.forEach((one, i) => {
          const away = butterfly(13 * u, WINGS[i % WINGS.length]);
          const a = one.turn;
          scene.leave(away.view, one.view.position, {
            vx: Math.cos(a) * randomBetween(0.14, 0.3),
            vy: Math.sin(a) * randomBetween(0.1, 0.22) - 0.12,
            drag: 0.998,
            lifeMs: randomBetween(700, 1200),
            fade: "end",
            front: true,
            tick: (p) => away.flap(p.lifeMs + one.beat),
          });
        });
        word(scene, at, tr("FLUTTER!"), DEEP);
        sounds.play("chime");
      },
    };
  },
};

function flowerShape(radius: number, color: number, edge: number): Graphics {
  const g = new Graphics();
  for (const [count, reach, fill, turn] of [
    [8, 1, color, 0],
    [6, 0.66, 0xffffff, 0.4],
  ] as const) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + turn;
      const tip = { x: Math.cos(a) * radius * reach, y: Math.sin(a) * radius * reach };
      const out = { x: -Math.sin(a) * radius * reach * 0.34, y: Math.cos(a) * radius * reach * 0.34 };
      g.moveTo(0, 0)
        .quadraticCurveTo(tip.x * 0.75 + out.x, tip.y * 0.75 + out.y, tip.x, tip.y)
        .quadraticCurveTo(tip.x * 0.75 - out.x, tip.y * 0.75 - out.y, 0, 0)
        .fill(fill)
        .stroke({ width: 1.6, color: edge, join: "round" });
    }
  }
  return g
    .circle(0, 0, radius * 0.24)
    .fill(0xffd66b)
    .stroke({ width: 1.6, color: GOLD_DARK });
}

/** A seed that sails over, and opens into a flower too big to ignore. */
const bloomShot: Attack = {
  quips: ["A flower for you. Mind the stem. 🌸", "Bloom where you're shoved."],
  cast: (scene) => {
    const { u } = scene;
    const bud = new Graphics()
      .circle(0, 0, 22 * u)
      .fill({ color: 0x9cc4ff, alpha: 0.25 })
      .ellipse(0, 0, 9 * u, 13 * u)
      .fill(0x7fb2ff)
      .stroke(LINE)
      .moveTo(0, 13 * u)
      .quadraticCurveTo(-14 * u, 10 * u, -15 * u, -3 * u)
      .quadraticCurveTo(-4 * u, 2 * u, 0, 13 * u)
      .moveTo(0, 13 * u)
      .quadraticCurveTo(14 * u, 10 * u, 15 * u, -3 * u)
      .quadraticCurveTo(4 * u, 2 * u, 0, 13 * u)
      .fill(0x6dbb80);
    scene.keep(bud, scene.hold());
    bud.scale.set(0);
    const size = 1.6;
    let from: Point | null = null;
    return {
      frame: (wind, fly) => {
        if (fly <= 0) {
          const at = scene.hold();
          bud.position.set(at.x, at.y - 14 * u * wind);
          bud.scale.set(size * overshoot(wind));
          return;
        }
        from ??= { x: bud.x, y: bud.y };
        const aim = scene.aim();
        bud.position.set(
          from.x + (aim.x - from.x) * fly,
          from.y + (aim.y - from.y) * fly - Math.sin(fly * Math.PI) * 120 * u,
        );
        bud.rotation = fly * TAU * 2;
        if (Math.random() < 0.5)
          scene.effects.petals({ x: bud.x, y: bud.y + 20 }, 1, 8, [0x9cc4ff, 0xffffff, 0xd9c8ff]);
      },
      strike: (at) => {
        const flower = flowerShape(54 * u, 0x7fb2ff, 0x3d5aa8);
        flower.scale.set(0);
        scene.leave(flower, at, {
          lifeMs: 950,
          fade: "end",
          front: true,
          tick: (p) => {
            const age = p.maxLifeMs - p.lifeMs;
            flower.scale.set(overshoot(age / 220));
            flower.rotation = age / 700;
          },
        });
        scene.effects.petals({ x: at.x, y: at.y + 26 * u }, 22, 50 * u, [0x7fb2ff, 0xffffff, 0xd9c8ff]);
        scene.effects.ring(at, 0x9cc4ff, 100 * u, 480, 3);
        word(scene, at, tr("BLOOM!"), 0x3d5aa8);
        sounds.play("sparkle");
      },
    };
  },
};

export const ATTACKS: Readonly<Record<string, Attack>> = {
  comet,
  broom,
  glove,
  hammer,
  butterflies,
  bloom: bloomShot,
};

let lastAttack = "";

/** How long a spell waits for the hit before it just fades (you drank in time). */
const PATIENCE_MS = 400;

/** One of her shoves on its way. Never the same spell twice in a row. */
export class SpellThrow implements Throw {
  done = false;
  readonly quip: string;
  readonly kind: string;
  private readonly spell: Spell;
  private readonly views: Container[] = [];
  private readonly u: number;
  private ageMs = 0;
  private thrown = false;
  private last: Point;

  constructor(
    private readonly effects: Effects,
    scale: number,
    private readonly windupMs: number,
    private readonly flightMs: number,
    hold: () => Point,
    private readonly cursor: () => Point | null,
    kind?: string,
  ) {
    this.u = clamp(scale, 0.8, 1.6);
    this.last = cursor() ?? hold();
    this.kind = kind ?? pick(Object.keys(ATTACKS).filter((name) => name !== lastAttack));
    lastAttack = this.kind;
    const attack = ATTACKS[this.kind];
    this.quip = pick(attack.quips);
    this.spell = attack.cast({
      effects,
      hold,
      aim: () => (this.last = this.cursor() ?? this.last),
      u: this.u,
      keep: <T extends Container>(view: T, at: Point): T => {
        this.views.push(view);
        effects.thing(view, at, { lifeMs: 60_000, fade: "none", front: true });
        return view;
      },
      leave: (view, at, motion) => effects.thing(view, at, motion),
    });
    castCircle({ effects }, hold(), 24 * this.u, ICE, windupMs + flightMs * 0.5, { spin: 0.006 });
    sounds.play("gather");
  }

  get windup(): number {
    return this.thrown ? 0 : clamp(this.ageMs / this.windupMs, 0, 1);
  }

  update(deltaMs: number): void {
    if (this.done) return;
    this.ageMs += deltaMs;
    const flown = this.ageMs - this.windupMs;
    if (flown > this.flightMs + PATIENCE_MS) return this.drop();
    if (flown >= 0 && !this.thrown) {
      this.thrown = true;
      sounds.play("whoosh");
    }
    this.spell.frame(
      clamp(this.ageMs / this.windupMs, 0, 1),
      this.thrown ? clamp(flown / this.flightMs, 0, 1) : 0,
      deltaMs,
    );
  }

  hit(dx: number, dy: number): void {
    if (this.done) return;
    const at = this.cursor() ?? this.last;
    const length = Math.hypot(dx, dy) || 1;
    this.clear();
    this.spell.strike(at, dx / length, dy / length);
  }

  drop(): void {
    if (this.done) return;
    this.effects.sparkles(this.last, 8, 24, [0xffffff, ICE]);
    this.clear();
  }

  private clear(): void {
    this.done = true;
    for (const view of this.views) this.effects.remove(view);
    this.views.length = 0;
  }
}

// --- The seals --------------------------------------------------------------------

/** How she catches the cursor and what she keeps it in. */
export interface Seal {
  /** Reaching out from `to` for the cursor at `from`. */
  pull(g: Graphics, from: Point, to: Point, ms: number, effects: Effects): void;
  /** The cursor, shut away at `at`. */
  hold(g: Graphics, at: Point, ms: number, effects: Effects): void;
  /** It lets go. */
  burst(effects: Effects, at: Point): void;
}

/** A small arrow pointer, for where the real one is covered up. */
function pointer(g: Graphics, x: number, y: number): void {
  g.poly([0, 0, 0, 15, 4, 11.5, 6.5, 17, 9.5, 15.7, 7, 10.5, 12, 10].map((n, i) => n + (i % 2 ? y - 8 : x - 5)))
    .fill(0xffffff)
    .stroke({ width: 1.3, color: INK, join: "round" });
}

const along = (from: Point, to: Point, f: number, aside: number): Point => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  return { x: from.x + dx * f - (dy / length) * aside, y: from.y + dy * f + (dx / length) * aside };
};

/** A turning ring of runes around `at`. */
function runeRing(g: Graphics, at: Point, radius: number, turn: number, color: number, flatten = 1): void {
  const spot = (a: number, r: number): [number, number] => [at.x + Math.cos(a) * r, at.y + Math.sin(a) * r * flatten];
  g.ellipse(at.x, at.y, radius, radius * flatten).stroke({ width: 2, color, alpha: 0.9 });
  g.ellipse(at.x, at.y, radius * 0.78, radius * 0.78 * flatten).stroke({ width: 1, color, alpha: 0.6 });
  for (let i = 0; i < 10; i++) {
    const a = turn + (i / 10) * TAU;
    g.moveTo(...spot(a, radius * 0.78))
      .lineTo(...spot(a, radius * (i % 2 ? 0.92 : 1.16)))
      .stroke({ width: 1.6, color, alpha: 0.85 });
  }
}

/** Ribbons of light wrap it up; then a crystal ball with rings around it. */
const orbSeal: Seal = {
  pull(g, from, to, ms, effects) {
    for (const [turn, color] of [
      [0, VIOLET],
      [Math.PI, 0xffe7a3],
    ] as const) {
      for (const [width, tint, alpha] of [
        [9, color, 0.3],
        [2.6, 0xffffff, 0.95],
      ] as const) {
        for (let i = 0; i <= 24; i++) {
          const f = i / 24;
          const p = along(from, to, f, Math.sin(f * TAU * 2 - ms / 90 + turn) * 22 * Math.sin(f * Math.PI));
          if (i) g.lineTo(p.x, p.y);
          else g.moveTo(p.x, p.y);
        }
        g.stroke({ width, color: tint, alpha, cap: "round", join: "round" });
      }
    }
    runeRing(g, from, 25 + Math.sin(ms / 90) * 3, ms / 240, VIOLET);
    runeRing(g, from, 15, -ms / 180, 0xffe7a3);
    if (Math.random() < 0.5) effects.sparkles(along(from, to, Math.random(), 0), 1, 8, [0xffffff, VIOLET, 0xffe7a3]);
  },
  hold(g, at, ms, effects) {
    const r = 22 + Math.sin(ms / 260) * 1.4;
    g.circle(at.x, at.y, r * 1.5).fill({ color: VIOLET, alpha: 0.12 });
    g.circle(at.x, at.y, r).fill({ color: VIOLET, alpha: 0.2 }).stroke({ width: 2.2, color: 0xe6d8ff });
    g.circle(at.x, at.y, r * 0.86).stroke({ width: 3, color: 0xffffff, alpha: 0.18 });
    g.ellipse(at.x - r * 0.42, at.y - r * 0.48, r * 0.26, r * 0.14).fill({ color: 0xffffff, alpha: 0.9 });
    g.circle(at.x + r * 0.45, at.y + r * 0.45, r * 0.08).fill({ color: 0xffffff, alpha: 0.8 });
    // Two rings around it, tipped opposite ways, each with a spark running along.
    for (const [tip, color, pace] of [
      [0.5, 0xffe7a3, 420],
      [-0.5, ICE, -330],
    ] as const) {
      const spot = (a: number): [number, number] => {
        const x = Math.cos(a) * r * 1.45;
        const y = Math.sin(a) * r * 0.42;
        return [at.x + x * Math.cos(tip) - y * Math.sin(tip), at.y + x * Math.sin(tip) + y * Math.cos(tip)];
      };
      for (let i = 0; i <= 30; i++)
        if (i) g.lineTo(...spot((i / 30) * TAU));
        else g.moveTo(...spot(0));
      g.stroke({ width: 1.3, color, alpha: 0.85 });
      const [x, y] = spot(ms / pace);
      g.star(x, y, 4, 6, 1.6).fill(0xffffff);
    }
    if (Math.random() < 0.08) effects.sparkles(at, 1, r * 1.4, [0xffffff, VIOLET]);
  },
  burst(effects, at) {
    // The glass gives.
    for (let i = 0; i < 12; i++) {
      const size = randomBetween(5, 9);
      const a = (i / 12) * TAU;
      const shard = new Graphics()
        .poly([-size, 0, 0, -size * 0.5, size, 0, 0, size * 0.5])
        .fill({ color: pick([0xe6d8ff, VIOLET, ICE]), alpha: 0.9 })
        .stroke({ width: 1, color: 0xffffff });
      effects.thing(shard, at, {
        vx: Math.cos(a) * randomBetween(0.14, 0.34),
        vy: Math.sin(a) * randomBetween(0.14, 0.34) - 0.08,
        gravity: 0.0012,
        spin: randomBetween(-0.02, 0.02),
        lifeMs: 800,
        front: true,
      });
    }
    effects.ring(at, 0xffffff, 60, 360, 3);
    effects.sparkles(at, 14, 30, [0xffffff, VIOLET, 0xffe7a3]);
  },
};

/** Golden chains reel it in; then a little birdcage. */
const cageSeal: Seal = {
  pull(g, from, to, ms, effects) {
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    const links = clamp(Math.round(length / 13), 4, 60);
    for (let i = 0; i < links; i++) {
      const f = (i + 0.5) / links;
      const p = along(from, to, f, Math.sin(f * Math.PI) * 18 + Math.sin(f * 12 - ms / 80) * 3);
      const q = along(from, to, Math.min(1, f + 0.02), Math.sin(f * Math.PI) * 18);
      const a = Math.atan2(q.y - p.y, q.x - p.x);
      const wide = i % 2 ? 3 : 6;
      const points: number[] = [];
      for (let k = 0; k < 10; k++) {
        const t = (k / 10) * TAU;
        const x = Math.cos(t) * 9;
        const y = Math.sin(t) * wide * 0.8;
        points.push(p.x + x * Math.cos(a) - y * Math.sin(a), p.y + x * Math.sin(a) + y * Math.cos(a));
      }
      g.poly(points).stroke({ width: 3.6, color: GOLD_DARK }).poly(points).stroke({ width: 1.6, color: 0xffe7a3 });
    }
    runeRing(g, from, 26, ms / 220, GOLD);
    g.circle(from.x, from.y, 9).fill({ color: 0xffe7a3, alpha: 0.45 });
    if (Math.random() < 0.35) effects.sparkles(from, 1, 22, [0xffffff, 0xffe7a3]);
  },
  hold(g, at, ms, effects) {
    const swing = Math.sin(ms / 380) * 0.12;
    const spot = (x: number, y: number): [number, number] => {
      const dy = y + 30;
      return [
        at.x + x * Math.cos(swing) - dy * Math.sin(swing),
        at.y - 30 + x * Math.sin(swing) + dy * Math.cos(swing),
      ];
    };
    const bar = (draw: () => void): void => {
      draw();
      g.stroke({ width: 4.4, color: GOLD_DARK, cap: "round" });
      draw();
      g.stroke({ width: 2, color: 0xffe7a3, cap: "round" });
    };
    g.circle(at.x, at.y, 30).fill({ color: 0xffe7a3, alpha: 0.12 });
    bar(() => g.circle(...spot(0, -34), 5));
    for (const x of [-21, -10.5, 0, 10.5, 21])
      bar(() =>
        g
          .moveTo(...spot(x, 22))
          .lineTo(...spot(x, -6))
          .quadraticCurveTo(...spot(x, -26), ...spot(0, -28)),
      );
    bar(() => g.moveTo(...spot(-21, -6)).quadraticCurveTo(...spot(0, -11), ...spot(21, -6)));
    g.poly([...spot(-26, 21), ...spot(26, 21), ...spot(22, 30), ...spot(-22, 30)])
      .fill(GOLD)
      .stroke(LINE);
    g.circle(...spot(0, 25.5), 3.6)
      .fill(0xd8344a)
      .stroke({ width: 1, color: 0x8c1d2c });
    if (Math.random() < 0.07) effects.sparkles(at, 1, 30, [0xffffff, 0xffe7a3]);
  },
  burst(effects, at) {
    for (let i = 0; i < 9; i++) {
      const bar = new Graphics()
        .roundRect(-2.4, -13, 4.8, 26, 2.4)
        .fill(0xffe7a3)
        .stroke({ width: 1.4, color: GOLD_DARK });
      const a = (i / 9) * TAU;
      effects.thing(bar, at, {
        vx: Math.cos(a) * randomBetween(0.12, 0.28),
        vy: Math.sin(a) * randomBetween(0.12, 0.28) - 0.12,
        gravity: 0.0015,
        spin: randomBetween(-0.02, 0.02),
        bounce: 0.4,
        lifeMs: 1100,
        front: true,
      });
    }
    effects.ring(at, GOLD, 58, 380, 3);
    effects.sparkles(at, 12, 30, [0xffffff, 0xffe7a3]);
  },
};

/** One loose page, drawn around its middle. */
function page(g: Graphics, at: Point, angle: number, size: number): void {
  const spot = (x: number, y: number): [number, number] => [
    at.x + x * Math.cos(angle) - y * Math.sin(angle),
    at.y + x * Math.sin(angle) + y * Math.cos(angle),
  ];
  g.poly([
    ...spot(-size, -size * 1.3),
    ...spot(size, -size * 1.3),
    ...spot(size, size * 1.3),
    ...spot(-size, size * 1.3),
  ])
    .fill(0xfff6dc)
    .stroke({ width: 1.2, color: 0x8a7650, join: "round" });
  for (const y of [-0.6, 0, 0.6])
    g.moveTo(...spot(-size * 0.6, y * size))
      .lineTo(...spot(size * 0.6, y * size))
      .stroke({ width: 1, color: 0x8a7650, alpha: 0.8 });
}

/** Loose pages swarm it; then it's filed in her grimoire. */
const bookSeal: Seal = {
  pull(g, from, to, ms, effects) {
    for (let i = 0; i < 12; i++) {
      const f = (i / 12 + ms / 900) % 1;
      const p = along(to, from, f, Math.sin(f * TAU * 2 + i) * 26 * Math.sin(f * Math.PI));
      page(g, p, Math.sin(ms / 120 + i * 2) * 0.9, 5);
    }
    for (let i = 0; i < 6; i++) {
      const a = ms / 160 + (i / 6) * TAU;
      page(g, { x: from.x + Math.cos(a) * 25, y: from.y + Math.sin(a) * 25 }, a + Math.PI / 2, 5.5);
    }
    g.circle(from.x, from.y, 16).fill({ color: ICE, alpha: 0.28 });
    if (Math.random() < 0.35) effects.sparkles(from, 1, 28, [0xffffff, ICE]);
  },
  hold(g, at, ms, effects) {
    const y = at.y + Math.sin(ms / 340) * 2;
    g.circle(at.x, y, 34).fill({ color: ICE, alpha: 0.14 });
    runeRing(g, { x: at.x, y: y + 18 }, 32, ms / 500, VIOLET, 0.3);
    // The cover, and two curved pages.
    g.poly([at.x - 33, y - 13, at.x, y - 8, at.x + 33, y - 13, at.x + 33, y + 15, at.x, y + 20, at.x - 33, y + 15])
      .fill(0x5a3f9e)
      .stroke(LINE);
    for (const side of [-1, 1])
      g.moveTo(at.x, y - 9)
        .quadraticCurveTo(at.x + side * 14, y - 20, at.x + side * 30, y - 15)
        .lineTo(at.x + side * 30, y + 10)
        .quadraticCurveTo(at.x + side * 14, y + 6, at.x, y + 15)
        .closePath()
        .fill(0xfff6dc)
        .stroke({ width: 1.6, color: 0x8a7650, join: "round" });
    for (const row of [-8, -3, 2])
      g.moveTo(at.x - 25, y + row)
        .quadraticCurveTo(at.x - 14, y + row - 4, at.x - 5, y + row + 1)
        .stroke({ width: 1.2, color: 0x8a7650, alpha: 0.75 });
    g.poly([at.x - 2, y + 13, at.x + 3, y + 13, at.x + 4, y + 30, at.x + 0.5, y + 26, at.x - 3, y + 30]).fill(0xd8344a);
    // The cursor, stuck on the right-hand page, under a seal that won't stop turning.
    runeRing(g, { x: at.x + 15, y: y - 2 }, 11, -ms / 300, DEEP);
    pointer(g, at.x + 14, y - 2);
    // A page turns by itself now and then.
    const turn = (ms % 2600) / 500;
    if (turn < 1) {
      const a = Math.PI * turn;
      const x = at.x + Math.cos(a) * 28;
      g.moveTo(at.x, y - 9)
        .quadraticCurveTo(at.x + Math.cos(a) * 14, y - 22 - Math.sin(a) * 12, x, y - 15 - Math.sin(a) * 10)
        .lineTo(x, y + 10 - Math.sin(a) * 8)
        .quadraticCurveTo(at.x + Math.cos(a) * 14, y + 6, at.x, y + 15)
        .closePath()
        .fill(0xfffdf2)
        .stroke({ width: 1.4, color: 0x8a7650, join: "round" });
    }
    if (Math.random() < 0.06) effects.sparkles(at, 1, 30, [0xffffff, VIOLET]);
  },
  burst(effects, at) {
    for (let i = 0; i < 14; i++) {
      const sheet = new Graphics();
      page(sheet, { x: 0, y: 0 }, 0, randomBetween(4, 6));
      const a = (i / 14) * TAU;
      effects.thing(sheet, at, {
        vx: Math.cos(a) * randomBetween(0.1, 0.3),
        vy: Math.sin(a) * randomBetween(0.1, 0.3) - 0.14,
        gravity: 0.0006,
        drag: 0.997,
        spin: randomBetween(-0.012, 0.012),
        lifeMs: 1200,
        front: true,
      });
    }
    effects.ring(at, ICE, 60, 380, 3);
    effects.sparkles(at, 12, 30, [0xffffff, ICE]);
  },
};

export const SEALS: readonly Seal[] = [orbSeal, cageSeal, bookSeal];

/** One to catch the cursor with, other than the last one. */
export const nextSeal = (last?: Seal): Seal => pick(SEALS.filter((seal) => seal !== last));
