/** Wisp's body: a ghost boy in an old school uniform, with a cape, a lantern and a paper seal on his cheek. */
import { Container, Graphics } from "pixi.js";

import { drawSeal, SoulBody, type Leg } from "./soulBody";

const SIDES = [-1, 1] as const;
/** Drawing units to pet units, for his head. */
const HEAD = { x: 0.078, y: 0.066, top: -113.4 };
const J = { join: "round", cap: "round" } as const;

export function drawWisp(skin: number): SoulBody {
  const faceLine = 0xa8705a;
  const hair = 0x4b3936;
  const hairDark = 0x30232a;
  const hairLight = 0x8a7068;
  const hairLine = 0x1b1216;
  const cloth = 0x343646;
  const light = 0x565a73;
  const dark = 0x20212c;
  const ink = 0x12121a;
  const red = 0xcf2f45;
  const gold = 0xecbd55;
  const goldLine = 0x8a6320;
  const white = 0xf7f8ff;
  const cl = { width: 1.4, color: ink, ...J };
  const tr = { width: 0.7, color: goldLine, ...J };
  const back = new Graphics();
  const hb = new Graphics();
  const g = new Graphics();
  const shoulders = new Graphics();
  const collar = new Graphics();
  const cord = new Graphics();
  const buttons = new Graphics();
  const h = new Graphics();
  for (const part of [h, hb]) onHead(part);

  // Ghosts never quite reach the ground: soft mist drifts around his ankles.
  for (const [x, y, rx, ry] of [
    [0, -3, 24, 6],
    [-14, -6, 10, 5],
    [12, -7, 11, 6],
  ])
    back.ellipse(x, y, rx, ry).fill({ color: 0x8fe9df, alpha: 0.32 });
  const legs = SIDES.map((s): Leg => {
    const thigh = new Graphics()
      .moveTo(s * -3.9, -9)
      .lineTo(s * 4, -9)
      .lineTo(s * 3.6, 3)
      .quadraticCurveTo(0, 5.4, s * -3.4, 3)
      .closePath()
      .fill(cloth)
      .stroke(cl)
      .moveTo(s * 1.4, -4)
      .lineTo(s * 1.2, 2)
      .stroke({ width: 0.9, color: light, ...J });
    const shin = new Graphics()
      .moveTo(s * -3.3, 0)
      .quadraticCurveTo(0, -2.6, s * 3.5, 0)
      .lineTo(s * 3.2, 9.5)
      .lineTo(s * -2.9, 9.5)
      .closePath()
      .fill(cloth)
      .stroke(cl)
      .rect(-3.1, -1.6, 6.3, 3)
      .fill(cloth)
      .moveTo(s * 1.2, 0)
      .lineTo(s, 8)
      .stroke({ width: 0.9, color: light, ...J })
      .rect(-2.6 + s * 0.2, 9.1, 5.2, 2.2)
      .fill(white)
      .stroke({ width: 0.8, color: ink })
      .moveTo(s * -3.2, 11.1)
      .lineTo(s * 3, 11.1)
      .bezierCurveTo(s * 6.4, 11.9, s * 7, 13.5, s * 6.6, 15.1)
      .lineTo(s * -3.4, 15.1)
      .closePath()
      .fill(0x4a2f27)
      .stroke({ width: 1.3, color: 0x1d110d, ...J })
      .moveTo(s, 12.3)
      .lineTo(s * 3.6, 13.1)
      .stroke({ width: 0.9, color: 0x9a6f5c, ...J });
    shin.position.set(0, 1.5);
    shin.position.y = 1.5;
    const hip = new Container({ children: [shin, thigh] });
    hip.position.set(s * 5.4, -17);
    return { hip, knee: shin };
  });

  const arm = new Graphics()
    .moveTo(-2.6, 23)
    .quadraticCurveTo(-4, 27, -1.6, 29)
    .quadraticCurveTo(1.6, 30, 3.2, 26.6)
    .lineTo(3, 23)
    .closePath()
    .fill(skin)
    .stroke({ width: 1.1, color: faceLine, ...J })
    .moveTo(0.4, 26.4)
    .lineTo(0, 28.8)
    .stroke({ width: 0.7, color: faceLine, ...J })
    .poly([-4.6, 20.6, 4.8, 20.6, 4.4, 23.8, -4.2, 23.8])
    .fill(white)
    .stroke({ width: 1, color: ink, ...J })
    .moveTo(-3, -2)
    .lineTo(4, -2)
    .lineTo(5.2, 21)
    .lineTo(-5, 21)
    .closePath()
    .fill(cloth)
    .stroke(cl)
    .moveTo(-4.8, 17.6)
    .lineTo(5, 17.6)
    .stroke({ width: 1.7, color: red })
    .moveTo(1.6, 3)
    .quadraticCurveTo(0, 8, 1.4, 13)
    .stroke({ width: 0.9, color: light, ...J })
    .circle(3.2, 14.8, 0.8)
    .fill(gold);
  arm.position.set(-9.5, -48);

  // The arm that holds the lantern.
  g.ellipse(33, -35, 3.4, 3)
    .fill(skin)
    .stroke({ width: 1.1, color: faceLine })
    .poly([26.6, -41.6, 31, -39.4, 28.4, -31.6, 23.8, -33.4])
    .fill(white)
    .stroke({ width: 1, color: ink, ...J })
    .moveTo(8, -50)
    .lineTo(18, -46.4)
    .lineTo(28, -41)
    .lineTo(24.8, -32)
    .lineTo(8, -39)
    .closePath()
    .fill(cloth)
    .stroke(cl)
    .moveTo(25, -42.4)
    .lineTo(21.8, -33.4)
    .stroke({ width: 1.7, color: red })
    .moveTo(12, -46)
    .quadraticCurveTo(17, -43, 21, -41.6)
    .stroke({ width: 0.9, color: light, ...J });

  // The jacket: gold buttons down the middle, and a red hem that opens at the front.
  const coat = () =>
    g
      .moveTo(-7.4, -53)
      .quadraticCurveTo(-11.4, -52, -11.4, -47)
      .quadraticCurveTo(-10.6, -41, -9.4, -37)
      .bezierCurveTo(-10.6, -31, -13.1, -26, -14.5, -21.5)
      .quadraticCurveTo(-7, -18.7, -1.4, -19.1)
      .lineTo(0, -27)
      .lineTo(1.4, -19.1)
      .quadraticCurveTo(7, -18.7, 14.5, -21.5)
      .bezierCurveTo(13.1, -26, 10.6, -31, 9.4, -37)
      .quadraticCurveTo(10.6, -41, 11.4, -47)
      .quadraticCurveTo(11.4, -52, 7.4, -53)
      .closePath();
  coat().fill(cloth);
  g.moveTo(-9, -37)
    .bezierCurveTo(-9.6, -31, -12, -27, -12.5, -22)
    .lineTo(-8.5, -20.5)
    .quadraticCurveTo(-8, -28, -7.4, -36.4)
    .closePath()
    .moveTo(9, -37)
    .bezierCurveTo(9.6, -31, 12, -27, 12.5, -22)
    .lineTo(8.5, -20.5)
    .quadraticCurveTo(8, -28, 7.4, -36.4)
    .closePath()
    .fill(dark)
    .moveTo(-13.7, -23)
    .quadraticCurveTo(-7, -20.4, -2.3, -20.7)
    .lineTo(-1.2, -29)
    .lineTo(1.2, -29)
    .lineTo(2.3, -20.7)
    .quadraticCurveTo(7, -20.4, 13.7, -23)
    .stroke({ width: 2, color: red, join: "miter" })
    .moveTo(0, -50)
    .lineTo(0, -30)
    .stroke({ width: 0.9, color: ink });
  coat().stroke(cl);
  g.moveTo(-8, -48)
    .quadraticCurveTo(-7, -44, -7.6, -41)
    .moveTo(6.4, -40)
    .quadraticCurveTo(6, -36, 7.4, -32)
    .stroke({ width: 0.9, color: light, ...J });

  for (const s of SIDES)
    shoulders
      .moveTo(s * 2, -55)
      .bezierCurveTo(s * 10, -56, s * 14, -52, s * 16, -46)
      .quadraticCurveTo(s * 11, -46, s * 8, -48.4)
      .quadraticCurveTo(s * 5, -50.6, s * 1, -51)
      .closePath()
      .fill(dark)
      .stroke(cl)
      .moveTo(s * 15.4, -46.5)
      .quadraticCurveTo(s * 11, -46.4, s * 8, -48.9)
      .quadraticCurveTo(s * 5, -51, s * 1, -51.4)
      .stroke({ width: 1.2, color: red, ...J });

  // A standing collar, with its white lining folded over and running down to the first button.
  collar
    .moveTo(-10.4, -58)
    .lineTo(10.4, -58)
    .lineTo(11.6, -49)
    .quadraticCurveTo(6, -45, 0, -43.4)
    .quadraticCurveTo(-6, -45, -11.6, -49)
    .closePath()
    .fill(dark)
    .stroke({ width: 1.2, color: ink, ...J })
    .moveTo(-7, -58)
    .lineTo(7, -58)
    .quadraticCurveTo(4, -51.6, 0, -51)
    .quadraticCurveTo(-4, -51.6, -7, -58)
    .closePath()
    .fill(0xd99a80);
  const wl = { width: 0.55, color: 0x5b4a5c, ...J };
  for (const s of SIDES)
    collar
      .moveTo(s * 9.4, -57.6)
      .quadraticCurveTo(s * 7, -51.4, s * 2.9, -49.6)
      .lineTo(s * 2.3, -43.2)
      .lineTo(0, -42.4)
      .lineTo(0, -52.4)
      .quadraticCurveTo(s * 4.6, -53, s * 6.6, -57.8)
      .closePath()
      .fill(white)
      .stroke({ width: 0.8, color: ink, ...J })
      .moveTo(s * 8, -57.4)
      .quadraticCurveTo(s * 5.8, -52.4, s * 1.5, -51)
      .lineTo(s * 1.2, -43.4)
      .stroke(wl);
  cord
    .moveTo(-11, -46.6)
    .quadraticCurveTo(0, -37.4, 11, -46.6)
    .stroke({ width: 1.4, color: gold, ...J })
    .circle(-11.2, -46.8, 1.6)
    .circle(11.2, -46.8, 1.6)
    .fill(gold)
    .stroke(tr);
  for (const y of [-41.6, -37.9, -34.2, -30.5])
    buttons
      .circle(0, y, 1.45)
      .fill(gold)
      .stroke(tr)
      .circle(-0.4, y - 0.4, 0.45)
      .fill(0xfff3c4);

  const lantern = new Graphics()
    .circle(5, 18, 19)
    .fill({ color: 0x7cecdc, alpha: 0.16 })
    .circle(5, 18, 14)
    .fill({ color: 0x7cecdc, alpha: 0.2 })
    .moveTo(-1, -1)
    .lineTo(5, 5)
    .stroke({ width: 1.3, color: ink, ...J })
    .moveTo(-1.4, 8)
    .bezierCurveTo(-5.4, 13, -5.4, 23, -1.4, 28)
    .lineTo(11.4, 28)
    .bezierCurveTo(15.4, 23, 15.4, 13, 11.4, 8)
    .closePath()
    .fill(0xffeec2)
    .stroke({ width: 1.3, color: 0x7c4f22, ...J });
  for (const y of [12, 16, 20, 24]) lantern.moveTo(-3.6, y).quadraticCurveTo(5, y + 2, 13.6, y);
  lantern.stroke({ width: 0.7, color: 0xb98a4c, alpha: 0.7 });
  lantern
    .moveTo(5, 10)
    .bezierCurveTo(6, 14, 11, 16, 10, 21)
    .bezierCurveTo(9.4, 25, 0.6, 25, 0, 21)
    .bezierCurveTo(-0.4, 18, 2.4, 17.6, 2.4, 14.6)
    .quadraticCurveTo(4.6, 13.4, 5, 10)
    .closePath()
    .fill(0x35c2b4)
    .moveTo(5, 16)
    .bezierCurveTo(8.4, 19, 7.6, 23, 5, 23)
    .bezierCurveTo(2.4, 23, 2, 19.6, 5, 16)
    .fill(0xd9fff8)
    .roundRect(-1.6, 5, 13.2, 3.6, 1.2)
    .roundRect(-1.6, 27.4, 13.2, 3.4, 1.2)
    .fill(red)
    .stroke({ width: 1.1, color: ink })
    .moveTo(5, 30.8)
    .lineTo(5, 35)
    .stroke({ width: 1.6, color: gold, ...J })
    .circle(5, 31.4, 1.2)
    .fill(gold);
  lantern.position.set(33, -34.5);

  // The head: messy hair behind it, and a fringe that falls between the eyes.
  const ol = { width: 18, color: hairLine, ...J };
  hb.poly([
    -300, 230, -395, 330, -350, 380, -425, 520, -365, 540, -400, 690, -335, 680, -320, 800, -240, 770, 240, 770, 325,
    795, 335, 680, 402, 680, 365, 540, 428, 510, 350, 380, 392, 320, 300, 230,
  ])
    .fill(hairDark)
    .stroke(ol);
  for (const s of SIDES)
    h.moveTo(s * 268, 560)
      .bezierCurveTo(s * 330, 520, s * 352, 590, s * 325, 660)
      .quadraticCurveTo(s * 300, 715, s * 255, 690)
      .closePath()
      .fill(skin)
      .stroke({ width: 16, color: faceLine, ...J })
      .moveTo(s * 312, 585)
      .quadraticCurveTo(s * 288, 610, s * 300, 655)
      .stroke({ width: 9, color: faceLine, ...J });
  h.moveTo(-275, 400)
    .bezierCurveTo(-288, 600, -266, 720, -190, 805)
    .bezierCurveTo(-120, 875, -50, 904, 0, 904)
    .bezierCurveTo(50, 904, 120, 875, 190, 805)
    .bezierCurveTo(266, 720, 288, 600, 275, 400)
    .lineTo(0, 150)
    .closePath()
    .fill(skin)
    .stroke({ width: 18, color: faceLine, ...J });
  const locks = [
    [-340, 330],
    [-372, 520],
    [-338, 722],
    [-312, 640],
    [-288, 742],
    [-266, 640],
    [-240, 676],
    [-222, 540],
    [-206, 405],
    [-176, 400],
    [-158, 520],
    [-150, 548],
    [-140, 480],
    [-124, 398],
    [-84, 392],
    [-80, 540],
    [-66, 640],
    [-42, 580],
    [-14, 668],
    [8, 585],
    [32, 650],
    [50, 572],
    [70, 622],
    [84, 520],
    [84, 392],
    [128, 398],
    [140, 470],
    [154, 540],
    [164, 470],
    [178, 400],
    [208, 405],
    [224, 540],
    [242, 668],
    [266, 630],
    [290, 738],
    [312, 640],
    [336, 718],
    [372, 520],
    [340, 330],
  ];
  const fringe = () => {
    h.moveTo(locks[0][0], locks[0][1]);
    for (const p of locks.slice(1)) h.lineTo(p[0], p[1]);
    return h.bezierCurveTo(250, 70, -250, 70, -340, 330).closePath();
  };
  h.poly([-262, 380, 262, 380, 256, 470, 0, 440, -256, 470]).fill({ color: 0xc98a72, alpha: 0.75 });
  fringe().fill(hair);
  h.poly([-336, 330, 336, 330, 344, 440, 200, 415, 0, 405, -200, 415, -344, 440]).fill({
    color: hairDark,
    alpha: 0.75,
  });
  for (const [x, y] of [
    [-306, 520],
    [-258, 505],
    [-34, 480],
    [30, 470],
    [262, 505],
    [312, 525],
  ])
    h.poly([x - 9, y, x, y - 46, x + 9, y, x + 3, y + 62]).fill({ color: hairLight, alpha: 0.85 });
  h.moveTo(-312, 640)
    .lineTo(-300, 480)
    .moveTo(-266, 640)
    .lineTo(-262, 540)
    .moveTo(-42, 580)
    .lineTo(-46, 430)
    .moveTo(8, 585)
    .lineTo(4, 430)
    .moveTo(50, 572)
    .lineTo(48, 440)
    .moveTo(266, 630)
    .lineTo(260, 540)
    .moveTo(312, 640)
    .lineTo(302, 480)
    .stroke({ width: 8, color: hairLine, ...J });
  fringe().stroke(ol);

  return new SoulBody({
    back: new Container({ children: [back, hb] }),
    legs,
    arm,
    front: new Container({ children: [g, shoulders, collar, cord, buttons, h] }),
    lantern,
    seal: drawCheekSeal(faceLine),
    mantle: [shoulders, cord],
  });
}

