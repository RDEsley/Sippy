/** Lumi's body: an elf mage with silver twin tails, a white caped outfit and a staff. */
import { Container, Graphics } from "pixi.js";

import { hinge, SwayBody } from "./swayBody";

/** The tip of her staff, for spells, and the hand that holds it. */
export const WAND = { x: 48.6, y: -107 };
const HAND = { x: 34.5, y: -33.5 };

const SIDES = [-1, 1] as const;
/** Drawing units to pet units, for her head, her tails and her body. */
const HEAD = { x: 0.0827, y: 0.066, top: -113.4 };
const TAIL = { x: 0.0742, y: 0.07 };
const BODY = { x: 1.208, y: 0.93 };

export function drawLumi(skin: number): SwayBody {
  const hair = 0xebe9f5;
  const hairShade = 0xc4c1dc;
  const hairLine = 0x77749a;
  const faceLine = 0xb57f74;
  const earShade = 0xd9aea2;
  const cloth = 0xfdfdff;
  const clothShade = 0xcfcde2;
  const gold = 0xe0b45c;
  const goldLine = 0x9a7434;
  const legs = [new Graphics(), new Graphics()] as const;
  const g = new Graphics();
  const arm = new Graphics();
  const staffArm = new Graphics();
  const capelet = new Graphics();
  // Her head and hair are traced from a drawing: x from its middle, y from its top, scaled to size.
  const tails = [new Graphics(), new Graphics()] as const;
  const h = new Graphics();
  const locks = [new Graphics(), new Graphics()] as const;
  const earrings = [new Graphics(), new Graphics()] as const;
  for (const part of [...tails, h, ...locks, ...earrings]) {
    part.scale.set(HEAD.x, HEAD.y);
    part.y = HEAD.top;
  }
  for (const tail of tails) tail.scale.set(TAIL.x, TAIL.y);
  const outline = { width: 19, color: hairLine, join: "round", cap: "round" } as const;
  const strand = { width: 9, color: hairLine, alpha: 0.75, cap: "round" } as const;

  // Twin tails: a loop above each tie, then long full hair falling behind her.
  for (const s of SIDES) {
    tails[s < 0 ? 0 : 1]
      .moveTo(s * 205, 95)
      .bezierCurveTo(s * 235, 25, s * 290, 0, s * 325, 18)
      .bezierCurveTo(s * 375, 45, s * 440, 170, s * 465, 310)
      .bezierCurveTo(s * 495, 470, s * 488, 640, s * 500, 750)
      .bezierCurveTo(s * 540, 900, s * 550, 1010, s * 485, 1150)
      .quadraticCurveTo(s * 445, 1270, s * 455, 1370)
      .quadraticCurveTo(s * 395, 1345, s * 370, 1290)
      .quadraticCurveTo(s * 355, 1360, s * 305, 1410)
      .bezierCurveTo(s * 215, 1370, s * 150, 1220, s * 190, 1040)
      .bezierCurveTo(s * 215, 900, s * 270, 700, s * 280, 300)
      .closePath()
      .fill(hair)
      // In the shade right below her head, thinning out into the lit hair over her shoulders.
      .moveTo(s * 280, 300)
      .bezierCurveTo(s * 385, 420, s * 392, 600, s * 372, 740)
      .bezierCurveTo(s * 350, 880, s * 290, 960, s * 262, 1190)
      .bezierCurveTo(s * 262, 1020, s * 300, 900, s * 312, 790)
      .bezierCurveTo(s * 270, 900, s * 215, 1000, s * 196, 1220)
      .bezierCurveTo(s * 172, 1150, s * 180, 1080, s * 190, 1040)
      .bezierCurveTo(s * 215, 900, s * 270, 700, s * 280, 300)
      .fill(hairShade)
      // The shaded edge outside.
      .moveTo(s * 502, 860)
      .bezierCurveTo(s * 500, 1010, s * 470, 1130, s * 440, 1330)
      .bezierCurveTo(s * 460, 1180, s * 535, 1080, s * 502, 860)
      .fill(hairShade)
      // The silhouette again, over the shading.
      .moveTo(s * 205, 95)
      .bezierCurveTo(s * 235, 25, s * 290, 0, s * 325, 18)
      .bezierCurveTo(s * 375, 45, s * 440, 170, s * 465, 310)
      .bezierCurveTo(s * 495, 470, s * 488, 640, s * 500, 750)
      .bezierCurveTo(s * 540, 900, s * 550, 1010, s * 485, 1150)
      .quadraticCurveTo(s * 445, 1270, s * 455, 1370)
      .quadraticCurveTo(s * 395, 1345, s * 370, 1290)
      .quadraticCurveTo(s * 355, 1360, s * 305, 1410)
      .bezierCurveTo(s * 215, 1370, s * 150, 1220, s * 190, 1040)
      .bezierCurveTo(s * 215, 900, s * 270, 700, s * 280, 300)
      .stroke(outline)
      // Strands gathered at the tie, and long ones all the way down.
      .moveTo(s * 215, 92)
      .quadraticCurveTo(s * 290, 45, s * 350, 72)
      .moveTo(s * 222, 104)
      .bezierCurveTo(s * 330, 85, s * 410, 200, s * 440, 430)
      .moveTo(s * 445, 660)
      .bezierCurveTo(s * 450, 850, s * 425, 1050, s * 370, 1290)
      .moveTo(s * 392, 700)
      .bezierCurveTo(s * 385, 900, s * 300, 1050, s * 300, 1330)
      .moveTo(s * 318, 800)
      .bezierCurveTo(s * 280, 930, s * 215, 1050, s * 238, 1270)
      .moveTo(s * 492, 760)
      .bezierCurveTo(s * 510, 930, s * 480, 1050, s * 450, 1180)
      .stroke(strand)
      .poly([s * 408, 150, s * 425, 215, s * 418, 225, s * 432, 285, s * 408, 235, s * 404, 250, s * 396, 190])
      .fill({ color: 0xffffff, alpha: 0.9 });
  }

  const boot = 0x8d6c52;
  const bootLine = 0x55402f;
  const tights = 0x3a394b;
  const seam = { width: 1.3, color: hairLine, join: "round", cap: "round" } as const;
  const trim = { width: 1, color: goldLine, join: "round", cap: "round" } as const;
  // Drawn a little taller than she is, then squashed to size.
  for (const part of [...legs, g, arm, staffArm, capelet]) part.scale.set(BODY.x, BODY.y);
  for (const s of SIDES) {
    // Tights, and tall boots with folded cuffs.
    legs[s < 0 ? 0 : 1]
      .moveTo(s * 1.6, -26)
      .lineTo(s * 9.6, -26)
      .bezierCurveTo(s * 9.4, -20, s * 8.2, -16, s * 8, -11)
      .lineTo(s * 2.8, -11)
      .bezierCurveTo(s * 2.6, -17, s * 1.6, -20, s * 1.6, -26)
      .fill(tights)
      .moveTo(s * 2.4, -12.5)
      .lineTo(s * 8.8, -12.5)
      .lineTo(s * 8.4, -6)
      .bezierCurveTo(s * 10.8, -4, s * 11.2, -2, s * 10.8, -0.6)
      .lineTo(s * 2, -0.6)
      .bezierCurveTo(s * 1.8, -3, s * 2.8, -6, s * 2.6, -12.5)
      .closePath()
      .fill(boot)
      .stroke({ width: 1.3, color: bootLine, join: "round" })
      .roundRect(s * 5.6 - 4.1, -14.6, 8.2, 3.6, 1.4)
      .fill(0xa07e62)
      .stroke({ width: 1.2, color: bootLine })
      .moveTo(s * 2.8, -7.4)
      .lineTo(s * 8.4, -7.4)
      .stroke({ width: 1.1, color: bootLine })
      .ellipse(s * 7.8, -3, 1.3, 0.9)
      .fill({ color: 0xffffff, alpha: 0.35 });
  }
  // Skirt: narrow waist, flared hem with a double gold band
  g.moveTo(-7.4, -42)
    .lineTo(7.4, -42)
    .bezierCurveTo(9.5, -34, 13.5, -28, 16, -22.5)
    .quadraticCurveTo(0, -18.5, -16, -22.5)
    .bezierCurveTo(-13.5, -28, -9.5, -34, -7.4, -42)
    .closePath()
    .fill(cloth)
    .moveTo(-6, -40)
    .quadraticCurveTo(-7, -31, -11.5, -25)
    .quadraticCurveTo(-10, -33, -6, -40)
    .moveTo(6, -40)
    .quadraticCurveTo(6, -30, 10.5, -24.5)
    .quadraticCurveTo(9.5, -33, 6, -40)
    .moveTo(3.2, -34)
    .quadraticCurveTo(3, -28, 1, -25)
    .quadraticCurveTo(1.6, -30, 3.2, -34)
    .fill(clothShade)
    .moveTo(-14.7, -25.4)
    .quadraticCurveTo(0, -21.6, 14.7, -25.4)
    .lineTo(16, -22.5)
    .quadraticCurveTo(0, -18.5, -16, -22.5)
    .closePath()
    .fill(gold)
    .moveTo(-15.3, -24)
    .quadraticCurveTo(0, -20.2, 15.3, -24)
    .stroke({ ...trim, width: 0.7 })
    .moveTo(-7.4, -42)
    .lineTo(7.4, -42)
    .bezierCurveTo(9.5, -34, 13.5, -28, 16, -22.5)
    .quadraticCurveTo(0, -18.5, -16, -22.5)
    .bezierCurveTo(-13.5, -28, -9.5, -34, -7.4, -42)
    .closePath()
    .stroke(seam);
  // Striped top and belt.
  g.rect(-6, -56, 12, 15)
    .fill(cloth)
    .rect(-6, -52.6, 12, 2.2)
    .rect(-6, -48.4, 12, 2.2)
    .fill(tights)
    .rect(-7.4, -44.2, 14.8, 3)
    .fill(0x2e2d3c);
  // Resting arm: wide sleeve, broad gold cuff, little hand.
  arm
    .moveTo(-18.6, -29)
    .quadraticCurveTo(-21.6, -26, -20.4, -23.6)
    .quadraticCurveTo(-18.4, -22.2, -16.4, -24.4)
    .lineTo(-15.2, -29)
    .closePath()
    .fill(skin)
    .stroke({ width: 1.1, color: faceLine, join: "round" })
    .moveTo(-9, -51)
    .lineTo(-15.5, -42)
    .lineTo(-21, -31)
    .lineTo(-13.4, -28.6)
    .lineTo(-8.4, -42)
    .closePath()
    .fill(cloth)
    .stroke(seam)
    .moveTo(-19.6, -34.4)
    .lineTo(-21.4, -30)
    .lineTo(-13.4, -27.6)
    .lineTo(-12, -32)
    .closePath()
    .fill(gold)
    .stroke(trim)
    .moveTo(-20, -32.9)
    .lineTo(-12.6, -30.6)
    .stroke({ width: 0.9, color: 0xffffff });
  // The arm that holds the staff.
  staffArm
    .moveTo(9, -51)
    .lineTo(17, -46)
    .lineTo(27, -41.5)
    .lineTo(24.4, -33.6)
    .lineTo(8.4, -41)
    .closePath()
    .fill(cloth)
    .stroke(seam)
    .moveTo(23.4, -43.2)
    .lineTo(27.6, -41.4)
    .lineTo(24.8, -33)
    .lineTo(20.6, -34.8)
    .closePath()
    .fill(gold)
    .stroke(trim)
    .moveTo(24.8, -42.6)
    .lineTo(22, -34.2)
    .stroke({ width: 0.9, color: 0xffffff });
  // Capelet.
  for (const s of SIDES) {
    capelet
      .moveTo(s * 2.4, -57)
      .bezierCurveTo(s * 9, -57, s * 11.5, -54.5, s * 13.4, -50.5)
      .lineTo(s * 18.2, -40.6)
      .quadraticCurveTo(s * 11, -37.6, s * 5.2, -37.8)
      .closePath()
      .fill(cloth)
      .moveTo(s * 11.6, -52)
      .quadraticCurveTo(s * 13, -45, s * 12.4, -40)
      .lineTo(s * 15.4, -41)
      .quadraticCurveTo(s * 14.6, -47, s * 11.6, -52)
      .fill(clothShade)
      .moveTo(s * 16.9, -43.4)
      .quadraticCurveTo(s * 11, -40.9, s * 7.6, -41)
      .lineTo(s * 5.4, -56)
      .lineTo(s * 2.4, -57)
      .lineTo(s * 5.2, -37.8)
      .quadraticCurveTo(s * 11, -37.6, s * 18.2, -40.6)
      .closePath()
      .fill(gold)
      .stroke({ ...trim, width: 0.8 })
      .moveTo(s * 17.6, -42)
      .quadraticCurveTo(s * 11, -39.3, s * 6.4, -39.4)
      .lineTo(s * 3.9, -56.4)
      .stroke({ ...trim, width: 0.6 })
      .moveTo(s * 2.4, -57)
      .bezierCurveTo(s * 9, -57, s * 11.5, -54.5, s * 13.4, -50.5)
      .lineTo(s * 18.2, -40.6)
      .stroke(seam)
      .moveTo(s * 8.4, -55.8)
      .quadraticCurveTo(s * 11.8, -54, s * 13.4, -50.5)
      .lineTo(s * 14.6, -48)
      .stroke({ width: 1.8, color: gold, cap: "round" })
      .circle(s * 8.8, -55.8, 0.8)
      .circle(s * 14.6, -47.8, 0.8)
      .fill(0xd8344a)
      .stroke({ width: 0.35, color: 0x8c1d2c });
  }
  // High collar with gold trim and a red gem.
  capelet
    .roundRect(-6, -61, 12, 6, 1.6)
    .fill(cloth)
    .stroke(seam)
    .moveTo(-5.6, -55.6)
    .quadraticCurveTo(0, -54, 5.6, -55.6)
    .stroke({ width: 1.6, color: gold, cap: "round" })
    .circle(-2.4, -57.6, 0.75)
    .fill(0xd8344a)
    .stroke({ width: 0.35, color: 0x8c1d2c });
  // Staff, with a red gem in a gold ring, and the hand around it.
  const staff = new Graphics()
    .moveTo(27.8, -1)
    .lineTo(46.4, -96.7)
    .stroke({ width: 4, color: 0x5a3b28, cap: "round" })
    .moveTo(27.8, -1)
    .lineTo(46.4, -96.7)
    .stroke({ width: 1.4, color: 0x8a6045, cap: "round" })
    .roundRect(43, -99.5, 7.4, 4.8, 1.6)
    .fill(gold)
    .stroke(trim)
    .circle(WAND.x, WAND.y, 8.8)
    .stroke({ width: 3.1, color: gold })
    .circle(WAND.x, WAND.y, 8.8)
    .stroke({ width: 0.8, color: goldLine })
    .circle(WAND.x, WAND.y, 4.7)
    .fill(0xd8344a)
    .stroke({ width: 1.2, color: 0x8c1d2c })
    .circle(WAND.x - 1.4, WAND.y - 1.5, 1.5)
    .fill({ color: 0xffffff, alpha: 0.9 })
    .ellipse(HAND.x, HAND.y, 3.8, 3)
    .fill(skin)
    .stroke({ width: 1.1, color: faceLine });

  // Long elf ears, reaching out to the sides, with red drop earrings.
  for (const s of SIDES) {
    h.moveTo(s * 330, 478)
      .bezierCurveTo(s * 415, 470, s * 500, 455, s * 569, 434)
      .quadraticCurveTo(s * 597, 432, s * 585, 460)
      .bezierCurveTo(s * 542, 530, s * 500, 570, s * 457, 595)
      .quadraticCurveTo(s * 398, 650, s * 320, 668)
      .closePath()
      .fill(skin)
      .stroke({ width: 19, color: faceLine, join: "round" })
      // The hollow of the ear, and the fold along its top.
      .moveTo(s * 338, 535)
      .quadraticCurveTo(s * 398, 495, s * 449, 502)
      .bezierCurveTo(s * 415, 530, s * 415, 580, s * 338, 630)
      .closePath()
      .moveTo(s * 551, 464)
      .quadraticCurveTo(s * 508, 478, s * 471, 490)
      .quadraticCurveTo(s * 476, 540, s * 504, 510)
      .closePath()
      .fill(earShade)
      .moveTo(s * 347, 522)
      .quadraticCurveTo(s * 449, 492, s * 551, 462)
      .stroke({ width: 10, color: faceLine, alpha: 0.7, cap: "round" });
    earrings[s < 0 ? 0 : 1]
      .ellipse(s * 384, 668, 19, 20)
      .fill(gold)
      .moveTo(s * 384, 680)
      .quadraticCurveTo(s * 427, 745, s * 384, 782)
      .quadraticCurveTo(s * 341, 745, s * 384, 680)
      .fill(0xd8344a);
  }

  // Face: soft round cheeks narrowing to a small chin.
  h.moveTo(-275, 400)
    .bezierCurveTo(-288, 610, -262, 735, -185, 815)
    .bezierCurveTo(-120, 872, -50, 904, 0, 904)
    .bezierCurveTo(50, 904, 120, 872, 185, 815)
    .bezierCurveTo(262, 735, 288, 610, 275, 400)
    .lineTo(0, 150)
    .closePath()
    .fill(skin)
    .stroke({ width: 19, color: faceLine, join: "round" });

  // Silver hair parted in the middle: two curtains over the forehead, and long pointed locks beside the face.
  for (const s of SIDES) {
    const curtain = (): Graphics =>
      h
        .moveTo(0, 46)
        .bezierCurveTo(s * 60, 22, s * 160, 45, s * 235, 105)
        .bezierCurveTo(s * 345, 200, s * 385, 350, s * 372, 500)
        .bezierCurveTo(s * 368, 620, s * 325, 730, s * 257, 795)
        .lineTo(s * 268, 750)
        .quadraticCurveTo(s * 235, 790, s * 192, 805)
        .quadraticCurveTo(s * 232, 740, s * 248, 660)
        .quadraticCurveTo(s * 230, 700, s * 200, 725)
        .bezierCurveTo(s * 245, 640, s * 268, 570, s * 264, 495)
        .bezierCurveTo(s * 150, 475, s * 55, 370, 0, 225);
    curtain().closePath().fill(hair);
    // Shade under the curtain and down the inside of the lock.
    h.moveTo(s * 264, 495)
      .bezierCurveTo(s * 215, 480, s * 160, 445, s * 105, 375)
      .quadraticCurveTo(s * 180, 440, s * 262, 462)
      .closePath()
      .moveTo(s * 264, 495)
      .bezierCurveTo(s * 268, 570, s * 245, 640, s * 200, 725)
      .quadraticCurveTo(s * 285, 640, s * 292, 430)
      .closePath()
      .moveTo(s * 268, 750)
      .quadraticCurveTo(s * 335, 690, s * 345, 600)
      .quadraticCurveTo(s * 325, 740, s * 257, 795)
      .closePath()
      .fill(hairShade);
    curtain().stroke(outline);
    h.moveTo(s * 22, 118)
      .bezierCurveTo(s * 150, 105, s * 262, 270, s * 264, 495)
      .moveTo(s * 25, 64)
      .quadraticCurveTo(s * 130, 58, s * 215, 115)
      .moveTo(s * 36, 225)
      .bezierCurveTo(s * 70, 340, s * 150, 440, s * 262, 478)
      .stroke(strand)
      // Jagged shines on the crown.
      .poly([
        s * 222,
        218,
        s * 250,
        235,
        s * 262,
        222,
        s * 285,
        250,
        s * 312,
        292,
        s * 288,
        278,
        s * 282,
        290,
        s * 258,
        262,
        s * 250,
        285,
      ])
      .poly([s * 128, 225, s * 150, 245, s * 162, 232, s * 196, 285, s * 172, 272, s * 164, 280, s * 142, 262])
      .poly([s * 92, 238, s * 104, 246, s * 116, 274, s * 100, 262])
      .fill({ color: 0xffffff, alpha: 0.95 });
    // Gold ties hold the twin tails.
    h.roundRect(s * 226 - 30, 62, 60, 66, 22)
      .fill(gold)
      .stroke({ width: 15, color: goldLine });
  }

  // A thin lock falls in front of each shoulder.
  for (const s of SIDES) {
    locks[s < 0 ? 0 : 1]
      .moveTo(s * 345, 600)
      .bezierCurveTo(s * 345, 800, s * 320, 900, s * 300, 1000)
      .bezierCurveTo(s * 280, 1100, s * 285, 1170, s * 240, 1290)
      .bezierCurveTo(s * 195, 1200, s * 185, 1080, s * 205, 980)
      .bezierCurveTo(s * 225, 890, s * 235, 800, s * 215, 690)
      .closePath()
      .fill(hair)
      .stroke({ width: 19, color: hairLine, join: "round" })
      .moveTo(s * 285, 780)
      .bezierCurveTo(s * 275, 920, s * 225, 1000, s * 240, 1180)
      .stroke(strand);
  }

  // What hangs from her head, and from where.
  const hang = (part: Graphics, x: number, y: number, scale: { x: number; y: number } = HEAD): Container =>
    hinge(part, x * scale.x, HEAD.top + y * scale.y);
  const twinTails = SIDES.map((s, i) => hang(tails[i], s * 230, 95, TAIL));
  const sideLocks = SIDES.map((s, i) => hang(locks[i], s * 280, 640));
  const drops = SIDES.map((s, i) => hang(earrings[i], s * 384, 655));
  const hips = [hinge(legs[0], -6, -24), hinge(legs[1], 6, -24)] as const;
  const shoulder = hinge(arm, -10, -46);
  const holding = hinge(staffArm, 10, -45);
  const held = hinge(staff, HAND.x, HAND.y);
  return new SwayBody({
    layers: [...twinTails, ...hips, g, shoulder, holding, capelet, ...sideLocks, held, h, ...drops],
    loose: [
      ...twinTails.map((view, i) => ({ view, reach: 0.24, side: SIDES[i], phase: i * 0.6 })),
      ...sideLocks.map((view, i) => ({ view, reach: 0.13, side: SIDES[i], phase: 1 + i * 0.6 })),
      ...drops.map((view, i) => ({ view, reach: 0.5, side: 0 as const, phase: 2 + i })),
    ],
    legs: hips,
    arm: shoulder,
    staff: held,
    staffArm: holding,
    step: { ms: 1300, stride: 0.16 }, // She mostly floats along.
  });
}
