/** What Gloop's hobbies are drawn with: cave finds, a storm in a bubble, a town, a wolf made of shadow and a pair of wings. */
import { Container, Graphics } from "pixi.js";

import { flame, glow, TAU } from "./showKit";

const INK = 0x1a2140;
const pen = (width: number, color: number) => ({ width, color, cap: "round", join: "round" }) as const;

// --- The cave --------------------------------------------------------------------------

/** One crystal growing up from (0, 0), with a lit side, a dark side and a ridge. */
function shard(g: Graphics, x: number, tall: number, wide: number, lean: number, tone: readonly number[]): void {
  const top = { x: x + lean, y: -tall };
  const neck = tall * 0.74;
  g.poly([x - wide, 0, x - wide * 0.9 + lean * 0.74, -neck, top.x, top.y, x + lean * 0.7, -neck * 0.92, x, 0])
    .fill(tone[1])
    .poly([x + wide, 0, x + wide * 0.9 + lean * 0.74, -neck, top.x, top.y, x + lean * 0.7, -neck * 0.92, x, 0])
    .fill(tone[0])
    .poly([
      x - wide * 0.62,
      -tall * 0.16,
      x - wide * 0.56 + lean * 0.6,
      -neck * 0.86,
      x - wide * 0.3 + lean * 0.5,
      -neck * 0.5,
    ])
    .fill({ color: 0xffffff, alpha: 0.6 })
    .poly([
      x - wide,
      0,
      x - wide * 0.9 + lean * 0.74,
      -neck,
      top.x,
      top.y,
      x + wide * 0.9 + lean * 0.74,
      -neck,
      x + wide,
      0,
    ])
    .stroke(pen(2, tone[2]));
}

const BLUE_ORE = [0x4f8fe0, 0x9fdcff, 0x24498f] as const;
const VIOLET_ORE = [0x7a5fd6, 0xc9b6ff, 0x3d2a86] as const;

/** A cluster of glowing ore. */
export function drawOre(violet = false): Graphics {
  const tone = violet ? VIOLET_ORE : BLUE_ORE;
  const g = new Graphics()
    .ellipse(0, -18, 40, 34)
    .fill({ color: tone[1], alpha: 0.12 })
    .ellipse(0, -16, 27, 24)
    .fill({ color: tone[1], alpha: 0.16 });
  shard(g, -14, 25, 6, -8, tone);
  shard(g, 15, 21, 6, 9, tone);
  shard(g, 0, 44, 9, 1, tone);
  shard(g, -6, 15, 4.5, -3, tone);
  shard(g, 9, 13, 4.5, 3, tone);
  return g.ellipse(0, 0, 25, 4.4).fill(0x4a5272).stroke(pen(2, INK));
}

/** A herb that glows in the dark. */
export function drawHerb(): Graphics {
  const g = new Graphics().ellipse(0, -20, 26, 26).fill({ color: 0xb6ffd9, alpha: 0.16 });
  for (const [turn, long] of [
    [-0.95, 24],
    [0.95, 24],
    [-0.42, 32],
    [0.42, 32],
    [0, 37],
  ]) {
    const x = Math.sin(turn) * long;
    const y = -Math.cos(turn) * long;
    const side = { x: Math.cos(turn) * 6, y: Math.sin(turn) * 6 };
    g.moveTo(0, 0)
      .quadraticCurveTo(x * 0.5 - side.x, y * 0.5 - side.y, x, y)
      .quadraticCurveTo(x * 0.5 + side.x, y * 0.5 + side.y, 0, 0)
      .fill(turn === 0 ? 0x8ff0b8 : 0x5fd69a)
      .stroke(pen(1.8, 0x1f7a55))
      .moveTo(0, 0)
      .lineTo(x * 0.8, y * 0.8)
      .stroke(pen(1.2, 0xd6ffe8));
  }
  for (const [x, y] of [
    [-13, -33],
    [13, -33],
    [0, -43],
  ])
    g.circle(x, y, 6)
      .fill({ color: 0xffffff, alpha: 0.35 })
      .circle(x, y, 3.2)
      .fill(0xf6fffb)
      .stroke(pen(1.2, 0x59b58c));
  return g;
}

