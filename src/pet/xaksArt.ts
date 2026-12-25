/** The props of a pirate's life: his ship, a very important straw hat, and everybody who shouldn't have come. */
import { Container, Graphics, Text } from "pixi.js";

import { L } from "../shared/i18n";
import { TAU } from "./showKit";
import { trace, XAKS } from "./xaksLook";

const { ink, gold, goldLine } = XAKS;
const pen = (color: number = ink, width = 2, alpha = 1) =>
  ({ width, color, alpha, join: "round", cap: "round" }) as const;

const WOOD = 0x8a4a2c;
const WOOD_LIGHT = 0xb56b3f;
const CRIMSON = 0xb01f2e;

/** Three scars and a drop of water: the flag of a good pirate. */
function drawEmblem(size: number, color = 0xffffff): Graphics {
  const s = size;
  const g = new Graphics()
    .moveTo(0, -s)
    .bezierCurveTo(s * 0.5, -s * 0.36, s * 0.84, 0, s * 0.84, s * 0.36)
    .bezierCurveTo(s * 0.84, s * 0.84, s * 0.46, s * 1.12, 0, s * 1.12)
    .bezierCurveTo(-s * 0.46, s * 1.12, -s * 0.84, s * 0.84, -s * 0.84, s * 0.36)
    .bezierCurveTo(-s * 0.84, 0, -s * 0.5, -s * 0.36, 0, -s)
    .fill(color);
  for (const x of [-0.06, 0.2, 0.46])
    g.moveTo(s * x, -s * 0.12)
      .lineTo(s * (x + 0.14), s * 0.62)
      .stroke({ width: s * 0.1, color: CRIMSON, cap: "round" });
  // Asleep, or smiling. Hard to tell with captains.
  return g
    .moveTo(-s * 0.56, s * 0.3)
    .quadraticCurveTo(-s * 0.36, s * 0.12, -s * 0.18, s * 0.3)
    .moveTo(-s * 0.28, s * 0.74)
    .quadraticCurveTo(0, s * 0.94, s * 0.3, s * 0.7)
    .stroke({ width: s * 0.1, color: ink, cap: "round" });
}

/** How high its deck is above the water line, at size 1. */
export const DECK = 34;

const HULL = 0x1f5c6b;
const HULL_DEEP = 0x143f4c;
const IVORY = 0xf6ecd8;
const CORAL = 0xe8735a;
const WHALE = 0x5d86b8;

/** A square sail full of wind, hanging from a yard in the middle of (x, y). */
function hoist(g: Graphics, x: number, y: number, wide: number, high: number): void {
  const [l, r, end] = [x - wide / 2, x + wide / 2, y + high];
  const belly = wide * 0.1;
  const outline = `M${l + 3},${y} L${r - 3},${y} C${r + belly},${y + high * 0.34} ${r + belly},${y + high * 0.7} ${r + 2},${end} Q${x + 4},${end - high * 0.2} ${l - 3},${end} C${l + belly},${y + high * 0.7} ${l + belly},${y + high * 0.3} ${l + 3},${y} Z`;
  trace(g, outline, IVORY);
  // The shade of its own fold, and the seams.
  trace(
    g,
    `M${l + 3},${y} L${l + wide * 0.2},${y} C${l + wide * 0.3},${y + high * 0.4} ${l + wide * 0.26},${y + high * 0.7} ${l + wide * 0.18},${end - high * 0.08} L${l - 3},${end} C${l + belly},${y + high * 0.7} ${l + belly},${y + high * 0.3} ${l + 3},${y} Z`,
    0xdccfb8,
  );
  for (const k of [0.36, 0.54, 0.72, 0.88]) {
    const at = l + wide * k;
    trace(
      g,
      `M${at},${y + 2} C${at + belly * 0.9},${y + high * 0.36} ${at + belly * 0.9},${y + high * 0.66} ${at + 1},${end - high * 0.11}`,
      undefined,
      pen(0xcabb9f, 1.1),
    );
  }
  // A wave along the hem.
  trace(
    g,
    `M${l},${end - 9} Q${x + 4},${end - high * 0.2 - 9} ${r + 4},${end - 9} L${r + 2},${end} Q${x + 4},${end - high * 0.2} ${l - 3},${end} Z`,
    0x4fb3bf,
  );
  trace(g, outline, undefined, pen(ink, 1.9));
  g.roundRect(l - 5, y - 4, wide + 10, 5, 2.5)
    .fill(WOOD)
    .stroke(pen(ink, 1.5));
}

/**
 * The Good Tide: three masts, more sail than sense and a whale at the prow.
 * It heads right, its water line at (0, 0). The sails go behind whoever's on
 * deck.
 */
