/**
 * Ultimates: the big attack every pet learns at level 10. They all open the
 * same way, like in an anime: the screen dims, a band slams across it with
 * the pet and the name of the move (not for the common ones), and then each
 * pet does something nobody else can. Lumi, Kaboo, Azul and Ferris bring theirs from specials.ts,
 * azulPlay.ts and knightPlay.ts.
 */
import { AlphaFilter, Container, Graphics, Rectangle, Text } from "pixi.js";

import type { Point } from "../shared/bridge";
import { L, tr } from "../shared/i18n";
import { clamp, pick, randomBetween } from "../shared/math";
import { petRarity } from "../shared/wallet";
import type { Expression } from "./Face";
import { ease, every, NEUTRAL_POSE, Sequence, type Activity, type PetHandle, type Step } from "./hobbies";
import { bodyOf, faceOf } from "./petImages";
import {
  caption,
  easeIn,
  easeOut,
  flame,
  glow,
  groundHit,
  lightBeam,
  lotus,
  overshoot,
  part,
  Props,
  skyBolt,
  stageFor,
  TAU,
  type Stage,
} from "./showKit";
import { sounds } from "./sounds";
import { drawSeal } from "./soulBody";
import { castCircle, spellCircle } from "./spellCircle";

/** What a pet's attack gets to work with. */
interface Scene {
  pet: PetHandle;
  stage: Stage;
  props: Props;
}
type Attack = (scene: Scene) => Step[];

interface Style {
  /** The move's name, as in moves.ts. */
  name: string;
  /** The band, from its dark edge to its light one. */
  colors: readonly [dark: number, main: number, light: number];
  face: Expression;
}

const FIERCE: Expression = { eyes: "normal", mouth: "grin", brows: "focused" };

// --- The opening ---------------------------------------------------------------

const CUT_IN_MS = 1750;

/** The band across the screen, with the pet and the name of the move on it. */
function cutIn({ pet, stage, props }: Scene, { name, colors, face }: Style, veil: Graphics): Step {
  const [dark, main, light] = colors;
  const band = new Container();
  const lines: { view: Graphics; speed: number }[] = [];
  const portrait = new Container();
  const title = new Container();
  const height = stage.height * 0.27;
  const wide = stage.width * 1.2;

  const build = (): void => {
    const shape = (): Graphics => new Graphics().rect(-wide / 2, -height / 2, wide, height);
    const mask = shape().fill(0xffffff);
    const inside = new Container();
    inside.mask = mask;
    inside.addChild(shape().fill(dark));
    // Light in the middle, where the pet is.
    for (let i = 0; i < 4; i++) {
      const w = wide * (0.62 - i * 0.12);
      const lean = height * 0.35;
      inside.addChild(
        new Graphics()
          .poly([
            -w / 2 + lean,
            -height / 2,
            w / 2 + lean,
            -height / 2,
            w / 2 - lean,
            height / 2,
            -w / 2 - lean,
            height / 2,
          ])
          .fill({ color: main, alpha: 0.3 }),
      );
    }
    for (let i = 0; i < 26; i++) {
      const length = randomBetween(120, 420) * stage.unit;
      const view = new Graphics()
        .roundRect(0, 0, length, randomBetween(1.5, 5) * stage.unit, 2)
        .fill({ color: i % 3 ? light : 0xffffff, alpha: randomBetween(0.25, 0.75) });
      view.position.set(randomBetween(-wide / 2, wide / 2), randomBetween(-height / 2, height / 2));
      lines.push({ view, speed: randomBetween(1.6, 3.6) * stage.unit });
      inside.addChild(view);
    }
    const look = faceOf(pet.character);
    look.show(face);
    const body = bodyOf(pet.character);
    pet.character.growth?.apply(body, pet.level, true);
    const hat = pet.drawHat();
    portrait.addChild(body, look, hat);
    // Close enough to fill the band with its head and shoulders.
    const size = (height * 1.45) / pet.character.height;
    portrait.scale.set(size);
    portrait.y = -pet.character.face.eyesY * size + height * 0.02;
    inside.addChild(portrait);
    band.addChild(mask, inside);
    for (const s of [-1, 1])
      band.addChild(
        new Graphics()
          .rect(-wide / 2, s * (height / 2 + 5) - 4, wide, 8)
          .fill(light)
          .rect(-wide / 2, s * (height / 2 + 15) - 1.5, wide, 3)
          .fill({ color: main, alpha: 0.9 }),
      );

    const label = new Text({
      text: tr(name).toUpperCase(),
      style: {
        fontFamily: "Segoe UI Black, Segoe UI, sans-serif",
        fontSize: clamp(height * 0.24, 26, 72),
        fontStyle: "italic",
        fontWeight: "900",
        fill: 0xffffff,
        stroke: { color: dark, width: 9, join: "round" },
        letterSpacing: 2,
      },
    });
    label.anchor.set(0, 0.5);
    const who = new Text({
      text: `${pet.character.name} · Ultimate`,
      style: {
        fontFamily: "Segoe UI, sans-serif",
        fontSize: clamp(height * 0.085, 13, 24),
        fontWeight: "800",
        fill: light,
      },
    });
    who.anchor.set(0, 0.5);
    who.position.set(4, -label.height * 0.62);
    title.addChild(label, who);
    // A long name still fits between the pet and the edge.
    title.scale.set(Math.min(1, (stage.width * 0.44) / Math.max(1, label.width)));
    band.addChild(title);
    band.rotation = -0.07;
    props.add(band, { x: stage.middle, y: stage.top + stage.height * 0.42 }, { front: true });
  };

  return {
    ms: CUT_IN_MS,
    enter: () => {
      props.add(veil, { x: stage.left, y: stage.top });
      build();
      band.scale.set(1, 0);
      pet.react({ ...face }, CUT_IN_MS + 600);
      sounds.play("whoosh");
      sounds.play("beam");
    },
    tick: (t, deltaMs) => {
      const open = overshoot(part(t, 0, 0.14));
      const close = easeIn(part(t, 0.86, 1));
      veil.alpha = 0.55 * part(t, 0, 0.12);
      band.scale.set(1, Math.max(0, open * (1 - close)));
      // It slams in, then keeps drifting while the world stands still.
      const slide = easeOut(part(t, 0.06, 0.24));
      portrait.x = stage.width * (0.62 - 0.42 * slide - 0.03 * t - 0.6 * close);
      title.x = stage.width * (-1.1 + 0.66 * easeOut(part(t, 0.12, 0.3)) + 0.03 * t + 0.6 * close);
      for (const { view, speed } of lines) {
        view.x -= speed * deltaMs;
        if (view.x < -wide / 2 - 420) view.x = wide / 2;
      }
      pet.pose.scaleY = 1 - Math.sin(part(t, 0.5, 1) * Math.PI) * 0.08;
      if (t >= 1) props.remove(band);
    },
  };
}

/** How the common pets start: the world dims, they focus, and off they go. */
function plainStart({ pet, stage, props }: Scene, { face }: Style, veil: Graphics): Step {
  return {
    ms: 650,
    enter: () => {
      props.add(veil, { x: stage.left, y: stage.top });
      pet.react({ ...face }, 1300);
      sounds.play("whoosh");
    },
    tick: (t) => {
      veil.alpha = 0.55 * part(t, 0, 0.7);
      pet.pose.scaleY = 1 - Math.sin(t * Math.PI) * 0.12;
    },
  };
}

/** One activity after another, as if they were one. */
class Chain implements Activity {
  private index = 0;
  private current: Activity | null = null;

  constructor(
    private readonly parts: readonly (() => Activity)[],
    private readonly cleanup: () => void,
  ) {}

  update(deltaMs: number): boolean {
    if (this.index >= this.parts.length) return false;
    this.current ??= this.parts[this.index]();
    if (this.current.update(deltaMs)) return true;
    this.current = null;
    this.index += 1;
    if (this.index < this.parts.length) return true;
    this.cleanup();
    return false;
  }

  cancel(): void {
    this.current?.cancel();
    this.current = null;
    this.index = this.parts.length;
    this.cleanup();
  }
}

/** Puts the opening in front of an attack, and tidies up after it. */
function ultimate(style: Style, ...acts: (Attack | { play: Play })[]) {
  return (pet: PetHandle): Activity => {
    const scene: Scene = { pet, stage: stageFor(pet), props: new Props(pet) };
    const { width, height } = scene.stage;
    const veil = new Graphics().rect(-40, -40, width + 80, height + 40).fill(style.colors[0]);
    veil.alpha = 0;
    let dark = 0;
    const common = petRarity(pet.character.id) === "common";
    const steps = (attack: Attack) => (): Activity => new Sequence(attack(scene));
    return new Chain(
      [
        () => new Sequence([(common ? plainStart : cutIn)(scene, style, veil)]),
        ...acts.map((act) => (typeof act === "function" ? steps(act) : () => act.play(pet, veil))),
        () => new Sequence([{ ms: 500, enter: () => (dark = veil.alpha), tick: (t) => (veil.alpha = dark * (1 - t)) }]),
      ],
      () => {
        scene.props.clear();
        Object.assign(pet.pose, NEUTRAL_POSE);
      },
    );
  };
}

// --- Shared bits ----------------------------------------------------------------

const at = (stage: Stage, x: number, y: number): Point => ({
  x: stage.left + stage.width * x,
  y: stage.top + stage.height * y,
});
/** Keeps a pet on screen, wherever its move wants to take it. */
const inside = (stage: Stage, x: number): number => clamp(x, stage.left + 90, stage.right - 90);

/** Comes back to the floor, out of whatever it was up to. */
function comeDown(pet: PetHandle, ms: number, enter: () => void): Step {
  let from = 0;
  return {
    ms,
    enter: () => {
      from = pet.pose.hover;
      enter();
    },
    tick: (t) => {
      const down = part(t, 0, 0.4);
      pet.pose.hover = from * (1 - ease(down));
      pet.pose.lean *= 0.9;
      pet.pose.spin *= 0.85;
      pet.pose.scaleX += (1 - pet.pose.scaleX) * 0.15;
      const land = Math.sin(part(t, 0.4, 0.55) * Math.PI);
      pet.pose.scaleY = 1 - land * 0.12;
    },
  };
}

/** A big soft rainbow over the whole screen. */
function bigRainbow(radius: number): Graphics {
  const g = new Graphics();
  const colors = [0xff8a8a, 0xffc36b, 0xfff07a, 0x8fe39a, 0x8fd3ff, 0xb59cff];
  colors.forEach((color, i) =>
    g.arc(0, 0, radius * (1 - i * 0.05), Math.PI, TAU).stroke({ width: radius * 0.052, color, alpha: 0.6 }),
  );
  return g;
}

// --- Drip: tidal wave -----------------------------------------------------------

