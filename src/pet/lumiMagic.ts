/**
 * Lumi's big magic: the piercing light she aims at your cursor, the field of
 * flowers she likes a lot better, and the treasure chests she never learns from.
 */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp, pick, randomBetween } from "../shared/math";
import { ease, every, NEUTRAL_POSE, Sequence, type Activity, type PetHandle } from "./hobbies";
import { easeIn, easeOut, overshoot, part, Props, stageFor, TAU } from "./showKit";
import { sounds } from "./sounds";
import { castCircle, spellCircle } from "./spellCircle";

const NIGHT = 0x0a0d24;
const VIOLET = 0x6a5cff;
const ICE = 0xbfdcff;
const PALE = 0xf1f7ff;
/** Longer than any row of monitors: her beams don't stop at the target. */
const REACH = 5200;

const staffTip = (pet: PetHandle): Point => pet.toGlobal(pet.character.wand ?? { x: 0, y: -100 });
const along = (from: Point, angle: number, distance: number): Point => ({
  x: from.x + Math.cos(angle) * distance,
  y: from.y + Math.sin(angle) * distance,
});

/** One of her beams: a dark rim, a cold body, a white heart and two threads of light wound around it. */
function piercingLight(pet: PetHandle, from: Point, angle: number, width: number, lifeMs: number): void {
  const view = new Container();
  const shaft = new Graphics();
  for (const [k, color, alpha] of [
    [4.6, VIOLET, 0.09],
    [2.9, VIOLET, 0.2],
    [1.7, NIGHT, 0.72],
    [1.24, 0x8f9dff, 0.95],
    [0.9, ICE, 1],
    [0.52, 0xffffff, 1],
  ] as const)
    shaft.roundRect(-width * k * 0.4, (-width * k) / 2, REACH, width * k, (width * k) / 2).fill({ color, alpha });
  const threads = new Graphics();
  const turn = width * 5.5;
  for (const phase of [0, Math.PI]) {
    for (let x = turn; x <= REACH; x += turn / 26) {
      const y = Math.sin((x / turn) * TAU + phase) * width * 1.15;
      if (x === turn) threads.moveTo(x, y);
      else threads.lineTo(x, y);
    }
    threads.stroke({ width: Math.max(1.4, width * 0.07), color: PALE, alpha: 0.75 });
  }
  // The flare where it leaves the circle.
  const flare = new Graphics();
  const spark = Math.min(width, 26 + width * 0.12);
  for (const [size, turned] of [
    [3.6, 0],
    [2.2, Math.PI / 4],
  ])
    for (let i = 0; i < 4; i++) {
      const a = turned + (i / 4) * TAU;
      const tip = { x: Math.cos(a) * spark * size, y: Math.sin(a) * spark * size };
      const side = { x: -Math.sin(a) * spark * 0.26, y: Math.cos(a) * spark * 0.26 };
      flare.poly([side.x, side.y, tip.x, tip.y, -side.x, -side.y]).fill({ color: 0xffffff, alpha: 0.9 });
    }
  flare.circle(0, 0, spark * 0.95).fill(0xffffff);
  view.addChild(shaft, threads, flare);
  view.rotation = angle;
  view.scale.set(0.02, 1);
  pet.effects.thing(view, from, {
    lifeMs,
    fade: "none",
    front: true,
    tick: (p, deltaMs) => {
      const t = 1 - p.lifeMs / p.maxLifeMs;
      const age = p.maxLifeMs - p.lifeMs;
      // It is there before you see it coming, holds, then closes like an eye.
      const thin = 1 - easeIn(part(t, 0.45, 1));
      view.scale.set(Math.max(0.02, easeOut(age / 90)), Math.max(0.01, thin * (1 + Math.sin(age / 14) * 0.06)));
      threads.x = (threads.x + deltaMs * 2.4) % turn;
      threads.x -= threads.x > 0 ? turn : 0;
      flare.rotation += deltaMs * 0.004;
      view.alpha = Math.min(1, thin * 3);
    },
  });
}

/**
 * Lumi, not joking: the light goes out, a wall of circles opens around her and
 * every one of them turns to follow your cursor. They fire faster and faster,
 * each beam running through the target and off the screen. Then they close, and
 * a single huge one carries the cursor away with it.
 */
