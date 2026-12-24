/**
 * What Gloop does with its days, in the spirit of every story about a slime
 * who ends up running a country. As a slime: tasting a cave, sharing a flat
 * with a storm, founding a town. As a person: a wolf in its shadow, a black
 * flame that needs practice, and wings.
 */
import { Container, Graphics, Text } from "pixi.js";

import type { Point } from "../shared/bridge";
import { L } from "../shared/i18n";
import { clamp, pick, randomBetween } from "../shared/math";
import { ease, every, NEUTRAL_POSE, Sequence, type Activity, type PetHandle, type Step } from "./hobbies";
import { PersonBody } from "./personBody";
import { caption, easeIn, easeOut, overshoot, part, Props, skyBolt, stageFor, TAU, type Stage } from "./showKit";
import {
  BLACK_FIRE,
  drawCitizen,
  drawCrown,
  drawDragon,
  drawDummy,
  drawFireball,
  drawFlag,
  drawHerb,
  drawHouse,
  drawLantern,
  drawOre,
  drawPrison,
  drawPudding,
  drawScan,
  drawWing,
  drawWolf,
  waveFlag,
} from "./slimeArt";
import { sounds } from "./sounds";
import { castCircle } from "./spellCircle";

const BLUE = 0x7fd4ff;
const VIOLET = 0x8f6bff;
const GOLD = 0xffd35c;

const personOf = (pet: PetHandle): PersonBody | undefined => (pet.body instanceof PersonBody ? pet.body : undefined);
/** Moves the free arm: 0 at rest, 1 up in the air. */
const raise = (pet: PetHandle, arm: number): void => {
  const body = personOf(pet);
  if (body) body.wave = arm;
};

/** The voice in its head, written over it. */
function voice(pet: PetHandle, stage: Stage, text: string, color: number, ms: number, above = 78): void {
  const top = pet.headTop();
  const at = {
    x: clamp(pet.x, stage.left + 230, stage.right - 230),
    y: Math.max(stage.top + 40, top.y - above * pet.scale),
  };
  caption(pet, text, at, color, ms);
}

/** The inside of the jelly, where swallowed things float. */
const inside = (pet: PetHandle): Point => pet.toGlobal({ x: 0, y: -31 });
/** Keeps a thing on the screen, on the side with more room. */
const roomier = (pet: PetHandle, stage: Stage): 1 | -1 => (pet.x < stage.middle ? 1 : -1);

function finish(pet: PetHandle, props: Props): () => void {
  return () => {
    props.clear();
    raise(pet, 0);
    personOf(pet)?.holdSlime(true);
    Object.assign(pet.pose, NEUTRAL_POSE);
  };
}

// --- Slime: the taster ----------------------------------------------------------------

