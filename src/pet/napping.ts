/**
 * A proper nap: it goes soft and tips over to one side, with a bubble at its
 * nose that swells with its breathing until it pops, and on a head that can
 * take one, a nightcap. Drawn in the pet's own units, on top of its body.
 */
import { Container, Graphics } from "pixi.js";

import type { Character } from "./characters";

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

/** How it slumps: leaning over (radians), a little wider and shorter. */
export const SLUMP = { lean: -0.13, scaleX: 1.08, scaleY: 0.9 } as const;

/** The bubble's life: it swells, pops, and there's a moment before the next. */
export const BUBBLE_MS = { grow: 8_500, pop: 420, rest: 1_100 } as const;

export type Bubble = { phase: "grow" | "pop" | "rest"; r: number; t: number };

/** The bubble `ms` into a nap. `t` is how far into its phase it is, from 0 to 1. */
export function bubbleAt(ms: number): Bubble {
  const { grow, pop, rest } = BUBBLE_MS;
  const at = ms % (grow + pop + rest);
  if (at < grow) {
    const t = at / grow;
    // Bigger with every breath out, a bit smaller with every breath in.
    return { phase: "grow", r: 3 + t * 11 + Math.sin(t * Math.PI * 6) * 1.6, t };
  }
  if (at < grow + pop) return { phase: "pop", r: 14, t: (at - grow) / pop };
  return { phase: "rest", r: 0, t: (at - grow - pop) / rest };
}

/** The nightcap of each one: its color, and the band and bobble. */
const CAPS: Readonly<Record<string, readonly [cap: number, trim: number]>> = {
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
  private phase: Bubble["phase"] = "grow";

  constructor(private readonly character: Character) {
    this.capped = NIGHTCAPS.has(character.id);
    this.view.label = "nap";
    this.view.eventMode = "none";
    if (this.capped) {
      const cap = drawNightcap(CAPS[character.id] ?? CAPS.droplet);
      cap.position.set(character.head.x, character.head.y);
      cap.scale.set(character.hatScale);
      this.view.addChild(cap);
    }
    this.view.addChild(this.bubble);
    this.drawBubble();
  }

  /** True on the frame the bubble bursts. */
  update(deltaMs: number): boolean {
    this.clockMs += deltaMs;
    const was = this.phase;
    this.drawBubble();
    return this.phase === "pop" && was === "grow";
  }

  private drawBubble(): void {
    const { mouthY, eyeSpacing, facing = 0 } = this.character.face;
    const { phase, r, t } = bubbleAt(this.clockMs);
    this.phase = phase;
    // Burg's mask sits high: its bubble goes lower, clear of the eyes.
    const nose = {
      x: facing + eyeSpacing * 0.35,
      y: mouthY + (this.character.id === "guardian" ? 7 : -6),
    };
    const g = this.bubble.clear();
    if (phase === "rest") return;
    const at = { x: nose.x + r * 0.85, y: nose.y + r * 0.15 };
    if (phase === "grow") {
      g.circle(at.x, at.y, r)
        .fill({ color: 0xcdeaff, alpha: 0.82 })
        .stroke({ width: 1.6, color: INK, alpha: 0.8 })
        .circle(at.x + r * 0.32, at.y - r * 0.36, Math.max(1.2, r * 0.24))
        .fill(0xffffff);
      return;
    }
    // Pop! Its skin flies apart, with a few drops.
    const out = 1 - (1 - t) * (1 - t);
    const alpha = 1 - t * t;
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + 0.3;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      const from = r * (0.8 + out * 0.8);
      const to = from + 7 * (1 - t) + 2;
      g.moveTo(at.x + cos * from, at.y + sin * from)
        .lineTo(at.x + cos * to, at.y + sin * to)
        .stroke({ width: 2.4, color: INK, alpha, cap: "round" });
      if (i % 2) {
        g.circle(at.x + cos * (to + 6), at.y + sin * (to + 6) + out * 7, 3 * (1 - t) + 1)
          .fill({ color: 0x9fd4ff, alpha })
          .stroke({ width: 1.2, color: INK, alpha });
      }
    }
  }
}

/** A four-pointed twinkle. */
function star(g: Graphics, x: number, y: number, r: number): void {
  const k = r * 0.28;
  g.poly([x, y - r, x + k, y - k, x + r, y, x + k, y + k, x, y + r, x - k, y + k, x - r, y, x - k, y - k]);
}

/** A floppy cone with a bobble, standing on (0, 0). */
function drawNightcap([cap, trim]: readonly [number, number]): Graphics {
  const g = new Graphics();
  g.moveTo(-22, 2)
    .bezierCurveTo(-20, -20, -6, -34, 10, -32)
    .bezierCurveTo(26, -30, 36, -18, 38, -2)
    .bezierCurveTo(30, -14, 22, -16, 17, -14)
    .bezierCurveTo(20, -8, 22, -3, 22, 2)
    .closePath()
    .fill(cap)
    .stroke({ width: 2.6, color: INK, join: "round" });
  star(g, -6, -15, 4.5);
  star(g, 8, -23, 3.2);
  g.fill(trim);
  g.roundRect(-25, -2, 50, 9, 4.5).fill(trim).stroke({ width: 2.4, color: INK });
  g.circle(38, 2, 7).fill(trim).stroke({ width: 2.4, color: INK });
  return g;
}