/** A sweet from another world, still in its wrapper. The rarest find of all. */
export function drawPudding(): Graphics {
  return new Graphics()
    .ellipse(0, -2, 22, 5)
    .fill(0xf6f1ff)
    .stroke(pen(2, INK))
    .poly([-16, -4, -11, -25, 11, -25, 16, -4])
    .fill(0xffdf8a)
    .stroke(pen(2, 0x8a5a1e))
    .moveTo(-12.4, -19)
    .lineTo(-11, -25)
    .quadraticCurveTo(0, -30, 11, -25)
    .lineTo(12.4, -19)
    .quadraticCurveTo(8, -14, 4.4, -18)
    .quadraticCurveTo(0, -12, -4, -18)
    .quadraticCurveTo(-8, -15, -12.4, -19)
    .fill(0xa9592a)
    .stroke(pen(1.6, 0x6e3516))
    .circle(0, -31, 4.4)
    .fill(0xe8475c)
    .stroke(pen(1.6, 0x8e1f36))
    .ellipse(-7, -11, 1.8, 4.4)
    .fill({ color: 0xffffff, alpha: 0.7 });
}

/** The ring that turns around something while it's being understood. */
export function drawScan(radius: number, color: number): Graphics {
  const g = new Graphics();
  for (const [r, from, long, width] of [
    [1, 0, 1.5, 2.4],
    [1, 2.1, 1.5, 2.4],
    [1, 4.2, 1.5, 2.4],
    [0.8, 0.8, 4.4, 1.4],
  ])
    g.moveTo(Math.cos(from) * radius * r, Math.sin(from) * radius * r)
      .arc(0, 0, radius * r, from, from + long)
      .stroke({ width, color, alpha: 0.95, cap: "round" });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    g.moveTo(Math.cos(a) * radius * 1.06, Math.sin(a) * radius * 1.06)
      .lineTo(Math.cos(a) * radius * 1.2, Math.sin(a) * radius * 1.2)
      .stroke({ width: 2, color, cap: "round" });
  }
  return g;
}

// --- The storm --------------------------------------------------------------------------

