/**
 * Crashes: what each pet does when it slams into a wall or the floor hard.
 * Every pet is made of something different, so every crash is too: Drip
 * bursts into a puddle and pulls itself back together, Pebble cracks the
 * wall, Mochi sticks like dough and peels off, Nimbus poofs apart, Boba
 * spills its pearls and slurps them back, Ribbit clings to the wall,
 * Waddle belly-slides, Kaboo explodes (on purpose, she says) and Lumi
 * simply teleports away.
 *
 * A crash is a short scripted animation: it shapes the pet's body through a
 * pose (squash, stretch, tilt, see-through), draws extra parts in a layer
 * that moves with the pet (a puddle, puffs, a strand of dough), and leaves
 * longer-lived things (cracks, pearls, splashes) to the effects. The pet
 * stays put meanwhile, unless the crash moves it (sliding down a wall,
 * belly-sliding). Moods never change size or color here: only the face.
 */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { clamp, pick, randomBetween } from "../shared/math";
import type { Character } from "./characters";
import type { Effects } from "./Effects";
import type { Expression } from "./Face";
import { PALETTE } from "./palette";
import { sounds } from "./sounds";
import { castCircle } from "./spellCircle";
import { GRANITE } from "./stones";

export type Surface = "wall" | "floor";

/** How the body looks during a crash, in the pet's own units. */
export interface CrashPose {
  scaleX: number;
  scaleY: number;
  /** Offset of the feet. */
  x: number;
  y: number;
  rotation: number;
  /** 0: turns around the feet, 0.5: around the middle of the body. */
  pivot: number;
  alpha: number;
}

/** What a crash can see and do to its pet. */
export interface CrashHost {
  readonly character: Character;
  readonly effects: Effects;
  /** Drawn in front of the body, in the pet's own units (feet at 0, 0, y up is negative). */
  readonly layer: Container;
  /** -1: hit the left wall, 1: the right one, 0: the floor. */
  readonly side: -1 | 0 | 1;
  /** Speed of the hit, px per ms. */
  readonly speed: number;
  /** Sideways speed at the moment of the hit, px per ms (for slides). */
  readonly vx: number;
  /** Half the body's width, in pet units. */
  readonly halfWidth: number;
  /** Screen pixels per pet unit (the pet's size setting). */
  readonly scale: number;
  /** Pet units to screen coordinates. */
  toScreen(point: Point): Point;
  /** How high the feet are above the floor, in pet units. */
  aboveFloor(): number;
  /** Moves the pet by pet units, kept on the screen; false if a wall stopped it. */
  move(dx: number, dy: number): boolean;
  /** Puts the pet somewhere safe on the floor, away from the edges (a teleport). */
  relocate(): void;
  say(line: string, ms?: number): void;
  shake(ms: number): void;
}

export interface Crash {
  /** Moves the animation on; false once it's over. */
  update(deltaMs: number): boolean;
  readonly pose: CrashPose;
  /** The face to show, or null for the usual one. */
  readonly expression: Expression | null;
  /** Leaves with this velocity (px per ms) when it's over, instead of just landing or falling. */
  readonly exit?: { vx: number; vy: number };
}

/**
 * What each pet says when it crashes and when it gets back up. The English
 * lines are translated in pt.ts (the translation test reads them from here).
 */
export const CRASH_LINES: Record<string, { wall?: string[]; floor?: string[]; back: string[] }> = {
  droplet: {
    wall: ["SPLOOSH! 💦", "I'm... everywhere now.", "Wall: 1. Water: 0."],
    floor: ["SPLASH! 💦", "I'm a puddle now. Happy?", "Plop."],
    back: [
      "Ta-da! Fully reassembled. 💧",
      "All drops present and accounted for!",
      "Water always finds its way back. 💧",
    ],
  },
  rock: {
    wall: ["CRACK.", "I am in the wall now.", "The wall lost."],
    floor: ["THUD.", "Crater. Mine now.", "*geological event*"],
    back: ["Unharmed. Rocks are like that.", "...Again? No.", "I think I won that one."],
  },
  mochi: {
    wall: ["Squish! I'm stuck!", "Mmmf! Sticky!", "I'm part of the wall now 🍡"],
    floor: ["Pancake mode! 🥞", "Squoosh!", "Flat as a crepe."],
    back: ["Boing! Back in shape!", "Still squishy. Still cute.", "*fluffs up*"],
  },
  cloud: {
    wall: ["Poof! ☁️", "I'm scattered!", "Pieces of me everywhere!"],
    floor: ["POOF! ☁️", "Oops, I came apart.", "Cloud... burst!"],
    back: ["Reassembled! Fluffier than before. ☁️", "Clouds always come back together.", "*puffs back up*"],
  },
  boba: {
    wall: ["My pearls! 🧋", "Not the tapioca!", "Spilled the tea! Literally."],
    floor: ["Pearls everywhere! 🧋", "Noooo, my toppings!", "Pearl rain!"],
    back: ["Slurp! All back in. 🧋", "Five-second rule! Slurp!", "Every pearl counted. Every. Single. One."],
  },
  elf: {
    back: [
      "Walls are for people who can't teleport.",
      "A small blink. Very elegant. You may clap.",
      "I've been dodging walls for a thousand years.",
      "Did you think I'd hit that? Cute.",
    ],
  },
  frog: {
    wall: ["Sticky feet! 🐸", "Ribbit! Caught the wall!", "Wall-sitting is my cardio."],
    floor: ["Ten out of ten landing! 🐸", "Boing! Nailed it!", "Froggy superhero landing!"],
    back: ["Hop! 🐸", "And... jump!", "Ribbit! Again!"],
  },
  penguin: {
    wall: ["Bonk! 🐧", "Beak first. Classic.", "Ouch. Ice would be softer."],
    floor: ["Belly slide! 🐧", "Wheeeee! Toboggan!", "This is how penguins travel!"],
    back: ["Again! Again! 🐧", "Ten points for style!", "*waddles proudly*"],
  },
  mage: {
    wall: ["EXPLOSION! 💥", "KABOOM!! 💥", "Behold the impact... magic!"],
    floor: ["EXPLOSION! 💥", "Kaboom from above! 💥", "Ground zero!"],
    back: [
      "...That was intentional.",
      "A perfect explosion. My hat survived.",
      "Ahem. A planned detonation.",
      "Ten out of ten. Would explode again.",
    ],
  },
  slime: {
    floor: ["Splut! 🟢", "We are many now!", "Gloop-gloop-gloop!"],
    back: ["Gloop reassembled! 🟢", "Back in one blob!", "Did you count us? All here!"],
  },
};

