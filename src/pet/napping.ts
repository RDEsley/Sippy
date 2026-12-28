/**
 * A proper nap: a quilt over its legs, a bubble at its nose that grows and
 * shrinks with its breathing, and on a head that can take one, a nightcap.
 * Everything is drawn in the pet's own units, to go on top of its body.
 */
import { Container, Graphics } from "pixi.js";

import type { Character } from "./characters";
import { seatOf } from "./sitting";

/** How long a nap lasts, in milliseconds, and how many there are in a day. */
export const NAP_MS = [5 * 60_000, 7 * 60_000] as const;
export const napsToday = (random: () => number = Math.random): number => 5 + Math.floor(random() * 5);

/** Lying down. */
export const NAP_START: readonly string[] = [
  "*yawn* Just a little nap... 😪",
  "I'm going to rest my eyes. Only the eyes. 😴",
  "Wake me if anything exciting happens. 💤",
  "Nap time. Very serious business. 🛌",
  "Five minutes. Or seven. Who's counting? 💤",
  "My cushion is calling. 😌",
  "Battery low. Switching to snooze mode. 🔋",
  "Good night! It's a short one. 🌙",
];

/** Poked awake in the middle of it. */
export const NAP_WAKE: readonly string[] = [
  "Huh?! I wasn't sleeping! I was thinking with my eyes closed. 👀",
  "Five more minutes... please? 🥺",
  "Mmm... I was dreaming about a waterfall made of marshmallows.",
  "Wha— is it morning? Which morning? 😵‍💫",
  "You woke me at the best part of the dream! I was about to fly. 🕊️",
  "I'm up, I'm up! ...Why are we up? 😳",
  "Dreamt you drank all your water. Best dream ever. Please make it real. 💧",
  "Oh, it's you. My favourite alarm clock. 💛",
  "Shh... my nose bubble was at record size. 🫧",
  "I saw a giant pillow. I was its king. 👑",
  "Nice poke. Very gentle. Very awake now. 😳",
  "Did I snore? Don't answer that. 🙈",
  "Good morning! ...It's not morning? Good evening, then. 🌙",
  "Recharged! Well, at 40%. 🔋",
  "I was counting sheep. Lost count at the sheep with a hat. 🐑",
  "Mmph... you have very cold cursor hands. ❄️",
];

/** Slept its fill. */
export const NAP_END: readonly string[] = [
  "*yaaawn* That was a good one. 😌",
  "I'm back! Did I miss anything? 👀",
  "Best nap of the century. Top three, at least. ✨",
  "Stretch... and we're live again! 🙆",
  "I dreamt we finished everything on your list. Let's make it happen. 📝",
  "Rested and ready. Mostly rested. 😴",
  "My cushion says hi. It missed you too. 🛋️",
  "*blink blink* Who put the sun so bright? ☀️",
];

/** Stroked in its sleep, without waking. */
export const NAP_PET: readonly string[] = [
  "Mm... warm... 💤",
  "*happy sleepy noises* 💕",
  "...five more pats... 😌",
  "zzz... best friend... zzz 💛",
];

const INK = 0x23304d;
/** One breath: the same as the slow swell of a sleeping body (see Pet.updatePose). */
const BREATH_MS = 900;

/** The quilt each one sleeps under: its color, and the lighter fold along the top. */
const QUILTS: Readonly<Record<string, readonly [quilt: number, fold: number]>> = {
  droplet: [0x7d8cf5, 0xe6e9ff],
  mochi: [0xff97b1, 0xffe6ec],
  cloud: [0xffbf5e, 0xfff0d4],
  elf: [0x74b39a, 0xe2f3eb],
  frog: [0xad92f5, 0xefe9ff],
  penguin: [0xf58277, 0xffe5e2],
  mage: [0x8c2f45, 0xf3d6dc],
  slime: [0xffcf5c, 0xfff3d0],
  ghost: [0xa98fd8, 0xefe9fb],
  rock: [0x7fbf9d, 0xe4f5ec],
  spider: [0x8e7ad0, 0xebe6fb],
  fox: [0x6f9fe0, 0xe3eefc],
  reindeer: [0x8fc7e8, 0xe6f5fd],
  knight: [0xc85263, 0xf8dee1],
  zombie: [0xf0975a, 0xfdeada],
  bunny: [0x6ec6c0, 0xe0f5f3],
  pirate: [0x5477b8, 0xdfe8f7],
  guardian: [0xc9a227, 0xfbf0c4],
};

/** Those with nothing but a head up there: whatever hat they have comes off for a nightcap. */
const NIGHTCAPS = new Set(["droplet", "mochi", "cloud", "frog", "penguin", "slime", "ghost", "rock"]);

export class NapGear {
  readonly view = new Container();
  /** Whether a nightcap is on, and so any other hat should be put away. */
  readonly capped: boolean;
  private readonly bubble = new Graphics();
  private clockMs = 0;

