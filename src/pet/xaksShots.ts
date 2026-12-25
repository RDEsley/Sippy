/**
 * The scenes of Xaks's ultimate that are seen from up close, like in an anime:
 * two pairs of eyes, a black shape against a red sky, and a saber full of
 * lightning. Each one covers the whole screen for a second or two.
 */
import { Container, Graphics, Text } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp, randomBetween } from "../shared/math";
import type { PetHandle } from "./hobbies";
import { easeIn, easeOut, part, TAU, type Stage } from "./showKit";
import { drawStare } from "./xaksBeast";
import { Focus, HAKI, haze, Lightning, Portrait, Shadow } from "./xaksHaki";

export interface Shot {
  /** Goes on the top left corner of the stage, in front of everything. */
  view: Container;
  /** `t` goes from 0 to 1 over the scene. */
  update(t: number, deltaMs: number): void;
}

/** What's below the stage (the taskbar) is part of the picture too. */
const BELOW = 160;

/** An empty scene that never spills over to the next monitor. */
function screen({ width, height }: Stage, color: number): { view: Container; scene: Container } {
  const area = (): Graphics => new Graphics().rect(0, 0, width, height + BELOW);
  const mask = area().fill(0xffffff);
  const scene = new Container({ children: [area().fill(color)] });
  const view = new Container({ children: [mask, scene] });
  scene.mask = mask;
  return { view, scene };
}

/** Thin streaks that rush by. */
class Streaks {
  readonly view = new Container();
  private readonly lines: { g: Graphics; speed: number }[];

  constructor(
    private readonly wide: number,
    high: number,
    colors: readonly number[],
    count: number,
    size: number,
  ) {
    this.lines = Array.from({ length: count }, (_, i) => {
      const long = randomBetween(0.12, 0.5) * wide;
      const thick = randomBetween(1.5, 7) * size;
      const g = new Graphics()
        .poly([0, 0, long, -thick / 2, long * 1.06, 0, long, thick / 2])
        .fill({ color: colors[i % colors.length], alpha: randomBetween(0.25, 0.8) });
      g.position.set(randomBetween(-wide / 2, wide / 2), randomBetween(-high / 2, high / 2));
      this.view.addChild(g);
      return { g, speed: randomBetween(1.4, 3.8) * size };
    });
  }

  rush(deltaMs: number, way: 1 | -1): void {
    for (const { g, speed } of this.lines) {
      g.scale.x = way;
      g.x += way * speed * deltaMs;
      if (Math.abs(g.x) > this.wide * 0.8) g.x -= way * this.wide * 1.6;
    }
  }
}

