/**
 * Xaks's cape: a captain's coat worn over both shoulders, closed over the
 * side of the arm he lost. It's heavy: it hangs in long folds down to two
 * points, lags behind every step, and only flies when the air (or his will)
 * gets under it. Springs do the work, so no two steps look the same.
 */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp } from "../shared/math";
import { cloth, curve, line, trace } from "./xaksLook";

const CLOTH = 0x1d1f33;
const SHADE = 0x12131f;
const LIGHT = 0x3d4262;
const LINING = 0x35232f;
const LINING_DEEP = 0x22151f;
const LINING_LIGHT = 0x553b4b;

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const between = (a: Point, b: Point, t: number): Point => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) });
const points = (...list: [number, number][]): Point[] => list.map(([x, y]) => ({ x, y }));

/** A corner of the cloth: how far it is from where it hangs, pulled back by a spring. */
class Corner implements Point {
  x = 0;
  y = 0;
  private vx = 0;
  private vy = 0;

  constructor(
    private readonly pull: number,
    private readonly drag: number,
  ) {}

  follow(x: number, y: number, ms: number): void {
    // Small steps keep it steady on a slow frame.
    for (let left = Math.min(ms, 120); left > 0; left -= 8) {
      const dt = Math.min(8, left) / 1000;
      this.vx += ((x - this.x) * this.pull - this.vx * this.drag) * dt;
      this.vy += ((y - this.y) * this.pull - this.vy * this.drag) * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
    }
  }
}

/** The middle and the tip of a fall of cloth. The tip is looser. */
class Fall {
  readonly middle = new Corner(150, 15);
  readonly tip = new Corner(74, 9.5);

  /** Pushes it: how far the wind takes its tip, and its middle. */
  blow(tip: Point, middle: Point, ms: number): void {
    this.middle.follow(middle.x, middle.y, ms);
    this.tip.follow(tip.x, tip.y, ms);
  }
}

/** What moves the air around him. */
export interface Air {
  deltaMs: number;
  /** Sideways speed, from -1 to 1. */
  drift: number;
  /** Falling (1) or going up (-1). */
  fall: number;
  /** 0: on his feet, 1: off the ground. */
  flight: number;
  /** His will, from 0 to 1. */
  will: number;
}

/** How loose each point of an edge is, from the neck to the tip. */
const LOOSE = [0, 0, 0.05, 0.27, 0.53, 0.79, 1] as const;

const LAST = LOOSE.length - 1;

/** Edges from the neck to the tip, as they hang on a day without wind. */
const NEAR = {
  outer: points([-6, -57], [-15.4, -56.6], [-22.4, -50.6], [-25.6, -40], [-29.4, -27.4], [-31.8, -14.4], [-22.4, -0.8]),
  inner: points([-5.4, -55], [-10, -50], [-14, -43], [-16.4, -34], [-17.8, -24.5], [-18.8, -12.5], [-22.4, -0.8]),
  shut: points([1, -54], [2.4, -48], [3.6, -40], [4.6, -31], [5.4, -21], [6.2, -11], [4.6, -2.6]),
};
const FAR = {
  outer: points([6, -57], [15.6, -56.8], [22.8, -51], [26.4, -40], [30.6, -27.4], [33.4, -14.4], [23, -0.8]),
  inner: points([5.4, -55], [6.8, -50.5], [9.2, -44], [11.6, -35], [13.8, -25.5], [16.4, -12.5], [23, -0.8]),
  shut: points([-1, -54], [-2, -48], [-2.6, -40], [-3, -31], [-3.4, -21], [-3.6, -11], [-5, -3.4]),
};
/** Walking to the right: from behind, over the back of his good arm... */
const TRAIL = {
  outer: points([-3, -57], [-10.4, -56], [-15.6, -50], [-18.4, -39], [-21.6, -27], [-25.6, -14], [-28.6, -3.4]),
  inner: points([1, -55], [0, -50], [-0.6, -42], [-1.6, -33], [-3.6, -24], [-7.6, -12.6], [-14, -3]),
};
/** ...and what shows past his chest of the side that covers his shoulder. */
const LEAD = {
  outer: points([4.6, -56.6], [11, -53.6], [13.2, -46], [13.4, -36], [12.6, -26], [9.6, -14], [4.6, -5.4]),
  inner: points([3, -55], [4, -50], [5, -42], [5, -33], [4, -24], [1, -13], [-3.4, -5]),
};
/** Walking to the left, mirrored: it covers him from the chest to the back. */
const COVER = {
  outer: points([-3, -57], [-11, -56.4], [-17, -50.6], [-20, -39.6], [-23.4, -27], [-27.6, -14], [-28.6, -2.6]),
  inner: points([1.6, -56], [3.8, -50.6], [5, -43], [4.6, -34], [2.4, -24.6], [-2.4, -12.6], [-10, -2]),
};
/** Where the back ends, between the two points: higher, in three slow folds. */
const HEM = points([-27, -10], [-9.4, -7.4], [9.4, -7.4], [28, -10]);

