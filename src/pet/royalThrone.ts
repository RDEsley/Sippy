/**
 * The throne of a mastered event pet: black marble and gold under a gothic
 * crest, tufted velvet, two banners, a carpet down the steps and a pair of
 * guardians on the armrests. Each pet has its own cloth and guardians.
 * Stands on (0, 0), with the seat where the common throne has it.
 */
import { Container, Graphics } from "pixi.js";

const GOLD = 0xe9b949;
const LIGHT = 0xffe7a0;
const DEEP = 0x9a6a1c;
const LINE = 0x2a1a0c;
const STONE = 0x221e2c;
const STONE_LIGHT = 0x453e58;

type Guardian = "lion" | "flower" | "cat" | "wisp" | "stag" | "dragon";

interface Court {
  velvet: number;
  fold: number;
  sheen: number;
  gem: number;
  guardian: Guardian;
}

const COURTS: Readonly<Record<string, Court>> = {
  slime: { velvet: 0x9c0f22, fold: 0x55050f, sheen: 0xd6404c, gem: 0x55c8ff, guardian: "lion" },
  elf: { velvet: 0x3d2f86, fold: 0x211850, sheen: 0x8574d8, gem: 0x5fe0c4, guardian: "flower" },
  mage: { velvet: 0x8a1030, fold: 0x430416, sheen: 0xd04560, gem: 0xff7a2a, guardian: "cat" },
  ghost: { velvet: 0x0f5a5c, fold: 0x052c33, sheen: 0x3fa89c, gem: 0x9dffe0, guardian: "wisp" },
  reindeer: { velvet: 0x9d2f66, fold: 0x561236, sheen: 0xe07aa8, gem: 0x6fc8ff, guardian: "stag" },
  pirate: { velvet: 0x7a1626, fold: 0x37060f, sheen: 0xc8485a, gem: 0x3fb8d8, guardian: "dragon" },
};

export const hasRoyalThrone = (pet: string): boolean => pet in COURTS;

const ink = (width = 2) => ({ width, color: LINE, join: "round" as const, cap: "round" as const });

/** A pointed gold finial standing on (x, y). */
function spire(g: Graphics, x: number, y: number, size: number): void {
  g.roundRect(x - 6 * size, y - 4 * size, 12 * size, 5 * size, 2)
    .fill(GOLD)
    .stroke(ink(1.6));
  g.circle(x, y - 8 * size, 5 * size)
    .fill(GOLD)
    .stroke(ink(1.6));
  g.poly([x - 3.4 * size, y - 11 * size, x, y - 27 * size, x + 3.4 * size, y - 11 * size])
    .fill(LIGHT)
    .stroke(ink(1.4));
  g.circle(x - 1.6 * size, y - 9.5 * size, 1.4 * size).fill(0xffffff);
}

function gemstone(g: Graphics, x: number, y: number, r: number, color: number): void {
  g.poly([x, y - r * 1.5, x + r, y, x, y + r * 1.5, x - r, y])
    .fill(color)
    .stroke(ink(1.3));
  g.poly([x, y - r * 1.1, x + r * 0.45, y - r * 0.1, x, y + r * 0.2, x - r * 0.45, y - r * 0.1]).fill({
    color: 0xffffff,
    alpha: 0.7,
  });
}

/** A gold scroll curling away from (x, y), to the side `s`. */
function scroll(g: Graphics, x: number, y: number, s: number, size: number): void {
  for (const [width, color] of [
    [4.2, LINE],
    [2.4, GOLD],
  ] as const) {
    g.moveTo(x, y)
      .bezierCurveTo(x + s * 9 * size, y - 9 * size, x + s * 20 * size, y - 4 * size, x + s * 17 * size, y + 3 * size)
      .bezierCurveTo(x + s * 15 * size, y + 8 * size, x + s * 8 * size, y + 4 * size, x + s * 12 * size, y + size)
      .stroke({ width, color, cap: "round" });
  }
}

