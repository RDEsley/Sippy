/**
 * Cuddles: you ask for one from the menu, and each pet hugs back its own way.
 * A pet that's hurt doesn't throw itself into your arms: it comes closer
 * slowly, and only then lets go of its breath.
 */
import type { Point } from "../shared/bridge";
import { randomBetween } from "../shared/math";
import type { Expression } from "./Face";
import { ease, every, Sequence, type Activity, type PetHandle } from "./hobbies";
import { PALETTE } from "./palette";
import { sounds } from "./sounds";

interface Cuddle {
  /** While it hugs: `t` from 0 to 1, `side` is where you (the cursor) are. */
  hug(pet: PetHandle, t: number, side: number): void;
  /** The moment it lets go. */
  after(pet: PetHandle): void;
  face?: Expression;
  lines: readonly string[];
}

const LOVED: Expression = { eyes: "heart", mouth: "cat", brows: "none", blush: true };
const SNUG: Expression = { eyes: "closed", mouth: "smile", brows: "none", blush: true };

/** 0 at both ends, 1 for most of the middle. */
const hold = (t: number): number => ease(Math.min(1, t * 4)) * (1 - ease(Math.max(0, t * 4 - 3)));
const middle = (pet: PetHandle): Point => pet.toGlobal({ x: 0, y: -pet.character.height / 2 });
const floor = (pet: PetHandle): Point => ({ x: pet.x, y: pet.ground - 2 });

/** A soft squeeze: narrower and taller, with a little pulse like a heartbeat. */
const squeeze = (pet: PetHandle, t: number, amount: number): void => {
  const k = hold(t) * (amount + Math.sin(t * Math.PI * 8) * 0.02);
  pet.pose.scaleX = 1 - k;
  pet.pose.scaleY = 1 + k * 0.7;
};

