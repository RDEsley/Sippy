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
  /** Stops itself in mid-air before hitting a wall or the floor (with magic). */
  levitates?: boolean;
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
  height: 72,
  mouth: { x: 0, y: -22 },
  belly: { x: 14, y: -14 },
  face: { eyesY: -38, eyeSpacing: 16, mouthY: -24, cheekX: 29, cheekY: -28, skin: 0xfff3f5 },
  color: 0xffdfe7,
  head: { x: -8, y: -70 },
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
  traits: traits({ gravity: 0.9, levitates: true }),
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
  face: { eyesY: -61, eyeSpacing: 11, mouthY: -45, cheekX: 20, cheekY: -51, skin: 0xf7fbff },
  color: 0x34456e,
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
      .stroke({ width: 2.5, color: line, cap: "round" })
      // A small rounded beak between the eyes.
      .moveTo(-6, -54)
      .quadraticCurveTo(0, -58, 6, -54)
      .quadraticCurveTo(0, -47, -6, -54)
      .closePath()
      .fill(orange)
      .stroke({ width: 1.5, color: orangeLine, join: "round" })
      .ellipse(-1.5, -54.5, 1.8, 0.9)
      .fill({ color: 0xffffff, alpha: 0.7 });
    return wrap(shine(g, -24, -70, 0.45));
  },
};

/** Draws a little flame, for Kaboo's wand and hat band. */
function flame(g: Graphics, x: number, y: number, size: number): Graphics {
  return g
    .moveTo(x, y - size)
    .bezierCurveTo(x + size * 0.9, y - size * 0.3, x + size * 0.7, y + size * 0.6, x, y + size * 0.6)
    .bezierCurveTo(x - size * 0.7, y + size * 0.6, x - size * 0.9, y - size * 0.2, x - size * 0.2, y - size * 0.5)
    .quadraticCurveTo(x - size * 0.05, y - size * 0.1, x, y - size)
    .closePath();
}