const crashLines = (id: string, surface: Surface): string[] | undefined => CRASH_LINES[id]?.[surface];

/** Picks the crash for this pet and surface, or null to use the ordinary bump. */
export function crashFor(host: CrashHost, surface: Surface): Crash | null {
  const id = host.character.id;
  switch (id) {
    case "droplet":
      return new Puddle(host, surface);
    case "rock":
      return new Rockfall(host, surface);
    case "mochi":
      return surface === "wall" ? new Dough(host) : new Pancake(host);
    case "cloud":
      return new Poof(host);
    case "boba":
      return new Pearls(host);
    case "elf":
      return new Blink(host);
    case "frog":
      return surface === "wall" ? new Cling(host) : new FrogLanding(host);
    case "penguin":
      return surface === "floor" ? new BellySlide(host) : new Bonk(host);
    case "mage":
      return new Kaboom(host, surface);
    case "slime":
      return surface === "floor" ? new Split(host) : null; // On walls it already oozes.
    default:
      return null;
  }
}

// --- Helpers ---------------------------------------------------------------

/** 0 before `from`, 1 after `to`, a straight line between. */
const progress = (t: number, from: number, to: number): number => clamp((t - from) / (to - from), 0, 1);
const easeOut = (k: number): number => 1 - (1 - k) * (1 - k);
const easeIn = (k: number): number => k * k;
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
/** Goes a little past 1 and settles back. */
const easeOutBack = (k: number): number => {
  const c = 1.9;
  return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2);
};
/** Overshoots and wobbles into place, like jelly. */
const elastic = (k: number): number =>
  k <= 0 ? 0 : k >= 1 ? 1 : Math.pow(2, -9 * k) * Math.sin((k * 9 - 0.75) * ((2 * Math.PI) / 3)) + 1;

const rest = (): CrashPose => ({ scaleX: 1, scaleY: 1, x: 0, y: 0, rotation: 0, pivot: 0, alpha: 1 });

/** Base for every crash: a clock, a pose and a face. */
abstract class Base implements Crash {
  pose = rest();
  expression: Expression | null = { eyes: "squeeze", mouth: "wavy", brows: "worried" };
  exit?: { vx: number; vy: number };
  protected t = 0;
  protected readonly id: string;

  constructor(
    protected readonly host: CrashHost,
    protected readonly length: number,
  ) {
    this.id = host.character.id;
  }

  update(deltaMs: number): boolean {
    const before = this.t;
    this.t += deltaMs;
    this.pose = rest();
    this.step(before, this.t, deltaMs);
    return this.t < this.length;
  }

  /** True once, on the frame the clock passes `at`. */
  protected passed(before: number, at: number): boolean {
    return before < at && this.t >= at;
  }

  protected sayCrash(surface: Surface, chance = 0.8): void {
    const lines = crashLines(this.id, surface);
    if (lines && Math.random() < chance) this.host.say(pick(lines), 1800);
  }

  protected sayBack(chance = 0.7): void {
    const lines = CRASH_LINES[this.id]?.back;
    if (lines && Math.random() < chance) this.host.say(pick(lines), 2400);
  }

  /** Where the pet touched the wall or the floor, in pet units. */
  protected contact(): Point {
    const { side, halfWidth, character } = this.host;
    return side ? { x: side * halfWidth, y: -character.height / 2 } : { x: 0, y: 0 };
  }

  /** Flattened against what it hit: against a wall sideways, on the floor downwards. */
  protected flatten(amount: number): void {
    const { side, halfWidth } = this.host;
    if (side) {
      this.pose.scaleX = 1 - 0.6 * amount;
      this.pose.scaleY = 1 + 0.25 * amount;
      // Keep the side that hit the wall against it.
      this.pose.x = side * halfWidth * (1 - this.pose.scaleX);
    } else {
      this.pose.scaleY = 1 - 0.6 * amount;
      this.pose.scaleX = 1 + 0.45 * amount;
    }
  }

  protected abstract step(before: number, now: number, deltaMs: number): void;
}

// --- Drip: a splash, a puddle, and back -------------------------------------

const WATER = 0x7fd4ff;
const WATER_DEEP = 0x5cc2f5;
const EYE = 0x1d2b4f;

/**
 * Drip hits hard and bursts: the water runs down the wall (if it hit one),
 * spreads into a puddle on the floor that looks around and blinks, gathers
 * itself up, and rises back into a drop with a jelly wobble.
 */
class Puddle extends Base {
  private readonly sheet = new Graphics();
  private readonly pool = new Graphics();
  private readonly beads: { x: number; size: number; speed: number }[] = [];
  /** When the water reached the floor and started spreading (-1: still running down). */
  private poolAt = -1;
  private nextRippleMs = 0;

