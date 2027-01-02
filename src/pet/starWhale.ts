/**
 * The star whale: a calf made of night sky that Lumi calls down. It swims
 * around her for a few minutes, plays with her now and then, and goes home.
 */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp, pick, randomBetween } from "../shared/math";
import type { Effects } from "./Effects";
import type { PetHandle } from "./hobbies";
import { easeIn, easeOut, part, TAU } from "./showKit";
import { sounds } from "./sounds";
import { castCircle } from "./spellCircle";

const HIDE = 0x3b4a8f;
const BELLY = 0xbfd2ff;
const INK = 0x1c2147;
const LINE = { width: 2.4, color: INK, join: "round", cap: "round" } as const;

export type WhaleFace = "open" | "happy" | "closed";

/** Seen from the side, facing right, with its middle at (0, 0). */
export class StarWhale extends Container {
  private readonly tail = new Container();
  private readonly fin = new Graphics();
  private readonly eyes: Record<WhaleFace, Graphics>;
  private readonly freckles = new Graphics();

  constructor() {
    super();
    const halo = new Graphics()
      .ellipse(0, 0, 52, 36)
      .fill({ color: 0x9fc4ff, alpha: 0.1 })
      .ellipse(0, 0, 40, 27)
      .fill({ color: 0x9fc4ff, alpha: 0.12 });
    const fluke = new Graphics()
      .moveTo(4, -5)
      .bezierCurveTo(-8, -6, -12, -12, -14, -18)
      .bezierCurveTo(-24, -20, -30, -14, -28, -6)
      .quadraticCurveTo(-22, -5, -18, 0)
      .quadraticCurveTo(-22, 5, -28, 6)
      .bezierCurveTo(-30, 14, -24, 20, -14, 18)
      .bezierCurveTo(-12, 12, -8, 6, 4, 5)
      .closePath()
      .fill(HIDE)
      .stroke(LINE);
    this.tail.addChild(fluke);
    this.tail.position.set(-27, 1);
    const body = new Graphics()
      .moveTo(-30, -6)
      .bezierCurveTo(-18, -26, 14, -30, 28, -17)
      .bezierCurveTo(40, -6, 39, 12, 26, 18)
      .bezierCurveTo(6, 27, -18, 18, -30, 6)
      .closePath()
      .fill(HIDE)
      .moveTo(37, 5)
      .bezierCurveTo(36, 14, 20, 23, 2, 22)
      .bezierCurveTo(-12, 21, -24, 13, -29, 7)
      .bezierCurveTo(-10, 12, 12, 3, 37, 5)
      .fill(BELLY)
      // The grooves of its throat.
      .moveTo(30, 11)
      .quadraticCurveTo(14, 16, -8, 14)
      .moveTo(23, 16)
      .quadraticCurveTo(10, 19, -4, 18)
      .stroke({ width: 1.4, color: 0x8aa4e0, cap: "round" })
      .moveTo(-30, -6)
      .bezierCurveTo(-18, -26, 14, -30, 28, -17)
      .bezierCurveTo(40, -6, 39, 12, 26, 18)
      .bezierCurveTo(6, 27, -18, 18, -30, 6)
      .closePath()
      .stroke(LINE)
      // Light along its back.
      .moveTo(-14, -18)
      .quadraticCurveTo(4, -26, 20, -18)
      .stroke({ width: 3, color: 0x7d93e0, alpha: 0.8, cap: "round" })
      // A blowhole and a shy smile.
      .ellipse(10, -23.5, 3.4, 1.4)
      .fill(INK)
      .moveTo(30, 3)
      .quadraticCurveTo(34, 6.5, 37.4, 3)
      .stroke({ width: 1.8, color: INK, cap: "round" })
      .ellipse(20, 3.5, 4.4, 2.6)
      .fill({ color: 0xff9fc4, alpha: 0.75 });
    const open = new Graphics()
      .circle(25, -5, 5.6)
      .fill(0xffffff)
      .circle(26, -4.6, 4.2)
      .fill(INK)
      .circle(24.4, -6.6, 1.9)
      .circle(27.8, -3, 0.9)
      .fill(0xffffff);
    const happy = new Graphics()
      .moveTo(20.5, -3.5)
      .quadraticCurveTo(25.5, -11, 30.5, -3.5)
      .stroke({ width: 2.4, color: INK, cap: "round" });
    const closed = new Graphics()
      .moveTo(20.5, -6)
      .quadraticCurveTo(25.5, -1, 30.5, -6)
      .stroke({ width: 2.2, color: INK, cap: "round" });
    this.eyes = { open, happy, closed };
    this.fin
      .moveTo(0, 0)
      .bezierCurveTo(8, 3, 2, 17, -12, 19)
      .bezierCurveTo(-11, 10, -8, 3, 0, 0)
      .fill(0x33417f)
      .stroke(LINE);
    this.fin.position.set(8, 9);
    // The crown star on its forehead, that says where it's from.
    const mark = new Graphics().star(9, -12, 4, 6, 1.9).fill(0xffe27a);
    this.addChild(halo, this.tail, body, this.freckles, mark, open, happy, closed, this.fin);
    this.animate(0, "open");
  }

