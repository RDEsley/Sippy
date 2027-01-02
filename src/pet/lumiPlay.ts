/**
 * Lumi's sub hobbies: small games she plays with spells nobody needs, every
 * now and then, for no reason at all.
 */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp, pick, randomBetween } from "../shared/math";
import { Face } from "./Face";
import { ease, every, NEUTRAL_POSE, Sequence, type Activity, type PetHandle, type Step } from "./hobbies";
import { drawLumi } from "./lumiBody";
import { easeIn, easeOut, overshoot, part, Props, stageFor, TAU, type Stage } from "./showKit";
import { sounds } from "./sounds";
import { castCircle } from "./spellCircle";
import { callWhale, onScreen, whaleAround, type Visit } from "./starWhale";

const INK = 0x2a2440;
const GOLD = 0xf6c452;
const VIOLET = 0xb48cff;
const ICE = 0xbfdcff;
const LINE = { width: 2.6, color: INK, join: "round", cap: "round" } as const;

/** What every game needs: the screen, its props, and which side has more room. */
function setUp(pet: PetHandle): { stage: Stage; props: Props; side: 1 | -1; s: number; end: () => void } {
  const stage = stageFor(pet);
  const props = new Props(pet);
  const side: 1 | -1 = pet.x < stage.middle ? 1 : -1;
  return {
    stage,
    props,
    side,
    s: pet.scale,
    end: () => {
      props.clear();
      Object.assign(pet.pose, NEUTRAL_POSE);
    },
  };
}

const staffTip = (pet: PetHandle): Point => pet.toGlobal(pet.character.wand ?? { x: 0, y: -pet.character.height });

// --- Star whale ---------------------------------------------------------------------

/** She calls a calf down from the night sky, takes it for a ride, and lets it stay. */
export function starWhale(pet: PetHandle): Activity {
  const { side, s, end } = setUp(pet);
  let visit: Visit | undefined = whaleAround(pet.effects);
  const back = !!visit;
  const home = pet.x;
  const far = onScreen(pet, { x: home + side * 420 * s, y: pet.ground }, 130 * s).x;
  const portal = onScreen(pet, { x: home + side * 160 * s, y: pet.ground - 260 * s }, 90 * s);
  let clock = 0;
  let altitude = 0;
  /** Where the whale swims while she's on its back. */
  /** 0: where it was when she called it over, 1: under her. */
  let near = 0;
  let from: Point = portal;
  const seat = (): Point => {
    const to = { x: pet.x, y: pet.ground - Math.max(altitude, 34 * s) + 23 * s };
    return {
      x: from.x + (to.x - from.x) * near,
      y: from.y + (to.y - from.y) * near - Math.sin(near * Math.PI) * 60 * s,
    };
  };

  return new Sequence(
    [
      {
        ms: back ? 1200 : 2600,
        enter: () => {
          pet.react({ eyes: "closed", mouth: "smile", brows: "focused" }, back ? 900 : 1800);
          if (back) pet.say("One more lap?", 1600);
          else {
            pet.say(pick(["Come down, little one.", "A spell to call a star whale. Useless. Wonderful."]), 2600);
            castCircle(pet, portal, 70 * s, 0x9fc4ff, 3200, { flatten: 0.42, spin: 0.002 });
            castCircle(pet, portal, 44 * s, 0xffe7a3, 3200, { flatten: 0.42, spin: -0.003 });
            sounds.play("gather");
          }
        },
        tick: () => {
          if (!back && Math.random() < 0.5) pet.effects.charge(portal, 100 * s, [0xffffff, 0x9fc4ff, 0xffe27a]);
        },
      },
      {
        // Out it comes, and over to her.
        ms: 2800,
        enter: () => {
          if (!visit) {
            visit = callWhale(pet, portal);
            pet.effects.ring(portal, 0xffffff, 110 * s, 520, 4);
            sounds.play("splash");
            sounds.play("sparkle");
          }
          pet.react({ eyes: "sparkle", mouth: "grin", brows: "raised", blush: true }, 2600);
          from = { x: visit.view.x, y: visit.view.y };
          visit.lead(seat);
        },
        tick: (t) => {
          pet.pose.hover = 0;
          altitude = 0;
          near = ease(t);
          if (t > 0.6) pet.pose.scaleX = side;
        },
      },
      {
        // All aboard.
        ms: 900,
        enter: () => {
          pet.say("Hold still. I'm very light.", 1800);
          sounds.play("boing");
        },
        tick: (t) => {
          altitude = 58 * s * ease(t);
          pet.pose.hover = altitude + Math.sin(t * Math.PI) * 40 * s;
          pet.pose.sit = ease(t);
        },
      },
      {
        ms: 7000,
        enter: () => {
          pet.react({ eyes: "happy", mouth: "laugh", brows: "none" }, 6800);
          pet.say(pick(["Faster. Just a little.", "This is why I learn useless spells."]), 2600);
          sounds.play("whoosh");
        },
        tick: (t, deltaMs) => {
          clock += deltaMs;
          // Out to one side and up high, and all the way back.
          const across = Math.sin(t * Math.PI);
          pet.setX(home + (far - home) * across);
          altitude = (58 + Math.sin(t * Math.PI) * 190 + Math.sin(clock / 240) * 12) * s;
          pet.pose.hover = altitude;
          pet.pose.sit = 1;
          pet.pose.scaleX = t < 0.5 ? side : -side;
          pet.pose.lean = pet.pose.scaleX * Math.cos(t * TAU) * 0.12;
          if (Math.random() < 0.5)
            pet.effects.sparkles(
              { x: pet.x - pet.pose.scaleX * 60 * s, y: seat().y },
              1,
              14 * s,
              [0xffffff, 0x9fc4ff, 0xffe27a],
            );
        },
      },
      {
        ms: 1000,
        enter: () => {
          // It swims off to her side while she hops down.
          visit?.lead(null);
          pet.react({ eyes: "happy", mouth: "smile", brows: "none", blush: true }, 2600);
        },
        tick: (t) => {
          altitude = 58 * s * (1 - ease(t));
          pet.pose.hover = altitude + Math.sin(t * Math.PI) * 30 * s;
          pet.pose.sit = 1 - ease(t);
          pet.pose.lean = 0;
        },
      },
      {
        ms: 2000,
        enter: () => {
          Object.assign(pet.pose, NEUTRAL_POSE);
          pet.setX(home);
          pet.say("Stay a while. I have nothing to do either.", 2600);
        },
      },
    ],
    () => {
      visit?.lead(null);
      end();
    },
  );
}

// --- Moon swing ---------------------------------------------------------------------

