import { Container, type FederatedPointerEvent, type Graphics } from "pixi.js";

import type { Mood, Point, Rect } from "../bridge";
import { clamp, pick, randomBetween } from "../utils/math";
import { MOOD_STYLES, type MoodStyle } from "./moods";
import { createDroplet, createGlass, DROPLET_HEIGHT, type DropletParts } from "./placeholder";
import { SpeechBubble } from "./SpeechBubble";

/** What the pet is physically doing right now. */
type Mode = "idle" | "walking" | "dragging" | "falling";

interface ScreenSize {
  width: number;
  height: number;
}

export interface PetOptions {
  /** Called when the user clicks the glass to confirm they drank water. */
  onDrink: () => void;
}

const GROUND_MARGIN = 2; // px between the pet's feet and the taskbar
const EDGE_MARGIN = 70; // px the pet keeps from the screen edges when walking
const GRAVITY = 0.0025; // px per ms²
const DRAG_THRESHOLD = 4; // px the pointer must move before a press becomes a drag
const GLASS_OFFSET_X = 54;
const HOP_MS = 450;
const SQUASH_MS = 220;
const BLINK_MS = 140;
const GROWTH_EASE_MS = 400;
const LINE_EVERY_MS = 6000;

const POKE_LINES = [
  "Hi there! 💧",
  "Have you had water today?",
  "Hehe, that tickles!",
  "Stay hydrated!",
  "Glub glub!",
] as const;

/**
 * The desktop pet: owns its view and runs its own small behaviour loop
 * (wandering, blinking, being poked, dragged and dropped) on top of the
 * mood it gets from the core.
 */
export class Pet {
  readonly view = new Container();

  /** Holds everything that grows and shakes with the pet's mood. */
  private readonly figure = new Container();
  private readonly parts: DropletParts;
  private readonly glass: Graphics;
  private readonly bubble = new SpeechBubble();

  private mood: Mood = "calm";
  private style: MoodStyle = MOOD_STYLES.calm;
  private growth = 1;
  private cursor: Point | null = null;
  private nextLineMs = 0;

  private mode: Mode = "idle";
  private modeTimeMs = randomBetween(1500, 4000);
  private targetX = 0;
  private velocityY = 0;
  private clockMs = 0;

  private nextBlinkMs = randomBetween(2000, 5000);
  private blinkMs = 0;
  private hopMs = 0;
  private squashMs = 0;

  private press: Point | null = null;
  private dragOffset: Point = { x: 0, y: 0 };
  private lastDragX = 0;

  constructor(
    stage: Container,
    private readonly screen: () => ScreenSize,
    private readonly options: PetOptions,
  ) {
    this.parts = createDroplet();
    this.glass = createGlass();
    this.glass.x = GLASS_OFFSET_X;

    this.figure.addChild(this.parts.body, this.glass);
    this.view.addChild(this.figure, this.bubble);
    this.view.position.set(screen().width * 0.8, this.groundY);

    const { body } = this.parts;
    body.eventMode = "static";
    body.cursor = "grab";
    body.on("pointerdown", this.onPointerDown);

    this.glass.eventMode = "static";
    this.glass.cursor = "pointer";
    this.glass.on("pointertap", () => this.options.onDrink());

    stage.on("globalpointermove", this.onPointerMove);
    stage.on("pointerup", this.onPointerUp);
    stage.on("pointerupoutside", this.onPointerUp);

    this.applyFace();
  }

  get isDragging(): boolean {
    return this.mode === "dragging";
  }

  /** Whether the pet currently cares where the cursor is. */
  get followsCursor(): boolean {
    return this.style.followsCursor;
  }

  /** The pet's clickable area (body and glass), in overlay coordinates. */
  hitbox(): Rect {
    return toRect(this.figure.getBounds());
  }

  /** The pet's body, in overlay coordinates. */
  bodyBounds(): Rect {
    return toRect(this.parts.body.getBounds());
  }

  setMood(mood: Mood): void {
    if (mood === this.mood) return;
    this.mood = mood;
    this.style = MOOD_STYLES[mood];
    this.applyFace();
    this.nextLineMs = 0; // Speak up right away.
    if (mood === "calm") this.bubble.hide();
  }

  lookAt(cursor: Point): void {
    this.cursor = cursor;
  }

  /** Reaction to the user confirming they drank water. */
  celebrate(): void {
    this.hopMs = HOP_MS;
    this.bubble.say("Yay! Thank you! 💧", 3000);
  }

  /** Reaction to the panic hotkey. */
  sulk(): void {
    this.bubble.say("Fine... but drink some later. 😒", 3000);
  }

  update(deltaMs: number): void {
    this.clockMs += deltaMs;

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

    this.updateGrowthAndShake(deltaMs);
    this.updateBlink(deltaMs);
    this.updatePose(deltaMs);
    this.updateSpeech(deltaMs);
  }

  private get groundY(): number {
    return this.screen().height - GROUND_MARGIN;
  }

