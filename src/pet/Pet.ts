import { Container, type FederatedPointerEvent, type Graphics } from "pixi.js";

import type { Mischief, Mood, Point, Rect } from "../shared/bridge";
import type { ScreenLayout } from "../overlay/screens";
import { clamp, pick, randomBetween } from "../shared/math";
import { createGlass, createSwallowedCursor, type Character } from "./characters";
import type { Effects } from "./Effects";
import { Face, type Expression } from "./Face";
import { MOOD_STYLES, type MoodStyle } from "./moods";
import { SpeechBubble } from "./SpeechBubble";

/** What the pet is physically doing right now. */
type Mode = "idle" | "walking" | "dragging" | "falling" | "carried";

/**
 * What the pet is doing to the cursor, as told by the core:
 * inhaling it, carrying it in its belly, or too heavy to move with it.
 */
type Belly = "empty" | "inhaling" | "full" | "heavy";

export interface PetOptions {
  effects: Effects;
  /** Called when the user clicks the glass to confirm they drank water. */
  onDrink: () => void;
  /** Called on a right click on the pet. */
  onOpenSettings: () => void;
}

const GROUND_MARGIN = 2; // px between the pet's feet and the taskbar
const EDGE_MARGIN = 70; // px the pet keeps from the screen edges when walking
const GRAVITY = 0.0025; // px per ms²
const DRAG_THRESHOLD = 4; // px the pointer must move before a press becomes a drag
const DIZZY_LANDING_SPEED = 1.2; // px per ms, roughly a drop from 300 px
const GLASS_OFFSET_X = 18; // px between the body's edge and the glass
const HOP_MS = 450;
const SQUASH_MS = 220;
const DIZZY_MS = 2200;
const SLEEP_AFTER_MS = 75_000;
const LINE_EVERY_MS = 6000;
const PET_STROKES = 3; // back-and-forth strokes that count as petting
const PET_WINDOW_MS = 1200;

const LINES = {
  poke: ["Hi there! 💧", "Have you had water today?", "Hehe, that tickles!", "Stay hydrated!", "Glub glub!"],
  pokeWhileWaiting: ["Don't poke me, click the glass! 🥤", "Poking won't hydrate you.", "Glass. Click. Please?"],
  petted: ["Hehe ♥", "Mmm, more pats!", "*happy wobble*", "You're my favourite human ♥"],
  wakeUp: ["Huh?! I'm up! I'm up!", "Five more minutes... 😪", "I wasn't sleeping!"],
  nudge: ["Boop!", "Oops! 😏", "Shove!", "Hehe, slippery mouse!"],
  inhale: ["Hhhhhhhhhh!! 😮", "Come here, little cursor...", "Aaaaah-"],
  swallow: ["Gulp! You're in my belly now 😋\nMove the mouse, I dare you.", "Gulp! 😋 Wanna go for a ride?"],
  heavy: ["Too heavy to lift now! 😝", "Nope. Not moving. I'm a rock now.", "Second helping! Can't. Move. 🤤"],
  struggle: ["Nope! 😝", "Hnngh... nope!", "Too full!", "Not budging!"],
  carried: ["Wheee! 🎈", "Faster! Faster!", "Whoa, where are we going?"],
  spit: ["Ptui! 💦", "Bleh, tastes like procrastination.", "*burp* Here, have it back."],
  release: ["Aww, it got away...", "Next time, cursor. Next time."],
  dizzy: ["Whoa... the room is spinning 😵‍💫", "Again! ...no wait, don't."],
  drag: { calm: "Wheee! 🎈", waiting: "Carry me to the water! 💧" },
} as const;

/**
 * The desktop pet: owns its view and runs its own behaviour loop
 * (wandering between monitors, sleeping, being poked, petted, dragged and
 * dropped) on top of the mood and mouse mischief it gets from the core.
 */
export class Pet {
  readonly view = new Container();

  /** The body and the glass, scaled together. */
  private readonly figure = new Container();
  private body = new Container();
  private face!: Face;
  private readonly glass: Graphics;
  private readonly swallowed = createSwallowedCursor();
  private readonly bubble = new SpeechBubble();
  private readonly effects: Effects;
  private character!: Character;