const mage: Character = {
  id: "mage",
  name: "Kaboo",
  tagline: "A tiny fire witch in training. Her spells are 10% skill, 90% boom.",
  height: 128,
  mouth: { x: 0, y: -44 },
  belly: { x: 6, y: -18 },
  face: { eyesY: -56, eyeSpacing: 12, mouthY: -45, cheekX: 19, cheekY: -49, skin: 0xffeadb },
  color: 0xff8a4c,
  head: { x: 4, y: -128 },
  hatScale: 0.6,
  neck: { x: 0, y: -33 },
  traits: traits({ gravity: 0.95 }),
  inhale: "magic",
  hobby: { name: "Practice spell", description: "Tries a small spell. It goes off. Mostly where she aimed." },
  lines: {
    poke: ["Careful! I'm full of fire! 🔥", "Hey! I'm concentrating!", "Do you want to see a BIG spell?"],
    idle: ["Fire magic is thirsty work. Drink up!", "*practises wand twirls*", "One day I'll blow up a mountain."],
  },
  drawBody() {
    const skin = this.face.skin;
    const skinLine = 0xd9a58f;
    const hair = 0x3a8f93;
    const hairLine = 0x23605f;
    const poncho = this.color;
    const ponchoLine = 0xc8521f;
    const hat = 0x5b3f8c;
    const hatLine = 0x35245a;
    const gold = 0xffd166;
    const g = new Graphics();

    // Little boots.
    g.ellipse(-10, -3, 9, 5).ellipse(10, -3, 9, 5).fill(0x5a3a2e).stroke({ width: 2, color: 0x3a241c });

    // Wand, held up at her side, with an ember for a tip.
    g.moveTo(26, -34)
      .lineTo(34, -84)
      .stroke({ width: 5, color: 0x6b4226, cap: "round" })
      .moveTo(26, -34)
      .lineTo(34, -84)
      .stroke({ width: 2, color: 0xa46a3f, cap: "round" })
      .circle(34, -92, 11)
      .fill({ color: 0xffb347, alpha: 0.25 });
    flame(g, 34, -92, 9).fill(0xffb347).stroke({ width: 2, color: 0xd9631e, join: "round" });
    flame(g, 34, -90, 4.5).fill(0xfff3c4);

    // Hair behind the head: a short bob.
    g.moveTo(-31, -58)
      .bezierCurveTo(-36, -38, -30, -30, -22, -30)
      .lineTo(22, -30)
      .bezierCurveTo(30, -30, 36, -38, 31, -58)
      .closePath()
      .fill(hair)
      .stroke({ width: 2.5, color: hairLine, join: "round" });

    // A poncho with a flame pattern along the hem.
    g.moveTo(-14, -36)
      .lineTo(14, -36)
      .bezierCurveTo(26, -26, 32, -14, 33, -4)
      .lineTo(-33, -4)
      .bezierCurveTo(-32, -14, -26, -26, -14, -36)
      .closePath()
      .fill(poncho)
      .stroke({ width: 2.5, color: ponchoLine, join: "round" });
    for (const x of [-22, -8, 8, 22]) flame(g, x, -9, 5).fill(gold);
    g.circle(0, -30, 3.5).fill(gold).stroke({ width: 1.5, color: 0xb4862a });
    // Hands: one free, one on the wand.
    g.circle(-20, -22, 4.5).circle(27, -38, 4.5).fill(skin).stroke({ width: 1.5, color: skinLine });

    // Big chibi head, then the fringe.
    g.ellipse(0, -56, 29, 26).fill(skin).stroke({ width: 2.5, color: skinLine });
    g.moveTo(-30, -56)
      .bezierCurveTo(-32, -84, 32, -84, 30, -56)
      .lineTo(24, -62)
      .lineTo(17, -57)
      .lineTo(10, -64)
      .lineTo(2, -58)
      .lineTo(-6, -64)
      .lineTo(-14, -58)
      .lineTo(-21, -63)
      .closePath()
      .fill(hair)
      .stroke({ width: 2.5, color: hairLine, join: "round" });

    // A wide, floppy witch hat with a bent tip.
    g.moveTo(-20, -78)
      .bezierCurveTo(-16, -98, -4, -116, 10, -124)
      .quadraticCurveTo(24, -128, 26, -116)
      .quadraticCurveTo(16, -118, 12, -110)
      .bezierCurveTo(14, -100, 18, -88, 20, -78)
      .closePath()
      .fill(hat)
      .stroke({ width: 2.5, color: hatLine, join: "round" })
      .ellipse(0, -78, 44, 9)
      .fill(hat)
      .stroke({ width: 2.5, color: hatLine })
      // Ember-orange band.
      .moveTo(-19, -84)
      .quadraticCurveTo(0, -80, 19, -84)
      .lineTo(20, -79)
      .quadraticCurveTo(0, -75, -20, -79)
      .closePath()
      .fill(0xff8a4c)
      .stroke({ width: 1.5, color: ponchoLine, join: "round" });
    flame(g, 0, -82, 4).fill(gold);
    // Safety goggles on the brim. Explosions are serious business.
    g.moveTo(-26, -86)
      .lineTo(26, -86)
      .stroke({ width: 3, color: 0x6b4226 })
      .circle(-11, -87, 6.5)
      .circle(11, -87, 6.5)
      .fill(0xbfe9ff)
      .stroke({ width: 2.5, color: 0x6b4226 })
      .circle(-13, -89, 1.8)
      .circle(9, -89, 1.8)
      .fill({ color: 0xffffff, alpha: 0.9 });

    return wrap(shine(g, -16, -66, 0.4));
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
  height: 94,
  mouth: { x: 0, y: -44 },
  belly: { x: 10, y: -26 },
  face: { eyesY: -60, eyeSpacing: 13, mouthY: -45, cheekX: 22, cheekY: -50, skin: 0xf6f3ff },
  color: 0xeee9ff,
  head: { x: 0, y: -90 },
  hatScale: 0.9,
  neck: { x: 0, y: -32 },
  traits: traits({ grabbable: false, hover: 26, gravity: 0.25, bounce: 0.2 }),
  inhale: "spectral",
  hobby: { name: "Haunting", description: "Vanishes, then pops up next to your cursor. BOO!" },
  lines: {
    poke: ["Your finger went right through me! 👻", "Ooooh~", "Boo? Boo."],
    idle: ["Ghosts don't need water. You do. Life is unfair.", "*floats ominously*"],
  },
  drawBody() {
    const line = 0x9d8fe0;
    const fill = 0xf6f3ff;
    const g = new Graphics()
      // A soft glow around it.
      .ellipse(0, -50, 52, 54)
      .fill({ color: 0xcfc4ff, alpha: 0.22 })
      // Little arms, raised like it's about to say boo.
      .moveTo(-28, -50)
      .quadraticCurveTo(-48, -60, -47, -46)
      .quadraticCurveTo(-44, -36, -29, -38)
      .closePath()
      .moveTo(28, -50)
      .quadraticCurveTo(48, -62, 48, -48)
      .quadraticCurveTo(46, -38, 29, -40)
      .closePath()
      .fill({ color: fill, alpha: 0.92 })
      .stroke({ width: 2.5, color: line, join: "round" })
      // Round head flowing into a sheet that flares at the bottom, with a
      // wavy hem and a little flick of a tail.
      .moveTo(-33, -58)
      .bezierCurveTo(-33, -102, 33, -102, 33, -58)
      .bezierCurveTo(33, -36, 36, -18, 40, -6)
      .quadraticCurveTo(32, 2, 26, -4)
      .quadraticCurveTo(18, 6, 10, -3)
      .quadraticCurveTo(2, 6, -6, -3)
      .quadraticCurveTo(-14, 6, -22, -3)
      .quadraticCurveTo(-30, 4, -38, -6)
      .bezierCurveTo(-34, -18, -33, -36, -33, -58)
      .closePath()
      .fill({ color: fill, alpha: 0.92 })
      .stroke(outline(line))
      // A lighter middle, so it looks a bit see-through.
      .ellipse(0, -44, 19, 24)
      .fill({ color: 0xffffff, alpha: 0.45 });
    // Floating wisps.
    for (const [x, y, r] of [
      [44, -12, 3],
      [50, -22, 2],
      [-46, -14, 2.4],
    ]) {
      g.circle(x, y, r).fill({ color: fill, alpha: 0.8 }).stroke({ width: 1.2, color: line, alpha: 0.7 });
    }
    return wrap(shine(g, -18, -72, 0.6));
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

export const CHARACTERS: readonly Character[] = [
  droplet,
  mochi,
  cloud,
  boba,
  elf,
  mage,
  frog,
  penguin,
  slime,
  ghost,
  rock,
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
