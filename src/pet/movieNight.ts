/**
 * Keeping you company while you watch something: the pet sits down with a
 * bucket of popcorn, eats it slowly and says a thing or two. It only looks at
 * the name of the app and its window's title, on this computer.
 */
import { Container, Graphics } from "pixi.js";

import { pick, randomBetween } from "../shared/math";
import type { Activity, PetHandle } from "./hobbies";
import { overshoot } from "./showKit";
import { sounds } from "./sounds";

const PLAYERS = new Set([
  "vlc.exe",
  "mpv.exe",
  "mpc-hc.exe",
  "mpc-hc64.exe",
  "mpc-be64.exe",
  "potplayermini64.exe",
  "potplayer.exe",
  "wmplayer.exe",
  "microsoft.media.player.exe",
  "netflix.exe",
  "disneyplus.exe",
  "primevideo.exe",
  "crunchyroll.exe",
  "stremio.exe",
  "plex.exe",
  "kodi.exe",
]);
const BROWSER = /^(chrome|msedge|firefox|brave|opera|opera_gx|vivaldi|arc|zen)\.exe$/;
/** " - YouTube" at the end of a tab's title means a video or a list; the front page is just "YouTube". */
const SITES =
  /( - YouTube\b|\bNetflix\b|Prime Video|Disney\+|Crunchyroll|\bTwitch\b|\bHBO Max\b|\bMax \| |Globoplay|Paramount\+|Apple TV|Pluto TV|Vimeo)/i;

/** Whether the app in front looks like somebody watching something. */
export function isWatching(process: string, title: string): boolean {
  const app = process.toLowerCase();
  if (PLAYERS.has(app)) return true;
  return BROWSER.test(app) && SITES.test(title);
}

/** How long something has to be on before the pet comes to watch. */
export const SETTLE_MS = 20_000;

export const MOVIE_HELLO: readonly string[] = [
  "Movie time? Scoot over. I brought popcorn. 🍿",
  "Ooh, what are we watching? I'm in. 🍿",
  "Best seat in the house. Right next to you. 🍿",
];
export const MOVIE_BYE: readonly string[] = [
  "Over already? I still had popcorn. 🍿",
  "Good one! Same time tomorrow? 🎬",
  "I laughed, I cried, I ate everything. 🍿",
];
export const MOVIE_COMMENTS: readonly string[] = [
  "Wait. Who's that? Did I miss something? 🍿",
  "I knew it. I totally knew it. (I didn't.)",
  "Don't open that door... why do they always open the door?",
  "Shhh. This is the good part.",
  "If that one turns out to be the villain, I want it on record that I said so.",
  "The soundtrack is doing half the work here. 🎵",
  "Popcorn is 90% crunch and 10% courage. 🍿",
  "I'd survive in this movie. Probably. Maybe the first ten minutes.",
  "Plot twist: you still haven't had any water. 💧",
  "Rewind? I blinked. 👀",
  "They really should just talk to each other. Problem solved, roll credits.",
  "This scene cost more than my whole desktop.",
  "I'm not crying. It's popcorn salt. 🥲",
  "Budget: huge. Common sense of the characters: tiny.",
  "Ten more minutes. Then ten more after that. I know how this goes.",
];
/** What some of them can't help saying, being who they are. */
export const MOVIE_OWN: Readonly<Record<string, readonly string[]>> = {
  droplet: ["Every beach scene, I wave at my family. 💧"],
  mochi: ["I tried to steal popcorn. It stuck to me. This is my look now. 🍡"],
  cloud: ["Fake rain. You can tell. No heart in it. ☁️"],
  elf: ["This story spans ten years. How brief. How lovely.", "I knew someone like the hero. He also posed too much."],
  mage: ["More explosions! Where's the BUDGET?! 💥", "Amateurs. The hero should have opened with the big spell! 💥"],
  frog: ["If there's a fly in the next scene, hold me back. 🐸"],
  penguin: ["Finally, somebody in a proper suit. 🐧"],
  slime: ["« Analysing plot. » ...« Everyone should have eaten together sooner. »", "The slime always wins. Trust me."],
  ghost: ["The ghost isn't even scary. Have you seen the rent, though? 👻"],
  rock: ["...The rock in the background. Superb performance."],
  spider: ["Eight eyes, one screen. I see every mistake. 🕸️"],
  fox: ["The fox is always the clever one. Accurate. 🦊"],
  reindeer: ["That wound would take six weeks! Six! Where's their doctor?! 🩺"],
  knight: ["Terrible guard. He left his whole left side open."],
  zombie: ["They made the zombies the bad guys again. Typical. 🧟"],
  guardian: ["He fired forty shots without reloading. I counted. 🍔"],
  bunny: ["What did they pay for those tickets? No, don't tell me. 🪙"],
  pirate: ["The pirate's the bad guy again. Just once, I'd like him to do the dishes. 🏴‍☠️"],
};

