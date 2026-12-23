/**
 * Gloop as a person: a slime that learned to stand on two legs. Its hair is
 * still jelly (the tips drip), and it carries a tiny slime in its hand.
 */
import { Container, FillGradient, Graphics } from "pixi.js";

import { clamp } from "../shared/math";
import type { BodyMotion } from "./spiderBody";

const HAIR = 0x9fdcf7;
const HAIR_SHADE = 0x6bb8e4;
const HAIR_LINE = 0x2f6f9f;
export const SKIN = 0xfdeadf;
const SKIN_LINE = 0x9a6a60;
const COAT = 0x3f66b8;
const COAT_SHADE = 0x2f4d94;
const COAT_LINE = 0x1c2f63;
const TRIM = 0x7f9fe0;
const SCARF = 0xf1e6c4;
const SCARF_SHADE = 0xd3c296;
const SCARF_LINE = 0x8d7b52;
const TROUSERS = 0x34343f;
const BOOTS = 0x35569f;

/** How far the hair can swing behind it, in radians. */
const SWING = 0.16;

/** A fluffy band: soft tufts all around an ellipse. */
function fluff(g: Graphics, x: number, y: number, rx: number, ry: number, tufts: number, depth: number): Graphics {
  g.moveTo(x + rx, y);
  for (let i = 1; i <= tufts; i++) {
    const tip = ((i - 0.5) / tufts) * Math.PI * 2;
    const end = (i / tufts) * Math.PI * 2;
    g.quadraticCurveTo(
      x + Math.cos(tip) * (rx + depth),
      y + Math.sin(tip) * (ry + depth),
      x + Math.cos(end) * rx,
      y + Math.sin(end) * ry,
    );
  }
  return g.closePath();
}

/** A leg seen from the side, toe to the right, hanging from its hip at (0, 0), with a foot that bends at the ankle. */
class SideLeg extends Container {
  private readonly boot = new Graphics();

  constructor(far: boolean) {
    super();
    const trousers = new Graphics()
      // Reaches up under the coat, so it never shows where the leg begins.
      .moveTo(-5.5, -9)
      .lineTo(5.5, -9)
      .bezierCurveTo(6.5, 3, 6, 10, 4.5, 13)
      .lineTo(-4.5, 13)
      .bezierCurveTo(-6, 9, -6.5, 3, -5.5, -9)
      .closePath()
      .fill(TROUSERS)
      .stroke({ width: 1.8, color: 0x1b1b26, join: "round" });
    this.boot
      .moveTo(-4.2, -1)
      .lineTo(4.2, -1)
      .lineTo(4.4, 3.5)
      .quadraticCurveTo(10.5, 4, 10.5, 9)
      .lineTo(-4.6, 9)
      .closePath()
      .fill(BOOTS)
      .stroke({ width: 1.8, color: COAT_LINE, join: "round" });
    fluff(this.boot, 0, -1, 5.2, 1.6, 9, 1.9).fill(TRIM).stroke({ width: 1.1, color: COAT_LINE });
    this.boot.y = 12;
    this.addChild(trousers, this.boot);
    // The leg on the far side is in the shade.
    if (far) this.tint = 0xb4bcd6;
    this.visible = false;
  }

  /** Swings the leg forward (positive) or back, keeping the sole close to level. */
  step(facing: number, swing: number, raised: number): void {
    this.scale.x = facing;
    this.rotation = -facing * swing;
    // A raised foot tips its toe down a little as it comes through.
    this.boot.rotation = swing * 0.9 + raised * 0.22;
  }
}

export class PersonBody extends Container {
  private readonly mane = new Graphics();
  /** Standing legs, seen from the front, and walking ones, seen from the side (drawn facing right). */
  private readonly legs = [new Graphics(), new Graphics()] as const;
  private readonly strides = [new SideLeg(true), new SideLeg(false)] as const;
  private facing = 1;
  private readonly curl = new Graphics();
  private walked = 0;
  private swing = 0;