export function piercingLights(pet: PetHandle): Activity {
  const stage = stageFor(pet);
  const props = new Props(pet);
  const u = stage.unit;
  const veil = new Graphics().rect(0, 0, stage.width, stage.height).fill(NIGHT);
  const rise = 84 * pet.scale;
  const home = pet.x;
  const gates: { view: Container; dial: Graphics; core: Graphics; at: Point; turned: number; kick: number }[] = [];
  const total = 12;
  const shots = 22;
  let fired = 0;
  let clock = 0;
  let facing: 1 | -1 = 1;
  let muzzle: Point = { x: pet.x, y: pet.ground };
  let angle = 0;
  // Without a cursor in reach (or with it right on top of her), she picks a spot across the screen.
  const spare: Point = {
    x: pet.x < stage.middle ? stage.right - stage.width * 0.16 : stage.left + stage.width * 0.16,
    y: stage.top + stage.height * 0.42,
  };
  const target = (): Point => {
    const cursor = pet.cursor;
    const chest = pet.toGlobal({ x: 0, y: -pet.character.height * 0.6 });
    return cursor && Math.hypot(cursor.x - chest.x, cursor.y - chest.y) > 150 ? cursor : spare;
  };
  const face = (): void => {
    facing = target().x >= pet.x ? 1 : -1;
    pet.pose.scaleX = facing;
  };
  const push = (from: Point, a: number, force: number, reach: number): void => {
    const cursor = pet.cursor;
    if (!cursor) return;
    const dx = cursor.x - from.x;
    const dy = cursor.y - from.y;
    const ahead = dx * Math.cos(a) + dy * Math.sin(a);
    const aside = Math.abs(dy * Math.cos(a) - dx * Math.sin(a));
    if (ahead > 0 && aside < reach) pet.pushCursor(Math.cos(a) * force, Math.sin(a) * force);
  };
  const strike = (at: Point, a: number): void => {
    pet.effects.ring(at, 0xffffff, 62 * u, 260, 5);
    pet.effects.ring(at, VIOLET, 120 * u, 460, 3);
    pet.effects.sparkles(at, 5, 34 * u, [0xffffff, ICE, VIOLET]);
    // Splinters of light thrown out behind the target.
    for (let i = 0; i < 5; i++) {
      const out = a + randomBetween(-0.7, 0.7);
      const splinter = new Graphics().poly([-13, 0, 0, -2.4, 22, 0, 0, 2.4]).fill(pick([0xffffff, ICE, 0x9d92ff]));
      splinter.rotation = out;
      const speed = randomBetween(0.5, 1.3);
      pet.effects.thing(splinter, at, {
        vx: Math.cos(out) * speed,
        vy: Math.sin(out) * speed,
        drag: 0.002,
        lifeMs: randomBetween(240, 480),
        fade: "end",
        front: true,
      });
    }
  };
  /** Every circle keeps an eye on the target. */
  const watch = (deltaMs: number): void => {
    clock += deltaMs;
    const to = target();
    gates.forEach(({ view, dial, core, at }, i) => {
      const gate = gates[i];
      gate.kick *= Math.exp(-deltaMs / 90);
      const a = Math.atan2(to.y - at.y, to.x - at.x);
      const float = Math.sin(clock / 420 + i) * 5 * u;
      view.position.set(at.x - Math.cos(a) * gate.kick, at.y + float - Math.sin(a) * gate.kick);
      view.rotation = a;
      dial.rotation += deltaMs * 0.0032 * (i % 2 ? 1 : -1);
      core.scale.set(0.75 + Math.sin(clock / 60 + i) * 0.16 + gate.kick * 0.03);
    });
  };
  const open = (i: number): void => {
    // Two arcs of circles, over and around her.
    const row = i % 2;
    const a = -Math.PI / 2 + ((i - (total - 1) / 2) / (total - 1)) * Math.PI * 1.16;
    const r = (row ? 300 : 205) * u;
    const middle = pet.toGlobal({ x: 0, y: -pet.character.height * 0.5 });
    const at = {
      x: clamp(middle.x + Math.cos(a) * r * 1.35, stage.left + 40, stage.right - 40),
      y: Math.max(stage.top + 50, middle.y + Math.sin(a) * r),
    };
    const view = new Container();
    const squash = new Container();
    squash.scale.x = 0.36;
    const size = (row ? 58 : 46) * u;
    const dial = spellCircle(size, row ? 0xa79dff : ICE);
    const rim = new Graphics().circle(0, 0, size * 1.22).stroke({ width: 5, color: VIOLET, alpha: 0.35 });
    squash.addChild(new Graphics().circle(0, 0, size).fill({ color: NIGHT, alpha: 0.6 }), rim, dial);
    const core = new Graphics()
      .circle(0, 0, 15 * u)
      .fill({ color: VIOLET, alpha: 0.35 })
      .circle(0, 0, 8.5 * u)
      .fill(PALE);
    view.addChild(squash, core);
    view.scale.set(0);
    gates.push({ view: props.add(view, at), dial, core, at, turned: 0, kick: 0 });
    pet.effects.ring(at, 0xffffff, size * 1.4, 300, 2);
    if (i % 2 === 0) sounds.play("sparkle");
  };
  const gather = every(38, () => pet.effects.charge(muzzle, 150 * u));

  return new Sequence(
    [
      {
        // The light goes out of the room. She hasn't raised her voice.
        ms: 1300,
        enter: () => {
          veil.alpha = 0;
          props.add(veil, { x: stage.left, y: stage.top });
          face();
          castCircle(pet, { x: pet.x, y: pet.ground - 2 }, 120 * pet.scale, 0xa79dff, 7600, {
            flatten: 0.24,
            spin: 0.001,
          });
          pet.react({ eyes: "half", mouth: "flat", brows: "none" }, 1400);
          pet.say(pick(["Don't move. It's quicker that way.", "I've had a thousand years to perfect this one."]), 2000);
          sounds.play("whoosh");
        },
        tick: (t) => {
          veil.alpha = 0.62 * ease(t);
          pet.pose.hover = easeOut(t) * rise;
          if (Math.random() < 0.3) pet.effects.wind({ x: pet.x, y: pet.ground - 60 }, 0, -0.6, 70 * pet.scale);
        },
      },
      {
        // One circle after another, all of them looking the same way.
        ms: 1700,
        enter: () => pet.react({ eyes: "normal", mouth: "flat", brows: "focused" }, 6200),
        tick: (t, deltaMs) => {
          face();
          while (gates.length < Math.min(total, Math.floor(t * (total + 2)))) open(gates.length);
          watch(deltaMs);
          gates.forEach(({ view }, i) => view.scale.set(overshoot(part(t, i / (total + 2), i / (total + 2) + 0.16))));
          pet.pose.hover = rise + Math.sin(clock / 300) * 4;
        },
      },
      {
        // They fire, slowly at first and then without a pause.
        ms: 3000,
        enter: () => pet.effects.shake(5, 3000),
        tick: (t, deltaMs) => {
          face();
          watch(deltaMs);
          gates.forEach(({ view }) => view.scale.set(1));
          pet.pose.hover = rise + Math.sin(clock / 300) * 4;
          pet.pose.lean = -0.05 * facing;
          while (fired < Math.min(shots, Math.floor(Math.pow(t, 1.5) * (shots + 1)))) {
            const gate = gates[(fired * 5) % gates.length];
            const to = target();
            const from = { x: gate.view.x, y: gate.view.y };
            const a = Math.atan2(to.y - from.y, to.x - from.x);
            piercingLight(pet, from, a, randomBetween(9, 13) * u, 460);
            strike(to, a);
            push(from, a, 34, 90);
            gate.kick = 30 * u;
            if (fired % 5 === 0) pet.effects.flash(120, 0xdfe6ff, 0.16);
            sounds.play(fired % 2 ? "zap" : "beam");
            fired += 1;
          }
        },
      },
      {
        // Silence. The circles go out and line up, one behind another, in front of the staff.
        ms: 1500,
        enter: () => {
          face();
          const tip = staffTip(pet);
          const to = target();
          angle = Math.atan2(to.y - tip.y, to.x - tip.x);
          muzzle = along(tip, angle, 96 * u);
          pet.react({ eyes: "closed", mouth: "flat", brows: "none" }, 900);
          pet.say(pick(["...Enough practice.", "Now, the real one."]), 1500);
          [74, 112, 156, 96].forEach((size, i) =>
            castCircle(
              pet,
              along(muzzle, angle, i * 58 * u),
              size * u,
              [PALE, 0xa79dff, ICE, 0xffffff][i],
              3500 - i * 120,
              {
                flatten: 0.3,
                tilt: angle + Math.PI / 2,
                spin: 0.004 * (i % 2 ? -1 : 1),
              },
            ),
          );
        },
        tick: (t, deltaMs) => {
          watch(deltaMs);
          gather(t, deltaMs);
          for (const { view } of gates) view.scale.set(Math.max(0, 1 - easeIn(part(t, 0, 0.5))));
          veil.alpha = 0.62 + 0.2 * ease(t);
          pet.pose.hover = rise + Math.sin(clock / 300) * 4;
        },
      },
      {
        // And there it goes, through your cursor and out the other side of the world.
        ms: 2000,
        enter: () => {
          pet.react({ eyes: "wide", mouth: "flat", brows: "angry" }, 2000);
          pet.effects.flash(320, 0xe8ecff, 0.6);
          pet.effects.shake(16, 1700);
          piercingLight(pet, muzzle, angle, 74 * u, 1900);
          pet.effects.ring(muzzle, 0xffffff, 260 * u, 600, 8);
          pet.effects.ring(muzzle, VIOLET, 420 * u, 900, 5);
          sounds.play("bigBoom");
          sounds.play("beam");
        },
        tick: (t, deltaMs) => {
          veil.alpha = 0.82 - 0.2 * t;
          pet.pose.hover = rise + randomBetween(-2, 2) * (1 - t);
          pet.pose.lean = -0.16 * facing * (1 - t);
          pet.setX(clamp(home - facing * 26 * easeOut(t), stage.left + 60, stage.right - 60));
          if (t > 0.72) return;
          // The cursor is swept along for as long as the light lasts.
          push(muzzle, angle, deltaMs * 1.7, 170 * u);
          if (Math.random() < 0.55) {
            // Rings race down the beam, seen from the side.
            const ring = new Container();
            ring.addChild(
              new Graphics().ellipse(0, 0, 26 * u, 96 * u).stroke({ width: 5, color: PALE, alpha: 0.85 }),
              new Graphics().ellipse(0, 0, 34 * u, 122 * u).stroke({ width: 2.5, color: VIOLET, alpha: 0.7 }),
            );
            ring.rotation = angle;
            pet.effects.thing(ring, muzzle, {
              vx: Math.cos(angle) * 3.2,
              vy: Math.sin(angle) * 3.2,
              grow: 0.0008,
              lifeMs: 620,
              fade: "end",
              front: true,
            });
          }
          const near = along(muzzle, angle, randomBetween(60, stage.width * 0.8));
          pet.effects.sparkles(near, 2, 90 * u, [0xffffff, ICE, 0x9d92ff]);
        },
      },
      {
        ms: 2000,
        enter: () => {
          pet.react({ eyes: "half", mouth: "flat", brows: "none" }, 2100);
          pet.say(
            pick([
              "It used to be a forbidden spell. Now it's homework.",
              "Still standing? Impressive.",
              "Hm. Adequate.",
            ]),
            2300,
          );
        },
        tick: (t) => {
          veil.alpha = 0.62 * (1 - ease(part(t, 0, 0.7)));
          pet.pose.hover = rise * (1 - ease(t));
          pet.pose.lean = 0;
        },
      },
    ],
    () => {
      props.clear();
      Object.assign(pet.pose, NEUTRAL_POSE);
    },
  );
}

