/**
 * Xaks's face: narrow, sure eyes under heavy brows, and a lopsided smile. The
 * cheeks, the sweat and the tears are the ones every pet has. From the side
 * (see xaksProfile.ts) only one eye shows, and the mouth ends at his lips.
 */
import { Container, Graphics } from "pixi.js";

import { randomBetween } from "../shared/math";
import { Face, type Brows, type Expression, type Eyes, type FaceLayout, type Mouth } from "./Face";
import { trace, XAKS } from "./xaksLook";
import { SIDE_SKULL } from "./xaksProfile";

const LASH = 0x2a1418;
const LIP = 0x5a2a28;
const INSIDE = 0x7c1f2a;
const TONGUE = 0xd9707a;
const BROW = 0x8d1624;
const BROW_LINE = 0x4a0c16;
const BLINK_MS = 130;
const ROUND = { cap: "round", join: "round" } as const;
const pen = (color: number, width: number, alpha = 1) => ({ width, color, alpha, ...ROUND });

/** From the side: where his eye is, and the middle of his mouth. */
const SIDE_EYE = 10.2;
const SIDE_MOUTH = { x: 15.6, y: -62.8 } as const;
/** How wide that eye is, next to the same one from the front. */
const SIDE_NARROW = 0.8;

/** Eyes that are open, and so can blink and look around. */
const OPEN: ReadonlySet<Eyes> = new Set(["normal", "half", "wide", "sparkle", "teary", "tiny", "confused", "wink"]);

/** How far each brow is lowered at its inner and outer end: [his right, his left]. */
const BROW_ENDS: Record<Brows, readonly [inner: number, outer: number][]> = {
  none: [
    [0, 0],
    [0, 0],
  ],
  worried: [
    [-3.6, 1.6],
    [-3.6, 1.6],
  ],
  sly: [
    [-2.2, -2],
    [1.4, 0.4],
  ],
  raised: [
    [-3.6, -2.4],
    [-3.6, -2.4],
  ],
  confused: [
    [1.2, 0.8],
    [-3.4, -2.6],
  ],
  focused: [
    [1.5, -0.4],
    [1.5, -0.4],
  ],
  angry: [
    [2.4, -1],
    [2.4, -1],
  ],
};

/** One eye around (0, 0). Everything is drawn for his left and mirrored. */
class SharpEye extends Container {
  private readonly white = new Graphics();
  private readonly rim = new Graphics();
  private readonly iris = new Graphics();
  private readonly lash = new Graphics();
  private open = true;

  constructor(private readonly side: -1 | 1) {
    super();
    this.iris.mask = this.rim;
    this.addChild(this.white, this.rim, this.iris, this.lash);
  }