  constructor(host: CrashHost, surface: Surface) {
    super(host, 99_999); // Ends when it has risen back up.
    host.layer.addChild(this.sheet, this.pool);
    sounds.play("splash");
    this.sayCrash(surface);
    if (surface === "floor" || host.aboveFloor() < 4) this.poolAt = 140;
  }

  protected step(before: number, now: number, deltaMs: number): void {
    const { host } = this;
    const SQUASH = 140;
    if (now < SQUASH) {
      // The hit: squashed flat against the surface.
      this.flatten(easeOut(now / SQUASH));
      this.expression = { eyes: "squeeze", mouth: "wavy", brows: "worried" };
      return;
    }
    if (this.passed(before, SQUASH)) {
      const at = host.toScreen(this.contact());
      const away = host.side ? -host.side : 0;
      host.effects.splash(at, away * 0.9, -0.7, WATER, 22, host.side ? 0.35 : 0.55);
      host.effects.ripple(host.toScreen({ x: 0, y: 0 }), 0x9be3ff, 60);
    }
    this.pose.alpha = 0; // The drop is all water now.
    this.expression = null;

    if (this.poolAt < 0) {
      this.runDown(now, deltaMs);
      return;
    }
    const age = now - this.poolAt;
    const SPREAD = 260;
    const LIE = SPREAD + 1500;
    const GATHER = LIE + 520;
    const RISE = GATHER + 700;

    // How wide and how tall the puddle is.
    let width = 132 * easeOut(progress(age, 0, SPREAD));
    let height = 16;
    let centerX = host.side * 30 * (1 - easeOut(progress(age, 0, SPREAD + 300)));
    if (age > LIE) {
      const k = easeIn(progress(age, LIE, GATHER));
      width = lerp(132, 52, k);
      height = lerp(16, 30, k);
      centerX = 0;
    }
    let poolAlpha = 1;
    if (age > GATHER) {
      // Rising back into a drop: the body takes over from the puddle.
      const k = progress(age, GATHER, RISE);
      poolAlpha = 1 - progress(age, GATHER, GATHER + 160);
      this.pose.alpha = 1;
      this.pose.scaleY = lerp(0.12, 1, elastic(k));
      this.pose.scaleX = lerp(1.7, 1, elastic(k));
      this.expression =
        k < 0.5 ? { eyes: "closed", mouth: "o", brows: "none" } : { eyes: "happy", mouth: "grin", brows: "none" };
      if (this.passed(before, this.poolAt + GATHER)) sounds.play("boing");
    }
    if (age > RISE) {
      host.effects.sparkles(host.toScreen({ x: 0, y: -host.character.height / 2 }), 10, 40, [
        0xffffff,
        WATER,
        PALETTE.sparkle,
      ]);
      this.sayBack();
      this.t = this.length; // Done.
      return;
    }

    // Eyes open while it lies there, squeezed shut with effort while it gathers itself up.
    const face = age < SPREAD + 120 || age > GATHER ? null : age < LIE ? "open" : "effort";
    this.drawPool(age, centerX, width, height, poolAlpha, face);
    this.drawBeads(age, LIE, GATHER, deltaMs);

    // Little ripples while it lies there.
    this.nextRippleMs -= deltaMs;
    if (age > SPREAD && age < LIE && this.nextRippleMs <= 0) {
      this.nextRippleMs = randomBetween(320, 520);
      const x = centerX + randomBetween(-width / 3, width / 3);
      host.effects.ripple(host.toScreen({ x, y: -2 }), 0xbfeaff, randomBetween(10, 18));
    }
  }

  /** Down the wall as a sheet of water, to the floor. */
  private runDown(now: number, deltaMs: number): void {
    const { host } = this;
    const fall = Math.min(host.aboveFloor(), 0.5 * deltaMs);
    host.move(0, fall);
    const x = host.side * (host.halfWidth - 6);
    const top = -host.character.height * 0.75;
    const wobble = Math.sin(now / 50) * 2;
    this.sheet
      .clear()
      .ellipse(x, top / 2, 10 + wobble, -top / 2 + 6)
      .fill({ color: WATER, alpha: 0.9 })
      .stroke({ width: 3, color: PALETTE.outline, alpha: 0.9 })
      .ellipse(x - host.side * 3, top * 0.7, 2.5, 7)
      .fill({ color: PALETTE.shine, alpha: 0.7 });
    if (Math.random() < 0.3) host.effects.drip(host.toScreen({ x, y: top / 2 }));
    if (host.aboveFloor() <= 0.5) {
      this.sheet.clear();
      this.poolAt = now;
      sounds.play("splash");
    }
  }

