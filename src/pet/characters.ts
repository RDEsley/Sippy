import { Container, Graphics, FillGradient } from "pixi.js";

import type { Point } from "../shared/bridge";
import { L } from "../shared/i18n";
import type { FaceLayout } from "./Face";
import { FoxBody, MAX_TAILS, tailsAt } from "./foxBody";
import { drawKaboo, WAND as KABOO_WAND } from "./kabooBody";
import { drawLumi, WAND as LUMI_WAND } from "./lumiBody";
import { PALETTE } from "./palette";
import { PersonBody, SKIN } from "./personBody";
import { drawSeal, SoulBody } from "./soulBody";
import { FLUFF, SpiderBody, type BodyMotion } from "./spiderBody";
import { GRANITE } from "./stones";
import { SwayBody } from "./swayBody";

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
  /** How it changes as its own level goes up, for pets that do (the user can turn it off). */
  growth?: {
    /** Shows the body as it is at `level` (0: as it started). */
    apply(body: Container, level: number, instantly: boolean): void;
    /** How far it reaches to each side at `level`, so a preview can fit it. */
    reach(level: number): number;
    /** What it says when going from one level to another changes it. */
    line(before: number, after: number): string | null;
  };
  /** What changes about it in its other shape, for a pet that turns into something else now and then. */
  form?: Partial<Omit<Character, "id" | "form">>;
  /** Walks like this other pet, instead of its own way (see gaits.ts). */
  gait?: string;
  /** The hat it came with, worn until the user picks another. */
  ownHat?(): Graphics;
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