/** The moon, borrowed, lying like a boat: she sits in the middle, at (0, 0). */
function moonSeat(r: number): Graphics {
  return (
    new Graphics()
      .moveTo(-r, -r * 0.46)
      .bezierCurveTo(-r * 0.85, r * 0.62, r * 0.85, r * 0.62, r, -r * 0.46)
      .bezierCurveTo(r * 0.55, r * 0.14, -r * 0.55, r * 0.14, -r, -r * 0.46)
      .fill(0xffe9a3)
      .stroke(LINE)
      .circle(-r * 0.45, r * 0.18, r * 0.07)
      .circle(r * 0.52, r * 0.1, r * 0.05)
      .circle(r * 0.18, r * 0.24, r * 0.035)
      .fill({ color: 0xf2d273, alpha: 0.9 })
      // It doesn't mind: it's asleep.
      .moveTo(-r * 0.74, -r * 0.08)
      .quadraticCurveTo(-r * 0.67, -r * 0.01, -r * 0.6, -r * 0.06)
      .stroke({ width: 2, color: 0x8a6a2a, cap: "round" })
  );
}

export function moonSwing(pet: PetHandle): Activity {
  const { stage, props, side, s, end } = setUp(pet);
  const r = 66 * s;
  const length = 300 * s;
  const x = clamp(pet.x, stage.left + 220 * s, stage.right - 220 * s);
  const pivot: Point = { x, y: pet.ground - 62 * s - length };
  const moon = moonSeat(r);
  const strings = new Graphics();
  let angle = 0;
  /** 0: up in the sky, 1: hanging at swing height. */
  let down = 0;
  let clock = 0;
  const seat = (): Point => {
    const reach = length * (0.2 + 0.8 * down);
    return { x: pivot.x + Math.sin(angle) * reach, y: pivot.y + Math.cos(angle) * reach };
  };
  const hang = (deltaMs: number): void => {
    clock += deltaMs;
    const at = seat();
    moon.position.copyFrom(at);
    moon.rotation = -angle;
    moon.alpha = strings.alpha = down;
    strings.clear();
    // A string to each tip of the moon, which tilts as it swings.
    for (const way of [-1, 1]) {
      const tip = {
        x: at.x + way * r * Math.cos(angle) - 0.46 * r * Math.sin(angle),
        y: at.y - way * r * Math.sin(angle) - 0.46 * r * Math.cos(angle),
      };
      strings.moveTo(pivot.x, pivot.y).lineTo(tip.x, tip.y).stroke({ width: 1.6, color: 0xdfe8ff, alpha: 0.85 });
      for (let i = 1; i <= 4; i++) {
        const t = i / 4.6;
        const twinkle = 0.6 + 0.4 * Math.sin(clock / 220 + i * 2 + way);
        strings
          .star(pivot.x + (tip.x - pivot.x) * t, pivot.y + (tip.y - pivot.y) * t, 4, 7 * s * twinkle, 2 * s)
          .fill(0xffffff);
      }
    }
    strings.star(pivot.x, pivot.y, 5, 12 * s, 6 * s).fill(0xffe27a);
  };
  /** Puts her on the seat, feet just inside the moon. */
  const ride = (): void => {
    const at = seat();
    pet.setX(at.x);
    pet.pose.hover = pet.ground - at.y - 4 * s;
    pet.pose.lean = -angle * 0.7;
    pet.pose.sit = 1;
  };
  let from = pet.x;

  return new Sequence(
    [
      {
        ms: 2200,
        enter: () => {
          from = pet.x;
          props.add(strings, { x: 0, y: 0 });
          props.add(moon, pivot, { front: true });
          pet.react({ eyes: "normal", mouth: "smile", brows: "raised" }, 2200);
          pet.say(pick(["I'm borrowing the moon. It won't mind.", "A spell to lower the moon. For sitting."]), 2600);
          sounds.play("chime");
        },
        tick: (t, deltaMs) => {
          down = easeOut(t);
          hang(deltaMs);
        },
      },
      {
        ms: 900,
        tick: (t, deltaMs) => {
          down = 1;
          hang(deltaMs);
          const at = seat();
          const k = ease(t);
          pet.setX(from + (at.x - from) * k);
          pet.pose.hover = (pet.ground - at.y - 4 * s) * k + Math.sin(t * Math.PI) * 46 * s;
          pet.pose.sit = k;
        },
      },
      {
        ms: 9000,
        enter: () => pet.react({ eyes: "closed", mouth: "smile", brows: "none", blush: true }, 3000),
        tick: (t, deltaMs) => {
          // Bigger and bigger, then it settles.
          const size = Math.sin(Math.min(1, t * 1.25) * Math.PI) * 0.4;
          angle = side * Math.sin(t * TAU * 3.5) * size;
          hang(deltaMs);
          ride();
          if (Math.abs(angle) > 0.25) pet.react({ eyes: "happy", mouth: "laugh", brows: "none" }, 250);
          if (Math.random() < 0.16) pet.effects.sparkles(seat(), 1, r, [0xffffff, 0xffe9a3]);
        },
      },
      {
        ms: 900,
        enter: () => pet.say(pick(["Thank you. You can have it back.", "Best seat in the sky."]), 2200),
        tick: (t, deltaMs) => {
          angle = 0;
          hang(deltaMs);
          const at = seat();
          const k = 1 - ease(t);
          pet.setX(at.x - side * r * 2 * ease(t));
          pet.pose.hover = (pet.ground - at.y - 4 * s) * k + Math.sin(t * Math.PI) * 60 * s;
          pet.pose.sit = k;
          pet.pose.lean = 0;
        },
      },
      {
        ms: 1300,
        enter: () => {
          Object.assign(pet.pose, NEUTRAL_POSE);
          pet.react({ eyes: "happy", mouth: "smile", brows: "none" }, 1300);
        },
        tick: (t, deltaMs) => {
          down = 1 - easeIn(t);
          hang(deltaMs);
        },
      },
    ],
    end,
  );
}

// --- Rainbow slide ------------------------------------------------------------------

const RAINBOW = [0xff8f9f, 0xffb86b, 0xffe27a, 0x8ef0a8, 0x7cc8ff, 0xb48cff] as const;