function banner(court: Court, x: number, top: number): Graphics {
  const g = new Graphics();
  const length = 74;
  g.poly([x - 11, top, x + 11, top, x + 11, top + length, x, top + length + 11, x - 11, top + length])
    .fill(court.fold)
    .stroke(ink(1.8));
  g.poly([
    x - 7.5,
    top + 4,
    x + 7.5,
    top + 4,
    x + 7.5,
    top + length - 2,
    x,
    top + length + 6,
    x - 7.5,
    top + length - 2,
  ]).stroke({ width: 1.3, color: GOLD });
  gemstone(g, x, top + 30, 3.4, GOLD);
  g.moveTo(x, top + 36)
    .lineTo(x, top + 48)
    .moveTo(x - 4, top + 42)
    .lineTo(x + 4, top + 42);
  g.stroke({ width: 1.4, color: GOLD, cap: "round" });
  g.roundRect(x - 14, top - 4, 28, 5, 2.4)
    .fill(GOLD)
    .stroke(ink(1.4));
  return g;
}

/** The guardian on the front of an armrest, about 18 across, centred on (x, y). */
function guardian(court: Court, x: number, y: number): Graphics {
  const g = new Graphics();
  if (court.guardian === "lion") {
    // A mane of points around a calm face.
    const mane: number[] = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const r = i % 2 ? 9 : 12;
      mane.push(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    g.poly(mane).fill(DEEP).stroke(ink(1.6));
    for (const s of [-1, 1])
      g.circle(x + s * 6, y - 6.5, 2.8)
        .fill(GOLD)
        .stroke(ink(1.2));
    g.ellipse(x, y + 0.5, 7, 7.5)
      .fill(GOLD)
      .stroke(ink(1.3));
    g.ellipse(x, y + 4, 4.2, 3).fill(LIGHT);
    g.poly([x - 2, y + 1.6, x + 2, y + 1.6, x, y + 4]).fill(LINE);
    for (const s of [-1, 1])
      g.moveTo(x + s * 5, y - 3)
        .lineTo(x + s * 1.6, y - 1.6)
        .stroke({ width: 1.4, color: LINE, cap: "round" });
  } else if (court.guardian === "flower") {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      g.circle(x + Math.cos(a) * 6.5, y + Math.sin(a) * 6.5, 5.2)
        .fill(0x8fb8ff)
        .stroke(ink(1.3));
    }
    g.circle(x, y, 4).fill(LIGHT).stroke(ink(1.2));
  } else if (court.guardian === "cat") {
    for (const s of [-1, 1])
      g.poly([x + s * 9, y - 1, x + s * 8.5, y - 12, x + s * 2, y - 7])
        .fill(0x17131f)
        .stroke(ink(1.4));
    g.ellipse(x, y, 10, 9).fill(0x17131f).stroke(ink(1.6));
    for (const s of [-1, 1]) {
      g.ellipse(x + s * 4, y - 1, 2.6, 3).fill(0xffd23f);
      g.ellipse(x + s * 4, y - 1, 0.8, 2.6).fill(LINE);
    }
    g.poly([x - 1.5, y + 3, x + 1.5, y + 3, x, y + 4.8]).fill(0xff8fa0);
  } else if (court.guardian === "dragon") {
    // The dragon of his ship: two horns, a frill and a long snout.
    for (const s of [-1, 1]) {
      g.poly([x + s * 3, y - 6, x + s * 11, y - 15, x + s * 8, y - 3])
        .fill(LIGHT)
        .stroke(ink(1.3));
      g.poly([x + s * 6, y - 3, x + s * 13, y - 1, x + s * 8, y + 2, x + s * 11, y + 7, x + s * 5, y + 6])
        .fill(court.velvet)
        .stroke(ink(1.2));
    }
    g.poly([x - 7, y - 6, x + 7, y - 6, x + 8, y, x + 5, y + 9, x - 5, y + 9, x - 8, y])
      .fill(GOLD)
      .stroke(ink(1.4));
    for (const s of [-1, 1]) {
      g.poly([x + s * 6, y - 3.4, x + s * 1.8, y - 0.6, x + s * 5.4, y + 0.6]).fill(court.gem);
      g.circle(x + s * 2, y + 5.6, 0.9).fill(LINE);
    }
  } else if (court.guardian === "wisp") {
    g.moveTo(x, y - 14)
      .bezierCurveTo(x + 3, y - 7, x + 10, y - 4, x + 9, y + 3)
      .bezierCurveTo(x + 8, y + 12, x - 8, y + 12, x - 9, y + 3)
      .bezierCurveTo(x - 10, y - 4, x - 2, y - 7, x, y - 14)
      .fill(0xd9fff2)
      .stroke(ink(1.5));
    for (const s of [-1, 1]) g.ellipse(x + s * 3.4, y + 2, 1.5, 2.2).fill(LINE);
  } else {
    for (const s of [-1, 1]) {
      g.moveTo(x + s * 3, y - 5)
        .lineTo(x + s * 9, y - 13)
        .moveTo(x + s * 6, y - 9)
        .lineTo(x + s * 11, y - 8)
        .stroke({ width: 3, color: GOLD, cap: "round" });
      g.ellipse(x + s * 8, y - 2, 4, 2.6)
        .fill(GOLD)
        .stroke(ink(1.2));
    }
    g.ellipse(x, y + 1, 7, 8.5)
      .fill(GOLD)
      .stroke(ink(1.4));
    for (const s of [-1, 1]) g.circle(x + s * 2.8, y - 1, 1.3).fill(LINE);
    g.circle(x, y + 5.5, 2.4).fill(court.gem);
  }
  return g;
}

