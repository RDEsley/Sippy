/**
 * The Great Thirst: the oldest thing in the sea, and the one Xaks met the day
 * he lost his arm. An eel as big as a street, with a striped sail down its
 * back and more teeth than it needs. It never opens its mouth much: it doesn't
 * have to. Everything is redrawn as it moves, so the body really bends.
 *
 * Under all that, it's only thirsty. That's `LittleThirst`, further down.
 */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp } from "../shared/math";

import { line, trace } from "./xaksLook";

export type BeastMood = "fierce" | "frozen";

const INK = 0x1d1512;
const SKIN = 0x6f6555;
const LIGHT = 0x82776a;
const SHADE = 0x4a3c34;
const FOLD = 0x2f251d;
const WET = 0xe2f4fa;
const TOOTH = 0xfaf7ee;
const TOOTH_SHADE = 0xcdc6b4;
const EYE = 0xe3202a;
/** The sail on its back, and the fin below, which turns away from the light. */
const SAIL = [0x5f97b8, 0xd5ece0] as const;
const KEEL = [0x3f5f9c, 0x8393d2] as const;

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const unit = (v: number): number => clamp(v, 0, 1);

// --- The body ---------------------------------------------------------------------

/** A point of the spine, and how thick the body is there. */
interface Knot extends Point {
  w: number;
}

interface Bone extends Knot {
  /** Which way is out, to its left. */
  nx: number;
  ny: number;
  /** How far down the body it is. */
  d: number;
}

/** A striped fin along one side: how tall it is `d` px down the body, `left` px before its end. */
interface Fin {
  side: 1 | -1;
  tall(d: number, left: number): number;
  colors: readonly [number, number];
  /** How wide its stripes are, and the first one, if it's another size. */
  stripe: number;
  first?: number;
}

/** A smooth spine through the knots. */
function spineOf(knots: readonly Knot[], per: number): Bone[] {
  const at = (i: number): Knot => knots[clamp(i, 0, knots.length - 1)];
  const through = (a: number, b: number, c: number, d: number, t: number): number =>
    0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  const bones: Bone[] = [];
  for (let i = 0; i < knots.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const steps = per + Number(i === knots.length - 2);
    for (let j = 0; j < steps; j++) {
      const t = j / per;
      bones.push({
        x: through(a.x, b.x, c.x, d.x, t),
        y: through(a.y, b.y, c.y, d.y, t),
        w: through(a.w, b.w, c.w, d.w, t),
        nx: 0,
        ny: 0,
        d: 0,
      });
    }
  }
  bones.forEach((bone, i) => {
    const [a, b] = [bones[Math.max(0, i - 1)], bones[Math.min(bones.length - 1, i + 1)]];
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    bone.nx = (b.y - a.y) / length;
    bone.ny = -(b.x - a.x) / length;
    if (i) bone.d = bones[i - 1].d + Math.hypot(bone.x - bones[i - 1].x, bone.y - bones[i - 1].y);
  });
  return bones;
}

const lengthOf = (bones: readonly Bone[]): number => bones[bones.length - 1].d;

/** The spine `d` px down, between two bones. */
function boneAt(bones: readonly Bone[], d: number): Bone {
  const found = bones.findIndex((bone) => bone.d >= d);
  const i = found < 0 ? bones.length - 1 : Math.max(1, found);
  const [a, b] = [bones[i - 1], bones[i]];
  const t = unit((d - a.d) / (b.d - a.d || 1));
  return {
    x: mix(a.x, b.x, t),
    y: mix(a.y, b.y, t),
    w: mix(a.w, b.w, t),
    nx: mix(a.nx, b.nx, t),
    ny: mix(a.ny, b.ny, t),
    d,
  };
}

/** On its side (`k` 1 or -1) or inside it, `out` px further and `along` px down the body. */
const skinAt = (p: Bone, k: number, out = 0, along = 0): Point => ({
  x: p.x + p.nx * (p.w * k + Math.sign(k) * out) - p.ny * along,
  y: p.y + p.ny * (p.w * k + Math.sign(k) * out) + p.nx * along,
});

/** Broad stripes between rays that lean back, each one a little torn at its end. */
function drawFin(g: Graphics, bones: readonly Bone[], { side, tall, colors, stripe, first = stripe }: Fin): void {
  const total = lengthOf(bones);
  const height = (d: number): number => Math.max(0, tall(d, total - d));
  const rim = (p: Bone, worn: number): Point => {
    const h = height(p.d) * (1 - 0.12 * worn * worn);
    return skinAt(p, side, h, h * 0.42);
  };
  const edges: Point[][] = [];
  const rays: [Point, Point][] = [];
  let i = 0;
  for (let from = 0; from < total - 0.5; i++) {
    const to = Math.min(total, from + (i ? stripe * (i % 2 ? 0.94 : 1.06) : first));
    const stretch = [boneAt(bones, from), ...bones.filter(({ d }) => d > from && d < to), boneAt(bones, to)];
    if (Math.max(height(from), height(to)) > 1) {
      const tips = stretch.map((p) => rim(p, i ? (p.d - from) / (to - from) : 0));
      g.poly([...stretch.map((p) => skinAt(p, side * 0.8)), ...[...tips].reverse()]).fill(colors[i % 2]);
      edges.push(tips);
      rays.push([skinAt(stretch[0], side * 0.8), tips[0]]);
      // A second ray right behind, in the light stripes.
      if (i % 2) {
        const near = boneAt(bones, from + stripe * 0.2);
        rays.push([skinAt(near, side * 0.8), rim(near, 0.2)]);
      }
    }
    from = to;
  }
  for (const [a, b] of rays) g.moveTo(a.x, a.y).lineTo(b.x, b.y);
  g.stroke(line(INK, 1.7));
  edges.forEach((tips, n) => tips.forEach(({ x, y }, j) => (n || j ? g.lineTo(x, y) : g.moveTo(x, y))));
  g.stroke(line(INK, 3));
}

/** The fan at the end of its tail: rays that open past the tip, long on one side. */
const FAN = [
  [-2.6, 26, 86, -1],
  [-2.3, 38, 62, -1],
  [-1.95, 48, 40, -1],
  [-1.5, 60, 20, -1],
  [-1.06, 80, 6, -1],
  [-0.62, 108, 0, -1],
  [-0.24, 92, 0, 0],
  [0.12, 80, 0, 0],
  [0.5, 74, 2, 1],
  [0.94, 62, 10, 1],
  [1.4, 50, 26, 1],
  [1.85, 38, 46, 1],
  [2.3, 24, 70, 1],
] as const;