/** A very small storm dragon with a very large opinion of itself. Its middle is at (0, 0). */
export function drawDragon(): {
  view: Container;
  wings: readonly [Container, Container];
  book: Container;
  jaw: Graphics;
} {
  const scale = 0x3b3f66;
  const dark = 0x262a48;
  const line = pen(2, 0x12142a);
  const wing = (): Graphics =>
    new Graphics()
      .moveTo(0, 0)
      .bezierCurveTo(6, -18, 20, -27, 33, -25)
      .quadraticCurveTo(29, -17, 31, -8)
      .quadraticCurveTo(24, -11, 20, -2)
      .quadraticCurveTo(12, -5, 1, 7)
      .closePath()
      .fill(0x6a5fc0)
      .stroke(line)
      .moveTo(3, -2)
      .quadraticCurveTo(14, -17, 29, -22)
      .moveTo(3, 0)
      .quadraticCurveTo(14, -9, 27, -11)
      .stroke(pen(1.3, 0x3c3488));
  const right = new Container({ children: [wing()] });
  const left = new Container({ children: [wing()] });
  right.position.set(9, 2);
  left.position.set(-9, 2);
  left.scale.x = -1;
  const body = new Graphics()
    // Tail, body and folded arms.
    .moveTo(6, 22)
    .bezierCurveTo(26, 28, 30, 14, 22, 8)
    .bezierCurveTo(24, 16, 16, 18, 8, 12)
    .fill(scale)
    .stroke(line)
    .poly([22, 8, 17, 0, 27, 3])
    .fill(0xffcf4d)
    .stroke(line)
    .ellipse(0, 13, 14, 14)
    .fill(scale)
    .stroke(line)
    .ellipse(0, 16, 8.6, 10)
    .fill(0xe0b567);
  for (const y of [11, 16, 21])
    body
      .moveTo(-7, y)
      .quadraticCurveTo(0, y + 2.4, 7, y)
      .stroke(pen(1.3, 0x9a7331));
  body
    .ellipse(-7.6, 26, 6, 3.6)
    .ellipse(7.6, 26, 6, 3.6)
    .fill(dark)
    .stroke(line)
    .moveTo(-12, 9)
    .quadraticCurveTo(-3, 15, 6, 10.4)
    .stroke(pen(7.4, 0x12142a))
    .moveTo(12, 9)
    .quadraticCurveTo(3, 15, -6, 10.4)
    .stroke(pen(7.4, 0x12142a))
    .moveTo(-12, 9)
    .quadraticCurveTo(-3, 15, 6, 10.4)
    .moveTo(12, 9)
    .quadraticCurveTo(3, 15, -6, 10.4)
    .stroke(pen(4, dark));
  const jaw = new Graphics()
    .moveTo(-8, -2)
    .quadraticCurveTo(0, 9, 8, -2)
    .closePath()
    .fill(0xb23a55)
    .stroke(line)
    .poly([-5.6, -1.8, -4, 1.6, -2.4, -1.8])
    .poly([5.6, -1.8, 4, 1.6, 2.4, -1.8])
    .fill(0xffffff);
  const head = new Graphics();
  for (const side of [-1, 1])
    head
      .moveTo(side * 8, -21)
      .quadraticCurveTo(side * 14, -35, side * 25, -36)
      .quadraticCurveTo(side * 20, -28, side * 16, -16)
      .closePath()
      .fill(0xffdf8a)
      .stroke(line)
      .poly([side * 16, -12, side * 27, -14, side * 17, -5])
      .fill(scale)
      .stroke(line);
  head
    .ellipse(0, -11, 18, 14)
    .fill(scale)
    .stroke(line)
    .poly([-4, -24.6, 0, -33, 4, -24.6])
    .fill(0x6a5fc0)
    .stroke(line)
    .ellipse(0, -4.6, 11, 6.6)
    .fill(0x565b8a)
    .circle(-3.4, -7, 1)
    .circle(3.4, -7, 1)
    .fill(0x12142a);
  for (const side of [-1, 1])
    head
      .ellipse(side * 8.6, -13, 4.4, 4.2)
      .fill(0xffd84d)
      .stroke(pen(1.2, 0x12142a))
      .ellipse(side * 8.2, -12.8, 1.4, 3.6)
      .fill(0x12142a)
      .circle(side * 8.6 - 1.4, -14.6, 1)
      .fill(0xffffff)
      .moveTo(side * 3.6, -17.4)
      .lineTo(side * 13.6, -19.4)
      .stroke(pen(2.6, 0x12142a));
  // The comic it found in there.
  const book = new Container({
    children: [
      new Graphics()
        .poly([0, 6, -17, 2, -17, 21, 0, 25])
        .fill(0xffb03a)
        .poly([0, 6, 17, 2, 17, 21, 0, 25])
        .fill(0xf0862e)
        .poly([-17, 2, 0, 6, 17, 2, 17, 21, 0, 25, -17, 21])
        .stroke(line)
        .star(-8.6, 13, 5, 5, 2.4)
        .fill(0xffffff)
        .circle(8.6, 13, 4)
        .fill(0x9fdcff)
        .stroke(pen(1.2, 0x12142a)),
    ],
  });
  book.visible = false;
  return { view: new Container({ children: [left, right, body, jaw, head, book] }), wings: [left, right], book, jaw };
}