const tidalWave: Attack = ({ pet, stage, props }) => {
  const back = new Graphics();
  const front = new Graphics();
  const side = pet.x < stage.middle ? 1 : -1;
  const tall = stage.height * 0.46;
  const reach = stage.width * 0.26;
  let start = pet.x;
  let clock = 0;

  /** How high the water is at `x`, with the crest at `crest`: steep in front, long behind. */
  const level = (x: number, crest: number, power: number, shift: number): number => {
    const d = (x - crest) * side;
    const slope = d > 0 ? reach * 0.42 : reach;
    const ripples = Math.sin(x / 70 + clock / 260 + shift) * 6 + Math.sin(x / 31 - clock / 190 + shift) * 3;
    return power * (tall * Math.exp(-((d / slope) ** 2)) + 34 + ripples);
  };
  const paint = (g: Graphics, crest: number, power: number, shift: number, color: number, alpha: number): void => {
    const step = stage.width / 64;
    g.moveTo(stage.left - 20, stage.floor + 60);
    for (let x = stage.left - 20; x <= stage.right + 20 + step; x += step)
      g.lineTo(x, stage.floor - level(x, crest, power, shift));
    g.lineTo(stage.right + 60, stage.floor + 60)
      .closePath()
      .fill({ color, alpha });
  };
  const foam = (g: Graphics, crest: number, power: number): void => {
    const step = stage.width / 64;
    for (let x = stage.left - 20; x <= stage.right + 20 + step; x += step) {
      const y = stage.floor - level(x, crest, power, 0);
      if (x === stage.left - 20) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke({ width: 9, color: 0xffffff, alpha: 0.95, join: "round" });
    // The crest curls over, in puffs of foam.
    for (let i = 0; i < 9; i++) {
      const x = crest + side * (i * 13 - 18);
      const y = stage.floor - level(x, crest, power, 0) + Math.max(0, i - 4) * 3;
      g.circle(x, y, (17 - Math.abs(i - 4) * 2.2) * power * stage.unit).fill(0xffffff);
    }
  };
  const spray = every(45, () => {
    const x = pet.x + side * randomBetween(10, 70);
    pet.effects.splash(
      { x, y: stage.floor - pet.pose.hover },
      side * 0.4,
      -0.7,
      pick([0x8fdcff, 0xffffff, 0x3fa9f5]),
      2,
    );
  });

  return [
    {
      // The sea pulls back first: every drop around goes up.
      ms: 1000,
      enter: () => {
        start = pet.x;
        pet.react(FIERCE, 1000);
        pet.say(pick(["Do you hear that? That's the sea. 🌊", "Every drop, to me!"]), 1600);
        sounds.play("beam");
      },
      tick: (t) => {
        pet.pose.scaleY = 1 - ease(t) * 0.2;
        pet.pose.scaleX = 1 + ease(t) * 0.14;
        if (Math.random() < 0.7) {
          const drop = new Graphics().circle(0, 0, randomBetween(2, 5)).fill(0x8fdcff);
          pet.effects.thing(
            drop,
            { x: randomBetween(stage.left, stage.right), y: stage.floor },
            { vy: -randomBetween(0.2, 0.7), lifeMs: 900, fade: "linear" },
          );
        }
      },
    },
    {
      ms: 4200,
      enter: () => {
        props.add(back);
        props.add(front, { x: 0, y: 0 }, { front: true });
        sounds.play("splash");
        sounds.play("bigBoom");
        pet.effects.shake(5, 3600);
        pet.react({ eyes: "star", mouth: "laugh", brows: "raised" }, 4200);
      },
      tick: (t, deltaMs) => {
        clock += deltaMs;
        const from = side > 0 ? stage.left - reach : stage.right + reach;
        const to = side > 0 ? stage.right + reach * 0.4 : stage.left - reach * 0.4;
        const crest = from + (to - from) * (t * 0.85 + 0.15 * ease(t));
        const power = easeOut(part(t, 0, 0.2)) * (1 - ease(part(t, 0.84, 1)));
        back.clear();
        paint(back, crest - side * 90, power * 0.86, 2, 0x1f6fc0, 0.85);
        paint(back, crest - side * 36, power * 0.95, 1, 0x3590dd, 0.9);
        front.clear();
        paint(front, crest, power, 0, 0x5cc0f7, 0.4);
        // Light running through the water, following its shape.
        for (const [k, color, alpha] of [
          [0.88, 0xd6f3ff, 0.75],
          [0.7, 0x9fdcff, 0.6],
          [0.5, 0x2f86d6, 0.5],
          [0.3, 0x2472c0, 0.5],
        ] as const) {
          const step = stage.width / 64;
          for (let x = stage.left - 20; x <= stage.right + 20 + step; x += step) {
            const y = stage.floor - level(x + side * (1 - k) * 60, crest, power, k * 3) * k;
            if (x === stage.left - 20) front.moveTo(x, y);
            else front.lineTo(x, y);
          }
          front.stroke({ width: 3 + k * 4, color, alpha, join: "round" });
        }
        foam(front, crest, power);
        // It catches the crest, and surfs it all the way across.
        const caught = side > 0 ? crest > start : crest < start;
        if (caught) pet.setX(inside(stage, crest));
        pet.pose.hover = level(pet.x, crest, power, 0);
        pet.pose.lean = side * 0.2 * power * (caught ? 1 : 0) + Math.sin(clock / 160) * 0.06;
        pet.pose.scaleX = pet.pose.scaleY = 1;
        if (caught && t < 0.86) spray(t, deltaMs);
      },
    },
    comeDown(pet, 2200, () => {
      props.remove(back);
      props.remove(front);
      sounds.play("chime");
      const arc = props.add(bigRainbow(stage.height * 0.55), { x: stage.middle, y: stage.floor });
      arc.alpha = 0;
      pet.effects.thing(
        new Container(),
        { x: 0, y: 0 },
        {
          lifeMs: 2150,
          tick: (p) => {
            if (!arc.destroyed) arc.alpha = Math.min(1, (p.maxLifeMs - p.lifeMs) / 500, p.lifeMs / 500);
          },
        },
      );
      for (let i = 0; i < 10; i++)
        pet.effects.puddle({ x: randomBetween(stage.left + 60, stage.right - 60), y: stage.floor }, 0x8fdcff, 60);
      pet.react({ eyes: "happy", mouth: "laugh", brows: "none", blush: true }, 2200);
      pet.say(pick(["Your floor is hydrated too now. 💧", "Best. Wave. Ever! 🏄"]), 2200);
    }),
  ];
};

// --- Mochi: the meteor ------------------------------------------------------------

const mochiMeteor: Attack = ({ pet, stage, props }) => {
  const big = new Container();
  const tail = new Graphics();
  const shadow = new Graphics().ellipse(0, 0, 100, 9).fill({ color: 0x3a1f35, alpha: 0.45 });
  const size = (stage.height * 0.5) / pet.character.height;
  let x = pet.x;
  let clock = 0;
  const look = faceOf(pet.character);
  const petals = every(120, () =>
    pet.effects.petals(at(stage, randomBetween(0.05, 0.95), 0.05), 2, 60, [0xffb3cf, 0xffffff, 0xff8fb8]),
  );
  return [
    {
      ms: 420,
      enter: () => {
        pet.react({ eyes: "squeeze", mouth: "grin", brows: "focused" }, 500);
        x = clamp(pet.x, stage.left + stage.width * 0.25, stage.right - stage.width * 0.25);
      },
      tick: (t) => {
        pet.pose.scaleY = 1 - Math.sin(t * Math.PI * 0.5) * 0.35;
        pet.pose.scaleX = 1 + Math.sin(t * Math.PI * 0.5) * 0.25;
      },
    },
    {
      // Up, and out of sight.
      ms: 520,
      enter: () => {
        sounds.play("rocket");
        pet.effects.dust({ x: pet.x, y: stage.floor }, 0, -1, 12, 60);
        pet.say(pick(["Brace yourselves for softness! 🍡", "Look up!"]), 1500);
      },
      tick: (t) => {
        pet.pose.scaleY = 1.3;
        pet.pose.scaleX = 0.82;
        pet.pose.hover = easeIn(t) * (stage.height + 160);
        pet.effects.sparkles({ x: pet.x, y: stage.floor - pet.pose.hover }, 1, 20, [0xffb3cf, 0xffffff]);
      },
    },
    {
      ms: 1100,
      enter: () => {
        pet.pose.alpha = 0;
        props.add(shadow, { x, y: stage.floor });
        shadow.scale.set(0);
      },
      tick: (t, deltaMs) => {
        shadow.scale.set(ease(t) * size * 0.8, 1 + t);
        petals(t, deltaMs);
        if (Math.random() < 0.2) pet.effects.star(at(stage, randomBetween(0.3, 0.7), 0.04));
      },
    },
    {
      // The biggest, softest meteor there is.
      ms: 560,
      enter: () => {
        look.show({ eyes: "star", mouth: "laugh", brows: "raised" });
        big.addChild(bodyOf(pet.character), look);
        big.scale.set(size * 0.92, size * 1.12);
        props.add(tail);
        props.add(big, { x, y: stage.top - 100 });
        sounds.play("beam");
      },
      tick: (t) => {
        const y = stage.top - 100 + (stage.floor - stage.top + 100) * t * t;
        big.y = y;
        const r = size * 52;
        const mid = y - r * 0.7;
        tail.clear();
        for (const [k, color, alpha] of [
          [1.35, 0xff7fae, 0.35],
          [1.1, 0xffb347, 0.45],
          [0.8, 0xfff0c2, 0.7],
        ] as const)
          tail
            .moveTo(x - r * k, mid)
            .quadraticCurveTo(x - r * k * 0.7, mid - r * 3, x + randomBetween(-10, 10), mid - r * 6.5 * k)
            .quadraticCurveTo(x + r * k * 0.7, mid - r * 3, x + r * k, mid)
            .arc(x, mid, r * k, 0, Math.PI)
            .fill({ color, alpha });
      },
    },
    {
      ms: 1900,
      enter: () => {
        props.remove(tail);
        props.remove(shadow);
        pet.effects.flash(260, 0xffe6f0, 0.45);
        sounds.play("bigBoom");
        sounds.play("boing");
        groundHit(pet, x, 2.2, 0xff9fc4);
        for (let i = 0; i < 20; i++) {
          const mini = new Graphics()
            .ellipse(0, 0, 13, 10)
            .fill(pick([0xfff0f5, 0xffc4dc, 0xd9f2c0]))
            .stroke({ width: 2, color: 0xc77b98 })
            .circle(-4, -1, 1.5)
            .circle(4, -1, 1.5)
            .fill(0x40202e);
          pet.effects.thing(
            mini,
            { x: x + randomBetween(-60, 60), y: stage.floor - 60 },
            {
              vx: randomBetween(-0.9, 0.9),
              vy: randomBetween(-1.3, -0.5),
              gravity: 0.0022,
              bounce: 0.62,
              spin: randomBetween(-0.006, 0.006),
              radius: 9,
              lifeMs: randomBetween(1800, 2600),
              fade: "end",
            },
          );
        }
        pet.effects.petals({ x, y: stage.floor - 160 }, 34, stage.width * 0.32, [0xffb3cf, 0xffffff, 0xff8fb8]);
        look.show({ eyes: "happy", mouth: "laugh", brows: "none", blush: true });
        big.y = stage.floor;
      },
      tick: (t, deltaMs) => {
        // Jelly physics: flat, tall, less flat, less tall...
        clock += deltaMs;
        const wave = Math.cos(clock / 95) * Math.exp(-clock / 520) * 0.42;
        const leave = easeIn(part(t, 0.86, 1));
        big.scale.set(size * (1 + wave) * (1 - leave * 0.8), size * (1 - wave) * (1 - leave * 0.8));
        petals(t, deltaMs);
      },
    },
    {
      ms: 1500,
      enter: () => {
        props.remove(big);
        pet.setX(x);
        pet.pose.hover = 0;
        pet.pose.alpha = 1;
        pet.effects.puff({ x, y: stage.floor - 40 }, 1.6);
        sounds.play("pop");
        pet.react({ eyes: "happy", mouth: "laugh", brows: "none", blush: true }, 1900);
        pet.say(pick(["Softest crater in history. 🌸", "Nobody got hurt. I checked. I'm made of rice."]), 2200);
      },
      tick: (t) => {
        const wobble = Math.sin(t * 26) * (1 - t) * 0.14;
        pet.pose.scaleX = 1 + wobble;
        pet.pose.scaleY = 1 - wobble;
      },
    },
  ];
};

// --- Nimbus: the storm ---------------------------------------------------------------

/** One bank of storm clouds, hanging from the top of the screen. */
function cloudBank(width: number, height: number, color: number, lit: number): Graphics {
  const g = new Graphics();
  const puffs = 13;
  const blob = (dy: number, tint: number): void => {
    for (let i = 0; i <= puffs; i++) {
      const r = height * (0.42 + 0.2 * Math.abs(Math.sin(i * 2.3)));
      g.circle((i / puffs - 0.5) * width, height * 0.36 + Math.sin(i * 1.7) * height * 0.12 + dy, r);
    }
    g.rect(-width / 2, -height, width, height * 1.4).fill(tint);
  };
  blob(0, lit);
  blob(-height * 0.09, color);
  return g;
}

const thunderKing: Attack = ({ pet, stage, props }) => {
  const banks: { view: Graphics; from: number; to: number }[] = [];
  const high = stage.height * 0.2;
  let nextFlash = 0;
  const strike = (x: number, width: number): void => {
    const top = { x: x + randomBetween(-60, 60), y: stage.top + high * 0.8 };
    skyBolt(pet, top, { x, y: stage.floor }, width, 0x9b8cff);
    pet.effects.ring({ x, y: stage.floor }, 0xfff3a6, 70 * stage.unit, 380, 4, 0.26);
    pet.effects.sparkles({ x, y: stage.floor - 8 }, 5, 26, [0xfff3a6, 0xffffff, 0x9b8cff]);
    sounds.play("zap");
  };
  const storm = every(230, () => {
    strike(randomBetween(stage.left + 40, stage.right - 40), 6 * stage.unit);
    // Never a strobe: a soft flash now and then is enough.
    if ((nextFlash += 1) % 3 === 0) pet.effects.flash(260, 0xcfd6ff, 0.12);
  });
  const rain = every(26, () => {
    const drop = new Graphics()
      .moveTo(0, 0)
      .lineTo(-5, 22)
      .stroke({ width: 2, color: 0xa9d4ff, alpha: 0.65, cap: "round" });
    pet.effects.thing(
      drop,
      { x: randomBetween(stage.left, stage.right + 120), y: stage.top + high },
      { vx: -0.32, vy: 1.45, lifeMs: (stage.height - high) / 1.45, fade: "none" },
    );
  });
  return [
    {
      ms: 1300,
      enter: () => {
        for (const [i, color, lit] of [
          [0, 0x39415f, 0x545f87],
          [1, 0x4b557a, 0x6d7aa6],
          [2, 0x5e6a94, 0x8793bd],
        ]) {
          const view = cloudBank(stage.width * 1.3, high * (1.15 - i * 0.22), color, lit);
          const side = i % 2 ? 1 : -1;
          const to = stage.middle + side * stage.width * 0.05;
          banks.push({ view: props.add(view, { x: to, y: stage.top }), from: to + side * stage.width * 1.4, to });
        }
        pet.react({ eyes: "closed", mouth: "flat", brows: "focused" }, 1300);
        pet.say(pick(["Forecast: me. ⛈️", "I was holding this one in since Tuesday."]), 1800);
        sounds.play("rubble");
      },
      tick: (t, deltaMs) => {
        for (const { view, from, to } of banks) view.x = from + (to - from) * easeOut(t);
        pet.pose.hover = ease(t) * stage.height * 0.2;
        if (t > 0.5) rain(t, deltaMs);
      },
    },
    {
      ms: 3000,
      enter: () => pet.react({ eyes: "wide", mouth: "grin", brows: "focused" }, 3000),
      tick: (t, deltaMs) => {
        rain(t, deltaMs);
        storm(t, deltaMs);
        for (const [i, { view, to }] of banks.entries()) view.x = to + Math.sin(t * 9 + i) * 8;
        pet.pose.hover = stage.height * 0.2 + Math.sin(t * 14) * 8;
        pet.pose.lean = Math.sin(t * 20) * 0.05;
      },
    },
    {
      // All of it, at once, right through the middle.
      ms: 1300,
      enter: () => {
        pet.effects.charge({ x: pet.x, y: stage.floor - pet.pose.hover - 40 }, 120);
        pet.react({ eyes: "squeeze", mouth: "shout", brows: "focused" }, 1300);
      },
      tick: (() => {
        let hit = false;
        return (t: number, deltaMs: number) => {
          rain(t, deltaMs);
          pet.pose.scaleX = pet.pose.scaleY = 1 + part(t, 0, 0.4) * 0.12 * (hit ? 0 : 1);
          if (t > 0.42 && !hit) {
            hit = true;
            for (let i = -2; i <= 2; i++) strike(inside(stage, pet.x) + i * 60 * stage.unit, (i ? 8 : 18) * stage.unit);
            pet.effects.flash(420, 0xf3f0ff, 0.5);
            groundHit(pet, pet.x, 2, 0xfff3a6);
            sounds.play("bigBoom");
          }
        };
      })(),
    },
    comeDown(pet, 2700, () => {
      const sun = props.add(glow(stage.height * 0.4, 0xffe28a, 0xfff6d0), at(stage, 0.78, 0.2));
      const arc = props.add(bigRainbow(stage.height * 0.6), { x: stage.middle, y: stage.floor });
      sun.alpha = arc.alpha = 0;
      pet.effects.thing(
        new Container(),
        { x: 0, y: 0 },
        {
          lifeMs: 2650,
          tick: (p) => {
            if (sun.destroyed) return;
            const age = (p.maxLifeMs - p.lifeMs) / 900;
            sun.alpha = arc.alpha = Math.min(1, age, p.lifeMs / 450);
            for (const [i, { view }] of banks.entries()) {
              view.x += (i % 2 ? 1 : -1) * 9;
              view.alpha = Math.max(0, 1 - age);
            }
          },
        },
      );
      sounds.play("chime");
      pet.react({ eyes: "happy", mouth: "smile", brows: "none", blush: true }, 2700);
      pet.say(pick(["Okay, I feel better now. ☀️", "Storms pass. I would know."]), 2400);
    }),
  ];
};

// --- Lumi: the sky full of spears ------------------------------------------------------

/** Draws the four of them, seen from behind, in one flat colour. `wind` goes from -1 to 1, `point` from 0 to 1. */
function drawParty(g: Graphics, color: number, wind: number, point: number): void {
  const limb = (width: number, ...at: readonly (readonly [number, number])[]): void => {
    g.moveTo(...at[0]);
    for (const p of at.slice(1)) g.lineTo(...p);
    g.stroke({ width, color, cap: "round", join: "round" });
  };
  // The hero: one hand on his hip. When the great one passes, he can't help pointing at it.
  const hx = -62;
  limb(9.5, [hx - 5, -40], [hx - 8, -2]);
  limb(9.5, [hx + 6, -40], [hx + 9, -2]);
  g.moveTo(hx - 14, -76)
    .bezierCurveTo(hx - 12, -84, hx + 12, -84, hx + 14, -76)
    .bezierCurveTo(hx + 11, -58, hx + 9, -48, hx + 12, -34)
    .lineTo(hx - 12, -34)
    .bezierCurveTo(hx - 9, -48, hx - 11, -58, hx - 14, -76)
    .fill(color);
  g.moveTo(hx - 13, -79)
    .bezierCurveTo(hx - 24, -60, hx - 30 - wind * 7, -34, hx - 46 - wind * 13, -15 - wind * 5)
    .quadraticCurveTo(hx - 34 - wind * 8, -13, hx - 28 - wind * 6, -7 - wind * 2)
    .quadraticCurveTo(hx - 16 - wind * 3, -11, hx - 2, -8)
    .bezierCurveTo(hx + 6, -34, hx + 8, -60, hx + 12, -79)
    .fill(color);
  const elbow = [hx + 25 - point * 1, -62 - point * 26] as const;
  limb(7, [hx + 12, -76], elbow, [hx + 11 + point * 28, -46 - point * 62]);
  g.circle(hx, -94, 10.5)
    .moveTo(hx - 11, -92)
    .bezierCurveTo(hx - 15, -106, hx - 4, -110, hx + 2 - wind * 2, -109)
    .bezierCurveTo(hx + 12, -108, hx + 14, -99, hx + 11, -90)
    .quadraticCurveTo(hx + 6, -84, hx, -86)
    .quadraticCurveTo(hx - 8, -84, hx - 11, -92)
    .fill(color);
  limb(4.4, [hx - 9, -44], [hx - 32, -20]);
  limb(3.2, [hx - 10, -50], [hx - 3, -40]);

  // The elf: long ears, two long tails of hair, and a staff taller than she is.
  const ex = -12;
  limb(7, [ex - 4, -20], [ex - 5, -2]);
  limb(7, [ex + 4, -20], [ex + 5, -2]);
  g.moveTo(ex - 10, -55)
    .bezierCurveTo(ex - 6, -61, ex + 6, -61, ex + 10, -55)
    .bezierCurveTo(ex + 10, -40, ex + 14, -26, ex + 18, -14)
    .quadraticCurveTo(ex, -9, ex - 18, -14)
    .bezierCurveTo(ex - 14, -26, ex - 10, -40, ex - 10, -55)
    .fill(color);
  g.circle(ex, -69, 11)
    .roundRect(ex - 10, -72, 20, 24, 6)
    .poly([ex - 9, -70, ex - 23, -74, ex - 9, -64])
    .poly([ex + 9, -70, ex + 23, -74, ex + 9, -64])
    .fill(color);
  for (const side of [-1, 1])
    g.moveTo(ex + side * 7, -78)
      .bezierCurveTo(ex + side * 19, -82, ex + side * 19, -62, ex + side * 16 - wind * 5, -44)
      .quadraticCurveTo(ex + side * 14 - wind * 8, -34, ex + side * 9 - wind * 11, -28)
      .bezierCurveTo(ex + side * 9 - wind * 4, -44, ex + side * 9, -60, ex + side * 5, -70)
      .fill(color);
  limb(6, [ex + 8, -52], [ex + 17, -44], [ex + 23, -46]);
  limb(3.4, [ex + 23, 0], [ex + 23, -88]);
  g.circle(ex + 23, -94, 7.5).stroke({ width: 3, color });

  // The priest: a long robe, hair swept back, and a bottle he'd rather you didn't mention.
  const px = 42;
  g.moveTo(px - 13, -84)
    .bezierCurveTo(px - 8, -92, px + 8, -92, px + 13, -84)
    .bezierCurveTo(px + 13, -56, px + 15 - wind * 2, -26, px + 20 - wind * 5, -2)
    .quadraticCurveTo(px, 2, px - 19 - wind * 5, -2)
    .bezierCurveTo(px - 14 - wind * 2, -26, px - 13, -56, px - 13, -84)
    .circle(px, -101, 10.5)
    .moveTo(px - 11, -101)
    .bezierCurveTo(px - 13, -117, px + 6, -120, px + 13, -110)
    .quadraticCurveTo(px + 10, -106, px + 11, -98)
    .closePath()
    .fill(color);
  limb(7.5, [px + 11, -82], [px + 21, -66], [px + 27, -78]);
  g.roundRect(px + 23, -95, 8, 16, 2.6)
    .rect(px + 25.4, -102, 3.2, 8)
    .fill(color);

  // The dwarf: a horned helmet, a cape, and an axe about his own size.
  const dx = 92;
  limb(10, [dx - 7, -14], [dx - 8, -3]);
  limb(10, [dx + 7, -14], [dx + 8, -3]);
  g.moveTo(dx - 17, -44)
    .bezierCurveTo(dx - 12, -53, dx + 12, -53, dx + 17, -44)
    .bezierCurveTo(dx + 21, -30, dx + 21 - wind * 2, -16, dx + 22 - wind * 4, -8)
    .quadraticCurveTo(dx, -3, dx - 22 - wind * 4, -8)
    .bezierCurveTo(dx - 21 - wind * 2, -16, dx - 21, -30, dx - 17, -44)
    .circle(dx, -58, 11.5)
    .fill(color);
  for (const side of [-1, 1])
    g.moveTo(dx + side * 9, -64)
      .quadraticCurveTo(dx + side * 21, -65, dx + side * 20, -80)
      .quadraticCurveTo(dx + side * 14, -73, dx + side * 6, -70)
      .fill(color);
  limb(4, [dx + 29, 0], [dx + 29, -66]);
  limb(7.5, [dx + 15, -42], [dx + 28, -36]);
  g.moveTo(dx + 27, -68)
    .quadraticCurveTo(dx + 40, -72, dx + 46, -78)
    .quadraticCurveTo(dx + 51, -62, dx + 46, -46)
    .quadraticCurveTo(dx + 40, -52, dx + 27, -55)
    .fill(color);
}

/** The four of them, on a hill, looking up. Only their shapes: she'd know them anywhere. */
function oldParty(u: number): { view: Container; live(ms: number, point: number, alpha: number): void } {
  const dark = 0x0b1030;
  const light = 0xa9c4ff;
  const view = new Container();
  const top = -58;
  const hillAt = (x: number): number => top * Math.pow(Math.cos(clamp(x / 400, -1, 1) * (Math.PI / 2)), 1.5);
  const hill = (g: Graphics, color: number): Graphics => {
    g.moveTo(-400, 0);
    for (let x = -400; x <= 400; x += 16) g.lineTo(x, hillAt(x));
    return g.fill(color);
  };
  const rimHill = hill(new Graphics(), light);
  rimHill.y = -1.6;
  rimHill.alpha = 0.55;
  const grass = new Graphics();
  for (let x = -372; x < 372; x += randomBetween(4, 9)) {
    const tall = randomBetween(4, 11) * (1 - Math.abs(x) / 520);
    const bend = randomBetween(-4, 3);
    const y = hillAt(x) + 2;
    grass.poly([x - 1.6, y, x + bend, y - tall, x + 1.6, y]);
  }
  grass.fill(dark);
  const people = new Container();
  people.y = top + 2;
  const rim = new Graphics();
  // The light comes from the sky, so it only catches their upper edges.
  rim.position.set(1.3, -1.7);
  rim.alpha = 0.8;
  const bodies = new Graphics();
  const gem = new Graphics().circle(11, -94, 3.6).fill(0xe0506a);
  people.addChild(rim, bodies, gem);
  const flies = Array.from({ length: 9 }, () => {
    const fly = glow(randomBetween(5, 8), 0xffe9a0, 0xfffbe0);
    view.addChild(fly);
    return { fly, x: randomBetween(-230, 230), up: randomBetween(10, 62), phase: randomBetween(0, TAU) };
  });
  view.addChildAt(rimHill, 0);
  view.addChildAt(people, 1);
  view.addChildAt(hill(new Graphics(), dark), 2);
  view.addChildAt(grass, 3);
  view.scale.set(1.3 * u);
  // They fade as one picture: without it, every overlap would show through.
  const fade = new AlphaFilter({ alpha: 0, resolution: "inherit", antialias: "inherit" });
  view.filters = [fade];
  return {
    view,
    live: (ms, point, alpha) => {
      fade.alpha = alpha;
      const wind = 0.45 + Math.sin(ms / 640) * 0.35 + Math.sin(ms / 270) * 0.12;
      drawParty(rim.clear(), light, wind, point);
      drawParty(bodies.clear(), dark, wind, point);
      for (const { fly, x, up, phase } of flies) {
        const at = x + Math.sin(ms / 1500 + phase) * 26;
        fly.position.set(at, hillAt(at) - up - Math.sin(ms / 900 + phase * 2) * 10);
        fly.alpha = Math.max(0, Math.sin(ms / 700 + phase * 3)) * 0.9;
      }
    },
  };
}

/** One of the meteors that only come every fifty years. It crosses the whole sky, in no hurry. */
function eraMeteor(pet: PetHandle, stage: Stage, big: boolean): void {
  const size = (big ? 1.7 : randomBetween(0.6, 1.1)) * stage.unit;
  const view = new Container();
  const tail = new Graphics();
  for (const [w, long, color, alpha] of [
    [15, 520, 0x7fa8ff, 0.22],
    [9, 400, 0xb9d2ff, 0.45],
    [4, 270, 0xffffff, 0.95],
  ] as const)
    tail.poly([0, -w, -long, 0, 0, w]).fill({ color, alpha });
  view.addChild(tail, glow(26, 0x9fc4ff));
  view.scale.set(size);
  view.rotation = 0.3;
  const lifeMs = big ? 3600 : randomBetween(1500, 2400);
  const from = { x: stage.left - 100, y: stage.top + stage.height * (big ? 0.06 : randomBetween(-0.16, 0.3)) };
  const reach = stage.width * 1.35;
  pet.effects.thing(view, from, {
    vx: reach / lifeMs,
    vy: (reach * Math.tan(0.3)) / lifeMs,
    lifeMs,
    fade: "end",
    tick: () => {
      if (Math.random() < 0.35) pet.effects.sparkles({ x: view.x - 40 * size, y: view.y }, 1, 12, [0xffffff, 0xb9d2ff]);
    },
  });
}

/**
 * Lumi's ultimate: the sky opens, circle by circle, and rains spears of light
 * for as long as she feels like it. Then one more, as tall as the screen. And
 * when it's quiet again, the meteors: the reason she remembers this sky.
 */
const skyOfSpears: Attack = ({ pet, stage, props }) => {
  const u = stage.unit;
  const pale = 0xe9f6ff;
  const blue = 0x9fd8ff;
  const violet = 0x7d74ff;
  const high = 96 * pet.scale;
  const gates: Point[] = [];
  const count = 74;
  const night = new Graphics().rect(0, 0, stage.width, stage.height).fill(0x070a22);
  const stars = new Container();
  const party = oldParty(u);
  // They stand where she isn't.
  const partyX = pet.x < stage.middle ? 0.76 : 0.24;
  let thrown = 0;
  let clock = 0;
  const drawSpear = (length: number): Graphics =>
    new Graphics()
      .poly([0, 6, -17, -length * 0.24, 0, -length * 1.25, 17, -length * 0.24])
      .fill({ color: violet, alpha: 0.24 })
      .poly([0, 0, -10, -length * 0.24, 0, -length, 10, -length * 0.24])
      .fill(blue)
      .stroke({ width: 2, color: 0x4a59c9, alpha: 0.8 })
      .poly([0, -3, -4.4, -length * 0.25, 0, -length * 0.94, 4.4, -length * 0.25])
      .fill(0xffffff)
      // The guard, like wings.
      .poly([-3, -length * 0.3, -21, -length * 0.4, -6, -length * 0.36])
      .poly([3, -length * 0.3, 21, -length * 0.4, 6, -length * 0.36])
      .fill(pale);
  /** It stays in the floor for a moment, then breaks like glass. */
  const stick = (at: Point, angle: number, length: number): void => {
    const shard = drawSpear(length);
    shard.rotation = angle;
    pet.effects.thing(
      shard,
      { x: at.x, y: at.y + 10 },
      {
        lifeMs: 620,
        fade: "end",
        tick: (p) => (shard.rotation = angle + Math.sin(p.lifeMs / 14) * 0.05 * (p.lifeMs / p.maxLifeMs)),
        onEnd: () => pet.effects.sparkles({ x: at.x, y: at.y - length * 0.4 }, 4, 30, [0xffffff, pale, blue]),
      },
    );
  };
  const throwSpear = (): void => {
    let gate = gates[(thrown * 5) % gates.length];
    // Now and then, one falls where you are pointing.
    const cursor = thrown % 9 === 4 ? pet.cursor : null;
    if (cursor)
      gate = gates.reduce((best, one) => (Math.abs(one.x - cursor.x) < Math.abs(best.x - cursor.x) ? one : best));
    const x = clamp(cursor ? cursor.x : gate.x + randomBetween(-150, 150) * u, stage.left + 20, stage.right - 20);
    const to = { x, y: stage.floor - randomBetween(0, 6) };
    thrown += 1;
    const length = randomBetween(120, 190) * u;
    const spear = drawSpear(length);
    const angle = Math.atan2(gate.x - to.x, to.y - gate.y);
    spear.rotation = angle;
    const flight = 250;
    pet.effects.ring(gate, 0xffffff, 40 * u, 200, 3, 0.4);
    lightBeam(pet, gate, to, 5 * u, violet, 420, blue);
    pet.effects.thing(spear, gate, {
      vx: (to.x - gate.x) / flight,
      vy: (to.y - gate.y) / flight,
      lifeMs: flight,
      fade: "none",
      onEnd: () => {
        stick(to, angle, length);
        pet.effects.ring(to, pale, 110 * u, 460, 4, 0.26);
        pet.effects.ring(to, violet, 170 * u, 640, 2, 0.26);
        if (thrown % 2) pet.effects.dust(to, 0, -1, 2, 34);
        for (let i = 0; i < 3; i++) {
          const chip = new Graphics().poly([0, -7, 3.4, 0, 0, 7, -3.4, 0]).fill(pick([0xffffff, pale, blue]));
          pet.effects.thing(chip, to, {
            vx: randomBetween(-0.4, 0.4),
            vy: randomBetween(-0.75, -0.3),
            gravity: 0.0016,
            spin: 0.02,
            lifeMs: 620,
            fade: "end",
          });
        }
      },
    });
    if (thrown % 3 === 0) sounds.play("zap");
    if (thrown % 8 === 0) sounds.play("thud");
  };
  const twinkle = (deltaMs: number): void => {
    clock += deltaMs;
    stars.children.forEach((star, i) => (star.alpha = 0.45 + Math.sin(clock / 380 + i * 1.7) * 0.4));
  };
  const end = at(stage, 0.5, 1);
  const last = drawSpear(stage.height * 0.62);
  return [
    {
      ms: 2200,
      enter: () => {
        night.alpha = 0;
        props.add(night, { x: stage.left, y: stage.top });
        for (let i = 0; i < 90; i++) {
          const star = new Graphics()
            .circle(0, 0, randomBetween(0.9, 2.5) * u)
            .fill(pick([0xffffff, 0xcfe0ff, 0xffeec4]));
          star.position.set(Math.random() * stage.width, Math.pow(Math.random(), 1.4) * stage.height * 0.8);
          stars.addChild(star);
        }
        props.add(stars, { x: stage.left, y: stage.top });
        pet.react({ eyes: "closed", mouth: "flat", brows: "none" }, 2100);
        pet.say(pick(["This one is a thousand years old.", "Fine. I'll be thorough."]), 2200);
        castCircle(pet, at(stage, 0.5, 0.17), stage.width * 0.4, violet, 11_400, { flatten: 0.22, spin: 0.0003 });
        castCircle(pet, at(stage, 0.5, 0.17), stage.width * 0.27, blue, 11_200, { flatten: 0.24, spin: -0.0006 });
        castCircle(pet, at(stage, 0.5, 0.17), stage.width * 0.14, pale, 11_000, { flatten: 0.26, spin: 0.0014 });
        castCircle(pet, { x: pet.x, y: pet.ground - 2 }, 110 * pet.scale, blue, 10_500, { flatten: 0.24 });
        sounds.play("beam");
      },
      tick: (t, deltaMs) => {
        twinkle(deltaMs);
        night.alpha = 0.42 * ease(t);
        pet.pose.hover = ease(t) * high;
        while (gates.length < Math.min(13, Math.floor(t * 14))) {
          const i = gates.length;
          const gate = at(stage, 0.05 + ((i * 5) % 13) * 0.075, 0.12 + (i % 3) * 0.075);
          gates.push(gate);
          castCircle(pet, gate, (42 + (i % 3) * 12) * u, i % 2 ? pale : 0xb3abff, 9000 - i * 70, {
            flatten: 0.36,
            spin: 0.004 * (i % 2 ? 1 : -1),
          });
          pet.effects.charge(gate, 60 * u);
          sounds.play("sparkle");
        }
      },
    },
    {
      // A drizzle first, then a storm, then all of it.
      ms: 6600,
      enter: () => {
        pet.react({ eyes: "half", mouth: "flat", brows: "focused" }, 6600);
        pet.effects.flash(300, 0xeaf6ff, 0.25);
        pet.effects.shake(5, 6400);
      },
      tick: (t, deltaMs) => {
        twinkle(deltaMs);
        pet.pose.hover = high + Math.sin(clock / 260) * 5;
        while (thrown < Math.min(count, Math.floor(Math.pow(t, 1.5) * (count + 2)))) throwSpear();
        if (t > 0.5 && t - deltaMs / 6600 <= 0.5) {
          pet.say(pick(["Rain, with a chance of more rain.", "Did you bring an umbrella? No? Pity."]), 2200);
          pet.effects.flash(200, 0xeaf6ff, 0.2);
        }
      },
    },
    {
      // It stops. And something very big leans out of the middle circle.
      ms: 1700,
      enter: () => {
        pet.react({ eyes: "normal", mouth: "flat", brows: "focused" }, 1700);
        pet.say(pick(["...One more.", "...And the full stop."]), 1500);
        last.scale.set(0);
        props.add(last, at(stage, 0.5, 0.42));
        sounds.play("beam");
      },
      tick: (t, deltaMs) => {
        twinkle(deltaMs);
        pet.pose.hover = high + Math.sin(clock / 260) * 5;
        night.alpha = 0.42 + 0.22 * ease(t);
        const k = easeOut(part(t, 0, 0.7));
        last.scale.set(k * 1.6, k);
        last.position.set(end.x + randomBetween(-2, 2) * t, stage.top + stage.height * (0.52 - 0.08 * easeIn(t)));
        if (Math.random() < 0.6) pet.effects.charge({ x: last.x, y: last.y - stage.height * 0.18 }, 150 * u);
      },
    },
    {
      ms: 1500,
      enter: () => {
        pet.react({ eyes: "wide", mouth: "flat", brows: "angry" }, 1000);
        pet.effects.flash(420, 0xf0f4ff, 0.7);
        sounds.play("bigBoom");
        groundHit(pet, end.x, 2.6, blue);
        lightBeam(pet, { x: end.x, y: stage.floor }, { x: end.x, y: stage.top - 40 }, 120 * u, violet, 1300, pale);
        pet.effects.shake(17, 1100);
        for (let i = 0; i < 12; i++) {
          const side = i % 2 ? 1 : -1;
          const x = end.x + side * (70 + i * 34) * u;
          const tall = randomBetween(110, 230) * u * (1 - i * 0.05);
          const crystal = new Container();
          const point = drawSpear(tall);
          // A spear is drawn point down: these come out of the floor point first.
          point.scale.y = -1;
          point.y = -tall;
          crystal.addChild(point);
          crystal.rotation = side * 0.3;
          crystal.scale.set(0);
          pet.effects.thing(
            crystal,
            { x, y: stage.floor + 4 },
            {
              lifeMs: 1300,
              fade: "end",
              tick: (p) => crystal.scale.set(overshoot((p.maxLifeMs - p.lifeMs - i * 26) / 240)),
            },
          );
        }
      },
      tick: (t, deltaMs) => {
        twinkle(deltaMs);
        last.scale.set(1.6, 1);
        last.y = stage.floor + 14 * u;
        last.alpha = 1 - easeIn(part(t, 0.35, 1));
        pet.pose.hover = high;
      },
    },
    {
      // Silence. And then the ones she actually wanted you to see.
      ms: 7600,
      enter: () => {
        props.remove(last);
        party.live(clock, 0, 0);
        props.add(party.view, { x: stage.left + stage.width * partyX, y: stage.floor + 2 });
        pet.react({ eyes: "normal", mouth: "smile", brows: "none" }, 7600);
        pet.say(
          pick(["They only come every fifty years. Look up.", "We watched these together once. All four of us."]),
          3600,
        );
        eraMeteor(pet, stage, true);
        sounds.play("chime");
      },
      tick: (t, deltaMs) => {
        twinkle(deltaMs);
        pet.pose.hover = high * (1 - 0.7 * ease(t)) + Math.sin(clock / 420) * 4;
        party.live(
          clock,
          ease(part(t, 0.3, 0.38)) * (1 - ease(part(t, 0.72, 0.8))),
          part(t, 0.05, 0.2) * (1 - part(t, 0.86, 1)),
        );
        night.alpha = 0.64 * (1 - ease(part(t, 0.78, 1)));
        for (const star of stars.children) star.alpha *= 1 - part(t, 0.8, 1);
        if (t < 0.66 && Math.random() < deltaMs / 210) eraMeteor(pet, stage, false);
      },
    },
    comeDown(pet, 1700, () => {
      props.remove(party.view);
      props.remove(night);
      props.remove(stars);
      pet.react({ eyes: "half", mouth: "smirk", brows: "none", blush: true }, 1700);
      pet.say(pick(["See you in fifty years, then.", "Mm. Still pretty."]), 2100);
    }),
  ];
};

// --- Ribbit: the lotus ---------------------------------------------------------------

const lotusStorm: Attack = ({ pet, stage, props }) => {
  const pads: { view: Graphics; x: number; up: number }[] = [];
  const hops = 5;
  const flower = lotus(stage.height * 0.36, [0xff9fc4, 0xffc4dc, 0xffeef5]);
  const water: Graphics[] = [];
  const top = stage.height * 0.6;
  let from = { x: pet.x, up: 0 };
  let landed = 0;
  let side = 1;
  let high = 0;
  const climb = (i: number): Point => ({ x: pads[i].x, y: pads[i].up });
  const fireflies = every(110, () => {
    const spark = glow(9, 0xe4ff7a, 0xffffe0);
    const drift = randomBetween(0, TAU);
    pet.effects.thing(spark, at(stage, randomBetween(0.05, 0.95), randomBetween(0.45, 0.95)), {
      vy: -0.04,
      lifeMs: 1700,
      fade: "end",
      tick: (p) => (spark.x += Math.sin(p.lifeMs / 200 + drift) * 0.6),
    });
  });
  return [
    {
      ms: hops * 360 + 200,
      enter: () => {
        side = pet.x < stage.middle ? 1 : -1;
        from = { x: pet.x, up: 0 };
        for (let i = 0; i < hops; i++) {
          const view = new Graphics()
            .moveTo(0, 0)
            .arc(0, 0, 44, -1.25, TAU - 1.65)
            .closePath()
            .fill(0x5cb85a)
            .stroke({ width: 5, color: 0x2f7d3a, join: "round" });
          for (let k = 0; k < 6; k++) {
            const a = -0.9 + k * 0.85;
            view.moveTo(0, 0).lineTo(Math.cos(a) * 34, Math.sin(a) * 34);
          }
          view.stroke({ width: 2.4, color: 0x8fdc84, alpha: 0.9 });
          view.scale.set(0);
          const x = inside(stage, pet.x + side * (i + 1) * stage.width * 0.055 * (i % 2 ? 0.7 : 1.1));
          const up = (top * (i + 1)) / hops;
          pads.push({ view: props.add(view, { x, y: stage.floor - up }), x, up });
        }
        pet.react({ eyes: "happy", mouth: "laugh", brows: "none" }, 2000);
        pet.say(pick(["Stairs are just polite jumps. 🐸", "Hop. Hop. HOP!"]), 1700);
      },
      tick: (t) => {
        const along = Math.min(hops - 0.001, (t * (hops * 360 + 200)) / 360);
        const i = Math.floor(along);
        const k = along - i;
        pads.forEach(({ view }, n) => {
          const open = overshoot(part(along, n - 0.7, n + 0.1));
          view.scale.set(open, open * 0.34);
        });
        const a = i === 0 ? { x: from.x, y: 0 } : climb(i - 1);
        const b = climb(i);
        if (t >= 1 || along >= hops - 0.01) {
          pet.setX(b.x);
          pet.pose.hover = b.y;
        } else {
          pet.setX(a.x + (b.x - a.x) * k);
          pet.pose.hover = a.y + (b.y - a.y) * k + Math.sin(k * Math.PI) * 46;
        }
        pet.pose.scaleY = 1 + Math.sin(k * Math.PI) * 0.12;
        pet.pose.scaleX = 1 - Math.sin(k * Math.PI) * 0.08;
        if (i > landed) {
          landed = i;
          pet.effects.ripple({ x: a.x, y: stage.floor - a.y }, 0x8fdc84, 60);
          sounds.play("boing");
        }
      },
    },
    {
      // Hangs up there for a moment. Regrets nothing.
      ms: 650,
      enter: () => {
        high = pet.pose.hover;
        pet.react({ eyes: "star", mouth: "grin", brows: "focused" }, 900);
      },
      tick: (t) => {
        pet.pose.hover = high + Math.sin(t * Math.PI) * 70;
        pet.pose.spin = easeIn(t) * TAU;
      },
    },
    {
      ms: 330,
      tick: (t) => {
        pet.pose.spin = 0;
        pet.pose.hover = high * (1 - t * t);
        pet.pose.scaleY = 1.25;
        pet.pose.scaleX = 0.85;
      },
    },
    {
      ms: 2800,
      enter: () => {
        pet.pose.hover = 0;
        pet.effects.flash(260, 0xe6ffe0, 0.3);
        groundHit(pet, pet.x, 1.9, 0x8fdc84);
        sounds.play("splash");
        sounds.play("bigBoom");
        // A crown of water jumps up all around.
        for (let i = 0; i < 18; i++) {
          const k = (i - 8.5) / 8.5;
          const tall = (1 - Math.abs(k) * 0.45) * stage.height * 0.42 * randomBetween(0.75, 1);
          const w = 15 * stage.unit;
          const jet = new Graphics()
            .moveTo(-w, 0)
            .quadraticCurveTo(-w * 0.5, -tall * 0.6, k * 40, -tall)
            .quadraticCurveTo(w * 0.7, -tall * 0.6, w, 0)
            .closePath()
            .fill({ color: 0x7fd4ff, alpha: 0.75 })
            .circle(k * 40, -tall, w * 0.7)
            .fill(0xd6f3ff);
          water.push(props.add(jet, { x: pet.x + k * 200 * stage.unit, y: stage.floor }, { front: i % 2 === 0 }));
        }
        props.add(flower.view, { x: pet.x, y: stage.floor + 6 });
        pet.react({ eyes: "happy", mouth: "laugh", brows: "none", blush: true }, 2800);
        pet.say(pick(["Every flood leaves a flower. 🪷", "Ta-da! Ribbit."]), 2500);
        pet.effects.petals({ x: pet.x, y: stage.floor - 200 }, 26, stage.width * 0.25, [0xff9fc4, 0xffeef5, 0xc8f0a8]);
      },
      tick: (t, deltaMs) => {
        for (const [i, jet] of water.entries()) {
          jet.scale.y = Math.max(0, Math.sin(Math.min(1, t * 2.4 - (i % 3) * 0.05) * Math.PI));
          jet.alpha = 1 - part(t, 0.3, 0.42);
        }
        flower.open(part(t, 0.05, 0.42) * (1 - easeIn(part(t, 0.88, 1))));
        pet.pose.hover = ease(part(t, 0.1, 0.35)) * 46 * (1 - ease(part(t, 0.86, 1)));
        pet.pose.scaleX = pet.pose.scaleY = 1;
        fireflies(t, deltaMs);
      },
    },
  ];
};

// --- Waddle: absolute winter ----------------------------------------------------------

/** A cluster of ice: tall crystals with a lit side and a dark one. */
function iceCluster(size: number, lean: number): Graphics {
  const g = new Graphics();
  for (const [dx, k, tilt] of [
    [-0.24, 0.62, -0.16],
    [0.26, 0.7, 0.14],
    [0, 1, 0],
  ]) {
    const x = dx * size * 0.6;
    const h = size * k;
    const w = size * 0.13;
    const tip = x + (tilt + lean) * h;
    const body = (): Graphics =>
      g.poly([
        x - w,
        6,
        x - w * 0.8 + (tip - x) * 0.7,
        -h * 0.74,
        tip,
        -h,
        x + w * 0.9 + (tip - x) * 0.7,
        -h * 0.7,
        x + w,
        6,
      ]);
    body().fill(0x8fd0f5);
    g.poly([
      x - w,
      6,
      x - w * 0.8 + (tip - x) * 0.7,
      -h * 0.74,
      tip,
      -h,
      x - w * 0.1 + (tip - x) * 0.6,
      -h * 0.62,
      x - w * 0.1,
      6,
    ]).fill(0xd9f3ff);
    body().stroke({ width: 2.6, color: 0x4a93cf, join: "round" });
    g.moveTo(x - w * 0.55, -h * 0.12)
      .lineTo(x - w * 0.5 + (tip - x) * 0.45, -h * 0.5)
      .stroke({ width: 2.4, color: 0xffffff, alpha: 0.9, cap: "round" });
  }
  return g;
}

function bigSnowflake(size: number): Graphics {
  const g = new Graphics();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const p = (r: number, off = 0): [number, number] => [Math.cos(a + off) * r * size, Math.sin(a + off) * r * size];
    g.moveTo(0, 0).lineTo(...p(1));
    for (const r of [0.45, 0.7]) {
      g.moveTo(...p(r)).lineTo(...p(r + 0.2, 0.26));
      g.moveTo(...p(r)).lineTo(...p(r + 0.2, -0.26));
    }
  }
  return g
    .stroke({ width: size * 0.035, color: 0xffffff, alpha: 0.9, cap: "round" })
    .circle(0, 0, size * 0.14)
    .stroke({
      width: size * 0.03,
      color: 0xffffff,
      alpha: 0.9,
    });
}