/** Its eyes, and his. His are closed, until they aren't. */
export function stareDown(pet: PetHandle, stage: Stage): Shot {
  const { width: W, height: H, unit } = stage;
  const { view, scene } = screen(stage, HAKI.black);
  const tilt = Math.min(W * 0.12, H * 0.2);
  const angle = -Math.atan2(tilt, W);

  const panel = (color: number, streaks: Streaks): { inside: Container; shape: Graphics } => {
    const shape = new Graphics();
    const back = new Graphics().rect(-W, -H, W * 3, H * 3 + BELOW).fill(color);
    streaks.view.position.set(W / 2, H / 2);
    streaks.view.rotation = angle;
    const inside = new Container({ children: [back, streaks.view] });
    inside.mask = shape;
    scene.addChild(shape, inside);
    return { inside, shape };
  };
  const sea = new Streaks(W * 1.4, H, [0x2f6a94, 0x9ccbe0, 0x1d4668], 34, unit);
  const fire = new Streaks(W * 1.4, H, [HAKI.red, HAKI.bright, HAKI.deep], 34, unit);
  const above = panel(0x0c1a30, sea);
  const below = panel(0x2a0710, fire);

  const stare = drawStare();
  const size = Math.min((W * 0.2) / 50, (H * 0.34) / 50);
  stare.view.scale.set(size);
  above.inside.addChild(stare.view);

  const storm = new Lightning(1.4 * unit);
  const k = Math.min(W * 0.1, H * 0.185) / 10.4;
  const him = new Portrait(pet.character, { will: 0.3 }, { eyes: "closed", mouth: "flat", brows: "none" });
  him.view.scale.set(k);
  below.inside.addChild(storm.view, him.view);

  const line = new Graphics();
  const spark = new Graphics().rect(0, 0, W, H + BELOW).fill(0xffffff);
  spark.alpha = 0;
  scene.addChild(line, spark);
  let open = false;
  let rest = 0;

  const update = (t: number, deltaMs: number): void => {
    const slide = 1 - easeOut(part(t, 0, 0.16));
    // Once he looks, there's less and less room for anybody else.
    const push = easeOut(part(t, 0.5, 0.7)) * H * 0.13;
    const [left, right] = [H / 2 + tilt / 2 - push, H / 2 - tilt / 2 - push];
    above.shape.clear().poly([0, -10, W, -10, W, right, 0, left]).fill(0xffffff);
    below.shape
      .clear()
      .poly([0, left, W, right, W, H + BELOW, 0, H + BELOW])
      .fill(0xffffff);
    sea.rush(deltaMs, -1);
    fire.rush(deltaMs, 1);
    const fear = part(t, 0.52, 0.6);
    stare.view.position.set(
      W * 0.5 + slide * W + (1 - fear) * (t - 0.3) * W * 0.03 + Math.sin(t * 190) * 5 * unit * fear,
      H * 0.325 - push * 0.7,
    );
    him.view.position.set(W * 0.5 - slide * W - t * W * 0.015, H * 0.76 - push * 0.62 + 75 * k);
    him.update(deltaMs);
    line
      .clear()
      .poly([0, left - 7 * unit, W, right - 7 * unit, W, right + 7 * unit, 0, left + 7 * unit])
      .fill(0xffffff)
      .poly([0, left + 13 * unit, W, right + 13 * unit, W, right + 17 * unit, 0, left + 17 * unit])
      .fill(HAKI.bright)
      .poly([0, left - 17 * unit, W, right - 17 * unit, W, right - 13 * unit, 0, left - 13 * unit])
      .fill(0x7fc0e0);
    line.alpha = 1 - slide;
    if (t >= 0.5 && !open) {
      open = true;
      stare.show("frozen");
      him.show({ eyes: "normal", mouth: "flat", brows: "angry" });
      him.hold({ will: 0.9 });
    }
    spark.alpha = open ? 0.85 * (1 - easeOut(part(t, 0.5, 0.62))) : 0;
    rest -= deltaMs;
    if (open && rest <= 0) {
      rest = 110;
      const at = { x: randomBetween(0.05, 0.95) * W, y: H + BELOW };
      storm.strike(at, randomBetween(-2, -1.1), H * randomBetween(0.4, 0.8), 22 * unit);
    }
    storm.update(deltaMs);
  };
  update(0, 0);
  return { view, update };
}

/** A red sky, a black shape wrapped in its cape, and two words. */
export function shadowShot(pet: PetHandle, stage: Stage, words: string): Shot {
  const { width: W, height: H, unit } = stage;
  const { view, scene } = screen(stage, 0x9c0d15);
  const light = haze(Math.max(W * 0.5, H * 0.8), 0xff4a2e, 0.034, 28);
  light.position.set(W / 2, H * 0.44);
  // Darkness coming down like rain.
  const rain = Array.from({ length: 26 }, (_, i) => {
    const long = randomBetween(0.5, 1.4) * H;
    const thick = randomBetween(2, 11) * unit;
    const g = new Graphics()
      .poly([-thick / 2, 0, thick / 2, 0, thick * 0.3, long, -thick * 0.1, long * 1.08])
      .fill({ color: 0x2a0207, alpha: randomBetween(0.4, 0.85) });
    // Mostly at the sides: nothing crosses his face.
    const side = i % 2 ? 1 : -1;
    g.position.set(W / 2 + side * randomBetween(0.16, 0.52) * W, randomBetween(-1.2, 0.4) * H);
    return { g, speed: randomBetween(0.5, 1.5) * unit };
  });
  const back = new Lightning(1.7 * unit);
  const him = new Shadow(pet.character);
  const k = (H * 1.06) / 108;
  him.view.scale.set(k);
  him.view.position.set(W / 2, H * 1.24);
  const front = new Lightning(1.5 * unit);
  const moving = new Container({ children: [light, ...rain.map(({ g }) => g), back.view, him.view, front.view] });
  moving.pivot.set(W / 2, H / 2);
  moving.position.set(W / 2, H / 2);
  const text = new Text({
    text: words,
    style: {
      fontFamily: "Georgia, 'Times New Roman', serif",
      fontSize: Math.round(76 * unit),
      fontStyle: "italic",
      fontWeight: "700",
      fill: 0xffffff,
      stroke: { color: 0x140206, width: 12 * unit, join: "round" },
      letterSpacing: 3 * unit,
    },
  });
  text.anchor.set(0.5);
  text.position.set(W / 2, H * 0.87);
  scene.addChild(moving, text);
  let rest = 0;

  const update = (t: number, deltaMs: number): void => {
    moving.scale.set(1 + 0.07 * t);
    for (const { g, speed } of rain) {
      g.y += speed * deltaMs;
      if (g.y > H * 1.1) g.y -= H * 2.6;
    }
    him.open(easeOut(part(t, 0.2, 0.28)));
    him.update(deltaMs);
    const wide = 1 + 0.14 * Math.sin(t * 60);
    light.scale.set((0.8 + 0.35 * easeOut(part(t, 0.2, 0.4))) * wide ** 0.2);
    rest -= deltaMs;
    if (t > 0.22 && rest <= 0) {
      rest = 95;
      const side = Math.random() < 0.5 ? -1 : 1;
      const from = { x: W / 2 + side * randomBetween(0.2, 0.52) * W, y: -20 };
      back.strike(from, Math.PI / 2 - side * randomBetween(-0.3, 0.5), H * randomBetween(0.5, 0.95), 34 * unit);
      const foot = { x: W / 2 + side * randomBetween(0.16, 0.3) * W, y: H + BELOW * 0.4 };
      front.strike(foot, -Math.PI / 2 + side * randomBetween(0.1, 0.9), H * randomBetween(0.3, 0.6), 20 * unit);
    }
    back.update(deltaMs);
    front.update(deltaMs);
    text.alpha = part(t, 0.32, 0.42);
    text.scale.set(1.12 - 0.12 * easeOut(part(t, 0.32, 0.5)));
  };
  update(0, 0);
  return { view, update };
}

