/** Sitting down: the cushion each pet sits on, and how its body settles into it. */
import { Container, Graphics } from "pixi.js";

import type { Character } from "./characters";

export interface Seat {
  /** How far the body goes down (negative: up, onto the cushion), in the pet's own units. */
  drop: number;
  /** Half the width of the cushion. */
  half: number;
  /** How much a soft body spreads over it. */
  spread: number;
}

/** Legs that hang over the front of the cushion let the body sink; the rest perch on top of it. */
const SEATS: Readonly<Record<string, Seat>> = {
  droplet: { drop: -9, half: 42, spread: 0.07 },
  mochi: { drop: -9, half: 50, spread: 0.09 },
  cloud: { drop: -9, half: 52, spread: 0.06 },
  frog: { drop: -8, half: 50, spread: 0.05 },
  penguin: { drop: -7, half: 42, spread: 0.05 },
  slime: { drop: -9, half: 48, spread: 0.08 },
  rock: { drop: -10, half: 50, spread: 0 },
  spider: { drop: -7, half: 52, spread: 0.03 },
  fox: { drop: -8, half: 46, spread: 0 },
  elf: { drop: 3, half: 42, spread: 0 },
  mage: { drop: 2, half: 46, spread: 0 },
  ghost: { drop: 2, half: 46, spread: 0 },
  person: { drop: 1, half: 46, spread: 0 },
  reindeer: { drop: -2, half: 40, spread: 0 },
  knight: { drop: -2, half: 42, spread: 0 },
  zombie: { drop: 1, half: 42, spread: 0 },
  bunny: { drop: -4, half: 42, spread: 0.04 },
  pirate: { drop: 2, half: 46, spread: 0 },
  guardian: { drop: 2, half: 46, spread: 0.03 },
};

export const seatOf = (character: Character): Seat =>
  (character.gait && SEATS[character.gait]) || SEATS[character.id] || SEATS.droplet;

/** Towards `to` (0xrrggbb), by `amount` from 0 to 1. */
function mix(color: number, to: number, amount: number): number {
  const part = (shift: number): number => {
    const from = (color >> shift) & 255;
    return Math.round(from + (((to >> shift) & 255) - from) * amount) << shift;
  };
  return part(16) | part(8) | part(0);
}

/** How much higher than on a cushion a master sits. */
export const THRONE_LIFT = 12;

/**
 * The throne of a mastered pet: a gold frame, velvet in the pet's own colour,
 * a crown on top and two steps to look down from. Stands on (0, 0).
 */