export class Cape {
  /** Behind everything: the lining, and the side behind his good arm. */
  readonly back = new Graphics();
  /** In front, over the side of the arm he lost. */
  readonly drape = new Graphics();
  /** Both sides closed in front of him. */
  readonly wrap = new Graphics();
  readonly collar = drawCollar();
  readonly highCollar = drawHighCollar();
  readonly shoulder = drawShoulder();

  private readonly near = new Fall();
  private readonly far = new Fall();
  private readonly spine = new Fall();
  private readonly stroll = new Fall();
  private clockMs = 0;
  private stir = 0;
  private hurry = 0;

  set worn(on: boolean) {
    for (const part of this.parts) part.visible = on;
  }

  get worn(): boolean {
    return this.back.visible;
  }

  private get parts(): readonly Container[] {
    return [this.back, this.shoulder, this.drape, this.wrap, this.collar, this.highCollar];
  }

  /** Lets the air move the cloth. */
  blow({ deltaMs, drift, fall, flight, will }: Air): void {
    this.clockMs += deltaMs;
    const { clockMs } = this;
    const up = clamp(fall, 0, 1);
    // A will like his comes in waves.
    const gust = will * (0.8 + 0.16 * Math.sin(clockMs / 210) + 0.1 * Math.sin(clockMs / 83 + 1));
    const breeze = Math.sin(clockMs / 1150);
    const still = 1 - Math.min(1, will + Math.abs(drift));
    this.stir = 0.35 + 2.1 * will + 1.6 * up + 0.9 * Math.abs(drift) + 0.5 * flight;
    this.hurry = will;
    const lag = -drift * 17;
    const rise = -Math.abs(drift) * 3 - flight * 2;
    this.far.blow(
      { x: breeze * 1.3 * still + lag + gust * 37 + up * 19 + flight * 2, y: rise - gust * 24 - up * 31 },
      { x: lag * 0.36 + gust * 12 + up * 11, y: -gust * 3 - up * 11 },
      deltaMs,
    );
    this.near.blow(
      { x: breeze * 1.1 * still + lag - gust * 13 - up * 19 - flight * 2, y: rise - gust * 15 - up * 31 },
      { x: lag * 0.36 - gust * 6 - up * 11, y: -gust * 2 - up * 11 },
      deltaMs,
    );
    this.spine.blow(
      { x: lag * 0.8 + gust * 13, y: rise - gust * 13 - up * 17 },
      { x: lag * 0.3 + gust * 5, y: 0 },
      deltaMs,
    );
    const pace = Math.abs(drift);
    this.stroll.blow(
      { x: -pace * 17 - gust * 24, y: -pace * 5 - gust * 19 + Math.sin(clockMs / 260) * 1.6 * pace },
      { x: -pace * 4.6 - gust * 7, y: 0 },
      deltaMs,
    );
  }

  /** A point of an edge, moved by the wind and by the ripple that runs down the cloth. */
  private at(rest: Point, loose: number, fall: Fall, phase: number): Point {
    const { middle, tip } = fall;
    const k = loose < 0.5 ? (loose * 2) ** 1.4 : 1;
    const t = Math.max(0, loose * 2 - 1);
    const beat = this.clockMs / (300 - 190 * this.hurry) - loose * 3.8 + phase;
    return {
      x: rest.x + mix(middle.x * k, tip.x, t) + Math.sin(beat) * this.stir * loose,
      y: rest.y + mix(middle.y * k, tip.y, t) + Math.cos(beat * 0.9) * this.stir * 0.6 * loose,
    };
  }