/** Where the middle of the blade is, held high with its point down. */
const RAISED = { hand: { x: -34, y: -69 }, blade: 3.42, will: 0.85 } as const;
const STEEL = {
  x: RAISED.hand.x + Math.sin(RAISED.blade) * 24,
  y: RAISED.hand.y - Math.cos(RAISED.blade) * 24,
} as const;

/** The saber held high, its point down, and all of that will running through it. */
export function steelShot(pet: PetHandle, stage: Stage): Shot {
  const { width: W, height: H, unit } = stage;
  const { view, scene } = screen(stage, 0x1c0308);
  const k = (H * 1.02) / 108;
  const at = { x: W * 0.56, y: H * 1.16 };
  const steel = { x: at.x + STEEL.x * k, y: at.y + STEEL.y * k };
  const light = haze(Math.max(W * 0.4, H * 0.7), 0xc01020, 0.034, 28);
  light.position.set(steel.x, steel.y);
  const focus = new Focus();
  focus.view.position.set(steel.x, steel.y);
  const back = new Lightning(1.9 * unit);
  const him = new Portrait(pet.character, RAISED, { eyes: "normal", mouth: "flat", brows: "angry" });
  him.view.scale.set(k);
  him.view.position.set(at.x, at.y);
  const front = new Lightning(1.4 * unit);
  const embers = Array.from({ length: 46 }, () => {
    const g = new Graphics().circle(0, 0, randomBetween(1.6, 5) * unit).fill({ color: 0xff6a5a, alpha: 0.85 });
    g.position.set(randomBetween(0, W), randomBetween(0, H * 1.1));
    return { g, speed: randomBetween(0.08, 0.34) * unit, beat: randomBetween(0, TAU) };
  });
  const star = new Graphics()
    .star(0, 0, 4, 62 * unit, 7 * unit)
    .fill(0xffffff)
    .circle(0, 0, 30 * unit)
    .fill({ color: HAKI.bright, alpha: 0.35 });
  star.position.set(steel.x, steel.y);
  const moving = new Container({
    children: [light, focus.view, back.view, ...embers.map(({ g }) => g), him.view, star, front.view],
  });
  moving.pivot.set(steel.x, steel.y);
  moving.position.set(steel.x, steel.y);
  const spark = new Graphics().rect(0, 0, W, H + BELOW).fill(0xffffff);
  scene.addChild(moving, spark);
  let rest = 0;
  let ms = 0;

  const update = (t: number, deltaMs: number): void => {
    ms += deltaMs;
    // Closer and closer, until there's only the swing left.
    moving.scale.set(1 + 0.1 * t + 0.25 * easeIn(part(t, 0.86, 1)));
    him.update(deltaMs);
    focus.shout(deltaMs, { x: W * 0.32, y: H * 0.42 }, W * 1.2, HAKI.red, 0.4, 36);
    for (const { g, speed, beat } of embers) {
      g.y -= speed * deltaMs;
      g.x += Math.sin(ms / 400 + beat) * 0.5 * unit;
      if (g.y < -20) g.y = H * 1.15;
    }
    rest -= deltaMs;
    if (rest <= 0) {
      rest = 85;
      back.burst(steel, { x: 6, y: 40 * unit }, 3, H * 0.85, 40 * unit, randomBetween(190, 320));
      if (Math.random() < 0.7) front.burst(steel, { x: 4, y: 60 * unit }, 1, H * 0.3, 15 * unit);
    }
    back.update(deltaMs);
    front.update(deltaMs);
    star.scale.set(0.7 + 0.25 * Math.sin(ms / 60) + 0.5 * t, 0.7 + 0.25 * Math.sin(ms / 60 + 1.4) + 0.5 * t);
    star.rotation = ms / 2600;
    spark.alpha = 0.7 * (1 - easeOut(part(t, 0, 0.12)));
  };
  update(0, 0);
  return { view, update };
}

