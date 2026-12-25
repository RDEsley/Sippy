/**
 * How each pet leaves the desktop when reminders are paused, and how it
 * comes back. Both are short sequences on the same pose as the hobbies; the
 * pet hides itself once its exit is over.
 */
import { pick } from "../shared/math";
import { unzip, zipAway } from "./bunnyPlay";
import { lineIn, lineOut } from "./burgPlay";
import { burrowWay } from "./burrow";
import { ease, every, Sequence, SLIDE_HEIGHT, type Activity, type PetHandle, type Step } from "./hobbies";
import { atEase, dropIn, walkOff } from "./knightPlay";
import { PALETTE } from "./palette";
import { hangThread, type Thread } from "./silk";
import { sounds } from "./sounds";
import { climbOut, sinkIn } from "./zombiePlay";
import { makeEntrance, sailAway } from "./xaksPlay";

const GOODBYES = [
  "See you later! 👋",
  "Call me when you need me!",
  "Break time! Don't forget your water. 💧",
  "Bye bye~",
];
const HELLOS = ["I'm back! 💧", "Did you miss me?", "Hello again! Water time soon. 😄"];

/** How high above the floor counts as "off the top of the screen". */
function skyHeight(pet: PetHandle): number {
  const area = pet.screens.areaAt(pet.x);
  return pet.ground - area.y + 40;
}

/** Up a silk thread and off the screen, or back down it. */
function climb(pet: PetHandle, up: boolean): Step[] {
  let thread: Thread | null = null;
  return [
    {
      ms: 1200,
      enter: () => {
        pet.pose.lean = 0;
        pet.pose.alpha = 1;
        if (!up) pet.pose.hover = skyHeight(pet);
        thread = hangThread(pet, () => pet.headTop());
      },
      tick: (t) => {
        pet.pose.hover = (up ? ease(t) : 1 - ease(t)) * skyHeight(pet);
        if (t >= 1) thread?.cut();
      },
    },
  ];
}

/** Up into the sky at a run, or back down from it: it's a reindeer, after all. */
function skyRun(pet: PetHandle, up: boolean): Step {
  const dust = every(90, () =>
    pet.effects.sparkles(pet.toGlobal({ x: 0, y: -4 }), 2, 26 * pet.scale, [0xffc0de, 0xffd166, 0xffffff]),
  );
  return {
    ms: 1400,
    enter: () => {
      pet.pose.alpha = 1;
      if (!up) pet.pose.hover = skyHeight(pet) + 60;
    },
    tick: (t, deltaMs) => {
      pet.pose.hover = (skyHeight(pet) + 60) * (up ? t * t : (1 - t) * (1 - t));
      pet.pose.lean = Math.sin(t * Math.PI * 6) * 0.08 * (up ? 1 : 1 - t);
      dust(t, deltaMs);
    },
  };
}