// --- The field ----------------------------------------------------------------------

const BLUES = [0x5f8dff, 0x7fa8ff, 0x9cc4ff, 0x6f7bf2] as const;
const OTHERS = [0xffffff, 0xe6dcff, 0xfff0b0] as const;

/** A flower on its stem, its foot on (0, 0). Mostly blue ones: she has her reasons. */
function meadowFlower(tall: number, size: number, faded: number): Graphics {
  const lean = randomBetween(-0.16, 0.16) * tall;
  const color = Math.random() < 0.72 ? pick(BLUES) : pick(OTHERS);
  const g = new Graphics()
    .moveTo(0, 0)
    .quadraticCurveTo(-lean * 0.4, -tall * 0.5, lean, -tall)
    .stroke({ width: Math.max(1.8, size * 0.3), color: 0x4f9d68, cap: "round" })
    .moveTo(0, -tall * 0.2)
    .quadraticCurveTo(tall * 0.16, -tall * 0.52, tall * 0.3, -tall * 0.46)
    .quadraticCurveTo(tall * 0.18, -tall * 0.24, 0, -tall * 0.2)
    .moveTo(0, -tall * 0.12)
    .quadraticCurveTo(-tall * 0.16, -tall * 0.4, -tall * 0.28, -tall * 0.34)
    .quadraticCurveTo(-tall * 0.16, -tall * 0.14, 0, -tall * 0.12)
    .fill(0x6dbb80);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU - Math.PI / 2;
    const x = lean + Math.cos(a) * size * 0.72;
    const y = -tall + Math.sin(a) * size * 0.72;
    g.circle(x, y, size * 0.62).fill(color);
    g.moveTo(lean, -tall)
      .lineTo(lean + Math.cos(a) * size, -tall + Math.sin(a) * size)
      .stroke({ width: 1.1, color: 0xffffff, alpha: 0.6 });
  }
  g.circle(lean, -tall, size * 0.36).fill(0xffdf7a);
  g.alpha = faded;
  return g;
}

