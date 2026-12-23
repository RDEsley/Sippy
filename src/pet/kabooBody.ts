/** Kaboo's body: an arch witch with a tall bent hat, a ragged cape and a staff with an orb of fire. */
import { Container, Graphics } from "pixi.js";

import { hinge, SwayBody } from "./swayBody";

/** The orb of her staff, for spells, and the hand that holds it. */
export const WAND = { x: 39.4, y: -105 };
const HAND = { x: 29, y: -36 };

const SIDES = [-1, 1] as const;
/** Drawing units to pet units, for her head. */
const HEAD = { x: 0.078, y: 0.066, top: -113.4 };
const HAT = { scale: 1.12, y: 11.6 };
const ROUND = { join: "round", cap: "round" } as const;

export function drawKaboo(skin: number): SwayBody {
  const hair = 0x41333f;
  const hairDark = 0x2a2029;
  const hairLight = 0x6d5767;
  const hairLine = 0x1d151d;
  const faceLine = 0xb57f74;
  const red = 0xc8283c;
  const redDark = 0x96182c;
  const redLine = 0x5f1020;
  const black = 0x39334a;
  const blackDark = 0x272236;
  const blackLight = 0x5b5373;
  const blackLine = 0x17131f;
  const gold = 0xe9b850;
  const goldLine = 0x94691c;
  const wood = 0x6d4629;
  const woodLine = 0x3b2414;
  const inked = { width: 1.4, color: blackLine, ...ROUND },
    seam = { width: 1.3, color: redLine, ...ROUND },
    trim = { width: 0.8, color: goldLine, ...ROUND };
  const cape = new Graphics();
  const legs = [new Graphics(), new Graphics()] as const;
  const g = new Graphics();
  const arm = new Graphics();
  const staffArm = new Graphics();
  const mantle = new Graphics();
  const staff = new Graphics();
  const back = new Graphics();
  const h = new Graphics();
  const locks = [new Graphics(), new Graphics()] as const;
  const cone = new Graphics();
  const bell = new Graphics();
  const hat = new Graphics();
  for (const part of [back, h, ...locks]) {
    part.scale.set(HEAD.x, HEAD.y);
    part.y = HEAD.top;
  }
  // Cape, with a ragged hem and a red lining
  const capeShape = () =>
    cape
      .moveTo(-11, -52)
      .bezierCurveTo(-24, -45, -29, -26, -34, -5)
      .lineTo(-28.5, -7.5)
      .lineTo(-25, -2.5)
      .lineTo(-19, -6.5)
      .lineTo(-13, -2.5)
      .lineTo(-6, -6)
      .lineTo(0, -3)
      .lineTo(6, -6)
      .lineTo(13, -2.5)
      .lineTo(19, -6.5)
      .lineTo(25, -2.5)
      .lineTo(28.5, -7.5)
      .lineTo(34, -5)
      .bezierCurveTo(29, -26, 24, -45, 11, -52)
      .closePath();
  capeShape().fill(blackDark);
  cape
    .moveTo(-9, -48)
    .bezierCurveTo(-19, -38, -23, -22, -26, -8)
    .lineTo(-19, -8)
    .lineTo(-13, -5)
    .lineTo(-6, -8)
    .lineTo(0, -5.5)
    .lineTo(6, -8)
    .lineTo(13, -5)
    .lineTo(19, -8)
    .lineTo(26, -8)
    .bezierCurveTo(23, -22, 19, -38, 9, -48)
    .closePath()
    .fill(redDark);
  for (const s of SIDES)
    cape
      .moveTo(s * 13, -36)
      .quadraticCurveTo(s * 19, -22, s * 19.5, -9)
      .moveTo(s * 9, -30)
      .quadraticCurveTo(s * 13, -18, s * 13, -6)
      .stroke({ width: 0.9, color: redLine, ...ROUND })
      .moveTo(s * 15, -47)
      .bezierCurveTo(s * 25, -36, s * 28, -20, s * 31, -8)
      .stroke({ width: 1, color: blackLight, ...ROUND });
  capeShape().stroke(inked);
  cape
    .moveTo(-34, -5)
    .lineTo(-28.5, -7.5)
    .lineTo(-25, -2.5)
    .lineTo(-19, -6.5)
    .lineTo(-13, -2.5)
    .lineTo(-6, -6)
    .lineTo(0, -3)
    .lineTo(6, -6)
    .lineTo(13, -2.5)
    .lineTo(19, -6.5)
    .lineTo(25, -2.5)
    .lineTo(28.5, -7.5)
    .lineTo(34, -5)
    .stroke({ width: 1.3, color: gold, ...ROUND });
  // Legs: bandages on one, a plum stocking with a garter on the other; laced boots
  for (const s of SIDES) {
    const boot = legs[s < 0 ? 0 : 1];
    const leg = () =>
      boot
        .moveTo(s * 1.6, -25)
        .lineTo(s * 9.6, -25)
        .bezierCurveTo(s * 9.4, -19, s * 8.2, -15, s * 8, -10)
        .lineTo(s * 2.8, -10)
        .bezierCurveTo(s * 2.6, -16, s * 1.6, -19, s * 1.6, -25)
        .closePath();
    if (s < 0)
      leg()
        .fill(0xfff6ee)
        .stroke({ width: 0.9, color: faceLine })
        .moveTo(-9.4, -21)
        .lineTo(-1.8, -18.5)
        .moveTo(-9, -18)
        .lineTo(-2.2, -15.6)
        .moveTo(-2, -20.5)
        .lineTo(-8.6, -14.6)
        .moveTo(-8.4, -13.2)
        .lineTo(-2.6, -12.6)
        .stroke({ width: 0.8, color: 0xc7ae9e, ...ROUND });
    else
      leg()
        .fill(0x4d3f63)
        .stroke({ width: 0.9, color: 0x2a2138 })
        .moveTo(7.4, -20)
        .lineTo(6.8, -12)
        .stroke({ width: 1, color: 0x7d6c98, ...ROUND });
    boot
      .moveTo(s * 2.4, -11.6)
      .lineTo(s * 8.8, -11.6)
      .lineTo(s * 8.4, -5.6)
      .bezierCurveTo(s * 10.9, -4, s * 11.4, -2, s * 11, -0.4)
      .lineTo(s * 1.9, -0.4)
      .bezierCurveTo(s * 1.7, -3, s * 2.8, -5.6, s * 2.6, -11.6)
      .closePath()
      .fill(0xd9793a)
      .stroke({ width: 1.3, color: 0x6b3513, ...ROUND })
      .roundRect(s * 5.6 - 4.2, -13.4, 8.4, 3.3, 1.3)
      .fill(0xf0a05c)
      .stroke({ width: 1.1, color: 0x6b3513 })
      .rect(Math.min(s * 1.9, s * 11), -1.6, 9.1, 1.4)
      .fill(0x6b3513)
      .moveTo(s * 3.8, -8.6)
      .lineTo(s * 7, -7.2)
      .moveTo(s * 7, -8.8)
      .lineTo(s * 3.8, -7)
      .stroke({ width: 0.7, color: 0xffe0b8, ...ROUND });
  }
  // Robe
  const hem = 20;
  const robe = () =>
    g
      .moveTo(-7.6, -51)
      .lineTo(7.6, -51)
      .bezierCurveTo(8.4, -45, 7.4, -42, 7, -38)
      .bezierCurveTo(9.5, -31, hem - 2.5, -25, hem, -19.6)
      .quadraticCurveTo(0, -15.6, -hem, -19.6)
      .bezierCurveTo(-hem + 2.5, -25, -9.5, -31, -7, -38)
      .bezierCurveTo(-7.4, -42, -8.4, -45, -7.6, -51)
      .closePath();
  robe().fill(red);
  g.moveTo(-6, -36)
    .quadraticCurveTo(-8, -27, -hem + 4, -20)
    .lineTo(-hem + 8, -19)
    .quadraticCurveTo(-7, -28, -6, -36)
    .moveTo(6, -36)
    .quadraticCurveTo(8, -27, hem - 3, -20)
    .lineTo(hem - 7, -19)
    .quadraticCurveTo(7, -28, 6, -36)
    .fill(redDark)
    .moveTo(-hem + 1.4, -22.4)
    .quadraticCurveTo(0, -18.4, hem - 1.4, -22.4)
    .lineTo(hem, -19.6)
    .quadraticCurveTo(0, -15.6, -hem, -19.6)
    .closePath()
    .fill(gold)
    .moveTo(-hem + 0.7, -21)
    .quadraticCurveTo(0, -17, hem - 0.7, -21)
    .stroke({ ...trim, width: 0.6 })
    .moveTo(-1.6, -51)
    .lineTo(1.6, -51)
    .lineTo(2.2, -20)
    .lineTo(-2.2, -20)
    .closePath()
    .fill(gold)
    .stroke(trim);
  // Little flames sewn above the hem
  for (const x of [-10, -5.6, 5.6, 10]) {
    const y = -23.2 + Math.abs(x) * -0.06;
    g.moveTo(x - 1.5, y)
      .quadraticCurveTo(x - 1.6, y - 2.4, x + 0.2, y - 4.4)
      .quadraticCurveTo(x + 0.2, y - 2.6, x + 1.5, y - 2)
      .quadraticCurveTo(x + 1.6, y - 0.4, x, y + 0.2)
      .closePath()
      .fill(gold);
  }
  robe().stroke(seam);
  g.roundRect(-8.2, -40, 16.4, 3.6, 1)
    .fill(0x4a3226)
    .stroke({ width: 1, color: 0x25160e })
    .roundRect(-3, -41, 6, 5.6, 1.4)
    .stroke({ width: 1.4, color: gold })
    .roundRect(-7.6, -36.4, 4, 5, 1)
    .fill(0x7b5538)
    .stroke({ width: 0.9, color: 0x3b2414 })
    .moveTo(-7.6, -34.2)
    .lineTo(-3.6, -34.2)
    .stroke({ width: 0.7, color: 0x3b2414 });
  // The free arm: wide sleeve, gold cuff and a little hand.
  arm
    .moveTo(-18.6, -27)
    .quadraticCurveTo(-21.8, -24, -20.6, -21.6)
    .quadraticCurveTo(-18.4, -20.2, -16.4, -22.4)
    .lineTo(-15.2, -27)
    .closePath()
    .fill(skin)
    .stroke({ width: 1.1, color: faceLine, ...ROUND })
    .moveTo(-8, -50)
    .lineTo(-14.5, -42)
    .lineTo(-22, -29.5)
    .lineTo(-13, -26)
    .lineTo(-7, -40)
    .closePath()
    .fill(red)
    .stroke(seam)
    .moveTo(-12, -40)
    .lineTo(-16.4, -29)
    .stroke({ width: 1, color: redDark, ...ROUND })
    .moveTo(-20.2, -32.6)
    .lineTo(-22.4, -28.6)
    .lineTo(-13, -25)
    .lineTo(-11.6, -29.2)
    .closePath()
    .fill(gold)
    .stroke(trim);
  // The arm that holds the staff.
  staffArm
    .moveTo(8, -50)
    .lineTo(17, -46)
    .lineTo(27, -41)
    .lineTo(24, -31.6)
    .lineTo(7.4, -39.6)
    .closePath()
    .fill(red)
    .stroke(seam)
    .moveTo(12, -43)
    .lineTo(21, -38)
    .stroke({ width: 1, color: redDark, ...ROUND })
    .moveTo(23.4, -42.8)
    .lineTo(27.8, -41)
    .lineTo(24.6, -31)
    .lineTo(20.2, -32.8)
    .closePath()
    .fill(gold)
    .stroke(trim);
  // A short mantle over the shoulders, closed by a gem.
  for (const s of SIDES)
    mantle
      .moveTo(s * 2, -55)
      .bezierCurveTo(s * 11, -56, s * 15, -52, s * 17.4, -45)
      .quadraticCurveTo(s * 12, -44.4, s * 8.6, -47)
      .quadraticCurveTo(s * 5, -50, s * 1, -50.6)
      .closePath()
      .fill(black)
      .stroke(inked)
      .moveTo(s * 17, -45.6)
      .quadraticCurveTo(s * 12, -45, s * 8.8, -47.6)
      .quadraticCurveTo(s * 5, -50.4, s * 1, -51)
      .stroke({ width: 1.4, color: gold, ...ROUND })
      .moveTo(s * 7, -53.6)
      .quadraticCurveTo(s * 11.5, -52.4, s * 13.4, -48.6)
      .stroke({ width: 0.9, color: blackLight, ...ROUND });
  mantle
    .roundRect(-5.4, -57, 10.8, 3, 1.2)
    .fill(blackDark)
    .stroke({ width: 0.8, color: blackLine })
    .ellipse(0, -51.4, 2.5, 2.8)
    .fill(gold)
    .stroke(trim)
    .ellipse(0, -51.4, 1.4, 1.7)
    .fill(0xe8354e);
  // Staff: curling at the top around an orb of fire, and the hand around it.
  const pole = (width: number, color: number) =>
    staff
      .moveTo(23, -1)
      .quadraticCurveTo(30, -50, 34, -88)
      .bezierCurveTo(35, -98, 27, -104, 32, -113)
      .bezierCurveTo(37, -121, 50, -115, 48, -103)
      .bezierCurveTo(47, -96, 41, -94, 38.6, -97)
      .stroke({ width, color, ...ROUND });
  pole(4.6, woodLine);
  pole(3, wood);
  staff
    .moveTo(24.6, -10)
    .quadraticCurveTo(30, -50, 33.6, -86)
    .stroke({ width: 0.9, color: 0xa57448, ...ROUND })
    .circle(WAND.x, WAND.y, 7.6)
    .fill({ color: 0xff7a4a, alpha: 0.22 })
    .circle(WAND.x, WAND.y, 4.9)
    .fill(0xe23c3c)
    .circle(WAND.x, WAND.y + 1.4, 3)
    .fill({ color: 0xffb04a, alpha: 0.85 })
    .circle(WAND.x, WAND.y, 4.9)
    .stroke({ width: 1, color: 0x7a1424 })
    .circle(WAND.x - 1.5, WAND.y - 2, 1.3)
    .fill(0xffffff)

    .ellipse(HAND.x, HAND.y, 3.4, 3)
    .fill(skin)
    .stroke({ width: 1.1, color: faceLine });
  // Hair behind the head
  const outline = { width: 18, color: hairLine, ...ROUND },
    strand = { width: 9, color: hairLight, ...ROUND };
  back
    .moveTo(-370, 380)
    .bezierCurveTo(-425, 620, -410, 820, -385, 960)
    .lineTo(-325, 905)
    .lineTo(-290, 1010)
    .lineTo(-225, 925)
    .lineTo(-170, 1000)
    .lineTo(-100, 900)
    .lineTo(100, 900)
    .lineTo(170, 1000)
    .lineTo(225, 925)
    .lineTo(290, 1010)
    .lineTo(325, 905)
    .lineTo(385, 960)
    .bezierCurveTo(410, 820, 425, 620, 370, 380)
    .closePath()
    .fill(hairDark)
    .stroke(outline);
  for (const s of SIDES)
    back
      .moveTo(s * 385, 560)
      .quadraticCurveTo(s * 388, 780, s * 350, 890)
      .moveTo(s * 330, 700)
      .quadraticCurveTo(s * 320, 850, s * 285, 950)
      .stroke({ width: 9, color: hair, ...ROUND });
  // Face
  h.moveTo(-275, 400)
    .bezierCurveTo(-288, 610, -262, 735, -185, 815)
    .bezierCurveTo(-120, 872, -50, 904, 0, 904)
    .bezierCurveTo(50, 904, 120, 872, 185, 815)
    .bezierCurveTo(262, 735, 288, 610, 275, 400)
    .lineTo(0, 150)
    .closePath()
    .fill(skin)
    .stroke({ width: 19, color: faceLine, ...ROUND });
  // Fringe
  const fringe = () =>
    h
      .moveTo(-374, 330)
      .lineTo(-300, 560)
      .lineTo(-262, 440)
      .lineTo(-206, 535)
      .lineTo(-160, 425)
      .lineTo(-96, 528)
      .lineTo(-50, 415)
      .lineTo(-6, 545)
      .lineTo(44, 418)
      .lineTo(104, 520)
      .lineTo(150, 425)
      .lineTo(212, 538)
      .lineTo(262, 440)
      .lineTo(300, 560)
      .lineTo(374, 330)
      .bezierCurveTo(330, 60, -330, 60, -374, 330)
      .closePath();
  fringe().fill(hair).stroke(outline);
  h.moveTo(-262, 440)
    .lineTo(-222, 330)
    .moveTo(-160, 425)
    .lineTo(-130, 310)
    .moveTo(-50, 415)
    .lineTo(-36, 300)
    .moveTo(44, 418)
    .lineTo(36, 300)
    .moveTo(150, 425)
    .lineTo(126, 310)
    .moveTo(262, 440)
    .lineTo(222, 330)
    .stroke({ width: 10, color: hairLine, ...ROUND })
    .poly([-250, 372, -214, 404, -196, 372, -168, 398, -140, 366, -104, 396, -92, 366, -100, 346, -240, 350])
    .poly([250, 372, 214, 404, 196, 372, 168, 398, 140, 366, 104, 396, 92, 366, 100, 346, 240, 350])
    .fill({ color: hairLight, alpha: 0.75 });
  // Long front locks held by red ribbons
  for (const s of SIDES) {
    const strands = locks[s < 0 ? 0 : 1];
    const lock = () =>
      strands
        .moveTo(s * 372, 320)
        .bezierCurveTo(s * 398, 560, s * 385, 760, s * 340, 960)
        .quadraticCurveTo(s * 335, 1060, s * 290, 1130)
        .quadraticCurveTo(s * 262, 1040, s * 278, 950)
        .bezierCurveTo(s * 272, 800, s * 262, 640, s * 268, 430)
        .closePath();
    lock().fill(hair).stroke(outline);
    strands
      .moveTo(s * 340, 430)
      .bezierCurveTo(s * 352, 620, s * 340, 780, s * 318, 900)
      .stroke(strand)
      .moveTo(s * 300, 520)
      .quadraticCurveTo(s * 306, 700, s * 298, 880)
      .stroke({ width: 9, color: hairLine, ...ROUND })
      .roundRect(s * 312 - 50, 915, 100, 62, 18)
      .fill(red)
      .stroke({ width: 13, color: redLine })
      .moveTo(s * 312 - 42, 946)
      .lineTo(s * 312 + 42, 946)
      .stroke({ width: 9, color: gold });
  }
  // Hat: a tall bent cone that sways, with a bell at its tip, and a wide brim.
  for (const part of [cone, bell, hat]) {
    part.scale.set(HAT.scale);
    part.y = HAT.y;
  }
  const brim = () =>
    hat
      .moveTo(-46, -89)
      .bezierCurveTo(-34, -107, 34, -107, 46, -89)
      .bezierCurveTo(30, -95.5, -30, -95.5, -46, -89)
      .closePath();
  cone
    .moveTo(-22.5, -99)
    .bezierCurveTo(-20, -116, -11, -131, 5, -140)
    .bezierCurveTo(18, -147, 32, -141, 34, -129)
    .quadraticCurveTo(33.6, -124, 29.6, -124.4)
    .bezierCurveTo(25, -133, 17, -131, 14.6, -124)
    .bezierCurveTo(15.6, -114, 20, -106, 22.5, -99)
    .closePath()
    .fill(black)
    .moveTo(22, -99)
    .bezierCurveTo(19, -108, 15.4, -114, 14.6, -124)
    .quadraticCurveTo(10, -118, 11, -99)
    .closePath()
    .fill(blackDark)
    .moveTo(-22.5, -99)
    .bezierCurveTo(-20, -116, -11, -131, 5, -140)
    .bezierCurveTo(18, -147, 32, -141, 34, -129)
    .quadraticCurveTo(33.6, -124, 29.6, -124.4)
    .bezierCurveTo(25, -133, 17, -131, 14.6, -124)
    .bezierCurveTo(15.6, -114, 20, -106, 22.5, -99)
    .stroke(inked)
    .moveTo(-14, -112)
    .quadraticCurveTo(-8, -126, 3, -133)
    .stroke({ width: 1.6, color: blackLight, ...ROUND })
    .moveTo(4, -136)
    .quadraticCurveTo(12, -133, 14, -126)
    .moveTo(-3, -128)
    .quadraticCurveTo(6, -126, 11, -119)
    .stroke({ width: 1, color: blackLine, ...ROUND });
  bell.circle(31.6, -122, 2.3).fill(gold).stroke(trim);
  brim().fill(black).stroke(inked);
  hat
    .moveTo(-43, -90.6)
    .bezierCurveTo(-30, -96.6, 30, -96.6, 43, -90.6)
    .stroke({ width: 1.5, color: gold, ...ROUND })
    .moveTo(-34, -97)
    .bezierCurveTo(-24, -101.6, -14, -102.4, -6, -102.6)
    .stroke({ width: 1.1, color: blackLight, ...ROUND })
    .moveTo(-22.4, -100.4)
    .quadraticCurveTo(0, -105.8, 22.4, -100.4)
    .lineTo(20.2, -107)
    .quadraticCurveTo(0, -112, -20.4, -107)
    .closePath()
    .fill(red)
    .stroke(seam)
    .moveTo(-21.6, -102)
    .quadraticCurveTo(0, -107.2, 21.6, -102)
    .moveTo(-20.8, -105.8)
    .quadraticCurveTo(0, -110.8, 20.6, -105.8)
    .stroke({ width: 0.8, color: gold, ...ROUND })
    .moveTo(-3.6, -102.6)
    .quadraticCurveTo(-4.6, -107.6, 0.4, -113)
    .quadraticCurveTo(0.8, -109, 3.8, -107.6)
    .quadraticCurveTo(4.6, -103.4, 0, -101.4)
    .quadraticCurveTo(-2.6, -101.4, -3.6, -102.6)
    .closePath()
    .fill(gold)
    .stroke(trim)
    .moveTo(-1.4, -103.4)
    .quadraticCurveTo(-1.6, -106, 0.4, -108)
    .quadraticCurveTo(1.8, -105.4, 1.4, -103.6)
    .quadraticCurveTo(0, -102.4, -1.4, -103.4)
    .fill(0xe8354e);

  const hips = [hinge(legs[0], -6, -23), hinge(legs[1], 6, -23)] as const;
  const shoulder = hinge(arm, -9, -47);
  const holding = hinge(staffArm, 9, -47);
  const held = hinge(staff, HAND.x, HAND.y);
  const sideLocks = SIDES.map((s, i) => hinge(locks[i], s * 320 * HEAD.x, HEAD.top + 330 * HEAD.y));
  const cloak = hinge(cape, 0, -52);
  // The bell hangs from the tip, and goes along with the cone.
  const tip = { x: 31.6 * HAT.scale, y: -124.4 * HAT.scale + HAT.y };
  const ringing = hinge(bell, tip.x, tip.y);
  const peak = hinge(new Container({ children: [cone, ringing] }), 0, -99 * HAT.scale + HAT.y);
  return new SwayBody({
    layers: [cloak, back, ...hips, g, shoulder, holding, mantle, held, h, ...sideLocks, peak, hat],
    loose: [
      { view: cloak, reach: 0.3, side: 0, bends: true },
      ...sideLocks.map((view, i) => ({ view, reach: 0.17, side: SIDES[i], phase: 1 + i * 0.7 })),
      { view: peak, reach: 0.16, side: 0, bends: true, phase: 2 },
      { view: ringing, reach: 0.8, side: 0, phase: 3 },
    ],
    legs: hips,
    arm: shoulder,
    staff: held,
    staffArm: holding,
    step: { ms: 1200, stride: 0.34 }, // Two steps of her march.
  });
}