/** A cave grows around it. It eats the cave, one careful analysis at a time. */
export function caveTaster(pet: PetHandle): Activity {
  const stage = stageFor(pet);
  const props = new Props(pet);
  const s = pet.scale;
  const veins: { view: Graphics; at: number; size: number }[] = [];
  const finds = [
    {
      view: drawOre(true),
      color: 0xc9b6ff,
      name: L("« Analysis complete: magic ore. Crunchy. »", "« Análise concluída: minério mágico. Crocante. »"),
    },
    {
      view: drawHerb(),
      color: 0x8ff0b8,
      name: L("« Analysis complete: healing herb. Minty. »", "« Análise concluída: erva de cura. Refrescante. »"),
    },
    {
      view: drawPudding(),
      color: GOLD,
      name: L("« Analysis failed: it was too delicious. »", "« Falha na análise: estava gostoso demais. »"),
    },
  ];
  const motes = every(110, () => {
    const speck = new Graphics().circle(0, 0, randomBetween(1.4, 3) * s).fill(pick([BLUE, 0xc9b6ff, 0xffffff]));
    pet.effects.thing(
      speck,
      { x: pet.x + randomBetween(-230, 230) * s, y: pet.ground - randomBetween(0, 20) },
      { vx: randomBetween(-0.01, 0.01), vy: randomBetween(-0.06, -0.025), lifeMs: 2200, fade: "end" },
    );
  });
  let clock = 0;
  const shimmer = (deltaMs: number): void => {
    clock += deltaMs;
    motes(0, deltaMs);
    for (const { view, size } of veins) view.alpha = 0.86 + Math.sin(clock / 500 + size * 9) * 0.14;
  };

  const taste = ({ view, color, name }: (typeof finds)[number], i: number): Step[] => {
    const side = i % 2 ? -1 : 1;
    let from: Point = { x: 0, y: 0 };
    let bitten = false;
    const scan = drawScan(30, color);
    return [
      {
        // It pops out of the rock, hangs there, and is pulled in.
        ms: 1500,
        enter: () => {
          from = { x: pet.x + side * 150 * s, y: pet.ground - 24 * s };
          view.scale.set(0);
          props.add(view, from, { front: true });
          pet.effects.sparkles(from, 6, 22 * s, [0xffffff, color]);
          pet.react({ eyes: "sparkle", mouth: "o", brows: "raised" }, 700);
          sounds.play("pop");
        },
        tick: (t, deltaMs) => {
          shimmer(deltaMs);
          const up = easeOut(part(t, 0, 0.35));
          const pull = easeIn(part(t, 0.5, 0.92));
          const mouth = pet.mouth();
          const hang = { x: from.x - side * 40 * s * up, y: from.y - 62 * s * up };
          view.position.set(hang.x + (mouth.x - hang.x) * pull, hang.y + (mouth.y - hang.y) * pull);
          view.rotation = side * pull * 2.4 + Math.sin(t * 14) * 0.08;
          view.scale.set(overshoot(part(t, 0, 0.3)) * (1 - pull * 0.72) * s);
          pet.pose.lean = side * 0.1 * Math.sin(part(t, 0.4, 0.95) * Math.PI);
          pet.pose.scaleX = 1 + 0.1 * Math.sin(part(t, 0.45, 0.95) * Math.PI);
          if (t > 0.5 && !bitten) {
            bitten = true;
            pet.react({ eyes: "wide", mouth: "inhale", brows: "focused" }, 700);
            sounds.play("whoosh");
          }
          if (t > 0.45 && t < 0.88 && Math.random() < deltaMs / 26) {
            const speck = new Graphics().circle(0, 0, randomBetween(1.6, 3.4) * s).fill(pick([color, 0xffffff]));
            const start = { x: view.x + randomBetween(-24, 24) * s, y: view.y + randomBetween(-26, 26) * s };
            pet.effects.thing(speck, start, {
              vx: (mouth.x - start.x) / 260,
              vy: (mouth.y - start.y) / 260,
              lifeMs: 260,
              fade: "end",
              front: true,
            });
          }
        },
      },
      {
        // Now it floats inside, with a ring around it that knows everything.
        ms: 2300,
        enter: () => {
          sounds.play("gulp");
          scan.scale.set(0);
          props.add(scan, inside(pet), { front: true });
          pet.react({ eyes: i === 2 ? "heart" : "half", mouth: i === 2 ? "smile" : "flat", brows: "none" }, 2300);
          voice(pet, stage, name, color, 2200);
        },
        tick: (t, deltaMs) => {
          shimmer(deltaMs);
          const at = inside(pet);
          const gone = easeIn(part(t, 0.72, 0.95));
          view.position.set(at.x + Math.sin(t * 9) * 5 * s, at.y + (15 + Math.sin(t * 7) * 3) * s);
          view.rotation = Math.sin(t * 5) * 0.2;
          view.scale.set(0.58 * s * (1 - gone));
          view.alpha = 0.9;
          scan.position.copyFrom(at);
          scan.rotation += deltaMs * 0.004;
          scan.scale.set(s * overshoot(part(t, 0.04, 0.25)) * (1 - gone));
          const wobble = Math.exp(-t * 6) * Math.cos(t * 40) * 0.12;
          pet.pose.lean = 0;
          pet.pose.scaleX = 1 + wobble;
          pet.pose.scaleY = 1 - wobble;
        },
      },
    ];
  };

  return new Sequence(
    [
      {
        ms: 1700,
        enter: () => {
          for (const [i, x] of [-205, -150, -92, 96, 158, 212].entries()) {
            const view = drawOre(i % 2 === 1);
            const size = [0.9, 1.35, 0.7, 0.8, 1.4, 0.95][i];
            view.scale.set(0);
            veins.push({ view, at: i * 0.07, size });
            props.add(view, { x: pet.x + x * s, y: pet.ground + 2 });
          }
          pet.react({ eyes: "wide", mouth: "smile", brows: "raised" }, 1700);
          pet.say(pick(["A cave! And it smells like lunch.", "Magic ore. Aged three hundred years. 💎"]), 2100);
          sounds.play("rubble");
        },
        tick: (t, deltaMs) => {
          shimmer(deltaMs);
          for (const { view, at, size } of veins) {
            const up = overshoot(part(t, at, at + 0.35));
            view.scale.set(size * s, size * s * Math.max(0, up));
          }
        },
      },
      ...finds.flatMap(taste),
      {
        ms: 3000,
        enter: () => {
          const at = inside(pet);
          props.clear();
          for (const x of [-205, -150, -92, 96, 158, 212])
            pet.effects.sparkles({ x: pet.x + x * s, y: pet.ground - 20 * s }, 5, 20 * s, [0xffffff, BLUE, 0xc9b6ff]);
          pet.effects.ring(at, BLUE, 130 * s, 600, 5);
          pet.effects.ring(at, 0xffffff, 210 * s, 850, 3);
          pet.react({ eyes: "star", mouth: "laugh", brows: "none", blush: true }, 3000);
          voice(
            pet,
            stage,
            pick([
              L("« Skill acquired: Sparkling Water. »", "« Habilidade adquirida: Água com Gás. »"),
              L("« Skill acquired: Refined Palate. »", "« Habilidade adquirida: Paladar Refinado. »"),
            ]),
            BLUE,
            2800,
          );
          sounds.play("levelUp");
        },
        tick: (t, deltaMs) => {
          pet.pose.hover = Math.abs(Math.sin(t * Math.PI * 3)) * 26 * s * (1 - t);
          if (t < 0.7 && Math.random() < deltaMs / 60) {
            // It can't stop fizzing.
            const at = pet.toGlobal({ x: randomBetween(-34, 34), y: -randomBetween(20, 66) });
            const fizz = new Graphics()
              .circle(0, 0, randomBetween(2.4, 6) * s)
              .fill({ color: 0xeaf8ff, alpha: 0.7 })
              .stroke({ width: 1.4, color: BLUE });
            pet.effects.thing(fizz, at, {
              vy: -0.09,
              vx: randomBetween(-0.02, 0.02),
              lifeMs: 900,
              fade: "end",
              front: true,
            });
          }
        },
      },
    ],
    finish(pet, props),
  );
}

// --- Slime: the storm next door -------------------------------------------------------------

