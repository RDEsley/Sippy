import { Container, type FederatedPointerEvent, type Graphics } from "pixi.js";

import type { Mischief, Mood, Point, Rect } from "../bridge";
import { clamp, pick, randomBetween } from "../utils/math";
import type { Effects } from "./Effects";
import { Face, type Expression } from "./Face";
import { MOOD_STYLES, type MoodStyle } from "./moods";
import { createDropletBody, createGlass, DROPLET_HEIGHT, MOUTH_POSITION } from "./placeholder";
import { SpeechBubble } from "./SpeechBubble";

/** What the pet is physically doing right now. */
type Mode = "idle" | "walking" | "dragging" | "falling";

/** What the pet is doing to the cursor, as told by the core. */
type GrabState = "none" | "sucking" | "tugging";

interface ScreenSize {
  width: number;
  height: number;
}

export interface PetOptions {
  /** Called when the user clicks the glass to confirm they drank water. */
  onDrink: () => void;
  effects: Effects;
}

const GROUND_MARGIN = 2; // px between the pet's feet and the taskbar
const EDGE_MARGIN = 70; // px the pet keeps from the screen edges when walking
const GRAVITY = 0.0025; // px per ms²
const DRAG_THRESHOLD = 4; // px the pointer must move before a press becomes a drag
const DIZZY_LANDING_SPEED = 1.2; // px per ms, roughly a drop from 300 px
const GLASS_OFFSET_X = 54;
const EYES_HEIGHT = 32;
const HOP_MS = 450;
const SQUASH_MS = 220;
const DIZZY_MS = 2200;
const SLEEP_AFTER_MS = 75_000;
const LINE_EVERY_MS = 6000;

const LINES = {
  poke: ["Hi there! 💧", "Have you had water today?", "Hehe, that tickles!", "Stay hydrated!", "Glub glub!"],
  pokeWhileWaiting: ["Don't poke me, click the glass! 🥤", "Poking won't hydrate you.", "Glass. Click. Now."],
  wakeUp: ["Huh?! I'm up! I'm up!", "Five more minutes... 😪", "I wasn't sleeping!"],
  nudge: ["Hmph!", "Shove! 😤", "Move it!", "Bonk!"],
  grab: ["Slurrrrp! 😋", "Come to mama...", "Mine now. 😈"],
  resist: ["Nuh-uh! MINE! 😤", "Hnnngh!! Let go!", "You can't escape!", "Tug-of-war? I WIN!"],
  spit: ["Ptui! 💦", "Bleh, tastes like procrastination.", "Ptooey!"],
  release: ["Nom nom. 😋", "*burp* 💧", "Delicious cursor."],
  dizzy: ["Whoa... the room is spinning 😵‍💫", "Again! ...no wait, don't."],
  drag: { calm: "Wheee! 🎈", upset: "PUT ME DOWN!! 💢" },
} as const;

/**
 * The desktop pet: owns its view and runs its own behaviour loop
 * (wandering, sleeping, being poked, dragged and dropped) on top of the
 * mood and mouse mischief it gets from the core.
 */
export class Pet {
  readonly view = new Container();

  /** Everything that trembles with the pet. */
  private readonly figure = new Container();
  private readonly body = createDropletBody();
  private readonly face = new Face();
  private readonly glass: Graphics;
  private readonly bubble = new SpeechBubble();
  private readonly effects: Effects;

  private mood: Mood = "calm";
  private style: MoodStyle = MOOD_STYLES.calm;
  private cursor: Point | null = null;
  private grab: GrabState = "none";
  private reaction: { expression: Expression; remainingMs: number } | null = null;

  private mode: Mode = "idle";
  private modeTimeMs = randomBetween(1500, 4000);
  private targetX = 0;
  private velocityY = 0;
  private clockMs = 0;

  private hopMs = 0;
  private squashMs = 0;
  private dizzyMs = 0;
  private leanKick = 0;
  private calmIdleMs = 0;
  private asleep = false;
  private nextLineMs = 0;
  private nextSteamMs = 0;
  private nextSnoreMs = 0;
  private nextStarMs = 0;

  private press: Point | null = null;
  private dragOffset: Point = { x: 0, y: 0 };
  private lastDragX = 0;

  constructor(
    stage: Container,
    private readonly screen: () => ScreenSize,
    private readonly options: PetOptions,
  ) {
    this.effects = options.effects;
    this.glass = createGlass();
    this.glass.x = GLASS_OFFSET_X;

    this.body.addChild(this.face);
    this.figure.addChild(this.body, this.glass);
    this.view.addChild(this.figure, this.bubble);
    this.view.position.set(screen().width * 0.8, this.groundY);
    this.bubble.y = -DROPLET_HEIGHT - 12;

    this.body.eventMode = "static";
    this.body.cursor = "grab";
    this.body.on("pointerdown", this.onPointerDown);

    this.glass.eventMode = "static";
    this.glass.cursor = "pointer";
    this.glass.on("pointertap", () => this.options.onDrink());

    stage.on("globalpointermove", this.onPointerMove);
    stage.on("pointerup", this.onPointerUp);
    stage.on("pointerupoutside", this.onPointerUp);

    this.applyStyle();
  }