  private mood: Mood = "calm";
  private style: MoodStyle = MOOD_STYLES.calm;
  private cursor: Point | null = null;
  private belly: Belly = "empty";
  private reaction: { expression: Expression; remainingMs: number } | null = null;
  private speech = true;

  private mode: Mode = "idle";
  private modeTimeMs = randomBetween(1500, 4000);
  private targetX = 0;
  private velocityY = 0;
  private clockMs = 0;

  private hopMs = 0;
  private squashMs = 0;
  private dizzyMs = 0;
  private leanKick = 0;
  private wobbleMs = 0;
  private calmIdleMs = 0;
  private asleep = false;
  private nextLineMs = 0;
  private nextSnoreMs = 0;
  private nextStarMs = 0;

  private press: Point | null = null;
  private dragOffset: Point = { x: 0, y: 0 };
  private lastDragX = 0;
  private strokes: { direction: number; lastX: number; times: number[] } = { direction: 0, lastX: 0, times: [] };

  constructor(
    stage: Container,
    private readonly screens: ScreenLayout,
    character: Character,
    private readonly options: PetOptions,
  ) {
    this.effects = options.effects;
    this.glass = createGlass();
    this.glass.eventMode = "static";
    this.glass.cursor = "pointer";
    this.glass.on("pointertap", () => this.options.onDrink());
    this.swallowed.visible = false;

    this.figure.addChild(this.glass);
    this.view.addChild(this.figure, this.bubble);
    this.setCharacter(character);

    const start = this.screens.randomX(0, EDGE_MARGIN);
    this.view.position.set(start, this.screens.groundAt(start) - GROUND_MARGIN);

    stage.on("globalpointermove", this.onPointerMove);
    stage.on("pointerup", this.onPointerUp);
    stage.on("pointerupoutside", this.onPointerUp);
  }

  // --- Public API ------------------------------------------------------

  get isDragging(): boolean {
    return this.mode === "dragging";
  }

  /** Whether the pet is busy with the cursor and wants frequent updates. */
  get isGrabbing(): boolean {
    return this.belly !== "empty";
  }

  /** Whether the cursor is in the pet's belly (and so should be hidden). */
  get hasCursorInside(): boolean {
    return this.belly === "full" || this.belly === "heavy";
  }

  /** The pet's clickable area (body and glass), in overlay coordinates. */
  hitbox(): Rect {
    const { x, y, width, height } = this.figure.getBounds();
    return { x, y, width, height };
  }

  /** Where the cursor ends up when the pet swallows it. */
  mouth(): Point {
    const { x, y } = this.body.toGlobal(this.character.mouth);
    return { x, y };
  }

  setCharacter(character: Character): void {
    if (character === this.character) return;
    const previous = this.body;
    this.character = character;

    // The swallowed cursor is kept across characters: take it out first, or
    // destroying the old body would destroy it too and the new pet would
    // never render (adding a destroyed child throws).
    if (previous) {
      previous.removeChild(this.swallowed);
      previous.destroy({ children: true });
    }
    this.body = character.drawBody();
    this.face = new Face(character.face);
    this.body.addChild(this.face, this.swallowed);
    this.swallowed.position.set(character.belly.x, character.belly.y);
    this.figure.addChildAt(this.body, 0);

    this.body.eventMode = "static";
    this.body.cursor = "grab";
    this.body.on("pointerdown", this.onPointerDown);
    this.body.on("pointermove", this.onStroke);
    this.body.on("rightclick", () => this.options.onOpenSettings());

    this.layout();
  }

  setScale(scale: number): void {
    this.figure.scale.set(clamp(scale, 0.5, 2));
    this.layout();
  }

  setSpeechBubbles(enabled: boolean): void {
    this.speech = enabled;
    if (!enabled) this.bubble.hide();
  }

  setMood(mood: Mood): void {
    if (mood === this.mood) return;
    this.mood = mood;
    this.style = MOOD_STYLES[mood];
    this.wake();
    this.glass.visible = this.style.showGlass;
    this.nextLineMs = 0; // Speak up right away.
    if (mood === "calm") {
      this.bubble.hide();
      this.digest();
    }
  }

  lookAt(cursor: Point): void {
    this.cursor = cursor;
  }