  draw(style: Eyes, brows: Brows): void {
    const s = this.side;
    const x = (n: number): number => n * s;
    for (const g of [this.white, this.rim, this.iris, this.lash]) g.clear();
    this.iris.position.set(0, 0);
    this.open = OPEN.has(style) && !(style === "wink" && s < 0);
    const g = this.lash;
    const stroke = pen(LASH, 1.6);
    if (!this.open) {
      switch (style) {
        case "closed":
          trace(g, `M${x(-4.6)},0.2 Q${x(0.4)},3.4 ${x(5.4)},-0.4 M${x(3.6)},1.5 l${x(1.6)},1`, undefined, stroke);
          return;
        case "squeeze":
          trace(g, `M${x(4.8)},-3.4 L${x(-4)},0 L${x(4.8)},3.2`, undefined, stroke);
          return;
        case "star":
          g.star(0, 0, 5, 5.8, 2.5).fill(0xffd166).stroke(pen(0x9a6414, 1));
          return;
        case "heart":
          trace(g, "M0,4.6 C-8,-1 -4.4,-7 0,-2.8 C4.4,-7 8,-1 0,4.6 Z", 0xff6f8c, pen(0xa82a48, 1));
          return;
        case "dizzy":
          g.moveTo(0, 0);
          for (let t = 0; t <= Math.PI * 5; t += 0.3) g.lineTo(Math.cos(t) * 0.36 * t, Math.sin(t) * 0.36 * t);
          g.stroke(pen(LASH, 1.2));
          return;
        default: // Happy, and the shut eye of a wink.
          trace(g, `M${x(-4.6)},1.2 Q${x(0)},-3.6 ${x(5)},0.6`, undefined, stroke);
          return;
      }
    }

    const small = style === "confused" && s < 0;
    const wide = style === "wide" || style === "tiny" ? 1.3 : style === "sparkle" ? 0.9 : small ? -0.7 : 0;
    // The lid comes down when he's serious, and further when he's unimpressed.
    const low = style === "half" ? 2.3 : brows === "angry" ? 1.1 : brows === "focused" ? 0.7 : 0;
    const inner = `${x(-4.8)},${-1.2 - wide + low * 1.1}`;
    const lid = `Q${x(0.6)},${-4 - wide + low * 1.7}`;
    const shape = `M${inner} ${lid} ${x(5.4)},${-2.6 - wide + low * 0.7} Q${x(4.4)},${3.2 + wide} ${x(0)},${3.6 + wide} Q${x(-3.8)},${3} ${inner} Z`;
    trace(this.white, shape, 0xffffff);
    trace(this.rim, shape, 0xffffff);
    const r =
      style === "tiny"
        ? 1.3
        : style === "wide"
          ? 2.3
          : style === "sparkle" || style === "teary"
            ? 3.5
            : small
              ? 2.5
              : 3.1;
    const cx = x(-0.4);
    const iris = this.iris
      .ellipse(cx, 0, r, r * 1.22)
      .fill(0x5b2a1e)
      .ellipse(cx, r * 0.5, r * 0.7, r * 0.6)
      .fill(0xa8583a)
      .ellipse(cx, -0.3, r * 0.45, r * 0.6)
      .fill(0x1c0c0c);
    if (style === "sparkle") iris.star(cx - 1, -1.2, 4, 2.4, 0.9).fill(0xffffff);
    else iris.circle(cx - r * 0.36, -r * 0.4, r * 0.31).fill(0xffffff);
    iris.circle(cx + r * 0.4, r * 0.5, r * 0.15).fill({ color: 0xffffff, alpha: 0.85 });
    if (style === "teary") iris.ellipse(cx, r * 0.95, r * 0.9, r * 0.32).fill({ color: 0xffffff, alpha: 0.5 });
    trace(g, `M${inner} ${lid} ${x(6)},${-2.9 - wide + low * 0.7}`, undefined, stroke);
    trace(g, `M${x(-2)},${3.6 + wide} Q${x(1.4)},${4 + wide} ${x(3.6)},${2.4 + wide}`, undefined, pen(0x9a5a48, 0.7));
    if (style === "teary") trace(g, `M${x(-3.4)},3.2 Q${x(0.4)},5.4 ${x(4)},2.6`, undefined, pen(0x9be3ff, 1.3));
  }

  look(x: number, y: number): void {
    if (this.open) this.iris.position.set(x, y);
  }
}

