/**
 * Gloop as a person: a slime that learned to stand on two legs. Its hair is
 * still jelly (the tips melt into drops), and it carries a tiny slime in its hand.
 */
import { Container, FillGradient, Graphics } from "pixi.js";

import { drawMask } from "./personMask";
import type { BodyMotion } from "./spiderBody";
import { hinge, SwayBody, type SwayParts } from "./swayBody";

export const SKIN = 0xfdebe3;
export const HAIR_LINE = 0x3a74a6;
const S = [-1, 1] as const;
const R = { join: "round", cap: "round" } as const;
const HAIR = 0xa9dff6,
  SHADE = 0x76bbe4,
  LINE = HAIR_LINE,
  TIP = 0xd6f6ff,
  SKINL = 0xb57f74;
const COAT = 0x3c5ea9,
  COATD = 0x2c4785,
  COATL = 0x1a2c5c,
  SILVER = 0xd5e2f5,
  SILVERL = 0x7288b4,
  FUR = 0xf6eed6,
  FURD = 0xd9caa2,
  FURL = 0x94815a,
  DARK = 0x2f3040;

/** Its head is a little narrower than it was drawn. */
const HEAD_WIDTH = 0.94;
/** The hand that holds the tiny slime. */
export const HAND = { x: 28, y: -38 };

/** A fluffy band: soft tufts all around an ellipse. */
function fluff(g: Graphics, x: number, y: number, rx: number, ry: number, n: number, d: number) {
  g.moveTo(x + rx, y);
  for (let i = 1; i <= n; i++) {
    const a = ((i - 0.5) / n) * Math.PI * 2,
      b = (i / n) * Math.PI * 2;
    g.quadraticCurveTo(
      x + Math.cos(a) * (rx + d),
      y + Math.sin(a) * (ry + d),
      x + Math.cos(b) * rx,
      y + Math.sin(b) * ry,
    );
  }
  return g.closePath();
}
const jelly = () =>
  new FillGradient({
    type: "linear",
    start: { x: 0, y: 0 },
    end: { x: 0, y: 1 },
    textureSpace: "local",
    colorStops: [
      { offset: 0, color: SHADE },
      { offset: 0.5, color: HAIR },
      { offset: 1, color: TIP },
    ],
  });

/** How far each leg swings in a step, and how high the foot comes up on its way forward. */
const STRIDE = 0.4;
const STEP_HEIGHT = 4.6;
/** From the hip to the sole. */
const LEG = 24;
/** The mask on its face, and pushed up on its hair so the face can show a feeling. */
const WORN = { x: 0, y: -76, turn: 0, size: 0.9 };
const LIFTED = { x: 17, y: -103, turn: 0.42, size: 0.62 };

/** Gloop's person shape: a real walk, a cape that comes off and a mask. */
export class PersonBody extends SwayBody {
  /** The free arm, from resting (0) to waving in the air (1). */
  wave = 0;
  private readonly guise = drawMask();
  private lifted = 0;
  private heading = 1;

  constructor(
    private readonly moving: SwayParts,
    /** What comes off with the cape. */
    private readonly cape: readonly Container[],
  ) {
    super(moving);
    // The face goes on top of the body later on, and the mask on top of that.
    this.sortableChildren = true;
    this.guise.zIndex = 1;
    this.guise.visible = false;
    this.addChild(this.guise);
    this.placeMask();
  }

  /** Puts the cape on, or takes it off. */
  setCape(worn: boolean): void {
    for (const part of this.cape) part.visible = worn;
  }

  /** Puts the mask on, or takes it off. */
  wearMask(worn: boolean): void {
    this.guise.visible = worn;
  }

  /** Whether the tiny slime is in its hand, or off doing tricks. */
  holdSlime(held: boolean): void {
    this.moving.staff.visible = held;
  }