  /** The core announced something it is doing to the cursor. */
  onMischief(mischief: Mischief): void {
    switch (mischief.kind) {
      case "nudge":
        this.leanKick = Math.sign(mischief.dx) * 0.35;
        this.react({ eyes: "squeeze", mouth: "grin", brows: "sly" }, 500);
        if (Math.random() < 0.4) this.say(pick(LINES.nudge), 1500);
        break;
      case "inhale":
        this.belly = "inhaling";
        this.wake();
        this.say(pick(LINES.inhale), 1500);
        break;
      case "swallow":
        this.belly = mischief.heavy ? "heavy" : "full";
        this.swallowed.visible = true;
        this.squashMs = SQUASH_MS;
        this.mode = mischief.heavy ? "idle" : "carried";
        this.say(mischief.heavy ? pick(LINES.heavy) : pick(LINES.swallow), 3000);
        break;
      case "carry":
        this.carryTo(mischief);
        break;
      case "struggle":
        this.wobbleMs = 500;
        this.react({ eyes: "squeeze", mouth: "full", brows: "none", puffed: true, sweat: true }, 600);
        if (Math.random() < 0.5) this.say(pick(LINES.struggle), 1200);
        break;
      case "spit":
        this.effects.spit(this.mouth(), mischief.dx, mischief.dy);
        this.effects.burp(this.mouth());
        this.react({ eyes: "happy", mouth: "shout", brows: "none" }, 700);
        this.say(pick(LINES.spit), 2000);
        this.digest();
        break;
      case "release":
        if (this.belly === "inhaling") this.say(pick(LINES.release), 2000);
        this.digest();
        break;
    }
  }

  /** Reaction to the user confirming they drank water. */
  celebrate(today: number, goal: number): void {
    this.wake();
    this.digest();
    this.hopMs = HOP_MS;
    this.react({ eyes: "happy", mouth: "grin", brows: "none" }, 2500);
    this.effects.confetti(this.headTop());
    if (today === goal) {
      this.effects.confetti(this.headTop());
      this.say(`Daily goal reached! ${today}/${goal} 🏆`, 4000);
    } else {
      this.say(`Yay! Thank you! 💧 ${today}/${goal} today`, 3000);
    }
  }

  /** Says something important, with a happy hop. */
  announce(text: string): void {
    this.wake();
    this.hopMs = HOP_MS;
    this.react({ eyes: "sparkle", mouth: "grin", brows: "none" }, 2000);
    this.say(text, 6000);
  }

  /** Reaction to the panic hotkey. */
  sulk(): void {
    this.digest();
    this.react({ eyes: "half", mouth: "pout", brows: "worried", puffed: true }, 2500);
    this.say("Fine... but drink some later. 😗", 3000);
  }

  update(deltaMs: number): void {
    this.clockMs += deltaMs;
    this.dizzyMs = Math.max(0, this.dizzyMs - deltaMs);
    this.wobbleMs = Math.max(0, this.wobbleMs - deltaMs);

    switch (this.mode) {
      case "idle":
        this.updateIdle(deltaMs);
        break;
      case "walking":
        this.updateWalking(deltaMs);
        break;
      case "falling":
        this.updateFalling(deltaMs);
        break;
      case "dragging":
      case "carried":
        break; // Position is driven by the pointer or the core.
    }

    this.updateSleep(deltaMs);
    this.updatePose(deltaMs);
    this.updateFace(deltaMs);
    this.updateEffects(deltaMs);
    this.updateSpeech(deltaMs);
  }

  // --- Behaviour -------------------------------------------------------

  private get groundY(): number {
    return this.screens.groundAt(this.view.x) - GROUND_MARGIN;
  }

  private get height(): number {
    return this.character.height * this.figure.scale.y;
  }

  /** Places the glass and the bubble around the current character and size. */
  private layout(): void {
    this.glass.x = this.body.getLocalBounds().maxX + GLASS_OFFSET_X;
    this.bubble.y = -this.height - 12;
  }

  private enterIdle(): void {
    this.mode = "idle";
    this.modeTimeMs = this.style.followsCursor ? 250 : randomBetween(2000, 6000);
  }