function drawFan(g: Graphics, bones: readonly Bone[], size: number): void {
  const total = lengthOf(bones);
  const rays = FAN.map(([turn, long, before, side]) => {
    const p = boneAt(bones, total - before * size);
    const root = skinAt(p, side * 0.6);
    const a = Math.atan2(p.nx, -p.ny) - turn * -1;
    return { root, tip: { x: root.x + Math.cos(a) * long * size, y: root.y + Math.sin(a) * long * size } };
  });
  for (let i = 0; i < rays.length - 1; i++) {
    const [a, b] = [rays[i], rays[i + 1]];
    // Each stripe ends in a small step.
    const step = { x: mix(b.tip.x, b.root.x, 0.07), y: mix(b.tip.y, b.root.y, 0.07) };
    g.poly([a.root, a.tip, step, b.tip, b.root]).fill((i < 6 ? SAIL : KEEL)[i % 2]);
  }
  for (const { root, tip } of rays) g.moveTo(root.x, root.y).lineTo(tip.x, tip.y);
  g.stroke(line(INK, 1.7));
  rays.forEach(({ root, tip }, i) => {
    if (i) g.lineTo(mix(tip.x, root.x, 0.07), mix(tip.y, root.y, 0.07)).lineTo(tip.x, tip.y);
    else g.moveTo(tip.x, tip.y);
  });
  g.stroke(line(INK, 3));
}

/** Its skin, with the light on it, its folds, and the sea running down. */
function drawSkin(g: Graphics, bones: readonly Bone[], ms: number): void {
  g.poly([...bones.map((p) => skinAt(p, 1)), ...bones.map((p) => skinAt(p, -1)).reverse()]).fill(SKIN);
  // The light comes from above: whatever turns away from it is dark, wherever the body bends.
  for (const side of [1, -1]) {
    const away = bones.map((p) => (p.nx * side * 0.45 + p.ny * side * 0.9) * 1.25);
    for (const [amount, color, deep] of [
      [away.map(unit), SHADE, 0.72],
      [away.map((a) => unit(-a - 0.3)), LIGHT, 0.28],
    ] as const) {
      let run: number[] = [];
      const flush = (): void => {
        if (run.length > 2)
          g.poly([
            ...run.map((i) => skinAt(bones[i], side)),
            ...run.map((i) => skinAt(bones[i], side * (1 - deep * amount[i]))).reverse(),
          ]).fill(color);
        run = [];
      };
      amount.forEach((a, i) => (a > 0.02 ? run.push(i) : flush()));
      flush();
    }
  }
  // Folds in the skin, never at regular steps.
  for (let i = 7, k = 0; i < bones.length - 4; i += 5 + ((k * 7) % 5), k++) {
    const p = bones[i];
    const side = k % 2 ? 1 : -1;
    const deep = 0.35 + ((k * 13) % 7) * 0.07;
    const [a, b, c] = [skinAt(p, side), skinAt(p, side * (1 - deep), 0, 5), skinAt(p, side * (1 - deep * 0.5), 0, 9)];
    g.moveTo(a.x, a.y).quadraticCurveTo(c.x, c.y, b.x, b.y);
    if (k % 3) continue;
    const [d, e] = [skinAt(p, side, 0, 8), skinAt(p, side * (1 - deep * 0.55), 0, 13)];
    g.moveTo(d.x, d.y).lineTo(e.x, e.y);
  }
  g.stroke(line(FOLD, 1.9));
  // Water finds its way down, in thin threads.
  const total = lengthOf(bones);
  for (let i = 0; i < 5; i++) {
    const long = 58 + (i % 3) * 26;
    const from = ((ms * 0.055 + i * total * 0.23) % (total + long)) - long;
    const across = [-0.5, 0.22, -0.12, 0.56, -0.74][i];
    let drawing = false;
    for (let d = Math.max(4, from); d < Math.min(total - 4, from + long); d += 9) {
      const p = skinAt(boneAt(bones, d), across + Math.sin(d / 21 + i) * 0.05 || 0.01);
      if (drawing) g.lineTo(p.x, p.y);
      else g.moveTo(p.x, p.y);
      drawing = true;
    }
  }
  g.stroke(line(WET, 1.9, 0.8));
  for (const side of [1, -1])
    bones.forEach((p, i) => {
      const { x, y } = skinAt(p, side);
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    });
  g.stroke(line(INK, 3.8));
}

// --- The head ---------------------------------------------------------------------

/** The head is drawn five times bigger than it's shown. */
const FIFTH = 0.2;
/** Where the jaws meet, and where the neck begins. */
const HINGE = { x: 890, y: 880 } as const;
const NAPE = { x: 732, y: 372 } as const;
/** From the front of the mouth to its corner. */
const LIP =
  "C190,1450 225,1462 262,1474 C300,1476 336,1440 356,1400 C382,1345 396,1280 410,1215 C424,1160 446,1110 480,1078 C505,1055 545,1050 576,1030 C606,1005 636,955 664,910 C690,872 724,826 770,816 C806,808 832,836 856,862 C868,874 878,880 890,880";

/** The same line, back to the front, for the inside of the mouth. */
const GUM = [
  [770, 830],
  [664, 924],
  [576, 1044],
  [480, 1092],
  [420, 1220],
  [362, 1404],
  [262, 1484],
  [160, 1478],
] as const;

type Pair = readonly [number, number];

/** A fang between two points of the gum, bending on its way to the tip. */
function fang(g: Graphics, [ax, ay]: Pair, [bx, by]: Pair, [x, y]: Pair, bend: number): void {
  const [dx, dy] = [x - (ax + bx) / 2, y - (ay + by) / 2];
  const long = Math.hypot(dx, dy) || 1;
  const [ox, oy] = [(-dy / long) * bend, (dx / long) * bend];
  const [cx, cy] = [(bx + x) / 2 + ox * 0.6, (by + y) / 2 + oy * 0.6];
  g.moveTo(ax, ay)
    .quadraticCurveTo((ax + x) / 2 + ox, (ay + y) / 2 + oy, x, y)
    .quadraticCurveTo(cx, cy, bx, by)
    .closePath()
    .fill(TOOTH);
  g.moveTo(x, y)
    .quadraticCurveTo(cx, cy, bx, by)
    .lineTo(mix(ax, bx, 0.62), mix(ay, by, 0.62))
    .closePath()
    .fill(TOOTH_SHADE);
  g.moveTo(ax, ay)
    .quadraticCurveTo((ax + x) / 2 + ox, (ay + y) / 2 + oy, x, y)
    .quadraticCurveTo(cx, cy, bx, by)
    .stroke(line(INK, 9));
}