  animate(ms: number, face: WhaleFace): void {
    this.tail.rotation = Math.sin(ms / 240) * 0.28;
    this.fin.rotation = Math.sin(ms / 190) * 0.35 + 0.15;
    const blink = face === "open" && ms % 3800 < 130;
    for (const kind of ["open", "happy", "closed"] as const)
      this.eyes[kind].visible = kind === (blink ? "closed" : face);
    // Stars twinkle on its back, each in its own time.
    this.freckles.clear();
    [
      [-19, -8],
      [-9, -14],
      [-3, -4],
      [-22, 2],
      [2, -17],
      [15, -15],
      [-12, 3],
    ].forEach(([x, y], i) => {
      const k = 0.5 + 0.5 * Math.sin(ms / 260 + i * 2.3);
      this.freckles.star(x, y, 4, 1.4 + k * 2.2, 0.6).fill({ color: 0xffffff, alpha: 0.5 + k * 0.5 });
    });
  }
}

const MINUTE = 60_000;

type Game = "ball" | "spout" | "loop" | "peekaboo" | "boop" | "nap";

const GAME_MS: Record<Game, number> = {
  ball: 7000,
  spout: 4200,
  loop: 2600,
  peekaboo: 5200,
  boop: 4200,
  nap: 14_000,
};

/** The whale while it's down here. */
export interface Visit {
  readonly view: StarWhale;
  /** In the middle of a game with her: she stays put for it. */
  readonly playing: boolean;
  /** Takes it by the fins: it goes where `place` says until given back (null). */
  lead(place: ((deltaMs: number) => Point) | null): void;
  /** Starts a game right away. */
  play(game: Game): void;
  leave(): void;
}

/** The whale that is down right now. There is only one calf. */
const visiting = new WeakMap<Effects, Visit>();

/** The visit going on, if there is one. */
export const whaleAround = (effects: Effects): Visit | undefined => visiting.get(effects);