  private updateIdle(deltaMs: number): void {
    this.view.y = this.groundY; // Follows the taskbar if the screen changes.
    if (this.asleep || this.dizzyMs > 0 || this.belly !== "empty") return;

    this.modeTimeMs -= deltaMs;
    if (this.modeTimeMs > 0) return;

    // Now and then a calm pet does a little hop instead of walking.
    if (this.mood === "calm" && Math.random() < 0.15) {
      this.hopMs = HOP_MS;
      this.enterIdle();
      return;
    }

    const span = this.screens.span;
    const wanted =
      this.style.followsCursor && this.cursor ? this.cursor.x : this.screens.randomX(this.view.x, EDGE_MARGIN);
    this.targetX = clamp(wanted, span.left + EDGE_MARGIN, span.right - EDGE_MARGIN);
    this.mode = "walking";
  }

  private updateWalking(deltaMs: number): void {
    if (this.belly !== "empty") {
      this.enterIdle(); // Stand still and concentrate on eating.
      return;
    }

    const distance = this.targetX - this.view.x;
    const step = this.style.walkSpeed * deltaMs;
    if (Math.abs(distance) <= step) {
      this.view.x = this.targetX;
      this.enterIdle();
    } else {
      this.view.x += Math.sign(distance) * step;
    }

    // Walking onto another monitor: fall if its floor is lower.
    if (this.groundY > this.view.y + 1) {
      this.mode = "falling";
      this.velocityY = 0;
    } else {
      this.view.y = this.groundY;
    }
  }

  private updateFalling(deltaMs: number): void {
    this.velocityY += GRAVITY * deltaMs;
    this.view.y += this.velocityY * deltaMs;
    this.body.rotation *= 0.9;

    if (this.view.y >= this.groundY) {
      this.view.y = this.groundY;
      this.body.rotation = 0;
      this.squashMs = SQUASH_MS;
      if (this.velocityY > DIZZY_LANDING_SPEED) {
        this.dizzyMs = DIZZY_MS;
        this.say(pick(LINES.dizzy), 2200);
      }
      this.enterIdle();
    }
  }

  /** The cursor is in the belly: the core moves the pet with the mouse. */
  private carryTo(target: Point): void {
    const mouth = this.mouth();
    const dx = target.x - mouth.x;
    if (this.belly === "full") {
      if (this.mode !== "carried") this.mode = "carried";
      this.view.x += dx;
      this.view.y = Math.min(this.view.y + target.y - mouth.y, this.groundY);
      const swing = clamp(dx * 0.04, -0.5, 0.5);
      this.body.rotation += (swing - this.body.rotation) * 0.3;
      if (Math.random() < 0.01) this.say(pick(LINES.carried), 1500);
    } else if (this.belly === "heavy") {
      this.view.x += dx; // Waddles sideways, but never leaves the floor.
      this.view.y = this.groundY;
    }
  }

  /** Back to an empty belly; a pet left in the air falls down. */
  private digest(): void {
    this.belly = "empty";
    this.swallowed.visible = false;
    if (this.mode === "carried" || this.view.y < this.groundY - 1) {
      this.mode = "falling";
      this.velocityY = 0;
    }
  }

  /** A calm pet left alone long enough dozes off. */
  private updateSleep(deltaMs: number): void {
    const resting = this.mood === "calm" && this.mode === "idle" && !this.reaction;
    this.calmIdleMs = resting ? this.calmIdleMs + deltaMs : 0;
    if (this.calmIdleMs > SLEEP_AFTER_MS) this.asleep = true;
  }

  private wake(): void {
    this.asleep = false;
    this.calmIdleMs = 0;
  }

  private poke(): void {
    this.hopMs = HOP_MS;
    if (this.asleep) {
      this.wake();
      this.react({ eyes: "wide", mouth: "shout", brows: "worried" }, 900);
      this.say(pick(LINES.wakeUp));
    } else if (this.mood === "calm") {
      this.react({ eyes: "happy", mouth: "grin", brows: "none" }, 700);
      this.say(pick(LINES.poke));
    } else {
      this.react({ eyes: "half", mouth: "pout", brows: "worried", puffed: true }, 900);
      this.say(pick(LINES.pokeWhileWaiting), 2500);
    }
  }

  private petted(): void {
    this.wake();
    this.react({ eyes: "happy", mouth: "grin", brows: "none" }, 1500);
    for (let i = 0; i < 2; i++) {
      const head = this.headTop();
      this.effects.heart({ x: head.x + randomBetween(-20, 20), y: head.y });
    }
    if (Math.random() < 0.5) this.say(pick(LINES.petted), 1500);
  }