export function vanish(pet: PetHandle): Activity {
  const p = pet.pose;
  const rain = every(80, () => pet.effects.rain(pet.toGlobal({ x: 0, y: -8 }), 50));
  const rings = every(250, () => pet.effects.ring(pet.toGlobal({ x: 0, y: -40 }), 0xb9aaff, 50, 500, 2));
  const goodbye = (line?: string): void => pet.say(line ?? pick(GOODBYES), 1800);
  const wave = {
    ms: 900,
    enter: () => {
      goodbye();
      pet.react({ eyes: "happy", mouth: "grin", brows: "none" }, 900);
    },
    tick: (t: number) => (p.lean = Math.sin(t * Math.PI * 4) * 0.12),
  };

  switch (pet.character.id) {
    case "droplet":
      return new Sequence([
        wave,
        {
          ms: 500,
          tick: (t) => {
            p.lean = 0;
            p.scaleY = 1 - ease(t) * 0.9;
            p.scaleX = 1 + ease(t) * 0.7;
          },
        },
        {
          ms: 400,
          enter: () => {
            pet.effects.splash({ x: pet.x, y: pet.ground - 4 }, 0, -1, PALETTE.water, 20);
            pet.effects.puddle({ x: pet.x, y: pet.ground }, PALETTE.water, 70);
          },
          tick: (t) => (p.alpha = 1 - t),
        },
      ]);
    case "mochi":
      return new Sequence([
        wave,
        {
          ms: 700,
          enter: () => pet.react({ eyes: "closed", mouth: "cat", brows: "none" }, 800),
          tick: (t) => {
            p.scaleY = Math.max(0, 1 - ease(t));
            p.scaleX = 1 + ease(t) * 0.5;
          },
        },
        {
          ms: 200,
          enter: () => pet.effects.dust({ x: pet.x, y: pet.ground }, 0, -1, 10, 44 * pet.scale),
          tick: (t) => (p.alpha = 1 - t),
        },
      ]);
    case "cloud":
      return new Sequence([
        wave,
        {
          ms: 1600,
          tick: (t, deltaMs) => {
            p.lean = 0;
            p.hover = ease(t) * skyHeight(pet);
            rain(t, deltaMs);
          },
        },
      ]);
    case "elf":
    case "mage":
      return new Sequence([
        {
          ...wave,
          enter: () => (
            goodbye("Teleporting home! ✨"),
            pet.react({ eyes: "closed", mouth: "smile", brows: "focused" }, 1500)
          ),
        },
        {
          ms: 900,
          tick: every(120, () => {
            pet.effects.ring({ x: pet.x, y: pet.ground - 2 }, 0xb48cff, 90 * pet.scale, 500, 3, 0.26);
            pet.effects.charge(pet.toGlobal({ x: 0, y: -50 }), 80);
          }),
        },
        {
          ms: 300,
          enter: () => {
            const center = pet.toGlobal({ x: 0, y: -55 });
            pet.effects.ring(center, 0xffffff, 90, 400, 5);
            pet.effects.sparkles(center, 30, 50);
          },
          tick: (t) => {
            p.alpha = 1 - t;
            p.scaleX = 1 - t * 0.8;
            p.scaleY = 1 + t * 0.6;
          },
        },
      ]);
    case "frog":
      return new Sequence([
        {
          ...wave,
          enter: () => (goodbye("Ribbit! Bye! 🐸"), pet.react({ eyes: "happy", mouth: "grin", brows: "none" }, 900)),
        },
        {
          ms: 300,
          tick: (t) => {
            p.lean = 0;
            p.scaleY = 1 - Math.sin((t * Math.PI) / 2) * 0.3;
          },
        },
        {
          ms: 600,
          enter: () => pet.effects.dust({ x: pet.x, y: pet.ground }, 0, -1, 8, 34 * pet.scale),
          tick: (t) => {
            p.scaleY = 1.2;
            p.hover = t * t * skyHeight(pet);
          },
        },
      ]);
    case "penguin": {
      const area = pet.screens.areaAt(pet.x);
      const direction = pet.x - area.x < area.x + area.width - pet.x ? -1 : 1;
      let speed = 0.1;
      return new Sequence([
        {
          ...wave,
          enter: () => (
            goodbye("Sliding home! 🐧"),
            pet.react({ eyes: "sparkle", mouth: "grin", brows: "none" }, 3000)
          ),
        },
        {
          ms: 250,
          tick: (t) => {
            p.lean = direction * ease(t) * 1.45;
            p.hover = ease(t) * 30;
          },
        },
        {
          ms: 4000,
          tick: (_t, deltaMs) => {
            speed = Math.min(0.9, speed + deltaMs * 0.002);
            pet.setX(pet.x + direction * speed * deltaMs);
            if (Math.random() < 0.4) pet.effects.snow({ x: pet.x - direction * 30, y: pet.ground - 6 });
          },
          until: () => (direction < 0 ? pet.x < area.x - 120 : pet.x > area.x + area.width + 120),
        },
      ]);
    }
    case "slime":
      return new Sequence([
        {
          ...wave,
          enter: () => (goodbye("*melts away* 💧"), pet.react({ eyes: "happy", mouth: "wavy", brows: "none" }, 2000)),
        },
        {
          ms: 1300,
          enter: () => pet.effects.puddle({ x: pet.x, y: pet.ground }, pet.character.traits.goo ?? 0xa7c8ec, 90),
          tick: (t) => {
            p.lean = 0;
            p.scaleY = 1 - ease(t) * 0.95;
            p.scaleX = 1 + ease(t) * 0.9 + Math.sin(t * 30) * 0.05;
            p.alpha = 1 - Math.max(0, t - 0.6) / 0.4;
          },
        },
      ]);
    case "ghost":
      return new Sequence([
        {
          ...wave,
          enter: () => (goodbye("Boo-bye! 👻"), pet.react({ eyes: "wink", mouth: "laugh", brows: "none" }, 1500)),
        },
        {
          ms: 1200,
          tick: (t, deltaMs) => {
            p.alpha = 1 - ease(t);
            p.hover = ease(t) * 60;
            p.scaleX = 1 + Math.sin(t * Math.PI * 6) * 0.08;
            rings(t, deltaMs);
          },
        },
      ]);
    case "spider":
      return new Sequence([
        {
          ...wave,
          enter: () => (
            goodbye("Time to hang out somewhere else! 🕷️"),
            pet.react({ eyes: "happy", mouth: "grin", brows: "none" }, 900)
          ),
        },
        ...climb(pet, true),
      ]);
    case "fox": {
      const way = burrowWay(pet, true);
      return new Sequence(
        [
          {
            ...wave,
            enter: () => (
              goodbye("Back to my burrow. Knock if you need me! 🦊"),
              pet.react({ eyes: "happy", mouth: "cat", brows: "none" }, 900)
            ),
          },
          { ms: 100, enter: () => (p.lean = 0) },
          ...way.steps,
        ],
        way.cleanup,
      );
    }
    case "reindeer":
      return new Sequence([
        {
          ...wave,
          enter: () => (
            goodbye("House call! Drink your water while I'm out! 🩺"),
            pet.react({ eyes: "happy", mouth: "grin", brows: "none" }, 900)
          ),
        },
        skyRun(pet, true),
      ]);
    case "knight":
      return new Sequence(
        walkOff(pet, () => goodbye("My watch is over. Drink your water! ⚔️")),
        () => atEase(pet),
      );
    case "zombie":
      return sinkIn(pet, () => goodbye("Going back to bed. Drink your water! 🧟"));
    case "pirate":
      return sailAway(pet, () => goodbye("The sea is calling. Drink some water while I'm gone! ⛵"));
    case "guardian":
      return lineOut(pet, skyHeight(pet), () => goodbye("Patrol time. Drink your water, partner! 🍔"));
    case "bunny":
      return zipAway(pet, () => goodbye("Zipping off! Drink some water! 👋"));
    case "rock":
      return new Sequence([
        {
          ms: 1500,
          enter: () => (pet.say("...", 1400), pet.react({ eyes: "half", mouth: "flat", brows: "none" }, 2700)),
        },
        { ms: 1200, enter: () => pet.say("I'll just... stay here. Invisibly. 🪨", 1500) },
        {
          ms: 120,
          enter: () => {
            pet.effects.dust({ x: pet.x, y: pet.ground }, 0, -1, 14, 36 * pet.scale);
            pet.effects.dust({ x: pet.x, y: pet.ground - 26 * pet.scale }, 0, -1, 12, 24 * pet.scale);
            sounds.play("pop");
          },
          tick: (t) => (p.alpha = 1 - t),
        },
      ]);
    default:
      return new Sequence([wave, { ms: 500, tick: (t) => (p.alpha = 1 - t) }]);
  }
}

