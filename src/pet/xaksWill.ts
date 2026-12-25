/**
 * Xaks's ultimate: the will of a king. The world goes quiet, the sea climbs
 * over the taskbar, and the Great Thirst comes out of it with its eyes on your
 * cursor. He opens his. The sky turns red, the monster remembers it left
 * something in the oven, and one swing of his saber parts the night itself,
 * moon included. He's a good pirate, though: somebody was thirsty, so somebody
 * gets a glass of water.
 */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { L } from "../shared/i18n";
import { pick, randomBetween } from "../shared/math";
import { ease, every, Sequence, type Activity, type PetHandle } from "./hobbies";
import { drawCrack } from "./knightArt";
import { easeIn, easeOut, glow, lightBeam, overshoot, part, Props, stageFor } from "./showKit";
import { sounds } from "./sounds";
import { drawGlass, drawRays } from "./xaksArt";
import { Beast, LittleThirst } from "./xaksBeast";
import { FaintedCursor, throwWater } from "./xaksFaint";
import { blend, Blaze, Focus, HAKI, haze, Lightning, Rubble, Shockwaves } from "./xaksHaki";
import { atEase, hold } from "./xaksPlay";
import { drawHalfNight, drawMoon, Sea } from "./xaksSea";
import { impactShot, nameCard, shadowShot, stareDown, steelShot, type Shot } from "./xaksShots";

const PI = Math.PI;
const NIGHT = 0x0b1026;
const WRATH = 0x4a060f;
const DUSK = 0x2b3f7a;
/** Which way the cut runs across the sky. */
const CUT = 0.24;