const absoluteWinter: Attack = ({ pet, stage, props }) => {
  const spikes: { view: Graphics; at: number; x: number }[] = [];
  const frost = new Graphics();
  const crest = new Container();
  let shown = 0;
  let throne: Graphics | null = null;
  const lift = stage.height * 0.27;
  const snow = every(34, () => {
    const flake = new Graphics().circle(0, 0, randomBetween(2, 5)).fill({ color: 0xffffff, alpha: 0.9 });
    pet.effects.thing(
      flake,
      { x: randomBetween(stage.left - 200, stage.right), y: stage.top - 10 },
      { vx: randomBetween(0.25, 0.6), vy: randomBetween(0.3, 0.6), lifeMs: 2400, fade: "end" },
    );
  });
  return [
    {
      // A pirouette, faster and faster, and the floor freezes.
      ms: 1300,
      enter: () => {
        props.add(frost);
        pet.react({ eyes: "closed", mouth: "smile", brows: "none" }, 1300);
        pet.say(pick(["Finally, some decent weather. ❄️", "South Pole, I choose you!"]), 1800);
      },
      tick: (t, deltaMs) => {
        pet.pose.scaleX = Math.cos(t * t * TAU * 4);
        snow(t, deltaMs);
        const reach = easeOut(t) * stage.width;
        frost
          .clear()
          .roundRect(pet.x - reach, stage.floor - 5, reach * 2, 9, 4)
          .fill({ color: 0xd9f3ff, alpha: 0.95 })
          .roundRect(pet.x - reach, stage.floor - 5, reach * 2, 3, 2)
          .fill(0xffffff);
      },
    },
    {
      ms: 1900,
      enter: () => {
        pet.pose.scaleX = 1;
        pet.react({ eyes: "wide", mouth: "shout", brows: "focused" }, 1900);
        for (let i = 1; i <= 7; i++)
          for (const s of [-1, 1]) {
            const x = pet.x + s * i * 118 * stage.unit;
            if (x < stage.left - 40 || x > stage.right + 40) continue;
            const view = iceCluster((130 + i * 34 + randomBetween(-20, 20)) * stage.unit, s * 0.14);
            view.scale.set(1, 0);
            spikes.push({ view: props.add(view, { x, y: stage.floor }), at: 0.12 + i * 0.07, x });
          }
        throne = props.add(iceCluster(lift * 1.02, 0), { x: pet.x, y: stage.floor });
        throne.scale.set(1.5, 0);
        const flake = bigSnowflake(stage.height * 0.24);
        crest.addChild(flake);
        crest.alpha = 0;
        props.add(crest, { x: pet.x, y: stage.floor - lift - 50 });
      },
      tick: (t, deltaMs) => {
        snow(t, deltaMs);
        const up = overshoot(part(t, 0, 0.2));
        throne!.scale.y = up;
        pet.pose.hover = lift * 0.9 * up;
        crest.alpha = part(t, 0.25, 0.5) * 0.85;
        crest.rotation += deltaMs * 0.0006;
        spikes.forEach(({ view, at: when, x }, i) => {
          view.scale.y = overshoot(part(t, when, when + 0.12));
          if (i >= shown && t > when) {
            shown = i + 1;
            pet.effects.shake(6, 200);
            pet.effects.sparkles({ x, y: stage.floor - 20 }, 5, 40, [0xffffff, 0xbfe9ff]);
            if (i % 2 === 0) sounds.play("clack");
          }
        });
      },
    },
    {
      // The king of the ice has a moment.
      ms: 1200,
      enter: () => {
        pet.react({ eyes: "half", mouth: "smirk", brows: "sly" }, 1200);
        sounds.play("sparkle");
      },
      tick: (t, deltaMs) => {
        snow(t, deltaMs);
        crest.rotation += deltaMs * 0.0006;
        // A glint runs across every crystal.
        const x = stage.left + stage.width * t;
        if (Math.random() < 0.5)
          pet.effects.sparkles({ x, y: stage.floor - randomBetween(40, 220) * stage.unit }, 2, 14, [0xffffff]);
      },
    },
    comeDown(pet, 2100, () => {
      sounds.play("rubble");
      sounds.play("chime");
      pet.effects.flash(280, 0xe8f7ff, 0.35);
      pet.effects.shake(8, 400);
      for (const { x } of [...spikes, { x: pet.x }]) {
        pet.effects.chips({ x, y: stage.floor - 60 }, 0, -1, 7, [0xd9f3ff, 0x8fd0f5, 0xffffff], 0x4a93cf);
        pet.effects.sparkles({ x, y: stage.floor - 90 }, 5, 60, [0xffffff, 0xbfe9ff]);
      }
      for (const { view } of spikes) props.remove(view);
      if (throne) props.remove(throne);
      props.remove(crest);
      props.remove(frost);
      pet.react({ eyes: "happy", mouth: "smile", brows: "none", blush: true }, 2100);
      pet.say(pick(["Chill out. Literally. 🐧", "Now THAT is room temperature."]), 2200);
    }),
  ];
};