/** The bubble that keeps the storm in, with writing going round it. */
export function drawPrison(radius: number): { view: Container; runes: Container } {
  const runes = new Container();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const rune = new Graphics();
    if (i % 3 === 0) rune.poly([-4, 0, 0, -5, 4, 0, 0, 5]);
    else if (i % 3 === 1) rune.moveTo(-3, -4).lineTo(3, 0).lineTo(-3, 4);
    else rune.circle(0, 0, 3.2).moveTo(0, -6).lineTo(0, 6);
    rune.stroke(pen(1.6, 0xffe28a));
    rune.position.set(Math.cos(a) * radius * 0.86, Math.sin(a) * radius * 0.86);
    rune.rotation = a;
    runes.addChild(rune);
  }
  const glass = new Graphics()
    .circle(0, 0, radius * 1.18)
    .fill({ color: 0x8f8bff, alpha: 0.12 })
    .circle(0, 0, radius)
    .fill({ color: 0x4a55b8, alpha: 0.34 })
    .stroke({ width: 3, color: 0xb9c4ff });
  const shine = new Graphics()
    .arc(0, 0, radius * 0.82, -2.6, -1.9)
    .stroke({ width: radius * 0.09, color: 0xffffff, alpha: 0.8, cap: "round" })
    .arc(0, 0, radius * 0.82, 0.5, 0.8)
    .stroke({ width: radius * 0.06, color: 0xffffff, alpha: 0.5, cap: "round" });
  return { view: new Container({ children: [glass, runes, shine] }), runes };
}

// --- The town ---------------------------------------------------------------------------

/** A timber house standing on (0, 0). */
export function drawHouse(roof: number, wide: number, tall: number, shop: boolean): Graphics {
  const w = wide / 2;
  const wood = 0x8a5a3a;
  const line = pen(2.2, INK);
  const g = new Graphics()
    .rect(w * 0.38, -tall - w * 0.72, 9, 20)
    .fill(0xb0a7b8)
    .stroke(line)
    .rect(-w, -tall, wide, tall)
    .fill(0xfff1d6)
    .stroke(line)
    // Shade under the eaves, then the beams.
    .rect(-w + 1, -tall + 1, wide - 2, 7)
    .fill({ color: 0xc9a27c, alpha: 0.5 })
    .rect(-w, -tall, 5, tall)
    .rect(w - 5, -tall, 5, tall)
    .rect(-w, -tall * 0.52, wide, 4.4)
    .fill(wood)
    .rect(-w - 2, -5, wide + 4, 6)
    .fill(0x9aa2b8)
    .stroke(line)
    .poly([-w - 9, -tall + 3, -w * 0.34, -tall - w * 0.86, w * 0.34, -tall - w * 0.86, w + 9, -tall + 3])
    .fill(roof)
    .stroke(line);
  // Tiles.
  for (let row = 1; row < 4; row++) {
    const y = -tall + 3 - (w * 0.86 * row) / 4;
    const half = w + 9 - ((w * 0.66 + 9) * row) / 4;
    g.moveTo(-half + 3, y);
    for (let x = -half + 3; x < half - 6; x += 9) g.quadraticCurveTo(x + 4.5, y + 5, x + 9, y);
    g.stroke(pen(1.3, 0x1a2140)).stroke({ width: 1.3, color: 0x1a2140, alpha: 0.4 });
  }
  g.roundRect(-w * 0.62, -24, 15, 24, 6)
    .fill(wood)
    .stroke(line)
    .circle(-w * 0.62 + 11.4, -11, 1.5)
    .fill(0xffd35c)
    .roundRect(w * 0.1, -25, 15, 14, 2)
    .fill(0xffe28a)
    .stroke(line)
    .moveTo(w * 0.1 + 7.5, -25)
    .lineTo(w * 0.1 + 7.5, -11)
    .moveTo(w * 0.1, -18)
    .lineTo(w * 0.1 + 15, -18)
    .stroke(pen(1.5, INK));
  if (tall > 52)
    g.roundRect(-8, -tall + 9, 16, 13, 6)
      .fill(0xffe28a)
      .stroke(line)
      .rect(-11, -tall + 22, 22, 4)
      .fill(wood)
      .circle(-6, -tall + 21, 2.8)
      .circle(0, -tall + 20.4, 2.8)
      .circle(6, -tall + 21, 2.8)
      .fill(0xff8fb0);
  if (shop) {
    // A striped awning, and a sign with the only thing it sells.
    for (let i = 0; i < 6; i++)
      g.poly([
        -w - 5 + ((wide + 10) / 6) * i,
        -28,
        -w - 5 + ((wide + 10) / 6) * (i + 1),
        -28,
        -w - 9 + ((wide + 18) / 6) * (i + 1),
        -36 + 18,
        -w - 9 + ((wide + 18) / 6) * i,
        -36 + 18,
      ]).fill(i % 2 ? 0xffffff : 0x4aa6e0);
    g.poly([-w - 5, -28, w + 5, -28, w + 9, -18, -w - 9, -18]).stroke(line);
  }
  return g;
}