/** Its best friend is a storm. A very small one, for now, and it lives inside. */
export function stormFriend(pet: PetHandle): Activity {
  const stage = stageFor(pet);
  const props = new Props(pet);
  const s = pet.scale;
  const { view: dragon, wings, book, jaw } = drawDragon();
  const radius = 48;
  const { view: prison, runes } = drawPrison(radius);
  const bubble = new Container({ children: [prison, dragon] });
  const side = roomier(pet, stage);
  const spot: Point = { x: pet.x + side * 156 * s, y: pet.ground - 74 * s };
  let clock = 0;
  const live = (deltaMs: number, loud: number): void => {
    clock += deltaMs;
    runes.rotation += deltaMs * 0.0007;
    const flap = Math.sin(clock / 150) * 0.22 * (0.4 + loud);
    wings[0].rotation = flap;
    wings[1].rotation = -flap;
    jaw.y = loud * (3.4 + Math.sin(clock / 60) * 3);
    dragon.y = Math.sin(clock / 420) * 2.4;
    dragon.rotation = loud * Math.sin(clock / 55) * 0.06;
  };
  const crackle = (chance: number): void => {
    if (Math.random() > chance) return;
    const a = Math.random() * TAU;
    const edge = radius * bubble.scale.x;
    const from = { x: bubble.x + Math.cos(a) * edge, y: bubble.y + Math.sin(a) * edge };
    const long = randomBetween(16, 40) * bubble.scale.x;
    skyBolt(pet, from, { x: from.x + Math.cos(a) * long, y: from.y + Math.sin(a) * long }, 1.7, VIOLET, 0xfff6c8);
  };
  const laugh = (): void => {
    const text = new Text({
      text: pick([L("MWA-HA-HA-HAAA!", "MUA-HA-HA-HAAA!"), L("BEHOLD! ME!", "CONTEMPLEM! EU!")]),
      style: {
        fontFamily: "Segoe UI Black, Segoe UI, sans-serif",
        fontSize: 19 * s,
        fontWeight: "900",
        fill: 0xffe28a,
        stroke: { color: 0x2a1c52, width: 5, join: "round" },
      },
    });
    text.anchor.set(0.5);
    text.rotation = randomBetween(-0.12, 0.12);
    pet.effects.thing(
      text,
      { x: spot.x + side * randomBetween(0, 24) * s, y: spot.y - 70 * s },
      { vy: -0.022, lifeMs: 1150, fade: "end", front: true },
    );
    sounds.play("thud");
    pet.effects.shake(4, 420);
  };
  const boast = every(1300, laugh);

  return new Sequence(
    [
      {
        // A bubble floats in. It is having an argument with itself.
        ms: 1900,
        enter: () => {
          bubble.scale.set(0);
          props.add(bubble, spot, { front: true });
          pet.react({ eyes: "normal", mouth: "smile", brows: "raised" }, 1900);
          pet.say(pick(["Meet my roommate. He's a storm.", "Careful, he's been locked up for ages. He TALKS."]), 2400);
          sounds.play("whoosh");
        },
        tick: (t, deltaMs) => {
          live(deltaMs, 0);
          bubble.scale.set(easeOut(part(t, 0, 0.5)) * s);
          bubble.position.set(spot.x + side * 110 * s * (1 - easeOut(t)), spot.y + Math.sin(clock / 380) * 3 * s);
          crackle(deltaMs / 260);
        },
      },
      {
        // The speech.
        ms: 2900,
        enter: () => {
          pet.react({ eyes: "half", mouth: "flat", brows: "none", sweat: true }, 2900);
        },
        tick: (t, deltaMs) => {
          const loud = t < 0.86 ? 1 : 0;
          live(deltaMs, loud);
          if (loud) boast(t, deltaMs);
          bubble.position.set(spot.x, spot.y + Math.sin(clock / 380) * 3 * s);
          bubble.scale.set(s * (1 + Math.abs(Math.sin(clock / 120)) * 0.05 * loud));
          crackle(deltaMs / 110);
        },
      },
      {
        // Fine. Come in, then.
        ms: 1300,
        enter: () => {
          pet.react({ eyes: "wide", mouth: "inhale", brows: "focused" }, 1200);
          pet.say(pick(["Okay, okay. Inside voice. INSIDE.", "In you go, Your Loudness."]), 1500);
          sounds.play("whoosh");
        },
        tick: (t, deltaMs) => {
          live(deltaMs, 0.6 * (1 - t));
          const pull = easeIn(part(t, 0.2, 0.92));
          const to = inside(pet);
          bubble.position.set(spot.x + (to.x - spot.x) * pull, spot.y + (to.y - spot.y) * pull);
          bubble.rotation = side * pull * TAU;
          bubble.scale.set(s * (1 - 0.46 * pull));
          pet.pose.lean = side * 0.12 * Math.sin(t * Math.PI);
          pet.pose.scaleX = 1 + Math.sin(part(t, 0.2, 1) * Math.PI) * 0.26;
        },
      },
      {
        // It found a comic book in there. Peace at last.
        ms: 5200,
        enter: () => {
          sounds.play("gulp");
          bubble.rotation = 0;
          book.visible = true;
          prison.alpha = 0.55;
          pet.pose.lean = 0;
          pet.react({ eyes: "happy", mouth: "smile", brows: "none", blush: true }, 5200);
          pet.say(
            pick([
              "He found my comics. We've lost him until Thursday. 📚",
              "Listen. ...Nothing. That's the sound of volume twelve. 📚",
            ]),
            3200,
          );
        },
        tick: (t, deltaMs) => {
          live(deltaMs, 0);
          const at = inside(pet);
          bubble.position.set(at.x, at.y + Math.sin(clock / 520) * 2 * s);
          bubble.scale.set(0.54 * s);
          // A page every now and then; a chuckle that shows from the outside.
          const page = (t * 4) % 1;
          book.scale.x = 1 - Math.sin(part(page, 0.8, 1) * Math.PI) * 0.35;
          const chuckle = part(t, 0.5, 0.56) * (1 - part(t, 0.68, 0.74));
          dragon.rotation = Math.sin(clock / 45) * 0.08 * chuckle;
          const jelly = Math.sin(clock / 48) * 0.035 * chuckle + Math.exp(-t * 14) * Math.cos(t * 90) * 0.14;
          pet.pose.scaleX = 1 + jelly;
          pet.pose.scaleY = 1 - jelly;
          pet.pose.lean = Math.sin(t * TAU * 2) * 0.035;
          if (chuckle > 0.5) crackle(deltaMs / 180);
        },
      },
      {
        // Thunder, but polite.
        ms: 2300,
        enter: () => {
          const top = pet.headTop();
          skyBolt(pet, top, { x: top.x + side * 30 * s, y: top.y - 190 * s }, 5 * s, VIOLET, 0xfff6c8);
          pet.effects.flash(160, 0xe8e0ff, 0.22);
          pet.effects.puff({ x: top.x, y: top.y - 8 * s }, 0.8);
          pet.react({ eyes: "wide", mouth: "o", brows: "raised", blush: true }, 1000);
          pet.say(pick(["*hic* ...Excuse him. ⚡", "That was him. I want that on record. ⚡"]), 2400);
          sounds.play("zap");
          sounds.play("boom");
        },
        tick: (t, deltaMs) => {
          live(deltaMs, 0);
          const at = inside(pet);
          bubble.position.copyFrom(at);
          bubble.alpha = 1 - ease(part(t, 0.45, 0.9));
          bubble.scale.set(0.54 * s * (1 - 0.5 * ease(part(t, 0.45, 0.9))));
          const jump = Math.exp(-t * 7) * Math.cos(t * 44) * 0.22;
          pet.pose.lean = 0;
          pet.pose.scaleX = 1 - jump;
          pet.pose.scaleY = 1 + jump;
        },
      },
    ],
    finish(pet, props),
  );
}

// --- Slime: the founder ----------------------------------------------------------------------

interface Citizen {
  view: Graphics;
  x: number;
  home: number;
  phase: number;
  dir: 1 | -1;
}