// --- Gloop: the great sage ---------------------------------------------------------------

/**
 * A love letter to every overpowered slime: a voice in its head announces
 * each skill, blades of water, black lightning, sunlight bent through
 * drops of water, and at the end it simply eats everything.
 */
const greatSage: Attack = ({ pet, stage, props }) => {
  const blue = 0x7fd4ff;
  const violet = 0x8f6bff;
  const voice = at(stage, 0.5, 0.13);
  const lenses: { view: Container; to: Point; target: Point }[] = [];
  const sun = new Container();
  const vortex = new Container();
  const arms = new Graphics();
  const inner = new Graphics();
  const dusk = new Graphics().rect(0, 0, stage.width, stage.height).fill(0x0b0a1f);
  const clouds = new Container();
  const array = new Container();
  const dials: Container[] = [];
  let fired = 0;
  let cut = 0;
  let clock = 0;
  const middle = (): Point => ({ x: pet.x, y: stage.floor - pet.pose.hover - pet.character.height * pet.scale * 0.5 });

  const blade = (): void => {
    const s = cut % 2 ? 1 : -1;
    const tilt = randomBetween(-0.5, 0.2);
    const r = randomBetween(62, 92) * stage.unit;
    // A crescent in three layers: a deep edge, clear water and a line of foam.
    const crescent = (g: Graphics, k: number, thick: number): Graphics =>
      g
        .moveTo(-r * 0.2, -r * k)
        .quadraticCurveTo(r * 1.15 * k, 0, -r * 0.2, r * k)
        .quadraticCurveTo(r * (1.15 * k - thick), 0, -r * 0.2, -r * k);
    const view = new Graphics();
    crescent(view, 1.08, 0.86).fill({ color: 0x2f7fd0, alpha: 0.5 });
    crescent(view, 1, 0.62).fill({ color: blue, alpha: 0.9 });
    crescent(view, 0.95, 0.3).fill({ color: 0xe6f8ff, alpha: 0.95 });
    for (const k of [-0.5, -0.18, 0.2, 0.52])
      view
        .moveTo(-r * 0.34, r * k)
        .lineTo(-r * (0.7 + Math.abs(k) * 0.4), r * k * 1.05)
        .stroke({ width: 3 * stage.unit, color: 0xbfe9ff, alpha: 0.7, cap: "round" });
    view.rotation = s > 0 ? tilt : Math.PI - tilt;
    pet.effects.thing(view, middle(), {
      vx: Math.cos(view.rotation) * 1.6 * stage.unit,
      vy: Math.sin(view.rotation) * 1.6 * stage.unit,
      grow: 0.0022,
      lifeMs: 900,
      fade: "end",
      tick: (p) => {
        if (Math.random() < 0.5)
          pet.effects.drip({ x: p.view.x, y: p.view.y + randomBetween(-r, r) * 0.7 }, 0, pick([blue, 0xe6f8ff]));
      },
    });
    cut += 1;
    pet.effects.ring(middle(), 0xe6f8ff, 90 * stage.unit, 320, 3);
    sounds.play(cut % 2 ? "whoosh" : "splash");
    pet.pose.lean = s * 0.16;
  };
  const darkBolt = every(230, () => {
    const x = randomBetween(stage.left + 60, stage.right - 60);
    skyBolt(
      pet,
      { x: x + randomBetween(-90, 90), y: stage.top },
      { x, y: stage.floor },
      9 * stage.unit,
      violet,
      0x120c24,
    );
    pet.effects.ring({ x, y: stage.floor }, violet, 90 * stage.unit, 420, 4, 0.26);
    pet.effects.sparkles({ x, y: stage.floor - 10 }, 5, 30, [violet, 0xc9b8ff, 0x2a1c52]);
    // It crawls along the floor for a moment after it lands.
    for (const way of [-1, 1])
      skyBolt(
        pet,
        { x, y: stage.floor - 4 },
        { x: x + way * randomBetween(60, 130) * stage.unit, y: stage.floor - randomBetween(2, 16) },
        2.6 * stage.unit,
        violet,
        0x120c24,
      );
    if (Math.random() < 0.4) pet.effects.flash(90, 0xb9a6ff, 0.12);
    sounds.play("zap");
  });
  /** Sunlight into a drop, and out of it as a needle of light. */
  const shine = (): void => {
    const lens = lenses[fired % lenses.length];
    fired += 1;
    const from = { x: sun.x, y: sun.y };
    lightBeam(pet, from, lens.view.position, 4, 0xffe9a0, 260);
    const to = { x: lens.target.x + randomBetween(-60, 60), y: stage.floor };
    lightBeam(pet, lens.view.position, to, 11, 0xffd84d, 420);
    pet.effects.ring(to, 0xffe9a0, 90 * stage.unit, 420, 4, 0.26);
    pet.effects.sparkles({ x: to.x, y: to.y - 8 }, 5, 26, [0xffffff, 0xffe28a, 0xffb347]);
    lens.view.scale.set(1.35);
    if (fired % 2) sounds.play("zap");
  };

  /** The storm overhead drifts and flickers. */
  const drift = (deltaMs: number): void => {
    clock += deltaMs;
    clouds.children.forEach((cloud, i) => {
      cloud.x += Math.sin(clock / 900 + i) * 0.012 * deltaMs;
      cloud.alpha = 0.82 + Math.sin(clock / 140 + i * 2.1) * 0.12;
    });
  };

  return [
    {
      // Water blades.
      ms: 3300,
      enter: () => {
        caption(
          pet,
          L("« Notice: enemy found. It is thirst. »", "« Aviso: inimigo encontrado. É a sede. »"),
          voice,
          blue,
          2900,
        );
        castCircle(pet, { x: pet.x, y: stage.floor - 2 }, 92 * stage.unit, blue, 17_500, {
          flatten: 0.26,
          spin: 0.0016,
        });
        castCircle(pet, { x: pet.x, y: stage.floor - 2 }, 150 * stage.unit, 0xbfe9ff, 17_300, {
          flatten: 0.26,
          spin: -0.0008,
        });
        pet.react(FIERCE, 3300);
        sounds.play("chime");
      },
      tick: (t) => {
        pet.pose.hover = ease(part(t, 0, 0.35)) * 70 * stage.unit;
        // Water winds up around it before the first cut.
        if (t < 0.42) {
          const a = t * 34;
          const home = middle();
          const reach = (120 - t * 150) * stage.unit;
          for (const turn of [0, Math.PI])
            pet.effects.sparkles(
              { x: home.x + Math.cos(a + turn) * reach, y: home.y + Math.sin(a + turn) * reach * 0.5 },
              1,
              5,
              [blue, 0xe6f8ff],
            );
        }
        while (t > 0.42 && cut < Math.min(12, Math.floor((t - 0.42) * 22))) blade();
      },
    },
    {
      // Black lightning.
      ms: 3000,
      enter: () => {
        pet.pose.lean = 0;
        caption(pet, L("« Skill: Black Lightning. »", "« Habilidade: Raio Negro. »"), voice, violet, 2700);
        pet.react({ eyes: "wide", mouth: "smirk", brows: "focused" }, 3000);
        dusk.alpha = 0;
        props.add(dusk, { x: stage.left, y: stage.top });
        // A lid of cloud, dark on top and lit from below.
        for (let i = 0; i < 13; i++) {
          const cloud = new Graphics();
          for (const [dy, color] of [
            [10, 0x5a4a9c],
            [0, 0x241d45],
          ] as const)
            for (const [dx, r] of [
              [-62, 40],
              [-14, 58],
              [44, 46],
              [86, 30],
            ])
              cloud.circle(dx * stage.unit, dy * stage.unit, r * stage.unit).fill(color);
          cloud.position.set((stage.width * i) / 12, randomBetween(-16, 14) * stage.unit);
          clouds.addChild(cloud);
        }
        props.add(clouds, { x: stage.left, y: stage.top - 120 * stage.unit });
        sounds.play("boom");
        pet.effects.shake(5, 2700);
      },
      tick: (t, deltaMs) => {
        drift(deltaMs);
        dusk.alpha = 0.6 * ease(part(t, 0, 0.18));
        clouds.y = stage.top - 120 * (1 - easeOut(part(t, 0, 0.25))) * stage.unit;
        if (t > 0.16 && t < 0.9) darkBolt(t, deltaMs);
        pet.pose.hover = (70 + Math.sin(t * 12) * 6) * stage.unit;
      },
    },
    {
      // Drops of water rise into the sky, and line up under the sun.
      ms: 2800,
      enter: () => {
        caption(
          pet,
          L("« Calculating angles of light... done. »", "« Calculando os ângulos da luz... pronto. »"),
          voice,
          0xffd84d,
          2600,
        );
        sun.addChild(glow(120 * stage.unit, 0xffd84d, 0xfffbe0));
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * TAU;
          const ray = new Graphics().poly([-6, -60, 6, -60, 0, -150]).fill({ color: 0xffe9a0, alpha: 0.5 });
          ray.rotation = a;
          ray.scale.set(stage.unit);
          sun.addChild(ray);
        }
        sun.scale.set(0);
        props.add(sun, at(stage, 0.5, 0.04));
        for (let i = 0; i < 11; i++) {
          const view = new Container();
          const r = (i % 2 ? 19 : 25) * stage.unit;
          view.addChild(
            new Graphics()
              .circle(0, 0, r * 1.5)
              .fill({ color: blue, alpha: 0.16 })
              .circle(0, 0, r)
              .fill({ color: 0xbfe9ff, alpha: 0.72 })
              .stroke({ width: 2.4, color: 0x4aa6e0 })
              .ellipse(0, r * 0.35, r * 0.62, r * 0.32)
              .fill({ color: 0x7fd4ff, alpha: 0.7 })
              .ellipse(-r * 0.34, -r * 0.4, r * 0.3, r * 0.2)
              .fill(0xffffff),
          );
          const x = 0.08 + i * 0.084;
          const to = at(stage, x, 0.3 + Math.abs(i - 5) * 0.022 + (i % 2) * 0.05);
          lenses.push({
            view: props.add(view, middle()),
            to,
            target: { x: to.x + randomBetween(-90, 90), y: stage.floor },
          });
        }
        // The sums, written across the sky: one dial over every other drop, and the lines between them.
        const lines = new Graphics();
        lenses.forEach(({ to }, i) => {
          if (i) lines.lineTo(to.x, to.y);
          else lines.moveTo(to.x, to.y);
        });
        lines.stroke({ width: 1.6 * stage.unit, color: 0xffe9a0, alpha: 0.55 });
        array.addChild(lines);
        lenses.forEach(({ to }, i) => {
          const dial = spellCircle((i % 2 ? 34 : 46) * stage.unit, i % 2 ? 0xbfe9ff : 0xffe28a);
          dial.position.set(to.x, to.y);
          dials.push(dial);
          array.addChild(dial);
        });
        array.alpha = 0;
        props.add(array);
        sounds.play("chime");
      },
      tick: (t, deltaMs) => {
        drift(deltaMs);
        // The clouds part, and the light comes back.
        dusk.alpha = 0.6 - 0.32 * ease(part(t, 0, 0.5));
        clouds.alpha = 1 - ease(part(t, 0, 0.4));
        array.alpha = ease(part(t, 0.5, 0.85)) * 0.9;
        dials.forEach((dial, i) => {
          dial.scale.set(overshoot(part(t, 0.45 + i * 0.03, 0.62 + i * 0.03)));
          dial.rotation += deltaMs * (i % 2 ? -0.0014 : 0.001);
        });
        sun.scale.set(easeOut(t));
        sun.rotation += deltaMs * 0.0002;
        const home = middle();
        lenses.forEach(({ view, to }, i) => {
          const k = easeOut(part(t, i * 0.035, 0.5 + i * 0.035));
          view.position.set(home.x + (to.x - home.x) * k, home.y + (to.y - home.y) * k);
        });
      },
    },
    {
      ms: 4300,
      enter: () => {
        props.remove(clouds);
        pet.react({ eyes: "half", mouth: "smirk", brows: "sly" }, 4300);
        pet.say(pick(["It's just water and sunlight. Oops.", "I read about lenses once."]), 2000);
        pet.effects.flash(320, 0xfff3c4, 0.3);
        pet.effects.shake(5, 4000);
        sounds.play("beam");
      },
      tick: (t, deltaMs) => {
        // One at a time, so you can follow them. Then all of them.
        while (fired < Math.min(52, Math.floor(Math.pow(t, 1.35) * 55))) shine();
        dials.forEach((dial, i) => (dial.rotation += deltaMs * (i % 2 ? -0.0014 : 0.001) * (1 + t * 3)));
        for (const [i, { view, to }] of lenses.entries()) {
          view.scale.set(view.scale.x + (1 - view.scale.x) * 0.12);
          view.y = to.y + Math.sin(t * 12 + i) * 5;
        }
        sun.rotation += deltaMs * 0.0002;
        sun.scale.set(1 + Math.sin(t * 60) * 0.04);
      },
    },
    {
      // And whatever is left, it eats.
      ms: 3800,
      enter: () => {
        caption(
          pet,
          L("« Skill: Predator. Bon appétit. »", "« Habilidade: Predador. Bom apetite. »"),
          voice,
          violet,
          3300,
        );
        const r = 100 * stage.unit;
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * TAU;
          for (let k = 0; k <= 14; k++) {
            const turn = a + k * 0.26;
            const far = r * (0.42 + k * 0.085);
            if (k === 0) arms.moveTo(Math.cos(turn) * far, Math.sin(turn) * far);
            else arms.lineTo(Math.cos(turn) * far, Math.sin(turn) * far);
          }
        }
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * TAU;
          for (let k = 0; k <= 10; k++) {
            const turn = a + k * 0.3;
            const far = r * (0.5 + k * 0.07);
            if (k === 0) inner.moveTo(Math.cos(turn) * far, Math.sin(turn) * far);
            else inner.lineTo(Math.cos(turn) * far, Math.sin(turn) * far);
          }
        }
        inner.stroke({ width: 4 * stage.unit, color: 0xe6dcff, alpha: 0.8, cap: "round", join: "round" });
        arms.stroke({ width: 13 * stage.unit, color: violet, alpha: 0.75, cap: "round", join: "round" });
        vortex.addChild(
          new Graphics().circle(0, 0, r * 1.7).fill({ color: violet, alpha: 0.14 }),
          arms,
          inner,
          new Graphics()
            .circle(0, 0, r * 0.62)
            .fill(0x0c0718)
            .stroke({ width: 6, color: 0xc9b8ff })
            .circle(0, 0, r * 0.74)
            .stroke({ width: 2, color: 0xffe9a0, alpha: 0.7 }),
        );
        vortex.scale.set(0);
        props.add(vortex, { ...middle(), y: middle().y - r * 1.9 });
        pet.react({ eyes: "wide", mouth: "inhale", brows: "focused" }, 3000);
        pet.effects.shake(7, 2700);
        sounds.play("gather");
        sounds.play("beam");
      },
      tick: (t, deltaMs) => {
        arms.rotation += deltaMs * 0.009;
        inner.rotation += deltaMs * 0.015;
        array.alpha = 0.9 * (1 - part(t, 0.05, 0.3));
        dusk.alpha = 0.28 + 0.3 * Math.sin(part(t, 0, 0.9) * Math.PI);
        const home = middle();
        const swallow = easeIn(part(t, 0.72, 0.9));
        vortex.scale.set(overshoot(part(t, 0, 0.2)) * (1 - swallow));
        vortex.y += (home.y - vortex.y) * swallow;
        // The sky, the drops, the light: everything bends towards it.
        for (const { view } of lenses) {
          view.x += (vortex.x - view.x) * 0.004 * deltaMs * part(t, 0.15, 0.5);
          view.y += (vortex.y - view.y) * 0.004 * deltaMs * part(t, 0.15, 0.5);
          view.scale.set(1 - part(t, 0.4, 0.62));
        }
        sun.scale.set(1 - easeIn(part(t, 0.1, 0.5)));
        if (t < 0.68)
          for (let i = 0; i < 3; i++) {
            const from = at(stage, Math.random(), Math.random());
            const life = randomBetween(380, 620);
            const speck = new Graphics()
              .circle(0, 0, randomBetween(2, 5))
              .fill(pick([blue, violet, 0xffe9a0, 0xffffff]));
            pet.effects.thing(speck, from, {
              vx: (vortex.x - from.x) / life,
              vy: (vortex.y - from.y) / life,
              grow: -0.001,
              lifeMs: life,
            });
          }
        const full = part(t, 0.88, 1);
        pet.pose.scaleX = 1 + Math.sin(full * Math.PI) * 0.4;
        pet.pose.scaleY = 1 - Math.sin(full * Math.PI) * 0.16;
      },
    },
    comeDown(pet, 3000, () => {
      props.remove(dusk);
      props.remove(array);
      sounds.play("gulp");
      sounds.play("levelUp");
      const home = middle();
      pet.effects.ring(home, violet, 200 * stage.unit, 600, 5);
      pet.effects.ring(home, blue, 300 * stage.unit, 800, 3);
      pet.effects.sparkles(home, 22, 70, [blue, violet, 0xffffff]);
      caption(
        pet,
        L("« Skill acquired: Hydration EX. »", "« Habilidade adquirida: Hidratação EX. »"),
        voice,
        blue,
        2800,
      );
      pet.react({ eyes: "happy", mouth: "smile", brows: "none", blush: true }, 3000);
      pet.say(pick(["I'm not a bad slime. Just a full one. 💧", "Tasted like thunder. Seven out of ten."]), 2900);
    }),
  ];
};