export function appear(pet: PetHandle): Activity {
  const p = pet.pose;
  const rain = every(80, () => pet.effects.rain(pet.toGlobal({ x: 0, y: -8 }), 50));
  const rings = every(250, () => pet.effects.ring(pet.toGlobal({ x: 0, y: -40 }), 0xb9aaff, 50, 500, 2));
  const hello = (line?: string): void => pet.say(line ?? pick(HELLOS), 2500);
  const happy = {
    ms: 900,
    enter: () => (hello(), pet.react({ eyes: "sparkle", mouth: "laugh", brows: "none" }, 1200)),
  };
  const fallFromSky = (thud: boolean) => ({
    ms: thud ? 450 : 600,
    enter: () => {
      p.hover = skyHeight(pet);
      p.alpha = 1;
    },
    tick: (t: number) => (p.hover = (1 - t * t) * skyHeight(pet)),
  });

  switch (pet.character.id) {
    case "droplet":
      return new Sequence([
        fallFromSky(false),
        {
          ms: 300,
          enter: () => pet.effects.splash({ x: pet.x, y: pet.ground - 4 }, 0, -1, PALETTE.water, 14),
          tick: (t) => {
            p.hover = 0;
            p.scaleY = 0.6 + ease(t) * 0.4;
            p.scaleX = 1.4 - ease(t) * 0.4;
          },
        },
        happy,
      ]);
    case "mochi":
      return new Sequence([
        {
          ms: 600,
          enter: () => pet.effects.dust({ x: pet.x, y: pet.ground }, 0, -1, 10, 44 * pet.scale),
          tick: (t) => {
            p.scaleY = ease(t) * 1.15;
            p.scaleX = 1.4 - ease(t) * 0.4;
          },
        },
        { ms: 200, tick: (t) => (p.scaleY = 1.15 - t * 0.15) },
        happy,
      ]);
    case "cloud":
      return new Sequence([
        {
          ms: 1500,
          enter: () => (p.hover = skyHeight(pet)),
          tick: (t, deltaMs) => {
            p.hover = (1 - ease(t)) * skyHeight(pet);
            rain(t, deltaMs);
          },
        },
        happy,
      ]);
    case "elf":
    case "mage":
      return new Sequence([
        {
          ms: 700,
          enter: () => (p.alpha = 0),
          tick: every(120, () =>
            pet.effects.ring({ x: pet.x, y: pet.ground - 2 }, 0xb48cff, 90 * pet.scale, 500, 3, 0.26),
          ),
        },
        {
          ms: 350,
          enter: () => {
            const center = pet.toGlobal({ x: 0, y: -55 });
            pet.effects.ring(center, 0xffffff, 100, 400, 5);
            pet.effects.sparkles(center, 30, 50);
          },
          tick: (t) => (p.alpha = ease(t)),
        },
        {
          ...happy,
          enter: () => (
            hello("Did someone summon me? ✨"),
            pet.react({ eyes: "star", mouth: "grin", brows: "none" }, 1200)
          ),
        },
      ]);
    case "frog":
      return new Sequence([
        fallFromSky(false),
        {
          ms: 300,
          enter: () => pet.effects.dust({ x: pet.x, y: pet.ground }, 0, -1, 8, 34 * pet.scale),
          tick: (t) => (p.scaleY = 0.7 + ease(t) * 0.3),
        },
        { ...happy, enter: () => hello("Ribbit! I'm back! 🐸") },
      ]);
    case "penguin": {
      const area = pet.screens.areaAt(pet.x);
      const target = pet.x;
      const direction = target - area.x < area.x + area.width - target ? 1 : -1;
      return new Sequence([
        {
          ms: 1600,
          enter: () => {
            pet.setX(direction > 0 ? area.x - 100 : area.x + area.width + 100);
            p.lean = direction * 1.45;
            p.hover = SLIDE_HEIGHT * pet.scale;
          },
          tick: (t) => {
            const from = direction > 0 ? area.x - 100 : area.x + area.width + 100;
            pet.setX(from + (target - from) * (1 - (1 - t) * (1 - t)));
            if (Math.random() < 0.4) pet.effects.snow({ x: pet.x - direction * 30, y: pet.ground - 6 });
          },
        },
        {
          ms: 350,
          tick: (t) => {
            p.lean = direction * 1.45 * (1 - ease(t));
            p.hover = SLIDE_HEIGHT * pet.scale * (1 - ease(t));
          },
        },
        happy,
      ]);
    }
    case "slime":
      return new Sequence([
        {
          ms: 1100,
          enter: () => pet.effects.puddle({ x: pet.x, y: pet.ground }, pet.character.traits.goo ?? 0xa7c8ec, 90),
          tick: (t) => {
            p.alpha = Math.min(1, t * 3);
            p.scaleY = 0.05 + ease(t) * 0.95;
            p.scaleX = 1.9 - ease(t) * 0.9 + Math.sin(t * 25) * 0.06 * (1 - t);
          },
        },
        { ...happy, enter: () => hello("*bloop* I'm back! 💧") },
      ]);
    case "ghost":
      return new Sequence([
        {
          ms: 1200,
          tick: (t, deltaMs) => {
            p.alpha = ease(t);
            p.hover = (1 - ease(t)) * 60;
            rings(t, deltaMs);
          },
        },
        { ...happy, enter: () => hello("Boo! Did you miss me? 👻") },
      ]);
    case "spider":
      return new Sequence([
        ...climb(pet, false),
        {
          ...happy,
          enter: () => (
            hello("Your tiny hero is back! 🕷️"),
            pet.react({ eyes: "star", mouth: "grin", brows: "none" }, 1200)
          ),
        },
      ]);
    case "fox": {
      const way = burrowWay(pet, false);
      return new Sequence(
        [
          ...way.steps,
          {
            ...happy,
            enter: () => (
              hello("The ground told me you were here! 🦊"),
              pet.react({ eyes: "sparkle", mouth: "cat", brows: "none" }, 1200)
            ),
          },
        ],
        way.cleanup,
      );
    }
    case "reindeer":
      return new Sequence([
        skyRun(pet, false),
        {
          ...happy,
          enter: () => (
            hello("The doctor is in! 🩺"),
            pet.react({ eyes: "sparkle", mouth: "grin", brows: "none" }, 1200)
          ),
        },
      ]);
    case "knight":
      return new Sequence(
        dropIn(pet, skyHeight(pet), () => hello(pick(["Your knight has landed! ⚔️", "I took the direct route. ⚔️"]))),
        () => atEase(pet),
      );
    case "zombie":
      return climbOut(pet, () => hello(pick(["Good morning! ...What year is it? 🧟", "I smelled fresh water. 🧟"])));
    case "pirate":
      return makeEntrance(pet, () =>
        hello(
          pick(["Sorry I'm late. Did somebody say water? 🏴‍☠️", "Permission to come aboard? ...I'm already here. 🏴‍☠️"]),
        ),
      );
    case "guardian":
      return lineIn(pet, skyHeight(pet), () =>
        hello(pick(["Your guardian is here. I brought... I ate it on the way. 🍔", "Area secured. Hi! 🍔"])),
      );
    case "bunny":
      return unzip(pet, () =>
        hello(pick(["Found you! You were on the other side of the zipper. 🐰", "Zip! I'm here. 🐰"])),
      );
    case "rock":
      return new Sequence([
        fallFromSky(true),
        {
          ms: 400,
          enter: () => {
            pet.effects.dust({ x: pet.x, y: pet.ground }, 0, -1, 18, 44 * pet.scale);
            for (const side of [-1, 1])
              pet.effects.chips({ x: pet.x + side * 44 * pet.scale, y: pet.ground - 4 }, side * 0.6, -1, 5);
            pet.effects.ring({ x: pet.x, y: pet.ground - 2 }, 0xffffff, 120 * pet.scale, 450, 4, 0.22);
            sounds.play("thud");
            pet.react({ eyes: "half", mouth: "flat", brows: "none" }, 1800);
            pet.say("THUD.", 1200);
          },
          tick: (t) => (p.scaleY = 0.85 + ease(t) * 0.15),
        },
        { ms: 1500, enter: () => pet.say("...I'm back.", 1500) },
      ]);
    default:
      return new Sequence([{ ms: 500, tick: (t) => (p.alpha = t) }, happy]);
  }
}