export function drawShip(): { back: Container; front: Container; flag: Graphics } {
  const rig = new Graphics();
  trace(
    rig,
    "M-6,-292 L78,-40 M-6,-292 L-92,-52 M74,-236 L150,-62 M74,-236 L22,-40 M-88,-222 L-136,-66 M-88,-222 L-40,-40",
    undefined,
    pen(0x5a4632, 1.3),
  );
  for (const [x, top] of [
    [-88, -224],
    [74, -238],
    [-6, -296],
  ])
    rig
      .rect(x - 3.5, top, 7, -top - 30)
      .fill(WOOD)
      .stroke(pen(ink, 1.6));
  // The jib, then every sail from the stern to the bow.
  trace(rig, "M80,-214 Q128,-138 146,-70 Q118,-84 86,-88 Q92,-150 80,-214 Z", 0xe9dcc4, pen(ink, 1.7));
  for (const [x, y, wide, high] of [
    [-88, -206, 54, 48],
    [-88, -150, 68, 66],
    [74, -220, 58, 56],
    [74, -156, 74, 74],
    [-6, -274, 58, 50],
    [-6, -216, 82, 60],
    [-6, -148, 104, 84],
  ])
    hoist(rig, x, y, wide, high);
  const mark = drawEmblem(17, 0x58b9e8);
  mark.position.set(2, -187);
  // Crow's nests, for whoever drew the short straw.
  for (const [x, y] of [
    [-6, -280],
    [74, -226],
  ])
    trace(rig, `M${x - 11},${y} L${x + 11},${y} L${x + 8},${y + 9} L${x - 8},${y + 9} Z`, WOOD_LIGHT, pen(ink, 1.6));
  const flag = new Graphics();
  flag.position.set(-6, -296);
  const back = new Container({ children: [rig, mark, flag] });

  const hull = new Graphics();
  // The stern castle, with a light on in the captain's cabin.
  trace(hull, "M-148,-92 L-92,-86 L-88,-34 L-130,-30 Z", WOOD_LIGHT, pen(ink, 2.2));
  trace(hull, "M-153,-98 L-90,-91 L-91,-84 L-150,-90 Z", IVORY, pen(ink, 1.7));
  for (const x of [-134, -113]) {
    hull.roundRect(x, -78, 14, 20, 6).fill(0xffd98a).stroke(pen(goldLine, 2));
    trace(hull, `M${x + 7},-77 v18 M${x + 1},-68 h12`, undefined, pen(goldLine, 1.2));
  }
  const side =
    "M-136,-52 L-88,-46 L-82,-36 L74,-36 C100,-38 122,-46 146,-62 C146,-34 124,-6 92,10 L-98,10 C-122,-4 -132,-26 -136,-52 Z";
  trace(hull, side, HULL);
  trace(hull, "M-128,-18 Q-10,2 128,-24 C120,-10 108,2 92,10 L-98,10 C-114,2 -123,-8 -128,-18 Z", HULL_DEEP);
  trace(hull, "M-134,-40 Q-10,-20 140,-46 L137,-37 Q-10,-11 -132,-31 Z", IVORY, pen(ink, 1.4));
  trace(hull, "M-124,-13 Q-10,6 118,-18 M-112,-3 Q-10,11 102,-7 M-60,-34 v5 M20,-34 v5", undefined, pen(0x0e303b, 1.5));
  // Little waves painted along the ivory.
  for (let i = 0; i < 13; i++) {
    const x = -118 + i * 19;
    const y = -29 - ((x + 4) / 132) ** 2 * 11 + (x > 60 ? -1 : 0);
    trace(hull, `M${x},${y} q4.5,-6 9,0 q-4,-1.6 -5,1.6`, undefined, pen(CORAL, 1.8));
  }
  trace(hull, side, undefined, pen(ink, 2.4));
  for (const x of [-70, -30, 10, 50]) {
    hull.circle(x, -11, 6).fill(0x0d2730).stroke(pen(gold, 2.2));
    hull.circle(x - 1.6, -12.6, 1.6).fill({ color: 0xffe9b0, alpha: 0.9 });
  }
  // The rail he leans on.
  trace(hull, "M-88,-43 L76,-43 L76,-37 L-88,-37 Z", WOOD_LIGHT, pen(ink, 1.7));
  // A whale at the prow. It has never missed a departure.
  trace(hull, "M120,-66 L176,-84", undefined, pen(ink, 7));
  trace(hull, "M120,-66 L176,-84", undefined, pen(WOOD_LIGHT, 4));
  trace(
    hull,
    "M104,-30 C104,-58 122,-76 146,-74 C168,-72 178,-56 172,-42 C166,-28 142,-20 118,-14 C110,-14 104,-20 104,-30 Z",
    WHALE,
    pen(ink, 2.3),
  );
  trace(hull, "M174,-48 C166,-28 142,-20 118,-14 Q112,-15 108,-20 Q142,-28 174,-48 Z", IVORY, pen(ink, 1.6));
  trace(hull, "M124,-20 L154,-32 M120,-17.6 L142,-25", undefined, pen(0xc9bfae, 1.2));
  trace(hull, "M112,-34 Q100,-26 96,-10 Q114,-14 126,-26 Z", 0x4a6f9e, pen(ink, 1.8));
  hull.ellipse(153, -50, 3, 3.8).fill(ink).circle(152, -51.4, 1.2).fill(0xffffff);
  hull.ellipse(146, -43, 4, 2.2).fill({ color: CORAL, alpha: 0.6 });
  // A lantern at the stern.
  trace(hull, "M-148,-94 L-154,-112", undefined, pen(ink, 3));
  hull.circle(-155, -118, 13).fill({ color: 0xffd98a, alpha: 0.2 });
  hull.roundRect(-160, -125, 10, 13, 3).fill(0xffe08a).stroke(pen(goldLine, 2));
  return { back, front: new Container({ children: [hull] }), flag };
}