/** The far part of the field: two low rolls of meadow, dotted with flowers too small to pick. */
function farMeadow(width: number, height: number): Graphics {
  const g = new Graphics();
  const roll = (k: number, base: number, color: number, alpha: number, dots: number): void => {
    const top = (x: number): number =>
      -height * (base + 0.13 * Math.sin((x / width) * 7 + k) + 0.07 * Math.sin((x / width) * 17 + k * 3));
    g.moveTo(0, 4);
    for (let x = 0; x <= width; x += 24) g.lineTo(x, top(x));
    g.lineTo(width, top(width)).lineTo(width, 4).closePath().fill({ color, alpha });
    for (let i = 0; i < dots; i++) {
      const x = Math.random() * width;
      const y = top(x) * randomBetween(0.1, 0.98);
      g.circle(x, y, randomBetween(1.6, 3.4)).fill({ color: Math.random() < 0.75 ? pick(BLUES) : 0xffffff, alpha });
    }
  };
  roll(0.4, 0.78, 0xa9d9c4, 0.75, Math.round(width / 9));
  roll(2.6, 0.5, 0x86c79c, 0.9, Math.round(width / 6));
  return g;
}

/** An old stone hero, sword down, forgotten by everyone but her. Somebody left him a crown of flowers. */
function heroStatue(): { view: Container; crown: Graphics } {
  const stone = 0xb9c0cc;
  const shade = 0x949dad;
  const line = { width: 2.4, color: 0x5d6678, join: "round", cap: "round" } as const;
  const g = new Graphics()
    // The plinth, and the moss that has been climbing it for eighty years.
    .roundRect(-38, -20, 76, 22, 3)
    .fill(shade)
    .stroke(line)
    .roundRect(-31, -30, 62, 11, 2)
    .fill(stone)
    .stroke(line)
    .rect(-15, -14, 30, 8)
    .fill(0x7c8596)
    // The cape behind him.
    .moveTo(-13, -92)
    .bezierCurveTo(-32, -72, -30, -46, -27, -31)
    .lineTo(25, -31)
    .bezierCurveTo(27, -52, 24, -76, 13, -92)
    .closePath()
    .fill(shade)
    .stroke(line)
    // Legs and tunic.
    .roundRect(-11, -52, 9, 22, 2)
    .roundRect(2, -52, 9, 22, 2)
    .fill(stone)
    .stroke(line)
    .moveTo(-13, -91)
    .lineTo(13, -91)
    .lineTo(16, -50)
    .lineTo(-16, -50)
    .closePath()
    .fill(stone)
    .stroke(line)
    .moveTo(-15, -64)
    .lineTo(15, -64)
    .stroke(line)
    // Both hands resting on the sword.
    .poly([-2.6, -70, 2.6, -70, 2, -33, 0, -29, -2, -33])
    .fill(0xd5dae3)
    .stroke(line)
    .roundRect(-9, -74, 18, 4, 2)
    .fill(shade)
    .stroke(line)
    .circle(-4, -78, 4.4)
    .circle(4, -78, 4.4)
    .fill(stone)
    .stroke(line)
    // The head, with that hair and the smile he practised.
    .circle(0, -104, 13)
    .fill(stone)
    .stroke(line)
    .moveTo(-14, -100)
    .bezierCurveTo(-19, -120, -6, -124, 1, -121)
    .bezierCurveTo(14, -124, 18, -111, 14, -99)
    .lineTo(9, -109)
    .lineTo(2, -104)
    .lineTo(-3, -111)
    .lineTo(-9, -104)
    .closePath()
    .fill(shade)
    .stroke(line)
    .moveTo(-4, -97)
    .quadraticCurveTo(0, -94, 4, -97)
    .stroke({ width: 1.8, color: 0x5d6678, cap: "round" });
  for (const [x, y, r] of [
    [-34, -18, 6],
    [-26, -20, 5],
    [30, -3, 6],
    [22, -29, 4],
    [-22, -46, 4],
  ])
    g.circle(x, y, r).fill({ color: 0x79b884, alpha: 0.9 });
  const crown = new Graphics();
  for (let i = 0; i < 7; i++) {
    const a = Math.PI + (i / 6) * Math.PI;
    const x = Math.cos(a) * 14;
    const y = -112 + Math.sin(a) * 6;
    for (let k = 0; k < 5; k++) crown.circle(x + Math.cos((k / 5) * TAU) * 2.6, y + Math.sin((k / 5) * TAU) * 2.6, 2.2);
    crown.fill(pick(BLUES)).circle(x, y, 1.6).fill(0xffdf7a);
  }
  const view = new Container();
  view.addChild(g, crown);
  return { view, crown };
}