/** Somebody had to start a town. It just wanted a place to put its snacks. */
export function littleTown(pet: PetHandle): Activity {
  const stage = stageFor(pet);
  const props = new Props(pet);
  const s = pet.scale;
  const floor = pet.ground + 2;
  const half = Math.min(400 * s, (stage.width / 2) * 0.9);
  // The whole street has to fit, wherever it is founded.
  const middle = clamp(pet.x, stage.left + half + 10, stage.right - half - 10);
  const plan = [
    { x: -0.3, roof: 0x4a78c9, wide: 92, tall: 66, shop: true },
    { x: 0.32, roof: 0xd8505e, wide: 84, tall: 46, shop: false },
    { x: -0.58, roof: 0x5aa86a, wide: 74, tall: 60, shop: false },
    { x: 0.6, roof: 0xe39a3c, wide: 88, tall: 66, shop: true },
    { x: -0.86, roof: 0xd8505e, wide: 80, tall: 44, shop: false },
    { x: 0.87, roof: 0x7a68c9, wide: 74, tall: 58, shop: false },
  ];
  const houses = plan.map((house) => ({
    view: drawHouse(house.roof, house.wide, house.tall, house.shop),
    x: middle + house.x * half,
    tall: house.tall * s,
  }));
  const flag = drawFlag();
  const crown = drawCrown();
  const lights = new Graphics();
  const lanterns: { view: Graphics; at: Point; when: number }[] = [];
  const citizens: Citizen[] = [];
  let clock = 0;
  let built = 0;
  const cheer = every(520, () => {
    const burst = { x: middle + randomBetween(-0.8, 0.8) * half, y: pet.ground - randomBetween(190, 290) * s };
    const color = pick([0xff8fb0, GOLD, BLUE, 0xb8f0c0]);
    pet.effects.ring(burst, color, 46 * s, 520, 3);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      const spark = new Graphics().circle(0, 0, 2.6 * s).fill(i % 2 ? color : 0xffffff);
      pet.effects.thing(spark, burst, {
        vx: Math.cos(a) * 0.12 * s,
        vy: Math.sin(a) * 0.12 * s,
        gravity: 0.00012,
        lifeMs: 800,
        fade: "end",
      });
    }
    sounds.play("firework");
  });
  const smoke = every(420, () => {
    const house = pick(houses.slice(0, Math.max(1, built)));
    const puff = new Graphics().circle(0, 0, 5 * s).fill({ color: 0xffffff, alpha: 0.7 });
    pet.effects.thing(
      puff,
      { x: house.x + 22 * s, y: floor - house.tall - 40 * s },
      { vy: -0.03, vx: 0.012, grow: 0.0006, lifeMs: 1500, fade: "linear" },
    );
  });
  const walk = (deltaMs: number, party: boolean): void => {
    clock += deltaMs;
    waveFlag(flag.cloth, clock);
    for (const one of citizens) {
      if (!party) {
        one.x += one.dir * deltaMs * 0.03 * s;
        if (Math.abs(one.x - one.home) > 46 * s) one.dir = one.x > one.home ? -1 : 1;
      }
      const hop = Math.abs(Math.sin(clock / (party ? 170 : 210) + one.phase));
      const squash = 1 - Math.max(0, 0.25 - hop) * 0.9;
      one.view.position.set(one.x, floor + 1 - hop * (party ? 22 : 7) * s);
      one.view.scale.set(s * (2 - squash) * one.dir, s * squash);
    }
  };
  const wear = (size: number): void => {
    const top = pet.headTop();
    crown.position.set(top.x, top.y + 6 * s);
    crown.scale.set(s * size);
  };

  return new Sequence(
    [
      {
        ms: 1500,
        enter: () => {
          pet.react({ eyes: "sparkle", mouth: "grin", brows: "raised" }, 1500);
          pet.say(
            pick([
              "Every great nation starts with one very bored slime.",
              "Rule one: no fighting. Rule two: snacks for everybody.",
            ]),
            2500,
          );
          flag.view.scale.set(s, 0);
          props.add(flag.view, { x: middle + (pet.x < middle + 20 ? 1 : -1) * 0.13 * half, y: floor });
          sounds.play("pop");
        },
        tick: (t, deltaMs) => {
          walk(deltaMs, false);
          flag.view.scale.set(s, s * overshoot(part(t, 0.2, 0.7)));
        },
      },
      {
        // Up they go, one after another, and somebody moves into each.
        ms: 3600,
        enter: () => {
          for (const { view, x } of houses) {
            view.scale.set(0);
            props.add(view, { x, y: floor });
          }
        },
        tick: (t, deltaMs) => {
          walk(deltaMs, false);
          houses.forEach(({ view, x }, i) => {
            const when = i * 0.14;
            const up = part(t, when, when + 0.16);
            view.scale.set(s * (0.7 + 0.3 * easeOut(up)), s * Math.max(0, overshoot(up)));
            if (i >= built && t > when) {
              built = i + 1;
              pet.effects.dust({ x, y: pet.ground }, 0, -1, 7, 44 * s);
              sounds.play("clack");
              sounds.play("pop");
              for (const k of [0, 1]) {
                const one: Citizen = {
                  view: drawCitizen(i * 2 + k),
                  x: x + (k ? 24 : -24) * s,
                  home: x + (k ? 30 : -14) * s,
                  phase: Math.random() * 6,
                  dir: k ? 1 : -1,
                };
                citizens.push(one);
                props.add(one.view, { x: one.x, y: floor });
              }
            }
          });
          smoke(t, deltaMs);
          pet.pose.scaleY = 1 + Math.sin(t * TAU * 6) * 0.03;
        },
      },
      {
        // Evening: lanterns between the roofs, lit from the middle out.
        ms: 2600,
        enter: () => {
          pet.pose.scaleY = 1;
          const tops = [...houses].sort((a, b) => a.x - b.x).map(({ x, tall }) => ({ x, y: floor - tall - 34 * s }));
          tops.slice(1).forEach((to, i) => {
            const from = tops[i];
            const sag = 26 * s;
            const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 + sag * 2 };
            lights.moveTo(from.x, from.y).quadraticCurveTo(mid.x, mid.y, to.x, to.y);
            for (const k of [0.25, 0.5, 0.75]) {
              const q = 1 - k;
              const at = {
                x: q * q * from.x + 2 * q * k * mid.x + k * k * to.x,
                y: q * q * from.y + 2 * q * k * mid.y + k * k * to.y,
              };
              const view = drawLantern(pick([0xffb347, 0xff8f6b, GOLD]));
              view.scale.set(0);
              lanterns.push({ view, at, when: (Math.abs(at.x - middle) / half) * 0.6 });
            }
          });
          lights.stroke({ width: 1.8 * s, color: 0x1a2140, alpha: 0.75 });
          props.add(lights);
          for (const { view, at } of lanterns) props.add(view, at);
          pet.react({ eyes: "sparkle", mouth: "smile", brows: "raised", blush: true }, 2600);
          sounds.play("chime");
        },
        tick: (t, deltaMs) => {
          walk(deltaMs, false);
          smoke(t, deltaMs);
          for (const { view, when } of lanterns) {
            view.scale.set(s * 0.9 * overshoot(part(t, when, when + 0.18)));
            view.rotation = Math.sin(clock / 480 + when * 9) * 0.1;
          }
        },
      },
      {
        // They held a vote. It was not consulted.
        ms: 4200,
        enter: () => {
          pet.pose.headroom = 22 * s;
          crown.scale.set(0);
          props.add(crown, pet.headTop(), { front: true });
          pet.react({ eyes: "wide", mouth: "o", brows: "raised", blush: true }, 1200);
          pet.say(
            pick([
              "King? No, no, I'm just the... ooh, it fits. 👑",
              "I only wanted a snack cupboard. Now there's a flag.",
            ]),
            3400,
          );
          sounds.play("fanfare");
        },
        tick: (t, deltaMs) => {
          walk(deltaMs, true);
          cheer(t, deltaMs);
          smoke(t, deltaMs);
          for (const { view, when } of lanterns) view.rotation = Math.sin(clock / 300 + when * 9) * 0.16;
          const drop = part(t, 0, 0.1);
          if (t > 0.3) pet.pose.hover = Math.abs(Math.sin(t * TAU * 3)) * 14 * s;
          wear(easeOut(drop));
          crown.y -= (1 - easeIn(drop)) * 40 * s;
        },
      },
      {
        ms: 1700,
        enter: () => {
          pet.pose.hover = 0;
          pet.react({ eyes: "happy", mouth: "smile", brows: "none", blush: true }, 1700);
          sounds.play("pop");
        },
        tick: (t, deltaMs) => {
          walk(deltaMs, false);
          const away = easeIn(part(t, 0.1, 0.9));
          houses.forEach(({ view }) => view.scale.set(s * (1 - away * 0.4), s * (1 - away)));
          flag.view.scale.set(s, s * (1 - away));
          lights.alpha = 1 - part(t, 0, 0.25);
          for (const { view } of lanterns) view.scale.set(s * 0.9 * (1 - part(t, 0, 0.35)));
          for (const { view } of citizens) view.alpha = 1 - part(t, 0.5, 0.95);
          wear(1 - easeIn(part(t, 0.5, 1)));
        },
      },
    ],
    finish(pet, props),
  );
}