// --- Wisp: a hundred seals ----------------------------------------------------------------

const hundredSeals: Attack = ({ pet, stage, props }) => {
  const moon = new Container();
  const seals: { view: Container; row: number; turn: number }[] = [];
  const flames: { view: Container; turn: number }[] = [];
  const cyan = [0x35d6c4, 0x9ff5e6, 0xffffff] as const;
  const stamp = new Container();
  const lift = stage.height * 0.16;
  const heart = (): Point => ({ x: pet.x, y: stage.floor - pet.pose.hover - 60 });
  let clock = 0;
  let stamped = false;
  const spin = (deltaMs: number, reach: number): void => {
    clock += deltaMs;
    const home = heart();
    for (const { view, row, turn } of seals) {
      const a = turn + clock * 0.0032;
      const depth = Math.sin(a);
      view.position.set(
        home.x + Math.cos(a) * reach * (0.75 + row * 0.12),
        home.y + 70 - row * 46 * stage.unit + depth * 16,
      );
      view.scale.set(
        (3.1 + depth * 0.8) * stage.unit * Math.max(0.25, Math.abs(Math.cos(a + 1.2))),
        (3.1 + depth * 0.8) * stage.unit,
      );
      view.alpha = 0.72 + depth * 0.28;
    }
    for (const { view, turn } of flames) {
      const a = turn - clock * 0.0014;
      view.position.set(home.x + Math.cos(a) * reach * 1.75, home.y + 20 + Math.sin(a) * reach * 0.55);
      view.scale.set(0.85 + Math.sin(clock / 90 + turn * 3) * 0.12, 1 + Math.sin(clock / 70 + turn * 5) * 0.14);
    }
  };
  return [
    {
      ms: 1600,
      enter: () => {
        const r = stage.height * 0.27;
        moon.addChild(
          new Graphics()
            .circle(0, 0, r * 1.35)
            .fill({ color: 0xfff0b8, alpha: 0.1 })
            .circle(0, 0, r * 1.16)
            .fill({ color: 0xfff0b8, alpha: 0.16 })
            .circle(0, 0, r)
            .fill(0xfff4cf)
            .circle(-r * 0.36, -r * 0.24, r * 0.2)
            .circle(r * 0.32, r * 0.3, r * 0.26)
            .circle(r * 0.22, -r * 0.46, r * 0.11)
            .circle(-r * 0.28, r * 0.46, r * 0.13)
            .fill({ color: 0xe9d59a, alpha: 0.8 }),
        );
        props.add(moon, { x: pet.x, y: stage.floor + r });
        pet.react({ eyes: "closed", mouth: "smirk", brows: "none" }, 1500);
        pet.say(pick(["Midnight. My favourite hour. 🌙", "You called the seventh one. Too late now."]), 1900);
        sounds.play("chime");
      },
      tick: (t) => {
        moon.y = stage.floor + stage.height * (0.27 - 0.62 * easeOut(t));
        pet.pose.hover = ease(t) * lift;
      },
    },
    {
      ms: 2900,
      enter: () => {
        for (let i = 0; i < 40; i++) {
          const view = drawSeal();
          view.scale.set(0);
          const row = i % 5;
          seals.push({
            view: props.add(view, heart(), { front: i % 2 === 0 }),
            row,
            turn: (i / 40) * TAU * 5 + row * 0.4,
          });
        }
        for (let i = 0; i < 8; i++)
          flames.push({ view: props.add(flame(26 * stage.unit, cyan), heart()), turn: (i / 8) * TAU });
        pet.react({ eyes: "half", mouth: "smirk", brows: "sly" }, 2900);
        sounds.play("whoosh");
      },
      tick: (t, deltaMs) => {
        spin(deltaMs, 120 * stage.unit * easeOut(part(t, 0, 0.35)) * (1 + 0.35 * Math.sin(part(t, 0.4, 1) * Math.PI)));
        pet.pose.hover = lift + Math.sin(t * 10) * 8;
        if (Math.random() < 0.25) pet.effects.sparkles(heart(), 1, 150 * stage.unit, cyan);
      },
    },
    {
      // Every seal at once, and the big one on top.
      ms: 1500,
      enter: () => {
        for (const { view } of seals) {
          const a = Math.random() * TAU;
          const paper = drawSeal();
          paper.scale.set(3 * stage.unit);
          pet.effects.thing(paper, view.position, {
            vx: Math.cos(a) * randomBetween(0.6, 1.5),
            vy: Math.sin(a) * randomBetween(0.4, 1.1),
            spin: randomBetween(-0.012, 0.012),
            drag: 0.998,
            lifeMs: randomBetween(900, 1400),
            fade: "end",
          });
          props.remove(view);
        }
        seals.length = 0;
        const size = stage.height * 0.4;
        const ink = 0xc8233f;
        const paper = drawSeal({ width: 0.35, color: ink });
        paper.scale.set(size / 13);
        stamp.addChild(glow(size * 0.9, 0xff5a72, 0xffe6ea), paper);
        stamp.scale.set(3);
        stamp.alpha = 0;
        props.add(stamp, { x: pet.x, y: stage.top + stage.height * 0.4 }, { front: true });
        pet.react({ eyes: "wide", mouth: "grin", brows: "focused" }, 1500);
      },
      tick: (t, deltaMs) => {
        spin(deltaMs, 120 * stage.unit * (1 + t * 0.6));
        const slam = easeIn(part(t, 0, 0.22));
        stamp.scale.set(3 - 2 * slam);
        stamp.alpha = slam * (1 - part(t, 0.7, 1));
        stamp.rotation = 0.3 * (1 - slam) - 0.05;
        if (t > 0.22 && !stamped) {
          stamped = true;
          pet.effects.flash(280, 0xffd9df, 0.35);
          sounds.play("bigBoom");
          groundHit(pet, pet.x, 1.8, 0xff5a72);
        }
      },
    },
    comeDown(pet, 2400, () => {
      props.remove(stamp);
      const home = heart();
      for (const { view } of flames) {
        // The flames find their lanterns, and go home.
        const lantern = new Container();
        lantern.addChild(
          glow(46 * stage.unit, 0xffb347, 0xffe9a8),
          new Graphics()
            .roundRect(-13, -17, 26, 34, 9)
            .fill(0xfff0c9)
            .stroke({ width: 2.4, color: 0x8a2d2d })
            .rect(-9, -21, 18, 5)
            .rect(-9, 16, 18, 5)
            .fill(0x8a2d2d),
        );
        pet.effects.thing(lantern, view.position, {
          vx: (view.x - home.x) * 0.00025,
          vy: -randomBetween(0.1, 0.2),
          lifeMs: 2300,
          fade: "end",
        });
        props.remove(view);
      }
      flames.length = 0;
      pet.effects.thing(
        new Container(),
        { x: 0, y: 0 },
        {
          lifeMs: 2350,
          tick: (p) => {
            if (!moon.destroyed) moon.alpha = Math.min(1, p.lifeMs / 700);
          },
        },
      );
      pet.react({ eyes: "happy", mouth: "laugh", brows: "none", blush: true }, 2400);
      pet.say(pick(["Sealed. You can thank me in donuts. 🍩", "Don't peel that one off. Seriously."]), 2300);
    }),
  ];
};