  /** The puddle itself, with a face peeking out of it. */
  private drawPool(
    age: number,
    cx: number,
    width: number,
    height: number,
    alpha: number,
    face: "open" | "effort" | null,
  ): void {
    const g = this.pool.clear();
    if (width < 2 || alpha <= 0) return;
    // A wobbly blob: flat on the floor, a soft dome on top.
    const points: number[] = [];
    const steps = 24;
    for (let i = 0; i <= steps; i++) {
      const k = i / steps;
      const x = cx - width / 2 + width * k;
      const dome = Math.sin(k * Math.PI);
      const wave = Math.sin(k * 9 + age / 140) * 1.4 * dome;
      points.push(x, -(Math.pow(dome, 0.6) * height + wave));
    }
    g.moveTo(cx - width / 2, 0);
    for (let i = 0; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
    g.lineTo(cx + width / 2, 0)
      .closePath()
      .fill({ color: WATER, alpha })
      .stroke({ width: 3, color: PALETTE.outline, alpha, join: "round" });
    // Deeper water in the middle and a shine on top.
    g.ellipse(cx, -height * 0.3, width * 0.3, height * 0.25)
      .fill({ color: WATER_DEEP, alpha: alpha * 0.45 })
      .ellipse(cx - width * 0.22, -height * 0.7, width * 0.09, 1.8)
      .fill({ color: PALETTE.shine, alpha: alpha * 0.8 });

    if (!face) return;
    // Two little eyes looking around, blinking now and then.
    const look = Math.sin(age / 380) * 3;
    const blink = face === "effort" || age % 1400 > 1300 ? 0.15 : 1;
    for (const side of [-1, 1]) {
      const x = cx + side * 11 + look;
      const y = -height * 0.6;
      g.ellipse(x, y, 3.6, 4.8 * blink).fill(EYE);
      if (blink === 1) g.circle(x - 1.2, y - 2, 1.5).fill(PALETTE.shine);
      g.ellipse(x + side * 6, y + 4, 3, 1.6).fill({ color: PALETTE.blush, alpha: 0.5 });
    }
    // A small, embarrassed mouth.
    g.moveTo(cx + look - 3, -height * 0.3)
      .quadraticCurveTo(cx + look, -height * 0.18, cx + look + 3, -height * 0.3)
      .stroke({ width: 1.6, color: EYE, cap: "round" });
  }

  /** Stray drops rolling back to the middle as the puddle gathers itself up. */
  private drawBeads(age: number, lie: number, gather: number, deltaMs: number): void {
    if (age < lie - 300 || age > gather) {
      if (age > gather) this.beads.length = 0;
      return;
    }
    if (this.beads.length === 0) {
      for (let i = 0; i < 6; i++) {
        const side = i % 2 ? 1 : -1;
        this.beads.push({
          x: side * randomBetween(62, 92),
          size: randomBetween(3, 5.5),
          speed: randomBetween(0.1, 0.16),
        });
      }
    }
    const g = this.pool;
    for (const bead of this.beads) {
      bead.x -= Math.sign(bead.x) * Math.min(Math.abs(bead.x), bead.speed * deltaMs);
      if (Math.abs(bead.x) < 20) continue;
      g.ellipse(bead.x, -bead.size, bead.size * 1.1, bead.size)
        .fill(WATER)
        .stroke({ width: 2, color: PALETTE.outline })
        .circle(bead.x - bead.size * 0.35, -bead.size * 1.35, bead.size * 0.3)
        .fill({ color: PALETTE.shine, alpha: 0.8 });
    }
  }
}

// --- Pebble: cracks in the wall, a crater in the floor -----------------------

/**
 * Pebble doesn't bounce and doesn't bend: the wall does. It stays lodged in
 * the crack it made, quivering like an arrow, then comes loose; on the floor
 * it lands tilted in its crater and rocks back upright, unbothered.
 */
class Rockfall extends Base {
  /** Which way it ends up leaning on the floor. */
  private readonly lands = Math.random() < 0.5 ? -1 : 1;

  constructor(host: CrashHost, surface: Surface) {
    super(host, 1350);
    sounds.play("thud");
    host.shake(surface === "floor" ? 450 : 320);
    this.sayCrash(surface, 0.9);
    const at = host.toScreen(this.contact());
    host.effects.chips(at, -host.side, host.side ? 0 : -1, 10, [GRANITE.light, GRANITE.body, GRANITE.shade]);
    host.effects.dust(at, -host.side, host.side ? 0 : -1, 14, surface === "floor" ? 60 : 40);
    host.effects.impact(at, -host.side, host.side ? 0 : -1);
    host.effects.thing(cracks(surface, host.side), at, { lifeMs: 2200 });
  }

  protected step(before: number, now: number): void {
    const LOOSE = 850;
    const UP = 1150;
    const quiver = Math.sin(now / 14) * Math.exp(-now / 170);
    this.pose.pivot = this.host.side ? 0.5 : 0;
    if (this.host.side) {
      // Lodged a few px into the wall, and shaken by the hit.
      const out = progress(now, LOOSE, this.length);
      this.pose.x = this.host.side * 7 * (1 - out);
      this.pose.rotation = this.host.side * (0.16 * (1 - out) + quiver * 0.07);
    } else {
      // Tilted, then rolling back onto its base and settling.
      const tilt = this.lands * 0.2;
      const back = progress(now, LOOSE, this.length);
      this.pose.rotation = now < LOOSE ? tilt + quiver * 0.06 : tilt * Math.cos(back * Math.PI * 2.5) * (1 - back);
      // It tips over the edge of its base, not through the floor.
      this.pose.y = -Math.abs(Math.sin(this.pose.rotation)) * this.host.character.traits.base * 0.55;
    }
    this.expression = { eyes: now < 260 ? "closed" : "half", mouth: "flat", brows: "none" };
    if (this.passed(before, LOOSE)) sounds.play("clack");
    if (this.passed(before, UP)) this.sayBack(0.45);
    if (this.host.side) this.exit = { vx: -this.host.side * 0.1, vy: 0 };
  }
}

/**
 * Cracks spreading from where Pebble hit: along the screen's edge for a
 * wall (into the screen, since the edge is the wall), along the floor for a
 * landing. Jagged, with a few forks, like a cartoon crack in plaster.
 */
function cracks(surface: Surface, side: number): Graphics {
  const g = new Graphics();
  const branch = (x: number, y: number, angle: number, length: number, depth: number): void => {
    let px = x;
    let py = y;
    g.moveTo(px, py);
    const steps = Math.round(length / 9);
    for (let i = 0; i < steps; i++) {
      const a = angle + randomBetween(-0.55, 0.55);
      px += Math.cos(a) * 9;
      py += Math.sin(a) * 9;
      g.lineTo(px, py);
      if (depth > 0 && i === Math.floor(steps / 2)) {
        branch(px, py, angle + randomBetween(0.5, 0.9) * (Math.random() < 0.5 ? -1 : 1), length * 0.45, depth - 1);
        g.moveTo(px, py);
      }
    }
  };
  // Along the wall (up and down, a little into the screen) or along the floor (left and right).
  const into = -side;
  const angles =
    surface === "floor"
      ? [Math.PI, Math.PI + 0.25, 0, -0.25]
      : [
          -Math.PI / 2 + into * 0.35,
          Math.PI / 2 - into * 0.35,
          (into > 0 ? 0 : Math.PI) + 0.15,
          -Math.PI / 2 + into * 0.9,
        ];
  for (const angle of angles) branch(0, 0, angle, randomBetween(34, 54), 1);
  g.stroke({ width: 3, color: 0x3a3f4b, alpha: 0.85, cap: "round", join: "round" });
  // A dark dent where it hit.
  g.ellipse(0, 0, surface === "floor" ? 20 : 6, surface === "floor" ? 3 : 14).fill({ color: 0x3a3f4b, alpha: 0.35 });
  return g;
}

// --- Mochi: dough --------------------------------------------------------------

const MOCHI = 0xffdfe7;
const MOCHI_LINE = 0xe89aae;

/** Sticks to the wall like dough, peels off with a long stretch, and snaps free. */
class Dough extends Base {
  private readonly strand = new Graphics();