// --- Person: the wolf ------------------------------------------------------------------------

/** Its shadow has a wolf in it. A terrifying one, until somebody scratches behind the ears. */
export function shadowWolf(pet: PetHandle): Activity {
  const stage = stageFor(pet);
  const props = new Props(pet);
  const s = pet.scale;
  const { view: wolf, tail, head, mood } = drawWolf();
  const side = roomier(pet, stage);
  const x = pet.x + side * 92 * s;
  // It faces its person.
  const face = -side;
  const size = 1.04 * s;
  const deep = 118 * size;
  const pool = new Graphics();
  for (const [k, color, alpha] of [
    [1, 0x20254a, 0.45],
    [0.8, 0x151936, 0.8],
    [0.56, 0x0b0e22, 1],
  ] as const)
    pool.ellipse(0, 0, 78 * s * k, 11 * s * k).fill({ color, alpha });
  // Whatever is still in the shadow can't be seen.
  const gate = new Graphics().rect(-140 * s, -260 * s, 280 * s, 260 * s).fill(0xffffff);
  const den = new Container({ children: [wolf, gate] });
  wolf.mask = gate;
  const twister = new Graphics();
  let clock = 0;
  let wag = 0;
  const live = (deltaMs: number, joy: number): void => {
    clock += deltaMs;
    wag += deltaMs * (0.004 + joy * 0.03);
    tail.rotation = Math.sin(wag) * (0.1 + joy * 0.34);
    head.rotation = Math.sin(clock / 700) * 0.03 - joy * 0.1 + Math.sin(clock / 160) * 0.04 * joy;
  };
  const wisps = every(60, () => {
    const wisp = new Graphics()
      .circle(0, 0, randomBetween(3, 8) * s)
      .fill({ color: pick([0x20254a, 0x0b0e22]), alpha: 0.7 });
    pet.effects.thing(
      wisp,
      { x: x + randomBetween(-60, 60) * s, y: pet.ground - 3 },
      { vy: randomBetween(-0.1, -0.04), grow: -0.0008, lifeMs: 900, fade: "end", front: true },
    );
  });
  const spinTwister = (strength: number): void => {
    twister.clear();
    const tall = 170 * s * strength;
    for (let i = 0; i < 8; i++) {
      const k = i / 7;
      const wide = (12 + k * 52) * s;
      const cx = Math.sin(clock / 130 + k * 3) * 9 * s * k;
      const y = -k * tall;
      const from = clock / 85 + i * 1.3;
      for (const [offset, color] of [
        [0, 0xc8d2ff],
        [Math.PI, 0x8ea2ee],
      ])
        for (let a = 0; a <= 1.9; a += 0.19) {
          const px = cx + Math.cos(from + offset + a) * wide;
          const py = y + Math.sin(from + offset + a) * wide * 0.22;
          if (a === 0) twister.moveTo(px, py);
          else twister.lineTo(px, py);
          if (a + 0.19 > 1.9) twister.stroke({ width: (2 + k * 2) * s, color, alpha: 0.7 * strength, cap: "round" });
        }
    }
  };

  return new Sequence(
    [
      {
        ms: 1500,
        enter: () => {
          pool.scale.set(0);
          props.add(pool, { x, y: pet.ground }, {});
          wolf.scale.set(size * face, size);
          wolf.y = deep;
          props.add(den, { x, y: pet.ground });
          pet.react({ eyes: "half", mouth: "smirk", brows: "raised" }, 1500);
          pet.say(pick(["Come out, boy. The shadow needs airing.", "I should warn you: my shadow bites."]), 2300);
          sounds.play("whoosh");
        },
        tick: (t, deltaMs) => {
          live(deltaMs, 0);
          pool.scale.set(easeOut(part(t, 0, 0.6)));
          if (t > 0.2) wisps(t, deltaMs);
        },
      },
      {
        // First the ears, then the eyes, then a great deal of wolf.
        ms: 1700,
        enter: () => {
          pet.effects.shake(4, 1300);
          sounds.play("thud");
        },
        tick: (t, deltaMs) => {
          live(deltaMs, 0);
          wolf.y = deep * (1 - 0.34 * ease(part(t, 0, 0.35)) - 0.66 * easeOut(part(t, 0.5, 0.95)));
          wisps(t, deltaMs);
        },
      },
      {
        // The most feared beast in the forest.
        ms: 3000,
        enter: () => {
          wolf.y = 0;
          pet.react({ eyes: "happy", mouth: "smile", brows: "none", blush: true }, 3000);
          pet.say(
            pick([
              "Who's the terror of the forest? You are! Yes you are! 🐺",
              "Heroes run from him. He thinks they want to play.",
            ]),
            2900,
          );
        },
        tick: (t, deltaMs) => {
          const joy = ease(part(t, 0.1, 0.5));
          live(deltaMs, joy);
          if (t > 0.18) mood(true);
          raise(pet, 0.3 * ease(part(t, 0, 0.15)) + Math.sin(clock / 120) * 0.07);
          pet.pose.lean = side * 0.06 * ease(part(t, 0, 0.2));
          if (t > 0.2 && Math.random() < deltaMs / 420)
            pet.effects.heart({ x: x + randomBetween(-20, 26) * s, y: pet.ground - 118 * s });
        },
      },
      {
        // The tail is a weather event.
        ms: 2900,
        enter: () => {
          props.add(twister, { x: x + side * 52 * s, y: pet.ground });
          pet.react({ eyes: "wide", mouth: "scream", brows: "worried", sweat: true }, 2700);
          pet.say(pick(["Small wags! SMALL WAGS!", "The tail! Mind the TAIL! 🌪️"]), 2300);
          sounds.play("whoosh");
        },
        tick: (t, deltaMs) => {
          const power = Math.sin(Math.min(1, t * 1.5) * (Math.PI / 2)) * (1 - easeIn(part(t, 0.78, 1)));
          live(deltaMs, 1 + power * 0.8);
          spinTwister(Math.max(0.01, power));
          raise(pet, 0.5 * power + Math.sin(clock / 60) * 0.08);
          pet.pose.lean = -side * 0.14 * power + Math.sin(clock / 50) * 0.02 * power;
          if (Math.random() < deltaMs / 45) {
            const leaf = new Graphics()
              .moveTo(-6, 0)
              .quadraticCurveTo(0, -5, 6, 0)
              .quadraticCurveTo(0, 5, -6, 0)
              .fill(pick([0x5fd69a, 0x8ff0b8, 0xffd35c]));
            leaf.scale.set(s);
            const a = Math.random() * TAU;
            const up = randomBetween(10, 150) * s;
            pet.effects.thing(
              leaf,
              { x: twister.x + Math.cos(a) * 50 * s, y: pet.ground - up },
              {
                vx: Math.sin(a) * 0.24 * s,
                vy: randomBetween(-0.12, 0),
                spin: 0.02,
                lifeMs: 800,
                fade: "end",
                front: true,
              },
            );
          }
          if (Math.random() < deltaMs / 380) sounds.play("whoosh");
        },
      },
      {
        ms: 1800,
        enter: () => {
          props.remove(twister);
          pet.react({ eyes: "dizzy", mouth: "smile", brows: "none", blush: true }, 1800);
          pet.say(pick(["Good boy. We'll fix the roof tomorrow.", "Ten out of ten. Would be blown away again."]), 2500);
          raise(pet, 0);
        },
        tick: (t, deltaMs) => {
          live(deltaMs, 0.5 * (1 - t));
          pet.pose.lean = Math.sin(t * 9) * 0.05 * (1 - t);
        },
      },
      {
        ms: 1500,
        enter: () => {
          mood(false);
          sounds.play("whoosh");
        },
        tick: (t, deltaMs) => {
          live(deltaMs, 0);
          wolf.y = deep * easeIn(part(t, 0, 0.7));
          pool.scale.set(1 - easeIn(part(t, 0.65, 1)));
          wisps(t, deltaMs);
        },
      },
    ],
    () => {
      if (!wolf.destroyed) wolf.mask = null;
      finish(pet, props)();
    },
  );
}