export function rainbowSlide(pet: PetHandle): Activity {
  const { stage, props, side, s, end } = setUp(pet);
  const radius = Math.min(210 * s, stage.width * 0.2);
  const start = clamp(
    pet.x,
    stage.left + (side > 0 ? 60 : radius * 2 + 60),
    stage.right - (side > 0 ? radius * 2 + 60 : 60),
  );
  const center: Point = { x: start + side * radius, y: stage.floor };
  const bow = new Graphics();
  /** From her end (0) to the far one (1). */
  const angleAt = (t: number): number => (side > 0 ? Math.PI + t * Math.PI : -t * Math.PI);
  const spot = (t: number, r = radius): Point => ({
    x: center.x + Math.cos(angleAt(t)) * r,
    y: center.y - Math.abs(Math.sin(angleAt(t))) * r,
  });
  const paint = (to: number, from = 0): void => {
    bow.clear();
    RAINBOW.forEach((color, i) => {
      const r = radius - i * 8 * s;
      const first = spot(from, r);
      bow.moveTo(first.x, first.y);
      for (let k = 1; k <= 40; k++) {
        const p = spot(from + ((to - from) * k) / 40, r);
        bow.lineTo(p.x, p.y);
      }
      bow.stroke({ width: 8.4 * s, color, alpha: 0.88 });
    });
  };
  let from = pet.x;
  let puffed = 0;

  return new Sequence(
    [
      {
        ms: 2200,
        enter: () => {
          from = pet.x;
          props.add(bow);
          pet.pose.scaleX = side;
          pet.react({ eyes: "half", mouth: "smile", brows: "focused" }, 2200);
          pet.say(pick(["A spell that only paints rainbows.", "Rainbow. Very important magic."]), 2400);
          sounds.play("sparkle");
        },
        tick: (t, deltaMs) => {
          paint(ease(t));
          pet.walkTowards(start, 0.16, deltaMs);
          pet.effects.sparkles(spot(ease(t)), 1, 30 * s, [...RAINBOW, 0xffffff]);
        },
      },
      {
        // Up to the top, the easy way.
        ms: 1900,
        enter: () => {
          from = pet.x;
          pet.react({ eyes: "closed", mouth: "smile", brows: "none" }, 1900);
        },
        tick: (t) => {
          const top = spot(0.5);
          const k = ease(t);
          pet.setX(from + (top.x - from) * k);
          pet.pose.hover = (pet.ground - top.y) * k;
          pet.pose.sit = part(t, 0.7, 1);
        },
      },
      {
        ms: 700,
        enter: () => {
          pet.react({ eyes: "sparkle", mouth: "o", brows: "raised" }, 700);
          pet.say("...Here we go.", 1000);
        },
      },
      {
        ms: 1300,
        enter: () => {
          pet.react({ eyes: "happy", mouth: "scream", brows: "raised" }, 1300);
          pet.say(pick(["Wheee.", "Waaah. (Calmly.)"]), 1500);
          sounds.play("whoosh");
        },
        tick: (t) => {
          const at = spot(0.5 + 0.5 * t * t);
          pet.setX(at.x);
          pet.pose.hover = Math.max(0, pet.ground - at.y);
          pet.pose.sit = 1;
          pet.pose.lean = side * (angleAt(0.5 + 0.5 * t * t) - angleAt(0.5)) * side * 0.5;
          pet.effects.sparkles({ x: at.x - side * 24 * s, y: at.y }, 1, 12 * s, [...RAINBOW]);
        },
      },
      {
        // She doesn't stop at the bottom.
        ms: 800,
        enter: () => {
          from = pet.x;
          sounds.play("boing");
        },
        tick: (t) => {
          pet.setX(from + side * 70 * s * easeOut(t));
          pet.pose.hover = Math.abs(Math.sin(t * Math.PI * 2)) * 26 * s * (1 - t);
          pet.pose.lean = 0;
          pet.pose.spin = side * TAU * easeOut(part(t, 0, 0.7));
          pet.pose.sit = 1 - t;
          if (t > 0.5 && puffed < 1) {
            puffed = 1;
            pet.effects.dust({ x: pet.x, y: pet.ground }, 0, -1, 9, 50 * s);
          }
        },
      },
      {
        ms: 2200,
        enter: () => {
          Object.assign(pet.pose, NEUTRAL_POSE, { scaleX: side });
          pet.react({ eyes: "half", mouth: "cat", brows: "none", blush: true }, 2200);
          pet.say(pick(["Again. Later.", "Nobody saw that spin."]), 2000);
        },
        tick: (t) => {
          paint(1, ease(part(t, 0.25, 1)) * 0.999);
          if (Math.random() < 0.3 && t > 0.25) pet.effects.sparkles(spot(ease(part(t, 0.25, 1))), 1, 20 * s);
        },
      },
    ],
    end,
  );
}

// --- Rock, paper, scissors ------------------------------------------------------------

type Hand = "rock" | "paper" | "scissors";

/** A bubble with a hand's choice in it. */
function choice(kind: Hand, s: number): Graphics {
  const g = new Graphics().circle(0, 0, 30).fill({ color: 0xffffff, alpha: 0.96 }).stroke({ width: 2.6, color: INK });
  if (kind === "rock")
    g.poly([-15, 8, -12, -8, 0, -15, 13, -9, 16, 7, 6, 14, -8, 14])
      .fill(0xa9afbb)
      .stroke(LINE)
      .moveTo(-6, -7)
      .lineTo(3, -9)
      .stroke({ width: 2.4, color: 0xe3e7ee, cap: "round" });
  else if (kind === "paper") {
    g.poly([-12, -17, 6, -17, 14, -9, 14, 17, -12, 17]).fill(0xfff6dc).stroke(LINE);
    g.poly([6, -17, 6, -9, 14, -9]).fill(0xe8dcb8).stroke(LINE);
    for (const y of [-2, 4, 10]) g.moveTo(-6, y).lineTo(8, y);
    g.stroke({ width: 1.8, color: 0x8a7650, cap: "round" });
  } else {
    for (const side of [-1, 1]) {
      g.moveTo(-side * 11, -17)
        .lineTo(side * 7, 8)
        .stroke({ width: 7, color: INK, cap: "round" })
        .moveTo(-side * 11, -17)
        .lineTo(side * 7, 8)
        .stroke({ width: 3, color: 0xd9e4f5, cap: "round" })
        .circle(side * 10, 13, 6)
        .stroke({ width: 4, color: 0xe5484d });
    }
    g.circle(0, -1, 2.2).fill(INK);
  }
  g.scale.set(s);
  return g;
}