  // --- Looks -----------------------------------------------------------

  private react(expression: Expression, durationMs: number): void {
    this.reaction = { expression, remainingMs: durationMs };
  }

  private say(text: string, durationMs = 2500): void {
    this.nextLineMs = LINE_EVERY_MS;
    if (this.speech) this.bubble.say(text, durationMs);
  }

  /** Picks what the face shows, from the most to the least urgent. */
  private expression(): Expression {
    if (this.belly === "inhaling") return { eyes: "squeeze", mouth: "inhale", brows: "none" };
    if (this.reaction) return this.reaction.expression;
    if (this.belly === "full") return { eyes: "happy", mouth: "full", brows: "none", puffed: true };
    if (this.belly === "heavy") return { eyes: "half", mouth: "full", brows: "sly", puffed: true };
    if (this.mode === "dragging") {
      return this.mood === "calm"
        ? { eyes: "happy", mouth: "grin", brows: "none" }
        : { eyes: "wide", mouth: "shout", brows: "worried", sweat: true };
    }
    if (this.dizzyMs > 0) return { eyes: "dizzy", mouth: "flat", brows: "none" };
    if (this.asleep) return { eyes: "closed", mouth: "smile", brows: "none" };
    return this.style.expression;
  }

  private updateFace(deltaMs: number): void {
    if (this.reaction) {
      this.reaction.remainingMs -= deltaMs;
      if (this.reaction.remainingMs <= 0) this.reaction = null;
    }
    this.face.show(this.expression());

    // Keep an eye on the cursor, unless sleeping.
    if (this.cursor && !this.asleep) {
      const eyes = this.body.toGlobal({ x: 0, y: this.character.face.eyesY });
      this.face.look(clamp((this.cursor.x - eyes.x) / 150, -1, 1), clamp((this.cursor.y - eyes.y) / 150, -1, 1));
    } else {
      this.face.look(0, 0);
    }
    this.face.update(deltaMs);
  }

  /** Combines breathing, walking, squash, hop and leaning into one pose. */
  private updatePose(deltaMs: number): void {
    let scaleX = 1;
    let scaleY = 1;
    let offsetY = 0;
    let lean = 0;

    if (this.mode === "idle") {
      const breath = Math.sin(this.clockMs / (this.asleep ? 900 : 400)) * (this.asleep ? 0.035 : 0.02);
      scaleY += breath;
      scaleX -= breath / 2;
      if (this.belly === "empty") {
        if (this.style.tapsFoot) lean += Math.sin(this.clockMs / 140) > 0.3 ? 0.04 : 0; // tap, tap, tap...
        if (this.style.bounces) offsetY -= Math.max(0, Math.sin(this.clockMs / 160)) * 3;
      }
    } else if (this.mode === "walking") {
      offsetY -= Math.abs(Math.sin(this.clockMs / 90)) * 4;
    }

    if (this.belly === "inhaling") {
      // Leaning in with the mouth wide open, wobbling with effort.
      const towardsCursor = this.cursor ? (this.cursor.x - this.view.x) / 250 : 0;
      lean += clamp(towardsCursor, -0.3, 0.3) + Math.sin(this.clockMs / 45) * 0.03;
      scaleX += 0.05;
    } else if (this.belly !== "empty") {
      // A round, full belly.
      scaleX += 0.1;
      scaleY -= 0.05;
    }

    if (this.wobbleMs > 0) lean += Math.sin(this.clockMs / 35) * 0.08;
    if (this.dizzyMs > 0) lean += Math.sin(this.clockMs / 100) * 0.12;

    this.leanKick *= Math.pow(0.002, deltaMs / 1000); // Fades out in a fraction of a second.
    lean += this.leanKick;

    if (this.squashMs > 0) {
      this.squashMs = Math.max(0, this.squashMs - deltaMs);
      const strength = this.squashMs / SQUASH_MS;
      scaleY -= 0.25 * strength;
      scaleX += 0.2 * strength;
    }

    if (this.hopMs > 0) {
      this.hopMs = Math.max(0, this.hopMs - deltaMs);
      const progress = 1 - this.hopMs / HOP_MS;
      offsetY -= Math.sin(progress * Math.PI) * 28;
      if (this.hopMs === 0) this.squashMs = SQUASH_MS * 0.6; // Landing.
    }

    this.body.scale.set(scaleX, scaleY);
    this.body.y = offsetY;
    if (this.mode !== "dragging" && this.mode !== "falling" && this.mode !== "carried") this.body.rotation = lean;
  }