// --- Pebble: the mountain --------------------------------------------------------------------

/** A column of basalt with a lit face, a dark one and a mossy top. */
function pillar(width: number, height: number, gem: number): Graphics {
  const w = width / 2;
  const cap = width * 0.2;
  const g = new Graphics()
    .poly([-w, -height, -w * 0.3, -height + cap, -w * 0.3, 20, -w, 20])
    .fill(0xaab3c2)
    .poly([-w * 0.3, -height + cap, w * 0.45, -height + cap, w * 0.45, 20, -w * 0.3, 20])
    .fill(0x8a93a5)
    .poly([w * 0.45, -height + cap, w, -height, w, 20, w * 0.45, 20])
    .fill(0x687085)
    .poly([
      -w,
      -height,
      -w * 0.4,
      -height - cap * 0.8,
      w * 0.5,
      -height - cap * 0.8,
      w,
      -height,
      w * 0.45,
      -height + cap,
      -w * 0.3,
      -height + cap,
    ])
    .fill(0x86c96a);
  for (let y = -height + cap * 2.4; y < -20; y += width * 0.95)
    g.moveTo(-w * 0.95, y - cap * 0.6)
      .lineTo(-w * 0.3, y)
      .lineTo(w * 0.45, y)
      .lineTo(w * 0.95, y - cap * 0.6);
  g.stroke({ width: 2, color: 0x4e5461, alpha: 0.5 });
  const y = -height * 0.5;
  const r = width * 0.17;
  g.poly([0, y - r * 1.5, r, y - r * 0.3, 0, y + r * 1.5, -r, y - r * 0.3])
    .fill(gem)
    .poly([0, y - r * 1.5, 0, y + r * 1.5, -r, y - r * 0.3])
    .fill({ color: 0xffffff, alpha: 0.45 });
  return g
    .poly([-w, -height, -w * 0.4, -height - cap * 0.8, w * 0.5, -height - cap * 0.8, w, -height, w, 20, -w, 20])
    .stroke({ width: 3, color: 0x3d4352, join: "round" });
}