  constructor() {
    super();
    const g = new Graphics();
    const h = new Graphics();
    // Long hair behind, melting into clear jelly at the tips.
    const jelly = new FillGradient({
      type: "linear",
      start: { x: 0, y: 0 },
      end: { x: 0, y: 1 },
      textureSpace: "local",
      colorStops: [
        { offset: 0, color: HAIR_SHADE },
        { offset: 0.55, color: HAIR },
        { offset: 1, color: 0xc9f4ff },
      ],
    });
    const outline = () =>
      this.mane
        .moveTo(-29, -84)
        .bezierCurveTo(-40, -66, -37, -48, -41, -34)
        .bezierCurveTo(-43, -26, -40, -19, -36, -19)
        .bezierCurveTo(-32, -19, -33, -26, -30, -27)
        .bezierCurveTo(-28, -22, -27, -13, -23, -13)
        .bezierCurveTo(-18, -13, -19, -24, -16, -28)
        .lineTo(16, -28)
        .bezierCurveTo(19, -22, 19, -12, 24, -12)
        .bezierCurveTo(29, -12, 28, -22, 31, -25)
        .bezierCurveTo(33, -22, 34, -16, 38, -17)
        .bezierCurveTo(43, -19, 42, -28, 40, -36)
        .bezierCurveTo(37, -50, 40, -66, 29, -84)
        .closePath();
    outline().fill(jelly);
    outline().stroke({ width: 2.2, color: HAIR_LINE, join: "round" });
    for (const s of [-1, 1])
      this.mane
        .moveTo(s * 33, -66)
        .bezierCurveTo(s * 33, -50, s * 36, -40, s * 35, -29)
        .moveTo(s * 28, -56)
        .bezierCurveTo(s * 28, -42, s * 24, -34, s * 24, -22)
        .stroke({ width: 1.1, color: HAIR_LINE, alpha: 0.6, cap: "round" });
    // A drop letting go of the tips.
    this.mane.circle(-37, -12, 2.1).circle(25, -6.5, 1.7).fill(0xb9ecff).stroke({ width: 1.1, color: HAIR_LINE });
    // Trousers and boots.
    for (const s of [-1, 1]) {
      const leg = s < 0 ? this.legs[0] : this.legs[1];
      leg.pivot.set(s * 7, -21);
      leg.position.set(s * 7, -21);
      leg
        .moveTo(s * 1.5, -28)
        .lineTo(s * 11, -28)
        .lineTo(s * 12, -20)
        .bezierCurveTo(s * 15, -15, s * 14, -10, s * 11, -9)
        .lineTo(s * 3, -9)
        .closePath()
        .fill(TROUSERS)
        .stroke({ width: 1.8, color: 0x1b1b26, join: "round" });
      leg
        .moveTo(s * 2.5, -10)
        .lineTo(s * 11, -10)
        .lineTo(s * 11.5, -5)
        .quadraticCurveTo(s * 16, -4, s * 15.5, 0)
        .lineTo(s * 2, 0)
        .closePath()
        .fill(BOOTS)
        .stroke({ width: 1.8, color: COAT_LINE, join: "round" });
      fluff(leg, s * 7, -10, 5.6, 1.6, 9, 1.9)
        .fill(TRIM)
        .stroke({ width: 1.1, color: COAT_LINE });
    }
    // The hips, behind the coat's opening.
    g.moveTo(-9, -32).lineTo(9, -32).lineTo(9, -19).quadraticCurveTo(0, -16.5, -9, -19).closePath().fill(TROUSERS);
    // Coat, open below the belt.
    const coat = () =>
      g
        .moveTo(-13, -45)
        .lineTo(13, -45)
        .bezierCurveTo(16, -36, 17, -28, 23, -13)
        .quadraticCurveTo(14, -9.5, 6, -12)
        .lineTo(0, -25)
        .lineTo(-6, -12)
        .quadraticCurveTo(-14, -9.5, -23, -13)
        .bezierCurveTo(-17, -28, -16, -36, -13, -45)
        .closePath();
    coat().fill(COAT);
    g.moveTo(23, -13)
      .bezierCurveTo(17, -28, 16, -36, 13, -45)
      .lineTo(8, -45)
      .bezierCurveTo(9, -32, 11, -22, 13, -10.8)
      .quadraticCurveTo(19, -11, 23, -13)
      .fill(COAT_SHADE);
    coat().stroke({ width: 2.2, color: COAT_LINE, join: "round" });
    g.moveTo(0, -44)
      .lineTo(0, -25)
      .moveTo(-7, -42)
      .bezierCurveTo(-8, -30, -10, -22, -12.5, -13)
      .moveTo(7, -42)
      .bezierCurveTo(8, -30, 10, -22, 12.5, -13)
      .stroke({ width: 1, color: COAT_LINE, alpha: 0.6 });
    g.moveTo(-21.3, -15.6)
      .quadraticCurveTo(-13, -12.4, -7.2, -14.6)
      .moveTo(21.3, -15.6)
      .quadraticCurveTo(13, -12.4, 7.2, -14.6)
      .stroke({ width: 1.5, color: TRIM, cap: "round" });
    // Sleeves: one hand at the side, one raised with a drop of slime.
    for (const [x1, y1, x2, y2] of [
      [-14, -41, -22, -28],
      [14, -40, 30, -29],
    ] as const) {
      g.moveTo(x1, y1)
        .lineTo(x2, y2)
        .stroke({ width: 10, color: COAT_LINE, cap: "round" })
        .moveTo(x1, y1)
        .lineTo(x2, y2)
        .stroke({ width: 6.4, color: COAT, cap: "round" });
    }
    g.circle(-24, -22.5, 3.9).circle(36, -28.5, 3.9).fill(SKIN).stroke({ width: 1.4, color: SKIN_LINE });
    fluff(g, -23, -26.5, 4.2, 2.4, 8, 2).fill(TRIM).stroke({ width: 1.1, color: COAT_LINE });
    fluff(g, 32, -29, 2.6, 4.2, 8, 2).fill(TRIM).stroke({ width: 1.1, color: COAT_LINE });
    // A tiny slime over the open palm: who it really is.
    const palm = new Graphics();
    palm.position.set(5.5, 11.5);
    palm
      .moveTo(26, -46)
      .bezierCurveTo(26, -53, 29, -55.5, 32.5, -55.5)
      .bezierCurveTo(36, -55.5, 39, -53, 39, -46)
      .quadraticCurveTo(32.5, -43.5, 26, -46)
      .closePath()
      .fill({ color: 0x7fd2ff, alpha: 0.95 })
      .stroke({ width: 1.6, color: 0x1f5fae, join: "round" })
      .circle(30.6, -48.6, 0.9)
      .circle(34.6, -48.6, 0.9)
      .fill(0x12285c)
      .ellipse(29.6, -52.6, 1.6, 0.9)
      .fill(0xffffff);
    // Head.
    h.moveTo(-25.5, -78)
      .bezierCurveTo(-26, -62, -23, -53, -16, -48.5)
      .quadraticCurveTo(-6, -43, 0, -42.6)
      .quadraticCurveTo(6, -43, 16, -48.5)
      .bezierCurveTo(23, -53, 26, -62, 25.5, -78)
      .lineTo(0, -98)
      .closePath()
      .fill(SKIN)
      .stroke({ width: 1.8, color: SKIN_LINE, join: "round" });
    // Scarf over the chin line, with its tail thrown this.mane.
    const scarf = new Graphics();
    scarf
      .moveTo(11, -42)
      .bezierCurveTo(16, -36, 13, -28, 15, -22)
      .lineTo(12, -23.5)
      .lineTo(10, -20.5)
      .lineTo(7.5, -23.5)
      .lineTo(5, -21.5)
      .bezierCurveTo(5, -30, 4, -36, 3, -40)
      .closePath()
      .fill(SCARF)
      .stroke({ width: 1.6, color: SCARF_LINE, join: "round" });
    fluff(scarf, 0, -41.5, 16.5, 3.8, 17, 3).fill(SCARF).stroke({ width: 1.6, color: SCARF_LINE, join: "round" });
    scarf
      .moveTo(-13, -40.5)
      .quadraticCurveTo(-2, -36.5, 10, -40)
      .stroke({ width: 1.8, color: SCARF_SHADE, cap: "round" });
    // Hair on top: smooth crown, loose pointed fringe, long side locks.
    const top = () =>
      h
        .moveTo(0, -108)
        .bezierCurveTo(-20, -109, -34, -95, -34, -76)
        .bezierCurveTo(-34, -62, -31, -50, -27, -41)
        .quadraticCurveTo(-23, -50, -23.5, -62)
        .quadraticCurveTo(-21, -70, -17, -81)
        .quadraticCurveTo(-16.5, -75, -14, -71.5)
        .quadraticCurveTo(-9.5, -78, -8, -86)
        .quadraticCurveTo(-5, -75, 0, -69)
        .quadraticCurveTo(2.5, -77, 2.5, -86)
        .quadraticCurveTo(6, -77, 12, -71.5)
        .quadraticCurveTo(14.5, -77, 14, -83)
        .quadraticCurveTo(21, -73, 23.5, -62)
        .quadraticCurveTo(23, -50, 27, -41)
        .bezierCurveTo(31, -50, 34, -62, 34, -76)
        .bezierCurveTo(34, -95, 20, -109, 0, -108)
        .closePath();
    top().fill(HAIR);
    for (const k of [-1, 1])
      h.moveTo(k * 27, -41)
        .quadraticCurveTo(k * 23, -50, k * 23.5, -62)
        .quadraticCurveTo(k * 26, -68, k * 27, -78)
        .quadraticCurveTo(k * 29, -56, k * 27, -41)
        .fill(HAIR_SHADE);
    h.moveTo(-17, -81)
      .quadraticCurveTo(-16.5, -75, -14, -71.5)
      .quadraticCurveTo(-13, -78, -13, -85)
      .closePath()
      .moveTo(-3.5, -88)
      .quadraticCurveTo(-3, -76, 0, -69)
      .quadraticCurveTo(-6, -75, -8, -86)
      .closePath()
      .moveTo(8, -88)
      .quadraticCurveTo(9, -77, 12, -71.5)
      .quadraticCurveTo(5, -77, 2.5, -86)
      .closePath()
      .fill(HAIR_SHADE);
    top().stroke({ width: 2.2, color: HAIR_LINE, join: "round" });
    h.moveTo(-8, -86)
      .quadraticCurveTo(-7, -97, -1, -104)
      .moveTo(2.5, -86)
      .quadraticCurveTo(3, -96, 2, -104)
      .moveTo(14, -83)
      .quadraticCurveTo(12, -96, 6, -103)
      .moveTo(-17, -81)
      .quadraticCurveTo(-15, -94, -7, -103)
      .moveTo(-29, -80)
      .quadraticCurveTo(-27, -93, -18, -100)
      .moveTo(29, -80)
      .quadraticCurveTo(27, -93, 18, -100)
      .stroke({ width: 1.1, color: HAIR_LINE, alpha: 0.65, cap: "round" });
    // The same wet shine as the slime.
    h.moveTo(-25, -87)
      .bezierCurveTo(-22, -94, -18, -98, -12, -100)
      .bezierCurveTo(-9, -100, -10, -97.5, -12.5, -96.5)
      .bezierCurveTo(-17, -94, -20, -90, -22, -86)
      .quadraticCurveTo(-25, -84, -25, -87)
      .circle(-5.5, -101.5, 1.4)
      .fill({ color: 0xffffff, alpha: 0.92 })
      .moveTo(20, -94)
      .quadraticCurveTo(25, -89, 26.5, -83)
      .stroke({ width: 1.7, color: 0xffffff, alpha: 0.8, cap: "round" });
    // A little curl on top, ending in a drop.
    this.curl
      .moveTo(-1, -107)
      .quadraticCurveTo(-1, -115, 6, -115)
      .stroke({ width: 4, color: HAIR_LINE, cap: "round" })
      .circle(8, -114, 3.6)
      .fill(HAIR)
      .stroke({ width: 1.5, color: HAIR_LINE })
      .moveTo(-1, -107)
      .quadraticCurveTo(-1, -115, 6, -115)
      .stroke({ width: 1.6, color: HAIR, cap: "round" })
      .circle(7, -115.2, 1)
      .fill(0xffffff);

    // The hair swings from the head, and the curl from its root.
    this.mane.pivot.set(0, -84);
    this.mane.position.set(0, -84);
    this.curl.pivot.set(-1, -106);
    this.curl.position.set(-1, -106);
    this.addChild(this.mane, ...this.legs, ...this.strides, g, scarf, h, this.curl, palm);
  }