/** A copy of herself out of a mirror, who cheats. */
export function mirrorGame(pet: PetHandle): Activity {
  const { props, side, s, end } = setUp(pet);
  const twin = new Container();
  const face = new Face(pet.character.face);
  face.show({ eyes: "half", mouth: "smirk", brows: "sly" });
  twin.addChild(drawLumi(pet.character.face.skin), face);
  twin.tint = 0xbcd4ff;
  const glass = new Graphics();
  const at: Point = onScreen(pet, { x: pet.x + side * 190 * s, y: pet.ground }, 80 * s);
  const mine = new Container();
  const theirs = new Container();
  let clock = 0;
  const live = (deltaMs: number): void => {
    clock += deltaMs;
    face.update(deltaMs);
    twin.y = at.y - (6 + Math.sin(clock / 380) * 4) * s;
  };
  const show = (holder: Container, kind: Hand, from: Point): void => {
    for (const child of holder.removeChildren()) child.destroy();
    holder.addChild(choice(kind, s));
    holder.position.set(from.x, from.y + 22 * s);
    holder.scale.set(0.2);
    pet.effects.sparkles(holder.position, 6, 30 * s, [0xffffff, ICE]);
    sounds.play("pop");
  };
  const clearHands = (): void => {
    for (const holder of [mine, theirs]) for (const child of holder.removeChildren()) child.destroy();
  };
  const grow = (holder: Container, t: number): void => {
    holder.scale.set(overshoot(part(t, 0, 0.25)));
  };
  const twinHead = (): Point => ({ x: at.x, y: at.y - 124 * s });

  /** One round: both show, and the twin, somehow, always wins. */
  const round = (hers: Hand, its: Hand, line: string, reply: string): Step[] => [
    {
      ms: 1500,
      enter: () => {
        clearHands();
        pet.react({ eyes: "normal", mouth: "flat", brows: "focused" }, 1500);
        face.show({ eyes: "half", mouth: "smirk", brows: "sly" });
        pet.say(line, 1400);
      },
      tick: (_, deltaMs) => live(deltaMs),
    },
    {
      ms: 1900,
      enter: () => {
        show(mine, hers, { x: pet.x + side * 58 * s, y: pet.headTop().y });
        pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, 900);
      },
      tick: (t, deltaMs) => {
        live(deltaMs);
        grow(mine, t);
        // The twin waits to see hers first.
        if (t > 0.35 && !theirs.children.length) {
          show(theirs, its, { x: at.x - side * 58 * s, y: twinHead().y });
          face.show({ eyes: "happy", mouth: "laugh", brows: "none" });
          pet.react({ eyes: "half", mouth: "pout", brows: "worried", puffed: true }, 1200);
          pet.say(reply, 1500);
        }
        if (theirs.children.length) grow(theirs, part(t, 0.35, 1));
      },
    },
  ];

  return new Sequence(
    [
      {
        ms: 2000,
        enter: () => {
          glass
            .ellipse(0, 0, 54 * s, 84 * s)
            .fill({ color: ICE, alpha: 0.4 })
            .stroke({ width: 5, color: GOLD });
          glass.ellipse(0, 0, 47 * s, 76 * s).stroke({ width: 2, color: 0xffffff, alpha: 0.9 });
          glass
            .moveTo(-30 * s, -30 * s)
            .lineTo(-8 * s, -58 * s)
            .stroke({ width: 5, color: 0xffffff, alpha: 0.7 });
          props.add(glass, { x: at.x, y: at.y - 72 * s });
          props.add(twin, at);
          props.add(mine, at, { front: true });
          props.add(theirs, at, { front: true });
          twin.alpha = 0;
          pet.pose.scaleX = side;
          pet.react({ eyes: "normal", mouth: "smile", brows: "raised" }, 2000);
          pet.say("Nobody to play with? Mirror spell.", 2200);
          sounds.play("beam");
        },
        tick: (t, deltaMs) => {
          live(deltaMs);
          glass.scale.set(overshoot(part(t, 0, 0.4)));
          glass.alpha = 1 - part(t, 0.75, 1);
          twin.alpha = 0.85 * part(t, 0.35, 0.8);
          twin.scale.set(-side * s, s);
        },
      },
      ...round("rock", "paper", "Rock, paper, scissors...", "Hey."),
      ...round("scissors", "rock", "Best of three.", "You waited!"),
      ...round("paper", "scissors", "Best of five.", "You're ME. Stop that."),
      {
        ms: 2600,
        enter: () => {
          clearHands();
          face.show({ eyes: "wink", mouth: "blep", brows: "raised" });
          pet.react({ eyes: "half", mouth: "flat", brows: "none" }, 2600);
          pet.say("...I taught her too well.", 2400);
          sounds.play("chime");
        },
        tick: (t, deltaMs) => {
          live(deltaMs);
          twin.alpha = 0.85 * (1 - part(t, 0.5, 1));
          if (t > 0.5 && Math.random() < 0.5)
            pet.effects.sparkles({ x: at.x, y: at.y - randomBetween(0, 110) * s }, 2, 30 * s, [0xffffff, ICE]);
        },
      },
    ],
    () => {
      clearHands();
      end();
    },
  );
}

// --- Paper butterflies ------------------------------------------------------------------

/** A butterfly folded out of a page. */
function paperButterfly(size: number, color: number): { view: Container; flap(ms: number): void } {
  const view = new Container();
  const wings = [-1, 1].map((side) => {
    const wing = new Graphics()
      .poly([0, 0, side * size * 1.3, -size, side * size * 1.1, size * 0.1, side * size * 0.8, size * 0.8])
      .fill(color)
      .stroke({ width: 1.3, color: 0x8a7650, join: "round" })
      .moveTo(side * size * 0.25, -size * 0.1)
      .lineTo(side * size * 0.9, -size * 0.55)
      .moveTo(side * size * 0.3, size * 0.15)
      .lineTo(side * size * 0.75, size * 0.2)
      .stroke({ width: 1, color: 0x8a7650, alpha: 0.7 });
    view.addChild(wing);
    return wing;
  });
  view.addChild(new Graphics().ellipse(0, 0, 1.8, size * 0.6).fill(0x5a4a30));
  return {
    view,
    flap: (ms) => {
      for (const wing of wings) wing.scale.x = 0.2 + 0.8 * Math.abs(Math.sin(ms / 90));
    },
  };
}

function grimoire(color: number, s: number, open: boolean): Graphics {
  const g = new Graphics();
  if (open) {
    g.poly([-30, -10, 0, -5, 30, -10, 30, 13, 0, 18, -30, 13]).fill(color).stroke(LINE);
    for (const side of [-1, 1])
      g.moveTo(0, -7)
        .quadraticCurveTo(side * 13, -18, side * 27, -13)
        .lineTo(side * 27, 9)
        .quadraticCurveTo(side * 13, 5, 0, 14)
        .closePath()
        .fill(0xfff6dc)
        .stroke({ width: 1.6, color: 0x8a7650, join: "round" });
    for (const y of [-7, -2, 3])
      g.moveTo(-21, y)
        .lineTo(-6, y + 2)
        .moveTo(6, y + 2)
        .lineTo(21, y);
    g.stroke({ width: 1.2, color: 0x8a7650, alpha: 0.7 });
  } else {
    g.roundRect(-19, -24, 38, 48, 5)
      .fill(color)
      .stroke(LINE)
      .rect(-19, -18, 7, 36)
      .fill({ color: 0x000000, alpha: 0.22 })
      .rect(15, -20, 5, 40)
      .fill(0xfff6dc)
      .circle(2, -2, 8)
      .fill(GOLD)
      .stroke({ width: 1.8, color: 0x8a6a2a })
      .star(2, -2, 4, 6, 1.8)
      .fill(0xfff7d0);
  }
  g.scale.set(s);
  return g;
}