/** Her favourite spell of all: a whole field of flowers, from one edge of the screen to the other. */
export function flowerField(pet: PetHandle): Activity {
  const stage = stageFor(pet);
  const props = new Props(pet);
  const u = stage.unit;
  const far = farMeadow(stage.width, 118 * u);
  const mask = new Graphics().rect(0, -150 * u, stage.width, 156 * u).fill(0xffffff);
  const meadow = new Container();
  meadow.addChild(far, mask);
  meadow.mask = mask;
  const flowers: { view: Graphics; delay: number; phase: number }[] = [];
  const { view: statue, crown } = heroStatue();
  const statueX =
    pet.x < stage.middle ? stage.right - stage.width * 0.17 : stage.left + stage.width * randomBetween(0.15, 0.2);
  const farthest = Math.max(pet.x - stage.left, stage.right - pet.x);
  let clock = 0;
  const plant = (rows: number, tall: [number, number], size: number, y: number, faded: number, front: boolean) => {
    const count = Math.round(stage.width / rows);
    for (let i = 0; i < count; i++) {
      const x = stage.left + ((i + 0.5) / count) * stage.width + randomBetween(-rows, rows) * 0.4;
      // Nothing tall right in front of her.
      if (front && Math.abs(x - pet.x) < 60 * pet.scale) continue;
      const view = meadowFlower(randomBetween(...tall) * u, size * u * randomBetween(0.85, 1.2), faded);
      view.scale.set(0);
      props.add(view, { x, y: stage.floor + y }, { front });
      flowers.push({ view, delay: Math.abs(x - pet.x) / farthest, phase: x / 130 });
    }
  };
  const sway = (deltaMs: number): void => {
    clock += deltaMs;
    // A slow gust travels along the field.
    for (const { view, phase } of flowers) view.rotation = Math.sin(clock / 620 - phase) * 0.085;
  };
  const petalsInTheWind = every(240, () => {
    pet.effects.petals(
      { x: randomBetween(stage.left, stage.right), y: stage.floor - randomBetween(60, 260) * u },
      1,
      60,
      [...BLUES, 0xffffff],
    );
  });
  const grow = (amount: number): void => {
    for (const { view, delay } of flowers)
      view.scale.set(Math.max(0, overshoot(part(amount, delay * 0.72, delay * 0.72 + 0.26))));
    const up = easeOut(part(amount, 0.12, 0.9));
    meadow.scale.set(1, Math.max(0.001, up));
    meadow.alpha = up;
    const risen = overshoot(part(amount, 0.55, 0.95));
    statue.scale.set(1.15 * u, Math.max(0.001, 1.15 * u * risen));
  };
  return new Sequence(
    [
      {
        ms: 1300,
        enter: () => {
          pet.react({ eyes: "closed", mouth: "smile", brows: "none" }, 1300);
          pet.say(
            pick([
              "A spell that makes flowers bloom. Useless. My favourite.",
              "Found this one in an old grimoire.",
              "Watch. This one's important.",
            ]),
            2200,
          );
          castCircle(pet, { x: pet.x, y: pet.ground - 2 }, 90 * pet.scale, 0x9cc4ff, 3600, { flatten: 0.24 });
        },
        tick: every(110, () => pet.effects.charge(staffTip(pet), 50)),
      },
      {
        ms: 2600,
        enter: () => {
          meadow.scale.y = 0.001;
          props.add(meadow, { x: stage.left, y: stage.floor });
          statue.scale.set(1, 0.001);
          crown.alpha = 0;
          props.add(statue, { x: statueX, y: stage.floor - 6 * u });
          plant(30, [40, 66], 8, 1, 0.92, false);
          plant(24, [24, 44], 9.5, 3, 1, false);
          plant(44, [12, 24], 10, 5, 1, true);
          sounds.play("chime");
          pet.effects.ring({ x: pet.x, y: pet.ground - 2 }, 0xffffff, farthest, 2300, 4, 0.12);
          pet.react({ eyes: "normal", mouth: "smile", brows: "none" }, 2600);
        },
        tick: (t, deltaMs) => {
          grow(t);
          sway(deltaMs);
          if (Math.random() < 0.35) {
            const reach = farthest * t * 0.9;
            const x = clamp(pet.x + pick([-1, 1]) * reach, stage.left, stage.right);
            pet.effects.sparkles({ x, y: stage.floor - 40 * u }, 2, 30, [0xffffff, ...BLUES]);
          }
        },
      },
      {
        // She looks at the statue for a while. It gets its crown.
        ms: 5600,
        enter: () => {
          pet.react({ eyes: "happy", mouth: "smile", brows: "none", blush: true }, 5600);
          pet.pose.scaleX = statueX > pet.x ? 1 : -1;
          pet.say(
            pick([
              "They were his favourite. The blue ones. 💙",
              "He'd have struck a pose. He always did.",
              "Eighty years, and they still bloom.",
              "Now you have a garden. You're welcome.",
            ]),
            3000,
          );
        },
        tick: (t, deltaMs) => {
          grow(1);
          sway(deltaMs);
          petalsInTheWind(t, deltaMs);
          const placed = part(t, 0.12, 0.22);
          crown.alpha = placed;
          crown.y = -26 * (1 - easeOut(placed));
          if (crown.alpha > 0 && crown.alpha < 0.2)
            pet.effects.sparkles({ x: statueX, y: stage.floor - 130 * u }, 2, 20, [0xffffff, 0x9cc4ff]);
        },
      },
      {
        // The wind takes it all away, petal by petal.
        ms: 1500,
        enter: () => {
          sounds.play("whoosh");
          for (let i = 0; i < 12; i++)
            pet.effects.petals({ x: stage.left + ((i + 0.5) / 12) * stage.width, y: stage.floor - 40 * u }, 3, 70, [
              ...BLUES,
              0xffffff,
            ]);
        },
        tick: (t, deltaMs) => {
          grow(1);
          sway(deltaMs);
          const gone = 1 - ease(t);
          for (const { view, delay } of flowers) view.alpha = 1 - ease(part(t, delay * 0.4, delay * 0.4 + 0.6));
          meadow.alpha = gone;
          statue.alpha = gone;
        },
      },
    ],
    () => {
      props.clear();
      pet.pose.scaleX = 1;
    },
  );
}