export function drawThrone(half: number, color: number, petHeight: number): Container {
  const gold = 0xf6c445;
  const light = 0xffe9a3;
  const deep = 0xb9791c;
  const line = 0x4a2f12;
  const velvet = mix(color, 0x5b1238, 0.35);
  const fold = mix(velvet, 0x14061f, 0.45);
  const sheen = mix(velvet, 0xffffff, 0.3);
  const top = -Math.max(112, petHeight * 1.14 + THRONE_LIFT);
  const w = half + 7;
  const view = new Container();
  const ink = (width = 2.4) => ({ width, color: line, join: "round" as const, cap: "round" as const });

  /** The tall back, with an arched top; `inset` draws the same shape smaller. */
  const back = (g: Graphics, inset: number): Graphics => {
    const x = w - inset;
    const y = top + inset;
    return g
      .moveTo(-x * 0.86, -16)
      .lineTo(-x, y + 26)
      .bezierCurveTo(-x - 5 + inset * 0.4, y + 8, -x * 0.66, y + 13, -x * 0.5, y + 7)
      .bezierCurveTo(-x * 0.3, y - 5, x * 0.3, y - 5, x * 0.5, y + 7)
      .bezierCurveTo(x * 0.66, y + 13, x + 5 - inset * 0.4, y + 8, x, y + 26)
      .lineTo(x * 0.86, -16)
      .closePath();
  };
  const frame = back(new Graphics(), 0).fill(gold);
  back(frame, 0).stroke(ink(2.8));
  back(frame, 2.6).stroke({ width: 1.6, color: light });
  back(frame, 7).fill(velvet).stroke({ width: 1.8, color: deep });
  // Tufted velvet: soft folds between gold buttons.
  const rows = Math.max(2, Math.floor((-top - 54) / 17));
  for (let row = 0; row <= rows; row++) {
    const y = top + 24 + row * 17;
    const odd = row % 2 === 1;
    for (const k of odd ? [-0.36, 0.36] : [-0.68, 0, 0.68]) {
      const x = k * (w - 12);
      for (const side of [-1, 1]) {
        if (Math.abs(k + side * 0.34) > 0.7 || row === rows) continue;
        frame
          .moveTo(x, y)
          .quadraticCurveTo(x + side * w * 0.13, y + 6, x + side * w * 0.3, y + 17)
          .stroke({ width: 1.3, color: fold, alpha: 0.65, cap: "round" });
      }
      frame.circle(x, y, 2.1).fill(light).stroke({ width: 0.9, color: deep });
    }
  }
  frame
    .moveTo(-w + 13, top + 34)
    .quadraticCurveTo(-w + 12, top + 24, -w + 20, top + 20)
    .stroke({ width: 2.2, color: sheen, alpha: 0.8, cap: "round" });

  // Finials on the shoulders, and the crown in the middle.
  const crest = new Graphics();
  for (const s of [-1, 1]) {
    const x = s * (w - 1);
    crest
      .rect(x - 2.4, top + 7, 4.8, 9)
      .fill(gold)
      .stroke(ink(1.8));
    crest
      .circle(x, top + 3, 5.4)
      .fill(gold)
      .stroke(ink(2));
    crest.circle(x - 1.6, top + 1.4, 1.5).fill(0xffffff);
  }
  const c = top - 1;
  crest
    .poly([-17, c + 5, -20, c - 13, -9.5, c - 5, 0, c - 20, 9.5, c - 5, 20, c - 13, 17, c + 5])
    .fill(gold)
    .stroke(ink(2.4));
  crest
    .roundRect(-17.5, c + 1, 35, 6, 2.4)
    .fill(light)
    .stroke(ink(1.8));
  for (const [x, y, r] of [
    [-20, c - 14, 2.8],
    [20, c - 14, 2.8],
    [0, c - 21.5, 3.4],
  ])
    crest.circle(x, y, r).fill(light).stroke(ink(1.6));
  const gem = mix(color, 0xffffff, 0.15);
  crest
    .poly([0, c - 11, 5, c - 5.5, 0, c, -5, c - 5.5])
    .fill(gem)
    .stroke(ink(1.6));
  crest.poly([0, c - 9.6, 2.6, c - 6.4, 0, c - 5.4, -2.6, c - 6.4]).fill({ color: 0xffffff, alpha: 0.75 });

  // Two steps, the seat and its fringe.
  const seat = new Graphics();
  for (const [x, y, h] of [
    [half + 25, -7, 7],
    [half + 18, -13, 7],
  ]) {
    seat
      .roundRect(-x, y, x * 2, h, 2.5)
      .fill(gold)
      .stroke(ink(2.2));
    seat.rect(-x + 4, y + 1.6, x * 2 - 8, 1.6).fill(light);
  }
  seat.roundRect(-half - 25 + 14, -7, (half + 11) * 2, 7, 1).fill(velvet);
  seat
    .roundRect(-half - 8, -27, half * 2 + 16, 15, 6)
    .fill(velvet)
    .stroke(ink(2.4));
  seat.ellipse(0, -25, half + 2, 4.4).fill(sheen);
  for (let x = -half - 3; x <= half + 3; x += 6)
    seat.moveTo(x, -13).lineTo(x, -9.6).stroke({ width: 2.2, color: light, cap: "round" });

  // Armrests: scrolls of gold with a velvet pad, on turned posts.
  const arms = new Graphics();
  for (const s of [-1, 1]) {
    const x = s * (half + 13);
    arms
      .roundRect(x - 4, -42, 8, 30, 3)
      .fill(gold)
      .stroke(ink(2));
    arms.ellipse(x, -27, 6, 4).fill(gold).stroke(ink(1.8));
    arms.roundRect(x - 1.6, -40, 1.6, 9, 0.8).fill(light);
    arms
      .roundRect(x - 8.5, -48, 17, 7.5, 3.6)
      .fill(velvet)
      .stroke(ink(2));
    arms.roundRect(x - 5.5, -46.4, 8, 1.8, 0.9).fill({ color: sheen, alpha: 0.9 });
    arms
      .circle(x + s * 7.5, -42.5, 4.8)
      .fill(gold)
      .stroke(ink(1.8));
    arms.circle(x + s * 7.5, -42.5, 1.7).fill(deep);
  }
  view.addChild(frame, crest, seat, arms);
  return view;
}