export function paperButterflies(pet: PetHandle): Activity {
  const { props, side, s, end } = setUp(pet);
  const book = grimoire(0x5a3f9e, s * 1.1, true);
  const flock = Array.from({ length: 7 }, (_, i) => {
    const one = paperButterfly((9 + (i % 3) * 2) * s, i % 2 ? 0xfff6dc : 0xf1e8ff);
    return { ...one, turn: (i / 7) * TAU, radius: randomBetween(55, 105) * s, high: randomBetween(40, 150) * s };
  });
  const desk = (): Point => ({ x: pet.x + side * 66 * s, y: pet.ground - 54 * s });
  /** Where a butterfly flies on its own. */
  const orbit = (one: (typeof flock)[number], ms: number): Point => ({
    x: pet.x + Math.cos(one.turn + ms / 900) * one.radius,
    y: pet.ground - one.high + Math.sin(one.turn * 3 + ms / 420) * 18 * s,
  });
  const nose = (): Point => {
    const mouth = pet.mouth();
    return { x: mouth.x, y: mouth.y - 13 * s };
  };
  let clock = 0;
  /** How far each has got from the book to the air. */
  let out = 0;
  let scattered = 0;
  const flutter = (deltaMs: number, perch = 0): void => {
    clock += deltaMs;
    flock.forEach((one, i) => {
      const k = ease(part(out, i * 0.09, i * 0.09 + 0.4));
      const from = desk();
      let to = orbit(one, clock);
      if (i === 0 && perch > 0) {
        const spot = nose();
        to = { x: to.x + (spot.x - to.x) * perch, y: to.y + (spot.y - to.y) * perch };
      }
      const push = 1 + scattered * 1.8;
      one.view.position.set(
        from.x + (to.x - from.x) * k * push,
        from.y + (to.y - from.y) * k * push - scattered * 60 * s,
      );
      one.view.visible = k > 0.02;
      one.view.scale.set(0.3 + 0.7 * k);
      one.flap(i === 0 && perch >= 1 ? clock / 6 : clock + i * 130);
    });
  };
  let sneezed = false;

  return new Sequence(
    [
      {
        ms: 1500,
        enter: () => {
          pet.pose.scaleX = side;
          props.add(book, desk(), { front: true });
          for (const one of flock) {
            one.view.visible = false;
            props.add(one.view, desk(), { front: true });
          }
          pet.react({ eyes: "half", mouth: "smile", brows: "none" }, 1500);
          pet.say("This grimoire is very boring. Let's improve it.", 2400);
          sounds.play("gather");
        },
        tick: (t) => {
          book.position.copyFrom(desk());
          book.y += Math.sin(t * 8) * 3 * s;
          book.alpha = part(t, 0, 0.4);
        },
      },
      {
        ms: 2600,
        enter: () => {
          pet.react({ eyes: "sparkle", mouth: "grin", brows: "raised" }, 2600);
          sounds.play("sparkle");
        },
        tick: (t, deltaMs) => {
          out = t;
          flutter(deltaMs);
          if (Math.random() < 0.25) pet.effects.sparkles(desk(), 2, 30 * s, [0xffffff, 0xffe7a3]);
        },
      },
      { ms: 3000, tick: (_, deltaMs) => flutter(deltaMs) },
      {
        // One of them takes a liking to her nose.
        ms: 2200,
        enter: () => pet.react({ eyes: "wide", mouth: "flat", brows: "raised" }, 2200),
        tick: (t, deltaMs) => flutter(deltaMs, ease(part(t, 0, 0.5))),
      },
      {
        ms: 1500,
        enter: () => {
          pet.say("Ah... ah...", 1300);
          pet.react({ eyes: "squeeze", mouth: "wavy", brows: "worried" }, 1500);
        },
        tick: (t, deltaMs) => {
          flutter(deltaMs, 1);
          pet.pose.lean = -side * 0.16 * ease(t);
        },
      },
      {
        ms: 900,
        enter: () => {
          pet.react({ eyes: "squeeze", mouth: "scream", brows: "none" }, 900);
          pet.say("CHOO!", 900);
          pet.effects.puff(pet.mouth(), 1.1);
          pet.effects.shake(5, 220);
          sneezed = true;
          sounds.play("boom");
        },
        tick: (t, deltaMs) => {
          scattered = easeOut(t);
          flutter(deltaMs, sneezed ? 0 : 1);
          pet.pose.lean = side * 0.22 * Math.sin(Math.min(1, t * 2) * Math.PI);
        },
      },
      {
        // Back into the book, all of them.
        ms: 2000,
        enter: () => {
          pet.pose.lean = 0;
          pet.react({ eyes: "half", mouth: "pout", brows: "none", blush: true }, 2000);
          pet.say(pick(["Bless me.", "Back to being pages, all of you."]), 1900);
        },
        tick: (t, deltaMs) => {
          scattered = 1 - ease(t);
          out = 1 - ease(t);
          flutter(deltaMs);
          book.alpha = 1 - part(t, 0.85, 1);
        },
      },
    ],
    end,
  );
}

// --- Shaved ice ---------------------------------------------------------------------