function onHead(view: Container): void {
  view.scale.set(HEAD.x, HEAD.y);
  view.y = HEAD.top;
}

/** The seal, stuck to his cheek: it follows the curve of the face and ends where the face does. */
function drawCheekSeal(faceLine: number): Container {
  const paper = drawSeal({ width: 0.55, color: 0xc7a996 });
  paper.position.set(14.4, -61.7);
  paper.rotation = 0;
  paper.skew.set(0.02, 0.17);
  paper.scale.set(0.98, 1);
  const face = new Graphics()
    .moveTo(-275, 400)
    .bezierCurveTo(-288, 600, -266, 720, -190, 805)
    .bezierCurveTo(-120, 875, -50, 904, 0, 904)
    .bezierCurveTo(50, 904, 120, 875, 190, 805)
    .bezierCurveTo(266, 720, 288, 600, 275, 400)
    .closePath()
    .fill(0xffffff);
  const edge = new Graphics()
    .moveTo(60, 893)
    .bezierCurveTo(110, 880, 150, 846, 190, 805)
    .bezierCurveTo(225, 765, 246, 730, 258, 690)
    .stroke({ width: 18, color: faceLine, ...J });
  for (const part of [face, edge]) onHead(part);
  paper.mask = face;
  const seal = new Container({ children: [paper, face, edge] });
  seal.zIndex = 1; // Over the face, so the rosy cheeks stay under the paper.
  return seal;
}