/** A plump round cushion in the pet's own colour, standing on (0, 0). */
export function drawCushion(half: number, color: number): Graphics {
  const line = mix(color, 0x1f2340, 0.62);
  const cover = mix(color, 0xffffff, 0.35);
  const shade = mix(color, 0x2a2f55, 0.2);
  const side = (g: Graphics): Graphics =>
    g
      .moveTo(-half + 5, -14)
      .bezierCurveTo(-half - 6, -12, -half - 6, -1, -half + 6, 0)
      .lineTo(half - 6, 0)
      .bezierCurveTo(half + 6, -1, half + 6, -12, half - 5, -14)
      .closePath();
  const g = side(new Graphics()).fill(shade);
  g.ellipse(0, -13, half - 2, 5.6).fill(cover);
  // The seam around it, and a stitch every so often.
  g.moveTo(-half, -6.5)
    .quadraticCurveTo(0, -1.5, half, -6.5)
    .stroke({ width: 1.6, color: mix(color, 0xffffff, 0.55), cap: "round" });
  side(g).stroke({ width: 2.4, color: line, join: "round" });
  // A tassel at each corner.
  for (const s of [-1, 1]) {
    g.moveTo(s * (half + 1), -6)
      .lineTo(s * (half + 7), -1)
      .moveTo(s * (half + 1), -6)
      .lineTo(s * (half + 4), 0)
      .stroke({ width: 2, color: 0xf2c14e, cap: "round" });
    g.circle(s * (half + 1), -6.5, 2.4)
      .fill(0xffd97a)
      .stroke({ width: 1.2, color: line });
  }
  return g;
}

/** How a leg folds over the cushion: outwards, and shorter, as it points at you. */
export const FOLD = { turn: 0.42, length: 0.68 };

/** The first words from a throne, for any pet that has earned one. */
export const THRONE_LINES: readonly string[] = [
  "Level 99. The chair comes with the job. 👑",
  "You may approach. Bring water. 👑",
  "I decree... snacks. For everyone. 👑",
];

/** What each pet says as it sits down. */
export const SIT_LINES: Readonly<Record<string, string>> = {
  droplet: "Officially a puddle with good posture. 💧",
  mochi: "Soft on soft. This is peak engineering. 🍡",
  cloud: "A cloud on a cushion. That's just a bunk bed. ☁️",
  elf: "I once sat on a hill for eighty years. This is comfier. ✨",
  mage: "The throne is small, but the queen is not! 💥",
  frog: "Best lily pad I've ever had. 🐸",
  penguin: "Seated, tuxedo on. Bring the menu. 🐧",
  slime: "I'm sitting. You can't tell, but I am. 💧",
  ghost: "Ghosts don't get tired legs. I just like the view. 👻",
  rock: "...I was already sitting. But now it's official. 🪨",
  spider: "Eight legs, one cushion. It took planning. 🕸️",
  fox: "Tail around the paws. Now we're proper. 🦊",
  reindeer: "Sitting is medicine too. Dose: ten minutes. 🩺",
  knight: "At ease. An order I accept, for once. 🛡️",
  zombie: "Good idea. This knee isn't even mine. 🧟",
  bunny: "Plush on plush. We're basically cousins. 🐰",
  pirate: "Every ship needs a chair like this. ⛵",
  guardian: "Sitting guard. It's a real technique. 🍔",
};

export const STAND_LINES: readonly string[] = [
  "Up! Legs, wake up. 🙌",
  "Break's over. I kept the cushion warm.",
  "Standing by. Literally.",
];