class Head extends Container {
  /** Behind the snout, and between the jaws. */
  private readonly far = new Graphics();
  private readonly throat = new Graphics();
  private readonly jaw = new Graphics();
  private readonly skull = new Graphics();
  private readonly fangs = new Graphics();
  private readonly face = new Graphics();
  /** The light of its eyes, seen before the rest of it. */
  readonly glare = new Graphics();
  private mood: BeastMood | null = null;

  constructor() {
    super();
    this.scale.set(FIFTH);
    this.pivot.copyFrom(NAPE);
    for (const part of [this.far, this.jaw, this.fangs]) {
      part.pivot.copyFrom(HINGE);
      part.position.copyFrom(HINGE);
    }
    this.addChild(this.far, this.throat, this.jaw, this.skull, this.fangs, this.face, this.glare);
    this.drawJaw();
    this.drawSkull();
    for (const [x, y] of [
      [424, 894],
      [236, 908],
    ])
      for (const [r, alpha] of [
        [120, 0.1],
        [74, 0.18],
        [40, 0.3],
      ])
        this.glare.circle(x, y, r).fill({ color: 0xff2a30, alpha });
    this.glare.alpha = 0;
    this.show("fierce");
    this.bite(0);
  }

  /** `open` goes up to 1, and even then it isn't much. */
  bite(open: number): void {
    const turn = -0.12 * unit(open);
    for (const part of [this.far, this.jaw, this.fangs]) part.rotation = turn;
    const g = this.throat.clear();
    if (open < 0.02) return;
    // Dark, from the lip to wherever the jaw is now.
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const lower = GUM.map(([x, y]) => {
      const [dx, dy] = [x - HINGE.x, y + 16 - HINGE.y];
      return `L${HINGE.x + dx * cos - dy * sin},${HINGE.y + dx * sin + dy * cos}`;
    });
    trace(g, `M150,1470 ${LIP} ${lower.join(" ")} Z`, 0x2a0b10);
  }

  show(mood: BeastMood): void {
    if (mood === this.mood) return;
    this.mood = mood;
    const g = this.face.clear();
    const scared = mood === "frozen";
    // Sunk deep under the brows.
    trace(
      g,
      "M346,944 C366,892 396,858 440,842 L556,790 C552,826 528,850 496,866 C476,910 432,940 378,950 Z M152,826 C190,832 222,860 244,892 C258,916 264,940 266,962 L226,950 C196,926 170,880 152,826 Z",
      0x2b1d1a,
    );
    if (scared) {
      g.ellipse(424, 886, 62, 52).fill(0xfff6ef).stroke(line(INK, 13));
      g.ellipse(222, 898, 31, 45).fill(0xfff6ef).stroke(line(INK, 13));
      g.circle(414, 892, 11).circle(216, 904, 9).fill(EYE);
    } else {
      trace(g, "M366,934 C378,900 402,876 434,866 L482,854 C476,884 452,910 420,922 C402,930 384,934 366,934 Z", EYE);
      trace(g, "M212,872 L234,884 C246,900 254,918 260,938 L240,932 C228,914 218,896 212,872 Z", EYE);
      trace(g, "M432,872 Q450,884 440,908 Q422,898 432,872 Z M234,890 l12,24 l-4,6 l-12,-22 Z", 0x3a0508);
      g.circle(406, 896, 8).circle(224, 888, 5).fill(0xff9c94);
    }
    // Two heavy brows, meeting over the snout. Even they can be surprised.
    const up = scared ? -58 : 0;
    const near = `M290,${946 + up * 0.35} C290,${880 + up} 318,${800 + up} 372,${742 + up} C420,${700 + up} 486,${688 + up} 540,${694 + up} C584,${704 + up} 602,${740 + up} 586,${768 + up} C572,${790 + up} 552,${792 + up} 536,${798 + up} C478,${806 + up} 412,${824 + up} 366,${860 + up} C332,${888 + up} 312,${922 + up * 0.7} 304,${952 + up * 0.35} Z`;
    const far = `M288,${946 + up * 0.35} C284,${880 + up} 268,${800 + up} 236,${750 + up} C212,${718 + up} 184,${708 + up} 160,${716 + up} C130,${730 + up} 116,${766 + up} 128,${800 + up} C134,${818 + up} 142,${826 + up} 154,${828 + up} C200,${838 + up} 232,${868 + up} 250,${900 + up} C262,${922 + up * 0.7} 270,${940 + up * 0.5} 276,${956 + up * 0.35} Z`;
    trace(g, near, SKIN);
    trace(g, far, SKIN);
    trace(
      g,
      `M372,${742 + up} C420,${700 + up} 486,${688 + up} 540,${694 + up} C510,${708 + up} 440,${722 + up} 392,${770 + up} C352,${808 + up} 318,${862 + up} 300,${920 + up * 0.6} C304,${850 + up} 330,${780 + up} 372,${742 + up} Z`,
      LIGHT,
    );
    // Thin where the ridge begins, thick where its shadow falls on the eye.
    trace(
      g,
      `M300,${900 + up} C304,${850 + up} 324,${790 + up} 372,${742 + up} C420,${700 + up} 486,${688 + up} 540,${694 + up} M276,${900 + up} C272,${850 + up} 262,${794 + up} 236,${750 + up} C212,${718 + up} 184,${708 + up} 160,${716 + up}`,
      undefined,
      line(FOLD, 9),
    );
    trace(
      g,
      `M540,${694 + up} C584,${704 + up} 602,${740 + up} 586,${768 + up} C572,${790 + up} 552,${792 + up} 536,${798 + up} C478,${806 + up} 412,${824 + up} 366,${860 + up} C332,${888 + up} 312,${922 + up * 0.7} 304,${952 + up * 0.35} M150,${826 + up} C200,${838 + up} 232,${868 + up} 250,${900 + up} C262,${922 + up * 0.7} 270,${940 + up * 0.5} 276,${956 + up * 0.35} L304,${952 + up * 0.35}`,
      undefined,
      line(INK, 15),
    );
    if (!scared) return;
    // A cold drop runs down its forehead.
    trace(g, "M640,520 C604,580 598,626 640,634 C684,626 676,580 640,520 Z", 0xbfe9ff, line(INK, 10));
    trace(g, "M622,600 Q626,616 640,618", undefined, line(0xffffff, 8));
  }