  constructor(host: CrashHost) {
    super(host, 1500);
    host.layer.addChild(this.strand);
    sounds.play("thud");
    this.sayCrash("wall");
  }

  protected step(before: number, now: number): void {
    const { host } = this;
    const side = host.side;
    const HIT = 130;
    const STUCK = 700;
    const SNAP = 1280;
    let scaleX: number;
    if (now < HIT) scaleX = lerp(1, 0.45, easeOut(now / HIT));
    else if (now < STUCK) scaleX = 0.45 + Math.sin(now / 70) * 0.03;
    else if (now < SNAP) scaleX = lerp(0.45, 1.55, easeIn(progress(now, STUCK, SNAP)));
    else scaleX = lerp(1.55, 1, elastic(progress(now, SNAP, this.length)));
    this.pose.scaleX = scaleX;
    this.pose.scaleY = 1 / Math.sqrt(scaleX); // Dough keeps its volume.
    // Its wall-side edge stays stuck to the wall until it snaps free.
    this.pose.x =
      now < SNAP
        ? side * host.halfWidth * (1 - scaleX)
        : -side * host.halfWidth * 0.3 * (1 - progress(now, SNAP, this.length));

    this.strand.clear();
    if (now > STUCK && now < SNAP) {
      // A thin strand of dough between the wall and the body.
      const k = progress(now, STUCK, SNAP);
      const wall = side * host.halfWidth;
      const edge = this.pose.x + side * host.halfWidth * scaleX * 0.6;
      const y = -host.character.height * 0.45;
      const thick = lerp(14, 4, k);
      this.strand
        .roundRect(Math.min(wall, edge), y - thick / 2, Math.abs(wall - edge), thick, thick / 2)
        .fill(MOCHI)
        .stroke({ width: 2, color: MOCHI_LINE });
    }
    this.expression =
      now < STUCK
        ? { eyes: "squeeze", mouth: "wavy", brows: "worried", puffed: true }
        : now < SNAP
          ? { eyes: "squeeze", mouth: "shout", brows: "focused", sweat: true }
          : { eyes: "happy", mouth: "laugh", brows: "none" };
    if (this.passed(before, SNAP)) {
      sounds.play("boing");
      this.sayBack();
      this.exit = { vx: -side * 0.45, vy: -0.25 };
    }
  }
}

/** Flattened into a pancake, then fluffs back up. */
class Pancake extends Base {
  constructor(host: CrashHost) {
    super(host, 1250);
    sounds.play("thud");
    this.sayCrash("floor");
    host.effects.dust(host.toScreen({ x: 0, y: 0 }), 0, -1, 8, 50);
  }

  protected step(before: number, now: number): void {
    const HIT = 100;
    const HOLD = 650;
    let flat: number;
    if (now < HIT) flat = easeOut(now / HIT);
    else if (now < HOLD) flat = 1 + Math.sin(now / 60) * 0.04;
    else flat = 1 - elastic(progress(now, HOLD, this.length));
    this.pose.scaleY = 1 - 0.65 * flat;
    this.pose.scaleX = 1 + 0.75 * flat;
    this.expression =
      now < HOLD ? { eyes: "dizzy", mouth: "wavy", brows: "none" } : { eyes: "happy", mouth: "cat", brows: "none" };
    if (this.passed(before, HOLD)) {
      sounds.play("boing");
      this.host.effects.puff(this.host.toScreen({ x: 0, y: -30 }), 0.8);
      this.sayBack();
    }
  }
}

// --- Nimbus: poof! ---------------------------------------------------------------

/** Bursts into little puffs that drift apart, drizzle a bit, and gather back. */
class Poof extends Base {
  private readonly puffs: { view: Graphics; x: number; y: number; vx: number; vy: number; from?: Point }[] = [];

  constructor(host: CrashHost) {
    super(host, 1900);
    sounds.play("whoosh");
    this.sayCrash(host.side ? "wall" : "floor");
  }