/** The flag in the wind, `ms` into it. */
export function flyFlag(g: Graphics, ms: number): void {
  const at = (t: number): number => Math.sin(t * 4.6 - ms / 150) * 3.4 * t;
  g.clear().moveTo(0, 0);
  for (let i = 1; i <= 8; i++) g.lineTo(-(i / 8) * 34, at(i / 8));
  for (let i = 8; i >= 0; i--) g.lineTo(-(i / 8) * 34, 20 + at(i / 8));
  g.closePath().fill(0x1b1b2e).stroke(pen(ink, 1.8));
  // Two sabers, and in front of them a drop of water with three scars.
  const [x, y] = [-17, 10 + at(0.5)];
  g.moveTo(x - 11, y + 7.4)
    .lineTo(x + 11, y - 7.4)
    .moveTo(x - 11, y - 7.4)
    .lineTo(x + 11, y + 7.4)
    .stroke(pen(0xdfe6f2, 1.8));
  g.moveTo(x, y - 8)
    .bezierCurveTo(x + 3.4, y - 3, x + 5.6, y - 0.4, x + 5.6, y + 2)
    .bezierCurveTo(x + 5.6, y + 5.4, x + 3, y + 7.4, x, y + 7.4)
    .bezierCurveTo(x - 3, y + 7.4, x - 5.6, y + 5.4, x - 5.6, y + 2)
    .bezierCurveTo(x - 5.6, y - 0.4, x - 3.4, y - 3, x, y - 8)
    .fill(0xffffff);
  for (const dx of [-0.8, 1.1, 3]) g.moveTo(x + dx, y - 0.8).lineTo(x + dx + 1, y + 3.8);
  g.stroke(pen(CRIMSON, 1));
}

/** Not just any straw hat. Its brim is centred on (0, 0). */
export function drawStrawHat(): Graphics {
  const g = new Graphics().ellipse(0, 0, 25, 7.4).fill(0xf0c659).stroke(pen(0x6b4312, 1.8));
  trace(
    g,
    "M-14.5,-2.4 C-15,-17 -8,-21.4 0,-21.4 C8,-21.4 15,-17 14.5,-2.4 Q0,3.4 -14.5,-2.4 Z",
    0xf6d474,
    pen(0x6b4312, 1.8),
  );
  trace(g, "M-14.8,-7.4 Q0,-1.6 14.8,-7.4 L14.5,-2.4 Q0,3.4 -14.5,-2.4 Z", 0xcf2f3c, pen(0x6b1420, 1.3));
  return trace(
    g,
    "M-8.6,-16 Q0,-12.6 8.6,-16 M-11.8,-11.4 Q0,-6.6 11.8,-11.4 M-19,2.4 Q0,7 19,2.4 M-20,-1 l3.4,1.6 M20,-1 l-3.4,1.6",
    undefined,
    pen(0xb98427, 0.9),
  );
}

/** A wooden mug, held by its middle. */
export function drawMug(): Graphics {
  const g = new Graphics()
    .ellipse(9.6, 0.4, 4.6, 5)
    .stroke(pen(ink, 4))
    .ellipse(9.6, 0.4, 4.6, 5)
    .stroke(pen(WOOD_LIGHT, 2));
  trace(g, "M-7.6,-9 L7.6,-9 L6.8,9 L-6.8,9 Z", WOOD_LIGHT, pen(ink, 1.4));
  trace(g, "M-2.6,-8 L-2.4,8 M2.6,-8 L2.4,8", undefined, pen(WOOD, 1));
  for (const y of [-5.4, 4.4]) g.rect(-7.6, y, 15.2, 2.4).fill(0xcfd8e6).stroke(pen(ink, 0.8));
  g.ellipse(0, -9, 7.6, 2.5).fill(0x55bdf5).stroke(pen(ink, 1.2));
  return g.ellipse(-2, -9.4, 2.8, 0.8).fill({ color: 0xffffff, alpha: 0.85 });
}

/** A barrel, standing on (0, 0). */
export function drawBarrel(): Graphics {
  const g = trace(new Graphics(), "M-15,0 C-21,-10 -21,-24 -15,-34 L15,-34 C21,-24 21,-10 15,0 Z", WOOD_LIGHT, pen());
  trace(g, "M-6,-1 C-8,-12 -8,-22 -6,-33 M6,-1 C8,-12 8,-22 6,-33", undefined, pen(WOOD, 1.3));
  trace(g, "M-17.4,-6.4 Q0,-3 17.4,-6.4 M-17.6,-28 Q0,-24.6 17.6,-28", undefined, pen(ink, 5));
  trace(g, "M-17.4,-6.4 Q0,-3 17.4,-6.4 M-17.6,-28 Q0,-24.6 17.6,-28", undefined, pen(0xaab5c8, 2.8));
  g.ellipse(0, -34, 15, 4).fill(WOOD).stroke(pen(ink, 1.8));
  const mark = drawEmblem(5, 0xffffff);
  mark.position.set(0, -16);
  g.addChild(mark);
  return g;
}

export type CrabFace = "cross" | "laugh" | "scared" | "out";

export interface Crab {
  view: Container;
  show(face: CrabFace): void;
  /** Points its sword that way (0 is to the right, as drawn); null puts it back up. */
  aim(angle: number | null): void;
  /** Its legs, `ms` into a run. */
  scuttle(ms: number): void;
}