export function shavedIce(pet: PetHandle): Activity {
  const { props, side, s, end } = setUp(pet);
  const flavour = pick([0x6fc3ff, 0xff7f9c, 0x8fe06a]);
  const snow = new Graphics()
    .moveTo(-24, -2)
    .bezierCurveTo(-26, -20, -13, -38, 0, -40)
    .bezierCurveTo(13, -38, 26, -20, 24, -2)
    .closePath()
    .fill(0xffffff)
    .stroke(LINE);
  const syrup = new Graphics()
    .moveTo(-13, -28)
    .bezierCurveTo(-8, -40, 8, -40, 13, -28)
    .quadraticCurveTo(12, -18, 8, -20)
    .quadraticCurveTo(6, -28, 3, -25)
    .quadraticCurveTo(1, -12, -3, -15)
    .quadraticCurveTo(-4, -26, -8, -22)
    .quadraticCurveTo(-11, -18, -13, -28)
    .fill(flavour);
  const bowl = new Graphics()
    .moveTo(-30, -3)
    .lineTo(30, -3)
    .bezierCurveTo(27, 16, 13, 20, 0, 20)
    .bezierCurveTo(-13, 20, -27, 16, -30, -3)
    .fill(0x8fc7ee)
    .stroke(LINE)
    .moveTo(-22, 6)
    .quadraticCurveTo(0, 13, 22, 6)
    .stroke({ width: 2.4, color: 0xffffff, alpha: 0.9, cap: "round" });
  const heap = new Container({ children: [snow, syrup] });
  const cup = new Container({ children: [heap, bowl] });
  const spoon = new Graphics()
    .ellipse(0, 0, 7, 5)
    .fill(0xdfe6f2)
    .stroke(LINE)
    .moveTo(6, 0)
    .lineTo(24, 10)
    .stroke({ width: 3.4, color: 0xdfe6f2, cap: "round" });
  const table = (): Point => ({ x: pet.x + side * 52 * s, y: pet.ground - 30 * s });
  let clock = 0;
  let bites = 0;

  return new Sequence(
    [
      {
        ms: 2200,
        enter: () => {
          pet.pose.scaleX = side;
          props.add(cup, table(), { front: true });
          cup.scale.set(0);
          heap.scale.set(0);
          syrup.alpha = 0;
          pet.react({ eyes: "half", mouth: "smile", brows: "none" }, 2200);
          pet.say("A spell for shaved ice. Learned it in one year.", 2400);
          sounds.play("sparkle");
        },
        tick: (t) => {
          cup.position.copyFrom(table());
          cup.scale.set(s * overshoot(part(t, 0, 0.3)));
          heap.scale.set(ease(part(t, 0.25, 0.95)));
          if (t > 0.25 && Math.random() < 0.7) {
            const flake = new Graphics().circle(0, 0, randomBetween(1.6, 3) * s).fill(0xffffff);
            pet.effects.thing(
              flake,
              { x: cup.x + randomBetween(-30, 30) * s, y: cup.y - 110 * s },
              { vy: 0.12, vx: randomBetween(-0.01, 0.01), lifeMs: 620, front: true },
            );
          }
        },
      },
      {
        ms: 900,
        enter: () => {
          pet.react({ eyes: "sparkle", mouth: "o", brows: "raised" }, 900);
          sounds.play("splash");
        },
        tick: (t) => {
          heap.scale.set(1);
          syrup.alpha = t;
        },
      },
      {
        ms: 3600,
        enter: () => {
          props.add(spoon, table(), { front: true });
          pet.say("Thank you for the food.", 1800);
        },
        tick: (t, deltaMs) => {
          clock += deltaMs;
          // Spoon up to her mouth and back, again and again.
          const lift = Math.max(0, Math.sin(clock / 190));
          const from = { x: cup.x, y: cup.y - 38 * s * heap.scale.y };
          const to = pet.mouth();
          spoon.position.set(from.x + (to.x - from.x) * lift, from.y + (to.y - from.y) * lift);
          spoon.scale.set(side * s, s);
          const bite = Math.floor(clock / (190 * TAU));
          if (bite > bites) {
            bites = bite;
            sounds.play("chomp");
          }
          pet.react({ eyes: "happy", mouth: lift > 0.7 ? "o" : "smile", brows: "none", blush: true }, 120);
          heap.scale.set(1, 1 - 0.75 * t);
        },
      },
      {
        // Too fast.
        ms: 2600,
        enter: () => {
          spoon.visible = false;
          pet.react({ eyes: "squeeze", mouth: "wavy", brows: "worried", tears: true }, 2600);
          pet.say("Hnng. Brain freeze.", 2200);
          sounds.play("pierce");
        },
        tick: (t) => {
          pet.pose.lean = Math.sin(t * 60) * 0.03 * (1 - t);
          if (Math.random() < 0.3) {
            const top = pet.headTop();
            pet.effects.sparkles({ x: top.x, y: top.y + 14 * s }, 2, 36 * s, [0xffffff, 0x9fd8ff]);
          }
        },
      },
      {
        ms: 2000,
        enter: () => {
          pet.pose.lean = 0;
          pet.react({ eyes: "closed", mouth: "cat", brows: "none", blush: true }, 2000);
          pet.say("...Worth it.", 1900);
        },
        tick: (t) => {
          cup.alpha = 1 - part(t, 0.6, 1);
          if (t > 0.6 && Math.random() < 0.3) pet.effects.sparkles(table(), 2, 26 * s, [0xffffff, ICE]);
        },
      },
    ],
    end,
  );
}

// --- The constellation ------------------------------------------------------------------

/** A rabbit, dot by dot, then the lines that make it one. Drawn around (0, 0). */
const RABBIT: readonly (readonly [number, number])[] = [
  [-42, 22],
  [-56, 2],
  [-40, -14],
  [-12, -18],
  [8, -30],
  [2, -70],
  [16, -74],
  [22, -38],
  [34, -66],
  [46, -60],
  [36, -30],
  [50, -12],
  [36, 2],
  [24, 4],
  [28, 24],
  [4, 22],
  [-12, 6],
  [-22, 24],
];

/** A little hare made of light, facing right, its feet on (0, 0). */
function lightRabbit(s: number): Graphics {
  const g = new Graphics()
    .circle(0, -16, 30)
    .fill({ color: 0x9fc4ff, alpha: 0.16 })
    .ellipse(8, -44, 5, 17)
    .ellipse(20, -41, 5, 15)
    .ellipse(-3, -13, 19, 14)
    .circle(14, -24, 12)
    .fill(0xf1f7ff)
    .stroke({ width: 2, color: 0x7fa8f0 })
    .circle(-22, -17, 7)
    .fill(0xffffff)
    .stroke({ width: 1.6, color: 0x7fa8f0 })
    .circle(18, -26, 2.4)
    .fill(INK)
    .ellipse(-6, -1, 9, 4)
    .ellipse(13, -2, 6, 3.4)
    .fill(0xf1f7ff)
    .stroke({ width: 1.6, color: 0x7fa8f0 });
  g.scale.set(s);
  return g;
}