  private drawJaw(): void {
    // The far side of the mouth, past the cheek.
    fang(this.far, [118, 902], [142, 846], [96, 834], -14);
    fang(this.far, [122, 982], [140, 930], [70, 906], -14);
    fang(this.far, [140, 1030], [152, 1000], [104, 990], -8);
    fang(this.far, [100, 1424], [118, 1366], [66, 1322], -14);
    const g = this.jaw;
    const shape = `M148,1466 ${LIP} L960,820 C966,900 958,975 905,1010 C870,1030 830,1035 800,1045 C730,1095 660,1165 600,1235 C530,1320 470,1390 416,1478 C412,1500 416,1520 406,1538 C394,1566 350,1574 322,1584 C290,1602 240,1614 200,1600 C170,1586 148,1572 143,1552 C138,1530 138,1500 148,1466 Z`;
    trace(g, shape, SKIN);
    trace(
      g,
      "M960,900 C930,914 880,935 850,955 C815,985 770,1000 720,1000 C680,1010 640,1050 600,1090 C540,1150 470,1240 440,1310 C420,1370 412,1420 416,1478 C470,1390 530,1320 600,1235 C660,1165 730,1095 800,1045 C830,1035 870,1030 905,1010 C946,980 962,940 960,900 Z M196,1598 C220,1556 290,1548 372,1564 C340,1580 290,1602 240,1606 Z",
      SHADE,
    );
    trace(
      g,
      "M700,1036 L784,1036 M716,1016 L800,1022 M470,1300 L430,1392 M452,1322 L424,1400 M268,1504 C318,1500 350,1466 366,1428 M154,1494 Q176,1504 204,1492",
      undefined,
      line(FOLD, 8),
    );
    trace(g, shape, undefined, line(INK, 18));
  }

  private drawSkull(): void {
    const g = this.skull;
    const outline = `M560,40 C470,110 400,165 330,262 C265,352 215,455 200,520 C188,570 184,610 184,648 C172,690 128,702 119,745 C114,785 132,812 150,826 C140,880 136,950 142,998 C160,1045 190,1075 195,1115 C197,1180 178,1230 164,1270 C132,1284 112,1318 110,1362 C108,1405 122,1440 148,1466 ${LIP}`;
    trace(
      g,
      `${outline} C906,858 928,868 926,892 L960,830 C966,760 966,700 976,640 C1010,560 1010,440 960,300 C900,200 800,60 740,-14 L560,40 Z`,
      SKIN,
    );
    // Light on its forehead, and the dark side of the neck and the cheek.
    trace(
      g,
      "M560,44 L760,-20 L700,84 C590,140 500,210 432,296 C340,410 262,490 206,600 C206,520 262,380 330,272 C400,170 470,104 560,44 Z",
      LIGHT,
    );
    trace(
      g,
      "M1000,250 C930,268 900,290 892,320 C885,372 862,408 836,452 C815,500 805,560 790,620 L757,668 C800,660 852,668 906,772 C916,800 920,840 926,880 L960,830 C966,760 966,700 976,640 C1012,560 1024,380 1000,250 Z M596,504 C562,560 560,620 566,690 C600,712 612,742 590,784 C620,760 622,720 612,690 C590,640 584,570 596,504 Z M292,948 C262,870 262,790 330,728 L366,720 C334,776 304,850 292,948 Z",
      SHADE,
    );
    trace(g, "M286,1282 C312,1290 324,1310 316,1322 L292,1342 C294,1318 292,1300 286,1282 Z", SHADE);
    // Veins, in pairs of lines that never quite touch.
    trace(
      g,
      "M246,464 C250,530 248,590 254,636 Q262,660 288,672 M258,470 C262,510 262,530 266,548 M340,392 C322,440 300,500 262,546 M352,388 C336,446 312,506 272,552 M582,394 C560,452 540,482 510,524 C492,560 490,610 480,662 M570,392 C548,446 530,474 504,506 M500,484 C494,540 484,600 470,660 M390,622 C392,660 380,690 340,730 M404,660 Q420,676 436,668 L386,704",
      undefined,
      line(FOLD, 7),
    );
    trace(
      g,
      "M668,156 C740,180 800,260 838,345 C860,400 890,450 924,492 M812,240 C836,300 850,350 858,408 M748,298 C790,335 825,350 850,392 M1016,226 C1030,320 1030,390 1020,460",
      undefined,
      line(FOLD, 9),
    );
    // The cheek, folded over the corner of the mouth.
    trace(
      g,
      "M506,940 C540,880 600,800 664,744 C710,690 752,664 800,664 C850,668 884,716 906,774 M890,826 C906,850 928,868 926,894 C922,914 902,914 880,922 M936,546 C926,640 930,760 958,840",
      undefined,
      line(INK, 10),
    );
    trace(
      g,
      "M838,688 L884,732 M850,686 L896,744 M416,994 Q428,950 462,920 M462,1004 Q478,950 508,916 M480,1006 Q498,960 530,924 M196,1004 Q186,950 166,890 M204,980 Q196,930 178,880",
      undefined,
      line(FOLD, 7),
    );
    // The bridge of the snout, and its wrinkles.
    trace(
      g,
      "M236,1026 C250,988 270,966 298,962 C325,965 342,995 350,1030 M368,1068 C348,1108 360,1160 380,1200 M340,1226 Q352,1200 380,1190 M352,1230 L372,1196",
      undefined,
      line(FOLD, 8),
    );
    trace(g, "M165,1270 C200,1248 250,1252 292,1276 M214,1268 C256,1272 286,1292 290,1340", undefined, line(INK, 10));
    trace(
      g,
      "M206,1420 C212,1390 240,1370 274,1376 C254,1384 236,1400 238,1424 Z M130,1366 C136,1390 144,1402 158,1412 C156,1392 146,1376 130,1366 Z",
      INK,
    );
    // Teeth from above, over the lower lip.
    fang(g, [410, 1184], [444, 1168], [436, 1256], -10);
    fang(g, [446, 1128], [476, 1112], [474, 1184], -8);
    fang(g, [484, 1070], [516, 1056], [504, 1122], -8);
    fang(g, [590, 1002], [618, 984], [608, 1064], -8);
    fang(g, [632, 946], [664, 920], [658, 1026], -10);
    fang(g, [668, 872], [706, 846], [708, 962], -12);
    trace(g, outline, undefined, line(INK, 19));
    trace(g, "M978,632 C966,700 964,760 960,832", undefined, line(INK, 17));

    // And from below, bigger towards the corner. These go with the jaw.
    const t = this.fangs;
    fang(t, [422, 1182], [444, 1160], [426, 1122], 6);
    fang(t, [468, 1112], [494, 1092], [460, 1062], 8);
    fang(t, [608, 990], [640, 966], [598, 934], 10);
    fang(t, [646, 934], [676, 908], [636, 866], 12);
    fang(t, [692, 852], [742, 826], [654, 690], 22);
    fang(t, [738, 824], [790, 812], [710, 652], 24);
    fang(t, [790, 812], [818, 820], [820, 756], -6);
    fang(t, [824, 826], [860, 850], [848, 724], -12);
    fang(t, [848, 850], [876, 868], [874, 818], -5);
    // The tusks at the front.
    fang(t, [118, 1484], [150, 1464], [86, 1428], 8);
    fang(t, [150, 1476], [172, 1464], [142, 1434], 5);
    fang(t, [234, 1472], [268, 1476], [250, 1428], -4);
    fang(t, [304, 1454], [342, 1424], [268, 1378], 14);
    fang(t, [322, 1418], [356, 1386], [312, 1310], 14);
  }
}