  override animate(motion: BodyMotion): void {
    super.animate(motion);
    if (motion.deltaMs <= 0) return;
    if (Math.abs(motion.dx) > 0.02) this.heading = Math.sign(motion.dx);
    this.walk(motion);
    const up = motion.feeling ? 1 : 0;
    this.lifted += (up - this.lifted) * (1 - Math.exp(-motion.deltaMs / 90));
    this.placeMask();
  }

  /**
   * Heel to toe, in time with the "person" gait: one foot stays planted while
   * the other comes up and swings through, and the arms go the opposite way.
   */
  private walk({ gait, lift, step = 0, airborne }: BodyMotion): void {
    const { legs, arm, staff } = this.moving;
    const on = airborne ? 0 : gait;
    const phase = step * Math.PI * 2;
    legs.forEach((leg, i) => {
      const side = i === 0 ? 1 : -1;
      const angle = Math.cos(phase) * STRIDE * side * this.heading;
      const forward = Math.max(0, Math.sin(phase) * side);
      leg.rotation += angle * on;
      // A planted foot stays on the floor while the body goes up and down.
      const planted = lift + LEG * (1 - Math.cos(angle)) * on;
      leg.y = leg.pivot.y + planted - forward * STEP_HEIGHT * on;
    });
    arm.rotation += -Math.cos(phase) * 0.42 * this.heading * on + this.wave * 2;
    // The little one bobs along, half a beat late.
    staff.y -= Math.abs(Math.sin(phase - 0.6)) * 2.6 * on;
    staff.rotation += Math.sin(phase - 0.6) * 0.14 * on;
  }

  private placeMask(): void {
    const k = this.lifted;
    const mix = (from: number, to: number): number => from + (to - from) * k;
    this.guise.position.set(mix(WORN.x, LIFTED.x), mix(WORN.y, LIFTED.y) - Math.sin(k * Math.PI) * 5);
    this.guise.rotation = mix(WORN.turn, LIFTED.turn);
    this.guise.scale.set(mix(WORN.size, LIFTED.size));
  }
}

/** The tiny slime it carries, on its own, standing on (0, 0). */
export function drawTinySlime(): Graphics {
  return tinySlime(new Graphics(), 0, 0);
}

function tinySlime(g: Graphics, x: number, y: number): Graphics {
  const dome = () =>
    g
      .moveTo(x - 7, y - 3.4)
      .bezierCurveTo(x - 7, y - 8, x - 4, y - 11, x, y - 11)
      .bezierCurveTo(x + 4, y - 11, x + 7, y - 8, x + 7, y - 3.4)
      .bezierCurveTo(x + 7, y - 0.4, x + 4, y + 0.4, x, y + 0.4)
      .bezierCurveTo(x - 4, y + 0.4, x - 7, y - 0.4, x - 7, y - 3.4)
      .closePath();
  dome().fill(0xc9e8f4);
  g.ellipse(x + 0.6, y - 4.4, 4.8, 3.8)
    .fill(0xa7c8ec)
    .ellipse(x - 2.6, y - 8.6, 1.9, 1)
    .fill(0xffffff);
  dome().stroke({ width: 1, color: LINE });
  return g
    .moveTo(x - 3.4, y - 5.6)
    .lineTo(x - 0.6, y - 4.4)
    .moveTo(x + 4.2, y - 5.6)
    .lineTo(x + 1.4, y - 4.4)
    .stroke({ width: 1, color: 0x1d2030, ...R });
}