export function constellation(pet: PetHandle): Activity {
  const { stage, props, side, s, end } = setUp(pet);
  const at: Point = onScreen(pet, { x: pet.x + side * 190 * s, y: pet.ground - 220 * s }, 100 * s);
  // A soft patch of night, thicker towards the middle, with a few far stars.
  const night = new Graphics();
  for (let i = 0; i < 7; i++)
    night.ellipse(0, -22 * s, (132 - i * 11) * s, (112 - i * 9) * s).fill({ color: 0x121a48, alpha: 0.13 });
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4;
    const d = (34 + ((i * 29) % 58)) * s;
    night.star(Math.cos(a) * d, -22 * s + Math.sin(a) * d * 0.82, 4, (2 + (i % 3)) * s, 0.7 * s).fill(0xdfe8ff);
  }
  const sky = new Graphics();
  const dot = (i: number): Point => ({ x: at.x + RABBIT[i][0] * s, y: at.y + RABBIT[i][1] * s });
  const draw = (stars: number, lines: number, ms: number): void => {
    sky.clear();
    for (let i = 0; i < Math.floor(lines); i++) {
      const a = dot(i);
      const b = dot((i + 1) % RABBIT.length);
      sky.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ width: 1.8, color: 0x9fc4ff, alpha: 0.9 });
    }
    for (let i = 0; i < Math.floor(stars); i++) {
      const p = dot(i);
      const k = 0.75 + 0.25 * Math.sin(ms / 160 + i * 1.7);
      sky.circle(p.x, p.y, 6 * s * k).fill({ color: 0x9fc4ff, alpha: 0.3 });
      sky.star(p.x, p.y, 4, 7 * s * k, 2 * s).fill(0xffffff);
    }
  };
  const hare = lightRabbit(s);
  let clock = 0;
  let stars = 0;

  return new Sequence(
    [
      {
        ms: 1600,
        enter: () => {
          pet.pose.scaleX = side;
          props.add(night, at);
          props.add(sky);
          pet.react({ eyes: "normal", mouth: "smile", brows: "raised" }, 1600);
          pet.say("There's no rabbit in this sky. Yet.", 2200);
          castCircle(pet, staffTip(pet), 22 * s, ICE, 5200, { spin: 0.004 });
        },
        tick: (t) => (night.alpha = t),
      },
      {
        ms: 3200,
        tick: (t, deltaMs) => {
          clock += deltaMs;
          const next = part(t, 0, 0.75) * RABBIT.length;
          if (Math.floor(next) > Math.floor(stars)) {
            pet.effects.sparkles(dot(Math.min(RABBIT.length - 1, Math.floor(stars))), 4, 14 * s, [0xffffff, ICE]);
            sounds.play("click");
          }
          stars = next;
          draw(stars, Math.max(0, stars - 2), clock);
        },
      },
      {
        ms: 1200,
        enter: () => {
          pet.react({ eyes: "sparkle", mouth: "grin", brows: "none" }, 1200);
          sounds.play("chime");
        },
        tick: (_, deltaMs) => {
          clock += deltaMs;
          draw(RABBIT.length, RABBIT.length, clock);
          if (Math.random() < 0.4) pet.effects.sparkles(dot(Math.floor(Math.random() * RABBIT.length)), 2, 16 * s);
        },
      },
      {
        // It gets up and leaves its own picture.
        ms: 1300,
        enter: () => {
          props.add(hare, at, { front: true });
          pet.effects.ring(at, 0xffffff, 90 * s, 460, 3);
          pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, 1300);
          pet.say("Oh. It's alive.", 1800);
          sounds.play("pop");
        },
        tick: (t) => {
          sky.alpha = night.alpha = 1 - t;
          hare.position.set(at.x, at.y + (stage.floor - at.y) * easeIn(t));
          hare.scale.set(side * s * overshoot(part(t, 0, 0.35)), s * overshoot(part(t, 0, 0.35)));
        },
      },
      {
        ms: 4200,
        enter: () => pet.react({ eyes: "happy", mouth: "smile", brows: "none", blush: true }, 4200),
        tick: (t, deltaMs) => {
          clock += deltaMs;
          // Hop, hop: a lap around her, then off into the distance.
          const lap = part(t, 0, 0.6);
          const away = part(t, 0.6, 1);
          const start = at.x;
          const x =
            away > 0
              ? pet.x - side * 90 * s + side * 520 * s * away
              : start + (pet.x - side * 90 * s - start) * ease(lap);
          const hop = Math.abs(Math.sin(clock / 150)) * 26 * s;
          const goes = away > 0 ? side : -side;
          hare.position.set(x, stage.floor - hop);
          hare.scale.set(goes * s, s);
          pet.pose.scaleX = x > pet.x ? 1 : -1;
          hare.alpha = 1 - part(t, 0.88, 1);
          if (hop < 3 * s && Math.random() < 0.5) pet.effects.dust({ x, y: stage.floor }, 0, -1, 2, 16 * s);
          if (Math.random() < 0.4) pet.effects.sparkles({ x, y: stage.floor - 20 * s }, 1, 14 * s, [0xffffff, ICE]);
        },
      },
      {
        ms: 1600,
        enter: () => {
          pet.pose.scaleX = side;
          pet.say(pick(["Go on. Be a good constellation.", "It'll be back at nightfall."]), 2000);
        },
      },
    ],
    end,
  );
}

// --- The cloud bed ------------------------------------------------------------------

function pillowCloud(s: number): Graphics {
  const g = new Graphics();
  const lumps: [number, number, number][] = [
    [-52, 2, 24],
    [-24, -8, 30],
    [10, -10, 34],
    [44, -2, 28],
    [64, 8, 18],
    [-68, 10, 16],
    [0, 12, 30],
    [-36, 14, 22],
    [34, 14, 22],
  ];
  for (const [x, y, r] of lumps) g.circle(x, y, r + 2.6).fill(0x8ea6d0);
  for (const [x, y, r] of lumps) g.circle(x, y, r).fill(0xffffff);
  g.ellipse(0, 20, 52, 9).fill({ color: 0xdbe6fb, alpha: 0.9 });
  g.scale.set(s);
  return g;
}