// --- All of it ----------------------------------------------------------------------

export interface BeastPose {
  /** Out of the water, from 0 to 1. */
  up: number;
  /** ms into its sway. */
  ms: number;
  /** How open its mouth is: 1 is chattering teeth, never a roar. */
  bite?: number;
  /** How much it shakes, from 0 to 1. */
  fear?: number;
  /** How far down and forward its head goes, from 0 to 1. */
  lunge?: number;
  /** Where the surface is at `x`, both in its own px. Flat at 0 if nobody says. */
  water?: (x: number) => number;
}

/** How tall it's drawn, from the water to the tip of its sail. */
const TALL = 560;

/** The whole of it, rising from the water line at (0, 0), `height` px tall. `side`: which way it looks. */
export class Beast {
  readonly view = new Container();
  private readonly tail = new Graphics();
  private readonly neck = new Graphics();
  /** The water it stirs. It can go in front of a wave that hides the rest of it. */
  readonly foam = new Graphics();
  private readonly head = new Head();

  constructor(height: number, side: 1 | -1) {
    const k = height / TALL;
    this.view.scale.set(-side * k, k);
    // Whatever is under the water stays there.
    const surface = new Graphics().rect(-900, -1400, 2100, 1440).fill(0xffffff);
    const above = new Container({ children: [this.tail, this.neck, this.head] });
    above.mask = surface;
    this.view.addChild(surface, above, this.foam);
    this.pose({ up: 0, ms: 0 });
  }

  show(mood: BeastMood): void {
    this.head.show(mood);
  }

  /** The red light of its eyes, from 0 to 1. */
  set glare(alpha: number) {
    this.head.glare.alpha = alpha;
  }

  pose({ up, ms, bite = 0, fear = 0, lunge = 0, water = () => 0 }: BeastPose): void {
    const calm = 1 - fear;
    const drop = (1 - up) * 640;
    const shake = fear * Math.sin(ms / 14) * 5;
    const sway = Math.sin(ms / 900) * 13 * calm + shake + fear * 46;
    const nod = Math.sin(ms / 1300 + 1) * 8 * calm;
    const breath = 1 + Math.sin(ms / 1100) * 0.014;
    const bend = (x: number, y: number, w: number, k: number, reach = 0): Knot => ({
      x: x + sway * k - lunge * reach * 168,
      y: y + nod * k + lunge * reach * 150 + fear * k * 26 + drop,
      w: w * breath,
    });
    const neck = spineOf(
      [
        bend(-62, -398, 70, 1, 1),
        bend(6, -444, 64, 1, 0.86),
        bend(82, -432, 65, 0.86, 0.6),
        bend(138, -360, 65, 0.64, 0.34),
        bend(142, -262, 67, 0.4, 0.14),
        bend(108, -158, 71, 0.2),
        bend(72, -58, 76, 0.08),
        bend(60, 66, 80, 0),
      ],
      11,
    );
    this.neck.clear();
    drawFin(this.neck, neck, {
      side: -1,
      tall: (d) => 25 * unit((d - 190) / 60),
      colors: KEEL,
      stripe: 25,
    });
    drawFin(this.neck, neck, {
      side: 1,
      // One long blade behind its head, then lower and lower.
      tall: (d) => (d < 104 ? 112 * (d / 104) ** 1.12 : mix(84, 34, unit((d - 104) / 330))),
      colors: SAIL,
      stripe: 29,
      first: 104,
    });
    drawSkin(this.neck, neck, ms);

    // Further back, a loop of it, and its tail.
    const late = unit(up * 1.35 - 0.35);
    const sink = (1 - late) * 330;
    const wave = Math.sin(ms / 760) * 7;
    this.tail.clear();
    const end = spineOf(
      [
        { x: 470, y: 96 + sink, w: 33 },
        { x: 486, y: 0 + sink, w: 28 },
        { x: 516 + wave * 0.6, y: -78 + sink, w: 20 },
        { x: 522 + wave * 1.6 + shake, y: -150 + sink, w: 8 },
      ],
      9,
    );
    drawFan(this.tail, end, 1.04);
    drawSkin(this.tail, end, ms + 900);
    const loop = spineOf(
      [
        { x: 184, y: 90 + sink, w: 50 },
        { x: 214, y: -34 + sink + wave * 0.5, w: 51 },
        { x: 298, y: -96 + sink + wave, w: 49 },
        { x: 382, y: -40 + sink + wave * 0.5, w: 46 },
        { x: 414, y: 90 + sink, w: 43 },
      ],
      9,
    );
    drawFin(this.tail, loop, {
      side: 1,
      tall: (d, left) => 36 * unit(d / 60) * unit(left / 60),
      colors: SAIL,
      stripe: 27,
    });
    drawSkin(this.tail, loop, ms + 400);

    const [top, next] = neck;
    this.head.position.set(top.x, top.y);
    this.head.rotation = 0.04 + lunge * 0.12 - fear * 0.1 + Math.sin(ms / 1300) * 0.022 * calm + shake * 0.004;
    this.head.rotation += (Math.atan2(next.y - top.y, next.x - top.x) + 0.6) * 0.25;
    this.head.bite(bite);
    this.paintFoam(up, late, ms, water);
  }