// --- The chest ----------------------------------------------------------------------

/** A treasure chest with far too many teeth. Its middle is at (0, 0), on the floor. */
function chest(): { view: Container; open(k: number): void; eyes: Graphics } {
  const wood = 0x9a5b34;
  const dark = 0x6d3c22;
  const gold = 0xf2c14e;
  const line = { width: 3, color: 0x3a2018, join: "round" } as const;
  const inside = new Graphics().ellipse(0, -48, 56, 18).fill(0x2a0f1c);
  const box = new Graphics()
    .roundRect(-62, -50, 124, 52, 7)
    .fill(wood)
    .stroke(line)
    .rect(-60, -30, 120, 3)
    .fill(dark)
    .rect(-46, -50, 11, 52)
    .rect(35, -50, 11, 52)
    .fill(gold)
    .stroke({ width: 2, color: 0x3a2018 });
  const teeth = (up: boolean): Graphics => {
    const g = new Graphics();
    for (let i = 0; i < 8; i++) {
      const x = -56 + i * 14;
      g.poly(up ? [x, 0, x + 7, -15, x + 14, 0] : [x, 0, x + 7, 15, x + 14, 0]);
    }
    return g.fill(0xfff6e2).stroke({ width: 2, color: 0x3a2018, join: "round" });
  };
  const low = teeth(true);
  low.y = -49;
  const lid = new Container();
  const top = new Graphics()
    .moveTo(-62, 0)
    .bezierCurveTo(-62, -44, -36, -50, 0, -50)
    .bezierCurveTo(36, -50, 62, -44, 62, 0)
    .closePath()
    .fill(0xb06a3e)
    .stroke(line)
    .rect(-46, -42, 11, 42)
    .rect(35, -42, 11, 42)
    .fill(gold)
    .stroke({ width: 2, color: 0x3a2018 })
    .roundRect(-10, -14, 20, 20, 4)
    .fill(gold)
    .stroke({ width: 2, color: 0x3a2018 })
    .circle(0, -5, 3.4)
    .fill(0x3a2018);
  const high = teeth(false);
  const eyes = new Graphics();
  for (const side of [-1, 1])
    eyes
      .circle(side * 20, -28, 8)
      .fill(0xfff3a8)
      .stroke({ width: 2, color: 0x3a2018 })
      .ellipse(side * 20, -28, 2.6, 6)
      .fill(0x3a2018);
  eyes.alpha = 0;
  lid.addChild(high, top, eyes);
  const view = new Container();
  view.addChild(inside, low, box, lid);
  const open = (k: number): void => {
    lid.y = -50 - k * 58;
    lid.rotation = -0.12 * k;
    const shown = k > 0.02;
    low.visible = shown;
    high.visible = shown;
  };
  open(0);
  return { view, open, eyes };
}