/** A crab with a bandana and big plans, standing on (0, 0). The boss has a hat and bigger ones. */
export function drawCrab(shell: number, scarf: number, boss = false): Crab {
  const legs = ([-1, 1] as const).map((s) => {
    const g = new Graphics();
    for (const [width, color] of [
      [4.4, ink],
      [2.4, shell],
    ]) {
      for (const [x, reach] of [
        [8, 19],
        [5, 14],
      ])
        g.moveTo(s * x, -8)
          .lineTo(s * reach, -8)
          .lineTo(s * (reach + 2), 0);
      g.stroke(pen(color, width));
    }
    return g;
  });
  const claw = (s: 1 | -1): Graphics => {
    const g = trace(new Graphics(), `M${s * 12},-12 Q${s * 20},-12 ${s * 21},-20`, undefined, pen(ink, 5));
    trace(g, `M${s * 12},-12 Q${s * 20},-12 ${s * 21},-20`, undefined, pen(shell, 3));
    return trace(
      g,
      `M${s * 16},-20 Q${s * 13},-29 ${s * 20},-31 L${s * 21},-25 L${s * 25},-31 Q${s * 30},-26 ${s * 25},-20 Q${s * 21},-17 ${s * 16},-20 Z`,
      shell,
      pen(ink, 1.6),
    );
  };
  // One claw up, with a toothpick of a sword.
  const steel = trace(new Graphics(), "M23,-24 L31,-46", undefined, pen(ink, 4));
  trace(steel, "M23,-24 L31,-46", undefined, pen(0xe9f0fb, 2));
  trace(steel, "M20,-29 L28,-26", undefined, pen(gold, 2.6));
  const arm = new Container({ children: [steel, claw(1)] });
  arm.pivot.set(13, -13);
  arm.position.set(13, -13);

  const body = new Graphics();
  body.ellipse(0, -12, 16.5, 10.6).fill(shell).stroke(pen());
  body.ellipse(-5, -17, 5, 2).fill({ color: 0xffffff, alpha: 0.35 });
  if (boss) {
    trace(
      body,
      "M-20,-18 C-17,-27 -11,-29 -8,-34 Q0,-40 8,-34 C11,-29 17,-27 20,-18 Q0,-25 -20,-18 Z",
      0x2b2735,
      pen(ink, 1.8),
    );
    trace(body, "M-18.4,-19.6 Q0,-26.4 18.4,-19.6", undefined, pen(gold, 1.5));
    body.circle(0, -29.4, 2.7).fill(0xffffff);
    trace(body, "M-5,-26.4 L5,-32.4 M-5,-32.4 L5,-26.4", undefined, pen(0xffffff, 1.2));
    trace(body, "M-11.6,-6.8 l4,-3 M-10.8,-9.6 l2.6,3", undefined, pen(0x7a1f18, 1.1));
  } else {
    trace(body, "M-13.4,-17.4 Q0,-27.6 13.4,-17.4 Q0,-21 -13.4,-17.4 Z", scarf, pen(ink, 1.6));
    trace(body, "M-13,-17.6 l-6,-3.4 l1.4,5.4 Z", scarf, pen(ink, 1.4));
  }
  const look = new Graphics();
  const show = (face: CrabFace): void => {
    look.clear();
    for (const s of [-1, 1]) {
      if (face === "out") {
        trace(look, `M${s * 5 - 2},-14 l4,4 M${s * 5 + 2},-14 l-4,4`, undefined, pen(ink, 1.6));
        continue;
      }
      if (face === "laugh") {
        trace(look, `M${s * 5 - 3},-10.6 Q${s * 5},-15 ${s * 5 + 3},-10.6`, undefined, pen(ink, 1.7));
        continue;
      }
      look
        .circle(s * 5, -12, 3.6)
        .fill(0xffffff)
        .stroke(pen(ink, 1.2));
      look.circle(s * 5, -12, face === "scared" ? 0.9 : 1.8).fill(ink);
      if (face === "cross") trace(look, `M${s * 9},-17 L${s * 2.4},-14.4`, undefined, pen(ink, 1.6));
    }
    if (face === "cross") trace(look, "M-2.6,-5.6 Q0,-7.6 2.6,-5.6", undefined, pen(ink, 1.4));
    else if (face === "laugh") trace(look, "M-4,-8 Q0,-9 4,-8 Q3,-3.4 0,-3.4 Q-3,-3.4 -4,-8 Z", 0x5b1420, pen(ink, 1.2));
    else if (face === "scared") look.ellipse(0, -6, 2, 2.4).fill(0x5b1420);
    else for (const [x, r] of [[-2.6, 1.7], [0.6, 2.1], [3.4, 1.4]]) look.circle(x, -5.4, r).fill(0xe2fbff).stroke(pen(0x7fb6d6, 0.7)); // prettier-ignore
  };
  show("cross");
  return {
    view: new Container({ children: [...legs, claw(-1), body, look, arm] }),
    show,
    aim: (angle) => (arm.rotation = angle === null ? 0 : angle + 1.22),
    scuttle: (ms) =>
      legs.forEach((leg, i) => {
        leg.skew.x = Math.sin(ms / 34 + i * 2.6) * 0.3;
        leg.scale.y = 1 - Math.max(0, Math.sin(ms / 34 + i * 2.6 + 1)) * 0.2;
      }),
  };
}

/** A treasure map, unrolled around (0, 0). */
export function drawMap(): Graphics {
  const g = trace(
    new Graphics(),
    "M-21,-14 Q-10,-17 0,-14 T21,-14 L22,14 Q10,11 0,14 T-22,14 Z",
    0xf1dcae,
    pen(0x5f3c18, 1.8),
  );
  trace(g, "M-14,5 Q-12,-6 -4,-3 T7,3", undefined, { ...pen(0x7a4a24, 1.6) });
  trace(g, "M-17,-8 q3,-3 6,0 M8,-9 q3,-3 6,0 M-6,9 q3,-3 6,0", undefined, pen(0x4a9fd0, 1.5));
  return trace(g, "M9,0 l7,7 M16,0 l-7,7", undefined, pen(0xc9283a, 2.8));
}