function drawMouth(g: Graphics, mouth: Mouth): void {
  const lip = pen(LIP, 1.05);
  const bowl = (w: number, top: number, depth: number, teeth: boolean): void => {
    trace(
      g,
      `M${-w},${top} Q0,${top + 1.2} ${w},${top} Q${w * 0.86},${top + depth} 0,${top + depth + 0.2} Q${-w * 0.86},${top + depth} ${-w},${top} Z`,
      INSIDE,
    );
    if (depth > 4) g.ellipse(0, top + depth - 1.2, w * 0.45, 1.2).fill(TONGUE);
    if (teeth)
      trace(
        g,
        `M${-w * 0.88},${top + 0.4} Q0,${top + 1.5} ${w * 0.88},${top + 0.4} L${w * 0.76},${top + 2.1} Q0,${top + 3} ${-w * 0.76},${top + 2.1} Z`,
        0xffffff,
      );
    trace(
      g,
      `M${-w},${top} Q0,${top + 1.2} ${w},${top} Q${w * 0.86},${top + depth} 0,${top + depth + 0.2} Q${-w * 0.86},${top + depth} ${-w},${top} Z`,
      undefined,
      pen(LIP, 0.9),
    );
  };
  switch (mouth) {
    case "smile":
    case "smirk": {
      const more = mouth === "smirk" ? 0.8 : 0;
      trace(
        g,
        `M-3.8,0.6 Q1.4,${2.2 + more * 0.4} ${4.8 + more},${-1.2 - more} M${4.3 + more},${-1.9 - more} L${5.6 + more},${-0.9 - more}`,
        undefined,
        lip,
      );
      return;
    }
    case "full":
      trace(g, "M-4.4,-0.8 Q0,3.2 4.4,-0.8", undefined, lip);
      return;
    case "grin":
      bowl(5.2, -1.6, 4, true);
      return;
    case "laugh":
      bowl(5.9, -1.9, 6.2, true);
      return;
    case "flat":
      trace(g, "M-3.8,0.4 L3.8,0.2", undefined, lip);
      return;
    case "pout":
      trace(g, "M-3.6,1.2 Q0.4,-1.2 3.8,0.4", undefined, lip);
      return;
    case "frown":
      trace(g, "M-3.8,1.4 Q0,-1.4 3.8,1.4", undefined, lip);
      return;
    case "wavy":
      trace(g, "M-5,0.8 Q-3.6,-1.2 -2.4,0.6 T0,0.6 T2.4,0.6 T5,0.4", undefined, lip);
      return;
    case "o":
      g.ellipse(0, 0.8, 1.9, 2.3).fill(INSIDE).stroke(pen(LIP, 0.8));
      return;
    case "shout":
      trace(g, "M-4.6,3 Q-4.4,-1.8 0,-2 Q4.4,-1.8 4.6,3 Q0,2 -4.6,3 Z", INSIDE, pen(LIP, 0.9));
      trace(g, "M-3.3,-0.5 Q0,-1.7 3.3,-0.5 L3,0.6 L-3,0.6 Z", 0xffffff);
      return;
    case "scream":
    case "inhale":
      g.ellipse(0, 1.4, mouth === "inhale" ? 5 : 3.8, 4.6)
        .fill(INSIDE)
        .stroke(pen(LIP, 0.9))
        .ellipse(0, 4, 2.4, 1.3)
        .fill(TONGUE);
      return;
    case "blep":
      trace(g, "M-0.4,0.6 Q-0.4,4 1.6,4 Q3.6,4 3.4,0.3 Z", TONGUE, pen(0xa2434f, 0.7));
      trace(g, "M-4,0.4 Q0,1.6 4.4,-0.6", undefined, lip);
      return;
    case "drool":
      bowl(5, -1.4, 3.8, false);
      trace(g, "M3.4,0.4 q2,2.6 0,3.8 q-2,-1.2 0,-3.8", 0x9be3ff, pen(0x3f8fc4, 0.6));
      return;
    case "cat":
      trace(g, "M-4.6,-0.6 Q-2.4,2.8 0,-0.2 Q2.4,2.8 4.6,-0.6", undefined, lip);
      return;
  }
}

/** Brows go up with these eyes. */
const liftOf = (eyes: Eyes): number => (eyes === "happy" || eyes === "wide" || eyes === "tiny" ? -1.6 : 0);

/** A brow from its inner end, at height `a`, to its outer one, at `b`. `x`: where each point is, from the middle of the eye outwards. */
function drawBrow(g: Graphics, x: (n: number) => number, a: number, b: number): void {
  const middle = (a + b) / 2;
  trace(
    g,
    `M${x(-5.8)},${a} Q${x(0)},${middle - 1.6} ${x(6.4)},${b + 0.8} Q${x(0.6)},${middle + 0.6} ${x(-5.6)},${a + 1.8} Z`,
    BROW,
    pen(BROW_LINE, 0.7),
  );
}

export class XaksFace extends Face {
  private readonly own = new Container();
  private readonly eyes2 = [new SharpEye(-1), new SharpEye(1)] as const;
  private readonly brow = new Graphics();
  private readonly lips = new Graphics();
  /** The same face from the side, drawn looking to the right. */
  private readonly aside = new Container();
  private readonly sideEye = new SharpEye(-1);
  private readonly sideBrow = new Graphics();
  private readonly sideBlush = new Graphics().ellipse(7.4, -67.8, 3.2, 2).fill({ color: 0xff7f7f, alpha: 0.5 });
  private readonly sideLips = new Graphics();
  private readonly sweatDrop: Container;
  private readonly tearDrops: readonly Container[];
  private profile = 0;
  private blinkInMs = randomBetween(2500, 6000);

  constructor(private readonly plan: FaceLayout) {
    super(plan);
    // Its own nose, eyes, brows and mouth take the place of the shared ones.
    for (const part of this.children.slice(1, 5)) part.renderable = false;
    const { eyesY, eyeSpacing, mouthY } = plan;
    this.eyes2[0].position.set(-eyeSpacing, eyesY);
    this.eyes2[1].position.set(eyeSpacing, eyesY);
    this.lips.position.set(0, mouthY);
    const nose = trace(
      new Graphics(),
      `M-0.6,${eyesY + 3} L-0.9,${eyesY + 7.4} Q-0.2,${eyesY + 8.4} 1.5,${eyesY + 7.6}`,
      undefined,
      pen(XAKS.skinLine, 0.8),
    );
    this.own.addChild(nose, ...this.eyes2, this.brow, this.lips);
    this.addChildAt(this.own, 1);
    [this.sweatDrop, ...this.tearDrops] = this.children.slice(-3);
    this.sideEye.position.set(SIDE_EYE, eyesY);
    this.sideEye.scale.x = SIDE_NARROW;
    this.sideLips.position.copyFrom(SIDE_MOUTH);
    // Its corner goes up on the cheek, not on the lips.
    this.sideLips.scale.x = -1;
    const cut = trace(new Graphics(), SIDE_SKULL, 0xffffff);
    this.sideLips.mask = cut;
    this.aside.addChild(this.sideBlush, this.sideEye, this.sideBrow, cut, this.sideLips);
    this.aside.visible = false;
    this.addChildAt(this.aside, 2);
    this.redraw();
  }