/** A striped bucket full of popcorn, standing on (0, 0). */
function drawBucket(): Container {
  const view = new Container();
  const line = { width: 2, color: 0x4b2430, join: "round" as const };
  const corn = new Graphics();
  for (const [x, y, r] of [
    [-13, -31, 5.5],
    [-4, -34, 6],
    [6, -33, 6],
    [14, -30, 5],
    [-8, -39, 5],
    [2, -41, 5.5],
    [10, -38, 4.6],
  ]) {
    corn.circle(x, y, r).fill(0xfff3cf).stroke({ width: 1.6, color: 0x9a6a2c });
    corn.circle(x + r * 0.3, y + r * 0.3, r * 0.45).fill(0xffd873);
    corn.circle(x - r * 0.35, y - r * 0.35, r * 0.3).fill(0xffffff);
  }
  const cup = new Graphics().poly([-19, -30, 19, -30, 14, 0, -14, 0]).fill(0xffffff);
  for (const k of [-0.8, 0, 0.8])
    cup.poly([k * 19 - 3.6, -30, k * 19 + 3.6, -30, k * 14 + 2.6, 0, k * 14 - 2.6, 0]).fill(0xe5484d);
  cup.poly([-19, -30, 19, -30, 14, 0, -14, 0]).stroke(line);
  cup.roundRect(-21, -33, 42, 5.5, 2.4).fill(0xffffff).stroke(line);
  view.addChild(corn, cup);
  return view;
}

/** Goes on until somebody cancels it. */
export function movieNight(
  pet: PetHandle,
  fresh: (lines: readonly string[]) => readonly string[],
  quiet = false,
): Activity {
  const s = pet.scale;
  const { character } = pet;
  const own = MOVIE_OWN[character.id] ?? [];
  const bucket = drawBucket();
  const light = new Graphics();
  const halfBody = pet.body.getLocalBounds().width / 2;
  const side = pet.x < (pet.screens.span.left + pet.screens.span.right) / 2 ? 1 : -1;
  const at = { x: Math.min(halfBody, 46) * 0.78 + 14, y: -6 };
  let age = 0;
  let munchMs = 2600;
  let talkMs = randomBetween(70, 130) * 1000;
  let shake = 0;

  pet.effects.thing(light, { x: 0, y: 0 }, { lifeMs: Number.MAX_SAFE_INTEGER, fade: "none" });
  pet.effects.thing(bucket, pet.toGlobal(at), { lifeMs: Number.MAX_SAFE_INTEGER, fade: "none", front: true });
  // Settling back in after an interruption, there's nothing to announce.
  if (!quiet) {
    pet.react({ eyes: "sparkle", mouth: "grin", brows: "raised" }, 2500);
    pet.say(pick(fresh(MOVIE_HELLO)), 3500);
    sounds.play("pop");
  }

  /** One popcorn, thrown up and caught. */
  const munch = (): void => {
    const from = { x: bucket.x, y: bucket.y - 36 * s };
    const to = pet.mouth();
    const flight = 460;
    const corn = new Graphics()
      .circle(0, 0, 4.2 * s)
      .fill(0xfff3cf)
      .stroke({ width: 1.3, color: 0x9a6a2c })
      .circle(1.2 * s, 1.2 * s, 1.8 * s)
      .fill(0xffd873);
    shake = 1;
    const gravity = 0.0016;
    pet.effects.thing(corn, from, {
      vx: (to.x - from.x) / flight,
      vy: (to.y - from.y) / flight - (gravity * flight) / 2,
      gravity,
      lifeMs: flight,
      spin: 0.01,
      fade: "none",
      front: true,
      onEnd: () => {
        pet.effects.crumbs(pet.mouth(), 0xffe9a8);
        pet.react({ eyes: "happy", mouth: "full", brows: "none" }, 700);
      },
    });
    pet.react({ eyes: "normal", mouth: "o", brows: "raised" }, flight);
  };

  const clean = (): void => {
    pet.effects.remove(bucket);
    pet.effects.remove(light);
  };
  return {
    update(deltaMs) {
      age += deltaMs;
      shake = Math.max(0, shake - deltaMs / 260);
      const spot = pet.toGlobal(at);
      bucket.position.set(spot.x, spot.y);
      bucket.scale.set(Math.max(0.01, overshoot(age / 420)) * s * 0.92);
      bucket.rotation = Math.sin(shake * 18) * 0.12 * shake;
      // The screen's light, flickering softly over the floor beside it.
      const beat = 0.5 + 0.5 * Math.sin(age / 700) * Math.sin(age / 1730);
      light
        .clear()
        .ellipse(pet.x + side * 26 * s, pet.ground - 2, 92 * s, 9 * s)
        .fill({ color: beat > 0.5 ? 0x9fd4ff : 0xc9b8ff, alpha: 0.1 + 0.1 * beat });
      munchMs -= deltaMs;
      if (munchMs <= 0) {
        munchMs = randomBetween(6000, 12_000);
        munch();
      }
      talkMs -= deltaMs;
      if (talkMs <= 0) {
        talkMs = randomBetween(180, 360) * 1000;
        pet.say(pick(fresh([...MOVIE_COMMENTS, ...own, ...own])), 4500);
      }
      return true;
    },
    cancel: clean,
  };
}