/** For the two mages. Wearing one of the user's pictures, they have nothing to sway. */
const sway = (body: Container, motion: BodyMotion): void => {
  if (body instanceof SwayBody) body.animate(motion);
};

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
      "I've been rain, sea, cloud and a tear. I never disappeared. I only changed address.",
      "*sloshes around*",
      "I was a cloud once. Long story.",
      "The water on Earth is older than the dinosaurs. A drop like me may have rolled down a T. rex's nose. Family honour. 💧",
      "A single drop looks like nothing. The ocean is made of nothing else.",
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
      "Mochi is made by pounding rice again and again. That's how it gets soft. Hard days don't have to make you hard. 🍡",
      "Did you bring snacks? No? Then why are you here?",
    ],
    idle: [
      "Is it snack time? It's always snack time.",
      "Mochi takes a lot of pounding to become this soft. Think about that before calling gentle people weak.",
      "*dreams of strawberry filling*",
      "Being round is a full-time job.",
      "In Japan, making mochi takes two: one hits, the other turns the dough in between. It's all trust and good timing.",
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
      "Every cloud is a different shape every minute, and nobody asks it to make up its mind. You can change too.",
      "*drizzles quietly*",
      "Feeling a little cloudy today. Normal for me.",
      "Above every storm the sky is blue. I've been up there. I promise.",
      "Without a cloud, the sunset is just the sun leaving. I'm the one who brings the colours.",
      "Forecast for today: scattered worries in the morning, clearing up by the evening.",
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
  height: 116,
  mouth: { x: 0, y: -61 },
  belly: { x: 0, y: -32 },
  face: {
    eyesY: -74.5,
    eyeSpacing: 12.3,
    eyeScale: 1.03,
    mouthY: -61,
    mouthScale: 0.52,
    cheekX: 16,
    cheekY: -65.5,
    cheekScale: 0.58,
    skin: 0xfdebe3,
    iris: 0x4a9c90,
    delicate: true,
  },
  color: 0xe9ecf5,
  head: { x: 0, y: -107.5 },
  hatScale: 0.85,
  neck: { x: 0, y: -51 },
  wand: LUMI_WAND,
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
      "A human's day is so short. Perhaps that's why you notice sunsets better than elves do.",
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
    return drawLumi(this.face.skin);
  },
  animate: sway,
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
      "I started out as a tadpole: no legs, no plan. Look at me now. Don't judge your beginning. 🐸",
      "*catches an imaginary fly*",
      "This desk needs a pond.",
      "To jump far, a frog first has to crouch. If life pushed you down a little, maybe it's preparation.",
      "I could sit on a lily pad all day. Or on your taskbar.",
      "I'm not lazy. I'm conserving moisture.",
      "Some frogs freeze solid in winter: the heart stops. In spring they thaw and hop away. Me, I complain at 20 degrees.",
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
      "In the cold, emperor penguins huddle and take turns in the middle. Nobody stays on the edge forever.",
      "Slide break? Slide break.",
      "On land I'm clumsy. In the sea I fly. Sometimes the problem isn't you, it's the place.",
      "*waddles on the spot*",
      "I find my family by voice, among thousands of identical penguins. We always recognise who matters.",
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
  height: 149,
  mouth: { x: 0, y: -61 },
  belly: { x: 0, y: -32 },
  face: {
    eyesY: -74.5,
    eyeSpacing: 11.6,
    mouthY: -61,
    mouthScale: 0.52,
    cheekX: 15.2,
    cheekY: -65.5,
    cheekScale: 0.58,
    skin: 0xffefe4,
    iris: 0xc4152f,
    delicate: true,
    brow: { fill: 0x9a7d92, line: 0x1d151d },
  },
  color: 0xc8283c,
  head: { x: 23, y: -147 }, // The tip of her hat curls to this side.
  hatScale: 0.6,
  neck: { x: 0, y: -51 },
  wand: KABOO_WAND,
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
      "Everyone laughs at whoever knows only one thing. Until that one thing goes BOOM.",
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
    return drawKaboo(this.face.skin);
  },
  animate: sway,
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
      "I take the shape of any place I'm in, and I'm still me. Adapting isn't the same as disappearing.",
      "*jiggles*",
      "I absorb things. Crumbs, dust, other people's moods. I'm learning to filter the last one.",
      "In every adventure I'm the first monster everybody beats. Somebody has to teach heroes how to begin.",
      "I'm feeling... bouncy.",
      "I found a paperclip inside me. Not sure since when.",
      "Hugs from me are sticky but sincere.",
    ],
  },
  form: {
    height: 109,
    crown: 118,
    mouth: { x: 0, y: -53 },
    belly: { x: 0, y: -26 },
    face: {
      eyesY: -66,
      eyeSpacing: 13,
      eyeScale: 1.08,
      mouthY: -53,
      mouthScale: 0.8,
      cheekX: 17.5,
      cheekY: -56.5,
      cheekScale: 0.72,
      skin: SKIN,
      iris: 0xe0a52c,
    },
    head: { x: 0, y: -103 },
    hatScale: 0.95,
    neck: { x: 0, y: -41 },
    traits: traits(),
    gait: "mage",
    lines: {
      poke: [
        "Careful, I only look solid.",
        "Hey! These clothes are new.",
        "So this is what being poked feels like with skin.",
        "I have hands now. I could poke you back. 💧",
      ],
      idle: [
        "People have so many bones. How do you ever relax?",
        "I practised walking for a week. Still easier to roll.",
        "The little one in my hand? That's me too. Long story.",
        "My hair drips a bit. Please don't tell anyone.",
        "Changing shape is easy. Remembering to come back as yourself is the hard part.",
      ],
    },
    drawBody: () => new PersonBody(),
    animate: (body, motion) => {
      if (body instanceof PersonBody) body.animate(motion);
    },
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
    "A mischievous ghost boy still in his old school uniform. Leave it up in the air and it stays there, haunting nicely.",
  height: 118,
  crown: 126,
  mouth: { x: 0, y: -58 },
  belly: { x: 0, y: -34 },
  face: {
    eyesY: -70,
    eyeSpacing: 11.8,
    mouthY: -57.5,
    cheekX: 15.5,
    cheekY: -61.5,
    skin: 0xffe2c6,
    iris: 0x8a4fd0,
    mouthScale: 0.62,
    plainLashes: true,
    eyeScale: 1.18,
    cheekScale: 0.65,
  },
  color: 0x4fc4c0,
  head: { x: 0, y: -107 },
  hatScale: 0.9,
  neck: { x: 0, y: -46 },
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
      "People are afraid of ghosts, and ghosts just wanted someone to say good evening. Ask before you run.",
      "*floats ominously*",
      "I haunt this desktop. Nicely.",
      "Fun fact: ghosts love tea. Very spooky tea.",
      "Did you hear that? ...it was me. I'm practising being mysterious. How did I do?",
      "I haunt this desktop because the rent is free.",
      "They say I show up if you knock three times. True. I also show up if you don't.",
      "Every school has seven mysteries. The eighth is where all the missing pens go.",
      "I'd grant you a wish for a donut. 🍩 Two donuts and I'll do it properly.",
      "This seal on my cheek? It was supposed to hold me back. Cute, isn't it?",
      "The moon looks close tonight. I'd like to go there one day. 🌙",
      "I carry a lantern not because I'm afraid of the dark, but so others know someone's awake. 🏮",
    ],
  },
  drawBody() {
    const ink = 0x17161f;
    const cloth = 0x32333f;
    const clothLight = 0x4a4c5c;
    const clothShade = 0x23232d;
    const fold = 0x5d6074;
    const red = 0xc4283c;
    const gold = 0xf2c14e;
    const white = 0xf6f8ff;
    const hairInk = 0x35201a;
    const skin = this.face.skin;
    const skinLine = 0x94604a;
    const skinShade = 0xeebd9c;
    const thin = (color: number, width = 1.8) => ({ width, color, join: "round", cap: "round" }) as const;
    const fade = (...stops: [number, number][]): FillGradient =>
      new FillGradient({
        type: "linear",
        start: { x: 0, y: 0 },
        end: { x: 0, y: 1 },
        colorStops: stops.map(([offset, color]) => ({ offset, color })),
        textureSpace: "local",
      });
    const hair = fade([0, 0x91603f], [0.6, 0x74472d], [1, 0xa8754c]);
    const back = new Graphics();
    const g = new Graphics();
    const h = new Graphics();

    // Short, messy hair behind the head.
    back
      .poly([
        -4, -112, -13, -107, -24, -108, -25, -101, -35, -97, -31, -90, -39, -82, -32, -78, -37, -67, -29, -66, -30, -56,
        -18, -58, 18, -58, 29, -55, 29, -65, 38, -68, 32, -77, 39, -84, 32, -90, 34, -99, 25, -101, 21, -109, 11, -107,
      ])
      .fill(fade([0, 0x5f3925], [1, 0x4d2c1d]))
      .stroke(thin(hairInk, 2.2));

    // Ghosts never quite reach the ground: soft mist drifts behind its ankles.
    for (const [x, y, rx, ry] of [
      [0, -5, 25, 7],
      [-14, -9, 10, 6],
      [10, -10, 12, 7],
    ])
      back.ellipse(x, y, rx, ry).fill({ color: 0x8fe9df, alpha: 0.35 });

    // Dark trousers and polished shoes. Each leg hangs from its knee, under the hem, so it can bend.
    const legs = [-1, 1].map((side) => {
      const leg = new Graphics()
        .ellipse(side * 1.2, 12, 6.8, 3.6)
        .fill(0x3b2620)
        .stroke(thin(ink, 1.6))
        .poly([-5.6, -8, 5.6, -8, 5, 10.5, -5, 10.5])
        .fill(fade([0, clothShade], [1, cloth]))
        .stroke(thin(ink))
        .moveTo(side * 0.8, 1)
        .lineTo(side * 0.8, 8)
        .stroke(thin(fold, 1));
      leg.position.set(side * 6.8, -15);
      return leg;
    });

    // The left arm hangs from the shoulder, so it can swing; the right one holds the lantern out.
    const arm = new Graphics()
      .circle(0, 26.5, 4.3)
      .fill(skin)
      .stroke(thin(skinLine, 1.5))
      .moveTo(2, 25)
      .quadraticCurveTo(3.6, 27, 2.4, 29)
      .stroke(thin(skinLine, 1.3))
      .poly([-6.3, 19, 6.3, 19, 5.8, 23, -5.8, 23])
      .fill(white)
      .stroke(thin(ink, 1.6))
      .poly([-3.5, -3, 4, -3, 6, 19.5, -6, 19.5])
      .fill(clothShade)
      .stroke(thin(ink));
    arm.position.set(-14, -45.5);
    g.circle(34.4, -34.2, 4.4)
      .fill(skin)
      .stroke(thin(skinLine, 1.5))
      .poly([27.5, -42.5, 33.5, -39, 30, -28.5, 23.5, -31])
      .fill(white)
      .stroke(thin(ink, 1.6))
      .poly([11, -49, 21, -46, 30.5, -40.5, 26.5, -28.5, 18, -31, 12, -36])
      .fill(fade([0, clothLight], [1, cloth]))
      .stroke(thin(ink));

    // The uniform jacket: buttoned up to a stand collar, flaring a little at the hem.
    const jacket = (): Graphics =>
      g
        .moveTo(-10, -51)
        .quadraticCurveTo(-16, -49, -16, -40)
        .quadraticCurveTo(-16, -28, -20, -16)
        .quadraticCurveTo(-10, -13, 0, -13)
        .quadraticCurveTo(10, -13, 20, -16)
        .quadraticCurveTo(16, -28, 16, -40)
        .quadraticCurveTo(16, -49, 10, -51)
        .closePath();
    jacket().fill(fade([0, clothLight], [0.45, cloth], [1, clothShade]));
    // Red trim along the hem, going up around the front opening.
    g.moveTo(-18, -17.8)
      .quadraticCurveTo(-11, -15.4, -5, -15.2)
      .lineTo(-5, -25)
      .lineTo(5, -25)
      .lineTo(5, -15.2)
      .quadraticCurveTo(11, -15.4, 18, -17.8)
      .stroke({ width: 2.8, color: red, join: "miter", cap: "butt" })
      .poly([-3.4, -23.4, 3.4, -23.4, 3.4, -12.6, -3.4, -12.6])
      .fill(clothShade)
      // Folds at the waist and the front seam.
      .moveTo(-13, -37)
      .quadraticCurveTo(-11, -32, -12.5, -27)
      .moveTo(13, -37)
      .quadraticCurveTo(11, -32, 12.5, -27)
      .moveTo(2.8, -40)
      .lineTo(2.8, -26.5)
      .stroke(thin(fold, 1.1));
    jacket().stroke(thin(ink));
    for (const y of [-37.6, -32.8, -28])
      g.circle(0, y, 1.9)
        .fill(gold)
        .stroke(thin(0x7a5418, 1))
        .circle(-0.5, y - 0.6, 0.6)
        .fill(0xfff3c4);
    // White lining peeking over the stand collar.
    g.poly([-10, -52, 10, -52, 10, -47, 0, -43.6, -10, -47])
      .fill(white)
      .stroke(thin(ink, 1.4))
      .poly([-11.5, -48.6, 0, -45.4, 11.5, -48.6, 10.5, -44, 0, -40.6, -10.5, -44])
      .fill(cloth)
      .stroke(thin(ink, 1.5));

    // Its paper lantern, with a ghost flame inside. It swings from the hand.
    const lantern = new Graphics()
      .circle(5, 17, 18)
      .fill({ color: 0x7cecdc, alpha: 0.22 })
      .moveTo(-1, -1)
      .lineTo(5, 5)
      .stroke(thin(ink, 1.6))
      .ellipse(5, 17, 9, 10.5)
      .fill(fade([0, 0xfff8e2], [1, 0xffdf9c]))
      .stroke(thin(0x8a5a2a, 1.6))
      .moveTo(-3, 13)
      .quadraticCurveTo(5, 15.5, 13, 13)
      .moveTo(-3, 21)
      .quadraticCurveTo(5, 23.5, 13, 21)
      .stroke({ width: 1, color: 0x8a5a2a, alpha: 0.35 })
      .moveTo(5, 10)
      .bezierCurveTo(12, 18, 9, 23, 5, 23)
      .bezierCurveTo(1, 23, -2, 18, 5, 10)
      .fill(0x3fcfc0)
      .circle(5, 20, 1.8)
      .fill(0xffffff)
      .roundRect(0, 5, 10, 3, 1.4)
      .roundRect(0, 25.5, 10, 3, 1.4)
      .fill(red)
      .stroke(thin(ink, 1.3));
    lantern.position.set(34, -33);

    // Ears and face, with a boyish chin.
    for (const side of [-1, 1])
      g.ellipse(side * 28, -69, 4, 5.5)
        .fill(skin)
        .stroke(thin(skinLine, 1.6));
    g.moveTo(-28, -80)
      .bezierCurveTo(-29, -62, -17, -50, 0, -48.5)
      .bezierCurveTo(17, -50, 29, -62, 28, -80)
      .bezierCurveTo(26, -104, -26, -104, -28, -80)
      .closePath()
      .fill(skin)
      .stroke(thin(skinLine));
    // Shadow of the fringe.
    g.poly([-27, -90, 27, -90, 26, -79, 14, -83, 4, -76, -8, -82, -20, -75, -27, -78]).fill({
      color: skinShade,
      alpha: 0.75,
    });

    // The fringe: chunky locks swept to one side, over a round crown.
    const fringe = (): Graphics =>
      h
        .moveTo(-30, -70)
        .bezierCurveTo(-36, -96, -20, -110, 1, -110)
        .bezierCurveTo(22, -110, 36, -95, 30, -70)
        .quadraticCurveTo(26, -76, 25, -84)
        .quadraticCurveTo(21, -78, 15, -76)
        .quadraticCurveTo(17, -83, 14, -89)
        .quadraticCurveTo(9, -79, -2, -74)
        .quadraticCurveTo(2, -82, 0, -88)
        .quadraticCurveTo(-7, -79, -17, -76)
        .quadraticCurveTo(-14, -82, -15, -87)
        .quadraticCurveTo(-23, -80, -30, -70)
        .closePath();
    fringe().fill(hair);
    h.moveTo(-26, -92)
      .quadraticCurveTo(-14, -104, 4, -103)
      .quadraticCurveTo(16, -102, 23, -95)
      .lineTo(17, -96)
      .lineTo(13, -92.5)
      .lineTo(8, -97)
      .lineTo(1, -93.5)
      .lineTo(-4, -97)
      .lineTo(-13, -91.5)
      .lineTo(-16, -94)
      .closePath()
      .fill({ color: 0xe0b083, alpha: 0.75 });
    fringe().stroke(thin(hairInk, 2.1));
    // Two locks that never stay down.
    h.moveTo(-3, -108)
      .quadraticCurveTo(-3, -116, 7, -119)
      .quadraticCurveTo(4, -114, 6, -111)
      .quadraticCurveTo(10, -115, 16, -114)
      .quadraticCurveTo(11, -111, 10, -107)
      .fill(0x91603f)
      .stroke(thin(hairInk, 2));

    return new SoulBody({ back, legs, arm, front: wrap(g, h), lantern, seal: drawSeal() });
  },
  animate: (body, motion) => {
    if (body instanceof SoulBody) body.animate(motion);
  },
  ownHat() {
    const ink = 0x17161f;
    const thin = (color: number, width = 1.8) => ({ width, color, join: "round", cap: "round" }) as const;
    const g = new Graphics();
    // The school cap: a soft crown over a tall, straight band.
    g.moveTo(-28, -98)
      .bezierCurveTo(-42, -103, -39, -115, -26, -119)
      .quadraticCurveTo(0, -126, 26, -119)
      .bezierCurveTo(39, -115, 42, -103, 28, -98)
      .quadraticCurveTo(0, -105, -28, -98)
      .closePath()
      .fill(0x32333f)
      .stroke(thin(ink, 2.1))
      .moveTo(-29, -112)
      .quadraticCurveTo(-16, -119, 0, -119.5)
      .stroke(thin(0x5d6074, 1.6))
      .poly([-29, -101, -14, -104.4, 0, -105.4, 14, -104.4, 29, -101, 28.5, -91, 14, -94, 0, -95, -14, -94, -28.5, -91])
      .fill(0x23232d)
      .stroke(thin(ink, 2));
    // A squared peak, edged in white along the sides and the front.
    const peak = (): Graphics =>
      g
        .moveTo(-26.5, -93.5)
        .quadraticCurveTo(0, -98.5, 26.5, -93.5)
        .lineTo(25.6, -87.6)
        .quadraticCurveTo(25, -84.8, 22, -84.6)
        .quadraticCurveTo(0, -82.6, -22, -84.6)
        .quadraticCurveTo(-25, -84.8, -25.6, -87.6)
        .closePath();
    peak().fill(0xf6f8ff).stroke(thin(ink, 1.9));
    g.moveTo(-24.2, -93.2)
      .quadraticCurveTo(0, -97.6, 24.2, -93.2)
      .lineTo(23.4, -88.6)
      .quadraticCurveTo(23, -87.2, 21, -87.1)
      .quadraticCurveTo(0, -85.2, -21, -87.1)
      .quadraticCurveTo(-23, -87.2, -23.4, -88.6)
      .closePath()
      .fill(0x1d1d27)
      .moveTo(-17, -91.4)
      .quadraticCurveTo(-9, -92.9, 0, -93)
      .stroke(thin(0x8286a0, 1.4));
    // The twisted red cord, held by a gold button at each end.
    const cord = (x: number): number => -96.8 + (x / 27) ** 2 * 3;
    const xs = Array.from({ length: 19 }, (_, i) => -27 + i * 3);
    for (const [width, color] of [
      [3.8, 0x6e1222],
      [2.6, 0xd8344a],
    ] as const) {
      xs.forEach((x, i) => (i ? g.lineTo(x, cord(x)) : g.moveTo(x, cord(x))));
      g.stroke(thin(color, width));
    }
    for (const x of xs.slice(1)) g.moveTo(x - 2.2, cord(x) + 1).lineTo(x - 0.8, cord(x) - 1);
    g.stroke(thin(0x8c1a2c, 0.8));
    for (const side of [-1, 1])
      g.circle(side * 27.6, cord(27.6), 2)
        .fill(0xf2c14e)
        .stroke(thin(0x7a5418, 1));
    // The round gold badge: a cross over a wheel of thin spokes.
    const badge = { x: 0, y: -100.5 };
    g.circle(badge.x, badge.y, 6.6).fill(0xf2c14e).stroke(thin(0x7a5418, 1.4));
    for (const angle of [Math.PI / 4, -Math.PI / 4]) {
      const [dx, dy] = [Math.cos(angle) * 5.2, Math.sin(angle) * 5.2];
      g.moveTo(badge.x - dx, badge.y - dy).lineTo(badge.x + dx, badge.y + dy);
    }
    g.stroke(thin(0xa8761f, 0.9))
      .moveTo(badge.x - 5, badge.y)
      .lineTo(badge.x + 5, badge.y)
      .moveTo(badge.x, badge.y - 5)
      .lineTo(badge.x, badge.y + 5)
      .stroke(thin(0xffe794, 2.2));
    g.y = -2.5; // High enough to leave the brows in sight.
    return g;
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
      "People ask me for advice. I stay quiet. They find the answer on their own and thank me.",
      "I have been sitting here for 4 billion years. You can take a break.",
      "I used to have sharp edges. The river and time took care of that. I don't miss them.",
      "*sits*",
      "I've been sitting here for four billion years. You can sit up straight for five minutes.",
      "Every mountain is slowly becoming sand, and every beach was once a mountain. Nobody panics. Do as the mountain does.",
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
      "The wind tears my web and I spin it again. I don't call it failing. I call it Tuesday.",
      "A web holds because every thread shares the weight. Heroes need help too. 🕸️",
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

/** A red fox: orange fur, white muzzle, black stockings, amber eyes, and a tail with a mind of its own (see foxBody.ts). */
const fox: Character = {
  id: "fox",
  name: "Nix",
  tagline: "A little red fox, bright as an autumn leaf. Hears a glass being filled from three rooms away.",
  height: 104,
  crown: 128,
  mouth: { x: 0, y: -55 },
  belly: { x: 0, y: -26 },
  face: {
    eyesY: -77,
    eyeSpacing: 16,
    mouthY: -54.5,
    cheekX: 25,
    cheekY: -63,
    skin: 0xee7b30,
    bead: { rx: 5, ry: 6.4, color: 0x4a2410 },
    mouthScale: 0.7,
  },
  color: 0xffc79a,
  head: { x: 0, y: -98 },
  hatScale: 0.85,
  neck: { x: 0, y: -44 },
  traits: traits({ base: 30, gravity: 0.95, bounce: 0.35 }),
  inhale: "breath",
  hobby: {
    name: "Cozy burrow",
    description: "Digs a burrow in the ground, hides inside and watches you from the dark.",
  },
  lines: {
    poke: [
      "I heard that finger coming a mile away.",
      "Careful, the tail is freshly brushed!",
      "Yip!",
      "Shh. I'm being invisible. ...The orange doesn't help.",
      "Was that a poke or a falling leaf?",
      "Ears are for listening, not for flicking!",
    ],
    idle: [
      "*one ear turns towards your glass*",
      "Foxes hear a mouse under a meter of snow. I hear your empty glass.",
      "In autumn I hide among the leaves. Orange on orange.",
      "My tail is a scarf, a blanket and a pillow. I travel light.",
      "Being different makes me easy to spot. Good. It means my friends always find me. 🧡",
      "*curls up and covers its nose with its tail*",
      "Before a big jump, I stay very still. Stopping to listen is part of the jump.",
    ],
  },
  growth: {
    apply: (body, level, instantly) => {
      if (body instanceof FoxBody) body.setTails(tailsAt(level), instantly);
    },
    reach: (level) => (tailsAt(level) > 1 ? 118 : 90),
    line: (before, after) => {
      const tails = tailsAt(after);
      if (tails <= tailsAt(before)) return null;
      if (tails === MAX_TAILS)
        return L("NINE tails! Now I'm a legend. 🦊✨", "NOVE caudas! Agora eu sou uma lenda. 🦊✨");
      return L(`A new tail! That makes ${tails}! 🦊`, `Uma cauda nova! Agora são ${tails}! 🦊`);
    },
  },
  drawBody: () => new FoxBody(),
  // Wearing one of the user's pictures, it has no tail to wag.
  animate: (body, motion) => {
    if (body instanceof FoxBody) body.animate(motion);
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
  fox,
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