export function kingsWill(pet: PetHandle, gloom?: Container): Activity {
  const stage = stageFor(pet);
  const { unit, floor, left, top, width, height, middle } = stage;
  const props = new Props(pet);
  const s = pet.scale;
  /** The side the monster comes out of. */
  const side = pet.x < middle ? 1 : -1;
  const lair = pet.x + side * Math.min(width * 0.42, 440 * unit + 170 * s);
  const heart = (): Point => pet.toGlobal({ x: 0, y: -52 });

  // --- What's on stage ---
  const area = (): Graphics => new Graphics().rect(-60, -60, width + 120, height + 220);
  const sky = area().fill(0xffffff);
  const horizon = new Graphics();
  for (let i = 0; i < 26; i++)
    horizon
      .rect(-60, height * (0.42 + i * 0.024), width + 120, height * 0.025)
      .fill({ color: 0xffffff, alpha: i / 44 });
  const stars = new Graphics();
  for (let i = 0; i < 54; i++)
    stars
      .circle(randomBetween(0, width), randomBetween(0, height * 0.62), randomBetween(0.8, 2.6) * unit)
      .fill({ color: 0xffffff, alpha: randomBetween(0.4, 1) });
  const moonAt = { x: pet.x - side * width * 0.2, y: top + height * 0.25 };
  const moon = new Container({ children: [haze(210 * unit, 0xcfe0ff, 0.022, 20), drawMoon(62 * unit)] });
  const red = haze(height * 0.85, HAKI.bright, 0.02, 26);
  const focus = new Focus();
  const sea = new Sea(width, height, unit);
  const blaze = new Blaze(720 * unit, 330 * unit, 15);
  const storm = new Lightning(1.15 * unit, floor + 6);
  const waves = new Shockwaves(1.25 * unit, floor + 4);
  /** His will, as a thing you could touch: it grows until there's no screen left. */
  const dome = new Graphics();
  const rubble = [new Rubble(14, 900 * unit, 340 * unit, 8 * unit), new Rubble(6, 640 * unit, 250 * unit, 11 * unit)];
  const lamps = [-1, 1].map((i) => ({ view: haze(30 * unit, 0xff2a30, 0.09, 12), i }));

  let beast: Beast | null = null;
  let little: LittleThirst;
  let glass: Graphics;
  let victim: FaintedCursor | null = null;
  let shot: Shot | null = null;
  let clock = 0;
  /** How dark it is, how red, and how high the sea is. All from 0 to 1. */
  let dark = 0;
  let wrath = 0;
  let tide = 0;
  let float = 0;
  let fire = 0;
  let fell = false;
  let rinsed = false;
  /** Where the little one drinks. */
  const lips = (): Point => {
    const { view, mouth } = little;
    return { x: view.x + mouth.x * view.scale.x, y: view.y + mouth.y * view.scale.y };
  };
  /** How far from him the sea stays. It knows better than to touch him. */
  let respect = 95 * s;

  /** Where the surface of the sea is for it, in its own px. */
  const water = (x: number): number => {
    const k = beast!.view.scale;
    return (26 * unit - sea.level(lair - left + x * k.x)) / k.y - 25;
  };
  /** Everything that keeps moving on its own, whatever the scene. */
  const live = (deltaMs: number): void => {
    clock += deltaMs;
    sky.alpha = dark;
    sky.tint = blend(NIGHT, WRATH, wrath);
    horizon.alpha = dark;
    horizon.tint = blend(DUSK, 0xb3121f, wrath);
    stars.alpha = dark * (1 - wrath) * (0.85 + 0.15 * Math.sin(clock / 300));
    moon.alpha = dark;
    moon.tint = blend(0xffffff, 0xff6a5a, wrath);
    // Whatever stands in that light turns red as well.
    if (beast) {
      beast.view.tint = blend(0xffffff, 0xff8f86, wrath * 0.8);
      beast.foam.tint = blend(0xffffff, 0xff8f96, wrath);
    }
    red.position.set(pet.x, heart().y);
    red.alpha = wrath;
    const shine = { x: moonAt.x - left, light: dark * (1 - 0.35 * wrath) };
    sea.paint({ ms: clock, high: tide, self: pet.x - left, respect, storm: wrath, moon: shine });
    blaze.view.position.set(pet.x, floor);
    blaze.burn(clock, fire);
    storm.update(deltaMs);
    waves.update(deltaMs);
    for (const stones of rubble) {
      stones.view.position.set(pet.x, floor);
      stones.float(float, clock);
    }
    victim?.update(deltaMs);
  };
  const heartbeat = every(760, () => {
    pet.effects.ring(heart(), HAKI.red, 90 * s, 640, 3);
    sounds.play("thud");
  });
  const spray = (): void => {
    pet.effects.splash(
      { x: lair + randomBetween(-120, 120) * unit, y: floor - height * 0.12 },
      0,
      -1,
      0x9bd8f7,
      5,
      1.2,
    );
  };
  /** Black lightning, from him to every corner of the screen. */
  let rage = 0;
  const crackle = every(105, () => {
    storm.burst(
      heart(),
      { x: 26 * s, y: 44 * s },
      3,
      width * (0.3 + 0.42 * rage),
      (13 + 9 * rage) * unit,
      randomBetween(220, 430),
    );
    storm.burst(heart(), { x: 30 * s, y: 46 * s }, 3, 170 * unit, 7 * unit);
    // Some of it doesn't even start at him any more.
    if (rage > 0.55 && Math.random() < 0.7)
      storm.strike(
        { x: left + randomBetween(0.04, 0.96) * width, y: top - 20 },
        PI / 2 + randomBetween(-0.4, 0.4),
        height * randomBetween(0.5, 0.95),
        15 * unit,
        randomBetween(200, 360),
      );
  });
  const bolts = (t: number, deltaMs: number): void => {
    if (t < 0.86) crackle(t, deltaMs);
  };
  /** Four beats of the same heart, each one bigger than the last. */
  const BEATS: readonly number[] = [0, 0.15, 0.32, 0.5];
  let beats = 0;
  const beat = (n: number): void => {
    const far = Math.hypot(width, height);
    waves.release(heart(), far * (0.62 + 0.16 * n), 1500 + n * 170, 0.9 + n * 0.32);
    waves.release(heart(), far * (0.5 + 0.14 * n), 1900 + n * 170, 0.5 + n * 0.12);
    pet.effects.shake(17 + n * 5, 1500);
    pet.effects.flash(300, n === 3 ? 0xffffff : 0xffb0a8, 0.34 + n * 0.12);
    sounds.play(n % 2 ? "boom" : "bigBoom");
    if (n) sounds.play("greatBeam");
    for (let i = 0; i < 2; i++)
      pet.effects.thing(
        drawCrack((70 + n * 34) * unit, true),
        { x: pet.x + (i ? 1 : -1) * (150 + n * 170) * unit, y: floor },
        { lifeMs: 5200, fade: "end" },
      );
  };
  const swell = (t: number): void => {
    dome.clear();
    const grown = BEATS.reduce(
      (sum, from, n) => sum + [0.1, 0.18, 0.3, 0.6][n] * easeOut(part(t, from, from + 0.16)),
      0,
    );
    const r = grown * Math.hypot(width, height) * (1 + 0.012 * Math.sin(clock / 45));
    const alpha = 1 - part(t, 0.78, 1);
    if (alpha <= 0) return;
    const { x, y } = heart();
    for (const [k, color, strength] of [
      [1, HAKI.red, 0.16],
      [0.9, HAKI.bright, 0.1],
      [0.74, HAKI.black, 0.16],
    ])
      dome.circle(x, y, r * k).fill({ color, alpha: strength * alpha });
    dome.circle(x, y, r).stroke({ width: 7 * unit, color: HAKI.bright, alpha: 0.8 * alpha });
    dome.circle(x, y, r * 0.985).stroke({ width: 2.4 * unit, color: 0xffffff, alpha: 0.7 * alpha });
  };
  /** The scene from up close, over the whole screen. */
  const cut = (make: () => Shot): { enter: () => void; tick: (t: number, deltaMs: number) => void } => ({
    enter: () => {
      if (shot) props.remove(shot.view);
      shot = make();
      props.add(shot.view, { x: left, y: top }, { front: true });
    },
    tick: (t, deltaMs) => {
      shot!.update(t, deltaMs);
      live(deltaMs);
    },
  });
  const wide = (): void => {
    if (shot) props.remove(shot.view);
    shot = null;
  };

  // --- The night, cut in two ---
  const halves = ([-1, 1] as const).map((half) => ({
    half,
    g: drawHalfNight(half, width + height, 62 * unit, 5 * unit),
  }));
  const frame = new Container();
  // A little more than the screen: it shakes.
  const mask = new Graphics().rect(left - 24, top - 24, width + 48, height + 184).fill(0xffffff);
  const dawn = new Container();
  const seam = new Graphics();
  const turn = CUT * side;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];

  const cleanup = (): void => {
    props.clear();
    atEase(pet);
  };

  return new Sequence(
    [
      {
        // Everything goes quiet. Even the pebbles hold their breath.
        ms: 2500,
        enter: () => {
          for (const view of [sky, horizon, stars]) props.add(view, { x: left, y: top });
          props.add(moon, moonAt);
          props.add(red, heart());
          props.add(focus.view, heart());
          props.add(sea.back, { x: left, y: floor });
          props.add(blaze.view, { x: pet.x, y: floor });
          props.add(rubble[0].view, { x: pet.x, y: floor });
          props.add(dome, { x: 0, y: 0 });
          props.add(waves.view);
          props.add(storm.view);
          props.add(sea.front, { x: left, y: floor }, { front: true });
          props.add(rubble[1].view, { x: pet.x, y: floor }, { front: true });
          hold(pet, { will: 0.2 });
          pet.react({ eyes: "closed", mouth: "flat", brows: "none" }, 9000);
          pet.say("...Do you hear that? Something is very thirsty.", 2700);
          live(0);
        },
        tick: (t, deltaMs) => {
          dark = 0.86 * ease(t);
          if (gloom) gloom.alpha = Math.min(gloom.alpha, 0.55 * (1 - t));
          float = 0.35 * ease(part(t, 0.3, 1));
          heartbeat(t, deltaMs);
          live(deltaMs);
        },
      },
      {
        // The sea comes in, and it isn't alone: first two lights under the water, then the rest.
        ms: 3900,
        enter: () => {
          for (const { view } of lamps) props.add(view, { x: lair, y: floor }, { front: true });
          pet.effects.shake(4, 3600);
          sounds.play("gather");
          sounds.play("splash");
        },
        tick: (t, deltaMs) => {
          tide = ease(part(t, 0, 0.42));
          const up = easeOut(part(t, 0.42, 0.96));
          for (const { view, i } of lamps) {
            const near = part(t, 0.12, 0.4);
            view.position.set(
              lair - side * (128 + i * 25 + (1 - near) * 150) * unit * 1.35,
              floor + (18 - 60 * near) * unit,
            );
            view.scale.set(0.5 + 0.7 * near, (0.5 + 0.7 * near) * 0.7);
            view.alpha = part(t, 0.12, 0.24) * (1 - part(t, 0.42, 0.5));
          }
          if (t > 0.42 && !beast) {
            beast = new Beast(height * 0.84, side === 1 ? -1 : 1);
            props.add(beast.view, { x: lair, y: floor - 26 * unit });
            beast.foam.scale.copyFrom(beast.view.scale);
            props.add(beast.foam, { x: lair, y: floor - 26 * unit }, { front: true });
            pet.effects.shake(13, 1500);
            sounds.play("bigBoom");
            sounds.play("splash");
            for (let i = 0; i < 4; i++) spray();
          }
          beast?.pose({ up, ms: clock, water });
          if (beast) beast.glare = 1 - part(t, 0.7, 1) * 0.6;
          if (up > 0 && up < 0.95 && Math.random() < 0.4) spray();
          heartbeat(t, deltaMs);
          live(deltaMs);
        },
      },
      {
        // It could have anything in the sea. It wants your cursor.
        ms: 2500,
        enter: () => {
          nameCard(
            pet,
            stage,
            L("The Great Thirst", "A Grande Sede"),
            L("LORD OF THE DRY SEAS", "SENHOR DOS MARES SECOS"),
            { x: pet.x - side * 60 * unit, y: top + height * 0.47 },
            2400,
          );
          sounds.play("stamp");
          if (pet.cursor) pet.effects.emote({ x: pet.cursor.x, y: pet.cursor.y - 26 }, "❗", 0xe3202a);
          pet.say("Not that one. That one is with me.", 2400);
          hold(pet, { will: 0.45 });
        },
        tick: (t, deltaMs) => {
          beast?.pose({ up: 1, ms: clock, lunge: ease(part(t, 0.1, 0.9)), water });
          float = 0.35 + 0.2 * t;
          wrath = 0.16 * ease(part(t, 0.5, 1));
          heartbeat(t, deltaMs);
          live(deltaMs);
        },
      },
      {
        ms: 2100,
        ...cut(() => {
          sounds.play("pierce");
          return stareDown(pet, stage);
        }),
      },
      {
        // The last thing most people remember.
        ms: 1900,
        ...cut(() => {
          sounds.play("greatBeam");
          return shadowShot(pet, stage, L("Get lost.", "Suma daqui."));
        }),
      },
      {
        ms: 150,
        ...cut(() => {
          sounds.play("bigBoom");
          return impactShot(pet, stage);
        }),
      },
      {
        // The will of a king. It goes on until there's nowhere left to go.
        ms: 8200,
        enter: () => {
          wide();
          wrath = 1;
          pet.react({ eyes: "normal", mouth: "flat", brows: "angry" }, 11_000);
          hold(pet, { will: 1 }, true);
          beats = 0;
          sounds.play("greatBeam");
          for (const [x, size] of [
            [0, 130],
            [-210, 84],
            [196, 92],
            [-390, 60],
            [370, 64],
          ])
            pet.effects.thing(
              drawCrack(size * unit, true),
              { x: pet.x + x * unit, y: floor },
              { lifeMs: 9000, fade: "end" },
            );
          beast?.show("frozen");
          if (beast) beast.glare = 0;
          // Too much for anybody, really.
          fell = pet.dropCursor();
        },
        tick: (t, deltaMs) => {
          dark = 0.92;
          if (beats < BEATS.length && t >= BEATS[beats]) beat(beats++);
          rage = easeOut(part(t, 0, 0.55));
          swell(t);
          fire = 0.5 * (1 - part(t, 0.8, 1)) + 0.75 * overshoot(part(t, 0, 0.12)) * (1 - part(t, 0.7, 1));
          float = 0.6 + 0.4 * easeOut(part(t, 0, 0.16));
          respect = (95 + 190 * easeOut(part(t, 0, 0.2))) * s;
          tide = 1 - 0.3 * easeOut(part(t, 0, 0.2));
          focus.view.position.set(pet.x, heart().y);
          focus.shout(deltaMs, { x: 270 * unit, y: 220 * unit }, width, HAKI.bright, 0.34 * (1 - part(t, 0.75, 1)));
          bolts(t, deltaMs);
          if (fell && !victim && t > 0.12) victim = new FaintedCursor(pet, props);
          // It shakes, makes itself small, and remembers an appointment at the bottom of the sea.
          const away = easeIn(part(t, 0.62, 0.92));
          beast?.pose({
            up: 1 - away,
            ms: clock,
            water,
            fear: easeOut(part(t, 0, 0.1)),
            bite: t < 0.06 ? 0 : 0.45 + 0.4 * Math.sin(clock / 34),
          });
          if (away > 0 && Math.random() < 0.4) spray();
          live(deltaMs);
        },
      },
      {
        // And now, that night.
        ms: 1950,
        ...cut(() => {
          if (beast) {
            props.remove(beast.view);
            props.remove(beast.foam);
          }
          beast = null;
          sounds.play("gather");
          return steelShot(pet, stage);
        }),
      },
      {
        // One swing. For a moment, there's only a line.
        ms: 420,
        enter: () => {
          wide();
          hold(pet, { hand: { x: 6, y: -66 }, blade: 1.1, will: 1 }, true);
          sounds.play("pierce");
          dark = wrath = fire = float = 0;
          live(0);
          for (const { g } of halves) {
            g.rotation = turn;
            frame.addChild(g);
          }
          frame.addChild(mask);
          frame.mask = mask;
          mask.position.set(-moonAt.x, -moonAt.y);
          props.add(frame, moonAt, { front: true });
          props.add(seam, moonAt, { front: true });
        },
        tick: (t, deltaMs) => {
          const reach = (width + height) * easeOut(t * 2.6);
          const thick = (3 + 16 * Math.sin(Math.min(1, t * 1.4) * PI)) * unit;
          seam
            .clear()
            .poly([-reach, 0, 0, -thick, reach, 0, 0, thick])
            .fill(0xffffff)
            .poly([-reach, 0, 0, -thick * 2.2, reach, 0, 0, thick * 2.2])
            .fill({ color: HAKI.bright, alpha: 0.4 });
          seam.rotation = turn;
          live(deltaMs);
        },
      },
      {
        // The night comes apart, and there was a morning behind.
        ms: 2900,
        enter: () => {
          const r = Math.hypot(width, height);
          const light = { x: middle, y: top + height * 0.52 };
          dawn.addChild(
            drawRays(r * 0.72, 22, 0xffe2a0, 0.4),
            haze(height * 0.62, 0xffc35c, 0.045, 20),
            glow(height * 0.24, 0xffd98a, 0xfff8e2),
          );
          props.add(dawn, light);
          props.remove(seam);
          if (gloom) gloom.alpha = 0;
          tide = 0.34;
          respect = 95 * s;
          pet.effects.flash(520, 0xffffff, 0.75);
          pet.effects.shake(20, 1300);
          sounds.play("bigBoom");
          lightBeam(
            pet,
            { x: moonAt.x - cos * width, y: moonAt.y - sin * width },
            { x: moonAt.x + cos * width, y: moonAt.y + sin * width },
            26 * unit,
            0xffb060,
            900,
          );
        },
        tick: (t, deltaMs) => {
          const apart = easeIn(part(t, 0.06, 0.66)) * (width + height) * 0.62 + easeOut(part(t, 0, 0.05)) * 14 * unit;
          for (const { g, half } of halves) {
            // Each half slides a little along the cut, too.
            g.position.set(
              -sin * half * apart + cos * half * apart * 0.16,
              cos * half * apart + sin * half * apart * 0.16,
            );
            g.alpha = 1 - 0.35 * part(t, 0.3, 0.66);
          }
          dawn.scale.set(0.7 + 0.3 * easeOut(t));
          dawn.children[0].rotation = t * 0.22;
          dawn.alpha = 1 - easeIn(part(t, 0.5, 1));
          live(deltaMs);
        },
      },
      {
        // *Click.*
        ms: 1500,
        enter: () => {
          props.remove(frame);
          props.remove(dawn);
          hold(pet, { rest: "hilt" });
          sounds.play("clack");
          pet.react({ eyes: "closed", mouth: "smile", brows: "none" }, 1500);
          pet.effects.petals({ x: pet.x, y: top + height * 0.3 }, 30, 440 * unit, [0xffe2a0, 0xffffff, 0xff9aa6]);
        },
        tick: (_t, deltaMs) => {
          if (Math.random() < 0.3)
            pet.effects.sparkles(
              { x: left + randomBetween(0.1, 0.9) * width, y: floor - randomBetween(0.05, 0.4) * height },
              1,
              20,
              [0xffe2a0, 0xffffff, 0x9be3ff],
            );
          live(deltaMs);
        },
      },
      {
        // And look who only needed a glass of water.
        ms: 5200,
        enter: () => {
          little = new LittleThirst(side === 1 ? -1 : 1);
          little.view.scale.set(1.1 * s);
          const at = { x: pet.x + side * 128 * s, y: floor - 8 * unit };
          props.add(little.view, at);
          glass = drawGlass();
          glass.scale.set(0.01);
          const hand = { x: -26, y: -58 };
          hold(pet, { hand });
          let full = true;
          props.add(glass, pet.toGlobal({ x: hand.x, y: hand.y - 4 }), {
            front: true,
            tick: (p) => {
              const age = p.maxLifeMs - p.lifeMs;
              const from = pet.toGlobal({ x: hand.x, y: hand.y - 4 });
              const mouth = lips();
              const k = ease(part(age, 1250, 1950));
              glass.position.set(
                from.x + (mouth.x - from.x) * k,
                from.y + (mouth.y - from.y) * k - Math.sin(k * PI) * 60 * s,
              );
              glass.rotation = side * 0.85 * ease(part(age, 1950, 2250));
              glass.scale.set(1.05 * s * overshoot(part(age, 500, 820)) * (1 - easeIn(part(age, 2700, 2950))));
              if (full && age > 2100) {
                full = false;
                sounds.play("gulp");
              }
            },
          });
          pet.react({ eyes: "normal", mouth: "smile", brows: "raised" }, 1900);
          pet.say("It was only thirsty. Aren't we all? 💧", 2700);
        },
        tick: (t, deltaMs) => {
          const up = easeOut(part(t, 0.02, 0.2)) * (1 - easeIn(part(t, 0.88, 0.97)));
          little.show(t < 0.24 ? "shy" : t < 0.52 ? "thirsty" : "happy");
          little.pose({ up, ms: clock, fear: 1 - part(t, 0.2, 0.3) });
          // It opens up for the glass, and gulps.
          const gulp = part(t, 0.41, 0.57);
          little.sip(
            ease(part(t, 0.3, 0.36)) * (1 - ease(part(t, 0.56, 0.6))) * (1 - 0.45 * Math.sin(gulp * PI * 3) ** 2),
          );
          tide = 0.34 * (1 - part(t, 0.93, 1));
          if (t > 0.38 && t < 0.42) hold(pet, null);
          if (t > 0.54 && t < 0.86 && Math.random() < 0.05)
            pet.effects.heart({ x: pet.x + side * 128 * s, y: floor - 100 * s });
          // It owes your cursor an apology, and it knows how.
          if (victim && !victim.awake && t > 0.66) {
            if (!rinsed) {
              rinsed = true;
              const { view } = little;
              view.scale.x = Math.abs(view.scale.x) * (victim.at.x < view.x === side > 0 ? 1 : -1);
              throwWater(pet, lips(), () => victim!.at, 480, 90 * unit);
              sounds.play("spit");
            } else if (t > 0.755) victim.wake();
          }
          live(deltaMs);
        },
      },
      {
        ms: 2400,
        enter: () => {
          props.remove(glass);
          props.remove(little.view);
          pet.react({ eyes: "happy", mouth: "laugh", brows: "none" }, 2400);
          pet.effects.confetti(pet.headTop(), 36);
          sounds.play("fanfare");
          pet.say(
            victim
              ? pick([
                  "Dahahaha! Sorry, that knocked you out too! Banquet! Water for everyone!",
                  "You two are friends now. Banquet! Water for everyone!",
                ])
              : pick(["Dahahaha! Banquet! Water for everyone!", "Storm's over. Who's having a glass with me?"]),
            2700,
          );
        },
        tick: (_t, deltaMs) => live(deltaMs),
      },
    ],
    cleanup,
  );
}