const CITIZENS = [0x9fdcff, 0xffb3cf, 0xb8f0c0, 0xffdf8a, 0xd0bdff] as const;

/** A citizen: a slime the size of a dumpling, some of them with a hat. */
export function drawCitizen(kind: number): Graphics {
  const color = CITIZENS[kind % CITIZENS.length];
  const g = new Graphics()
    .moveTo(-11, -3)
    .bezierCurveTo(-12, -15, -5, -18, 0, -18)
    .bezierCurveTo(5, -18, 12, -15, 11, -3)
    .quadraticCurveTo(0, 2, -11, -3)
    .fill(color)
    .stroke(pen(1.8, INK))
    .ellipse(-4.6, -13, 3, 1.6)
    .fill({ color: 0xffffff, alpha: 0.85 })
    .ellipse(-3.6, -7.4, 1.2, 1.9)
    .ellipse(3.6, -7.4, 1.2, 1.9)
    .fill(INK)
    .moveTo(-1.6, -4.6)
    .quadraticCurveTo(0, -3.2, 1.6, -4.6)
    .stroke(pen(1.2, INK));
  if (kind % 3 === 0)
    g.poly([-7, -16, 7, -16, 1, -28]).fill(0xd8505e).stroke(pen(1.8, INK)).circle(1, -28, 2.4).fill(0xffffff);
  else if (kind % 3 === 1)
    g.ellipse(0, -16.4, 11, 2.8)
      .fill(0xf0cd7c)
      .stroke(pen(1.6, INK))
      .ellipse(0, -19, 5.6, 3.6)
      .fill(0xf0cd7c)
      .stroke(pen(1.6, INK));
  return g;
}

/** The town's flag, on its pole; the cloth waves from the left edge. */
export function drawFlag(): { view: Container; cloth: Graphics } {
  const cloth = new Graphics();
  cloth.position.set(3, -118);
  return {
    view: new Container({
      children: [
        new Graphics()
          .rect(-2, -122, 4, 122)
          .fill(0xb8895a)
          .stroke(pen(1.8, INK))
          .circle(0, -125, 4.4)
          .fill(0xffd35c)
          .stroke(pen(1.8, INK)),
        cloth,
      ],
    }),
    cloth,
  };
}

export function waveFlag(cloth: Graphics, ms: number): void {
  const w = 54;
  const h = 32;
  const y = (x: number): number => Math.sin(x / 13 - ms / 170) * 3.4 * (x / w);
  cloth.clear().moveTo(0, 0);
  for (let x = 6; x <= w; x += 6) cloth.lineTo(x, y(x));
  cloth.lineTo(w - 9, h / 2 + y(w - 9)).lineTo(w, h + y(w));
  for (let x = w - 6; x >= 0; x -= 6) cloth.lineTo(x, h + y(x));
  const mid = y(22);
  cloth
    .closePath()
    .fill(0x3f7fd0)
    .stroke(pen(2, INK))
    .moveTo(12, 21 + mid)
    .bezierCurveTo(12, 9 + mid, 32, 9 + mid, 32, 21 + mid)
    .quadraticCurveTo(22, 25 + mid, 12, 21 + mid)
    .fill(0xeaf8ff)
    .circle(19, 17.4 + mid, 1.3)
    .circle(25, 17.4 + mid, 1.3)
    .fill(INK);
}

export function drawLantern(color: number): Graphics {
  return new Graphics()
    .circle(0, 9, 15)
    .fill({ color, alpha: 0.2 })
    .moveTo(0, 0)
    .lineTo(0, 4)
    .stroke(pen(1.4, INK))
    .ellipse(0, 10, 6.4, 7)
    .fill(color)
    .stroke(pen(1.6, INK))
    .ellipse(-1.4, 9, 2, 4)
    .fill({ color: 0xffffff, alpha: 0.6 })
    .rect(-3, 2.4, 6, 2)
    .rect(-3, 16, 6, 2)
    .fill(INK);
}