/** A chest. Ninety-nine to one it bites. She has never once walked away. */
export function mimicChest(pet: PetHandle): Activity {
  const stage = stageFor(pet);
  const props = new Props(pet);
  const s = pet.scale * 1.35;
  const { view, open, eyes } = chest();
  const side = pet.x < stage.middle ? 1 : -1;
  const x = clamp(pet.x + side * 230 * pet.scale, stage.left + 110 * s, stage.right - 110 * s);
  // Lying with her head inside the box, her feet are this far from it.
  const beside = x - side * 158 * pet.scale;
  const place = (jump = 0, turn = 0): void => {
    view.position.set(x, stage.floor - jump);
    view.rotation = turn;
  };
  const kicks = every(520, () => {
    pet.effects.dust({ x: beside, y: pet.ground }, 0, -1, 3, 20);
    sounds.play("clack");
  });
  return new Sequence(
    [
      {
        ms: 1900,
        enter: () => {
          view.scale.set(0);
          props.add(view, { x, y: stage.floor }, { front: true });
          sounds.play("chime");
          pet.pose.scaleX = side;
          pet.react({ eyes: "sparkle", mouth: "o", brows: "raised" }, 1900);
          pet.say(
            pick(["A chest! There could be a grimoire inside.", "My detection spell says 99% mimic. So, 1% grimoire."]),
            2300,
          );
        },
        tick: (t) => {
          view.scale.set(s * overshoot(part(t, 0, 0.25)));
          if (Math.random() < 0.12) pet.effects.sparkles({ x, y: stage.floor - 70 * s }, 2, 50, [0xffe08a, 0xffffff]);
        },
      },
      {
        ms: 1600,
        enter: () => pet.react({ eyes: "sparkle", mouth: "smile", brows: "none", blush: true }, 1600),
        tick: (_, deltaMs) => pet.walkTowards(beside, 0.16, deltaMs),
        until: () => Math.abs(pet.x - beside) < 2,
      },
      {
        ms: 420,
        enter: () => pet.setX(beside),
        tick: (t) => {
          open(ease(t));
          pet.pose.lean = -side * 0.05 * t;
        },
      },
      {
        // Of course it was.
        ms: 260,
        enter: () => sounds.play("chomp"),
        tick: (t) => {
          pet.pose.lean = side * 1.5 * easeIn(t);
          pet.pose.hover = 34 * pet.scale * t;
          open(1 - 0.72 * easeIn(part(t, 0.6, 1)));
        },
      },
      {
        ms: 4200,
        enter: () => {
          eyes.alpha = 1;
          // Whatever she says in there, it has to clear the lid.
          pet.pose.headroom = 120 * s;
          pet.effects.shake(5, 260);
          pet.effects.dust({ x, y: pet.ground }, 0, -1, 9, 60);
          pet.say(pick(["It's dark in here! It's scary!", "Don't laugh. I'm looking for the grimoire."]), 3400);
        },
        tick: (t, deltaMs) => {
          kicks(t, deltaMs);
          const wriggle = Math.sin(t * TAU * 8);
          pet.pose.lean = side * (1.5 + wriggle * 0.045);
          pet.pose.hover = (34 + Math.abs(wriggle) * 5) * pet.scale;
          open(0.28 + Math.max(0, Math.sin(t * TAU * 4)) * 0.1);
          place(Math.abs(Math.sin(t * TAU * 4)) * 5 * s, Math.sin(t * TAU * 4) * 0.04);
        },
      },
      {
        // A spell for exactly this. She has needed it often.
        ms: 700,
        enter: () => {
          const at = { x, y: stage.floor - 50 * s };
          pet.effects.flash(180, 0xeaf6ff, 0.3);
          pet.effects.ring(at, 0xffffff, 150 * s, 420, 5);
          for (let i = 0; i < 5; i++) pet.effects.puff({ x: at.x + randomBetween(-50, 50), y: at.y }, 1.4);
          sounds.play("boom");
          eyes.alpha = 0;
          pet.pose.headroom = 0;
          props.remove(view);
        },
        tick: (t) => {
          pet.pose.lean = side * 1.5 * (1 - easeOut(t));
          pet.pose.hover = 34 * pet.scale * (1 - t) + Math.sin(t * Math.PI) * 46;
        },
      },
      {
        ms: 2300,
        enter: () => {
          pet.pose.lean = 0;
          pet.pose.hover = 0;
          pet.react({ eyes: "half", mouth: "pout", brows: "none", blush: true }, 2300);
          pet.say(pick(["No grimoire. Next time, though.", "We don't need to tell anyone about this."]), 2500);
        },
      },
    ],
    () => {
      props.clear();
      Object.assign(pet.pose, NEUTRAL_POSE);
    },
  );
}