const bornMountain: Attack = ({ pet, stage, props }) => {
  const pillars: { view: Graphics; at: number; x: number; tall: number }[] = [];
  let shown = 0;
  const peak = stage.height * 0.52;
  const gems = [0xff7fae, 0x7fd4ff, 0xffd166, 0x9be36f, 0xb59cff];
  return [
    {
      ms: 1300,
      enter: () => {
        pet.effects.shake(5, 1300);
        pet.say(pick(["...Hm. ...Okay.", "...I have been still for a very long time."]), 1700);
        sounds.play("rubble");
      },
      tick: () => {
        if (Math.random() < 0.3)
          pet.effects.dust({ x: randomBetween(stage.left, stage.right), y: stage.floor }, 0, -1, 2, 30);
      },
    },
    {
      ms: 2300,
      enter: () => {
        const width = 104 * stage.unit;
        for (let i = 8; i >= 0; i--)
          for (const s of i ? [-1, 1] : [1]) {
            const x = pet.x + s * i * width * 0.94;
            if (x < stage.left - width || x > stage.right + width) continue;
            const tall = Math.max(60, peak * Math.exp(-((i / 3.4) ** 2)) + randomBetween(-24, 24) * (i ? 1 : 0));
            const view = pillar(width, tall, gems[i % gems.length]);
            pillars.push({ view: props.add(view, { x, y: stage.floor + tall + 40 }), at: (8 - i) * 0.075, x, tall });
          }
        pet.react({ eyes: "normal", mouth: "flat", brows: "none" }, 2300);
      },
      tick: (t) => {
        pillars.forEach(({ view, at: when, x, tall }, i) => {
          const k = overshoot(part(t, when, when + 0.16));
          view.y = stage.floor + (tall + 40) * (1 - k);
          if (i >= shown && t > when) {
            shown = i + 1;
            pet.effects.dust({ x, y: stage.floor }, 0, -1, 4, 50);
            pet.effects.shake(8, 240);
            if (i % 2 === 0) sounds.play("thud");
          }
          // The last one is right under it. It doesn't even look down.
          if (i === pillars.length - 1)
            pet.pose.hover = Math.max(0, tall + 10 - (view.y - stage.floor)) * (k > 0.02 ? 1 : 0);
        });
      },
    },
    {
      ms: 1700,
      enter: () => {
        const top = { x: pet.x, y: stage.floor - pet.pose.hover - 40 };
        const sun = props.add(glow(stage.height * 0.34, 0xffd98a, 0xfff6dc), top);
        sun.alpha = 0;
        pet.effects.thing(
          new Container(),
          { x: 0, y: 0 },
          {
            lifeMs: 1650,
            tick: (p) => {
              if (!sun.destroyed) sun.alpha = Math.min(1, (p.maxLifeMs - p.lifeMs) / 400, p.lifeMs / 200);
            },
          },
        );
        for (const { x, tall } of pillars)
          pet.effects.sparkles({ x, y: stage.floor - tall * 0.5 }, 3, 16, [0xffffff, ...gems]);
        pet.react({ eyes: "sparkle", mouth: "smile", brows: "none" }, 1700);
        pet.say(pick(["...I can see your house from here.", "...Mountain. That was the plan all along."]), 1900);
        sounds.play("fanfare");
      },
    },
    {
      ms: 1000,
      enter: () => {
        sounds.play("rubble");
        sounds.play("bigBoom");
        pet.effects.shake(11, 900);
        for (const { x, tall } of pillars)
          for (const k of [0.3, 0.8]) pet.effects.chips({ x, y: stage.floor - tall * k }, 0, -1, 5);
      },
      tick: (t) => {
        for (const { view, tall } of pillars) {
          view.y = stage.floor + easeIn(t) * (tall + 60);
          view.x += Math.sin(t * 60 + tall) * 1.5;
        }
        pet.pose.hover = (peak + 10) * (1 - easeIn(t));
      },
    },
    {
      ms: 1700,
      enter: () => {
        pet.pose.hover = 0;
        groundHit(pet, pet.x, 1.7, 0xc9d2e3);
        sounds.play("thud");
        pet.react({ eyes: "normal", mouth: "smile", brows: "none", blush: true }, 1700);
        pet.say(
          pick(["...That was exciting. See you in a million years.", "...I moved. Don't tell the others."]),
          2300,
        );
      },
    },
  ];
};

// --- Aracnídeo: the web of stars -----------------------------------------------------------------