  constructor(private readonly character: Character) {
    this.capped = NIGHTCAPS.has(character.id);
    this.view.label = "nap";
    this.view.eventMode = "none";
    this.view.addChild(drawQuilt(character));
    if (this.capped) {
      const cap = drawNightcap(QUILTS[character.id] ?? QUILTS.droplet);
      cap.position.set(character.head.x, character.head.y);
      cap.scale.set(character.hatScale);
      this.view.addChild(cap);
    }
    this.view.addChild(this.bubble);
    this.drawBubble();
  }

  /** `clockMs` is the pet's own clock, so the bubble breathes with the body. */
  update(clockMs: number): void {
    this.clockMs = clockMs;
    this.drawBubble();
  }

  private drawBubble(): void {
    const { mouthY, eyeSpacing, facing = 0 } = this.character.face;
    const breath = (Math.sin(this.clockMs / BREATH_MS) + 1) / 2;
    const r = 4 + breath * 7;
    // Burg's mask sits high: its bubble goes lower, clear of the eyes.
    const nose = { x: facing + eyeSpacing * 0.35, y: mouthY + (this.character.id === "guardian" ? 7 : -6) };
    const at = { x: nose.x + r * 0.85, y: nose.y + r * 0.15 };
    this.bubble
      .clear()
      .circle(at.x, at.y, r)
      .fill({ color: 0xcdeaff, alpha: 0.82 })
      .stroke({ width: 1.6, color: INK, alpha: 0.8 })
      .circle(at.x + r * 0.32, at.y - r * 0.36, Math.max(1.2, r * 0.24))
      .fill(0xffffff);
  }
}

/** A quilt tucked in under the chin, or up to the waist of the tall ones. */
function drawQuilt(character: Character): Graphics {
  const [quilt, fold] = QUILTS[character.id] ?? QUILTS.droplet;
  const w = seatOf(character).half * 0.94;
  const top = Math.min(-20, Math.max(character.face.mouthY + 11, -character.height * 0.4));
  const bottom = 5;
  const g = new Graphics();
  g.moveTo(-w * 0.9, top)
    .bezierCurveTo(-w * 0.4, top + 7, w * 0.4, top - 4, w * 0.9, top + 1)
    .bezierCurveTo(w * 1.08, top + 6, w * 1.14, bottom - 10, w * 1.04, bottom - 3)
    .quadraticCurveTo(w * 0.98, bottom + 3, w * 0.8, bottom + 2)
    .quadraticCurveTo(0, bottom + 6, -w * 0.8, bottom + 2)
    .quadraticCurveTo(-w * 0.98, bottom + 3, -w * 1.04, bottom - 3)
    .bezierCurveTo(-w * 1.14, bottom - 10, -w * 1.06, top + 7, -w * 0.9, top)
    .closePath()
    .fill(quilt)
    .stroke({ width: 2.6, color: INK, join: "round" });
  // The sheet folded over the top.
  g.moveTo(-w * 0.9, top)
    .bezierCurveTo(-w * 0.4, top + 7, w * 0.4, top - 4, w * 0.9, top + 1)
    .lineTo(w * 0.98, top + 9)
    .bezierCurveTo(w * 0.4, top + 5, -w * 0.4, top + 16, -w * 0.99, top + 9)
    .closePath()
    .fill(fold)
    .stroke({ width: 2.2, color: INK, join: "round" });
  // A few stars stitched on it, wherever there's room under the fold.
  const low = top + 14;
  const depth = bottom - low;
  if (depth > 5) {
    for (const [x, y, size] of [
      [-0.55, 0.45, 4.2],
      [0.05, 0.62, 3.2],
      [0.6, 0.35, 3.8],
    ]) {
      star(g, x * w, low + y * depth, Math.min(size, depth * 0.45));
      g.fill(fold);
    }
  }
  return g;
}

/** A four-pointed twinkle. */
function star(g: Graphics, x: number, y: number, r: number): void {
  const k = r * 0.28;
  g.poly([x, y - r, x + k, y - k, x + r, y, x + k, y + k, x, y + r, x - k, y + k, x - r, y, x - k, y - k]);
}

/** A floppy cone with a bobble, standing on (0, 0). */
function drawNightcap([quilt, fold]: readonly [number, number]): Graphics {
  const g = new Graphics();
  g.moveTo(-22, 2)
    .bezierCurveTo(-20, -20, -6, -34, 10, -32)
    .bezierCurveTo(26, -30, 36, -18, 38, -2)
    .bezierCurveTo(30, -14, 22, -16, 17, -14)
    .bezierCurveTo(20, -8, 22, -3, 22, 2)
    .closePath()
    .fill(quilt)
    .stroke({ width: 2.6, color: INK, join: "round" });
  star(g, -6, -15, 4.5);
  star(g, 8, -23, 3.2);
  g.fill(fold);
  g.roundRect(-25, -2, 50, 9, 4.5).fill(fold).stroke({ width: 2.4, color: INK });
  g.circle(38, 2, 7).fill(fold).stroke({ width: 2.4, color: INK });
  return g;
}