  // --- Public API ------------------------------------------------------

  get isDragging(): boolean {
    return this.mode === "dragging";
  }

  /** Whether the pet wants frequent cursor updates. */
  get isGrabbing(): boolean {
    return this.grab !== "none";
  }

  /** The pet's clickable area (body and glass), in overlay coordinates. */
  hitbox(): Rect {
    const { x, y, width, height } = this.figure.getBounds();
    return { x, y, width, height };
  }

  /** Where the cursor ends up when the pet sucks it in. */
  mouth(): Point {
    const { x, y } = this.body.toGlobal(MOUTH_POSITION);
    return { x, y };
  }

  setMood(mood: Mood): void {
    if (mood === this.mood) return;
    this.mood = mood;
    this.style = MOOD_STYLES[mood];
    this.grab = "none";
    this.wake();
    this.applyStyle();
    this.nextLineMs = 0; // Speak up right away.
    if (mood === "calm") this.bubble.hide();
  }

  lookAt(cursor: Point): void {
    this.cursor = cursor;
  }

  /** The core announced something it is doing to the cursor. */
  onMischief(mischief: Mischief): void {
    switch (mischief.kind) {
      case "nudge":
        this.leanKick = Math.sign(mischief.dx) * 0.35;
        this.react({ eyes: "squeeze", mouth: "shout", brows: "angry", vein: true }, 450);
        if (Math.random() < 0.4) this.say(pick(LINES.nudge), 1500);
        break;
      case "grab":
        this.grab = "sucking";
        this.say(pick(LINES.grab), 2000);
        break;
      case "resist":
        this.grab = "tugging";
        this.say(pick(LINES.resist), 2500);
        break;
      case "spit":
        this.grab = "none";
        this.effects.spit(this.mouth(), mischief.dx, mischief.dy);
        this.react({ eyes: "happy", mouth: "shout", brows: "none" }, 700);
        this.say(pick(LINES.spit), 2000);
        break;
      case "release":
        this.grab = "none";
        this.react({ eyes: "happy", mouth: "grin", brows: "none" }, 1200);
        this.say(pick(LINES.release), 2000);
        break;
    }
  }

  /** Reaction to the user confirming they drank water. */
  celebrate(): void {
    this.wake();
    this.hopMs = HOP_MS;
    this.react({ eyes: "happy", mouth: "grin", brows: "none" }, 2500);
    this.effects.confetti(this.headTop());
    this.say("Yay! Thank you! 💧", 3000);
  }

  /** Reaction to the panic hotkey. */
  sulk(): void {
    this.react({ eyes: "half", mouth: "pout", brows: "annoyed" }, 2500);
    this.say("Fine... but drink some later. 😒", 3000);
  }

  update(deltaMs: number): void {
    this.clockMs += deltaMs;
    this.dizzyMs = Math.max(0, this.dizzyMs - deltaMs);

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
        break; // Position is driven by the pointer.
    }