/** Lets the whale out at `from`, to swim around the pet for four to six minutes. */
export function callWhale(pet: PetHandle, from: Point): Visit {
  visiting.get(pet.effects)?.leave();
  const owner = pet.character.id;
  const view = new StarWhale();
  const s = pet.scale;
  /** It's a calf, but still a whale. */
  const size = s * 1.4;
  let clock = 0;
  let stay = randomBetween(4, 6) * MINUTE;
  let nextGame = randomBetween(9_000, 18_000);
  let game: { kind: Game; ms: number; step: number; ball?: Graphics; dir: number } | null = null;
  let led: ((deltaMs: number) => Point) | null = null;
  let turn: number = from.x > pet.x ? -1 : 1;
  /** Which side of her it likes, and it changes its mind now and then. */
  let side = from.x > pet.x ? 1 : -1;
  let sideMs = 12_000;
  let leaving: { ms: number; from: Point; to: Point } | null = null;
  let gone = false;

  // Not headTop(), which scatters: the whale needs one spot to rest on.
  const head = (): Point => pet.toGlobal({ x: 0, y: -pet.character.height });
  const home = (): Point => ({
    x: pet.x + side * 138 * s + Math.sin(clock / 1900) * 18 * s,
    y: pet.ground - 136 * s + Math.sin(clock / 620) * 9 * s,
  });
  const dropBall = (): void => {
    if (!game?.ball) return;
    pet.effects.sparkles(game.ball.position, 8, 18, [0xffffff, 0xffe27a]);
    pet.effects.remove(game.ball);
    game.ball = undefined;
  };
  const endGame = (): void => {
    dropBall();
    game = null;
    view.rotation = 0;
    view.alpha = 1;
    nextGame = randomBetween(18_000, 40_000);
  };

  /** Where the game takes the whale this frame, and what happens along the way. */
  const frame = (deltaMs: number): Point => {
    const now = game!;
    now.ms += deltaMs;
    const t = Math.min(1, now.ms / GAME_MS[now.kind]);
    /** True once, the first frame at or past `at`. */
    const once = (step: number, at: number): boolean => {
      if (now.step >= step || t < at) return false;
      now.step = step;
      return true;
    };
    switch (now.kind) {
      case "ball": {
        // It bats a ball of light to her, she sends it back.
        const wand = pet.toGlobal(pet.character.wand ?? { x: 0, y: -pet.character.height });
        const spot = { x: pet.x + side * 150 * s, y: pet.ground - 140 * s };
        if (once(1, 0)) {
          now.ball = new Graphics()
            .circle(0, 0, 17 * s)
            .fill({ color: 0xffe27a, alpha: 0.28 })
            .circle(0, 0, 10 * s)
            .fill(0xffe27a)
            .stroke({ width: 2, color: 0xc48a26 })
            .star(0, 0, 4, 7 * s, 2 * s)
            .fill(0xffffff);
          pet.effects.thing(now.ball, spot, { lifeMs: 60_000, fade: "none", front: true });
          pet.say(pick(["Catch? Fine. One round.", "Oh, you want to play."]), 2200);
        }
        const rally = (t * 5) % 1;
        const back = Math.floor(t * 5) % 2 === 1;
        const [a, b] = back ? [wand, spot] : [spot, wand];
        now.ball?.position.set(
          a.x + (b.x - a.x) * rally,
          a.y + (b.y - a.y) * rally - Math.sin(rally * Math.PI) * 80 * s,
        );
        if (now.ball) now.ball.rotation += deltaMs * 0.01;
        const hit = Math.floor(t * 5);
        if (hit > now.step - 1 && hit < 5) {
          now.step = hit + 1;
          pet.effects.ring(a, 0xffffff, 26 * s, 260, 2);
          pet.react({ eyes: "happy", mouth: "laugh", brows: "none" }, 900);
          sounds.play("pop");
        }
        if (t >= 1) dropBall();
        return { x: spot.x + side * 30 * s, y: spot.y + (back ? 0 : -Math.sin(rally * Math.PI) * 18 * s) };
      }
      case "spout": {
        const over = { x: head().x + side * 6 * s, y: head().y - 46 * s };
        if (t > 0.35 && t < 0.72) {
          if (once(1, 0.35)) {
            pet.react({ eyes: "squeeze", mouth: "wavy", brows: "worried" }, 1600);
            sounds.play("splash");
          }
          for (let i = 0; i < 2; i++) {
            const drop = new Graphics()
              .star(0, 0, 4, randomBetween(3, 6) * s, 1.4 * s)
              .fill(pick([0xffffff, 0x9fd8ff, 0xffe27a]));
            pet.effects.thing(
              drop,
              { x: view.x + 10 * turn * s, y: view.y - 24 * s },
              {
                vx: randomBetween(-0.09, 0.09),
                vy: randomBetween(-0.28, -0.14),
                gravity: 0.0011,
                spin: 0.01,
                lifeMs: 750,
                front: true,
              },
            );
          }
        }
        if (once(2, 0.75)) {
          pet.react({ eyes: "half", mouth: "pout", brows: "none", blush: true }, 1800);
          pet.say(pick(["...Thank you. I was very dry.", "Star water. It's going to be in my hair for a week."]), 2800);
        }
        return over;
      }
      case "loop": {
        if (once(1, 0)) sounds.play("whoosh");
        if (once(2, 0.7)) pet.react({ eyes: "sparkle", mouth: "grin", brows: "raised" }, 1500);
        if (Math.random() < 0.6) pet.effects.sparkles(view.position, 1, 12 * s, [0xffffff, 0x9fc4ff, 0xffe27a]);
        const a = t * TAU + (side > 0 ? 0 : Math.PI);
        view.rotation = -turn * Math.sin(t * Math.PI) * 0.9;
        return {
          x: pet.x + Math.cos(a) * 118 * s,
          y: pet.ground - 100 * s + Math.sin(a) * 92 * s,
        };
      }
      case "peekaboo": {
        // It winks out of sight behind her and pops out where she isn't looking.
        const hiding = { x: pet.x, y: pet.ground - 70 * s };
        const unseen = t < 0.4 || (t >= 0.55 && t < 0.72);
        view.alpha = unseen ? Math.max(0, view.alpha - deltaMs / 200) : Math.min(1, view.alpha + deltaMs / 90);
        const out = (where: number): Point => ({ x: pet.x + where * 112 * s, y: pet.ground - 76 * s });
        if (once(1, 0)) pet.say(pick(["Where did it go?", "Hm. A very quiet whale."]), 2000);
        if (t < 0.4) return hiding;
        if (t < 0.55) return out(-side);
        if (t < 0.72) return hiding;
        if (once(2, 0.75)) {
          pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, 900);
          pet.effects.emote({ x: view.x, y: view.y - 36 * s }, "!", 0x5a7fd8);
          sounds.play("pop");
        }
        if (once(3, 0.92)) pet.react({ eyes: "happy", mouth: "laugh", brows: "none", blush: true }, 1600);
        return out(side);
      }
      case "boop": {
        const cursor = pet.cursor;
        if (!cursor) {
          now.ms = GAME_MS.boop;
          return home();
        }
        if (once(1, 0)) {
          // It picks a side once: following its own nose would make it dither.
          now.dir = cursor.x >= view.x ? 1 : -1;
          pet.say(pick(["Leave their arrow alone.", "Gently. It's not food."]), 2400);
        }
        const close = { x: cursor.x - now.dir * 56 * s, y: cursor.y + 4 * s };
        if (once(2, 0.6)) {
          pet.pushCursor(now.dir * 46, -18);
          pet.effects.ring(cursor, 0x9fc4ff, 30 * s, 320, 2);
          for (let i = 0; i < 3; i++) pet.effects.heart({ x: cursor.x, y: cursor.y - 10 });
          sounds.play("boing");
        }
        return t < 0.8 ? close : home();
      }
      case "nap": {
        const on = { x: head().x + 4 * s, y: head().y - 22 * s };
        if (once(1, 0.08)) {
          now.dir = side;
          pet.react({ eyes: "half", mouth: "flat", brows: "raised" }, 2200);
          pet.say(pick(["That is my head.", "Comfortable up there?"]), 2400);
        }
        if (t > 0.15 && t < 0.9 && Math.random() < deltaMs / 900)
          pet.effects.snore({ x: view.x + turn * 26 * s, y: view.y - 20 * s }, 12 * s);
        if (once(2, 0.5)) pet.react({ eyes: "closed", mouth: "smile", brows: "none", blush: true }, 4000);
        return on;
      }
    }
  };

  const visit: Visit = {
    view,
    get playing() {
      return game !== null;
    },
    lead: (place) => {
      if (place && game) endGame();
      led = place;
    },
    play: (kind) => {
      if (game) endGame();
      game = { kind, ms: 0, step: 0, dir: 1 };
    },
    leave: () => {
      if (gone) return;
      gone = true;
      dropBall();
      pet.effects.sparkles(view.position, 14, 34 * s, [0xffffff, 0x9fc4ff, 0xffe27a]);
      pet.effects.remove(view);
      visiting.delete(pet.effects);
    },
  };
  visiting.set(pet.effects, visit);

  view.scale.set(0.01);
  // Not in front: it swims behind her, so it never covers what she says.
  pet.effects.thing(view, from, {
    lifeMs: 1000,
    fade: "none",
    tick: (p, deltaMs) => {
      if (gone) return;
      if (pet.character.id !== owner) return visit.leave();
      // It stays for as long as this keeps being renewed.
      p.lifeMs = 1000;
      view.visible = pet.front.visible;
      if (!view.visible) return;
      clock += deltaMs;
      stay -= deltaMs;
      const born = easeOut(part(clock, 0, 900));

      if (leaving) {
        // Up and into the night.
        leaving.ms += deltaMs;
        const t = Math.min(1, leaving.ms / 2200);
        view.position.set(
          leaving.from.x + (leaving.to.x - leaving.from.x) * easeIn(t),
          leaving.from.y + (leaving.to.y - leaving.from.y) * easeIn(t),
        );
        view.scale.set(turn * size * (1 - easeIn(t) * 0.9), size * (1 - easeIn(t) * 0.9));
        view.rotation = -turn * 0.5 * t;
        view.animate(clock, "happy");
        if (Math.random() < 0.6) pet.effects.sparkles(view.position, 1, 14 * s, [0xffffff, 0x9fc4ff]);
        if (t >= 1) visit.leave();
        return;
      }

      sideMs -= deltaMs;
      if (sideMs <= 0 && !game) {
        sideMs = randomBetween(9000, 20_000);
        if (Math.random() < 0.5) side = -side;
      }
      if (!led && !game && pet.free) {
        if (stay <= 0) {
          leaving = { ms: 0, from: { x: view.x, y: view.y }, to: { x: view.x + turn * 90 * s, y: view.y - 360 * s } };
          castCircle(pet, leaving.to, 56 * s, 0x9fc4ff, 2800, { flatten: 0.4, spin: 0.002 });
          pet.say(pick(["Off home. Say hi to the moon.", "Safe travels, little one."]), 2600);
          pet.react({ eyes: "happy", mouth: "smile", brows: "none" }, 2000);
          sounds.play("chime");
          return;
        }
        nextGame -= deltaMs;
        if (nextGame <= 0) {
          const games: Game[] = ["ball", "spout", "loop", "peekaboo", "nap"];
          if (pet.cursor) games.push("boop");
          visit.play(pick(games));
        }
      } else if (game && !led && !pet.free && game.kind !== "loop") {
        // She got busy: the game can wait.
        endGame();
      }

      let goal = home();
      let pull = 420;
      if (led) {
        goal = led(deltaMs);
        pull = 0;
      } else if (game) {
        goal = frame(deltaMs);
        pull = game?.kind === "loop" ? 60 : 180;
        if (game && game.ms >= GAME_MS[game.kind]) endGame();
      }
      // With her at the edge of the screen, it stays where it can be seen.
      if (!led) goal = { x: onScreen(pet, goal, 60 * s).x, y: goal.y };
      const ease = pull ? 1 - Math.exp(-deltaMs / pull) : 1;
      const was = view.x;
      view.position.set(view.x + (goal.x - view.x) * ease, view.y + (goal.y - view.y) * ease);
      // It looks where it swims; barely moving, it looks at her.
      const moved = view.x - was;
      const looks =
        game?.kind === "boop" || game?.kind === "nap"
          ? game.dir
          : Math.abs(moved) > 0.4
            ? Math.sign(moved)
            : pet.x >= view.x
              ? 1
              : -1;
      turn += (looks - turn) * (1 - Math.exp(-deltaMs / 90));
      const grown = size * Math.max(0.01, born);
      view.scale.set(grown * (Math.abs(turn) < 0.15 ? 0.15 * looks : turn), grown);
      if (!game || game.kind !== "loop") view.rotation *= Math.pow(0.99, deltaMs);
      view.animate(clock, game?.kind === "nap" ? "closed" : game && game.kind !== "peekaboo" ? "happy" : "open");
      if (Math.random() < deltaMs / 260)
        pet.effects.sparkles({ x: view.x - turn * 44 * s, y: view.y }, 1, 10 * s, [0xffffff, 0x9fc4ff, 0xffe27a]);
    },
  });
  return visit;
}

/** For the rare frame without room: keeps a point on the screen it's on. */
export function onScreen(pet: PetHandle, at: Point, margin: number): Point {
  const area = pet.screens.areaAt(pet.x);
  return {
    x: clamp(at.x, area.x + margin, area.x + area.width - margin),
    y: clamp(at.y, area.y + margin, area.y + area.height - margin),
  };
}