// --- Person: the black flame ------------------------------------------------------------------

/** Target practice with a flame that doesn't really do "a little". */
export function blackFlame(pet: PetHandle): Activity {
  const stage = stageFor(pet);
  const props = new Props(pet);
  const s = pet.scale;
  const side = roomier(pet, stage);
  const x = clamp(pet.x + side * 290 * s, stage.left + 130 * s, stage.right - 130 * s);
  const dummy = drawDummy();
  const { view: ball, tongues } = drawFireball(20);
  const dome = new Container();
  const shell = new Graphics();
  const reach = 112 * s;
  for (const [k, color, alpha] of [
    [1.14, BLACK_FIRE[0], 0.14],
    [1, BLACK_FIRE[1], 0.62],
    [0.86, BLACK_FIRE[2], 0.86],
  ] as const)
    shell
      .moveTo(-reach * k, 0)
      .arc(0, 0, reach * k, Math.PI, TAU)
      .closePath()
      .fill({ color, alpha });
  shell
    .moveTo(-reach, 0)
    .arc(0, 0, reach, Math.PI, TAU)
    .stroke({ width: 4 * s, color: 0xb79bff });
  const licks = Array.from({ length: 9 }, (_, i) => {
    const a = Math.PI + ((i + 0.5) / 9) * Math.PI;
    const lick = new Graphics()
      .moveTo(-15 * s, 4)
      .bezierCurveTo(-14 * s, -22 * s, -3 * s, -24 * s, 4 * s, -48 * s)
      .bezierCurveTo(7 * s, -26 * s, 17 * s, -18 * s, 15 * s, 4)
      .closePath()
      .fill(BLACK_FIRE[1])
      .stroke({ width: 3 * s, color: BLACK_FIRE[0], join: "round" });
    lick.position.set(Math.cos(a) * reach * 0.95, Math.sin(a) * reach * 0.95);
    lick.rotation = a + Math.PI / 2;
    dome.addChild(lick);
    return lick;
  });
  dome.addChild(shell);
  let clock = 0;
  const palm = (): Point => pet.toGlobal({ x: 0, y: -156 });
  const burn = (deltaMs: number): void => {
    clock += deltaMs;
    tongues.forEach((tongue, i) => {
      tongue.rotation += deltaMs * (i % 2 ? 0.004 : -0.003);
      tongue.scale.set(0.9 + Math.sin(clock / 60 + i * 2) * 0.16);
    });
  };
  const ember = (at: Point, spread: number): void => {
    const spark = new Graphics().circle(0, 0, randomBetween(2, 5) * s).fill(pick([...BLACK_FIRE, 0xb79bff]));
    pet.effects.thing(
      spark,
      { x: at.x + randomBetween(-spread, spread), y: at.y + randomBetween(-spread, spread) * 0.5 },
      { vy: randomBetween(-0.16, -0.05), vx: randomBetween(-0.03, 0.03), grow: -0.0006, lifeMs: 750, front: true },
    );
  };

  return new Sequence(
    [
      {
        ms: 1500,
        enter: () => {
          personOf(pet)?.holdSlime(false);
          dummy.scale.set(s, 0);
          props.add(dummy, { x, y: pet.ground + 1 });
          pet.react({ eyes: "normal", mouth: "smirk", brows: "focused" }, 1500);
          pet.say(pick(["Flame practice. The volunteer is very brave.", "Today's goal: toast. Just toast."]), 2300);
          sounds.play("pop");
        },
        tick: (t) => {
          dummy.scale.set(s, s * overshoot(part(t, 0.1, 0.45)));
          dummy.rotation = Math.sin(t * 16) * 0.05 * (1 - t);
        },
      },
      {
        // It gathers over a raised hand, and the light bends away from it.
        ms: 2500,
        enter: () => {
          ball.scale.set(0);
          props.add(ball, palm(), { front: true });
          castCircle(pet, { x: pet.x, y: pet.ground - 2 }, 84 * s, BLACK_FIRE[0], 3300, { flatten: 0.26, spin: 0.002 });
          castCircle(pet, palm(), 46 * s, 0xb79bff, 2400, { spin: -0.003 });
          pet.react({ eyes: "half", mouth: "smirk", brows: "focused" }, 2500);
          pet.pose.headroom = 74 * s;
          voice(
            pet,
            stage,
            L("« Black Flame: ready. Please aim. »", "« Chama Negra: pronta. Favor mirar. »"),
            VIOLET,
            2300,
            130,
          );
          sounds.play("gather");
        },
        tick: (t, deltaMs) => {
          burn(deltaMs);
          raise(pet, ease(part(t, 0, 0.25)));
          const at = palm();
          ball.position.set(at.x + Math.sin(clock / 40) * t * 1.6, at.y);
          ball.scale.set(s * easeOut(t) * 1.1);
          pet.pose.hover = ease(t) * 12 * s;
          if (Math.random() < deltaMs / 30) pet.effects.charge(at, 84 * s, [BLACK_FIRE[0], BLACK_FIRE[1], 0xb79bff]);
        },
      },
      {
        ms: 480,
        enter: () => {
          pet.react({ eyes: "wide", mouth: "shout", brows: "angry" }, 1000);
          sounds.play("whoosh");
        },
        tick: (t, deltaMs) => {
          burn(deltaMs);
          raise(pet, 1 - t * 0.6);
          const from = palm();
          const to = { x, y: pet.ground - 50 * s };
          const k = easeIn(t);
          ball.position.set(
            from.x + (to.x - from.x) * k,
            from.y + (to.y - from.y) * k - Math.sin(t * Math.PI) * 30 * s,
          );
          pet.pose.lean = side * 0.14 * ease(t);
          ember({ x: ball.x, y: ball.y }, 10 * s);
          ember({ x: ball.x, y: ball.y }, 10 * s);
        },
      },
      {
        // A perfect dome of it. The dummy regrets volunteering.
        ms: 2700,
        enter: () => {
          props.remove(ball);
          dome.scale.set(0);
          props.add(dome, { x, y: pet.ground }, { front: true });
          castCircle(pet, { x, y: pet.ground - 2 }, 150 * s, BLACK_FIRE[0], 2600, { flatten: 0.2, spin: 0.0024 });
          castCircle(pet, { x, y: pet.ground - reach * 1.45 }, 62 * s, 0xb79bff, 2400, { flatten: 0.26, spin: -0.003 });
          pet.effects.flash(200, 0xcdbdff, 0.28);
          pet.effects.ring({ x, y: pet.ground - 20 }, 0xb79bff, 240 * s, 620, 5, 0.4);
          pet.effects.shake(9, 1900);
          pet.react({ eyes: "wide", mouth: "o", brows: "raised", sweat: true }, 2700);
          sounds.play("bigBoom");
        },
        tick: (t, deltaMs) => {
          clock += deltaMs;
          raise(pet, 0.4 * (1 - ease(part(t, 0, 0.4))));
          pet.pose.lean = -side * 0.08 * (1 - part(t, 0.7, 1));
          pet.pose.hover = 12 * s * (1 - ease(part(t, 0, 0.3)));
          pet.pose.headroom = 0;
          const shut = easeIn(part(t, 0.78, 1));
          const pulse = 1 + Math.sin(clock / 45) * 0.018;
          dome.scale.set(
            overshoot(part(t, 0, 0.18)) * pulse * (1 - shut),
            easeOut(part(t, 0, 0.2)) * pulse * (1 - shut),
          );
          licks.forEach((lick, i) => lick.scale.set(1, 0.75 + Math.sin(clock / 85 + i * 1.9) * 0.4));
          if (t > 0.2) dummy.visible = false;
          ember({ x, y: pet.ground - 60 * s }, reach);
        },
      },
      {
        // What's left: a hat's worth of ash, and a survivor.
        ms: 2800,
        enter: () => {
          props.remove(dome);
          const ash = new Graphics()
            .moveTo(-30, 0)
            .quadraticCurveTo(-18, -13, -4, -12)
            .quadraticCurveTo(12, -15, 30, 0)
            .closePath()
            .fill(0x4a4760)
            .stroke({ width: 2.2, color: 0x1a2140, join: "round" })
            .circle(0, -21, 9)
            .fill(0xffffff)
            .stroke({ width: 2.6, color: 0xd8505e })
            .circle(0, -21, 3.6)
            .fill(0xd8505e);
          ash.scale.set(s);
          props.add(ash, { x, y: pet.ground + 1 });
          pet.effects.puff({ x, y: pet.ground - 24 * s }, 1.5);
          pet.effects.dust({ x, y: pet.ground }, 0, -1, 10, 70 * s);
          pet.react({ eyes: "happy", mouth: "smile", brows: "worried", sweat: true, blush: true }, 2800);
          pet.say(
            pick([
              "...I was aiming for 'warm'.",
              "Good news: bullseye. Bad news: that's all there is of him.",
              "The toast is ready. The kitchen isn't.",
            ]),
            2900,
          );
        },
        tick: (t) => {
          pet.pose.lean = Math.sin(t * TAU) * 0.03;
        },
      },
    ],
    finish(pet, props),
  );
}