const CUDDLES: Record<string, Cuddle> = {
  droplet: {
    hug: (pet, t, side) => {
      squeeze(pet, t, 0.14);
      pet.pose.lean = side * 0.12 * hold(t);
    },
    after: (pet) => pet.effects.splash(middle(pet), 0, -0.5, PALETTE.water, 10),
    lines: ["Sorry, I got you a little wet. ♥", "A wet hug is still a hug! 💧"],
  },
  mochi: {
    hug: (pet, t, side) => {
      squeeze(pet, t, 0.24);
      pet.pose.lean = side * 0.08 * hold(t);
    },
    after: (pet) => pet.effects.petals(pet.headTop(), 8, 50),
    lines: ["Squish me more! ♥", "Careful, I stick to people I like. ♥"],
  },
  cloud: {
    hug: (pet, t, side) => {
      pet.pose.hover = hold(t) * 16 * pet.scale;
      pet.pose.lean = side * 0.1 * hold(t) + Math.sin(t * Math.PI * 4) * 0.03;
      squeeze(pet, t, 0.08);
    },
    after: (pet) => pet.effects.rain(pet.toGlobal({ x: 0, y: -8 }), 50 * pet.scale),
    face: SNUG,
    lines: ["Happy drizzle. Don't mind me. ♥", "You're my silver lining. ☁️"],
  },
  elf: {
    hug: (pet, t, side) => {
      pet.pose.hover = hold(t) * 10 * pet.scale;
      pet.pose.lean = side * 0.09 * hold(t);
    },
    after: (pet) => {
      for (const x of [-34, 0, 34]) pet.effects.blossom({ x: pet.x + x * pet.scale, y: pet.ground - 4 });
    },
    face: SNUG,
    lines: ["Hm. I could stay like this for a decade.", "...You're warm. Humans always are."],
  },
  mage: {
    hug: (pet, t, side) => {
      pet.pose.lean = side * 0.1 * hold(t) + Math.sin(t * 60) * 0.012 * hold(t);
    },
    after: (pet) => pet.effects.puff(pet.headTop(), 0.9 * pet.scale),
    face: { eyes: "wide", mouth: "wavy", brows: "worried", blush: true },
    lines: ["W-who allowed this?! ...Five more seconds.", "My heart just went BOOM. Quietly."],
  },
  frog: {
    hug: (pet, t, side) => {
      pet.pose.lean = side * 0.16 * hold(t);
      pet.pose.scaleY = 1 - Math.abs(Math.sin(t * Math.PI * 4)) * 0.1 * hold(t);
      pet.pose.scaleX = 1 + Math.abs(Math.sin(t * Math.PI * 4)) * 0.07 * hold(t);
    },
    after: (pet) => pet.effects.note(pet.headTop()),
    lines: ["Ribbit means I love you. ♥", "Cold hands, warm heart! 🐸"],
  },
  penguin: {
    hug: (pet, t, side) => {
      // Side to side, the way penguins keep each other warm.
      pet.pose.lean = side * 0.06 * hold(t) + Math.sin(t * Math.PI * 6) * 0.12 * hold(t);
    },
    after: (pet) => {
      for (let i = 0; i < 6; i++)
        pet.effects.snow({ x: pet.x + randomBetween(-40, 40) * pet.scale, y: pet.headTop().y - randomBetween(0, 20) });
    },
    face: SNUG,
    lines: ["Huddle! That's how we survive winter. ♥", "I'd give you my best pebble. 🐧"],
  },
  slime: {
    hug: (pet, t, side) => {
      // Spreads all over you, then remembers its shape.
      pet.pose.scaleY = 1 - 0.28 * hold(t) + Math.sin(t * 26) * 0.03;
      pet.pose.scaleX = 1 + 0.26 * hold(t) - Math.sin(t * 26) * 0.03;
      pet.pose.lean = side * 0.1 * hold(t);
    },
    after: (pet) => pet.effects.splash(middle(pet), 0, -0.4, pet.character.traits.goo ?? pet.character.color, 8),
    lines: ["Hugged you on every side at once! 💧", "You're a bit sticky now. Worth it. ♥"],
  },
  ghost: {
    hug: (pet, t, side) => {
      pet.pose.hover = hold(t) * 14 * pet.scale;
      pet.pose.lean = side * 0.14 * hold(t);
      pet.pose.alpha = 1 - 0.45 * hold(t) * Math.abs(Math.sin(t * Math.PI * 3));
    },
    after: (pet) => pet.effects.sparkles(middle(pet), 10, 40 * pet.scale, [0xb9aaff, 0xffffff]),
    lines: ["I went right through you. It still counts. ♥", "Did you feel a warm chill? That was me. 👻"],
  },
  spider: {
    hug: (pet, t, side) => {
      squeeze(pet, t, 0.12);
      pet.pose.lean = side * 0.14 * hold(t);
    },
    after: (pet) => pet.effects.sparkles(middle(pet), 8, 40 * pet.scale, [0x46d3c3, 0xffc45c, 0xffffff]),
    lines: [
      "An eight-armed hug! Nobody else can offer you that. ♥",
      "Hold still, I'm still wrapping my legs around you. ♥",
    ],
  },
  fox: {
    hug: (pet, t, side) => {
      squeeze(pet, t, 0.1);
      pet.pose.lean = side * (0.16 + Math.sin(t * Math.PI * 6) * 0.03) * hold(t);
    },
    after: (pet) => pet.effects.sparkles(middle(pet), 8, 40 * pet.scale, [0xffb6c6, 0xeaf5ff, 0xffffff]),
    lines: ["Wrapped you in my tail. You're not getting cold today. ♥", "*nuzzles you with a very cold nose* ♥"],
  },
  reindeer: {
    hug: (pet, t, side) => {
      squeeze(pet, t, 0.13);
      pet.pose.lean = side * (0.12 + Math.sin(t * Math.PI * 4) * 0.02) * hold(t);
    },
    after: (pet) => pet.effects.sparkles(middle(pet), 8, 40 * pet.scale, [0xffc0de, 0xd8bdf8, 0xffffff]),
    lines: ["Hugs are the best medicine. No side effects. ♥", "Mind the antlers... there. Perfect fit. ♥"],
  },
  knight: {
    hug: (pet, t, side) => {
      squeeze(pet, t, 0.05);
      pet.pose.lean = side * 0.14 * hold(t);
    },
    after: (pet) => {
      sounds.play("clack");
      pet.effects.sparkles(middle(pet), 8, 40 * pet.scale, [0xf1f5fb, 0xf0596a, 0xffffff]);
    },
    lines: ["*clank* ...Sorry, that was my chest plate. ♥", "Cold steel outside, warm knight inside. ♥"],
  },
  // One arm is plenty, and the cape does the rest.
  pirate: {
    hug: (pet, t, side) => {
      squeeze(pet, t, 0.07);
      pet.pose.lean = side * 0.15 * hold(t);
    },
    after: (pet) => pet.effects.sparkles(middle(pet), 8, 40 * pet.scale, [0xd0122c, 0xffd166, 0xffffff]),
    lines: ["One arm is all you need for a good hug. ♥", "Under the cape. It's warmer here. ♥"],
  },
  guardian: {
    hug: (pet, t, side) => {
      squeeze(pet, t, 0.14);
      pet.pose.lean = side * 0.13 * hold(t);
    },
    after: (pet) => pet.effects.sparkles(middle(pet), 8, 40 * pet.scale, [0xffc94d, 0xe4574f, 0xffffff]),
    lines: ["You're officially under my protection. ♥", "Round arms... I mean, short arms. Round me. ♥"],
  },
  bunny: {
    hug: (pet, t, side) => {
      squeeze(pet, t, 0.14);
      pet.pose.lean = side * 0.12 * hold(t);
    },
    after: (pet) => pet.effects.sparkles(middle(pet), 8, 40 * pet.scale, [0xffcf4d, 0x1fd4ff, 0xffffff]),
    lines: ["Careful, I might zip you in and keep you. ♥", "Plush was made for this. ♥"],
  },
  zombie: {
    hug: (pet, t, side) => {
      squeeze(pet, t, 0.1);
      pet.pose.lean = side * (0.15 + Math.sin(t * Math.PI * 4) * 0.02) * hold(t);
    },
    after: (pet) => pet.effects.sparkles(middle(pet), 8, 40 * pet.scale, [0xc6e09a, 0xf58a3c, 0xffffff]),
    lines: ["Careful, not too tight. Things come off. ♥", "You're so warm. ...Is that what a pulse feels like? ♥"],
  },
  // Stone doesn't squeeze. It tips over, slowly, until it rests against you.
  rock: {
    hug: (pet, t, side) => (pet.pose.lean = side * 0.2 * hold(t)),
    after: (pet) => {
      sounds.play("clack");
      pet.effects.dust(floor(pet), 0, -1, 5, 34 * pet.scale);
    },
    face: { eyes: "closed", mouth: "flat", brows: "none", blush: true },
    lines: ["*leans on you, geologically*", "...Warm. Like a rock in the sun."],
  },
};