  private paintFoam(up: number, late: number, ms: number, water: (x: number) => number): void {
    const g = this.foam.clear();
    // The most when it breaks through.
    const wild = 1 + 1.1 * Math.sin(unit(up) * Math.PI);
    for (const [color, size, lift] of [
      [0xa9d6ef, 1.2, 3],
      [0xf2fbff, 0.86, 0],
    ] as const) {
      for (const [x, wide, out] of [
        [66, 104, unit(up * 6)],
        [200, 66, unit(late * 4)],
        [402, 60, unit(late * 4)],
        [482, 46, unit(late * 5)],
      ]) {
        if (out <= 0) continue;
        const n = Math.round(wide / 11);
        for (let i = 0; i <= n; i++) {
          const t = (i / n) * 2 - 1;
          const bob = Math.sin(ms / 240 + i * 1.9 + x);
          const r = (11 + 5 * Math.sin(i * 2.7 + x) + bob * 2) * size * out * (1 - 0.3 * t * t) * wild;
          const at = x + t * wide * (0.94 + 0.12 * (wild - 1));
          g.ellipse(at, water(at) + 30 + lift - bob * 2 - (wild - 1) * 7, r * 1.3, r * 0.78);
        }
      }
      g.fill(color);
    }
  }
}

// --- Face to face ---------------------------------------------------------------------

/** Its face from the front, close enough to count its teeth. About 210 px wide, around (0, 0). */
export function drawStare(): { view: Container; show(mood: BeastMood): void } {
  const g = new Graphics();
  const eyes = new Graphics();
  const face =
    "M165,-160 C140,-20 122,110 124,200 L126,332 C96,328 62,360 48,410 C34,470 44,540 70,592 C84,622 104,642 128,646 C150,640 168,655 182,684 C196,730 204,780 240,830 C270,862 315,872 350,886 L352,944 C372,958 380,965 380,985 C378,1040 392,1095 440,1122 C500,1142 580,1138 650,1120 C710,1106 770,1088 800,1062 C822,1040 828,1000 824,950 L820,860 C832,815 868,775 915,760 L975,746 C1010,720 1040,680 1044,620 L1044,516 C1072,480 1096,420 1096,352 C1092,296 1060,250 1006,226 L1012,180 L1040,-160 Z";
  trace(
    g,
    "M1000,-160 L1012,60 C1100,160 1180,360 1220,590 C1190,800 1150,960 1160,1300 L1700,1300 L1700,-160 Z",
    SKIN,
  );
  trace(g, "M1000,-160 L1012,60 C1100,160 1180,360 1220,590 C1190,800 1150,960 1160,1300 L860,1300 L860,-160 Z", SHADE);
  trace(g, face, SKIN);
  // The dark between its brows, under them, and below the cheeks.
  trace(
    g,
    "M330,-160 L336,168 C392,196 424,262 434,330 C432,352 424,356 412,350 C380,330 340,262 300,236 C270,228 246,238 232,262 C196,250 172,210 184,96 C150,160 152,240 214,276 L330,322 L420,400 L412,520 L396,600 C408,636 470,662 520,656 C590,640 640,600 652,556 L612,470 L560,404 L640,250 C680,216 730,214 760,170 C790,100 770,40 744,18 C748,80 736,104 700,110 C650,130 620,180 590,240 C570,290 552,330 532,334 C512,330 508,300 514,262 C530,200 560,130 604,72 L590,-160 Z",
    SHADE,
  );
  trace(
    g,
    "M128,330 C180,330 250,372 300,420 C340,440 372,470 378,530 C350,480 320,450 290,430 C240,390 180,350 128,330 Z M150,640 C168,590 200,582 236,600 L280,730 L340,760 L346,880 C300,866 260,850 236,826 C204,780 196,730 182,684 C168,655 158,644 150,640 Z M742,440 C770,340 800,250 870,204 C930,180 980,196 1006,226 C940,226 880,250 830,330 C800,380 770,420 742,440 Z M824,950 L820,860 C832,815 868,775 915,760 L975,746 C1010,720 1040,680 1044,620 L1044,516 C1000,500 960,506 940,560 L1000,560 C1010,600 1000,650 980,672 C920,668 860,690 834,760 Z M440,965 C500,910 560,892 610,895 C670,900 720,925 744,940 C700,1000 640,1026 570,1024 C510,1020 460,1000 440,965 Z",
    SHADE,
  );
  // Frown lines, one for every hundred years.
  trace(
    g,
    "M272,36 L400,118 M300,22 L372,84 M356,140 C400,180 430,230 440,276 M372,170 C408,200 430,250 436,300 M470,104 C462,160 468,210 474,258 M488,130 C476,180 478,220 480,270 M530,150 C500,190 488,230 486,280 M560,96 C520,160 496,210 490,250 M466,300 L468,404 M486,300 L500,376 L556,404 M584,24 L560,84 M548,24 L540,60",
    undefined,
    line(INK, 9),
  );
  trace(
    g,
    "M436,524 C490,486 560,484 612,500 M430,556 C486,520 560,512 616,526 M412,436 Q400,442 390,436 M440,430 L470,408 M556,404 L520,390 M668,524 Q690,530 712,556 M664,538 Q684,546 700,566 M370,590 Q380,562 400,544 M384,586 L410,556 M300,384 Q326,430 342,506 M290,396 Q316,440 330,478",
    undefined,
    line(INK, 8),
  );
  // The muzzle, its two nostrils, and a very long lip.
  trace(g, "M398,560 C350,610 330,690 346,780 M664,528 C720,570 760,640 768,720", undefined, line(INK, 11));
  trace(
    g,
    "M398,690 Q424,662 464,698 Q428,684 398,690 Z M594,692 Q606,642 650,642 Q616,656 594,692 Z",
    INK,
    line(INK, 6),
  );
  trace(
    g,
    "M346,782 C348,850 380,906 412,912 C450,900 500,872 560,862 C640,858 690,872 742,862 C772,842 782,790 782,736 M490,900 Q530,874 598,876 M444,964 Q480,936 520,930 M640,922 Q700,924 742,936 M344,744 C310,720 270,690 236,600 C222,560 200,540 176,520 C140,510 124,480 118,430 M786,700 C800,650 840,620 856,560 C860,500 866,430 912,408 C940,372 980,392 1002,388",
    undefined,
    line(INK, 11),
  );
  trace(
    g,
    "M126,332 C180,324 250,372 304,430 M744,440 C776,340 812,262 950,226 M1044,516 C1010,500 980,502 952,522 M824,846 C830,800 868,770 915,760 L975,746",
    undefined,
    line(INK, 11),
  );
  const teeth: [Pair, Pair, Pair, number][] = [
    [[372, 890], [414, 912], [344, 782], 12],
    [[418, 908], [466, 900], [408, 776], 14],
    [[468, 890], [498, 882], [466, 800], 8],
    [[638, 866], [672, 864], [646, 784], -8],
    [[678, 866], [728, 866], [696, 716], -14],
    [[728, 862], [776, 826], [768, 690], -12],
    // Up its left cheek...
    [[124, 500], [158, 520], [112, 410], 7],
    [[158, 520], [198, 526], [170, 404], -8],
    [[198, 528], [222, 560], [218, 458], -5],
    [[226, 566], [252, 612], [246, 676], 5],
    [[250, 640], [282, 696], [268, 726], 6],
    [[272, 690], [304, 716], [290, 620], -6],
    [[300, 712], [330, 736], [320, 776], 5],
    // ...and up its right one.
    [[886, 420], [926, 396], [886, 304], 9],
    [[926, 392], [964, 376], [932, 258], 9],
    [[964, 382], [1008, 392], [994, 276], -10],
    [[846, 520], [882, 478], [826, 414], 10],
    [[880, 470], [912, 434], [906, 524], -8],
    [[848, 560], [876, 540], [866, 660], -7],
    [[812, 632], [846, 598], [812, 540], 8],
    [[790, 664], [816, 634], [784, 572], 7],
    [[806, 652], [838, 618], [836, 700], -6],
  ];
  for (const [a, b, tip, bend] of teeth) fang(g, a, b, tip, bend);
  // Two eyes that have never been refused anything. Until now.
  const show = (mood: BeastMood): void => {
    eyes.clear();
    if (mood === "frozen") {
      eyes.ellipse(374, 378, 47, 52).fill(0xfff6ef).stroke(line(INK, 13));
      eyes.ellipse(620, 326, 50, 60).fill(0xfff6ef).stroke(line(INK, 13));
      eyes.circle(380, 384, 10).circle(612, 334, 11).fill(EYE);
      for (const [x, y] of [
        [246, 250],
        [728, 214],
      ])
        trace(eyes, `M${x},${y} c-24,40 -28,68 0,74 c28,-6 24,-36 0,-74 Z`, 0xbfe9ff, line(INK, 9));
      return;
    }
    trace(eyes, "M318,318 C352,322 400,362 424,424 L400,440 C356,424 330,380 318,318 Z", 0x1c0f10);
    trace(eyes, "M576,374 C584,316 620,262 668,248 C682,268 676,300 656,336 C640,366 612,376 576,374 Z", 0x1c0f10);
    trace(eyes, "M330,326 C360,336 396,368 416,414 C396,420 372,408 354,386 C338,364 330,346 330,326 Z", EYE);
    trace(eyes, "M586,362 C592,318 622,276 666,266 C674,286 664,314 644,338 C628,360 608,366 586,362 Z", EYE);
    eyes.ellipse(378, 384, 9, 17).ellipse(614, 334, 9, 20).fill(0x3a0508);
    eyes.circle(364, 364, 7).circle(636, 302, 8).fill(0xffb0a8);
  };
  show("fierce");
  // The sea is still running down its face.
  trace(
    g,
    "M258,66 C250,120 274,160 268,232 M316,120 C280,150 286,190 288,234 M282,304 C284,360 270,384 254,440 C240,480 240,520 246,566 M322,364 Q300,400 282,398 M104,396 C70,450 88,520 104,574 L108,640 M100,570 L156,634 M888,20 C900,120 930,200 966,226 M902,20 C920,120 950,220 1000,236 C1046,262 1064,320 1062,480 M876,270 C870,330 886,390 886,430 M664,316 Q700,296 704,340 L714,450 M430,910 L442,974 C470,1010 460,1050 484,1128 M760,858 C790,920 740,960 782,1004 L770,1076 M914,414 C920,480 960,480 966,540 C960,600 990,650 978,744 M960,540 C900,620 890,680 912,760",
    undefined,
    line(WET, 7, 0.86),
  );
  trace(g, face, undefined, line(INK, 20));
  const head = new Container({ children: [g, eyes] });
  head.pivot.set(505, 400);
  head.scale.set(FIFTH);
  return { view: new Container({ children: [head] }), show };
}