    this.updateSleep(deltaMs);
    this.updatePose(deltaMs);
    this.updateFace(deltaMs);
    this.updateEffects(deltaMs);
    this.updateSpeech(deltaMs);
  }

  // --- Behaviour -------------------------------------------------------

  private get groundY(): number {
    return this.screen().height - GROUND_MARGIN;
  }

  private enterIdle(): void {
    this.mode = "idle";
    this.modeTimeMs = this.style.followsCursor ? 250 : randomBetween(2000, 6000);
  }

  private updateIdle(deltaMs: number): void {
    this.view.y = this.groundY; // Follows the taskbar if the screen changes.
    if (this.asleep || this.dizzyMs > 0 || this.grab !== "none") return;

    this.modeTimeMs -= deltaMs;
    if (this.modeTimeMs > 0) return;

    const width = this.screen().width;
    const wanted =
      this.style.followsCursor && this.cursor ? this.cursor.x : randomBetween(EDGE_MARGIN, width - EDGE_MARGIN);
    this.targetX = clamp(wanted, EDGE_MARGIN, width - EDGE_MARGIN);
    this.mode = "walking";
  }

  private updateWalking(deltaMs: number): void {
    this.view.y = this.groundY;
    if (this.grab !== "none") {
      this.enterIdle(); // Stand still and concentrate on slurping.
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
      this.react({ eyes: "wild", mouth: "shout", brows: "worried" }, 900);
      this.say(pick(LINES.wakeUp));
    } else if (this.mood === "calm") {
      this.react({ eyes: "happy", mouth: "grin", brows: "none" }, 700);
      this.say(pick(LINES.poke));
    } else {
      this.react({ eyes: "half", mouth: "pout", brows: "annoyed" }, 900);
      this.say(pick(LINES.pokeWhileWaiting), 2500);
    }
  }

  // --- Looks -----------------------------------------------------------

  private applyStyle(): void {
    this.glass.visible = this.style.showGlass;
  }

  private react(expression: Expression, durationMs: number): void {
    this.reaction = { expression, remainingMs: durationMs };
  }

  private say(text: string, durationMs = 2500): void {
    this.bubble.say(text, durationMs);
    this.nextLineMs = LINE_EVERY_MS;
  }

  /** Picks what the face shows, from the most to the least urgent. */
  private expression(): Expression {
    const vein = this.style.expression.vein;
    if (this.grab === "tugging") {
      return { eyes: "squeeze", mouth: "suck", brows: "angry", puffed: true, sweat: true, vein };
    }
    if (this.grab === "sucking") return { eyes: "normal", mouth: "suck", brows: "angry", puffed: true, vein };
    if (this.reaction) return this.reaction.expression;
    if (this.mode === "dragging") {
      return this.mood === "calm"
        ? { eyes: "happy", mouth: "grin", brows: "none" }
        : { eyes: "wild", mouth: "shout", brows: "angry", vein, sweat: true };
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
      const eyes = this.body.toGlobal({ x: 0, y: -EYES_HEIGHT });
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
    let shake = this.style.shake;

    if (this.mode === "idle") {
      const breath = Math.sin(this.clockMs / (this.asleep ? 900 : 400)) * (this.asleep ? 0.035 : 0.02);
      scaleY += breath;
      scaleX -= breath / 2;
      if (this.style.tapsFoot && this.grab === "none") {
        lean += Math.sin(this.clockMs / 140) > 0.3 ? 0.04 : 0; // tap, tap, tap...
      }
    } else if (this.mode === "walking") {
      offsetY -= Math.abs(Math.sin(this.clockMs / 90)) * 4;
    }

    if (this.grab !== "none") {
      const tugging = this.grab === "tugging";
      const towardsCursor = this.cursor ? (this.cursor.x - this.view.x) / (tugging ? 200 : 300) : 0;
      lean += clamp(towardsCursor, -0.3, 0.3);
      if (tugging) {
        lean += Math.sin(this.clockMs / 40) * 0.05;
        shake += 1.5;
      }
      scaleX += 0.06; // Cheeks full of air.
      scaleY -= 0.04;
    }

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
    if (this.mode !== "dragging" && this.mode !== "falling") this.body.rotation = lean;
    this.figure.position.set(randomBetween(-shake, shake), randomBetween(-shake, shake));
  }

  private updateEffects(deltaMs: number): void {
    if (this.style.steamEveryMs > 0) {
      this.nextSteamMs -= deltaMs;
      if (this.nextSteamMs <= 0) {
        this.effects.steam(this.headTop());
        this.nextSteamMs = this.style.steamEveryMs * randomBetween(0.7, 1.3);
      }
    }

    if (this.grab !== "none" && this.cursor) {
      const streaks = this.grab === "tugging" ? 2 : 1;
      for (let i = 0; i < streaks; i++) this.effects.slurp(this.cursor, this.mouth());
    }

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
    if (this.style.lines.length > 0 && this.grab === "none") {
      this.nextLineMs -= deltaMs;
      if (this.nextLineMs <= 0) this.say(pick(this.style.lines), LINE_EVERY_MS + 500);
    }

    this.bubble.update(deltaMs);
    if (!this.bubble.visible) return;
    const half = this.bubble.width / 2 + 4;
    this.bubble.x = clamp(0, half - this.view.x, this.screen().width - half - this.view.x);
  }

  private headTop(): Point {
    const { x, y } = this.body.toGlobal({ x: randomBetween(-6, 6), y: -DROPLET_HEIGHT });
    return { x, y };
  }

  // --- Input -----------------------------------------------------------

  private readonly onPointerDown = (event: FederatedPointerEvent): void => {
    this.press = { x: event.global.x, y: event.global.y };
    this.dragOffset = { x: this.view.x - event.global.x, y: this.view.y - event.global.y };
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
      this.say(this.mood === "calm" ? LINES.drag.calm : LINES.drag.upset, 1500);
    }

    this.view.x = clamp(x + this.dragOffset.x, 0, this.screen().width);
    this.view.y = clamp(y + this.dragOffset.y, DROPLET_HEIGHT, this.groundY);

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