export function drawPerson(skin: number): PersonBody {
  const back = new Graphics(),
    cloak = new Graphics(),
    g = new Graphics(),
    arms = new Graphics(),
    scarf = new Graphics(),
    h = new Graphics(),
    top = new Graphics();
  const legs = [new Graphics(), new Graphics()] as const;
  const holding = new Graphics(),
    pet = new Graphics(),
    brooch = new Graphics(),
    curl = new Graphics();
  const ink = { width: 1.25, color: LINE, ...R },
    strand = { width: 0.75, color: LINE, alpha: 0.7, ...R },
    seam = { width: 1.3, color: COATL, ...R };
  // Long hair behind, melting into drops
  for (const s of S) {
    const p = () =>
      back
        .moveTo(0, -104)
        .bezierCurveTo(s * 26, -104, s * 31, -84, s * 31, -66)
        .bezierCurveTo(s * 32, -52, s * 36, -42, s * 38, -28)
        .bezierCurveTo(s * 40, -19, s * 37, -13, s * 33, -11)
        .bezierCurveTo(s * 32, -16, s * 31, -19, s * 28.5, -22)
        .bezierCurveTo(s * 28, -14, s * 26, -8, s * 21, -5)
        .bezierCurveTo(s * 20.5, -12, s * 20, -17, s * 17, -20)
        .bezierCurveTo(s * 15, -14, s * 11, -11, s * 8, -11)
        .lineTo(0, -30)
        .closePath();
    p().fill(jelly());
    p().stroke(ink);
    back
      .moveTo(s * 26, -60)
      .bezierCurveTo(s * 26, -46, s * 32, -36, s * 32, -20)
      .moveTo(s * 21, -56)
      .bezierCurveTo(s * 21, -42, s * 25, -30, s * 23, -12)
      .moveTo(s * 16, -50)
      .bezierCurveTo(s * 17, -38, s * 17, -30, s * 14, -16)
      .stroke(strand);
    back
      .ellipse(s * 32, -6.5, 1.4, 1.9)
      .fill(TIP)
      .stroke({ width: 0.9, color: LINE });
  }
  // Cape, with a silver trim
  const c = () =>
    cloak
      .moveTo(-10, -52)
      .bezierCurveTo(-21, -44, -25, -24, -29, -6)
      .quadraticCurveTo(-24, -2.5, -19.5, -6)
      .quadraticCurveTo(-13, -1.5, -7, -5)
      .quadraticCurveTo(0, -1.5, 7, -5)
      .quadraticCurveTo(13, -1.5, 19.5, -6)
      .quadraticCurveTo(24, -2.5, 29, -6)
      .bezierCurveTo(25, -24, 21, -44, 10, -52)
      .closePath();
  c().fill(COATD);
  for (const s of S)
    cloak
      .moveTo(s * 13, -40)
      .quadraticCurveTo(s * 18, -22, s * 19, -7)
      .stroke({ width: 0.9, color: COATL, alpha: 0.8 });
  c().stroke(seam);
  cloak
    .moveTo(-27.5, -9)
    .quadraticCurveTo(-24, -5.5, -19.5, -9)
    .quadraticCurveTo(-13, -4.5, -7, -8)
    .quadraticCurveTo(0, -4.5, 7, -8)
    .quadraticCurveTo(13, -4.5, 19.5, -9)
    .quadraticCurveTo(24, -5.5, 27.5, -9)
    .stroke({ width: 1.1, color: SILVER });
  // Legs and boots
  for (const s of S) {
    const leg = legs[s < 0 ? 0 : 1];
    leg
      .moveTo(s * 1.2, -26)
      .lineTo(s * 10.4, -26)
      .bezierCurveTo(s * 10, -19, s * 9, -15, s * 8.8, -10)
      .lineTo(s * 2.6, -10)
      .bezierCurveTo(s * 2.4, -17, s * 1.4, -20, s * 1.2, -26)
      .fill(DARK)
      .moveTo(s * 7.6, -23)
      .lineTo(s * 7.2, -15)
      .stroke({ width: 1, color: 0x50526a, ...R })
      .moveTo(s * 2.2, -13)
      .lineTo(s * 9.4, -13)
      .lineTo(s * 9, -6)
      .bezierCurveTo(s * 11.6, -4.4, s * 12, -2, s * 11.6, -0.4)
      .lineTo(s * 1.8, -0.4)
      .bezierCurveTo(s * 1.6, -3, s * 2.6, -6, s * 2.2, -13)
      .closePath()
      .fill(COAT)
      .stroke(seam)
      .rect(Math.min(s * 1.8, s * 11.6), -1.7, 9.8, 1.4)
      .fill(COATL)
      .moveTo(s * 2.6, -7.6)
      .lineTo(s * 9, -7.6)
      .stroke({ width: 1.3, color: SILVER })
      .ellipse(s * 8.6, -3.8, 1.3, 0.8)
      .fill({ color: 0xffffff, alpha: 0.4 });
    fluff(leg, s * 5.8, -13.4, 4.4, 1.1, 8, 1.4)
      .fill(FUR)
      .stroke({ width: 0.9, color: FURL });
  }
  // Coat: narrow waist, flared, open in front
  g.moveTo(-9, -34).lineTo(9, -34).lineTo(9.6, -21).quadraticCurveTo(0, -18.6, -9.6, -21).closePath().fill(DARK);
  const coat = () =>
    g
      .moveTo(-8.4, -52)
      .lineTo(8.4, -52)
      .bezierCurveTo(9.4, -45, 8, -42, 7.8, -38.5)
      .bezierCurveTo(10.5, -32, 15.5, -25, 18.4, -18)
      .quadraticCurveTo(12, -14.6, 5.4, -16.4)
      .lineTo(0.6, -31)
      .lineTo(-0.6, -31)
      .lineTo(-5.4, -16.4)
      .quadraticCurveTo(-12, -14.6, -18.4, -18)
      .bezierCurveTo(-15.5, -25, -10.5, -32, -7.8, -38.5)
      .bezierCurveTo(-8, -42, -9.4, -45, -8.4, -52)
      .closePath();
  coat().fill(COAT);
  for (const s of S)
    g.moveTo(s * 7, -36.5)
      .quadraticCurveTo(s * 9, -26, s * 14.4, -16.4)
      .lineTo(s * 10.6, -15.6)
      .quadraticCurveTo(s * 7, -26, s * 7, -36.5)
      .fill(COATD)
      .moveTo(s * 17.8, -20)
      .quadraticCurveTo(s * 12, -16.7, s * 6, -18.4)
      .stroke({ width: 1.3, color: SILVER, ...R })
      .moveTo(s * 1.2, -31)
      .lineTo(s * 5.6, -17.6)
      .stroke({ width: 0.9, color: SILVER, ...R });
  coat().stroke(seam);
  g.moveTo(0, -52).lineTo(0, -40).stroke({ width: 1, color: COATL });
  for (const y of [-46, -42.6])
    for (const s of S)
      g.circle(s * 3, y, 0.95)
        .fill(SILVER)
        .stroke({ width: 0.5, color: SILVERL });
  g.roundRect(-8.4, -39.6, 16.8, 3.4, 1)
    .fill(DARK)
    .stroke({ width: 0.9, color: 0x16171f })
    .roundRect(-2.6, -40.4, 5.2, 5, 1.3)
    .stroke({ width: 1.3, color: SILVER });
  // One arm at rest, the other holding a tiny slime
  arms
    .moveTo(-18.4, -28)
    .quadraticCurveTo(-21.4, -25, -20.2, -22.4)
    .quadraticCurveTo(-18, -21, -16, -23.4)
    .lineTo(-15, -28)
    .closePath()
    .fill(skin)
    .stroke({ width: 1, color: SKINL, ...R })
    .moveTo(-8.6, -51)
    .lineTo(-14.8, -42)
    .lineTo(-20.4, -30.4)
    .lineTo(-13.2, -27.6)
    .lineTo(-8, -41)
    .closePath()
    .fill(COAT)
    .stroke(seam)
    .moveTo(-19.4, -33)
    .lineTo(-20.9, -29.6)
    .lineTo(-13, -26.6)
    .lineTo(-11.8, -30.2)
    .closePath()
    .fill(SILVER)
    .stroke({ width: 0.8, color: SILVERL, ...R });
  holding
    .moveTo(24, -39.6)
    .quadraticCurveTo(28, -41, 31.4, -39.4)
    .quadraticCurveTo(33, -37.4, 30.4, -36)
    .quadraticCurveTo(27, -34.6, 23.6, -35.4)
    .closePath()
    .fill(skin)
    .stroke({ width: 1, color: SKINL, ...R })
    .moveTo(8.6, -51)
    .lineTo(15.8, -45)
    .lineTo(25, -41.2)
    .lineTo(22.6, -33.6)
    .lineTo(8, -40.4)
    .closePath()
    .fill(COAT)
    .stroke(seam)
    .moveTo(22, -42.8)
    .lineTo(25.8, -41.4)
    .lineTo(23.2, -33)
    .lineTo(19.6, -34.6)
    .closePath()
    .fill(SILVER)
    .stroke({ width: 0.8, color: SILVERL, ...R });
  tinySlime(pet, 30.6, -39);
  // Fur collar and brooch
  fluff(scarf, 0, -52, 13.4, 3.4, 15, 2.6)
    .fill(FUR)
    .stroke({ width: 1.1, color: FURL, ...R });
  scarf
    .moveTo(-10.6, -51)
    .quadraticCurveTo(0, -47.6, 10.6, -51)
    .stroke({ width: 1.6, color: FURD, ...R });
  brooch
    .circle(0, -47, 2.4)
    .fill(0x8fe0ff)
    .stroke({ width: 1, color: SILVERL })
    .circle(-0.7, -47.8, 0.7)
    .fill(0xffffff);
  // Face
  const face = () =>
    h
      .moveTo(-25.6, -86)
      .bezierCurveTo(-26.6, -74, -24.6, -66, -17.4, -60.6)
      .bezierCurveTo(-10, -55.4, -4, -53.6, 0, -53.4)
      .bezierCurveTo(4, -53.6, 10, -55.4, 17.4, -60.6)
      .bezierCurveTo(24.6, -66, 26.6, -74, 25.6, -86)
      .bezierCurveTo(20, -104, -20, -104, -25.6, -86)
      .closePath();
  face()
    .fill(skin)
    .stroke({ width: 1.2, color: SKINL, ...R });
  // the shade of the fringe on her forehead
  h.moveTo(-25, -86)
    .quadraticCurveTo(-14, -80, -8, -84)
    .quadraticCurveTo(-2, -79, 4, -84)
    .quadraticCurveTo(14, -79, 25, -86)
    .lineTo(20, -98)
    .lineTo(-20, -98)
    .closePath()
    .fill({ color: 0xeebfae, alpha: 0.55 });
  const crown = () =>
    top
      .moveTo(0, -115)
      .bezierCurveTo(-20, -115.5, -32, -102, -32, -82)
      .bezierCurveTo(-32, -70, -30, -60, -26, -46)
      .quadraticCurveTo(-22.6, -56, -22.4, -67)
      .quadraticCurveTo(-20.4, -77, -18, -88)
      .quadraticCurveTo(-17, -82, -14, -77.4)
      .quadraticCurveTo(-10, -84, -8.6, -92)
      .quadraticCurveTo(-7, -82, -2.4, -75.6)
      .quadraticCurveTo(1.6, -83, 2.4, -92)
      .quadraticCurveTo(5, -83.6, 10.6, -77.8)
      .quadraticCurveTo(13.8, -83, 14.4, -90)
      .quadraticCurveTo(20, -78, 22.4, -67)
      .quadraticCurveTo(22.6, -56, 26, -46)
      .bezierCurveTo(30, -60, 32, -70, 32, -82)
      .bezierCurveTo(32, -102, 20, -115.5, 0, -115)
      .closePath();
  crown().fill(HAIR);
  for (const s of S)
    top
      .moveTo(s * 26, -46)
      .quadraticCurveTo(s * 22.6, -56, s * 22.4, -67)
      .quadraticCurveTo(s * 25, -76, s * 26, -87)
      .quadraticCurveTo(s * 28.4, -64, s * 26, -46)
      .fill(SHADE);
  top
    .moveTo(-18, -88)
    .quadraticCurveTo(-17, -82, -14, -77.4)
    .quadraticCurveTo(-13.6, -84, -13.4, -92)
    .closePath()
    .moveTo(-4, -95)
    .quadraticCurveTo(-4.4, -84, -2.4, -75.6)
    .quadraticCurveTo(-7, -82, -8.6, -92)
    .closePath()
    .moveTo(7.4, -95)
    .quadraticCurveTo(7.6, -86, 10.6, -77.8)
    .quadraticCurveTo(5, -83.6, 2.4, -92)
    .closePath()
    .fill(SHADE);
  // a band of light across the crown, jagged like Lumi's
  for (const s of S)
    top
      .poly([
        s * 5,
        -104,
        s * 9,
        -101.5,
        s * 11,
        -103,
        s * 15,
        -99,
        s * 17,
        -100.5,
        s * 22,
        -94,
        s * 18,
        -96,
        s * 16.6,
        -94.6,
        s * 13,
        -98.4,
        s * 11.6,
        -96.6,
        s * 8.6,
        -100,
      ])
      .fill({ color: 0xffffff, alpha: 0.9 });
  crown().stroke(ink);
  top
    .moveTo(-8.6, -92)
    .quadraticCurveTo(-8, -104, -2, -111)
    .moveTo(2.4, -92)
    .quadraticCurveTo(3.4, -104, 1.6, -111)
    .moveTo(14.4, -90)
    .quadraticCurveTo(13, -103, 6, -110.6)
    .moveTo(-18, -88)
    .quadraticCurveTo(-16, -102, -7, -110.6)
    .moveTo(-27, -78)
    .quadraticCurveTo(-27, -96, -17, -106)
    .moveTo(27, -78)
    .quadraticCurveTo(27, -96, 17, -106)
    .moveTo(-28.4, -72)
    .quadraticCurveTo(-28, -60, -26, -50)
    .moveTo(28.4, -72)
    .quadraticCurveTo(28, -60, 26, -50)
    .stroke(strand);
  // A curl ending in a drop
  curl
    .moveTo(-1, -113)
    .quadraticCurveTo(-1.6, -122, 6, -122.4)
    .stroke({ width: 4, color: LINE, ...R })
    .circle(8.4, -121, 3.5)
    .fill(TIP)
    .stroke({ width: 1.2, color: LINE })
    .moveTo(-1, -112.4)
    .quadraticCurveTo(-1.6, -122, 6.4, -122.4)
    .stroke({ width: 1.9, color: HAIR, ...R })
    .circle(7.4, -122.2, 1)
    .fill(0xffffff);
  for (const part of [back, h, top, curl]) part.scale.x = HEAD_WIDTH;

  const mane = hinge(back, 0, -100);
  const cape = hinge(cloak, 0, -52);
  const hips = [hinge(legs[0], -6, -24), hinge(legs[1], 6, -24)] as const;
  const shoulder = hinge(arms, -9, -48);
  const held = hinge(pet, HAND.x, HAND.y);
  const drop = hinge(curl, 0, -112);
  return new PersonBody(
    {
      layers: [mane, cape, ...hips, g, scarf, brooch, h, top, drop, shoulder, hinge(holding, 9, -48), held],
      loose: [
        { view: mane, reach: 0.16, side: 0, bends: true },
        { view: cape, reach: 0.3, side: 0, bends: true, phase: 1 },
        { view: drop, reach: 0.4, side: 0, phase: 2 },
      ],
      legs: hips,
      arm: shoulder,
      staff: held,
      staffArm: new Container(),
      // Its steps are its own (see walk).
      step: { ms: 1200, stride: 0 },
    },
    [cape, brooch],
  );
}
