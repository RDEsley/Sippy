/**
 * Xaks on the move, seen from the side: heel to toe, his arm swinging, the
 * saber at his hip. Walking to the left, the cape covers him instead: that's
 * the side of the arm he lost. Drawn as if he always walked to the right.
 */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp } from "../shared/math";
import type { Cape } from "./xaksCape";
import { cloth, curve, drawHilt, drawScabbard, HIP_Y, LEATHER, LEATHER_LINE, line, trace, XAKS } from "./xaksLook";

const { skin, skinDeep, skinLine, ink, linen, linenShade, sash, trousers, trousersDeep } = XAKS;
const ROUND = { join: "round", cap: "round" } as const;
const PI = Math.PI;
const TAU = PI * 2;
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const ease = (t: number): number => t * t * (3 - 2 * t);

// Barely longer than the way down: his legs stay straight, and only give a little as they swing.
const THIGH = 10.05;
const SHIN = 10.05;
/** From the ankle down to the sole, back to the heel and out to the toes. */
const ANKLE = 4.4;
const HEEL = 4.8;
const TOE = 9;

interface Step extends Point {
  turn: number;
}

/** How long his steps are at `speed`, in body units per ms. He never hurries. */
export function strideOf(speed: number): { reach: number; planted: number; length: number } {
  const reach = clamp(7.2 + speed * 22, 7.2, 11);
  const planted = clamp(0.62 - speed * 0.6, 0.46, 0.6);
  return { reach, planted, length: (reach * 2) / planted };
}

/** Ankle height that keeps the lowest corner of a tilted sole on the floor. */
const rest = (turn: number): number =>
  -Math.max(-HEEL * Math.sin(turn) + ANKLE * Math.cos(turn), TOE * Math.sin(turn) + ANKLE * Math.cos(turn));

/** One foot at `phase` (0 to 1): heel first, flat, up on its toes, then forward through the air. */
function stepAt(phase: number, speed: number): Step {
  const { reach, planted } = strideOf(speed);
  const p = ((phase % 1) + 1) % 1;
  if (p < planted) {
    const u = p / planted;
    const turn = Math.max(0, (u - 0.64) / 0.36) * 0.52 - Math.max(0, 1 - u / 0.2) * 0.3;
    return { x: mix(reach, -reach, u), y: rest(turn), turn };
  }
  const u = (p - planted) / (1 - planted);
  const turn = mix(0.52, -0.3, ease(u));
  return { x: mix(-reach, reach, ease(u)), y: rest(turn) - Math.sin(PI * u) * (1.7 + speed * 8), turn };
}

/** The knee between a hip and an ankle: always forward. */
function kneeOf(hip: Point, ankle: Point): Point {
  const [dx, dy] = [ankle.x - hip.x, ankle.y - hip.y];
  const far = Math.hypot(dx, dy) || 0.01;
  // Short legs, long steps: they stretch a little when they have to.
  const k = Math.max(1, far / (THIGH + SHIN - 0.05));
  const [l1, l2] = [THIGH * k, SHIN * k];
  const along = (l1 * l1 - l2 * l2 + far * far) / (2 * far);
  const out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  return { x: hip.x + (dx / far) * along + (dy / far) * out, y: hip.y + (dy / far) * along - (dx / far) * out };
}

function drawSandal(): Graphics {
  const g = trace(
    new Graphics(),
    "M-4.2,2.8 Q-5,-0.6 -2.8,-2.8 L2.6,-2.8 Q4,-0.4 7.4,0.6 Q9.4,1.4 9,2.8 Z",
    skin,
    line(skinLine, 1),
  );
  trace(g, "M7.4,2.4 v-0.9", undefined, line(skinLine, 0.6));
  trace(g, "M-4.8,2.5 L9.2,2.5 Q10,3.4 9.4,4.4 L-4.6,4.4 Q-5.6,3.4 -4.8,2.5 Z", LEATHER, line(LEATHER_LINE, 1));
  for (const strap of ["M-3.9,-0.7 L3.4,-1.2", "M2,-2 Q4.6,0.2 4.6,2.4"]) {
    trace(g, strap, undefined, line(LEATHER_LINE, 2));
    trace(g, strap, undefined, line(0x7a4d3c, 0.9));
  }
  return g;
}