// --- Person: the wings -----------------------------------------------------------------------

/** The full transformation: a moon, wings, a very serious face. It lasts as long as it lasts. */
export function demonWings(pet: PetHandle): Activity {
  const stage = stageFor(pet);
  const props = new Props(pet);
  const s = pet.scale;
  const moon = new Container();
  const size = 150 * s;
  moon.addChild(
    new Graphics()
      .circle(0, 0, size * 1.5)
      .fill({ color: 0xb79bff, alpha: 0.07 })
      .circle(0, 0, size * 1.24)
      .fill({ color: 0xb79bff, alpha: 0.12 })
      .circle(0, 0, size)
      .fill({ color: 0xe9e0ff, alpha: 0.95 })
      .circle(-size * 0.4, -size * 0.2, size * 0.2)
      .circle(size * 0.38, size * 0.34, size * 0.24)
      .circle(size * 0.26, -size * 0.5, size * 0.12)
      .fill({ color: 0xc3b2f0, alpha: 0.75 }),
  );
  const pair = new Container();
  const wings = [-1, 1].map((side) => {
    const holder = new Container({ children: [drawWing()] });
    holder.position.x = side * 9;
    holder.scale.x = side;
    pair.addChild(holder);
    return { holder, side };
  });
  const home = pet.x;
  const wide = Math.min(210 * s, Math.max(0, Math.min(home - stage.left, stage.right - home) - 90 * s));
  const high = 118 * s;
  let clock = 0;
  let beat = 0;
  let spread = 0;
  const fly = (deltaMs: number, pace: number): void => {
    clock += deltaMs;
    beat += deltaMs * pace;
    const flap = Math.sin(beat);
    for (const { holder, side } of wings) {
      holder.rotation = side * ((1 - spread) * 1.1 - flap * 0.24 * spread);
      holder.scale.set(side * (0.25 + 0.75 * spread), 0.3 + spread * (0.7 + flap * 0.1));
    }
    const back = pet.toGlobal({ x: 0, y: -52 });
    pair.position.copyFrom(back);
    pair.rotation = pet.pose.lean;
    pair.scale.set(s * 1.05);
  };
  const aura = every(48, () => {
    const mote = new Graphics().poly([0, -6, 2.6, 0, 0, 6, -2.6, 0]).fill(pick([0xb79bff, VIOLET, GOLD, 0x2a2350]));
    mote.scale.set(s * randomBetween(0.6, 1.3));
    pet.effects.thing(mote, pet.toGlobal({ x: randomBetween(-56, 56), y: randomBetween(-10, 10) }), {
      vy: randomBetween(-0.17, -0.07),
      lifeMs: 950,
      fade: "end",
    });
  });
  const feather = (): void => {
    const view = new Graphics()
      .moveTo(-9, 0)
      .quadraticCurveTo(0, -5, 10, 0)
      .quadraticCurveTo(0, 5, -9, 0)
      .fill(0x4f3f9c)
      .stroke({ width: 1.4, color: 0x0d0a1e });
    view.scale.set(s);
    pet.effects.thing(view, pet.toGlobal({ x: randomBetween(-80, 80), y: -70 }), {
      vx: randomBetween(-0.03, 0.03),
      vy: 0.05,
      spin: randomBetween(-0.004, 0.004),
      lifeMs: 1700,
      fade: "end",
    });
  };

  return new Sequence(
    [
      {
        ms: 1900,
        enter: () => {
          moon.alpha = 0;
          props.add(moon, { x: home, y: pet.ground - 60 * s });
          castCircle(pet, { x: home, y: pet.ground - 2 }, 118 * s, VIOLET, 4600, { flatten: 0.26, spin: 0.0016 });
          pet.react({ eyes: "closed", mouth: "flat", brows: "none" }, 1900);
          voice(pet, stage, L("« Evolution has begun. »", "« A evolução começou. »"), VIOLET, 1800);
          sounds.play("gather");
        },
        tick: (t, deltaMs) => {
          clock += deltaMs;
          aura(t, deltaMs);
          moon.alpha = ease(t);
          moon.y = pet.ground - (60 + 116 * easeOut(t)) * s;
          pet.pose.hover = ease(t) * high * 0.5;
        },
      },
      {
        // One beat of wings, and the floor feels it.
        ms: 1500,
        enter: () => {
          fly(0, 0);
          props.add(pair, pair.position);
          pet.effects.flash(180, 0xd9ccff, 0.22);
          pet.effects.ring(pet.toGlobal({ x: 0, y: -60 }), 0xb79bff, 220 * s, 700, 5);
          pet.effects.dust({ x: home, y: pet.ground }, 0, -1, 10, 90 * s);
          pet.effects.shake(6, 500);
          pet.react({ eyes: "wide", mouth: "smirk", brows: "focused" }, 1500);
          sounds.play("boom");
          sounds.play("whoosh");
        },
        tick: (t, deltaMs) => {
          spread = overshoot(part(t, 0, 0.45));
          fly(deltaMs, 0.007);
          aura(t, deltaMs);
          pet.pose.hover = high * (0.5 + 0.5 * ease(t));
        },
      },
      {
        // A lap in front of the moon, taking itself very seriously.
        ms: 4600,
        enter: () => {
          pet.react({ eyes: "half", mouth: "smirk", brows: "sly" }, 4600);
          pet.say(
            pick(["Bow before me! ...Or wave. Waving is fine. 🌙", "Fear me. Or don't. I also do discounts. 🌙"]),
            3000,
          );
        },
        tick: (t, deltaMs) => {
          spread = 1;
          fly(deltaMs, 0.0068);
          aura(t, deltaMs);
          const a = ease(t) * TAU;
          pet.setX(home + Math.sin(a) * wide);
          pet.pose.lean = Math.cos(a) * 0.16 * Math.sin(t * Math.PI) * (wide > 0 ? 1 : 0);
          pet.pose.hover = high + Math.sin(a * 2) * 20 * s + Math.sin(beat + 2) * 5 * s;
          raise(pet, 0.35 * Math.sin(t * Math.PI));
          if (Math.random() < deltaMs / 700) feather();
          if (Math.random() < deltaMs / 1100) sounds.play("whoosh");
        },
      },
      {
        // And then its nose itches.
        ms: 1100,
        enter: () => {
          raise(pet, 0);
          pet.react({ eyes: "squeeze", mouth: "o", brows: "worried", blush: true }, 1100);
          pet.say(pick(["Ah... aah...", "Hold on... my nose..."]), 1000);
        },
        tick: (t, deltaMs) => {
          fly(deltaMs, 0.0068 * (1 - t * 0.6));
          pet.pose.lean = -0.12 * ease(t);
          pet.pose.scaleY = 1 + 0.05 * ease(t);
        },
      },
      {
        ms: 640,
        enter: () => {
          pet.say(pick(["...CHOO!", "ATCHOO!"]), 1100);
          pet.react({ eyes: "wide", mouth: "scream", brows: "worried" }, 700);
          props.remove(pair);
          const at = pet.toGlobal({ x: 0, y: -60 });
          pet.effects.puff(at, 1.7);
          for (let i = 0; i < 12; i++) feather();
          pet.effects.sparkles(at, 14, 60 * s, [0xb79bff, VIOLET, 0xffffff]);
          sounds.play("pop");
        },
        tick: (t) => {
          pet.pose.scaleY = 1;
          pet.pose.lean = 0.1 * (1 - t);
          pet.pose.hover = high * (1 - easeIn(t));
          moon.alpha = 1 - t * 0.6;
        },
      },
      {
        ms: 2400,
        enter: () => {
          pet.pose.hover = 0;
          pet.effects.dust({ x: pet.x, y: pet.ground }, 0, -1, 10, 60 * s);
          pet.effects.shake(5, 260);
          sounds.play("splash");
          pet.react({ eyes: "dizzy", mouth: "smile", brows: "none", blush: true }, 2400);
          pet.say(pick(["Demon lord is a part-time position.", "You saw nothing. The wings were a rental."]), 2600);
        },
        tick: (t) => {
          moon.alpha = 0.4 * (1 - part(t, 0, 0.6));
          pet.pose.scaleY = 1 - Math.sin(part(t, 0, 0.2) * Math.PI) * 0.22;
          pet.pose.scaleX = 1 + Math.sin(part(t, 0, 0.2) * Math.PI) * 0.12;
        },
      },
    ],
    finish(pet, props),
  );
}