  protected step(before: number, now: number, deltaMs: number): void {
    const { host } = this;
    const HIT = 100;
    const BACK = 1150;
    const REFORM = 1550;
    const middle = -host.character.height / 2;
    if (now < HIT) {
      this.flatten(easeOut(now / HIT));
      return;
    }
    if (this.passed(before, HIT)) {
      for (let i = 0; i < 7; i++) {
        const angle = (i / 7) * Math.PI * 2 + randomBetween(-0.3, 0.3);
        const view = new Graphics()
          .circle(0, 0, randomBetween(11, 18))
          .fill(0xf7fbff)
          .stroke({ width: 3, color: 0xb9cfe6 });
        host.layer.addChild(view);
        // Away from the wall, never into it.
        const vx = Math.cos(angle) * 0.24 - host.side * 0.1;
        this.puffs.push({ view, x: 0, y: middle, vx, vy: Math.sin(angle) * 0.16 });
      }
      host.effects.puff(host.toScreen({ x: 0, y: middle }), 1.2);
    }
    this.pose.alpha = now < REFORM ? 0 : 1;
    this.expression = now < REFORM ? null : { eyes: "happy", mouth: "smile", brows: "none" };

    const gather = progress(now, BACK, REFORM);
    for (const puff of this.puffs) {
      if (gather === 0) {
        const keep = Math.pow(0.996, deltaMs);
        puff.vx *= keep;
        puff.vy *= keep;
        puff.x += puff.vx * deltaMs;
        puff.y = Math.min(-12, puff.y + puff.vy * deltaMs);
      } else {
        puff.from ??= { x: puff.x, y: puff.y };
        puff.x = lerp(puff.from.x, 0, easeIn(gather));
        puff.y = lerp(puff.from.y, middle, easeIn(gather));
      }
      puff.view.position.set(puff.x, puff.y + Math.sin(now / 200 + puff.vx * 40) * 2);
      puff.view.scale.set(1 - gather * 0.4);
      puff.view.alpha = now < REFORM ? 1 : 1 - progress(now, REFORM, REFORM + 150);
      // A little drizzle from the puffs.
      if (gather === 0 && Math.random() < 0.012) host.effects.drip(host.toScreen({ x: puff.x, y: puff.y + 10 }));
    }
    if (now >= REFORM) {
      const k = progress(now, REFORM, this.length);
      this.pose.scaleX = lerp(0.5, 1, elastic(k));
      this.pose.scaleY = lerp(0.5, 1, elastic(k));
      if (this.passed(before, REFORM)) {
        sounds.play("pop");
        this.sayBack();
      }
    }
  }
}

// --- Boba: pearls everywhere ---------------------------------------------------------

const PEARL = 0x3b2418;

/** The pearls fly out, bounce around the floor, and get slurped back up the straw. */
class Pearls extends Base {
  constructor(host: CrashHost) {
    super(host, 2600);
    sounds.play("thud");
    this.sayCrash(host.side ? "wall" : "floor");
    const straw = host.toScreen({ x: 12, y: -96 });
    const count = 7;
    for (let i = 0; i < count; i++) {
      const pearl = new Graphics()
        .circle(0, 0, 4.5)
        .fill(PEARL)
        .circle(-1.4, -1.6, 1.4)
        .fill({ color: 0xffffff, alpha: 0.6 });
      const delay = randomBetween(1300, 1700);
      host.effects.thing(pearl, straw, {
        vx: randomBetween(-0.3, 0.3) - host.side * 0.2,
        vy: randomBetween(-0.55, -0.25),
        gravity: 0.0018,
        bounce: 0.45,
        radius: 4.5,
        lifeMs: 3200,
        fade: "none",
        tick: (p) => {
          const age = p.maxLifeMs - p.lifeMs;
          if (age < delay) return;
          // Slurped back: straight up the straw.
          p.gravity = 0;
          p.bounce = undefined;
          const dx = straw.x - p.view.x;
          const dy = straw.y - p.view.y;
          const distance = Math.hypot(dx, dy);
          if (distance < 8) {
            p.lifeMs = 0;
            return;
          }
          p.vx = (dx / distance) * 0.7;
          p.vy = (dy / distance) * 0.7;
        },
      });
    }
  }

  protected step(before: number, now: number): void {
    const wobble = Math.exp(-now / 600) * Math.sin(now / 45) * 0.18;
    this.pose.rotation = wobble;
    this.pose.pivot = 0;
    if (now < 120) this.flatten(easeOut(now / 120) * 0.6);
    this.expression =
      now < 1300
        ? { eyes: "teary", mouth: "wavy", brows: "worried", tears: now > 400 }
        : now < 2200
          ? { eyes: "closed", mouth: "o", brows: "focused", puffed: true }
          : { eyes: "happy", mouth: "cat", brows: "none" };
    if (this.passed(before, 2200)) {
      sounds.play("gulp");
      this.sayBack(0.85);
    }
  }
}

// --- Lumi: blinks out of the way -----------------------------------------------------

/** Lumi doesn't crash. Sometimes she brakes; sometimes she just teleports. */
class Blink extends Base {
  constructor(host: CrashHost) {
    super(host, 700);
    sounds.play("sparkle");
    this.expression = { eyes: "half", mouth: "smirk", brows: "sly" };
    host.effects.sparkles(host.toScreen({ x: 0, y: -host.character.height / 2 }), 14, 36);
  }