/** The shirt, open over his chest, and the sash. */
function drawTorso(): Graphics {
  const g = trace(new Graphics(), "M-4,-57 L8.4,-57 L10,-46 L8,-38 L0,-43 Z", skin);
  trace(g, "M-3,-54 L8.2,-54 L8.6,-50.4 Q4,-48 -1,-49.6 Z", skinDeep);
  trace(g, "M5.4,-46.4 Q7.8,-44 9.4,-45.6 M6.6,-41 l1.6,0.2", undefined, line(skinLine, 0.75, 0.85));
  trace(g, "M8.6,-55 Q12,-51 11.4,-45.6 L8.6,-39 Q10,-47 7.8,-55 Z", linen, line(ink, 1.1));
  trace(g, "M-9,-27.6 L9.4,-27.6 L9.8,-23.2 L-9.4,-23.2 Z", sash, line(ink, 1.2));
  trace(
    g,
    "M-6,-55 Q-10,-53 -10,-46 C-9.2,-38 -8.8,-32 -9.8,-24.2 L1.6,-22 L7.6,-20.6 L10,-25.6 C9.6,-31.6 9.4,-35.4 8.6,-39.4 L5.6,-43 Q3.6,-49 3.8,-55 Z",
    linen,
    cloth,
  );
  trace(
    g,
    "M-7.6,-31 L-2,-32.4 M-7.8,-27.8 L-1.4,-28.4 M-7.4,-36 L-4,-36.6 M8.4,-29.4 L4.4,-30",
    undefined,
    line(linenShade, 1),
  );
  for (const [x, y] of [
    [6.4, -39.6],
    [7.4, -34.4],
    [7.8, -29.4],
  ])
    g.circle(x, y, 0.6).fill(0x6d6a7c);
  return g;
}

export class Stroll {
  /** Behind his hair, and in front of it. */
  readonly rear = new Container();
  readonly body = new Container();
  /** Where his arm goes when it's the side towards you, and when it's the far one. */
  readonly nearArm = new Container();
  readonly farArm = new Container();
  /** How far his hips are from where they stand still. */
  bob = 0;

  private readonly up = new Container();
  private readonly capeRear = new Graphics();
  private readonly capeOver = new Graphics();
  private readonly legs = [new Graphics(), new Graphics()] as const;
  private readonly feet = [drawSandal(), drawSandal()] as const;
  private readonly scabbard = drawScabbard();
  private readonly nearHilt = drawHilt();
  private readonly farHilt = drawHilt();

  constructor() {
    for (const part of [this.scabbard, this.nearHilt, this.farHilt]) part.scale.set(-0.86, 0.86);
    this.scabbard.position.set(1, -28);
    this.nearHilt.position.set(1, -28);
    this.farHilt.position.set(8.8, -29.6);
    this.farHilt.rotation = -0.62;
    this.feet[0].tint = 0xc9b8b4;
    // From his near hip, the scabbard goes behind his legs.
    this.rear.addChild(this.capeRear, this.scabbard);
    this.up.addChild(this.farArm, this.farHilt, drawTorso(), this.nearHilt, this.nearArm, this.capeOver);
    this.body.addChild(this.feet[0], this.legs[0], this.feet[1], this.legs[1], this.up);
  }

  /** The hand of the swinging arm, for a step. */
  static handAt(step: number, speed: number, near: boolean): Point {
    const swing = Math.cos(step * TAU) * (near ? -1 : 1);
    const wide = 8.6 + Math.min(4, speed * 30);
    return { x: swing * wide - 0.6, y: -24.6 - Math.max(0, swing) * 4.4 - Math.max(0, -swing) * 1.8 };
  }

