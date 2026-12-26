/** Xaks's head seen from the side, for when he walks. Drawn as if he always looked to the right. */
import { Container, Graphics } from "pixi.js";

import { hinge } from "./swayBody";
import { line, trace, XAKS } from "./xaksLook";

const { skin, skinLine, hair, hairDeep, hairLine } = XAKS;
const SHINE = 0xec6257;

/** Forehead, nose, lips, chin and jaw. His mouth is cut out along it. */
export const SIDE_SKULL =
  "M14,-98 C17.4,-92 18.2,-86 17.4,-80.4 Q17.2,-77 18.4,-74.6 L21,-71 Q21,-69.4 18.4,-69.2 Q17,-67.4 17.8,-65.8 Q18.2,-64.6 17,-63.4 Q18,-61.6 16.8,-59 Q15,-54.6 10,-54 Q4,-53.6 -1,-57 Q-7,-61 -9,-68 L-12,-92 L0,-104 Z";

function drawSkull(): Graphics {
  const g = trace(new Graphics(), SIDE_SKULL, skin, line(skinLine));
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    const y = -55.8 - 5 * t * t;
    trace(g, `M${14 - t * 15},${y} l-0.4,-1.3`, undefined, line(0x7a2f2a, 0.5, 0.65));
    if (i < 7) trace(g, `M${13 - t * 15},${y - 2.3} l-0.4,-1.1`, undefined, line(0x7a2f2a, 0.45, 0.5));
  }
  return g;
}

/** The three scars: only from his left. */
function drawScars(): Graphics {
  const g = new Graphics();
  for (const [x, y, long] of [
    [7.4, -88, 21],
    [10.6, -89, 23],
    [13.8, -87.6, 20],
  ])
    trace(
      g,
      `M${x},${y} q-0.6,${long * 0.45} -2.4,${long} q3,${-long * 0.5} 2.4,${-long} Z`,
      0xd9685a,
      line(0x8a3a30, 0.5),
    );
  return g;
}

function drawBackHair(): Graphics {
  return trace(
    new Graphics(),
    "M4,-104 C-16,-110 -30,-96 -29,-78 L-34,-65 L-28.6,-67 L-32,-55 L-25,-59 L-24,-49.5 L-18,-56 L-13,-48.5 L-8,-56 L2,-58 Z",
    hairDeep,
    line(hairLine),
  );
}

/** The far side of his fringe, past his forehead. */
const drawFarLock = (): Graphics =>
  trace(
    new Graphics(),
    "M10,-107 C22,-107 27,-98 25,-88 Q24.4,-82 21,-78 Q21.4,-86 17,-93 Z",
    0x9d1a28,
    line(hairLine),
  );

/** Parted like from the front: one side falls over his ear, the rest goes back. */
function drawHair(): Graphics {
  const g = trace(
    new Graphics(),
    "M6,-107 C-14,-113 -31,-100 -30.6,-80 Q-31,-74 -35,-70 Q-31,-70.6 -29.4,-72.4 Q-29,-64 -32,-59 Q-26.4,-61.6 -24.4,-68 Q-24,-61 -26,-55.4 Q-19.6,-59.4 -18,-67 Q-17,-61 -18.4,-54 Q-11.6,-58 -9.4,-66 L-3,-72 L8,-96 Z",
    hair,
    line(hairLine, 1.4),
  );
  trace(g, "M2,-106 C-16,-105 -23,-92 -22.6,-74 M4,-103 C-10,-101 -16,-90 -15.4,-72", undefined, line(hairLine, 0.8));
  trace(g, "M-10,-104.6 Q-18,-100.6 -21.6,-93.6 M-5,-99.6 Q-11,-95.4 -13.2,-89", undefined, line(SHINE));
  trace(
    g,
    "M8,-108.4 C17,-109 21.6,-102 19,-95 C13,-95.6 8,-91.6 5.6,-85 C3.6,-79 4.6,-70 1.8,-63 Q0.4,-59 -3,-56.4 Q-1.6,-62 -3,-66 Q-5,-60.6 -9.8,-57 Q-7,-64 -8.6,-71 C-9.4,-86 -6,-101 8,-108.4 Z",
    hair,
    line(hairLine, 1.4),
  );
  trace(g, "M12,-104 C2,-101 -3,-90 -3,-72 M15,-101 C6,-99 1,-90 0.6,-78", undefined, line(hairLine, 0.8));
  return trace(g, "M4,-101 Q-1.4,-95.6 -3.4,-88", undefined, line(SHINE));
}

/** Everything but the face, which XaksFace draws. */
export class SideHead {
  readonly back = hinge(drawBackHair(), 0, -84);
  readonly front = new Container();
  private readonly scars = drawScars();
  private readonly hair = drawHair();

  constructor() {
    // His locks swing from the top of his head.
    this.hair.pivot.y = this.hair.y = -98;
    this.front.addChild(drawFarLock(), drawSkull(), this.scars, this.hair);
  }

  /** Which way he looks (-1 or 1), and how far his hair swings. */
  pose(heading: number, sway: number): void {
    this.back.scale.x = Math.abs(this.back.scale.x) * heading;
    this.front.scale.x = heading;
    this.scars.visible = heading < 0;
    this.hair.skew.x = sway * heading;
  }

  set shown(on: boolean) {
    this.back.renderable = this.front.renderable = on;
  }
}