export function drawCrown(): Graphics {
  return new Graphics()
    .poly([-13, 0, -15, -14, -7, -7, 0, -18, 7, -7, 15, -14, 13, 0])
    .fill(0xffd35c)
    .stroke(pen(2, 0x8a5a1e))
    .circle(-15, -15, 2.4)
    .circle(0, -19, 2.6)
    .circle(15, -15, 2.4)
    .fill(0xffffff)
    .stroke(pen(1.4, 0x8a5a1e))
    .circle(0, -5, 2.6)
    .fill(0x4aa6e0);
}

// --- The wolf ---------------------------------------------------------------------------

const FUR = 0x2f3560;
const DEEP = 0x20254a;
const TIP = 0x8ea2ee;

/** A wolf that lives in a shadow: sitting, facing right, paws on (0, 0). */
export function drawWolf(): {
  view: Container;
  tail: Container;
  head: Container;
  mood(happy: boolean): void;
} {
  const line = pen(2.4, 0x10132c);
  const tail = new Container({
    children: [
      new Graphics()
        .moveTo(0, 4)
        .bezierCurveTo(-16, 10, -40, 2, -47, -26)
        .bezierCurveTo(-50, -40, -42, -52, -34, -58)
        .bezierCurveTo(-35, -48, -30, -46, -26, -48)
        .bezierCurveTo(-28, -36, -22, -34, -18, -35)
        .bezierCurveTo(-20, -22, -10, -14, 4, -14)
        .closePath()
        .fill(FUR)
        .stroke(line)
        .moveTo(-34, -58)
        .bezierCurveTo(-42, -52, -49, -40, -47, -28)
        .quadraticCurveTo(-41, -34, -39, -30)
        .quadraticCurveTo(-36, -39, -32, -38)
        .quadraticCurveTo(-31, -46, -34, -58)
        .fill(TIP),
    ],
  });
  tail.position.set(-24, -10);
  const body = new Graphics()
    .moveTo(-30, -2)
    .bezierCurveTo(-42, -26, -24, -56, 0, -76)
    .bezierCurveTo(12, -84, 30, -72, 28, -50)
    .bezierCurveTo(27, -34, 24, -20, 24, -2)
    .closePath()
    .fill(FUR)
    .stroke(line)
    // Far leg, haunch, near leg.
    .roundRect(17, -34, 11, 34, 5)
    .fill(DEEP)
    .stroke(line)
    .moveTo(-32, -3)
    .bezierCurveTo(-36, -28, -10, -34, -3, -16)
    .quadraticCurveTo(0, -6, -3, -2)
    .closePath()
    .fill(FUR)
    .stroke(line)
    .roundRect(-14, -8, 20, 8, 4)
    .fill(FUR)
    .stroke(line)
    .roundRect(6, -42, 12, 42, 5.6)
    .fill(FUR)
    .stroke(line)
    .roundRect(5, -8, 17, 8, 4)
    .fill(FUR)
    .stroke(line)
    .moveTo(-20, -30)
    .quadraticCurveTo(-24, -40, -14, -52)
    .stroke(pen(2, TIP));
  // The mane, in tufts that fall over the chest.
  const mane = new Graphics()
    .moveTo(-10, -78)
    .quadraticCurveTo(-24, -66, -22, -54)
    .quadraticCurveTo(-16, -58, -13, -54)
    .quadraticCurveTo(-14, -44, -8, -38)
    .quadraticCurveTo(-4, -46, 1, -44)
    .quadraticCurveTo(4, -34, 13, -27)
    .quadraticCurveTo(15, -37, 21, -38)
    .quadraticCurveTo(28, -34, 33, -38)
    .quadraticCurveTo(38, -58, 27, -76)
    .closePath()
    .fill(0x454d86)
    .stroke(line)
    .moveTo(12, -34)
    .quadraticCurveTo(13, -48, 20, -56)
    .quadraticCurveTo(28, -48, 28, -42)
    .quadraticCurveTo(20, -44, 12, -34)
    .fill(0xc8d2ff);
  const ear = (x: number, tilt: number): Graphics => {
    const g = new Graphics()
      .moveTo(-8, 4)
      .quadraticCurveTo(-6, -16, 2, -25)
      .quadraticCurveTo(10, -12, 9, 5)
      .closePath()
      .fill(FUR)
      .stroke(line)
      .moveTo(-3, 1)
      .quadraticCurveTo(-1, -10, 2, -16)
      .quadraticCurveTo(6, -8, 5, 2)
      .closePath()
      .fill(TIP);
    g.position.set(x, -15);
    g.rotation = tilt;
    return g;
  };
  const skull = new Graphics()
    .moveTo(-17, 0)
    .bezierCurveTo(-20, -20, 6, -28, 16, -13)
    .quadraticCurveTo(22, -8, 33, -5)
    .bezierCurveTo(39, -3, 38, 5, 31, 6.4)
    .quadraticCurveTo(20, 10, 11, 13)
    .bezierCurveTo(0, 18, -14, 14, -17, 0)
    .closePath()
    .fill(FUR)
    .stroke(line)
    .moveTo(31, 6.4)
    .quadraticCurveTo(20, 10, 11, 13)
    .bezierCurveTo(4, 16, -6, 15, -11, 10)
    .quadraticCurveTo(0, 9, 6, 3)
    .quadraticCurveTo(17, 3, 31, 6.4)
    .fill(0xc8d2ff)
    .ellipse(35, -2.4, 4, 3.2)
    .fill(0x10132c)
    // One short silver horn.
    .poly([4, -20, 15, -39, 12.4, -17])
    .fill(0xe9edff)
    .stroke(line)
    .moveTo(7.4, -24)
    .lineTo(12.6, -23)
    .moveTo(9.6, -29)
    .lineTo(13, -28)
    .stroke(pen(1.4, 0x9aa6d8));
  const sharp = new Graphics()
    .moveTo(4, -6)
    .quadraticCurveTo(10, -11, 15, -5)
    .quadraticCurveTo(10, -2.6, 4, -6)
    .fill(0xffd84d)
    .stroke(pen(1.6, 0x10132c))
    .ellipse(10.4, -6, 1.6, 2.6)
    .fill(0x10132c)
    .moveTo(16, 6)
    .quadraticCurveTo(24, 8, 31, 5)
    .stroke(pen(1.8, 0x10132c));
  const glad = new Graphics()
    .moveTo(4, -5)
    .quadraticCurveTo(9.4, -11, 15, -5)
    .stroke(pen(2.6, 0xffd84d))
    .moveTo(13, 6)
    .quadraticCurveTo(22, 9, 31, 5)
    .quadraticCurveTo(26, 17, 18, 14)
    .quadraticCurveTo(13, 11, 13, 6)
    .fill(0x8e2f4c)
    .stroke(pen(1.8, 0x10132c))
    .moveTo(20, 11)
    .quadraticCurveTo(28, 11, 27, 20)
    .quadraticCurveTo(22, 23, 19, 17)
    .closePath()
    .fill(0xff8fa8)
    .stroke(pen(1.6, 0x10132c));
  glad.visible = false;
  const head = new Container({ children: [ear(-9, -0.42), ear(5, -0.12), skull, sharp, glad] });
  head.position.set(14, -86);
  return {
    view: new Container({ children: [tail, body, mane, head] }),
    tail,
    head,
    mood: (happy) => {
      glad.visible = happy;
      sharp.visible = !happy;
    },
  };
}