const webOfStars: Attack = ({ pet, stage, props }) => {
  const web = new Graphics();
  const thread = new Graphics();
  const holder = new Container();
  const spokes = 14;
  const rings = 8;
  const radius = stage.height * 0.5;
  const lift = stage.height * 0.4;
  /** Slightly uneven, like a real one. */
  const reach = Array.from({ length: spokes }, () => randomBetween(0.9, 1.12));
  const knot = (i: number, r: number): Point => {
    const n = i % spokes;
    const a = (n / spokes) * TAU + 0.12;
    return { x: Math.cos(a) * r * radius * reach[n], y: Math.sin(a) * r * radius * reach[n] };
  };
  const weave = (t: number): void => {
    web.clear();
    for (let i = 0; i < spokes; i++) {
      const k = easeOut(part(t, i * 0.018, 0.2 + i * 0.018));
      const end = knot(i, k * 1.12);
      web.moveTo(0, 0).lineTo(end.x, end.y);
    }
    web.stroke({ width: 3, color: 0xf0eaff, alpha: 0.95 });
    // Round and round, from the middle out, sagging between the spokes.
    const total = rings * spokes;
    const done = part(t, 0.3, 1) * total;
    for (let n = 0; n < done; n++) {
      const r = 0.12 + 0.88 * (n / total);
      const a = knot(n, r);
      const b = knot(n + 1, 0.12 + 0.88 * ((n + 1) / total));
      web.moveTo(a.x, a.y).quadraticCurveTo(((a.x + b.x) / 2) * 0.9, ((a.y + b.y) / 2) * 0.9, b.x, b.y);
    }
    web.stroke({ width: 2, color: 0xcdbcff, alpha: 0.9 });
  };
  const center = { x: pet.x, y: stage.floor - lift - 40 };
  return [
    {
      ms: 1000,
      enter: () => {
        center.x = clamp(pet.x, stage.left + stage.width * 0.3, stage.right - stage.width * 0.3);
        props.add(thread);
        pet.react({ eyes: "happy", mouth: "grin", brows: "none" }, 1000);
        pet.say(pick(["Going up! 🕷️", "Hold my yarn."]), 1500);
        sounds.play("whoosh");
      },
      tick: (t) => {
        pet.setX(pet.x + (center.x - pet.x) * 0.12);
        pet.pose.hover = ease(t) * lift;
        const y = stage.floor - pet.pose.hover - 70;
        thread.clear().moveTo(pet.x, stage.top).lineTo(pet.x, y).stroke({ width: 2.4, color: 0xf0eaff, alpha: 0.9 });
      },
    },
    {
      ms: 2500,
      enter: () => {
        holder.addChild(web);
        props.add(holder, center);
        pet.react({ eyes: "normal", mouth: "smile", brows: "focused" }, 2500);
      },
      tick: (t) => {
        weave(t);
        // It dances along as it weaves.
        const a = part(t, 0.3, 1) * rings * TAU * 0.5;
        const r = 30 * Math.sin(t * Math.PI);
        pet.setX(center.x + Math.cos(a) * r);
        pet.pose.hover = lift + Math.sin(a) * r * 0.6;
        pet.pose.lean = Math.sin(a) * 0.14;
        if (Math.random() < 0.12) sounds.play("click");
      },
    },
    {
      // The dew catches the light, and the web turns into a night sky.
      ms: 2000,
      enter: () => {
        for (let i = 0; i < 46; i++) {
          const n = Math.floor(randomBetween(0, spokes));
          const p = knot(n, randomBetween(0.2, 1));
          const drop = glow(randomBetween(7, 15) * stage.unit, pick([0x46d3c3, 0xffc45c, 0xa58be8, 0xff9fd0]));
          const beat = randomBetween(0, TAU);
          pet.effects.thing(
            drop,
            { x: center.x + p.x, y: center.y + p.y },
            {
              lifeMs: 1950,
              fade: "none",
              tick: (q) => {
                const age = q.maxLifeMs - q.lifeMs;
                drop.scale.set((0.8 + Math.sin(age / 130 + beat) * 0.35) * easeOut(part(age, i * 12, i * 12 + 260)));
              },
            },
          );
        }
        pet.react({ eyes: "star", mouth: "laugh", brows: "raised" }, 2000);
        pet.say(pick(["Caught every star. By hand. By eight hands.", "Look! I made us a sky! ✨"]), 2000);
        sounds.play("chime");
      },
      tick: (() => {
        const pulse = every(420, () => pet.effects.ring(center, 0xcdbcff, radius, 800, 4));
        return (t: number, deltaMs: number) => {
          pulse(t, deltaMs);
          pet.pose.lean *= 0.9;
          holder.rotation = Math.sin(t * 6) * 0.012;
        };
      })(),
    },
    {
      // Pulled tight... and let go.
      ms: 900,
      tick: (t) => {
        const pull = easeIn(t);
        holder.scale.set(1 - pull * 0.94);
        holder.rotation = pull * 5;
        pet.pose.scaleX = pet.pose.scaleY = 1 - pull * 0.12;
      },
    },
    comeDown(pet, 2200, () => {
      props.remove(holder);
      props.remove(thread);
      pet.pose.scaleX = pet.pose.scaleY = 1;
      sounds.play("firework");
      sounds.play("boing");
      pet.effects.flash(260, 0xeae2ff, 0.32);
      for (let i = 0; i < 34; i++) {
        const a = (i / 34) * TAU;
        const strand = new Graphics()
          .moveTo(0, 0)
          .quadraticCurveTo(26, randomBetween(-12, 12), 56, 0)
          .stroke({ width: 2.6, color: pick([0xf0eaff, 0xcdbcff, 0x46d3c3]), cap: "round" });
        strand.rotation = a;
        const speed = randomBetween(0.5, 1.1);
        pet.effects.thing(strand, center, {
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          drag: 0.997,
          gravity: 0.0004,
          lifeMs: 1300,
        });
      }
      pet.effects.sparkles(center, 26, 120, [0xffc45c, 0x46d3c3, 0xffffff, 0xa58be8]);
      pet.react({ eyes: "happy", mouth: "laugh", brows: "none", blush: true }, 2200);
      pet.say(pick(["All eight hands are clapping! 👏", "And not a single knot!"]), 2200);
    }),
  ];
};

// --- Nix: nine foxfires --------------------------------------------------------------------------

const nineFoxfires: Attack = ({ pet, stage, props }) => {
  const fires: { view: Container; lit: number }[] = [];
  const spirit = new Container();
  const veil = new AlphaFilter({ alpha: 0 });
  const orange = [0xff8a3d, 0xffd27a, 0xffffff] as const;
  const blue = [0x4aa6ff, 0xa8e0ff, 0xffffff] as const;
  let clock = 0;
  let lit = 0;
  let sent = 0;
  const heart = (): Point => ({ x: pet.x, y: stage.floor - pet.pose.hover - 50 });
  const place = (spin: number, reach: number): void => {
    const home = heart();
    fires.forEach(({ view, lit: on }, i) => {
      const a = Math.PI + ((i + 0.5) / 9) * Math.PI + spin;
      view.position.set(home.x + Math.cos(a) * reach * 1.25, home.y + Math.sin(a) * reach);
      const flicker = 1 + Math.sin(clock / 70 + i * 2) * 0.12;
      view.scale.set(on * (2 - flicker), on * flicker);
    });
  };
  /** A flame that opens into a flower of fire. */
  const bloom = (where: Point, colors: readonly [number, number, number]): void => {
    pet.effects.ring(where, colors[1], 130 * stage.unit, 500, 5);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU;
      const petal = flame((i % 2 ? 15 : 24) * stage.unit, colors);
      petal.rotation = a + Math.PI / 2;
      pet.effects.thing(petal, where, {
        vx: Math.cos(a) * 0.34 * stage.unit,
        vy: Math.sin(a) * 0.34 * stage.unit,
        drag: 0.9975,
        grow: -0.0005,
        lifeMs: 1000,
      });
    }
    sounds.play("firework");
  };
  return [
    {
      // One, two, three... nine.
      ms: 1700,
      enter: () => {
        for (let i = 0; i < 9; i++)
          fires.push({ view: props.add(flame(30 * stage.unit, i % 2 ? blue : orange), heart()), lit: 0 });
        pet.react({ eyes: "closed", mouth: "smile", brows: "none" }, 1700);
        pet.say(pick(["Shh. Count with me. 🔥", "One for each tail."]), 1700);
        place(0, 130 * stage.unit);
      },
      tick: (t, deltaMs) => {
        clock += deltaMs;
        fires.forEach((fire, i) => {
          fire.lit = overshoot(part(t, i * 0.085, i * 0.085 + 0.16));
          if (i >= lit && t > i * 0.085) {
            lit = i + 1;
            sounds.play("pop");
          }
        });
        place(0, 130 * stage.unit);
      },
    },
    {
      // Behind it stands something much older.
      ms: 2000,
      enter: () => {
        const body = bodyOf(pet.character);
        pet.character.growth?.apply(body, 99, true);
        const look = faceOf(pet.character);
        look.show({ eyes: "half", mouth: "smirk", brows: "focused" });
        spirit.addChild(body, look);
        spirit.filters = [veil];
        spirit.filterArea = new Rectangle(-400, -500, 800, 700); // All nine tails, wherever they sway.
        spirit.scale.set((stage.height * 0.62) / pet.character.height);
        props.add(spirit, { x: pet.x, y: stage.floor + 120 });
        // Drawn before the fires, so they burn in front of it.
        for (const { view } of fires) view.parent?.addChild(view);
        pet.react({ eyes: "normal", mouth: "smirk", brows: "focused" }, 2000);
        sounds.play("beam");
      },
      tick: (t, deltaMs) => {
        clock += deltaMs;
        veil.alpha = 0.62 * easeOut(part(t, 0, 0.5));
        spirit.y = stage.floor + 120 * (1 - easeOut(t));
        pet.pose.hover = ease(part(t, 0, 0.5)) * 50;
        place(easeIn(t) * TAU, (130 + 80 * t) * stage.unit);
        if (Math.random() < 0.4) pet.effects.sparkles(heart(), 1, 200 * stage.unit, [0xffd27a, 0xa8e0ff, 0xffffff]);
      },
    },
    {
      ms: 2100,
      enter: () => {
        pet.react({ eyes: "wide", mouth: "shout", brows: "focused" }, 1500);
        pet.effects.shake(4, 1800);
      },
      tick: (t, deltaMs) => {
        clock += deltaMs;
        while (sent < Math.min(9, Math.floor(t * 12))) {
          const { view } = fires[sent];
          const colors = sent % 2 ? blue : orange;
          const to = at(stage, 0.1 + ((sent * 4) % 9) * 0.1, 0.16 + (sent % 3) * 0.12);
          const from = { x: view.x, y: view.y };
          const shot = flame(30 * stage.unit, colors);
          shot.rotation = Math.atan2(to.y - from.y, to.x - from.x) + Math.PI / 2;
          pet.effects.thing(shot, from, {
            vx: (to.x - from.x) / 420,
            vy: (to.y - from.y) / 420,
            lifeMs: 420,
            fade: "none",
            onEnd: () => bloom(to, colors),
          });
          fires[sent].lit = 0;
          sent += 1;
          sounds.play("rocket");
        }
        place(0, 210 * stage.unit);
      },
    },
    {
      ms: 700,
      enter: () => sounds.play("whoosh"),
      tick: (t) => {
        // The spirit folds back into the little one.
        const k = 1 - easeIn(t);
        spirit.scale.set(Math.max(0.01, ((stage.height * 0.62) / pet.character.height) * k));
        spirit.y = stage.floor - 50 * (1 - k);
      },
    },
    comeDown(pet, 2000, () => {
      props.remove(spirit);
      const home = heart();
      pet.effects.ring(home, 0xffd27a, 190 * stage.unit, 600, 5);
      pet.effects.sparkles(home, 24, 80, [0xffd27a, 0xff8a3d, 0xffffff, 0xa8e0ff]);
      sounds.play("chime");
      pet.react({ eyes: "happy", mouth: "laugh", brows: "none", blush: true }, 2000);
      pet.say(pick(["Grandma taught me that one. 🦊", "The forest saw that. All of it."]), 2200);
    }),
  ];
};

// --- Whose is whose ---------------------------------------------------------------------------------

export const tsunami = ultimate(
  { name: "Tidal wave", colors: [0x0d2a57, 0x2f8fe0, 0xa9e6ff], face: FIERCE },
  tidalWave,
);
export const meteor = ultimate(
  {
    name: "Mochi meteor",
    colors: [0x571b3c, 0xf0679c, 0xffd3e3],
    face: { eyes: "star", mouth: "laugh", brows: "focused" },
  },
  mochiMeteor,
);
export const thunder = ultimate(
  {
    name: "King of thunder",
    colors: [0x23264d, 0x6f7fe0, 0xfff0a0],
    face: { eyes: "normal", mouth: "grin", brows: "angry" },
  },
  thunderKing,
);
export const lotusFall = ultimate(
  { name: "Lotus storm", colors: [0x12402a, 0x46ab57, 0xffb9d6], face: FIERCE },
  lotusStorm,
);
export const winter = ultimate(
  {
    name: "Absolute winter",
    colors: [0x12305e, 0x4f9fe6, 0xe2f6ff],
    face: { eyes: "normal", mouth: "flat", brows: "angry" },
  },
  absoluteWinter,
);
export const sage = ultimate(
  {
    name: "Great sage",
    colors: [0x15214d, 0x4f7fe0, 0xbfe9ff],
    face: { eyes: "normal", mouth: "smirk", brows: "focused" },
  },
  greatSage,
);
export const seals = ultimate(
  {
    name: "A hundred seals",
    colors: [0x240f24, 0xb0283f, 0x9ff5e6],
    face: { eyes: "normal", mouth: "smirk", brows: "sly" },
  },
  hundredSeals,
);
export const mountain = ultimate(
  {
    name: "Born a mountain",
    colors: [0x2b2f3d, 0x7d8799, 0xffd98a],
    face: { eyes: "normal", mouth: "flat", brows: "none" },
  },
  bornMountain,
);
export const starWeb = ultimate(
  { name: "Web of stars", colors: [0x25184f, 0x7a55d6, 0x8ff0e4], face: FIERCE },
  webOfStars,
);
export const foxfires = ultimate(
  {
    name: "Nine foxfires",
    colors: [0x40160c, 0xe8702a, 0xffe0a0],
    face: { eyes: "normal", mouth: "smirk", brows: "focused" },
  },
  nineFoxfires,
);

export const spears = ultimate(
  {
    name: "Rain of spears",
    colors: [0x1c2450, 0x7f9fe8, 0xf0f8ff],
    face: { eyes: "half", mouth: "flat", brows: "focused" },
  },
  skyOfSpears,
);

/** `veil` is what darkens the desktop during the show. */
type Play = (pet: PetHandle, veil?: Graphics) => Activity;
/** The opening alone, for attacks that already are a whole show. */
export const announced = (name: string, colors: Style["colors"], face: Expression, play: Play): Play =>
  ultimate({ name, colors, face }, { play });
