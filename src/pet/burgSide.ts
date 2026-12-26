/** Burg from the side, arms folded: how he stands when he isn't talking to you. Faces right. */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { GEAR, pen } from "./burgArt";

/** Where his eye goes: ahead, back at you, or wide open on something that smells good. */
export type SideLook = "away" | "back" | "tempted";

const MIDDLE = -42;
const WIDE = 36;
const TALL = 33;

export class BurgSide extends Container {
  private readonly eye = new Graphics();
  private look: SideLook | null = null;

  constructor() {
    super();
    this.addChild(drawBody(), drawHead(), this.eye, drawCollar(), drawArm());
    this.eye.position.set(13.5, -84);
    this.show("away");
  }

  show(look: SideLook): void {
    if (look === this.look) return;
    this.look = look;
    const tempted = look === "tempted";
    const size = tempted ? 6 : 5.2;
    const g = this.eye
      .clear()
      .ellipse(0, 0, size * 0.86, size)
      .fill(0xffffff)
      .stroke(pen(1.8))
      .circle(look === "back" ? -1.4 : 1.3, tempted ? 0.6 : 0.8, 3.2)
      .fill(0x17131c);
    if (tempted) g.moveTo(-5, -9.6).quadraticCurveTo(0, -12.4, 5, -10).stroke(pen(2.4));
    else
      g.poly([-6, -6.6, 5.4, -6.6, 5.4, -0.6, -5.4, -3.4])
        .fill(GEAR.red)
        .moveTo(-6, -3.8)
        .lineTo(5.6, -0.4)
        .stroke(pen(2.6));
  }
}

function drawBody(): Graphics {
  const g = new Graphics();
  const foot = (x: number): void => {
    g.roundRect(x - 10, -20, 19, 14, 4)
      .fill(GEAR.pants)
      .stroke(pen())
      .roundRect(x - 10, -9, 26, 9, 4.5)
      .fill(GEAR.grey)
      .stroke(pen());
  };
  foot(7);
  // The label on his side, now at his back.
  g.poly([-30, -22, -44, -17, -41, -9, -28, -14])
    .fill(0xfffaf0)
    .stroke(pen(2.2))
    .moveTo(-34, -16.5)
    .lineTo(-39, -14.5)
    .stroke(pen(1.8, GEAR.red));
  g.ellipse(0, MIDDLE, WIDE, TALL)
    .fill(GEAR.grey)
    .stroke(pen())
    .ellipse(21, -36, 11, 18)
    .fill({ color: GEAR.greyLight, alpha: 0.75 });
  const seat = Array.from({ length: 21 }, (_, i) => {
    const a = 0.42 + ((Math.PI - 0.84) * i) / 20;
    return [Math.cos(a) * WIDE, MIDDLE + Math.sin(a) * TALL];
  }).flat();
  g.poly(seat).fill(GEAR.pants).stroke(pen());
  for (const [width, color] of [
    [11, GEAR.line],
    [6, GEAR.belt],
  ])
    g.moveTo(-32, -27).quadraticCurveTo(0, -21, 32, -27).stroke({ width, color });
  g.roundRect(27, -31, 8, 10, 2.5).fill(GEAR.brass).stroke(pen(2.2));
  foot(-6);
  // The jacket covers his back and his side, and opens at the front.
  g.moveTo(9, -74)
    .bezierCurveTo(-22, -80, -38, -60, -36.5, -40)
    .quadraticCurveTo(-36, -33, -33, -28)
    .quadraticCurveTo(-8, -23, 13, -26)
    .quadraticCurveTo(21, -48, 9, -74)
    .closePath()
    .fill(GEAR.leather)
    .stroke(pen())
    .moveTo(-31, -34)
    .quadraticCurveTo(-8, -29, 13, -32)
    .stroke(pen(1.8, GEAR.leatherDark));
  return g
    .roundRect(-9.5, -34, 7, 9, 2.5)
    .fill(GEAR.grip)
    .stroke(pen(2))
    .poly([-12, -27, 0, -27, -2, -13, -10, -13])
    .fill(GEAR.leatherDark)
    .stroke(pen(2.2));
}

/** The helmet in profile. Drawn bigger, like the front one, and shrunk to its size. */
function drawHead(): Graphics {
  const g = new Graphics();
  g.position.set(2, -71);
  g.scale.set(0.72);
  return g
    .moveTo(-31, -5)
    .bezierCurveTo(-32, -29, -18, -43, 0, -43)
    .bezierCurveTo(19, -43, 32, -28, 32, -6)
    .quadraticCurveTo(32, 2, 25, 2)
    .lineTo(-25, 2)
    .quadraticCurveTo(-31, 2, -31, -5)
    .closePath()
    .fill(GEAR.red)
    .stroke(pen())
    .ellipse(-10, -34, 6, 3.4)
    .fill({ color: 0xffffff, alpha: 0.35 })
    .moveTo(-30, -1)
    .quadraticCurveTo(0, 1.5, 31, -1)
    .stroke(pen(4, GEAR.redShade))
    .moveTo(26, -3)
    .lineTo(10, -4.5)
    .quadraticCurveTo(4, -5, 4, -10)
    .bezierCurveTo(4, -22, 6, -32, 12, -40)
    .stroke(pen(2, GEAR.seam))
    .circle(-8, -12, 3)
    .fill(GEAR.redShade);
}

const drawCollar = (): Graphics =>
  new Graphics().poly([-16, -72, 16, -71, 21, -60, 10, -58, -14, -62]).fill(GEAR.leatherDark).stroke(pen(2.4));

/** An arm folded across his belly: the sleeve, a bit of wrist and the glove. */
function drawArm(): Container {
  const limb = (from: Point, bend: Point, to: Point, width: number, color: number): Graphics => {
    const g = new Graphics();
    for (const [w, c] of [
      [width + 6, GEAR.line],
      [width, color],
    ])
      g.moveTo(from.x, from.y).quadraticCurveTo(bend.x, bend.y, to.x, to.y).stroke(pen(w, c));
    return g;
  };
  const hand = new Graphics()
    .moveTo(-5, -6)
    .lineTo(3, -7)
    .quadraticCurveTo(11, -6.5, 11, 0)
    .quadraticCurveTo(11, 6.5, 3, 7)
    .lineTo(-5, 6)
    .closePath()
    .fill(GEAR.glove)
    .stroke(pen(2.6))
    .moveTo(-2, -4.5)
    .lineTo(-2, 4.5)
    .stroke(pen(1.6, GEAR.gloveDark))
    .moveTo(6, -2)
    .lineTo(9, -2)
    .moveTo(6, 2)
    .lineTo(9, 2)
    .stroke(pen(1.4, GEAR.gloveDark));
  hand.position.set(24, -43);
  hand.rotation = -0.3;
  return new Container({
    children: [
      limb({ x: 4, y: -40 }, { x: 12, y: -37 }, { x: 20, y: -41 }, 8, GEAR.skin),
      hand,
      limb({ x: -9, y: -57 }, { x: -7, y: -44 }, { x: 3, y: -41 }, 14, GEAR.leather),
      new Graphics().moveTo(7, -47.5).quadraticCurveTo(10.5, -41, 7.5, -34.5).stroke(pen(1.8, GEAR.leatherDark)),
    ],
  });
}