/** A small treasure chest standing on (0, 0), and its lid, hinged at the back. */
export function drawTreasure(): { view: Container; lid: Graphics } {
  const box = trace(new Graphics(), "M-22,-18 L22,-18 L20,0 L-20,0 Z", WOOD_LIGHT, pen());
  for (const x of [-14, 9]) box.rect(x, -18, 5, 18).fill(gold).stroke(pen(goldLine, 1));
  box.roundRect(-4.5, -20, 9, 9, 2).fill(gold).stroke(pen(goldLine, 1.4)).circle(0, -16, 1.6).fill(ink);
  const lid = trace(new Graphics(), "M-23,0 Q-23,-14 0,-14 Q23,-14 23,0 Z", WOOD, pen());
  trace(lid, "M-14,0 L-14,-11 M-9,0 L-9,-12.6 M9,0 L9,-12.6 M14,0 L14,-11", undefined, pen(gold, 2));
  lid.y = -18;
  return { view: new Container({ children: [lid, box] }), lid };
}

/** A glass of water with a halo, standing on (0, 0). */
export function drawGlass(): Graphics {
  const g = new Graphics()
    .circle(0, -13, 30)
    .fill({ color: 0xffe9a0, alpha: 0.22 })
    .circle(0, -13, 21)
    .fill({ color: 0xfff6d0, alpha: 0.3 });
  trace(g, "M-9.4,-26 L9.4,-26 L7.4,0 L-7.4,0 Z", 0xf2fbff, pen(0x2c5f8f, 1.8));
  trace(g, "M-8.4,-19 Q-4,-21 0,-19 T8.4,-19 L7,-1.2 L-7,-1.2 Z", 0x55bdf5);
  return trace(g, "M-5.6,-22 L-4.6,-6", undefined, pen(0xffffff, 1.8));
}

/** Rays all around (0, 0), `r` px long. */
export function drawRays(r: number, count: number, color: number, alpha: number): Graphics {
  const g = new Graphics();
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU;
    const half = (TAU / count) * (i % 2 ? 0.16 : 0.27);
    g.poly([0, 0, Math.cos(a - half) * r, Math.sin(a - half) * r, Math.cos(a + half) * r, Math.sin(a + half) * r]);
  }
  return g.fill({ color, alpha });
}

// --- A fruit, a poster and a fist ------------------------------------------------------------

/** A fruit covered in swirls, standing on (0, 0). Whoever eats it can never swim again. */
export function drawFruit(): Graphics {
  const g = trace(
    new Graphics(),
    "M0,-27 C9,-32 18,-23 17,-12 C16,-2 8,0 0,0 C-8,0 -16,-2 -17,-12 C-18,-23 -9,-32 0,-27 Z",
    0x7d4fc4,
    pen(),
  );
  trace(g, "M-13,-19 C-11,-25 -6,-27 -2,-25.6 C-6,-24 -9,-21 -10.6,-16 Z", 0xb08be8);
  for (const [x, y, r, turn] of [
    [-7, -15, 6, 0],
    [7.4, -18, 5.4, 2],
    [2, -6.4, 5.6, 4],
    [13, -8, 3.4, 1],
    [-13, -6.6, 3, 3],
  ]) {
    for (let i = 0; i <= 22; i++) {
      const a = turn + i * 0.42;
      const far = r * (i / 22);
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far * 0.92);
    }
    g.stroke(pen(0x4a2788, 1.5));
  }
  for (const [width, color] of [
    [4.6, ink],
    [2.4, 0x5fae4a],
  ])
    trace(g, "M0,-27 C-1,-34 5,-39 10,-35.4 C13,-32 9,-28.6 6.4,-31", undefined, pen(color, width));
  return trace(g, "M0,-28 C-6,-35 -14,-34 -17,-29 C-11,-25 -5,-25 0,-28 Z", 0x6cc255, pen(ink, 1.6));
}

