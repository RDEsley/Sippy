import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import type { FaceLayout } from "./Face";
import { PALETTE } from "./palette";

/** How a pet moves and reacts to physics. */
export interface Traits {
  /** Whether it wanders around (a rock doesn't). */
  walks: boolean;
  /** Whether it can be picked up and thrown (a ghost can't). */
  grabbable: boolean;
  /** Height it floats at above the floor, in px (0: stands on it). */
  hover: number;
  /** Multiplier for gravity: <1 drifts down, >1 drops like a stone. */
  gravity: number;
  /** How much speed it keeps when bouncing off the floor and walls. */
  bounce: number;
  /** How much it squashes and wobbles (1: normal). */
  squish: number;
  /** A slime leaves goo of this color where it lands. */
  goo?: number;
}

/**
 * How the pet pulls the cursor in when it gets hungry: the core moves the
 * cursor, this only changes what you see.
 */
export type InhaleStyle = "breath" | "vortex" | "straw" | "magic" | "tongue" | "goo" | "spectral" | "gravity";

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
  traits: Traits;
  inhale: InhaleStyle;
  /** What it does for fun when left alone. */
  hobby: { name: string; description: string };
  /** Its own things to say when poked or bored. */
  lines: { poke: readonly string[]; idle: readonly string[] };
  drawBody(): Container;
}

const DEFAULT_TRAITS: Traits = { walks: true, grabbable: true, hover: 0, gravity: 1, bounce: 0.45, squish: 1 };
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
  face: { eyesY: -36, eyeSpacing: 13, mouthY: -19, cheekX: 24, cheekY: -24, skin: 0x7fd4ff },
  color: 0x7fd4ff,
  head: { x: 0, y: -88 },
  hatScale: 0.8,
  neck: { x: 0, y: -7 },
  traits: traits({ squish: 1.2 }),
  inhale: "breath",
  hobby: { name: "Bubble blower", description: "Blows soap bubbles that float up and pop." },
  lines: {
    poke: ["Hey! I'm 100% water, be gentle! 💧", "Splish!", "Drip drop!"],
    idle: ["Fun fact: I'm the most hydrated being on this desktop.", "*sloshes around*"],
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
  height: 70,
  mouth: { x: 0, y: -20 },
  belly: { x: 14, y: -14 },
  face: { eyesY: -36, eyeSpacing: 15, mouthY: -20, cheekX: 28, cheekY: -26, skin: 0xffe3ec },
  color: 0xffe3ec,
  head: { x: -6, y: -68 },
  hatScale: 1,
  neck: { x: 0, y: -7 },
  traits: traits({ squish: 1.5 }),
  inhale: "breath",
  hobby: { name: "Snack hunter", description: "Spots a snack falling from the sky and runs to eat it." },
  lines: {
    poke: ["Squish! 🍡", "I'm soft, not a stress ball!", "Hungry... always hungry."],
    idle: ["Is it snack time? It's always snack time.", "Water goes great with snacks. Just saying."],
  },
  drawBody() {
    const g = new Graphics()
      .moveTo(-48, -6)
      .bezierCurveTo(-52, -40, -30, -70, 0, -70)
      .bezierCurveTo(30, -70, 52, -40, 48, -6)
      .bezierCurveTo(46, 1, 30, 0, 0, 0)
      .bezierCurveTo(-30, 0, -46, 1, -48, -6)
      .closePath()
      .fill(this.color)
      .stroke(outline(0xd9849f))
      // A little leaf on top, like a sakura mochi.
      .moveTo(4, -70)
      .quadraticCurveTo(16, -86, 28, -78)
      .quadraticCurveTo(18, -66, 4, -70)
      .fill(0x8fd18b)
      .stroke({ width: 2, color: 0x4f9a52, join: "round" });
    return wrap(shine(g, -26, -44, 0.8));
  },
};

