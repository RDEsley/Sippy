/** Gloop's body: a clear dome of jelly with a darker core and two wet shines, in flat colors and no outline. */
import { Container, Graphics } from "pixi.js";

const JELLY = 0xc9e8f4;
const CORE = 0xa7c8ec;
const SHINE = 0xf9fdff;
/** Drawing units to pet units. */
const SCALE = 0.16;

export function drawSlime(): Container {
  const jelly = new Graphics()
    .moveTo(-3, 300)
    .bezierCurveTo(-3, 140, 120, -6, 330, -6)
    .bezierCurveTo(500, -6, 612, 150, 612, 300)
    .bezierCurveTo(612, 400, 480, 452, 303, 452)
    .bezierCurveTo(110, 452, -3, 400, -3, 300)
    .closePath()
    .fill(JELLY);
  const core = new Graphics()
    .moveTo(140, 205)
    .bezierCurveTo(145, 140, 240, 78, 340, 78)
    .bezierCurveTo(420, 78, 520, 120, 520, 180)
    .bezierCurveTo(520, 240, 500, 275, 470, 292)
    .bezierCurveTo(455, 305, 499, 330, 499, 370)
    .bezierCurveTo(499, 420, 380, 433, 290, 433)
    .bezierCurveTo(160, 433, 58, 390, 58, 335)
    .bezierCurveTo(58, 295, 95, 275, 145, 280)
    .bezierCurveTo(200, 290, 235, 295, 260, 291)
    .bezierCurveTo(275, 285, 140, 270, 140, 205)
    .closePath()
    .fill(CORE)
    .ellipse(419, 156, 22, 12)
    .fill(JELLY);
  const drawing = new Container({
    children: [jelly, core, shine(193, 72, 122, 44, -0.42), shine(58, 177, 22, 42, 0.36)],
  });
  drawing.pivot.set(303, 452);
  drawing.scale.set(SCALE);
  return new Container({ children: [drawing] });
}

function shine(x: number, y: number, rx: number, ry: number, angle: number): Graphics {
  const g = new Graphics().ellipse(0, 0, rx, ry).fill(SHINE);
  g.position.set(x, y);
  g.rotation = angle;
  return g;
}