/** Your cursor, wanted for eight glasses a day. A sheet of paper, 78 × 108 px, hanging from (0, 0). */
export function drawPoster(): Container {
  const brown = 0x4a2c12;
  const paper = trace(
    new Graphics(),
    "M-39,0 L-14,1.4 L12,0 L39,1 L38,52 L39,104 L25,108 L20,104.6 L2,107 L-10,104 L-30,107.4 L-39,104 L-37.6,50 Z",
    0xf1ddb0,
    pen(brown, 2),
  );
  trace(paper, "M-39,86 L-30,107.4 L-39,104 Z M39,18 L31,1 L39,1 Z M-37,3 L-24,3 L-37,14 Z", 0xdcbf86);
  // A sunny day at sea.
  paper.rect(-31, 21, 62, 43).fill(0x9adcf5);
  paper.circle(18, 33, 6).fill(0xfff1b0);
  trace(paper, "M-31,53 Q-22,49 -14,53 T3,53 T20,53 T31,52 L31,64 L-31,64 Z", 0x3b8fc4);
  const you = new Container();
  const arrow = new Graphics()
    .poly([0, 0, 0, 31, 7.2, 24.6, 12, 35.4, 17.4, 33, 12.6, 22.6, 22, 22])
    .fill(0xffffff)
    .stroke(pen(0x1b1b2e, 2.4));
  arrow.ellipse(4.4, 16.4, 1.3, 2).ellipse(10.6, 17.4, 1.3, 2).fill(0x1b1b2e);
  trace(arrow, "M4,20.4 Q7.4,25 11.4,21.2 Z", 0xb3202f, pen(0x1b1b2e, 1.1));
  const hat = drawStrawHat();
  hat.scale.set(0.66);
  hat.position.set(4.6, 5.4);
  hat.rotation = -0.3;
  you.addChild(arrow, hat);
  you.position.set(-9, 27);
  const frame = new Graphics().rect(-31, 21, 62, 43).stroke(pen(brown, 2));
  const write = (text: string, y: number, size: number, widest: number, x = 0): Text => {
    // Written big and shown small, so it stays sharp when he holds it up.
    const label = new Text({
      text,
      style: { fontFamily: "Georgia, 'Times New Roman', serif", fontSize: size * 4, fontWeight: "900", fill: brown },
    });
    label.anchor.set(0.5);
    label.position.set(x, y);
    label.scale.set(Math.min(0.25, widest / Math.max(1, label.width)));
    return label;
  };
  const drop = drawEmblem(4.4, 0x3a9fe0);
  drop.position.set(-27, 95.4);
  return new Container({
    children: [
      paper,
      you,
      frame,
      write(L("WANTED", "PROCURA-SE"), 11.4, 15, 60),
      write(L("HYDRATED OR THIRSTY", "HIDRATADO OU COM SEDE"), 69.6, 6, 62),
      write(L("CURSOR · D · WATER", "CURSOR · D · ÁGUA"), 80, 9.4, 64),
      write("8.000.000.000-", 95.6, 10.4, 52, 4),
      drop,
    ],
  });
}

const CRUST = 0x3d1a15;
const CRUST_LIGHT = 0x5b2a20;
const LAVA = 0xff6a1f;
const LAVA_HOT = 0xffd15c;

/** A fist of magma on its way down, about 130 px wide around (0, 0), with its knuckles at the bottom. */
export function drawFist(): Graphics {
  const edge = pen(0x1c0806, 5);
  const g = trace(
    new Graphics(),
    "M-38,-92 C-52,-72 -66,-44 -64,-12 C-64,8 -58,20 -48,24 L50,24 C60,18 66,2 64,-20 C62,-50 50,-76 38,-92 Q0,-78 -38,-92 Z",
    CRUST,
    edge,
  );
  trace(g, "M-34,-84 C-48,-64 -57,-40 -56,-16 L-38,-10 C-40,-36 -34,-62 -20,-80 Z", CRUST_LIGHT);
  // Four fingers, closed.
  for (const [x, low] of [
    [-63, 47],
    [-31, 58],
    [1, 56],
    [32, 46],
  ]) {
    trace(
      g,
      `M${x},-6 C${x - 1},-16 ${x + 30},-16 ${x + 31},-6 L${x + 30},${low - 14} C${x + 29},${low} ${x + 2},${low} ${x + 1},${low - 14} Z`,
      CRUST,
      edge,
    );
    trace(g, `M${x + 6},-6 C${x + 8},-12 ${x + 18},-12 ${x + 20},-8 L${x + 18},12 L${x + 7},14 Z`, CRUST_LIGHT);
  }
  // And the thumb over them.
  trace(
    g,
    "M-70,-24 C-78,0 -70,24 -50,28 C-26,32 6,30 16,20 C24,10 14,-4 0,-3 C-18,-1 -36,-4 -44,-18 C-50,-30 -64,-36 -70,-24 Z",
    CRUST,
    edge,
  );
  trace(g, "M-64,-20 C-68,-2 -62,14 -50,18 C-54,4 -54,-10 -56,-22 Z", CRUST_LIGHT);
  // What keeps it going shows through.
  const cracks =
    "M-22,-88 L-14,-66 L-26,-50 L-12,-32 L-18,-20 M20,-88 L12,-68 L28,-52 L18,-36 L34,-22 L28,-16 M-14,-66 L6,-56 L12,-68 M28,-52 L46,-46 L54,-28 M-52,-4 L-40,8 L-46,20 M-26,2 L-18,12 L-26,24 M-40,8 L-26,2 M-50,30 L-44,42 M-18,34 L-10,44 L-16,54 M12,28 L20,40 L14,52 M26,6 L20,-4 M44,-2 L52,14 L44,30 L50,40 M52,14 L62,8";
  for (const [width, color] of [
    [8, 0xb3200c],
    [5, LAVA],
    [1.8, LAVA_HOT],
  ])
    trace(g, cracks, undefined, pen(color, width));
  for (const [x, y, size] of [
    [-34, 60, 5],
    [16, 64, 6],
    [48, 50, 4],
  ])
    trace(g, `M${x - size},${y - 12} Q${x},${y - 18} ${x + size},${y - 12} Q${x + size},${y + size} ${x},${y + size} Q${x - size},${y + size} ${x - size},${y - 12} Z`, LAVA, pen(0x7a1408, 2)); // prettier-ignore
  return g;
}

// --- His daughter ------------------------------------------------------------------------

/**
 * Iara, his daughter, fast asleep under a yellow raincoat with a whale to hug.
 * Half of her hair is as red as his and the other half is sea foam, in two
 * long tails tied with gold. She lies on y = 0, her head on the left.
 */
