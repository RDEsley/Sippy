/** What the items in the bag do that isn't one of the pet's own moves: the big firework. */
import { Container, Graphics } from "pixi.js";

import { pick, randomBetween } from "../shared/math";
import { FINALES } from "./finale";
import { nextShow, SHOWS } from "./fireworks";
import { every, Sequence, type Activity, type PetHandle } from "./hobbies";
import { easeIn, easeOut, overshoot, Props, stageFor } from "./showKit";
import { sounds } from "./sounds";

const GOLD = 0xffd166;
const LINE = 0x23304d;
const NIGHT = 0x0d1430;
const DUSK = 0.62;

/** A proper rocket, standing on its stick at (0, 0). */
function drawRocket(color: number, trim: number): Graphics {
  return new Graphics()
    .moveTo(0, 0)
    .lineTo(0, -34)
    .stroke({ width: 3, color: 0xb98652, cap: "round" })
    .roundRect(-8, -56, 16, 30, 3)
    .fill(color)
    .stroke({ width: 2, color: LINE })
    .poly([-8, -48, 8, -54, 8, -47, -8, -41])
    .fill(trim)
    .poly([-8, -36, 8, -42, 8, -35, -8, -29])
    .fill(trim)
    .poly([-11, -55, 0, -73, 11, -55])
    .fill(trim)
    .stroke({ width: 2, color: LINE, join: "round" })
    .star(0, -61, 5, 3.4, 1.5)
    .fill(0xffffff);
}

/** One great firework, from the pet to the top of the screen. What it opens into changes every time. */
export function grandFirework(pet: PetHandle, show = nextShow()): Activity {
  const { effects } = pet;
  const stage = stageFor(pet);
  const { colors } = FINALES[pet.character.id] ?? FINALES.droplet;
  const side = pet.x < stage.middle ? 1 : -1;
  const from = { x: pet.x + side * (44 * pet.scale + 26), y: pet.ground };
  const size = Math.min(stage.height * 0.27, stage.width * 0.24);
  const goal = {
    x: Math.min(stage.right - size, Math.max(stage.left + size, from.x)),
    y: stage.top + stage.height * 0.3,
  };
  const rocket = new Container();
  const body = drawRocket(colors[0], colors[1] ?? GOLD);
  const fuse = new Graphics();
  rocket.addChild(body, fuse);
  // The sky gets a little darker, so the lights shine over any wallpaper.
  const dusk = new Graphics().rect(0, 0, stage.width, stage.height).fill(NIGHT);
  dusk.alpha = 0;
  const props = new Props(pet);
  const remove = (): void => {
    effects.remove(rocket);
    props.clear();
  };

  const burn = every(16, () => {
    // A thick golden tail: embers that hang and fall behind it.
    for (let i = 0; i < 2; i++) {
      const ember = new Graphics().circle(0, 0, randomBetween(1.4, 3.4)).fill(pick([GOLD, 0xffe9a8, 0xff9a4d]));
      effects.thing(
        ember,
        { x: rocket.x + randomBetween(-4, 4), y: rocket.y - 14 },
        {
          vx: randomBetween(-0.035, 0.035),
          vy: randomBetween(0.03, 0.14),
          gravity: 0.0001,
          lifeMs: randomBetween(450, 1000),
          fade: "linear",
          grow: -0.0006,
        },
      );
    }
  });
  const fizz = every(45, () => effects.sparkles({ x: rocket.x, y: rocket.y - 6 }, 2, 5, [GOLD, 0xffffff, 0xff9a4d]));

  return new Sequence(
    [
      {
        ms: 900,
        enter: () => {
          props.add(dusk, { x: stage.left, y: stage.top });
          effects.thing(rocket, from, { lifeMs: 60_000, fade: "none" });
          pet.react({ eyes: "sparkle", mouth: "grin", brows: "raised" }, 1800);
          pet.say(pick(["Stand back! Well, not too far back. 🎆", "Lighting it! Look up! 🎆"]), 2200);
          sounds.play("pop");
        },
        tick: (t) => rocket.scale.set(Math.max(0.01, overshoot(t * 2)) * 1.1),
      },
      {
        // The fuse: it shakes more and more.
        ms: 1000,
        tick: (t, deltaMs) => {
          fizz(t, deltaMs);
          dusk.alpha = DUSK * t;
          rocket.rotation = Math.sin(t * 60) * 0.05 * t;
          pet.pose.scaleY = 1 - t * 0.06;
        },
      },
      {
        ms: 1150,
        enter: () => {
          sounds.play("rocket");
          rocket.rotation = Math.atan2(goal.x - from.x, from.y - goal.y);
          effects.dust(from, 0, -1, 9, 60);
          pet.pose.scaleY = 1;
          pet.react({ eyes: "wide", mouth: "o", brows: "raised" }, 1400);
        },
        tick: (t, deltaMs) => {
          const k = t < 0.25 ? easeIn(t * 4) * 0.12 : 0.12 + 0.88 * easeOut((t - 0.25) / 0.75);
          rocket.position.set(from.x + (goal.x - from.x) * k, from.y + (goal.y - from.y) * k);
          burn(t, deltaMs);
        },
      },
      {
        ms: 60,
        enter: () => {
          effects.remove(rocket);
          effects.flash(260, colors[0], 0.16);
          effects.shake(5, 300);
          pet.react({ eyes: "star", mouth: "laugh", brows: "none" }, 6000);
        },
      },
      ...SHOWS[show]({ pet, stage, props, goal, size, colors }),
      { ms: 700, tick: (t) => (dusk.alpha = DUSK * (1 - t)) },
    ],
    remove,
  );
}