  protected step(before: number, now: number): void {
    const { host } = this;
    const OUT = 200;
    const height = host.character.height;
    this.pose.pivot = 0.5;
    if (now < OUT) {
      const k = easeIn(now / OUT);
      this.pose.scaleX = 1 - k * 0.95;
      this.pose.scaleY = 1 + k * 0.3;
      this.pose.alpha = 1 - k * 0.5;
      return;
    }
    if (this.passed(before, OUT)) {
      host.relocate();
      const feet = host.toScreen({ x: 0, y: 0 });
      castCircle({ effects: host.effects }, { x: feet.x, y: feet.y + 4 }, 46, 0xe3f4ff, 900, { flatten: 0.3 });
      host.effects.sparkles(host.toScreen({ x: 0, y: -height / 2 }), 16, 40);
      sounds.play("chime");
    }
    const k = easeOutBack(progress(now, OUT, this.length));
    this.pose.scaleX = lerp(0.05, 1, k);
    this.pose.scaleY = lerp(1.3, 1, k);
    this.pose.alpha = lerp(0.5, 1, clamp(k, 0, 1));
    if (this.passed(before, this.length - 60)) this.sayBack(0.75);
  }
}

// --- Ribbit: sticky feet -----------------------------------------------------------------

/** Lands feet-first on the wall, clings there with its sticky toes, and leaps off. */
class Cling extends Base {
  constructor(host: CrashHost) {
    super(host, 1750);
    sounds.play("clack");
    this.sayCrash("wall");
  }

  protected step(before: number, now: number): void {
    const { host } = this;
    const side = host.side;
    const height = host.character.height;
    const TURN = 160;
    const CROUCH = 1350;
    // Feet towards the wall: lying sideways, its middle half a body away from it.
    this.pose.pivot = 0.5;
    this.pose.rotation = -side * (Math.PI / 2) * easeOut(progress(now, 0, TURN));
    this.pose.x = side * (host.halfWidth - height / 2) * easeOut(progress(now, 0, TURN));
    // Squashed on landing, breathing while it clings, crouching to jump.
    const land = Math.exp(-now / 160) * 0.35;
    const crouch = progress(now, CROUCH, this.length) * 0.3;
    this.pose.scaleY = 1 - land - crouch + Math.sin(now / 300) * 0.02;
    this.pose.scaleX = 1 + land * 0.6 + crouch * 0.4;
    this.expression =
      now < 600 ? { eyes: "wide", mouth: "o", brows: "raised" } : { eyes: "happy", mouth: "grin", brows: "none" };
    if (this.passed(before, 650)) host.effects.note(host.toScreen({ x: -side * 20, y: -height }));
    if (this.passed(before, this.length - 20)) {
      sounds.play("boing");
      this.sayBack(0.5);
      this.exit = { vx: -side * 0.6, vy: -0.8 };
    }
  }
}

/** A superhero landing, then a happy hop. */
class FrogLanding extends Base {
  constructor(host: CrashHost) {
    super(host, 520);
    sounds.play("thud");
    this.sayCrash("floor");
    host.effects.dust(host.toScreen({ x: 0, y: 0 }), 0, -1, 10, 50);
  }

  protected step(before: number, now: number): void {
    const crouch = now < 90 ? easeOut(now / 90) : 1 - easeOut(progress(now, 300, this.length));
    this.pose.scaleY = 1 - 0.42 * crouch;
    this.pose.scaleX = 1 + 0.32 * crouch;
    this.expression = { eyes: "star", mouth: "grin", brows: "focused" };
    if (this.passed(before, this.length - 20)) this.exit = { vx: this.host.vx * 0.2, vy: -0.75 };
  }
}

// --- Waddle: belly slide ---------------------------------------------------------------------

/** Dives onto its belly and toboggans along the floor, then pops back up. */
class BellySlide extends Base {
  private readonly direction: number;
  private speed: number;

  constructor(host: CrashHost) {
    super(host, 99_999);
    this.direction = Math.sign(host.vx) || (Math.random() < 0.5 ? -1 : 1);
    this.speed = clamp(Math.abs(host.vx) * 1.2 + host.speed * 0.25, 0.35, 1.1);
    sounds.play("whoosh");
    this.sayCrash("floor", 0.9);
  }

  private stoppedAt = -1;

  protected step(_before: number, now: number, deltaMs: number): void {
    const { host } = this;
    const DIVE = 180;
    const height = host.character.height;
    const lying =
      this.stoppedAt < 0
        ? easeOut(progress(now, 0, DIVE))
        : 1 - easeOutBack(progress(now, this.stoppedAt, this.stoppedAt + 380));
    this.pose.pivot = 0.5;
    this.pose.rotation = this.direction * (Math.PI / 2) * lying;
    // Lying down, its middle is half its width above the floor, not half its height.
    this.pose.y = (height / 2 - host.halfWidth) * lying;
    this.expression =
      this.stoppedAt < 0
        ? { eyes: "happy", mouth: "laugh", brows: "none" }
        : { eyes: "star", mouth: "grin", brows: "none" };

    if (this.stoppedAt < 0) {
      if (now > DIVE * 0.6) {
        this.speed *= Math.pow(0.9985, deltaMs);
        const stopped = !host.move((this.direction * this.speed * deltaMs) / host.scale, 0);
        if (Math.random() < 0.25) {
          host.effects.sparkles(
            host.toScreen({ x: -this.direction * 30, y: -4 }),
            1,
            10,
            [0xffffff, 0xd9f0fc, 0xbfe9ff],
          );
        }
        if (stopped || this.speed < 0.06) {
          this.stoppedAt = now;
          if (stopped) sounds.play("thud");
        }
      }
      return;
    }
    if (now > this.stoppedAt + 420) {
      this.sayBack(0.6);
      this.t = this.length;
    }
  }
}

/** A plain bonk: flat against the wall for a moment, seeing stars. */
class Bonk extends Base {
  constructor(host: CrashHost) {
    super(host, 900);
    sounds.play("thud");
    this.sayCrash("wall");
    host.effects.impact(host.toScreen(this.contact()), -host.side, 0);
  }

