/** Sitting down: the cushion each pet sits on, and how its body settles into it. */
import { Graphics } from "pixi.js";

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
  bunny: { drop: -4, half: 42, spread: 0.04 },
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
  bunny: "Plush on plush. We're basically cousins. 🐰",
};

export const STAND_LINES: readonly string[] = [
  "Up! Legs, wake up. 🙌",
  "Break's over. I kept the cushion warm.",
  "Standing by. Literally.",
];
