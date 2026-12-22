import { Container, Graphics, FillGradient } from "pixi.js";

import type { Point } from "../shared/bridge";
import type { FaceLayout } from "./Face";
import { PALETTE } from "./palette";
import { FLUFF, SpiderBody, type BodyMotion } from "./spiderBody";
import { GRANITE } from "./stones";

/** How a pet moves and reacts to physics. */
export interface Traits {
  /** Whether it wanders around (a rock doesn't). */
  walks: boolean;
  /** Height it floats at above the floor, in px (0: stands on it). */
  hover: number;
  /** Multiplier for gravity: <1 drifts down, >1 drops like a stone. */
  gravity: number;
  /** How much speed it keeps when bouncing off the floor and walls. */
  bounce: number;
  /** Half the width of what it stands on: it tips over that edge instead of sinking into the floor. */
  base: number;
  /** How much it squashes and wobbles (1: normal). */
  squish: number;
  /** Never bends, squashes or stretches: it's made of stone. */
  rigid?: boolean;
  /** A slime leaves goo of this color where it lands. */
  goo?: number;
  /** Stops itself in mid-air before hitting a wall or the floor (with magic). */
  levitates?: boolean;
  /** Weightless: let go of it in mid-air and it hangs around there for a while before drifting down. */
  floats?: boolean;
}

/**
 * How the pet pulls the cursor in when it gets hungry: the core moves the
 * cursor, this only changes what you see.
 */
/**
 * How the pet catches the cursor. All of them pull it in; "bind" doesn't eat
 * it: the cursor is sealed in a glowing orb at the tip of the staff.
 */
export type InhaleStyle = "breath" | "vortex" | "magic" | "bind" | "tongue" | "goo" | "spectral" | "gravity";

/**
 * A pet the user can pick. Every character is drawn around its feet at
 * (0, 0), so scaling squashes and stretches it from the ground up, and
 * shares the same face, behaviour and effects: adding one is a shape, a
 * palette, a few coordinates and a hobby (see hobbies.ts).
 *
 * These are hand-made vector placeholders until the sprite-sheet pipeline
 * lands (see the roadmap).
 */
export interface Character {
  id: string;
  name: string;
  /** One line for the picker. */
  tagline: string;
  /** Height in CSS pixels at scale 1. */
  height: number;
  /** Top of what it wears on its head (a flower), when that's above its height. */
  crown?: number;
  /** Where the cursor gets swallowed, relative to the feet. */
  mouth: Point;
  /** Where a swallowed cursor shows up, relative to the feet. */
  belly: Point;
  face: FaceLayout;
  /** Main color, also used for the picker card. */
  color: number;
  /** Where a hat sits (top of the head) and how big it is. */
  head: Point;
  hatScale: number;
  /** Where a scarf or bow tie goes. */
  neck: Point;
  /** Tip of a staff or wand, for spells, relative to the feet. */
  wand?: Point;
  traits: Traits;
  inhale: InhaleStyle;
  /** What it does for fun when left alone. */
  hobby: { name: string; description: string };
  /** Its own things to say when poked or bored. */
  lines: { poke: readonly string[]; idle: readonly string[] };
  drawBody(): Container;
  /** Moves parts of the body on their own (legs), once per frame, for pets that have them. */
  animate?(body: Container, motion: BodyMotion): void;
}

const DEFAULT_TRAITS: Traits = {
  walks: true,
  hover: 0,
  gravity: 1,
  bounce: 0.45,
  squish: 1,
  base: 14,
};
const traits = (overrides: Partial<Traits> = {}): Traits => ({ ...DEFAULT_TRAITS, ...overrides });

const outline = (color: number = PALETTE.outline) => ({ width: 3, color, join: "round" }) as const;

function shine(g: Graphics, x: number, y: number, size = 1): Graphics {
  return g
    .ellipse(x, y, 5 * size, 10 * size)
    .fill({ color: PALETTE.shine, alpha: 0.7 })
    .circle(x + 3 * size, y - 14 * size, 2.5 * size)
    .fill({ color: PALETTE.shine, alpha: 0.7 });
}

const droplet: Character = {
  id: "droplet",
  name: "Drip",
  tagline: "The original. Made of 100% water, 0% patience.",
  height: 96,
  mouth: { x: 0, y: -19 },
  belly: { x: 10, y: -14 },
  face: {
    eyesY: -37,
    eyeSpacing: 14,
    mouthY: -21,
    cheekX: 25,
    cheekY: -25,
    skin: 0x7fd4ff,
    bead: { rx: 4.6, ry: 6, color: 0x1d2b4f },
  },
  color: 0x7fd4ff,
  head: { x: 0, y: -88 },
  hatScale: 0.8,
  neck: { x: 0, y: -7 },
  traits: traits({ base: 10, squish: 1.2 }),
  inhale: "breath",
  hobby: { name: "Bubble blower", description: "Blows soap bubbles that float up and pop." },
  lines: {
    poke: [
      "Hey! I'm 100% water, be gentle! 💧",
      "Splish!",
      "Drip drop!",
      "Careful, I spill when I laugh!",
      "You poked a raindrop. How does it feel?",
      "Plip! ...that was my happy noise.",
    ],
    idle: [
      "Fun fact: I'm the most hydrated being on this desktop.",
      "*sloshes around*",
      "I was a cloud once. Long story.",
      "Every glass you drink is a little cousin of mine. 💧",
      "Stay cool. Stay wet. Stay hydrated.",
      "I tried to evaporate once. Got as far as the ceiling and came back.",
      "If you cry, I'll take it personally. Those are my relatives.",
    ],
  },
  drawBody() {
    const g = new Graphics()
      .moveTo(0, -96)
      .bezierCurveTo(14, -72, 40, -56, 40, -34)
      .bezierCurveTo(40, -12, 22, 0, 0, 0)
      .bezierCurveTo(-22, 0, -40, -12, -40, -34)
      .bezierCurveTo(-40, -56, -14, -72, 0, -96)
      .closePath()
      .fill(this.color)
      .stroke(outline());
    return wrap(shine(g, -18, -52));
  },
};