export function drawRoyalThrone(half: number, pet: string, petHeight: number): Container {
  const court = COURTS[pet] ?? COURTS.slime;
  const top = -Math.max(128, petHeight * 1.2 + 16);
  const w = half + 10;
  const view = new Container();

  const banners = new Container();
  for (const s of [-1, 1]) banners.addChild(banner(court, s * (w + 26), top + 22));

  /** The back: a gothic arch; `inset` draws the same shape smaller. */
  const arch = (g: Graphics, inset: number): Graphics => {
    const x = w - inset;
    const y = top + inset;
    return g
      .moveTo(-x, -16)
      .lineTo(-x, y + 30)
      .bezierCurveTo(-x, y + 12, -x * 0.7, y + 20, -x * 0.55, y + 8)
      .bezierCurveTo(-x * 0.35, y + 2, -x * 0.1, y - 4, 0, y - 14 + inset * 0.6)
      .bezierCurveTo(x * 0.1, y - 4, x * 0.35, y + 2, x * 0.55, y + 8)
      .bezierCurveTo(x * 0.7, y + 20, x, y + 12, x, y + 30)
      .lineTo(x, -16)
      .closePath();
  };
  const back = new Graphics();
  arch(back, -3).fill(STONE).stroke(ink(2.8));
  arch(back, 1.5).stroke({ width: 2.6, color: GOLD });
  arch(back, 6).fill(STONE_LIGHT).stroke({ width: 1.2, color: DEEP });
  arch(back, 10).fill(court.velvet).stroke({ width: 2.4, color: GOLD });
  // Diamond tufting: two sets of creases with a gold button where they cross.
  const left = -w + 14;
  const right = w - 14;
  const from = top + 30;
  const to = -30;
  const gap = 15;
  for (let y = from, row = 0; y <= to; y += gap, row++) {
    for (let x = left + (row % 2 ? gap / 2 : 0); x <= right; x += gap) {
      for (const s of [-1, 1]) {
        const nx = x + (s * gap) / 2;
        if (nx < left - 1 || nx > right + 1 || y + gap > to) continue;
        back.moveTo(x, y).lineTo(nx, y + gap);
      }
    }
  }
  back.stroke({ width: 1.5, color: court.fold, cap: "round" });
  for (let y = from, row = 0; y <= to; y += gap, row++)
    for (let x = left + (row % 2 ? gap / 2 : 0); x <= right; x += gap) back.circle(x, y, 1.7).fill(LIGHT);
  back
    .moveTo(-w + 13, top + 52)
    .quadraticCurveTo(-w + 13, top + 30, -w + 30, top + 22)
    .stroke({ width: 2.2, color: court.sheen, alpha: 0.85, cap: "round" });

  // The pillars at its sides, and the crest above.
  const gilt = new Graphics();
  for (const s of [-1, 1]) {
    const x = s * (w + 7);
    gilt
      .roundRect(x - 5, top + 26, 10, -top - 40, 2)
      .fill(STONE)
      .stroke(ink(2));
    gilt.rect(x - 1, top + 34, 2, -top - 60).fill(GOLD);
    for (const y of [top + 26, (top - 20) / 2])
      gilt
        .roundRect(x - 7, y, 14, 7, 2.5)
        .fill(GOLD)
        .stroke(ink(1.6));
    spire(gilt, x, top + 27, 1);
    scroll(gilt, s * (w - 4), top + 24, s, 0.62);
  }
  const c = top - 14;
  for (const s of [-1, 1]) {
    scroll(gilt, s * 3, c + 8, s, 1.15);
    scroll(gilt, s * 8, c + 17, s, 0.85);
  }
  spire(gilt, 0, c + 3, 1.15);
  gilt
    .circle(0, c + 11, 9)
    .fill(GOLD)
    .stroke(ink(2));
  gemstone(gilt, 0, c + 11, 5, court.gem);

  // Steps of black marble, with the carpet running down them.
  const floor = new Graphics();
  for (const [x, y] of [
    [half + 34, -8],
    [half + 27, -15],
  ]) {
    floor
      .roundRect(-x, y, x * 2, 8, 2)
      .fill(STONE)
      .stroke(ink(2));
    floor.rect(-x + 2, y + 1, x * 2 - 4, 1.6).fill(GOLD);
    floor
      .moveTo(-x + 8, y + 7)
      .lineTo(-x + 14, y + 3)
      .moveTo(x - 16, y + 7)
      .lineTo(x - 10, y + 3.5)
      .stroke({ width: 0.9, color: STONE_LIGHT });
  }
  const run = half * 0.62;
  floor
    .poly([-run + 3, -15, run - 3, -15, run + 5, 2, -run - 5, 2])
    .fill(court.velvet)
    .stroke(ink(1.6));
  for (const s of [-1, 1]) floor.moveTo(s * (run - 6), -14).lineTo(s * (run - 1), 1);
  floor.stroke({ width: 1.8, color: GOLD });
  gemstone(floor, 0, -4, 3, GOLD);

  // The apron under the seat, the cushion and its fringe.
  const seat = new Graphics();
  seat
    .roundRect(-half - 10, -18, half * 2 + 20, 7, 2)
    .fill(STONE)
    .stroke(ink(2));
  seat
    .roundRect(-half - 8, -28, half * 2 + 16, 13, 6)
    .fill(court.velvet)
    .stroke(ink(2.2));
  seat.ellipse(0, -26, half + 2, 4.2).fill(court.sheen);
  seat.rect(-half - 6, -18, half * 2 + 12, 2.4).fill(GOLD);
  for (const s of [-1, 1]) scroll(seat, s * 3, -12, s, 0.8);
  gemstone(seat, 0, -12, 3.4, court.gem);

  // Armrests: a marble post for each guardian, and a velvet pad on top.
  const arms = new Graphics();
  const guards = new Container();
  for (const s of [-1, 1]) {
    const x = s * (half + 18);
    arms
      .roundRect(x - 10, -42, 20, 29, 3)
      .fill(STONE)
      .stroke(ink(2));
    arms
      .roundRect(x - 12, -16, 24, 6, 2)
      .fill(GOLD)
      .stroke(ink(1.6));
    arms
      .roundRect(x - 12, -46, 24, 6, 2)
      .fill(GOLD)
      .stroke(ink(1.6));
    arms
      .roundRect(x - 10.5, -52, 21, 7, 3.4)
      .fill(court.velvet)
      .stroke(ink(1.8));
    arms.roundRect(x - 7, -50.6, 10, 1.8, 0.9).fill({ color: court.sheen, alpha: 0.9 });
    guards.addChild(guardian(court, x, -29));
  }
  view.addChild(banners, back, gilt, floor, seat, arms, guards);
  return view;
}