  /** Steps, and lets the hair trail behind. */
  animate({ deltaMs, dx, gait, lift, airborne }: BodyMotion): void {
    // At this pace the foot on the floor stays about where it stepped.
    this.walked += Math.min(8, Math.abs(dx)) * 0.13;
    if (Math.abs(dx) > 0.01) this.facing = Math.sign(dx);
    const walking = gait > 0.15 && !airborne;
    for (const [i, leg] of this.legs.entries()) {
      leg.visible = !walking;
      leg.rotation = airborne ? (i === 0 ? 0.22 : -0.22) : 0;
    }
    for (const [i, leg] of this.strides.entries()) {
      const phase = this.walked + i * Math.PI;
      leg.visible = walking;
      const raised = Math.max(0, Math.cos(phase)) * gait;
      leg.step(this.facing, Math.sin(phase) * 0.5 * gait, raised);
      // The foot coming forward leaves the floor; the other one stays on it.
      leg.position.set((i === 0 ? 2 : -2) * this.facing, -21 + lift - raised * 3);
    }

    const speed = deltaMs > 0 ? dx / deltaMs : 0;
    const wanted = clamp(speed * 0.9, -SWING, SWING) + Math.sin(this.walked) * 0.03 * gait;
    this.swing += (wanted - this.swing) * Math.min(1, deltaMs / 160);
    this.mane.rotation = this.swing;
    this.curl.rotation = -this.swing * 2;
  }
}