  protected step(_before: number, now: number): void {
    this.flatten(now < 90 ? easeOut(now / 90) : 1 - easeOutBack(progress(now, 650, this.length)));
    this.expression = { eyes: "dizzy", mouth: "wavy", brows: "none" };
    this.exit = { vx: -this.host.side * 0.12, vy: 0 };
  }
}

// --- Kaboo: everything is an explosion ----------------------------------------------------------

/** Kaboo turns every crash into an explosion, then insists she planned it. */
class Kaboom extends Base {
  private nextSmokeMs = 0;

  constructor(
    host: CrashHost,
    private readonly surface: Surface,
  ) {
    super(host, 2100);
    this.sayCrash(surface, 0.9);
  }

  protected step(before: number, now: number, deltaMs: number): void {
    const { host } = this;
    const BOOM = 80;
    const BACK = 650;
    if (now < BOOM) {
      this.flatten(easeOut(now / BOOM));
      return;
    }
    if (this.passed(before, BOOM)) {
      const at = host.toScreen(this.contact());
      host.effects.explosion(at);
      host.effects.flash(260, 0xffd27a, 0.3);
      host.shake(400);
      sounds.play("bigBoom");
    }
    this.pose.alpha = now < BACK ? 0 : 1;
    if (now < BACK) {
      this.expression = null;
      return;
    }
    const k = progress(now, BACK, BACK + 500);
    this.pose.scaleX = lerp(0.6, 1, elastic(k));
    this.pose.scaleY = lerp(0.6, 1, elastic(k));
    if (this.surface === "wall") this.exit = { vx: -host.side * 0.12, vy: 0 };
    this.expression =
      now < BACK + 600 ? { eyes: "dizzy", mouth: "o", brows: "none" } : { eyes: "half", mouth: "smirk", brows: "sly" };
    // Smoke curling up from her hat for a while.
    this.nextSmokeMs -= deltaMs;
    if (this.nextSmokeMs <= 0 && now < this.length - 300) {
      this.nextSmokeMs = 240;
      const smoke = new Graphics().circle(0, 0, randomBetween(5, 8)).fill({ color: 0x8a8f99, alpha: 0.55 });
      host.effects.thing(smoke, host.toScreen({ x: randomBetween(-14, 14), y: -host.character.height + 6 }), {
        vx: randomBetween(-0.01, 0.01),
        vy: -0.05,
        grow: 0.0012,
        lifeMs: 900,
      });
    }
    if (this.passed(before, BACK + 700)) this.sayBack(0.9);
  }
}

// --- Gloop: many little blobs ----------------------------------------------------------------------

const GOO_LINE = 0x3fae67;

/** Splits into little blobs that hop around and slide back together. */
class Split extends Base {
  private readonly blobs: { view: Graphics; x: number; y: number; vx: number; vy: number; r: number; from?: Point }[] =
    [];

  constructor(host: CrashHost) {
    super(host, 2300);
    sounds.play("splash");
    this.sayCrash("floor");
    const color = host.character.traits.goo ?? 0x8ef0a8;
    host.effects.splash(host.toScreen({ x: 0, y: 0 }), 0, -0.6, color, 12);
    for (let i = 0; i < 5; i++) {
      const r = randomBetween(12, 17);
      const view = new Graphics()
        .ellipse(0, -r * 0.8, r * 1.1, r * 0.8)
        .fill(color)
        .stroke({ width: 2.5, color: GOO_LINE })
        .circle(-r * 0.3, -r * 0.95, 1.6)
        .fill(EYE)
        .circle(r * 0.3, -r * 0.95, 1.6)
        .fill(EYE)
        .ellipse(-r * 0.55, -r * 1.25, r * 0.2, r * 0.12)
        .fill({ color: PALETTE.shine, alpha: 0.8 });
      host.layer.addChild(view);
      const direction = (i - 2) / 2;
      this.blobs.push({
        view,
        x: 0,
        y: 0,
        vx: direction * 0.24 + randomBetween(-0.03, 0.03),
        vy: -randomBetween(0.35, 0.55),
        r,
      });
    }
  }

  protected step(before: number, now: number, deltaMs: number): void {
    const SCATTER = 1300;
    const MERGE = 1750;
    this.pose.alpha = now < MERGE ? 0 : 1;
    this.expression = now < MERGE ? null : { eyes: "happy", mouth: "grin", brows: "none" };
    const merge = progress(now, SCATTER, MERGE);
    for (const blob of this.blobs) {
      if (merge === 0) {
        blob.vy += 0.0016 * deltaMs;
        blob.x += blob.vx * deltaMs;
        blob.y += blob.vy * deltaMs;
        blob.vx *= Math.pow(0.998, deltaMs);
        if (blob.y > 0) {
          blob.y = 0;
          blob.vy = Math.abs(blob.vy) > 0.08 ? -blob.vy * 0.45 : 0;
        }
        blob.x = clamp(blob.x, -90, 90);
      } else {
        blob.from ??= { x: blob.x, y: blob.y };
        blob.x = lerp(blob.from.x, 0, easeIn(merge));
        blob.y = lerp(blob.from.y, 0, easeIn(merge)) - Math.sin(merge * Math.PI) * 10; // Little hops home.
      }
      // Squishy: squashed when it lands, stretched when it hops.
      const stretch = clamp(-blob.vy * 0.8, -0.3, 0.3);
      blob.view.position.set(blob.x, blob.y);
      blob.view.scale.set(1 - stretch * 0.5, 1 + stretch);
      blob.view.alpha = now < MERGE ? 1 : 1 - progress(now, MERGE, MERGE + 120);
    }
    if (now >= MERGE) {
      const k = progress(now, MERGE, this.length);
      this.pose.scaleX = lerp(1.6, 1, elastic(k));
      this.pose.scaleY = lerp(0.4, 1, elastic(k));
      if (this.passed(before, MERGE)) {
        sounds.play("boing");
        this.sayBack();
      }
    }
  }
}