  private updateEffects(deltaMs: number): void {
    if (this.asleep) {
      this.nextSnoreMs -= deltaMs;
      if (this.nextSnoreMs <= 0) {
        const head = this.headTop();
        this.effects.snore({ x: head.x + 18, y: head.y + 10 });
        this.nextSnoreMs = 1400;
      }
    }

    if (this.dizzyMs > 0) {
      this.nextStarMs -= deltaMs;
      if (this.nextStarMs <= 0) {
        const head = this.headTop();
        this.effects.star({ x: head.x + randomBetween(-25, 25), y: head.y + randomBetween(-5, 10) });
        this.nextStarMs = 150;
      }
    }
  }

  private updateSpeech(deltaMs: number): void {
    if (this.style.lines.length > 0 && this.belly === "empty") {
      this.nextLineMs -= deltaMs;
      if (this.nextLineMs <= 0) this.say(pick(this.style.lines), LINE_EVERY_MS + 500);
    }

    this.bubble.update(deltaMs);
    if (!this.bubble.visible) return;
    // Keep the bubble on the monitor the pet is on.
    const area = this.screens.areaAt(this.view.x);
    const half = this.bubble.width / 2 + 4;
    this.bubble.x = clamp(0, area.x + half - this.view.x, area.x + area.width - half - this.view.x);
  }

  private headTop(): Point {
    const { x, y } = this.body.toGlobal({ x: randomBetween(-6, 6), y: -this.character.height });
    return { x, y };
  }

  // --- Input -----------------------------------------------------------

  private readonly onPointerDown = (event: FederatedPointerEvent): void => {
    if (event.button !== 0 || this.belly !== "empty") return;
    this.press = { x: event.global.x, y: event.global.y };
    this.dragOffset = { x: this.view.x - event.global.x, y: this.view.y - event.global.y };
  };

  /** Rubbing the cursor back and forth over the pet pets it. */
  private readonly onStroke = (event: FederatedPointerEvent): void => {
    if (this.press || this.belly !== "empty") return;
    const x = event.global.x;
    const direction = Math.sign(x - this.strokes.lastX);
    if (Math.abs(x - this.strokes.lastX) < 6) return;
    this.strokes.lastX = x;
    if (direction === this.strokes.direction) return;

    this.strokes.direction = direction;
    const now = this.clockMs;
    this.strokes.times = [...this.strokes.times.filter((time) => now - time < PET_WINDOW_MS), now];
    if (this.strokes.times.length >= PET_STROKES * 2) {
      this.strokes.times = [];
      this.petted();
    }
  };

  private readonly onPointerMove = (event: FederatedPointerEvent): void => {
    if (!this.press) return;
    const { x, y } = event.global;

    if (this.mode !== "dragging") {
      if (Math.hypot(x - this.press.x, y - this.press.y) < DRAG_THRESHOLD) return;
      this.mode = "dragging";
      this.hopMs = 0;
      this.dizzyMs = 0;
      this.lastDragX = x;
      this.wake();
      this.body.cursor = "grabbing";
      this.say(this.mood === "calm" ? LINES.drag.calm : LINES.drag.waiting, 1500);
    }

    const span = this.screens.span;
    this.view.x = clamp(x + this.dragOffset.x, span.left, span.right);
    this.view.y = clamp(y + this.dragOffset.y, this.height, this.groundY);

    // Swing like a pendulum in the direction of movement.
    const swing = clamp((x - this.lastDragX) * 0.03, -0.5, 0.5);
    this.body.rotation += (swing - this.body.rotation) * 0.3;
    this.lastDragX = x;
  };

  private readonly onPointerUp = (): void => {
    if (!this.press) return;
    this.press = null;

    if (this.mode === "dragging") {
      this.mode = "falling";
      this.velocityY = 0;
      this.body.cursor = "grab";
    } else {
      this.poke();
    }
  };
}