  pose(step: number, speed: number, cape: Cape, covered: boolean, drawn: boolean): void {
    // Lowest with both feet down, highest on one leg.
    this.bob = 1.1 + Math.cos(step * TAU * 2) * (0.8 + Math.min(0.6, speed * 3));
    this.up.y = this.rear.y = this.bob;
    this.scabbard.visible = !covered;
    this.nearHilt.visible = !covered && !drawn;
    this.farHilt.visible = covered && !drawn;
    this.scabbard.rotation = this.nearHilt.rotation = -0.6 + Math.sin(step * TAU * 2 - 0.8) * 0.035;
    cape.paintSide(this.capeRear, this.capeOver, covered);

    const hip = { x: -0.4, y: HIP_Y + this.bob };
    [step + 0.5, step].forEach((phase, i) => {
      const ankle = stepAt(phase, speed);
      this.leg(this.legs[i].clear(), { x: hip.x + (i ? -1 : 1.4), y: hip.y }, ankle, !i);
      this.feet[i].position.set(ankle.x, ankle.y);
      this.feet[i].rotation = ankle.turn;
    });
  }

  private leg(g: Graphics, hip: Point, ankle: Point, far: boolean): void {
    const knee = kneeOf(hip, ankle);
    const cuff = { x: mix(knee.x, ankle.x, 0.46), y: mix(knee.y, ankle.y, 0.46) };
    for (const [width, color] of [
      [7, skinLine],
      [4.9, far ? skinDeep : skin],
    ])
      g.moveTo(knee.x, knee.y)
        .lineTo(ankle.x, ankle.y - 1.6)
        .stroke({ width, color, ...ROUND });
    const [base, star, rim] = far ? [trousersDeep, 0xb8953a, 0x5b4314] : [trousers, 0xe6bf4a, 0x7a5a1c];
    // Baggy all the way down to the cuff, where they're gathered.
    const down = [hip, { x: mix(hip.x, knee.x, 0.55), y: mix(hip.y, knee.y, 0.55) }, knee, cuff];
    const edge = (side: 1 | -1, more: number): Point[] =>
      down.map((p, i) => {
        const [a, b] = [down[Math.max(0, i - 1)], down[Math.min(down.length - 1, i + 1)]];
        const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const wide = ([5, 5.6, side > 0 ? 5 : 6, 5.2][i] + more) * side;
        return { x: p.x - ((b.y - a.y) / d) * wide, y: p.y + ((b.x - a.x) / d) * wide };
      });
    const [back, front] = [edge(1, 0), edge(-1, 0)];
    const [ux, uy] = [(ankle.x - knee.x) / SHIN, (ankle.y - knee.y) / SHIN];
    const end = (w: number, k: number): Point => ({ x: cuff.x + ux * k - uy * w, y: cuff.y + uy * k + ux * w });
    curve(g, [...back, end(3.6, 3.4)], "move");
    curve(g, [end(-3.6, 3.4), ...front.reverse()]);
    g.closePath().fill(base).stroke(cloth);
    for (const w of [-2.4, 0.1, 2.5]) {
      const [a, b] = [end(w, 2.8), end(w * 1.1, 0.4)];
      g.moveTo(a.x, a.y).lineTo(b.x, b.y);
    }
    g.stroke(line(far ? 0x54403f : trousersDeep, 0.9));
    const burst = (a: Point, b: Point, t: number, out: number, r: number): void => {
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const d = Math.hypot(dx, dy) || 1;
      const [x, y] = [mix(a.x, b.x, t) - (dy / d) * out, mix(a.y, b.y, t) + (dx / d) * out];
      g.star(x, y, 9, r, r * 0.58)
        .fill(star)
        .stroke(line(rim, 0.4));
    };
    burst(hip, knee, 0.4, 2.2, 2.3);
    burst(hip, knee, 0.92, -2.2, 2.4);
    burst(knee, cuff, 0.8, 1.8, 2.2);
  }
}