  private edge(rest: readonly Point[], fall: Fall, phase: number): Point[] {
    return rest.map((point, i) => this.at(point, LOOSE[i], fall, phase));
  }

  /** One side of it, from its outer edge to its inner one, with its folds. */
  private side(g: Graphics, outer: Point[], inner: Point[], shaded = false): void {
    const fold = (k: number, from = 0): Point[] => outer.map((p, i) => between(p, inner[i], k)).slice(from);
    const shape = (a: Point[], b: Point[]): Graphics => {
      curve(g, a, "move");
      const [from, to] = [a[a.length - 1], b[b.length - 1]];
      const wide = Math.hypot(to.x - from.x, to.y - from.y);
      const up = [...b].reverse();
      // Either a straight hem, or both edges meet in a point.
      if (wide > 3) g.quadraticCurveTo((from.x + to.x) / 2, (from.y + to.y) / 2 + wide * 0.07, to.x, to.y);
      curve(g, wide > 3 ? up : [from, ...up.slice(1)], "on");
      return g.closePath();
    };
    if (shaded) {
      shape(outer, inner).fill(SHADE).stroke(cloth);
      return;
    }
    shape(outer, inner).fill(CLOTH);
    shape(fold(0.4, 2), fold(0.62, 2)).fill(SHADE);
    shape(fold(0.86, 1), fold(1, 1)).fill(SHADE);
    curve(g, fold(0.2, 2).slice(0, LAST - 1), "move");
    curve(g, fold(0.74, 3).slice(0, LAST - 2), "move");
    g.stroke(line(LIGHT, 1.1));
    shape(outer, inner).stroke(cloth);
  }

  /** `shut` is how far closed it is in front of him, from 0 to 1. */
  paint(shut: number): void {
    if (!this.worn) return;
    const near = [this.edge(NEAR.outer, this.near, 0), this.edge(NEAR.inner, this.near, 0.5)] as const;
    const far = [this.edge(FAR.outer, this.far, 2), this.edge(FAR.inner, this.far, 2.5)] as const;
    this.paintBack(near, far);
    this.drape.clear();
    this.side(this.drape, far[0], far[1]);

    // Fully closed, nothing of the rest shows.
    this.back.renderable = this.drape.renderable = this.shoulder.renderable = shut < 0.96;
    this.highCollar.visible = shut > 0.3;
    this.highCollar.alpha = clamp((shut - 0.3) * 2.5, 0, 1);
    const w = this.wrap.clear();
    if (shut < 0.04) return;
    // Closed, each side ends in a straight hem instead of a point.
    const closing = (outer: Point[], inner: Point[], side: { shut: Point[] }, fall: Fall): void => {
      const goal = side.shut.map((point, i) => this.at(point, LOOSE[i] * 0.6, fall, 1));
      const s = Math.sign(outer[1].x);
      const wide = [0, 0, 0.6, 1.6, 1.8, 0.8, 9.6];
      this.side(
        w,
        outer.map((point, i) => ({ x: point.x + s * wide[i] * shut, y: point.y - (i === LAST ? 1.4 * shut : 0) })),
        inner.map((point, i) => between(point, goal[i], shut)),
      );
    };
    closing(far[0], far[1], FAR, this.far);
    closing(near[0], near[1], NEAR, this.near);
  }

  /**
   * Seen from the side, always as if he walked to the right. `covered`: the
   * side towards you is the one of the arm he lost.
   */
  paintSide(rear: Graphics, over: Graphics, covered: boolean): void {
    rear.clear();
    over.clear();
    if (!this.worn) return;
    if (covered) {
      this.side(over, this.edge(COVER.outer, this.stroll, 0), this.edge(COVER.inner, this.stroll, 0.7));
      return;
    }
    this.side(rear, this.edge(LEAD.outer, this.stroll, 2), this.edge(LEAD.inner, this.stroll, 2.6), true);
    this.side(rear, this.edge(TRAIL.outer, this.stroll, 0), this.edge(TRAIL.inner, this.stroll, 0.7));
  }