  /** From which side he's seen: -1 (looking left) or 1 (right), or 0 from the front. */
  see(profile: number): void {
    if (profile === this.profile) return;
    this.profile = profile;
    this.own.visible = !profile;
    this.aside.visible = !!profile;
    this.aside.scale.x = profile || 1;
    // The tear of the eye nobody sees.
    this.tearDrops.forEach((tear, i) => (tear.renderable = !profile || profile === (i ? 1 : -1)));
    this.redraw();
  }

  override show(expression: Expression): void {
    const before = this.expression;
    super.show(expression);
    if (this.expression !== before) this.redraw();
  }

  override look(x: number, y: number): void {
    super.look(x, y);
    for (const eye of this.eyes2) eye.look(x * 1.5, y * 1.1);
    this.sideEye.look(x * (this.profile || 1) * 1.5, y * 1.1);
  }

  override update(deltaMs: number): void {
    super.update(deltaMs);
    // Down his temple, or it would float in front of him.
    this.sweatDrop.x = this.profile ? this.profile * 1.5 : -this.plan.eyeSpacing - 18;
    this.blinkInMs -= deltaMs;
    if (this.blinkInMs < -BLINK_MS) this.blinkInMs = randomBetween(2800, 7000);
    const eyes = this.expression?.eyes ?? "normal";
    const shut = this.blinkInMs < 0 && OPEN.has(eyes) ? 1 - Math.abs((-this.blinkInMs / BLINK_MS) * 2 - 1) : 0;
    for (const eye of [...this.eyes2, this.sideEye]) {
      eye.scale.y = 1 - shut * 0.9;
      eye.rotation = eyes === "dizzy" ? eye.rotation + deltaMs * 0.012 : 0;
    }
  }

  private redraw(): void {
    const { eyes = "normal", mouth = "smile", brows = "none", puffed, blush } = this.expression ?? {};
    for (const eye of this.eyes2) eye.draw(eyes, brows);
    drawMouth(this.lips.clear(), mouth);
    // Rosy only when there's a reason to be.
    const rosy = !!blush || eyes === "happy" || mouth === "laugh";
    this.children[0].renderable = rosy && !this.profile;
    this.sideBlush.visible = rosy;
    if (this.profile) this.redrawSide(eyes, mouth, brows);
    if (puffed)
      for (const s of [-1, 1])
        trace(this.lips, `M${s * 8.4},-2.6 Q${s * 11.4},0 ${s * 8.8},2.8`, undefined, pen(XAKS.skinLine, 0.8));
    const g = this.brow.clear();
    const { eyesY, eyeSpacing } = this.plan;
    const lifted = liftOf(eyes);
    ([-1, 1] as const).forEach((s, i) => {
      const [inner, outer] = BROW_ENDS[brows][i];
      const x = (n: number): number => s * (eyeSpacing + n);
      const a = eyesY - 5.4 + inner + lifted;
      const b = eyesY - 8.4 + outer + lifted;
      drawBrow(g, x, a, b);
      if (brows === "angry")
        trace(g, `M${s * 2},${eyesY - 4.4} L${s * 1.4},${eyesY - 1.8}`, undefined, pen(XAKS.skinLine, 0.7));
    });
  }

  private redrawSide(eyes: Eyes, mouth: Mouth, brows: Brows): void {
    // A wink is no use if nobody sees it.
    this.sideEye.draw(eyes, brows);
    drawMouth(this.sideLips.clear(), mouth);
    const { eyesY } = this.plan;
    const [inner, outer] = BROW_ENDS[brows][this.profile > 0 ? 0 : 1];
    const lifted = liftOf(eyes);
    drawBrow(
      this.sideBrow.clear(),
      (n) => SIDE_EYE - n * SIDE_NARROW,
      eyesY - 5.4 + inner + lifted,
      eyesY - 8.4 + outer + lifted,
    );
  }
}