export function drawSleeper(): { view: Container; breathe(ms: number, restless?: number): void } {
  const [skin, blush, red, foam, coat, fold] = [0xe9b48f, 0xe58a72, 0xc9283a, 0xbfeee2, 0xf6c545, 0xcf9524];
  const [redLine, foamLine] = [0x8a1626, 0x74bfb0];
  // Two tails, from her head down over the edge of the stone. Each ends in a loop.
  const tail = (color: number, shade: number, x: number, y: number, turn: number): Graphics => {
    const g = new Graphics();
    trace(g, "M-4,0 C-11,8 -10,17 -3,23 L3,23 C10,17 11,8 4,0 Z", color, pen(ink, 1.5));
    trace(g, "M-3,24 C-10,31 -9,39 -3,44 L3,44 C9,39 10,31 3,24 Z", color, pen(ink, 1.5));
    trace(g, "M0,45 C-15,54 -9,68 0,68 C9,68 15,54 0,45 Z", undefined, pen(ink, 7));
    trace(g, "M0,45 C-15,54 -9,68 0,68 C9,68 15,54 0,45 Z", undefined, pen(color, 4.2));
    trace(g, "M-3,6 Q-6,13 -1,20 M2,29 Q5,35 1,41", undefined, pen(shade, 1.2));
    for (const tie of [0, 23.5, 44.5])
      g.roundRect(-4.6, tie - 1.8, 9.2, 3.6, 1.6)
        .fill(gold)
        .stroke(pen(ink, 1.1));
    g.position.set(x, y);
    g.rotation = turn;
    g.scale.set(0.74);
    return g;
  };
  const tails = [tail(red, redLine, -57, -9, 0.95), tail(foam, foamLine, -34, -5, 0.16)];

  const head = new Container();
  const skull = new Graphics();
  trace(skull, "M-46,-36 C-60,-38 -66,-26 -64,-14 C-62,-3 -54,0 -46,0 Z", red);
  trace(skull, "M-46,-36 C-32,-38 -25,-27 -27,-15 C-28,-4 -37,0 -46,0 Z", foam);
  trace(
    skull,
    "M-46,-36 C-60,-38 -66,-26 -64,-14 C-62,-3 -54,0 -46,0 C-37,0 -28,-4 -27,-15 C-25,-27 -32,-38 -46,-36 Z",
    undefined,
    pen(ink, 1.8),
  );
  skull.ellipse(-45.5, -13, 14.5, 12).fill(skin);
  skull.ellipse(-54, -8.4, 3.2, 2).ellipse(-37, -8.4, 3.2, 2).fill({ color: blush, alpha: 0.75 });
  const look = new Graphics();
  const fringe = new Graphics();
  trace(
    fringe,
    "M-46,-34 C-58,-35 -64,-24 -62,-10 Q-59,-14 -58,-19 Q-55,-15 -54,-18 Q-51,-14 -50,-19 Q-47,-17 -46,-21 Z",
    red,
    pen(redLine, 1),
  );
  trace(
    fringe,
    "M-46,-34 C-34,-35 -28,-25 -29,-10 Q-32,-14 -33,-19 Q-36,-15 -38,-18 Q-41,-14 -42,-19 Q-45,-17 -46,-21 Z",
    foam,
    pen(foamLine, 1),
  );
  head.addChild(skull, look, fringe);

  const cover = new Graphics();
  trace(cover, "M-30,0 C-32,-20 -14,-27 6,-25 C26,-24 52,-18 60,-8 Q63,-1 56,0 Z", coat, pen(ink, 1.9));
  trace(cover, "M-6,-24 Q2,-14 -2,-2 M18,-23 Q26,-13 22,-2 M40,-18 Q45,-10 42,-2", undefined, pen(fold, 1.8));
  for (const x of [-16, 8, 32]) cover.circle(x, -5, 1.9).fill(0xffffff).stroke(pen(fold, 1));
  // Her whale.
  const toy = trace(
    new Graphics(),
    "M-28,-12 C-30,-23 -16,-27 -6,-21 Q-1,-18 2,-23 Q7,-24 5,-18 Q4,-10 -8,-8 Q-22,-6 -28,-12 Z",
    0x6fb6e2,
    pen(ink, 1.6),
  );
  trace(toy, "M-27,-12 Q-16,-7 -3,-11 Q-10,-7.4 -18,-7.6 Q-24,-8 -27,-12 Z", 0xeaf6ff);
  trace(toy, "M-23,-16 q1.6,1.7 3.2,0", undefined, pen(ink, 1.3));
  toy.ellipse(-13, -10, 4.4, 3).fill(skin).stroke(pen(ink, 1.3));

  const view = new Container({ children: [...tails, head, cover, toy] });
  const breathe = (ms: number, restless = 0): void => {
    const breath = Math.sin(ms / 900);
    cover.scale.y = 1 + breath * 0.035;
    toy.y = breath * 0.7;
    head.x = restless * Math.sin(ms / 90) * 0.9;
    tails.forEach((g, i) => (g.skew.x = Math.sin(ms / 1100 + i * 1.4) * 0.05));
    look.clear();
    trace(look, "M-55,-12 q3.4,3 6.8,0 M-42.6,-12 q3.4,3 6.8,0", undefined, pen(ink, 1.6));
    trace(look, restless > 0.3 ? "M-47.6,-5 q2,-1.6 4,0" : "M-47.8,-6 q2.2,2 4.4,0", undefined, pen(ink, 1.3));
  };
  breathe(0);
  return { view, breathe };
}