/** What any of them may say in a hug, besides its own words. */
const SHARED_HUGS: readonly string[] = [
  "That's the good stuff. ♥",
  "Recharging... hold still. ♥",
  "One free hug, no expiry date. ♥",
  "You needed that too, didn't you? ♥",
];

/** What each pet says during a cuddle, for the translation test. */
export const CUDDLE_LINES: readonly string[] = [
  ...Object.values(CUDDLES).flatMap((cuddle) => cuddle.lines),
  ...SHARED_HUGS,
];

/** What this pet says after a cuddle when nothing heavier is on its mind. */
export const cuddleLines = (id: string): readonly string[] => [
  ...(CUDDLES[id] ?? CUDDLES.droplet).lines,
  ...SHARED_HUGS,
];

/** A cuddle, towards wherever the cursor is. `line` is said as it begins to hold on. */
export function startCuddle(pet: PetHandle, hurting: boolean, line: string): Activity {
  const cuddle = CUDDLES[pet.character.id] ?? CUDDLES.droplet;
  const side = pet.cursor && pet.cursor.x < pet.x ? -1 : 1;
  const hearts = every(hurting ? 620 : 260, () => {
    const head = pet.headTop();
    pet.effects.heart({ x: head.x + randomBetween(-30, 30), y: head.y + randomBetween(-4, 12) });
  });
  return new Sequence([
    {
      // Unsure when it's been hurt; arms wide open otherwise.
      ms: hurting ? 1100 : 350,
      enter: () =>
        pet.react(
          hurting
            ? { eyes: "teary", mouth: "wavy", brows: "worried" }
            : { eyes: "sparkle", mouth: "grin", brows: "raised" },
          hurting ? 1100 : 350,
        ),
      tick: (t) => (pet.pose.lean = -side * 0.07 * Math.sin(t * Math.PI)),
    },
    {
      ms: hurting ? 3000 : 2400,
      enter: () => {
        pet.react(
          hurting ? { eyes: "teary", mouth: "smile", brows: "worried", blush: true } : (cuddle.face ?? LOVED),
          3000,
        );
        pet.say(line, 3600);
      },
      tick: (t, deltaMs) => {
        cuddle.hug(pet, t, side);
        hearts(t, deltaMs);
      },
    },
    {
      ms: 500,
      enter: () => {
        Object.assign(pet.pose, { hover: 0, lean: 0, scaleX: 1, scaleY: 1, alpha: 1 });
        cuddle.after(pet);
        pet.react({ eyes: "happy", mouth: "smile", brows: "none", blush: true }, 1600);
      },
      tick: (t) => {
        const k = Math.sin(t * Math.PI * 2) * (1 - t) * 0.08;
        pet.pose.scaleY = 1 + k;
        pet.pose.scaleX = 1 - k;
      },
    },
  ]);
}