export function cloudBed(pet: PetHandle): Activity {
  const { stage, props, side, s, end } = setUp(pet);
  const cloud = pillowCloud(s);
  const high = 150 * s;
  const home = clamp(pet.x, stage.left + 110 * s, stage.right - 110 * s);
  let clock = 0;
  let height = 0;
  const float = (deltaMs: number): void => {
    clock += deltaMs;
    const bob = Math.sin(clock / 520) * 6 * s;
    cloud.position.set(pet.x, stage.floor - height - bob + 4 * s);
    pet.pose.hover = height + bob;
  };
  /** 0: standing on it, 1: lying back. */
  const lie = (k: number): void => {
    pet.pose.spin = -side * 1.35 * k;
    pet.pose.sit = k * 0.6;
    pet.pose.hover += 20 * s * k;
  };
  const doze = every(520, () => {
    const head = { x: pet.x - side * 46 * s, y: pet.ground - height - 78 * s };
    pet.effects.snore(head, 15 * s);
  });
  let landed = false;

  return new Sequence(
    [
      {
        ms: 1800,
        enter: () => {
          pet.setX(home);
          props.add(cloud, { x: home, y: stage.floor }, { front: true });
          cloud.scale.set(0);
          pet.react({ eyes: "half", mouth: "o", brows: "none" }, 1800);
          pet.say("A cloud, please. A soft one.", 2000);
          sounds.play("sigh");
        },
        tick: (t, deltaMs) => {
          float(deltaMs);
          cloud.scale.set(s * overshoot(part(t, 0, 0.5)));
          if (t < 0.5 && Math.random() < 0.3) pet.effects.puff({ x: home, y: stage.floor - 10 * s }, 0.8);
        },
      },
      {
        ms: 2200,
        tick: (t, deltaMs) => {
          height = high * ease(t);
          float(deltaMs);
        },
      },
      {
        ms: 1100,
        enter: () => pet.react({ eyes: "closed", mouth: "smile", brows: "none" }, 8600),
        tick: (t, deltaMs) => {
          float(deltaMs);
          lie(ease(t));
        },
      },
      {
        ms: 7500,
        enter: () => pet.say("Five more minutes. Or fifty years.", 2600),
        tick: (t, deltaMs) => {
          float(deltaMs);
          lie(1);
          doze(t, deltaMs);
        },
      },
      {
        // Clouds don't last.
        ms: 1400,
        tick: (t, deltaMs) => {
          float(deltaMs);
          cloud.scale.set(s * (1 - 0.9 * easeIn(t)), s * (1 - 0.9 * easeIn(t)));
          cloud.alpha = 1 - t * 0.7;
          if (Math.random() < 0.3)
            pet.effects.puff({ x: pet.x + randomBetween(-50, 50) * s, y: stage.floor - height }, 0.6);
        },
      },
      {
        ms: 450,
        enter: () => {
          cloud.visible = false;
          pet.react({ eyes: "wide", mouth: "o", brows: "worried" }, 450);
          pet.say("Ah.", 600);
        },
      },
      {
        ms: 520,
        tick: (t) => {
          pet.pose.hover = height * (1 - easeIn(t));
          pet.pose.spin = -side * (1.35 + 0.4 * t);
          if (t >= 0.95 && !landed) {
            landed = true;
            pet.effects.dust({ x: pet.x, y: pet.ground }, 0, -1, 14, 90 * s);
            pet.effects.shake(6, 240);
            sounds.play("thud");
          }
        },
      },
      {
        ms: 2600,
        enter: () => {
          Object.assign(pet.pose, NEUTRAL_POSE);
          pet.react({ eyes: "dizzy", mouth: "wavy", brows: "worried" }, 900);
          pet.say("I meant to land like that.", 2400);
        },
        tick: (t) => {
          if (t > 0.4) pet.react({ eyes: "half", mouth: "flat", brows: "none", blush: true }, 300);
        },
      },
    ],
    end,
  );
}

// --- Book juggling ------------------------------------------------------------------

export function bookJuggling(pet: PetHandle): Activity {
  const { stage, props, s, end } = setUp(pet);
  const books = [0x5a3f9e, 0xc0455a, 0x2f8f7a].map((color) => grimoire(color, s, false));
  const head = (): Point => pet.headTop();
  /** Round and round over her head. */
  const orbit = (i: number, turn: number, reach: number): Point => {
    const a = turn + (i / books.length) * TAU;
    return { x: pet.x + Math.cos(a) * 86 * s * reach, y: head().y - (52 - Math.sin(a) * 40) * s * reach };
  };
  let turn = 0;
  let falls = 0;
  const juggle = (deltaMs: number, pace: number, reach = 1): void => {
    turn += deltaMs * pace;
    books.forEach((book, i) => {
      book.position.copyFrom(orbit(i, turn, reach));
      book.rotation = Math.sin(turn * 2 + i) * 0.35;
    });
  };
  const from: Point[] = [];

  return new Sequence(
    [
      {
        ms: 1600,
        enter: () => {
          for (const book of books) {
            book.alpha = 0;
            props.add(book, { x: pet.x, y: pet.ground - 30 * s }, { front: true });
          }
          pet.pose.headroom = 110 * s;
          pet.react({ eyes: "half", mouth: "smirk", brows: "sly" }, 1600);
          pet.say("Three grimoires. No hands.", 2000);
          sounds.play("gather");
        },
        tick: (t, deltaMs) => {
          juggle(deltaMs, 0.003, ease(t));
          for (const book of books) book.alpha = t;
        },
      },
      {
        ms: 5200,
        enter: () => pet.react({ eyes: "closed", mouth: "cat", brows: "none" }, 2600),
        tick: (t, deltaMs) => {
          // Faster, and faster.
          juggle(deltaMs, 0.003 + 0.008 * t * t);
          if (t > 0.5) pet.react({ eyes: "wide", mouth: "o", brows: "raised", sweat: true }, 200);
          if (Math.random() < 0.15) pet.effects.sparkles(pick(books).position, 2, 16 * s, [0xffffff, VIOLET]);
        },
      },
      {
        ms: 360,
        enter: () => {
          from.length = 0;
          from.push(...books.map((book) => ({ x: book.x, y: book.y })));
          pet.say("Wait.", 600);
          sounds.play("whoosh");
        },
        tick: (t) => {
          const top = head();
          books[0].position.set(
            from[0].x + (top.x - from[0].x) * t,
            from[0].y + (top.y + 6 * s - from[0].y) * easeIn(t),
          );
        },
      },
      {
        ms: 2400,
        enter: () => {
          pet.pose.headroom = 30 * s;
          pet.react({ eyes: "dizzy", mouth: "o", brows: "worried" }, 1500);
          pet.effects.ring(head(), 0xffffff, 44 * s, 320, 3);
          pet.effects.emote({ x: head().x, y: head().y - 30 * s }, "!", 0xc0392b);
          pet.effects.shake(5, 200);
          sounds.play("thud");
        },
        tick: (t) => {
          pet.pose.scaleY = 1 - 0.14 * Math.sin(Math.min(1, t * 5) * Math.PI);
          // The one that hit bounces off; the others just give up.
          books.forEach((book, i) => {
            const k = part(t, i * 0.1, i * 0.1 + 0.4);
            const land = stage.floor - 22 * s;
            const start = i === 0 ? { x: head().x, y: head().y + 6 * s } : from[i];
            book.x = start.x + (i - 1) * 70 * s * k + (i === 0 ? 74 * s * k : 0);
            book.y = start.y + (land - start.y) * easeIn(k) - (i === 0 ? Math.sin(k * Math.PI) * 70 * s : 0);
            book.rotation = (i - 1.4) * 1.5 * k;
            if (k >= 1 && falls <= i) {
              falls = i + 1;
              pet.effects.dust({ x: book.x, y: stage.floor }, 0, -1, 6, 34 * s);
              sounds.play("clack");
            }
          });
        },
      },
      {
        ms: 2800,
        enter: () => {
          Object.assign(pet.pose, NEUTRAL_POSE);
          pet.react({ eyes: "half", mouth: "pout", brows: "none", tears: true }, 2800);
          pet.say(pick(["Knowledge hurts.", "I'll read that one later. It's aggressive."]), 2400);
        },
        tick: (t) => {
          const gone = part(t, 0.6, 1);
          for (const book of books) {
            book.alpha = 1 - gone;
            if (gone > 0 && Math.random() < 0.15) pet.effects.sparkles(book.position, 2, 20 * s, [0xffffff, VIOLET]);
          }
        },
      },
    ],
    end,
  );
}