  private paintBack(near: readonly [Point[], Point[]], far: readonly [Point[], Point[]]): void {
    const g = this.back.clear();
    const hem = HEM.map((point, i) => this.at(point, 0.86, this.spine, i * 1.3));
    hem[0] = between(near[0][5], near[1][6], 0.6);
    hem[3] = between(far[0][5], far[1][6], 0.6);
    g.moveTo(-14, -54);
    curve(g, [near[0][3], between(near[0][4], near[1][4], 0.5), hem[0]]);
    for (let i = 1; i < hem.length; i++) {
      const low = between(hem[i - 1], hem[i], 0.5);
      g.quadraticCurveTo(low.x, low.y + 4.4, hem[i].x, hem[i].y);
    }
    curve(g, [between(far[0][4], far[1][4], 0.5), far[0][3]]);
    g.lineTo(14, -54).closePath().fill(LINING).stroke(cloth);
    // Deep folds between the legs, and a little light on what's nearer.
    for (const [i, x] of [
      [1, -6],
      [2, 6],
    ] as const) {
      const end = hem[i];
      g.moveTo(x * 0.6, -36)
        .quadraticCurveTo(x * 1.3, -22, end.x - 3, end.y + 1)
        .lineTo(end.x + 3.4, end.y + 1)
        .quadraticCurveTo(x * 1.9, -22, x * 1.1, -36)
        .closePath();
    }
    g.fill(LINING_DEEP);
    for (const s of [-1, 1]) {
      const end = between(hem[s < 0 ? 0 : 3], hem[s < 0 ? 1 : 2], 0.42);
      g.moveTo(s * 13, -36).quadraticCurveTo(s * 17, -22, end.x, end.y);
    }
    g.stroke(line(LINING_LIGHT, 1));
    this.side(g, near[0], near[1]);
  }
}

/** Turned out over the shoulders like a coat's, its lining showing down to the chest. */
function drawCollar(): Graphics {
  const g = new Graphics();
  for (const s of [-1, 1]) {
    const x = (n: number): number => n * s;
    // Under it, the shadow it throws on the shoulder.
    trace(g, `M${x(7)},-47 Q${x(12)},-50.6 ${x(19)},-51 Q${x(24)},-52 ${x(27)},-55.6 L${x(16)},-58 Z`, SHADE);
    trace(
      g,
      `M${x(4.4)},-57 L${x(5.2)},-47 L${x(8.2)},-41.4 L${x(10.4)},-45.4 C${x(11.6)},-49.4 ${x(16)},-52 ${x(20.6)},-53.2 Q${x(26)},-54.8 ${x(31)},-59.6 C${x(25)},-59 ${x(20)},-60.6 ${x(16)},-63 Z`,
      LINING,
      cloth,
    );
    trace(
      g,
      `M${x(8.2)},-44.6 C${x(9.4)},-50 ${x(14)},-53.6 ${x(19.4)},-55.2 Q${x(24)},-56.4 ${x(27)},-58.2`,
      undefined,
      line(LINING_LIGHT, 1.1),
    );
  }
  return g;
}

/** The cape on the shoulder of his good arm: the sleeve comes out from under it. */
function drawShoulder(): Graphics {
  const g = trace(
    new Graphics(),
    "M-6,-57 C-13,-58 -20.6,-56 -22.6,-50 L-23.4,-46.6 C-19.6,-47.6 -14.6,-46.6 -10.4,-43.6 L-8,-49 Z",
    CLOTH,
    cloth,
  );
  return trace(g, "M-21.4,-48.6 C-20,-53 -16,-54.4 -12,-54.6", undefined, line(LIGHT, 1));
}

/** Turned all the way up, its points out past his hair. */
function drawHighCollar(): Graphics {
  const g = new Graphics();
  for (const s of [-1, 1]) {
    const x = (n: number): number => n * s;
    trace(
      g,
      `M0,-47 C${x(8)},-45.4 ${x(17)},-46.4 ${x(22)},-50 C${x(28)},-53.6 ${x(33)},-56.4 ${x(39.6)},-62 C${x(32)},-61.6 ${x(25)},-62.4 ${x(18)},-66 L${x(4)},-58 Z`,
      CLOTH,
      cloth,
    );
    trace(g, `M${x(9)},-50.6 C${x(18)},-51.2 ${x(26)},-55.4 ${x(33)},-59.4`, undefined, line(LIGHT, 1));
  }
  return g;
}
