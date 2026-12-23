/** Gloop's mask, for its person shape: a white shell with dark curls, a red dot and a fanged smile. */
import { Container, Graphics } from "pixi.js";

const SHELL = 0xfbfbfd;
const SHADE = 0xdfe3ee;
const EDGE = 0x8f97ad;
const CARVED = 0x1f2028;
const DOT = 0xc3273a;

export function drawMask(): Container {
  const g = new Graphics();
  const line = (width: number) => ({ width, color: CARVED, cap: "round", join: "round" }) as const;
  const shell = () =>
    g
      .moveTo(0, -27.5)
      .bezierCurveTo(15, -27.5, 26, -10, 26, 4)
      .bezierCurveTo(26, 18, 14, 27, 0, 27)
      .bezierCurveTo(-14, 27, -26, 18, -26, 4)
      .bezierCurveTo(-26, -10, -15, -27.5, 0, -27.5)
      .closePath();
  shell().fill(SHELL);
  // A soft shade along the bottom, so it reads as a shell and not as a face.
  g.moveTo(-25.4, 8)
    .bezierCurveTo(-23, 20, -12, 27, 0, 27)
    .bezierCurveTo(12, 27, 23, 20, 25.4, 8)
    .bezierCurveTo(20, 18.6, 10, 23, 0, 23)
    .bezierCurveTo(-10, 23, -20, 18.6, -25.4, 8)
    .closePath()
    .fill(SHADE);
  for (const s of [-1, 1] as const) {
    // The long curl over each eye
    g.moveTo(s * 5.6, -21.6)
      .bezierCurveTo(s * 10, -23, s * 14.6, -17.4, s * 13.4, -12.6)
      .bezierCurveTo(s * 12.4, -8.4, s * 7, -7.2, s * 8, -3.6)
      .bezierCurveTo(s * 8.8, -1, s * 12, -2.6, s * 12.6, -0.6)
      .stroke(line(2.1))
      .moveTo(s * 12.6, -0.6)
      .quadraticCurveTo(s * 10.4, 0.4, s * 7, 0.8)
      .stroke(line(1.4))
      // the small one at the temple
      .moveTo(s * 19.4, -6)
      .bezierCurveTo(s * 23.6, -7.4, s * 22.6, -1.6, s * 20.4, 0.2)
      .quadraticCurveTo(s * 19, 1.4, s * 16.8, 1.2)
      .stroke(line(1.7))
      // and a fang
      .moveTo(s * 13.4, 7)
      .quadraticCurveTo(s * 13.4, 13, s * 9.4, 16.4)
      .stroke(line(1.6));
  }
  g.moveTo(-24.6, 10)
    .bezierCurveTo(-20, 15, -17.4, 7, -12.4, 5.6)
    .bezierCurveTo(-7, 4.4, -5, 7, 0, 5.4)
    .bezierCurveTo(5, 7, 7, 4.4, 12.4, 5.6)
    .bezierCurveTo(17.4, 7, 20, 15, 24.6, 10)
    .stroke(line(2.5))
    .circle(0, -2, 1.9)
    .fill(DOT);
  shell().stroke({ width: 1.2, color: EDGE, join: "round" });
  return new Container({ children: [g] });
}