  // --- Behaviour -------------------------------------------------------

  private enterIdle(): void {
    this.mode = "idle";
    this.modeTimeMs = this.style.followsCursor ? 250 : randomBetween(2000, 6000);
  }

  private updateIdle(deltaMs: number): void {
    this.view.y = this.groundY; // Follows the taskbar if the screen changes.
    this.modeTimeMs -= deltaMs;
    if (this.modeTimeMs > 0) return;

    const margin = EDGE_MARGIN * this.growth;
    const wanted =
      this.style.followsCursor && this.cursor
        ? this.cursor.x
        : randomBetween(margin, this.screen().width - margin);
    this.targetX = clamp(wanted, margin, this.screen().width - margin);
    this.mode = "walking";
  }

  private updateWalking(deltaMs: number): void {
    this.view.y = this.groundY;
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
    this.parts.body.rotation *= 0.9;

    if (this.view.y >= this.groundY) {
      this.view.y = this.groundY;
      this.parts.body.rotation = 0;
      this.squashMs = SQUASH_MS;
      this.enterIdle();
    }
  }

  private poke(): void {
    this.hopMs = HOP_MS;
    if (this.mood === "calm") this.bubble.say(pick(POKE_LINES));
    else this.bubble.say("Don't poke me, click the glass! 🥤", 2500);
    this.nextLineMs = LINE_EVERY_MS;
  }

  // --- Animation -------------------------------------------------------

  private applyFace(): void {
    const { brows, anger, mouths } = this.parts;
    brows.visible = this.style.frowning;
    anger.alpha = this.style.anger;
    for (const [name, mouth] of Object.entries(mouths)) {
      mouth.visible = name === this.style.mouth;
    }
    this.glass.visible = this.style.showGlass;
  }

  private updateGrowthAndShake(deltaMs: number): void {
    const ease = Math.min(1, deltaMs / GROWTH_EASE_MS);
    this.growth += (this.style.growth - this.growth) * ease;
    this.figure.scale.set(this.growth);

    const shake = this.style.shake;
    this.figure.position.set(randomBetween(-shake, shake), randomBetween(-shake, shake));
    this.bubble.y = -DROPLET_HEIGHT * this.growth - 12;
  }

  private updateBlink(deltaMs: number): void {
    this.nextBlinkMs -= deltaMs;
    if (this.nextBlinkMs <= 0) {
      this.blinkMs = BLINK_MS;
      this.nextBlinkMs = randomBetween(2500, 6000);
    }

    if (this.blinkMs > 0) {
      this.blinkMs = Math.max(0, this.blinkMs - deltaMs);
      const progress = this.blinkMs / BLINK_MS; // 1 → 0: open, shut, open
      this.parts.eyes.scale.y = Math.max(0.1, Math.abs(progress * 2 - 1));
    } else {
      this.parts.eyes.scale.y = 1;
    }
  }

  /** Combines breathing, walking bob, squash and hop into one pose. */
  private updatePose(deltaMs: number): void {
    let scaleX = 1;
    let scaleY = 1;
    let offsetY = 0;

    if (this.mode === "idle") {
      const breath = Math.sin(this.clockMs / 400) * 0.02;
      scaleY += breath;
      scaleX -= breath / 2;
    } else if (this.mode === "walking") {
      offsetY -= Math.abs(Math.sin(this.clockMs / 90)) * 4;
    }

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

    this.parts.body.scale.set(scaleX, scaleY);
    this.parts.body.y = offsetY;
  }

  private updateSpeech(deltaMs: number): void {
    if (this.style.lines.length > 0) {
      this.nextLineMs -= deltaMs;
      if (this.nextLineMs <= 0) {
        this.bubble.say(pick(this.style.lines), LINE_EVERY_MS + 500);
        this.nextLineMs = LINE_EVERY_MS;
      }
    }

    this.bubble.update(deltaMs);
    if (!this.bubble.visible) return;
    const half = this.bubble.width / 2 + 4;
    this.bubble.x = clamp(0, half - this.view.x, this.screen().width - half - this.view.x);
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
      this.lastDragX = x;
      this.parts.body.cursor = "grabbing";
    }

    this.view.x = clamp(x + this.dragOffset.x, 0, this.screen().width);
    this.view.y = clamp(y + this.dragOffset.y, DROPLET_HEIGHT * this.growth, this.groundY);

    // Swing like a pendulum in the direction of movement.
    const swing = clamp((x - this.lastDragX) * 0.03, -0.5, 0.5);
    this.parts.body.rotation += (swing - this.parts.body.rotation) * 0.3;
    this.lastDragX = x;
  };

  private readonly onPointerUp = (): void => {
    if (!this.press) return;
    this.press = null;

    if (this.mode === "dragging") {
      this.mode = "falling";
      this.velocityY = 0;
      this.parts.body.cursor = "grab";
    } else {
      this.poke();
    }
  };
}

function toRect({ x, y, width, height }: Rect): Rect {
  return { x, y, width, height };
}