// --- The flame and the wings -----------------------------------------------------------------

export const BLACK_FIRE = [0x7a4dff, 0x3a1f7a, 0x120a24] as const;

/** Black fire in a ball, with a violet edge. */
export function drawFireball(radius: number): { view: Container; tongues: Graphics[] } {
  const view = new Container({ children: [glow(radius * 2.4, BLACK_FIRE[0], 0x120a24)] });
  const tongues = Array.from({ length: 7 }, (_, i) => {
    const tongue = flame(radius * (i % 2 ? 1.45 : 1.15), BLACK_FIRE);
    tongue.rotation = (i / 7) * TAU;
    view.addChild(tongue);
    return tongue;
  });
  view.addChild(
    new Graphics()
      .circle(0, 0, radius * 0.72)
      .fill(0x120a24)
      .stroke({ width: radius * 0.12, color: 0xb79bff })
      .moveTo(Math.cos(-2.6) * radius * 0.44, Math.sin(-2.6) * radius * 0.44)
      .arc(0, 0, radius * 0.44, -2.6, -1.4)
      .stroke({ width: radius * 0.12, color: 0xe6dcff, cap: "round" }),
  );
  return { view, tongues };
}

/** Something that volunteered: a straw dummy with a very calm face. Stands on (0, 0). */
export function drawDummy(): Graphics {
  const line = pen(2.2, INK);
  return new Graphics()
    .rect(-3, -30, 6, 30)
    .fill(0x8a5a3a)
    .stroke(line)
    .roundRect(-31, -57, 62, 7, 3)
    .fill(0x8a5a3a)
    .stroke(line)
    .poly([-31, -60, -41, -63, -38, -54, -42, -46, -31, -48])
    .poly([31, -60, 41, -63, 38, -54, 42, -46, 31, -48])
    .fill(0xf0cd7c)
    .stroke(line)
    .roundRect(-17, -67, 34, 41, 11)
    .fill(0xf0cd7c)
    .stroke(line)
    .circle(0, -46, 10)
    .fill(0xffffff)
    .stroke(pen(2.6, 0xd8505e))
    .circle(0, -46, 4)
    .fill(0xd8505e)
    .circle(0, -81, 16)
    .fill(0xf7dc9a)
    .stroke(line)
    .rect(-14, -70, 28, 5)
    .fill(0x4aa6e0)
    .stroke(line)
    .circle(-5.4, -83, 1.9)
    .circle(5.4, -83, 1.9)
    .fill(INK)
    .moveTo(-3.6, -77)
    .lineTo(3.6, -77)
    .stroke(pen(1.8, INK))
    .moveTo(-6, -96)
    .lineTo(-10, -104)
    .moveTo(0, -97)
    .lineTo(1, -107)
    .moveTo(6, -96)
    .lineTo(11, -103)
    .stroke(pen(3, 0xf0cd7c));
}