/** The one frame when it all goes off: black on white, like a page of a manga. */
export function impactShot(pet: PetHandle, stage: Stage): Shot {
  const { width: W, height: H, unit } = stage;
  const { view, scene } = screen(stage, 0xfff4f0);
  const at = { x: W * 0.5, y: H * 0.5 };
  const focus = new Focus();
  focus.view.position.set(at.x, at.y);
  const storm = new Lightning(3 * unit);
  const him = new Shadow(pet.character);
  const k = (H * 0.62) / 108;
  him.view.scale.set(k);
  him.view.position.set(at.x, at.y + 60 * k);
  him.open(1);
  scene.addChild(focus.view, storm.view, him.view);
  storm.burst(at, { x: 20 * k, y: 30 * k }, 7, W * 0.6, 58 * unit, 900);
  const update = (t: number, deltaMs: number): void => {
    focus.shout(deltaMs, { x: W * 0.2, y: H * 0.3 }, W, HAKI.black, 1, 58);
    him.view.scale.set(k * (1 + 0.16 * t));
    storm.update(deltaMs);
  };
  update(0, 0);
  return { view, update };
}

/** Somebody important enough to deserve their name on the screen. */
export function nameCard(pet: PetHandle, stage: Stage, name: string, title: string, at: Point, lifeMs: number): void {
  const { unit } = stage;
  const text = (words: string, size: number, spacing: number, fill: number): Text => {
    const label = new Text({
      text: words,
      style: {
        fontFamily: "Georgia, 'Times New Roman', serif",
        fontSize: Math.round(size * unit),
        fontWeight: "700",
        fill,
        letterSpacing: spacing * unit,
      },
    });
    label.anchor.set(0.5);
    return label;
  };
  const big = text(name, 58, 5, 0xffffff);
  const small = text(title, 21, 4, 0xffb7b0);
  const half = Math.max(big.width, small.width) / 2 + 46 * unit;
  // One stroke of a wide brush that was running out of ink.
  const brush = new Graphics();
  for (const [dy, thick, from, to, color] of [
    [0, 88, -1, 1, 0x0b0206],
    [-41, 9, -0.86, 1.08, 0x0b0206],
    [44, 7, -1.07, 0.7, 0x0b0206],
    [40, 5, -0.6, 0.94, HAKI.bright],
  ])
    brush
      .poly([
        from * half - 26 * unit,
        (dy + thick * 0.34) * unit,
        from * half + 10 * unit,
        (dy - thick / 2) * unit,
        to * half + 30 * unit,
        (dy - thick * 0.36) * unit,
        to * half - 8 * unit,
        (dy + thick / 2) * unit,
      ])
      .fill({ color, alpha: 0.92 });
  big.y = 9 * unit;
  small.y = -29 * unit;
  const view = new Container({ children: [brush, small, big] });
  view.rotation = -0.035;
  const x = clamp(at.x, stage.left + half + 30 * unit, stage.right - half - 30 * unit);
  pet.effects.thing(
    view,
    { x, y: at.y },
    {
      lifeMs,
      fade: "none",
      front: true,
      tick: (p) => {
        const age = p.maxLifeMs - p.lifeMs;
        brush.scale.x = Math.max(0.01, easeOut(part(age, 0, 240)));
        brush.x = -half * (1 - brush.scale.x);
        small.alpha = part(age, 160, 340);
        small.x = (1 - easeOut(part(age, 160, 460))) * -50 * unit;
        big.alpha = part(age, 240, 400);
        big.scale.set(1.35 - 0.35 * easeOut(part(age, 240, 460)));
        view.alpha = part(p.lifeMs, 0, 260);
      },
    },
  );
}