const mochi: Character = {
  id: "mochi",
  name: "Mochi",
  tagline: "A squishy rice cake. Will eat anything, including your cursor.",
  height: 72,
  crown: 88,
  mouth: { x: 0, y: -22 },
  belly: { x: 14, y: -14 },
  face: {
    eyesY: -37,
    eyeSpacing: 18,
    mouthY: -25,
    cheekX: 30,
    cheekY: -28,
    skin: 0xfff3f5,
    bead: { rx: 4.2, ry: 5.2, color: 0x3a2730 },
    mouthScale: 0.9,
  },
  color: 0xffdfe7,
  head: { x: -8, y: -70 },
  hatScale: 1,
  neck: { x: 0, y: -7 },
  traits: traits({ base: 40, squish: 1.5 }),
  inhale: "breath",
  hobby: { name: "Snack hunter", description: "Spots a snack falling from the sky and runs to eat it." },
  lines: {
    poke: [
      "Squish! 🍡",
      "I'm soft, not a stress ball!",
      "Hungry... always hungry.",
      "Poke me again and I'll stick to you. 🍡",
      "Mochi rule: be soft, be sweet, be hydrated.",
      "Did you bring snacks? No? Then why are you here?",
    ],
    idle: [
      "Is it snack time? It's always snack time.",
      "Water goes great with snacks. Just saying.",
      "*dreams of strawberry filling*",
      "Being round is a full-time job.",
      "Tea and mochi. Water and mochi. Mochi and mochi.",
      "I'm 30% rice, 70% hugs. The math doesn't add up and I don't care.",
      "Is that a crumb on your keyboard? Asking for me.",
    ],
  },
  drawBody() {
    const line = 0xd27f98;
    const g = new Graphics()
      // A soft dome that sags a little at the bottom, like real mochi.
      .moveTo(-50, -5)
      .bezierCurveTo(-55, -46, -28, -72, 0, -72)
      .bezierCurveTo(28, -72, 55, -46, 50, -5)
      .bezierCurveTo(48, 1, 30, 1, 0, 1)
      .bezierCurveTo(-30, 1, -48, 1, -50, -5)
      .closePath()
      .fill(0xfff3f5)
      .stroke(outline(line))
      // Pink blush of the filling showing through at the bottom.
      .moveTo(-44, -10)
      .quadraticCurveTo(0, 4, 44, -10)
      .quadraticCurveTo(46, -4, 40, -2)
      .quadraticCurveTo(0, 4, -40, -2)
      .quadraticCurveTo(-46, -4, -44, -10)
      .closePath()
      .fill({ color: 0xffc4d3, alpha: 0.75 });
    // Rice flour dusting.
    for (const [x, y] of [
      [-30, -52],
      [24, -60],
      [36, -34],
      [-38, -26],
      [6, -66],
    ]) {
      g.circle(x, y, 1.4).fill({ color: 0xffffff, alpha: 0.9 });
    }
    // A sakura flower and a leaf on top.
    g.moveTo(2, -71)
      .quadraticCurveTo(-10, -86, -24, -80)
      .quadraticCurveTo(-12, -68, 2, -71)
      .fill(0x8fd18b)
      .stroke({ width: 2, color: 0x4f9a52, join: "round" })
      .moveTo(-3, -72)
      .quadraticCurveTo(-12, -77, -20, -79)
      .stroke({ width: 1.2, color: 0x4f9a52 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      g.circle(12 + Math.cos(a) * 6, -78 + Math.sin(a) * 6, 5);
    }
    g.fill(0xffb3c7).stroke({ width: 1.6, color: 0xd9658a });
    g.circle(12, -78, 3).fill(0xffe08a).stroke({ width: 1.2, color: 0xd9a03a });
    return wrap(shine(g, -28, -46, 0.8));
  },
};
const cloud: Character = {
  id: "cloud",
  name: "Nimbus",
  tagline: "A tiny rain cloud. Literally made of water vapour, very judgmental.",
  height: 76,
  mouth: { x: 0, y: -22 },
  belly: { x: 16, y: -16 },
  face: {
    eyesY: -38,
    eyeSpacing: 15,
    mouthY: -23,
    cheekX: 28,
    cheekY: -27,
    skin: 0xf7fbff,
    bead: { rx: 4.3, ry: 5.6, color: 0x2b3550 },
  },
  color: 0xf7fbff,
  head: { x: 0, y: -74 },
  hatScale: 1,
  neck: { x: 0, y: -8 },
  traits: traits({ base: 24, gravity: 0.55, bounce: 0.3 }),
  inhale: "vortex",
  hobby: { name: "Thunderstorm", description: "Flies up, rains a little and zaps your cursor with lightning." },
  lines: {
    poke: [
      "Careful, I'm full of thunder! ⚡",
      "Pfff, a cloud doesn't feel pokes.",
      "Rumble rumble...",
      "Poking a cloud? Bold. I have lightning.",
      "Hey! That was my fluffiest part.",
      "*a tiny thunder grumble*",
    ],
    idle: [
      "Forecast: 100% chance of you drinking water.",
      "*drizzles quietly*",
      "Feeling a little cloudy today. Normal for me.",
      "If you don't drink, I'll rain on your keyboard. Kidding. Mostly.",
      "Sunny skies are overrated. Have some water.",
      "Forecast for you: 100% chance of a glass of water.",
      "I'm not grumpy. I'm overcast. There's a difference.",
    ],
  },
  drawBody() {
    const puffs: [number, number, number][] = [
      [-30, -22, 22],
      [30, -22, 22],
      [-14, -48, 24],
      [16, -52, 24],
      [0, -26, 28],
    ];
    const g = new Graphics();
    for (const [x, y, r] of puffs) g.circle(x, y, r);
    g.fill(this.color).stroke(outline(0x9cb7d6));
    // Paint over the inner outlines so only the silhouette stays.
    for (const [x, y, r] of puffs) g.circle(x, y, r - 1.5);
    g.fill(this.color);
    return wrap(shine(g, -22, -50, 0.7));
  },
};

const elf: Character = {
  id: "elf",
  name: "Lumi",
  tagline: "An elf mage over a thousand years old. Collects odd spells, naps a lot and still forgets to drink water.",
  height: 126,
  mouth: { x: 0, y: -60 },
  belly: { x: 4, y: -24 },
  face: { eyesY: -72, eyeSpacing: 13, mouthY: -60, cheekX: 20, cheekY: -64, skin: 0xfff3ea, iris: 0x3fa77a },
  color: 0xe9ecf5,
  head: { x: 0, y: -104 },
  hatScale: 0.9,
  neck: { x: 0, y: -40 },
  wand: { x: 30, y: -118 },
  traits: traits({ gravity: 0.9, levitates: true }),
  inhale: "bind",
  hobby: {
    name: "Spell collection",
    description: "Tries a spell from her collection. Most of them are wonderfully useless.",
  },
  lines: {
    poke: [
      "A thousand years old and still getting poked.",
      "Mm? I was napping.",
      "Poke me again and I'll turn your cursor into a flower.",
      "...Yes?",
      "Careful. I know a lot of spells. Some are even useful.",
      "That tickles. Mildly.",
    ],
    idle: [
      "In my time, we drank from enchanted springs.",
      "*yawns in ancient elvish*",
      "A human's day is so short. Drink water while you can.",
      "I found a spell that makes tea warm again. Best spell ever.",
      "Five more minutes... or fifty years. Either is fine.",
      "Ten years went by so fast. Wait, it was ten minutes?",
      "If you see a grimoire lying around, it's mine.",
      "Is that a treasure chest? ...I'm going to check anyway.",
      "I once spent eighty years on a spell that turns coffee into slightly better coffee.",
      "Humans grow up so fast. You were a junior developer last week, weren't you?",
    ],
  },
  drawBody() {
    const hair = 0xf1f1f8;
    const hairShade = 0xd3d4e6;
    const hairLine = 0x8a8daa;
    const skin = this.face.skin;
    const skinLine = 0xd9a58f;
    const cloth = 0xfdfdff;
    const clothLine = 0x8f96b0;
    const black = 0x2a2a36;
    const gold = 0xe8b94a;
    const goldLine = 0xa77d22;
    const g = new Graphics();
    // The head sits a little higher than the body, so the capelet shows.
    const back = new Graphics();
    const h = new Graphics();
    back.y = h.y = -8;

    // Twin tails, tied high on the sides and falling behind her to her knees.
    for (const s of [-1, 1]) {
      back
        .moveTo(s * 24, -88)
        .bezierCurveTo(s * 50, -84, s * 52, -52, s * 46, -28)
        .bezierCurveTo(s * 42, -12, s * 46, -4, s * 50, 2)
        .quadraticCurveTo(s * 38, -2, s * 34, -12)
        .bezierCurveTo(s * 30, -30, s * 36, -60, s * 22, -76)
        .closePath()
        .fill(hairShade)
        .stroke({ width: 2.5, color: hairLine, join: "round" })
        // A couple of strands, so it reads as hair and not a ribbon.
        .moveTo(s * 34, -74)
        .bezierCurveTo(s * 44, -56, s * 40, -34, s * 40, -16)
        .stroke({ width: 1.5, color: hairLine, alpha: 0.6, cap: "round" });
    }

    // Staff, held upright at her side: dark wood, a gold collar and a red gem in a ring.
    g.moveTo(24, -2)
      .lineTo(29, -106)
      .stroke({ width: 5, color: 0x5a3b28, cap: "round" })
      .moveTo(24, -2)
      .lineTo(29, -106)
      .stroke({ width: 1.8, color: 0x8a6045, cap: "round" })
      .roundRect(25, -108, 8, 6, 2)
      .fill(gold)
      .stroke({ width: 1.5, color: goldLine })
      .circle(30, -118, 10)
      .stroke({ width: 3.5, color: gold })
      .circle(30, -118, 10)
      .stroke({ width: 1, color: goldLine })
      .circle(30, -118, 5)
      .fill(0xd8344a)
      .stroke({ width: 1.5, color: 0x8c1d2c })
      .circle(28.5, -119.5, 1.6)
      .fill({ color: 0xffffff, alpha: 0.9 });

    // Legs in black tights and little brown boots.
    g.roundRect(-11, -20, 8, 16, 3)
      .roundRect(3, -20, 8, 16, 3)
      .fill(black)
      .moveTo(-14, -1)
      .quadraticCurveTo(-14, -9, -7, -9)
      .quadraticCurveTo(-1, -9, -1, -1)
      .closePath()
      .moveTo(1, -1)
      .quadraticCurveTo(1, -9, 7, -9)
      .quadraticCurveTo(14, -9, 14, -1)
      .closePath()
      .fill(0x8a5a3a)
      .stroke({ width: 2, color: 0x4e3020, join: "round" });

    // White flared skirt with a wide gold hem.
    g.moveTo(-13, -36)
      .lineTo(13, -36)
      .bezierCurveTo(19, -28, 23, -21, 26, -14)
      .quadraticCurveTo(0, -9, -26, -14)
      .bezierCurveTo(-23, -21, -19, -28, -13, -36)
      .closePath()
      .fill(cloth)
      .stroke({ width: 2.5, color: clothLine, join: "round" })
      .moveTo(-24.5, -16.5)
      .quadraticCurveTo(0, -12, 24.5, -16.5)
      .stroke({ width: 3.2, color: gold })
      .moveTo(-24.5, -16.5)
      .quadraticCurveTo(0, -12, 24.5, -16.5)
      .stroke({ width: 0.8, color: goldLine, alpha: 0.6 });

    // Black-and-white striped top, showing between the capelet's fronts.
    g.roundRect(-9, -49, 18, 13, 2).fill(cloth);
    for (const y of [-44.6, -40.6]) g.rect(-9, y, 18, 2.2).fill(black);
    // Black belt with a silver buckle.
    g.roundRect(-14, -35.5, 28, 4.5, 2)
      .fill(black)
      .roundRect(-3, -36.5, 6, 6.5, 1.2)
      .stroke({ width: 1.6, color: 0xc9ccd6 });

    // White sleeves with wide gold cuffs, and hands: one resting, one on the staff.
    g.moveTo(-17, -42)
      .lineTo(-20, -26)
      .moveTo(17, -42)
      .lineTo(22, -42)
      .stroke({ width: 8, color: cloth, cap: "round" })
      .moveTo(-17, -42)
      .lineTo(-20, -26)
      .moveTo(17, -42)
      .lineTo(22, -42)
      .stroke({ width: 1.2, color: clothLine, alpha: 0.5, cap: "round" })
      .roundRect(-24.5, -28.5, 9, 5, 1.5)
      .roundRect(20, -46.5, 5, 9, 1.5)
      .fill(gold)
      .stroke({ width: 1, color: goldLine })
      .circle(-20, -21, 4.2)
      .circle(26, -44, 4.2)
      .fill(skin)
      .stroke({ width: 1.5, color: skinLine });

    // White capelet, open at the front, trimmed in gold all round.
    for (const s of [-1, 1]) {
      g.moveTo(s * 5, -50)
        .quadraticCurveTo(s * 15, -50, s * 18, -45)
        .bezierCurveTo(s * 23, -41, s * 25, -36, s * 23, -31)
        .quadraticCurveTo(s * 15, -29, s * 8, -32)
        .lineTo(s * 8, -36)
        .lineTo(s * 5, -50)
        .closePath()
        .fill(cloth)
        .stroke({ width: 2.2, color: clothLine, join: "round" })
        // Gold trim on the hem and down the open front.
        .moveTo(s * 22.5, -32.5)
        .quadraticCurveTo(s * 15, -30.5, s * 8.6, -33)
        .lineTo(s * 6.2, -48.5)
        .stroke({ width: 2.4, color: gold, join: "round", cap: "round" })
        // A gold epaulette with a little red gem.
        .circle(s * 16, -45.5, 1.6)
        .fill(0xd8344a);
    }
    // Two red gems where the capelet closes under her chin.
    g.circle(-6.6, -44.5, 1.7).circle(6.6, -44.5, 1.7).fill(0xd8344a).stroke({ width: 0.8, color: 0x8c1d2c });

    // Long elf ears, pointing out to the sides, with red drop earrings.
    h.poly([-29, -72, -64, -80, -30, -58])
      .poly([29, -72, 64, -80, 30, -58])
      .fill(skin)
      .stroke({ width: 2, color: skinLine, join: "round" })
      .moveTo(-34, -68)
      .lineTo(-56, -77)
      .moveTo(34, -68)
      .lineTo(56, -77)
      .stroke({ width: 1.5, color: 0xf2b8a6, cap: "round" });
    for (const s of [-1, 1]) {
      h.circle(s * 33, -56, 1.6)
        .fill(gold)
        .moveTo(s * 33, -55)
        .quadraticCurveTo(s * 36.5, -50, s * 33, -47)
        .quadraticCurveTo(s * 29.5, -50, s * 33, -55)
        .fill(0xd8344a);
    }

    // Big chibi head.
    h.ellipse(0, -66, 32, 29).fill(skin).stroke({ width: 2.5, color: skinLine });

    // Silver hair: a parted fringe and two long locks framing the face.
    h.moveTo(-33, -62)
      .bezierCurveTo(-38, -106, 38, -106, 33, -62)
      .quadraticCurveTo(28, -74, 22, -76)
      .quadraticCurveTo(18, -84, 11, -80)
      .quadraticCurveTo(6, -86, 1, -78)
      .quadraticCurveTo(-4, -88, -10, -80)
      .quadraticCurveTo(-16, -86, -21, -76)
      .quadraticCurveTo(-28, -74, -33, -62)
      .closePath()
      .moveTo(-32, -70)
      .bezierCurveTo(-38, -54, -34, -40, -28, -32)
      .quadraticCurveTo(-27, -50, -24, -66)
      .closePath()
      .moveTo(32, -70)
      .bezierCurveTo(38, -54, 34, -40, 28, -32)
      .quadraticCurveTo(27, -50, 24, -66)
      .closePath()
      .fill(hair)
      .stroke({ width: 2.5, color: hairLine, join: "round" })
      .moveTo(-12, -96)
      .quadraticCurveTo(-4, -92, 2, -84)
      .moveTo(14, -95)
      .quadraticCurveTo(10, -90, 8, -84)
      .stroke({ width: 1.4, color: hairLine, alpha: 0.6, cap: "round" });

    // Gold hair ties where the twin tails start.
    for (const s of [-1, 1]) {
      h.roundRect(s * 26 - 4, -93, 8, 9, 2.5)
        .fill(gold)
        .stroke({ width: 1.5, color: goldLine })
        .moveTo(s * 26 - 3, -88.5)
        .lineTo(s * 26 + 3, -88.5)
        .stroke({ width: 1, color: goldLine });
    }

    shine(h, -15, -80, 0.4);
    return wrap(back, g, h);
  },
};

const frog: Character = {
  id: "frog",
  name: "Ribbit",
  tagline: "A frog who loves water more than anyone. And flies. Mostly flies.",
  height: 74,
  mouth: { x: 0, y: -32 },
  belly: { x: 12, y: -18 },
  face: { eyesY: -58, eyeSpacing: 17, mouthY: -32, cheekX: 28, cheekY: -38, skin: 0xffffff, plainEyes: true },
  color: 0x86d46f,
  head: { x: 0, y: -73 }, // Resting on its eyes, not over them.
  hatScale: 0.95,
  neck: { x: 0, y: -14 },
  traits: traits({ base: 26, bounce: 0.55 }),
  inhale: "tongue",
  hobby: { name: "Fly catcher", description: "Snaps flies out of the air with its tongue. Sometimes your cursor." },
  lines: {
    poke: [
      "Ribbit! 🐸",
      "Croak?",
      "Don't poke the frog.",
      "One more poke and I'm licking your cursor.",
      "Ribbit means thank you. Mostly.",
      "*blinks slowly at you*",
    ],
    idle: [
      "Frogs drink through their skin. You can't. Use a glass.",
      "*catches an imaginary fly*",
      "This desk needs a pond.",
      "Hop, hop, hydrate.",
      "I could sit on a lily pad all day. Or on your taskbar.",
      "I'm not lazy. I'm conserving moisture.",
      "Ribbit means 'drink water' in frog. Probably.",
    ],
  },
  drawBody() {
    const line = 0x3e8f3a;
    const g = new Graphics()
      // Back legs.
      .ellipse(-30, -10, 14, 10)
      .ellipse(30, -10, 14, 10)
      .fill(0x6fbf59)
      .stroke({ width: 2.5, color: line })
      // Body.
      .ellipse(0, -30, 40, 30)
      .fill(this.color)
      .stroke(outline(line))
      // Eye bumps with big white eyes.
      .circle(-17, -58, 14)
      .circle(17, -58, 14)
      .fill(this.color)
      .stroke(outline(line))
      .circle(-17, -58, 10)
      .circle(17, -58, 10)
      .fill(0xffffff)
      // Pale belly.
      .ellipse(0, -16, 24, 13)
      .fill(0xdaf5b8)
      // Front feet.
      .ellipse(-16, -1, 9, 4)
      .ellipse(16, -1, 9, 4)
      .fill(0x6fbf59)
      .stroke({ width: 2, color: line });
    // Spots, kept clear of the cheeks.
    for (const [x, y, r] of [
      [-33, -22, 3.5],
      [33, -27, 2.6],
      [27, -13, 2],
    ]) {
      g.circle(x, y, r).fill({ color: 0x5aa548, alpha: 0.8 });
    }
    return wrap(shine(g, -33, -33, 0.42));
  },
};

const penguin: Character = {
  id: "penguin",
  name: "Waddle",
  tagline: "A tiny penguin from the South Pole. Thinks your desk is too warm.",
  height: 92,
  mouth: { x: 0, y: -51 },
  belly: { x: 10, y: -24 },
  face: {
    eyesY: -62,
    eyeSpacing: 11.5,
    mouthY: -53,
    cheekX: 21,
    cheekY: -52,
    skin: 0xf7fbff,
    bead: { rx: 4.2, ry: 5.4, color: 0x15192b },
    browGlow: 0x9db4e6,
    beak: { color: 0xffa94d, line: 0xc9701c },
  },
  color: 0x34456e,
  head: { x: 0, y: -90 },
  hatScale: 0.85,
  neck: { x: 0, y: -36 },
  traits: traits({ base: 20 }),
  inhale: "breath",
  hobby: { name: "Belly slide", description: "Takes a running start and slides across your screen. Weee!" },
  lines: {
    poke: [
      "Noot? 🐧",
      "Brrr, your finger is warm!",
      "*flaps angrily*",
      "I can't fly, but I can waddle away from you.",
      "Hey! I'm wearing a tuxedo here!",
      "Personal space, please. I'm from the South Pole.",
    ],
    idle: [
      "Is it hot in here or is it just your CPU?",
      "Ice water. That's the dream.",
      "Slide break? Slide break.",
      "Penguins stick together. So drink water with me.",
      "*waddles on the spot*",
      "Your desk is a tropical island to me. Please hydrate for both of us.",
      "I wear a tuxedo every day. Business casual is for amateurs.",
    ],
  },
  drawBody() {
    const dark = this.color;
    const line = 0x1d2740;
    const white = 0xf7fbff;
    const orange = 0xffa94d;
    const orangeLine = 0xc9701c;
    const g = new Graphics()
      // Wide orange feet, peeking out under the body.
      .ellipse(-13, -3, 11, 5)
      .ellipse(13, -3, 11, 5)
      .fill(orange)
      .stroke({ width: 2, color: orangeLine })
      // Flippers out to the sides, like it's about to flap.
      .moveTo(-33, -50)
      .bezierCurveTo(-50, -42, -54, -24, -48, -14)
      .quadraticCurveTo(-40, -18, -32, -30)
      .closePath()
      .moveTo(33, -50)
      .bezierCurveTo(50, -42, 54, -24, 48, -14)
      .quadraticCurveTo(40, -18, 32, -30)
      .closePath()
      .fill(dark)
      .stroke({ width: 2.5, color: line, join: "round" })
      // A round, slightly pear-shaped body.
      .moveTo(0, -88)
      .bezierCurveTo(24, -88, 36, -66, 37, -44)
      .bezierCurveTo(39, -20, 26, -5, 0, -5)
      .bezierCurveTo(-26, -5, -39, -20, -37, -44)
      .bezierCurveTo(-36, -66, -24, -88, 0, -88)
      .closePath()
      .fill(dark)
      .stroke(outline(line))
      // White belly, and a white face mask around the eyes that joins it.
      .ellipse(0, -30, 24, 23)
      .circle(-11, -60, 14)
      .circle(11, -60, 14)
      .ellipse(0, -48, 18, 12)
      .fill(white)
      // A little tuft on top.
      .moveTo(-2, -87)
      .quadraticCurveTo(-4, -97, 4, -98)
      .moveTo(3, -87)
      .quadraticCurveTo(6, -94, 11, -92)
      .stroke({ width: 2.5, color: line, cap: "round" });
    // The beak is part of the face: it opens and shuts with each expression.
    return wrap(shine(g, -29, -64, 0.42));
  },
};

const mage: Character = {
  id: "mage",
  name: "Kaboo",
  tagline: "A crimson-eyed arch witch who knows exactly one spell. It's a very big one.",
  height: 140,
  mouth: { x: 0, y: -52 },
  belly: { x: 4, y: -22 },
  face: { eyesY: -64, eyeSpacing: 12, mouthY: -52, cheekX: 19, cheekY: -57, skin: 0xffefe4, iris: 0xd11f3a },
  color: 0xc8283c,
  head: { x: 16, y: -135 }, // The tip of her hat curls to this side.
  hatScale: 0.6,
  neck: { x: 0, y: -37 },
  wand: { x: 33, y: -108 },
  traits: traits({ gravity: 0.95 }),
  inhale: "magic",
  hobby: { name: "Practice spell", description: "Tries a small spell. It goes off. Mostly where she aimed." },
  lines: {
    poke: [
      "Careful! I'm full of fire! 🔥",
      "Hey! I'm concentrating!",
      "Do you want to see a BIG spell?",
      "Poke me again and you'll be the target. 💥",
      "Behold! ...okay, behold later, I'm busy.",
      "Do NOT touch the hat.",
    ],
    idle: [
      "Fire magic is thirsty work. Drink up!",
      "*practises wand twirls*",
      "One day I'll blow up a mountain.",
      "One explosion a day keeps the boredom away.",
      "Small spells? Pointless. Go big or go home.",
      "I'm saving my mana. For something BIG.",
      "My eyes glow when I'm excited. They're glowing right now.",
      "Rate my last explosion. Out of ten. Be honest. It was ten.",
      "Today's mana forecast: dangerously high.",
      "I named my hat. It's called Hat. Hat has seen things.",
    ],
  },
  drawBody() {
    const skin = this.face.skin;
    const skinLine = 0xd9a58f;
    const hair = 0x2e2533;
    const hairLine = 0x140d18;
    const red = this.color;
    const redLine = 0x7a1424;
    const black = 0x26222e;
    const blackLine = 0x0f0c14;
    const gold = 0xf0bf4c;
    const goldLine = 0xa47a1e;
    const g = new Graphics();
    // The head and hat sit a little higher than the body, so the robe shows.
    const h = new Graphics();
    h.y = -6;

    // A black cape behind her, flaring out, with a red lining and gold edge.
    g.moveTo(-15, -44)
      .bezierCurveTo(-30, -34, -36, -16, -38, 0)
      .quadraticCurveTo(-20, -6, 0, -4)
      .quadraticCurveTo(20, -6, 38, 0)
      .bezierCurveTo(36, -16, 30, -34, 15, -44)
      .closePath()
      .fill(black)
      .stroke({ width: 2.5, color: blackLine, join: "round" })
      .moveTo(-35, -4)
      .bezierCurveTo(-30, -20, -24, -32, -15, -40)
      .moveTo(35, -4)
      .bezierCurveTo(30, -20, 24, -32, 15, -40)
      .stroke({ width: 3, color: 0xb0203a, cap: "round" })
      .moveTo(-38, 0)
      .quadraticCurveTo(-20, -6, 0, -4)
      .quadraticCurveTo(20, -6, 38, 0)
      .stroke({ width: 2, color: gold });

    // Staff: dark wood, curling at the top around a glowing blue orb.
    g.moveTo(23, -4)
      .lineTo(31, -94)
      .stroke({ width: 5, color: 0x5e3b22, cap: "round" })
      .moveTo(23, -4)
      .lineTo(31, -94)
      .stroke({ width: 1.8, color: 0x93613a, cap: "round" })
      .moveTo(31, -94)
      .bezierCurveTo(32, -104, 22, -114, 28, -122)
      .bezierCurveTo(34, -130, 48, -120, 44, -108)
      .bezierCurveTo(42, -101, 36, -100, 35, -104)
      .stroke({ width: 4.5, color: 0x5e3b22, cap: "round", join: "round" })
      .circle(33, -108, 10)
      .fill({ color: 0x7cc4ff, alpha: 0.25 })
      .circle(33, -108, 6)
      .fill(0x3f7fe0)
      .stroke({ width: 1.5, color: 0x1f4a99 })
      .circle(31, -110, 2)
      .fill({ color: 0xffffff, alpha: 0.9 });

    // Legs: one in a black stocking, one wrapped in bandages; orange boots.
    g.roundRect(-11, -20, 8, 16, 3)
      .fill(0xfff4ec)
      .stroke({ width: 1.5, color: skinLine })
      .moveTo(-11, -16)
      .lineTo(-3, -18)
      .moveTo(-11, -12)
      .lineTo(-3, -14)
      .moveTo(-11, -8)
      .lineTo(-3, -10)
      .stroke({ width: 1.2, color: 0xc9b8aa })
      // The stocking is a lighter plum than the cape, so the leg doesn't vanish into it.
      .roundRect(3, -20, 8, 16, 3)
      .fill(0x4a3d5c)
      .stroke({ width: 1.5, color: 0xcdb9de })
      .moveTo(8.5, -18)
      .lineTo(8.5, -7)
      .stroke({ width: 1.3, color: 0x7d6a94, cap: "round" })
      .moveTo(-14, -1)
      .quadraticCurveTo(-14, -9, -7, -9)
      .quadraticCurveTo(-1, -9, -1, -1)
      .closePath()
      .moveTo(1, -1)
      .quadraticCurveTo(1, -9, 7, -9)
      .quadraticCurveTo(14, -9, 14, -1)
      .closePath()
      .fill(0xe9883a)
      .stroke({ width: 2, color: 0x8a4a16, join: "round" });

    // Red robe with gold trim and a dark belt.
    g.moveTo(-13, -42)
      .lineTo(13, -42)
      .bezierCurveTo(18, -30, 22, -22, 24, -15)
      .quadraticCurveTo(0, -11, -24, -15)
      .bezierCurveTo(-22, -22, -18, -30, -13, -42)
      .closePath()
      .fill(red)
      .stroke({ width: 2.5, color: redLine, join: "round" })
      .moveTo(-21, -18)
      .quadraticCurveTo(0, -14.5, 21, -18)
      .stroke({ width: 2.2, color: gold })
      .moveTo(0, -42)
      .lineTo(0, -16)
      .stroke({ width: 1.5, color: redLine, alpha: 0.5 })
      .roundRect(-15, -31, 30, 4.5, 2)
      .fill(0x3a2a22)
      .circle(0, -28.8, 2.6)
      .fill(gold)
      // Collar and a black choker.
      .moveTo(-11, -42)
      .quadraticCurveTo(0, -36, 11, -42)
      .stroke({ width: 2.2, color: gold })
      .roundRect(-8, -46, 16, 3.5, 1.5)
      .fill(black);

    // Arms in red sleeves; one hand free, one on the staff.
    g.moveTo(-13, -40)
      .lineTo(-19, -26)
      .moveTo(13, -40)
      .lineTo(22, -44)
      .stroke({ width: 8, color: red, cap: "round" })
      .circle(-20, -23, 4.2)
      .circle(26, -46, 4.2)
      .fill(skin)
      .stroke({ width: 1.5, color: skinLine });

    // Short dark hair behind the head, with two longer locks at the front.
    h.moveTo(-31, -60)
      .bezierCurveTo(-36, -40, -30, -34, -22, -34)
      .lineTo(22, -34)
      .bezierCurveTo(30, -34, 36, -40, 31, -60)
      .closePath()
      .fill(hair)
      .stroke({ width: 2.5, color: hairLine, join: "round" });

    // Big chibi head, then a choppy fringe and the side locks.
    h.ellipse(0, -60, 29, 26).fill(skin).stroke({ width: 2.5, color: skinLine });
    h.moveTo(-31, -58)
      .bezierCurveTo(-33, -90, 33, -90, 31, -58)
      .lineTo(25, -66)
      .lineTo(18, -60)
      .lineTo(12, -70)
      .lineTo(5, -62)
      .lineTo(-2, -71)
      .lineTo(-8, -62)
      .lineTo(-15, -70)
      .lineTo(-20, -61)
      .lineTo(-26, -66)
      .closePath()
      .moveTo(-30, -64)
      .quadraticCurveTo(-34, -48, -27, -38)
      .quadraticCurveTo(-25, -52, -24, -62)
      .closePath()
      .moveTo(30, -64)
      .quadraticCurveTo(34, -48, 27, -38)
      .quadraticCurveTo(25, -52, 24, -62)
      .closePath()
      .fill(hair)
      .stroke({ width: 2.5, color: hairLine, join: "round" });

    // A big black witch hat with a wide brim, gold trim and a bent tip.
    h.moveTo(-22, -82)
      .bezierCurveTo(-18, -104, -6, -122, 10, -130)
      .quadraticCurveTo(26, -134, 30, -120)
      .quadraticCurveTo(18, -124, 13, -114)
      .bezierCurveTo(15, -104, 20, -92, 22, -82)
      .closePath()
      .fill(black)
      .stroke({ width: 2.5, color: blackLine, join: "round" })
      .ellipse(0, -81, 48, 10)
      .fill(black)
      .stroke({ width: 2.5, color: blackLine })
      .ellipse(0, -81, 45, 8)
      .stroke({ width: 1.8, color: gold })
      .moveTo(-20, -95)
      .quadraticCurveTo(0, -91, 20, -95)
      .lineTo(21, -89)
      .quadraticCurveTo(0, -85, -21, -89)
      .closePath()
      .fill(gold)
      .stroke({ width: 1.5, color: goldLine, join: "round" });

    return wrap(g, h);
  },
};
const slime: Character = {
  id: "slime",
  name: "Gloop",
  tagline: "A wobbly slime. Splats when thrown, sticks to walls, regrets nothing.",
  height: 66,
  mouth: { x: 0, y: -18 },
  belly: { x: 12, y: -14 },
  face: {
    eyesY: -33,
    eyeSpacing: 16,
    mouthY: -19,
    cheekX: 28,
    cheekY: -22,
    skin: 0x62c4fb,
    bead: { rx: 5.4, ry: 7, color: 0x12285c },
  },
  color: 0x5cbcf8,
  head: { x: 0, y: -64 },
  hatScale: 1,
  neck: { x: 0, y: -6 },
  traits: traits({ base: 42, squish: 2, bounce: 0.55, goo: 0x5cbcf8 }),
  inhale: "goo",
  hobby: { name: "Mitosis", description: "Splits into tiny slimes that bounce around, then merges back." },
  lines: {
    poke: [
      "*squelch*",
      "Hey, you'll get goo on your finger!",
      "Bloop! 💧",
      "Now you have slime on your cursor. Sorry, not sorry.",
      "Jiggle level: maximum.",
      "Poke harder, I dare you. Splat.",
    ],
    idle: [
      "I'm 98% water. The other 2% is attitude.",
      "*jiggles*",
      "I absorb things. Mostly water. Sometimes crumbs.",
      "If you don't drink water, you'll end up as dry as a raisin.",
      "I'm feeling... bouncy.",
      "I found a paperclip inside me. Not sure since when.",
      "Hugs from me are sticky but sincere.",
    ],
  },
  drawBody() {
    const line = 0x1f5fae;
    const deep = 0x1c62c9;
    const glass = 0xffffff;
    // Clear water at the top, deep blue where the jelly is thickest.
    const depths = new FillGradient({
      type: "linear",
      start: { x: 0, y: 0 },
      end: { x: 0, y: 1 },
      colorStops: [
        { offset: 0, color: 0xb4f0ff },
        { offset: 0.45, color: 0x62c4fb },
        { offset: 1, color: 0x2f86ea },
      ],
      textureSpace: "local",
    });
    // A plump, smooth drop of jelly that settles on the floor.
    const silhouette = (g: Graphics): Graphics =>
      g
        .moveTo(-50, -15)
        .bezierCurveTo(-50, -44, -29, -66, 0, -66)
        .bezierCurveTo(29, -66, 50, -44, 50, -15)
        .bezierCurveTo(50, -3, 40, 1, 24, 1)
        .bezierCurveTo(10, 1, -10, 1, -24, 1)
        .bezierCurveTo(-40, 1, -50, -3, -50, -15)
        .closePath();

    const g = silhouette(new Graphics())
      .fill({ fill: depths, alpha: 0.93 })
      // Shade pooling along the bottom and up the right side.
      .moveTo(-47, -13)
      .bezierCurveTo(-34, -3, 22, -2, 35, -20)
      .bezierCurveTo(41, -29, 40, -38, 36, -45)
      .bezierCurveTo(45, -36, 48, -25, 47, -14)
      .bezierCurveTo(46, -4, 38, -1, 24, -1)
      .lineTo(-24, -1)
      .bezierCurveTo(-38, -1, -46, -4, -47, -13)
      .closePath()
      .fill({ color: deep, alpha: 0.36 })
      // Light coming back up from the floor.
      .ellipse(-2, -4.2, 26, 2)
      .fill({ color: 0xbdf3ff, alpha: 0.7 });

    // A few bubbles, away from the face.
    for (const [x, y, r] of [
      [39, -19, 3.2],
      [34, -11, 1.8],
      [-40, -14, 2.2],
    ]) {
      g.circle(x, y, r).fill({ color: glass, alpha: 0.3 }).stroke({ width: 1, color: glass, alpha: 0.85 });
    }

    silhouette(g).stroke(outline(line));
    // Wet shine: a wide window of light, a dot after it, and a glint on the far side.
    g.moveTo(-41, -34)
      .bezierCurveTo(-37, -45, -28, -52, -16, -55.5)
      .bezierCurveTo(-10, -56.5, -10, -51.5, -15, -50)
      .bezierCurveTo(-24, -47, -31, -42, -35, -34)
      .bezierCurveTo(-37, -30, -42, -30, -41, -34)
      .closePath()
      .circle(-3, -57.5, 2.2)
      .fill({ color: glass, alpha: 0.92 })
      .moveTo(40, -39)
      .quadraticCurveTo(43.5, -33, 45, -26)
      .stroke({ width: 2.2, color: glass, alpha: 0.75, cap: "round" });
    return wrap(g);
  },
};

const ghost: Character = {
  id: "ghost",
  name: "Wisp",
  tagline:
    "A mischievous little night watchman with a ghost flame in a lantern. Leave it up in the air and it stays there, haunting nicely.",
  height: 118,
  crown: 137,
  mouth: { x: 0, y: -61 },
  belly: { x: 0, y: -39 },
  face: {
    eyesY: -73,
    eyeSpacing: 12.5,
    mouthY: -61.5,
    cheekX: 19,
    cheekY: -65,
    skin: 0xf1edff,
    iris: 0x1fae9f,
    mouthScale: 0.85,
    plainLashes: true,
  },
  color: 0xd9d2ff,
  head: { x: -2, y: -114 },
  hatScale: 0.9,
  neck: { x: 0, y: -51 },
  traits: traits({ hover: 20, gravity: 0.25, bounce: 0.2, floats: true }),
  inhale: "spectral",
  hobby: { name: "Haunting", description: "Vanishes, then pops up next to your cursor. BOO!" },
  lines: {
    poke: [
      "Your finger went right through me! 👻",
      "Ooooh~",
      "Boo? Boo.",
      "You can hold me, but only if I let you. I'm very spooky.",
      "Ooh, that tickled my ectoplasm.",
      "Was that a high five? I'll allow it.",
    ],
    idle: [
      "Ghosts don't need water. You do. Life is unfair.",
      "*floats ominously*",
      "I haunt this desktop. Nicely.",
      "Fun fact: ghosts love tea. Very spooky tea.",
      "Did you hear that? ...it was me. Drink water.",
      "I haunt this desktop because the rent is free.",
      "Ghosts don't need water. You do. Lucky you, it's delicious.",
    ],
  },
  drawBody() {
    const cloak = 0x3f5fb0;
    const cloakLight = 0x6485d6;
    const cloakShade = 0x2b4288;
    const cloakLine = 0x1b2a5e;
    const gold = 0xffd98a;
    const goldLine = 0xa8742c;
    const mist = 0xd6d6fb;
    const mistLine = 0x6c61b4;
    const hair = 0xd3d0fa;
    const hairShade = 0xa29ce4;
    const hairLine = 0x4b4596;
    const mint = 0x7cecdc;
    const mintLine = 0x2a8f88;
    const paper = 0xfff3d2;
    const lining = 0x58b9b4;
    const skinShade = 0xcfc6f2;
    const skin = this.face.skin;
    const tail = new Graphics();
    const g = new Graphics();
    const h = new Graphics();
    // It floats on its tail, so everything else sits higher.
    g.y = h.y = -12;

    const flame = (on: Graphics, x: number, y: number, k: number): Graphics =>
      on
        .moveTo(x + k, y - 13 * k)
        .bezierCurveTo(x + 2 * k, y - 7 * k, x + 8 * k, y - 4 * k, x + 7 * k, y + 2 * k)
        .bezierCurveTo(x + 6 * k, y + 8 * k, x - 6 * k, y + 8 * k, x - 7 * k, y + 2 * k)
        .bezierCurveTo(x - 8 * k, y - 4 * k, x - k, y - 6 * k, x + k, y - 13 * k)
        .closePath();

    // No legs: a tail of mist that sweeps to one side and curls up at the end.
    tail
      .moveTo(-19, -34)
      .bezierCurveTo(-21, -14, -10, -1, 8, 0)
      .bezierCurveTo(25, 1, 36, -7, 33, -17)
      .bezierCurveTo(31, -23, 22, -22, 22, -15)
      .bezierCurveTo(27, -16, 25, -9, 18, -10)
      .bezierCurveTo(11, -12, 16, -22, 19, -34)
      .closePath()
      .fill({ color: mist, alpha: 0.95 })
      .stroke({ width: 2.4, color: mistLine, join: "round" })
      .moveTo(-10, -16)
      .quadraticCurveTo(-5, -7, 5, -5)
      .stroke({ width: 2.2, color: 0xffffff, alpha: 0.9, cap: "round" });

    // A long cape billowing behind it, mint on the inside.
    g.moveTo(-14, -45)
      .bezierCurveTo(-30, -38, -36, -22, -50, -10)
      .quadraticCurveTo(-41, -9, -37, -3)
      .quadraticCurveTo(-30, -9, -24, -2)
      .quadraticCurveTo(-16, -8, -8, -5)
      .lineTo(14, -7)
      .quadraticCurveTo(24, -3, 35, -10)
      .bezierCurveTo(28, -22, 26, -36, 14, -45)
      .closePath()
      .fill(lining)
      .stroke({ width: 2.4, color: cloakLine, join: "round" })
      // Its outer side folds over at the edge.
      .moveTo(-16, -43)
      .bezierCurveTo(-30, -37, -36, -22, -50, -10)
      .quadraticCurveTo(-41, -9, -37, -3)
      .bezierCurveTo(-31, -14, -25, -24, -19, -30)
      .closePath()
      .fill(cloak)
      .stroke({ width: 2, color: cloakLine, join: "round" })
      .moveTo(-41, -13)
      .quadraticCurveTo(-33, -21, -28, -31)
      .stroke({ width: 2.2, color: cloakLight, cap: "round" });

    // Its lantern, hanging from a crook: the flame inside is its best friend.
    g.moveTo(31, -22)
      .lineTo(41, -72)
      .quadraticCurveTo(44, -83, 53, -80)
      .quadraticCurveTo(58, -78, 57, -71)
      .stroke({ width: 5, color: cloakLine, cap: "round", join: "round" })
      .moveTo(31, -22)
      .lineTo(41, -72)
      .quadraticCurveTo(44, -83, 53, -80)
      .quadraticCurveTo(58, -78, 57, -71)
      .stroke({ width: 2.2, color: 0xb98a5a, cap: "round", join: "round" })
      .circle(57, -52, 21)
      .fill({ color: mint, alpha: 0.2 })
      .moveTo(57, -71)
      .lineTo(57, -66)
      .stroke({ width: 1.6, color: cloakLine })
      .ellipse(57, -52, 13, 13.5)
      .fill(paper)
      .stroke({ width: 2, color: goldLine });
    flame(g, 57, -51, 0.75)
      .fill(mint)
      .stroke({ width: 1.3, color: mintLine, join: "round" })
      .ellipse(57, -48.5, 2.4, 2.8)
      .fill(0xf2fffc);
    for (const y of [-65.5, -38.5]) {
      g.roundRect(50, y - 2, 14, 4, 1.8)
        .fill(gold)
        .stroke({ width: 1.4, color: goldLine });
    }
    g.moveTo(57, -36.5).lineTo(57, -30).stroke({ width: 2.4, color: 0xff9fc0, cap: "round" });

    // Far sleeve, waving hello.
    g.circle(-37, -41, 4.4)
      .fill(skin)
      .stroke({ width: 1.8, color: hairLine })
      .moveTo(-14, -41)
      .quadraticCurveTo(-25, -43, -33, -48)
      .lineTo(-38, -36)
      .quadraticCurveTo(-28, -26, -14, -27)
      .closePath()
      .fill(cloak)
      .stroke({ width: 2.2, color: cloakLine, join: "round" })
      .moveTo(-33, -48)
      .lineTo(-38, -36)
      .stroke({ width: 3, color: gold, cap: "round" });

    // A night-blue tunic with a golden sash, darker on the side away from the light.
    const tunic = (on: Graphics): Graphics =>
      on
        .moveTo(-14, -45)
        .lineTo(14, -45)
        .bezierCurveTo(19, -35, 20, -25, 23, -14)
        .quadraticCurveTo(12, -8, 0, -12)
        .quadraticCurveTo(-12, -8, -23, -14)
        .bezierCurveTo(-20, -25, -19, -35, -14, -45)
        .closePath();
    tunic(g)
      .fill(cloak)
      .moveTo(7, -45)
      .lineTo(14, -45)
      .bezierCurveTo(19, -35, 20, -25, 23, -14)
      .quadraticCurveTo(16, -10, 8, -10.5)
      .bezierCurveTo(12, -22, 11, -34, 7, -45)
      .closePath()
      .fill({ color: cloakShade, alpha: 0.75 });
    tunic(g)
      .stroke({ width: 2.4, color: cloakLine, join: "round" })
      .moveTo(-19, -23)
      .quadraticCurveTo(0, -18, 19, -23)
      .stroke({ width: 5.4, color: goldLine })
      .moveTo(-19, -23)
      .quadraticCurveTo(0, -18, 19, -23)
      .stroke({ width: 3, color: gold })
      .moveTo(-15, -28)
      .quadraticCurveTo(-14, -35, -11, -40)
      .stroke({ width: 2.4, color: cloakLight, cap: "round" });
    // Stars sewn on it.
    for (const [x, y, r] of [
      [-12, -15, 2],
      [10, -14.5, 1.7],
      [-34, -12, 2],
    ]) {
      g.star(x, y, 4, r, r * 0.42).fill(gold);
    }
    // Near sleeve, holding the crook.
    g.moveTo(14, -40)
      .quadraticCurveTo(24, -42, 31, -38)
      .lineTo(32, -26)
      .quadraticCurveTo(23, -22, 15, -26)
      .closePath()
      .fill(cloak)
      .stroke({ width: 2.2, color: cloakLine, join: "round" })
      .circle(34, -33, 4.4)
      .fill(skin)
      .stroke({ width: 1.8, color: hairLine });

    // The back of its hair: a mop of unruly spikes.
    h.moveTo(-27, -45)
      .quadraticCurveTo(-35, -45, -41, -50)
      .quadraticCurveTo(-37, -51, -36, -54)
      .quadraticCurveTo(-45, -56, -50, -65)
      .quadraticCurveTo(-43, -64, -40, -67)
      .quadraticCurveTo(-48, -73, -49, -84)
      .quadraticCurveTo(-42, -79, -38, -80)
      .bezierCurveTo(-41, -86, -41, -92, -39, -98)
      .quadraticCurveTo(-34, -92, -29, -94)
      .bezierCurveTo(-22, -103, -12, -106, 0, -106)
      .bezierCurveTo(12, -106, 23, -103, 29, -95)
      .quadraticCurveTo(35, -96, 41, -101)
      .quadraticCurveTo(42, -92, 38, -83)
      .quadraticCurveTo(44, -81, 50, -84)
      .quadraticCurveTo(48, -73, 40, -67)
      .quadraticCurveTo(43, -63, 48, -63)
      .quadraticCurveTo(43, -55, 36, -54)
      .quadraticCurveTo(37, -51, 40, -50)
      .quadraticCurveTo(34, -45, 27, -45)
      .closePath()
      .fill(hairShade)
      .stroke({ width: 2.6, color: hairLine, join: "round" });

    // Face, a little narrower at the chin.
    const head = (on: Graphics): Graphics =>
      on
        .moveTo(-30, -66)
        .bezierCurveTo(-30, -50, -16, -37.5, 0, -37.5)
        .bezierCurveTo(16, -37.5, 30, -50, 30, -66)
        .bezierCurveTo(30, -98, -30, -98, -30, -66)
        .closePath();
    head(h)
      .fill(skin)
      // The shadow its fringe casts.
      .moveTo(-29, -70)
      .quadraticCurveTo(0, -60, 29, -70)
      .lineTo(24, -84)
      .lineTo(-24, -84)
      .closePath()
      .fill({ color: skinShade, alpha: 0.6 });
    head(h).stroke({ width: 2, color: hairLine });

    // A cowlick that burns like a ghost flame.
    h.moveTo(-9, -101)
      .bezierCurveTo(-15, -109, -8, -112, -9, -118)
      .bezierCurveTo(-5, -117, -3, -115, -2, -112)
      .bezierCurveTo(0, -116, 4, -119, 3, -125)
      .bezierCurveTo(11, -119, 15, -110, 9, -101)
      .closePath()
      .fill(mint)
      .stroke({ width: 2.2, color: mintLine, join: "round" })
      .moveTo(0, -103)
      .quadraticCurveTo(0, -108, 4, -112)
      .stroke({ width: 2.4, color: 0xe9fffb, cap: "round" });

    // Messy fringe, swept to one side in sharp locks.
    const fringe = (on: Graphics): Graphics =>
      on
        .moveTo(-33, -52)
        .bezierCurveTo(-42, -86, -25, -105, 0, -105)
        .bezierCurveTo(25, -105, 42, -86, 33, -52)
        .quadraticCurveTo(31, -64, 26, -74)
        .quadraticCurveTo(25, -69, 21, -66.5)
        .quadraticCurveTo(20, -75, 14, -82)
        .quadraticCurveTo(13, -74, 6, -69)
        .quadraticCurveTo(6, -76, 2, -82)
        .quadraticCurveTo(-1, -72, -9, -67)
        .quadraticCurveTo(-8, -75, -11, -80)
        .quadraticCurveTo(-15, -72, -22, -68)
        .quadraticCurveTo(-21, -73, -23, -77)
        .quadraticCurveTo(-30, -66, -33, -52)
        .closePath();
    fringe(h)
      .fill(hair)
      // Cel shading towards the tips on the far side.
      .moveTo(33, -52)
      .bezierCurveTo(38, -72, 36, -88, 25, -97)
      .bezierCurveTo(29, -88, 27, -80, 20, -80)
      .quadraticCurveTo(24, -78, 26, -74)
      .quadraticCurveTo(31, -64, 33, -52)
      .closePath()
      .fill({ color: hairShade, alpha: 0.75 })
      // A band of light with a jagged edge, as hair catches it.
      .moveTo(-29, -83)
      .quadraticCurveTo(-20, -95, -3, -97)
      .lineTo(-6, -92)
      .lineTo(-11, -94)
      .lineTo(-14, -89)
      .lineTo(-19, -91)
      .lineTo(-22, -85)
      .lineTo(-25, -87)
      .closePath()
      .fill({ color: 0xffffff, alpha: 0.85 });
    fringe(h)
      .stroke({ width: 2, color: hairLine, join: "round" })
      // Strands.
      .moveTo(2, -82)
      .quadraticCurveTo(3, -92, 0, -99)
      .moveTo(14, -82)
      .quadraticCurveTo(15, -92, 9, -100)
      .stroke({ width: 1.4, color: hairLine, alpha: 0.55, cap: "round" });

    // A crescent moon holds the cloak together.
    g.circle(0, -32, 5.2)
      .fill(cloakShade)
      .stroke({ width: 1.4, color: goldLine })
      .moveTo(1.5, -36.1)
      .bezierCurveTo(-5.5, -36.5, -5.5, -27.5, 1.5, -27.9)
      .bezierCurveTo(-1.6, -30, -1.6, -34, 1.5, -36.1)
      .closePath()
      .fill(gold);
    return wrap(tail, g, h);
  },
};

const rock: Character = {
  id: "rock",
  name: "Pebble",
  tagline: "A rock. It doesn't walk. It doesn't do much. It believes in you.",
  height: 74,
  crown: 88,
  mouth: { x: 0, y: -18 },
  belly: { x: 12, y: -12 },
  face: {
    eyesY: -33,
    eyeSpacing: 14,
    mouthY: -18,
    cheekX: 25,
    cheekY: -22.5,
    skin: 0xa9afbb,
    bead: { rx: 4.5, ry: 5.8, color: 0x252a38 },
  },
  color: 0xa9afbb,
  head: { x: -14, y: -63 }, // On the moss, next to the sprout.
  hatScale: 0.9,
  neck: { x: 0, y: -6 },
  traits: traits({ base: 36, walks: false, gravity: 1.7, bounce: 0.42, squish: 0, rigid: true }),
  inhale: "gravity",
  hobby: { name: "Zen garden", description: "Meditates with floating stones, or skips one across your desktop." },
  lines: {
    poke: [
      "...",
      "I am a rock.",
      "*rock noises*",
      "You poked a rock. Proud of yourself?",
      "Rock solid.",
      "*remains a rock*",
    ],
    idle: [
      "...",
      "Still here. Still a rock.",
      "Rocks don't need water. Rocks are wise. Drink anyway.",
      "I have been sitting here for 4 billion years. You can take a break.",
      "Rivers made me smooth. Water is powerful.",
      "*sits*",
      "I've been sitting here for four billion years. You can sit up straight for five minutes.",
      "Rivers shaped my ancestors. Water is powerful. Drink some.",
    ],
  },
  drawBody() {
    const { light, body, shade, line } = GRANITE;
    const silhouette = (g: Graphics): Graphics =>
      g
        .moveTo(-38, -1)
        .bezierCurveTo(-47, -3, -49, -18, -44, -32)
        .bezierCurveTo(-40, -46, -32, -57, -18, -62)
        .bezierCurveTo(-6, -67, 10, -66, 21, -60)
        .bezierCurveTo(35, -52, 43, -40, 46, -25)
        .bezierCurveTo(49, -10, 47, -2, 38, -1)
        .bezierCurveTo(20, 1, -20, 1, -38, -1)
        .closePath();

    // The planes of the stone, cut to its outline: lit from the top left.
    const planes = new Graphics()
      .rect(-52, -70, 104, 74)
      .fill(body)
      .moveTo(-52, -72)
      .lineTo(52, -72)
      .lineTo(38, -46)
      .quadraticCurveTo(22, -53, 4, -50)
      .quadraticCurveTo(-16, -53, -30, -43)
      .quadraticCurveTo(-38, -34, -52, -20)
      .closePath()
      .fill(light)
      .moveTo(56, -62)
      .lineTo(33, -48)
      .quadraticCurveTo(40, -32, 35, -17)
      .quadraticCurveTo(31, -8, 18, 4)
      .lineTo(56, 4)
      .closePath()
      .fill(shade)
      .moveTo(-52, -10)
      .quadraticCurveTo(-36, -3, -8, -5)
      .quadraticCurveTo(14, -6, 30, -10)
      .lineTo(30, 4)
      .lineTo(-52, 4)
      .closePath()
      .fill(shade)
      // Edges that catch the light where two planes meet.
      .moveTo(34, -46)
      .quadraticCurveTo(40, -32, 35.5, -18)
      .stroke({ width: 1.8, color: light, alpha: 0.8, cap: "round" })
      // A crack running in from the side.
      .moveTo(47, -36)
      .lineTo(40.5, -33)
      .lineTo(42, -27)
      .lineTo(37.5, -23)
      .stroke({ width: 2, color: line, cap: "round", join: "round" });
    // Specks of mica, kept clear of the face.
    for (const [x, y, r] of [
      [-40, -14, 1.7],
      [-34, -8, 1.2],
      [-13, -7, 1.4],
      [22, -8, 1.3],
      [27, -50, 1.5],
      [42, -13, 1.6],
    ]) {
      planes.circle(x, y, r).fill({ color: line, alpha: 0.45 });
    }
    planes.circle(-36, -25, 1.3).circle(31, -36, 1.2).circle(8, -8, 1.1).fill({ color: 0xffffff, alpha: 0.75 });
    const cut = silhouette(new Graphics()).fill(0xffffff);
    planes.mask = cut;

    const g = silhouette(new Graphics())
      .stroke(outline(line))
      // Moss growing over the top like a little fringe.
      .moveTo(-36, -50)
      .bezierCurveTo(-33, -63, -18, -71, -2, -71)
      .bezierCurveTo(8, -71, 17, -68, 22, -62)
      .quadraticCurveTo(20, -54, 13, -58)
      .quadraticCurveTo(8, -51, 1, -57)
      .quadraticCurveTo(-5, -50, -13, -57)
      .quadraticCurveTo(-19, -48, -25, -53)
      .quadraticCurveTo(-32, -43, -36, -50)
      .closePath()
      .fill(0x86c66a)
      .stroke({ width: 2.4, color: 0x44813f, join: "round" })
      .ellipse(-12, -65, 10, 2.8)
      .fill({ color: 0xb9e695, alpha: 0.95 })
      .circle(4, -66, 1.6)
      .circle(-27, -57, 1.6)
      .fill({ color: 0xb9e695, alpha: 0.95 })
      // A sprout on top: even a rock can grow something, with enough water.
      .moveTo(3, -70)
      .quadraticCurveTo(2, -76, 4, -80)
      .stroke({ width: 2.6, color: 0x44813f, cap: "round" })
      .moveTo(4, -79)
      .bezierCurveTo(-2, -90, -13, -90, -15, -84)
      .bezierCurveTo(-12, -77, -3, -76, 4, -79)
      .closePath()
      .moveTo(4, -79)
      .bezierCurveTo(8, -92, 20, -92, 22, -86)
      .bezierCurveTo(20, -79, 11, -76, 4, -79)
      .closePath()
      .fill(0x9ddb7c)
      .stroke({ width: 2.2, color: 0x44813f, join: "round" })
      .moveTo(0, -80.5)
      .lineTo(-8, -84)
      .moveTo(8, -81)
      .lineTo(15.5, -85)
      .stroke({ width: 1.3, color: 0x44813f, alpha: 0.7, cap: "round" });

    const container = new Container();
    container.addChild(cut, planes, g);
    return container;
  },
};

/** An original little jumping spider: plum fluff on eight busy legs (see spiderBody.ts). */
const spider: Character = {
  id: "spider",
  name: "Aracnídeo",
  tagline: "A fluffy little spider with a hero's heart. Eight legs, zero fear, always up for a dewdrop.",
  height: 86,
  crown: 94,
  mouth: { x: 0, y: -33 },
  belly: { x: 12, y: -28 },
  face: {
    eyesY: -47,
    eyeSpacing: 14,
    mouthY: -34,
    cheekX: 26,
    cheekY: -37,
    skin: FLUFF,
    bead: { rx: 5.4, ry: 6.8, color: 0x261a45 },
    mouthScale: 0.9,
  },
  color: FLUFF,
  head: { x: 0, y: -80 },
  hatScale: 0.95,
  neck: { x: 0, y: -19 },
  traits: traits({ base: 34, gravity: 0.85, bounce: 0.5 }),
  inhale: "breath",
  hobby: {
    name: "Dew catcher",
    description: "Climbs a silk thread, hangs upside down and weaves a web full of dewdrops.",
  },
  lines: {
    poke: [
      "Hey! That tickles eight times as much!",
      "Tiny hero, at your service!",
      "Watch the toes! All eight of them!",
      "High five! And five more. And five more...",
      "You found my fluffiest spot.",
      "Boo! ...Sorry. Force of habit.",
    ],
    idle: [
      "Eight legs and not a single pair of shoes that fits.",
      "Dew is just water that got up early. Be like dew.",
      "Even heroes stop for a glass of water.",
      "*knits a very small scarf*",
      "I live in the corner of your screen. Rent-free.",
      "I counted my legs again. Still eight. Phew.",
      "Don't worry about the bugs in your code. I'm on it.",
    ],
  },
  drawBody: () => new SpiderBody(),
  // Wearing one of the user's pictures, it has no legs to move.
  animate: (body, motion) => {
    if (body instanceof SpiderBody) body.animate(motion);
  },
};

export const CHARACTERS: readonly Character[] = [
  droplet,
  mochi,
  cloud,
  elf,
  mage,
  frog,
  penguin,
  slime,
  ghost,
  rock,
  spider,
];

export function characterById(id: string): Character {
  return CHARACTERS.find((character) => character.id === id) ?? droplet;
}

function wrap(...parts: Graphics[]): Container {
  const body = new Container();
  body.addChild(...parts);
  return body;
}

/** A tiny mouse pointer, shown inside the pet after it swallows the cursor. */
export function createSwallowedCursor(): Graphics {
  return new Graphics()
    .poly([0, 0, 0, 14, 3.5, 10.5, 6, 16, 8, 15, 5.5, 9.5, 10, 9.5])
    .fill({ color: 0xffffff, alpha: 0.9 })
    .stroke({ width: 1.5, color: PALETTE.ink, join: "round", alpha: 0.8 });
}