// --- Look who was in there --------------------------------------------------------------

export type LittleMood = "shy" | "thirsty" | "happy";

/**
 * What's left of the Great Thirst once the anger is gone: a little eel with
 * big eyes that never dared to ask for a glass of water. It comes out of the
 * water at (0, 0), about 92 px tall.
 */
export class LittleThirst {
  readonly view = new Container();
  private readonly body = new Graphics();
  private readonly tail = new Graphics();
  private readonly head = new Container();
  private readonly look = new Graphics();
  private mood: LittleMood | null = null;
  private readonly shut = drawLittleHead();
  private readonly sipping = drawLittleHead(true);
  private readonly jaw = drawLittleJaw();

  /** `side`: which way it looks. */
  constructor(private readonly side: 1 | -1) {
    const all = new Container({ children: [this.tail, this.body, this.head] });
    all.scale.set(-side * 0.42, 0.42);
    const surface = new Graphics().rect(-90, -160, 180, 163).fill(0xffffff);
    all.mask = surface;
    this.view.addChild(surface, all);
    this.head.pivot.set(8, -112);
    this.head.addChild(this.jaw, this.sipping, this.shut, this.look);
    this.show("shy");
    this.sip(0);
    this.pose({ up: 0, ms: 0 });
  }

  /** The tip of its snout, from the water line. */
  get mouth(): Point {
    return { x: this.side * (92 - this.head.x) * 0.42, y: (this.head.y - 2) * 0.42 };
  }

  /** Opens its long jaws to drink, from 0 (shut) to 1. */
  sip(open: number): void {
    this.shut.visible = open < 0.03;
    this.jaw.visible = this.sipping.visible = !this.shut.visible;
    this.jaw.rotation = -0.36 * open;
  }