/** One wing, spreading to the right from its shoulder at (0, 0). */
export function drawWing(): Graphics {
  const line = pen(2.4, 0x0d0a1e);
  return new Graphics()
    .moveTo(0, 0)
    .bezierCurveTo(12, -34, 38, -66, 78, -76)
    .bezierCurveTo(88, -58, 98, -40, 100, -14)
    .quadraticCurveTo(88, -26, 78, -20)
    .quadraticCurveTo(80, -2, 72, 14)
    .quadraticCurveTo(62, -4, 50, 0)
    .quadraticCurveTo(48, 14, 38, 24)
    .quadraticCurveTo(30, 6, 0, 14)
    .closePath()
    .fill(0x2a2350)
    .stroke(line)
    .moveTo(12, 2)
    .bezierCurveTo(24, -28, 46, -52, 74, -64)
    .bezierCurveTo(82, -48, 89, -36, 92, -26)
    .quadraticCurveTo(80, -32, 71, -25)
    .quadraticCurveTo(72, -10, 69, 0)
    .quadraticCurveTo(58, -12, 45, -7)
    .quadraticCurveTo(42, 4, 36, 11)
    .quadraticCurveTo(28, -2, 12, 2)
    .fill(0x4f3f9c)
    .moveTo(4, 2)
    .bezierCurveTo(22, -30, 46, -56, 78, -76)
    .moveTo(46, -46)
    .quadraticCurveTo(70, -36, 78, -20)
    .moveTo(28, -28)
    .quadraticCurveTo(46, -18, 50, 0)
    .stroke(pen(3, 0x0d0a1e))
    .poly([78, -76, 82, -90, 87, -72])
    .fill(0xe9edff)
    .stroke(line);
}