const cloud: Character = {
  id: "cloud",
  name: "Nimbus",
  tagline: "A tiny rain cloud. Literally made of water vapour, very judgmental.",
  height: 76,
  mouth: { x: 0, y: -22 },
  belly: { x: 16, y: -16 },
  face: { eyesY: -38, eyeSpacing: 14, mouthY: -22, cheekX: 28, cheekY: -27, skin: 0xf7fbff },
  color: 0xf7fbff,
  head: { x: 0, y: -74 },
  hatScale: 1,
  neck: { x: 0, y: -8 },
  traits: traits({ gravity: 0.55, bounce: 0.3 }),
  inhale: "vortex",
  hobby: { name: "Thunderstorm", description: "Flies up, rains a little and zaps your cursor with lightning." },
  lines: {
    poke: ["Careful, I'm full of thunder! ⚡", "Pfff, a cloud doesn't feel pokes.", "Rumble rumble..."],
    idle: ["Forecast: 100% chance of you drinking water.", "*drizzles quietly*"],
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

const boba: Character = {
  id: "boba",
  name: "Boba",
  tagline: "A bubble tea with opinions about your hydration. Straw included.",
  height: 100,
  // Boba drinks your cursor through its straw.
  mouth: { x: 12, y: -100 },
  belly: { x: 12, y: -14 },
  face: { eyesY: -48, eyeSpacing: 13, mouthY: -30, cheekX: 24, cheekY: -36, skin: 0xe9c9a5 },
  color: 0xe9c9a5,
  head: { x: -12, y: -78 },
  hatScale: 0.85,
  neck: { x: 0, y: -64 },
  traits: traits(),
  inhale: "straw",
  hobby: { name: "Pearl fountain", description: "Shoots tapioca pearls out of its straw. They bounce!" },
  lines: {
    poke: ["Don't shake me, the pearls get dizzy! 🧋", "Slurp?", "Less sugar, more water."],
    idle: ["I'm 70% tea, 30% opinions.", "*pearls rattling*"],
  },
  drawBody() {
    const g = new Graphics()
      // Straw, behind the lid.
      .roundRect(8, -100, 8, 30, 3)
      .fill(0xff8fb1)
      .stroke({ width: 2, color: 0xc9567c })
      // Cup.
      .poly([-34, -72, 34, -72, 27, 0, -27, 0])
      .fill(this.color)
      .stroke(outline(0xa77b55))
      // Lid.
      .roundRect(-38, -78, 76, 9, 4)
      .fill({ color: PALETTE.glass, alpha: 0.95 })
      .stroke({ width: 2.5, color: 0xa77b55 });
    // Tapioca pearls at the bottom.
    for (const [x, y] of [
      [-17, -7],
      [-6, -9],
      [5, -7],
      [16, -8],
      [-11, -16],
      [11, -15],
    ]) {
      g.circle(x, y, 4.5).fill(0x4a2f24);
    }
    return wrap(shine(g, -22, -42, 0.7));
  },
};

/** Draws a four-pointed sparkle, used for Lumi's crystal and hair clip. */
function sparkle(g: Graphics, x: number, y: number, r: number): Graphics {
  return g.poly([
    x,
    y - r,
    x + r * 0.3,
    y - r * 0.3,
    x + r,
    y,
    x + r * 0.3,
    y + r * 0.3,
    x,
    y + r,
    x - r * 0.3,
    y + r * 0.3,
    x - r,
    y,
    x - r * 0.3,
    y - r * 0.3,
  ]);
}

const elf: Character = {
  id: "elf",
  name: "Lumi",
  tagline: "A sleepy elf mage who has lived a thousand years. Still forgets to drink water.",
  height: 112,
  mouth: { x: 0, y: -50 },
  belly: { x: 6, y: -18 },
  face: { eyesY: -62, eyeSpacing: 14, mouthY: -50, cheekX: 21, cheekY: -54, skin: 0xfff1e6 },
  color: 0xe4def7,
  head: { x: 0, y: -96 },
  hatScale: 0.9,
  neck: { x: 0, y: -38 },
  traits: traits({ gravity: 0.9 }),
  inhale: "magic",
  hobby: { name: "Arcane blast", description: "Charges her staff and blows up a spot on your screen. Sorry." },
  lines: {
    poke: ["A thousand years old and still getting poked.", "Careful, I know fireball. ✨", "Mm? I was napping."],
    idle: ["In my time, we drank from enchanted springs.", "*yawns in ancient elvish*"],
  },
  drawBody() {
    const hair = 0xeeeaff;
    const hairShade = 0xc9c0ec;
    const hairLine = 0x8f84bd;
    const skinLine = 0xd9a58f;
    const robeLine = 0x8d97b5;
    const teal = 0x3fb6a8;
    const gold = 0xf2c14e;
    const skin = this.face.skin;
    const g = new Graphics();

    // Staff, held at her side, with a glowing water crystal.
    g.moveTo(42, -2)
      .lineTo(46, -94)
      .stroke({ width: 5, color: 0x8a5a3b, cap: "round" })
      .moveTo(42, -2)
      .lineTo(46, -94)
      .stroke({ width: 2, color: 0xb98157, cap: "round" })
      .circle(46, -106, 14)
      .fill({ color: 0x7fd4ff, alpha: 0.25 });
    sparkle(g, 46, -106, 10).fill(0xa8e6ff).stroke({ width: 2, color: 0x3a8fd0, join: "round" });
    g.moveTo(38, -96).quadraticCurveTo(46, -90, 54, -96).stroke({ width: 3, color: gold, cap: "round" });

    // Long hair flowing behind her, in a shade darker than the front.
    g.moveTo(-30, -84)
      .bezierCurveTo(-60, -70, -54, -30, -46, -4)
      .quadraticCurveTo(-38, -10, -34, -4)
      .quadraticCurveTo(-30, -30, -24, -60)
      .closePath()
      .moveTo(30, -84)
      .bezierCurveTo(60, -70, 54, -30, 46, -4)
      .quadraticCurveTo(38, -10, 34, -4)
      .quadraticCurveTo(30, -30, 24, -60)
      .closePath()
      .fill(hairShade)
      .stroke({ width: 2.5, color: hairLine, join: "round" });

    // Robe: a flared white dress with a wavy hem and gold trim.
    g.moveTo(-18, -38)
      .lineTo(18, -38)
      .bezierCurveTo(24, -24, 30, -12, 32, -2)
      .quadraticCurveTo(24, 2, 16, -2)
      .quadraticCurveTo(8, 2, 0, -2)
      .quadraticCurveTo(-8, 2, -16, -2)
      .quadraticCurveTo(-24, 2, -32, -2)
      .bezierCurveTo(-30, -12, -24, -24, -18, -38)
      .closePath()
      .fill(0xfbfbff)
      .stroke({ width: 2.5, color: robeLine, join: "round" })
      .moveTo(-29, -6)
      .quadraticCurveTo(0, -1, 29, -6)
      .stroke({ width: 2, color: gold })
      // Teal capelet over the shoulders, with a gold clasp.
      .moveTo(-22, -40)
      .quadraticCurveTo(0, -46, 22, -40)
      .quadraticCurveTo(26, -28, 16, -24)
      .quadraticCurveTo(0, -30, -16, -24)
      .quadraticCurveTo(-26, -28, -22, -40)
      .closePath()
      .fill(teal)
      .stroke({ width: 2, color: 0x23786e, join: "round" })
      .circle(0, -32, 3.5)
      .fill(gold)
      .stroke({ width: 1.5, color: 0xb4862a })
      // Hands: one resting, one on the staff.
      .circle(-14, -18, 4.5)
      .circle(41, -40, 4.5)
      .fill(skin)
      .stroke({ width: 1.5, color: skinLine });

    // Long elf ears, pointing up and out.
    g.poly([-30, -68, -66, -86, -32, -54])
      .poly([30, -68, 66, -86, 32, -54])
      .fill(skin)
      .stroke({ width: 2, color: skinLine, join: "round" })
      .moveTo(-34, -64)
      .lineTo(-56, -80)
      .moveTo(34, -64)
      .lineTo(56, -80)
      .stroke({ width: 1.5, color: 0xf2b8a6, cap: "round" })
      // Tiny gold earrings.
      .circle(-36, -54, 2.5)
      .circle(36, -54, 2.5)
      .fill(gold);

    // Big chibi head.
    g.ellipse(0, -62, 34, 30).fill(skin).stroke({ width: 2.5, color: skinLine });

    // Front hair: soft bangs plus two side locks framing the face.
    g.moveTo(-35, -60)
      .bezierCurveTo(-40, -104, 40, -104, 35, -60)
      .quadraticCurveTo(30, -72, 24, -72)
      .quadraticCurveTo(18, -82, 10, -76)
      .quadraticCurveTo(2, -86, -6, -76)
      .quadraticCurveTo(-14, -84, -20, -72)
      .quadraticCurveTo(-28, -74, -35, -60)
      .closePath()
      .moveTo(-34, -66)
      .quadraticCurveTo(-40, -46, -30, -34)
      .quadraticCurveTo(-28, -48, -26, -62)
      .closePath()
      .moveTo(34, -66)
      .quadraticCurveTo(40, -46, 30, -34)
      .quadraticCurveTo(28, -48, 26, -62)
      .closePath()
      .fill(hair)
      .stroke({ width: 2.5, color: hairLine, join: "round" })
      // A single ahoge strand, because every mage has one.
      .moveTo(2, -92)
      .quadraticCurveTo(10, -108, 0, -112)
      .stroke({ width: 2.5, color: hairLine, cap: "round" });

    // Star hair clip.
    sparkle(g, -22, -84, 6).fill(gold).stroke({ width: 1.5, color: 0xb4862a, join: "round" });

    return wrap(shine(g, -16, -76, 0.45));
  },
};

const frog: Character = {
  id: "frog",
  name: "Ribbit",
  tagline: "A frog who loves water more than anyone. And flies. Mostly flies.",
  height: 74,
  mouth: { x: 0, y: -32 },
  belly: { x: 12, y: -18 },
  face: { eyesY: -58, eyeSpacing: 17, mouthY: -32, cheekX: 28, cheekY: -38, skin: 0xffffff },
  color: 0x86d46f,
  head: { x: 0, y: -64 },
  hatScale: 0.85,
  neck: { x: 0, y: -14 },
  traits: traits({ bounce: 0.55 }),
  inhale: "tongue",
  hobby: { name: "Fly catcher", description: "Snaps flies out of the air with its tongue. Sometimes your cursor." },
  lines: {
    poke: ["Ribbit! 🐸", "Croak?", "Don't poke the frog."],
    idle: ["Frogs drink through their skin. You can't. Use a glass.", "*catches an imaginary fly*"],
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
    // Spots.
    for (const [x, y, r] of [
      [-26, -36, 4],
      [24, -40, 3],
      [30, -26, 2.5],
    ]) {
      g.circle(x, y, r).fill({ color: 0x5aa548, alpha: 0.8 });
    }
    return wrap(shine(g, -24, -40, 0.6));
  },
};

const penguin: Character = {
  id: "penguin",
  name: "Waddle",
  tagline: "A tiny penguin from the South Pole. Thinks your desk is too warm.",
  height: 92,
  mouth: { x: 0, y: -44 },
  belly: { x: 10, y: -24 },
  face: { eyesY: -63, eyeSpacing: 12, mouthY: -43, cheekX: 19, cheekY: -48, skin: 0xf7fbff },
  color: 0x3a4d78,
  head: { x: 0, y: -90 },
  hatScale: 0.85,
  neck: { x: 0, y: -36 },
  traits: traits(),
  inhale: "breath",
  hobby: { name: "Belly slide", description: "Takes a running start and slides across your screen. Weee!" },
  lines: {
    poke: ["Noot? 🐧", "Brrr, your finger is warm!", "*flaps angrily*"],
    idle: ["Is it hot in here or is it just your CPU?", "Ice water. That's the dream."],
  },
  drawBody() {
    const dark = this.color;
    const line = 0x1d2740;
    const orange = 0xffa94d;
    const orangeLine = 0xc9701c;
    const g = new Graphics()
      // Round little flippers, tucked against the body.
      .moveTo(-30, -60)
      .quadraticCurveTo(-52, -44, -44, -22)
      .quadraticCurveTo(-36, -22, -30, -34)
      .closePath()
      .moveTo(30, -60)
      .quadraticCurveTo(52, -44, 44, -22)
      .quadraticCurveTo(36, -22, 30, -34)
      .closePath()
      .fill(dark)
      .stroke({ width: 2.5, color: line, join: "round" })
      // Chubby orange feet with three toes.
      .moveTo(-24, -1)
      .quadraticCurveTo(-24, -9, -14, -9)
      .quadraticCurveTo(-4, -9, -4, -1)
      .quadraticCurveTo(-9, 2, -14, -1)
      .quadraticCurveTo(-19, 2, -24, -1)
      .closePath()
      .moveTo(24, -1)
      .quadraticCurveTo(24, -9, 14, -9)
      .quadraticCurveTo(4, -9, 4, -1)
      .quadraticCurveTo(9, 2, 14, -1)
      .quadraticCurveTo(19, 2, 24, -1)
      .closePath()
      .fill(orange)
      .stroke({ width: 2, color: orangeLine, join: "round" })
      // An egg-shaped body.
      .moveTo(0, -90)
      .bezierCurveTo(26, -90, 38, -58, 38, -36)
      .bezierCurveTo(38, -14, 22, -4, 0, -4)
      .bezierCurveTo(-22, -4, -38, -14, -38, -36)
      .bezierCurveTo(-38, -58, -26, -90, 0, -90)
      .closePath()
      .fill(dark)
      .stroke(outline(line))
      // A heart-shaped white face that flows into the belly.
      .moveTo(0, -72)
      .bezierCurveTo(-6, -82, -28, -82, -28, -62)
      .bezierCurveTo(-28, -50, -30, -32, -24, -20)
      .bezierCurveTo(-18, -8, 18, -8, 24, -20)
      .bezierCurveTo(30, -32, 28, -50, 28, -62)
      .bezierCurveTo(28, -82, 6, -82, 0, -72)
      .closePath()
      .fill(0xf7fbff)
      // A little tuft on top.
      .moveTo(-3, -89)
      .quadraticCurveTo(-4, -99, 4, -100)
      .moveTo(2, -89)
      .quadraticCurveTo(4, -96, 10, -95)
      .stroke({ width: 2.5, color: line, cap: "round" })
      // A small rounded beak.
      .moveTo(-6, -53)
      .quadraticCurveTo(0, -57, 6, -53)
      .quadraticCurveTo(0, -46, -6, -53)
      .closePath()
      .fill(orange)
      .stroke({ width: 1.5, color: orangeLine, join: "round" })
      .ellipse(-1.5, -53.5, 1.8, 0.9)
      .fill({ color: 0xffffff, alpha: 0.7 });
    return wrap(shine(g, -22, -70, 0.45));
  },
};

const slime: Character = {
  id: "slime",
  name: "Gloop",
  tagline: "A wobbly slime. Splats when thrown, sticks to walls, regrets nothing.",
  height: 64,
  mouth: { x: 0, y: -18 },
  belly: { x: 12, y: -14 },
  face: { eyesY: -32, eyeSpacing: 15, mouthY: -18, cheekX: 27, cheekY: -22, skin: 0x8ef0a8 },
  color: 0x8ef0a8,
  head: { x: 0, y: -62 },
  hatScale: 1,
  neck: { x: 0, y: -6 },
  traits: traits({ squish: 2, bounce: 0.55, goo: 0x8ef0a8 }),
  inhale: "goo",
  hobby: { name: "Mitosis", description: "Splits into tiny slimes that bounce around, then merges back." },
  lines: {
    poke: ["*squelch*", "Hey, you'll get goo on your finger!", "Bloop! 🟢"],
    idle: ["I'm 98% water. The other 2% is attitude.", "*jiggles*"],
  },
  drawBody() {
    const line = 0x3fae6a;
    const g = new Graphics()
      .moveTo(-48, -2)
      .bezierCurveTo(-52, -42, -28, -64, 0, -64)
      .bezierCurveTo(28, -64, 52, -42, 48, -2)
      // A wobbly bottom with little drips.
      .quadraticCurveTo(40, 3, 32, 0)
      .quadraticCurveTo(26, 6, 20, 0)
      .quadraticCurveTo(0, 3, -16, 0)
      .quadraticCurveTo(-24, 7, -30, 0)
      .quadraticCurveTo(-40, 3, -48, -2)
      .closePath()
      .fill({ color: this.color, alpha: 0.92 })
      .stroke(outline(line));
    // Bubbles floating inside.
    for (const [x, y, r] of [
      [-28, -14, 3],
      [24, -40, 2.5],
      [30, -14, 4],
      [-14, -48, 2],
    ]) {
      g.circle(x, y, r).fill({ color: 0xffffff, alpha: 0.35 }).stroke({ width: 1, color: line, alpha: 0.5 });
    }
    return wrap(shine(g, -26, -38, 0.8));
  },
};

const ghost: Character = {
  id: "ghost",
  name: "Wisp",
  tagline: "A friendly ghost. Floats around, can't be grabbed, loves a good BOO.",
  height: 92,
  mouth: { x: 0, y: -42 },
  belly: { x: 10, y: -24 },
  face: { eyesY: -58, eyeSpacing: 12, mouthY: -42, cheekX: 22, cheekY: -48, skin: 0xf4f1ff },
  color: 0xf4f1ff,
  head: { x: 0, y: -88 },
  hatScale: 0.9,
  neck: { x: 0, y: -30 },
  traits: traits({ grabbable: false, hover: 26, gravity: 0.25, bounce: 0.2 }),
  inhale: "spectral",
  hobby: { name: "Haunting", description: "Vanishes, then pops up next to your cursor. BOO!" },
  lines: {
    poke: ["Your finger went right through me! 👻", "Ooooh~", "Boo? Boo."],
    idle: ["Ghosts don't need water. You do. Life is unfair.", "*floats ominously*"],
  },
  drawBody() {
    const line = 0xa99be0;
    const g = new Graphics()
      .moveTo(-34, -6)
      .lineTo(-34, -56)
      .bezierCurveTo(-34, -100, 34, -100, 34, -56)
      .lineTo(34, -6)
      // Wavy tail.
      .quadraticCurveTo(28, 4, 22, -4)
      .quadraticCurveTo(16, 6, 10, -4)
      .quadraticCurveTo(4, 6, -2, -4)
      .quadraticCurveTo(-8, 6, -14, -4)
      .quadraticCurveTo(-20, 6, -26, -4)
      .quadraticCurveTo(-30, 2, -34, -6)
      .closePath()
      .fill({ color: this.color, alpha: 0.88 })
      .stroke(outline(line))
      // Little arms.
      .ellipse(-38, -40, 8, 5)
      .ellipse(38, -40, 8, 5)
      .fill({ color: this.color, alpha: 0.88 })
      .stroke({ width: 2, color: line });
    return wrap(shine(g, -18, -70, 0.6));
  },
};

const rock: Character = {
  id: "rock",
  name: "Pebble",
  tagline: "A rock. It doesn't walk. It doesn't do much. It believes in you.",
  height: 52,
  mouth: { x: 0, y: -16 },
  belly: { x: 12, y: -12 },
  face: { eyesY: -29, eyeSpacing: 12, mouthY: -16, cheekX: 22, cheekY: -21, skin: 0xa3a8b0 },
  color: 0xa3a8b0,
  head: { x: -4, y: -50 },
  hatScale: 0.85,
  neck: { x: 0, y: -6 },
  traits: traits({ walks: false, gravity: 1.7, bounce: 0.08, squish: 0.15 }),
  inhale: "gravity",
  hobby: { name: "Meditation", description: "Sits perfectly still. Like a rock. Because it is one." },
  lines: {
    poke: ["...", "I am a rock.", "*rock noises*", "You poked a rock. Proud of yourself?"],
    idle: ["...", "Still here. Still a rock.", "Rocks don't need water. Rocks are wise. Drink anyway."],
  },
  drawBody() {
    const line = 0x5d636b;
    const g = new Graphics()
      .moveTo(-40, -2)
      .bezierCurveTo(-46, -24, -34, -48, -8, -52)
      .bezierCurveTo(20, -55, 42, -40, 44, -18)
      .bezierCurveTo(46, -6, 40, 0, 26, 0)
      .lineTo(-30, 0)
      .bezierCurveTo(-36, 0, -40, -1, -40, -2)
      .closePath()
      .fill(this.color)
      .stroke(outline(line))
      // A crack and a bit of moss.
      .moveTo(28, -44)
      .lineTo(24, -36)
      .lineTo(30, -30)
      .stroke({ width: 1.8, color: line, cap: "round", join: "round" })
      .ellipse(-26, -44, 9, 4)
      .fill(0x7fb46a);
    for (const [x, y] of [
      [-30, -14],
      [34, -12],
      [10, -44],
      [-12, -8],
    ]) {
      g.circle(x, y, 1.6).fill({ color: line, alpha: 0.6 });
    }
    return wrap(shine(g, -22, -30, 0.5));
  },
};

export const CHARACTERS: readonly Character[] = [droplet, mochi, cloud, boba, elf, frog, penguin, slime, ghost, rock];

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