  show(mood: LittleMood): void {
    if (mood === this.mood) return;
    this.mood = mood;
    const g = this.look.clear();
    if (mood === "happy") {
      trace(g, "M-8,-146 Q8,-168 24,-146 M-52,-146 Q-41,-166 -30,-147", undefined, line(INK, 5));
    } else {
      const down = mood === "shy";
      for (const [x, rx, ry] of [
        [8, 16, 20],
        [-41, 11.5, 19],
      ]) {
        g.ellipse(x, -152, rx, ry).fill(0x23090d);
        g.ellipse(x, -145, rx * 0.72, ry * 0.52).fill(0xc22b36);
        g.ellipse(x, -140, rx * 0.42, ry * 0.24).fill(0xff8a7c);
        g.circle(x - rx * 0.32, -160 + Number(down) * 3, rx * 0.36)
          .circle(x + rx * 0.36, -145, rx * 0.17)
          .fill(0xffffff);
      }
      // Worried brows, or raised ones.
      trace(
        g,
        down
          ? "M-8,-180 Q8,-188 24,-178 M-30,-181 Q-42,-186 -52,-176"
          : "M-6,-186 Q10,-194 24,-184 M-32,-186 Q-42,-192 -52,-182",
        undefined,
        line(INK, 4.4),
      );
      if (down) trace(g, "M44,-206 C34,-190 34,-178 45,-177 C57,-178 56,-190 44,-206 Z", 0xbfe9ff, line(0x2f6f9c, 2.6));
    }
    g.ellipse(33, -128, 11, 6.5)
      .ellipse(-62, -141, 6, 5)
      .fill({ color: 0xff8f86, alpha: down(mood) });
  }

  pose({ up, ms, fear = 0 }: { up: number; ms: number; fear?: number }): void {
    const happy = this.mood === "happy";
    const drop = (1 - up) * 235;
    const shake = fear * Math.sin(ms / 16) * 3;
    const sway = Math.sin(ms / (happy ? 260 : 700)) * (happy ? 9 : 5) + shake;
    const bones = spineOf(
      [
        { x: 0 + sway, y: -124 + drop, w: 34 },
        { x: 14 + sway * 0.7, y: -88 + drop, w: 33 },
        { x: 26 + sway * 0.3, y: -44 + drop, w: 36 },
        { x: 18, y: 0 + drop, w: 40 },
        { x: 8, y: 44 + drop, w: 43 },
      ],
      7,
    );
    this.body.clear();
    drawFin(this.body, bones, { side: 1, tall: (d) => 20 * unit(d / 20), colors: SAIL, stripe: 19 });
    drawSkin(this.body, bones, ms);
    const wag = Math.sin(ms / (happy ? 120 : 520)) * (happy ? 13 : 5);
    this.tail.clear();
    const end = spineOf(
      [
        { x: 92, y: 40 + drop, w: 18 },
        { x: 102, y: -2 + drop, w: 15 },
        { x: 108 + wag * 0.5, y: -36 + drop, w: 10 },
        { x: 106 + wag, y: -66 + drop, w: 4 },
      ],
      7,
    );
    drawFan(this.tail, end, 0.5);
    drawSkin(this.tail, end, ms);
    this.head.position.set(8 + sway, -112 + drop + Math.sin(ms / 420) * 2);
    this.head.rotation = sway * 0.008 + (happy ? Math.sin(ms / 260) * 0.06 : 0);
  }
}

const down = (mood: LittleMood): number => (mood === "happy" ? 0.8 : 0.45);

/** A head as big as the rest of it, with a snout it hasn't grown into. */
function drawLittleHead(open = false): Graphics {
  const g = new Graphics();
  // Its sail is still a tuft.
  const crest = [
    "M6,-212 L30,-262 Q44,-256 52,-244 L34,-206 Z",
    "M34,-206 L52,-244 Q68,-232 74,-216 L52,-190 Z",
    "M52,-190 L74,-216 Q84,-202 86,-186 L62,-168 Z",
  ];
  crest.forEach((d, i) => trace(g, d, SAIL[i % 2], line(INK, 3)));
  // With its jaws open, everything under the line of the mouth is the other half (see `drawLittleJaw`).
  const chin = open
    ? "C10,-94 0,-95 -8,-100 L-6,-117 Q-22,-108 -42,-106 Q-68,-102 -91,-111"
    : "C2,-91 -22,-89 -42,-93 C-66,-94 -90,-100 -94,-120";
  const head = `M-58,-152 C-64,-196 -34,-220 4,-219 C46,-217 70,-186 65,-148 C62,-122 46,-104 22,-97 ${chin} C-96,-138 -78,-150 -58,-152 Z`;
  trace(g, head, SKIN);
  trace(g, "M-50,-176 C-44,-204 -20,-214 4,-213 C22,-212 38,-204 47,-192 C22,-204 -26,-206 -50,-176 Z", LIGHT);
  trace(
    g,
    open
      ? "M65,-148 C62,-122 46,-104 22,-97 C10,-94 0,-95 -8,-100 L-6,-117 Q34,-116 65,-148 Z"
      : "M65,-148 C62,-122 46,-104 22,-97 C2,-91 -22,-89 -42,-93 C-66,-94 -86,-99 -92,-112 C-60,-100 -20,-102 10,-108 C38,-114 54,-128 65,-148 Z",
    SHADE,
  );
  trace(g, "M26,-206 C24,-196 26,-190 32,-184 M36,-202 L31,-190", undefined, line(FOLD, 2.4));
  trace(g, head, undefined, line(INK, 4));
  // A mouth that tries to look dangerous.
  if (!open) trace(g, "M-90,-111 Q-66,-101 -40,-106 Q-20,-110 -8,-118 Q-2,-122 2,-119", undefined, line(INK, 3.4));
  trace(
    g,
    open
      ? "M-80,-107 L-75,-95 L-69,-105 Z M-40,-106 L-34,-95 L-29,-107 Z"
      : "M-80,-108 L-77,-120 L-69,-105 Z M-34,-107 L-27,-119 L-22,-110 Z",
    TOOTH,
    line(INK, 2.4),
  );
  g.ellipse(-83, -128, 2.6, 3.2).ellipse(-68, -131, 2.8, 3.4).fill(INK);
  return g;
}

/** The lower half of its snout: flat and plain, like a crocodile's. It hangs from the corner of the mouth. */
function drawLittleJaw(): Graphics {
  const g = new Graphics();
  trace(
    g,
    "M-4,-116 Q-22,-107 -42,-105 Q-66,-102 -86,-108 C-90,-99 -72,-93 -42,-92 C-20,-90 2,-91 10,-97 Z",
    SHADE,
    line(INK, 3.6),
  );
  g.pivot.set(-6, -106);
  g.position.set(-6, -106);
  return g;
}