/** The stone he stands on: flat on top, `ROCK` high, its foot on y = 0. */
export const ROCK = 46;
export function drawRock(): Graphics {
  const g = new Graphics();
  trace(
    g,
    "M-152,4 C-150,-12 -138,-16 -132,-30 Q-126,-46 -104,-46 L92,-46 Q116,-46 122,-28 C128,-16 146,-14 150,4 Z",
    0x6b6f8c,
    pen(ink, 2.2),
  );
  trace(g, "M-128,-37 Q-122,-46 -104,-46 L92,-46 Q110,-46 116,-37 Q60,-30 0,-34 Q-70,-38 -128,-37 Z", 0x969bb8);
  trace(
    g,
    "M-92,-32 L-80,-14 L-90,2 M-28,-32 L-34,-18 L-20,-4 M46,-32 L58,-20 L52,-2 M96,-32 L104,-14",
    undefined,
    pen(0x474b68, 1.8),
  );
  for (const [x, y, w] of [
    [-124, 0, 20],
    [14, 1, 26],
    [118, 0, 18],
  ])
    g.ellipse(x, y, w, 5).fill(0x4f8a6a);
  return g;
}

export type SailorFace = "cross" | "scared" | "out" | "sorry";
export interface Sailor {
  view: Container;
  show(face: SailorFace): void;
  /** `ms` of marching: 0 to stand. */
  step(ms: number): void;
}

/** A sailor of a very serious navy, about 62 tall, its feet on y = 0. It looks to the right. */
export function drawSailor(skin: number, hair: number, officer = false): Sailor {
  const [cloth, navy] = officer ? [0x2c3f6e, 0x1c2a4e] : [0xf7f9fd, 0x2f5a94];
  const legs = [-5, 5].map((x) => {
    const g = new Graphics();
    trace(g, "M-3.6,0 L3.6,0 L3.8,11 L-3.8,11 Z", 0x2f4a78, pen(ink, 1.4));
    trace(g, "M-3.8,10 L4,10 Q7.4,11 7.4,14 L-3.8,14 Z", 0x262334, pen(ink, 1.2));
    g.position.set(x, -14);
    return g;
  });
  const body = new Graphics();
  trace(body, "M-9,-30 Q0,-33 9,-30 L10.6,-12 Q0,-9 -10.6,-12 Z", cloth, pen(ink, 1.7));
  trace(body, "M-9,-30 L0,-20 L9,-30 L6,-33 L-6,-33 Z", navy, pen(ink, 1.3));
  trace(body, "M0,-21 L-4,-14 L0,-16 L4,-14 Z", officer ? gold : 0xe0584a, pen(ink, 1.1));
  if (officer) for (const x of [-9, 9]) body.ellipse(x, -29, 4.4, 2.4).fill(gold).stroke(pen(ink, 1.1));
  // A spyglass, held like something much more dangerous.
  const arm = new Graphics();
  trace(arm, "M12,-24 L27,-29 L29,-23 L14,-18.6 Z", 0xb5803a, pen(ink, 1.3));
  trace(arm, "M25,-30 L33,-32.4 L35.4,-23 L27.6,-20.8 Z", gold, pen(ink, 1.3));
  trace(arm, "M7,-28 Q13,-28 16,-21", undefined, pen(ink, 6.6));
  trace(arm, "M7,-28 Q13,-28 16,-21", undefined, pen(cloth, 4));
  arm.circle(16.6, -20.6, 3).fill(skin).stroke(pen(ink, 1.2));

  const head = new Graphics();
  head.circle(0, -43, 14).fill(hair).stroke(pen(ink, 1.7));
  head.ellipse(1.6, -40.6, 12, 10.6).fill(skin);
  const look = new Graphics();
  const cap = new Graphics();
  trace(cap, "M-14,-50 Q-19,-61 0,-62 Q19,-61 14,-50 Z", officer ? cloth : 0xffffff, pen(ink, 1.7));
  trace(cap, "M-14,-51 Q0,-46.6 14,-51 L13.4,-46.6 Q0,-42.4 -13.4,-46.6 Z", navy, pen(ink, 1.4));
  // A drop, like everything important around here.
  trace(cap, "M1,-60 Q5.4,-55.4 1,-53 Q-3.4,-55.4 1,-60 Z", officer ? gold : 0x57b6ea, pen(ink, 0.9));
  const show = (face: SailorFace): void => {
    look.clear();
    for (const x of [-3, 6.4]) {
      if (face === "out") trace(look, `M${x - 2},-42 l4,4 M${x + 2},-42 l-4,4`, undefined, pen(ink, 1.5));
      else if (face === "scared") {
        look.circle(x, -40, 3.3).fill(0xffffff).stroke(pen(ink, 1.1));
        look.circle(x, -40, 0.9).fill(ink);
      } else look.ellipse(x, -40, 1.7, 2.3).fill(ink);
    }
    if (face === "cross") trace(look, "M-6,-45 L-0.6,-43 M9.6,-45 L4,-43", undefined, pen(ink, 1.5));
    if (face === "sorry") trace(look, "M-6,-43.4 L-1,-45 M9.6,-43.4 L4.6,-45", undefined, pen(ink, 1.3));
    if (face === "scared") look.ellipse(1.8, -34, 1.8, 2.2).fill(0x5b1420);
    else trace(look, face === "cross" ? "M-0.6,-34 L4,-34" : "M-0.6,-33.6 q2.3,-1.6 4.6,0", undefined, pen(ink, 1.3));
  };
  show("cross");
  const step = (ms: number): void =>
    legs.forEach((g, i) => (g.rotation = ms ? Math.sin(ms / 95 + i * Math.PI) * 0.5 : 0));
  return { view: new Container({ children: [...legs, body, head, look, cap, arm] }), show, step };
}
