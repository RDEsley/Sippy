import { Container, type FederatedPointerEvent } from "pixi.js";

import type { Rect } from "../bridge";
import { clamp, pick, randomBetween } from "../utils/math";
import { createDroplet, DROPLET_HEIGHT } from "./placeholder";
import { SpeechBubble } from "./SpeechBubble";

/** What the pet is physically doing right now. */
type Mode = "idle" | "walking" | "dragging" | "falling";

interface ScreenSize {
  width: number;
  height: number;
}

const GROUND_MARGIN = 2; // px between the pet's feet and the taskbar
const EDGE_MARGIN = 60; // px the pet keeps from the screen edges when walking
const WALK_SPEED = 0.06; // px per ms
const GRAVITY = 0.0025; // px per ms²
const DRAG_THRESHOLD = 4; // px the pointer must move before a press becomes a drag
const HOP_MS = 450;
const SQUASH_MS = 220;
const BLINK_MS = 140;

const POKE_LINES = [
  "Hi there! 💧",
  "Have you had water today?",
  "Hehe, that tickles!",
  "Stay hydrated!",
  "Glub glub!",
] as const;

/**
 * The desktop pet: owns its view and runs its own small behaviour loop
 * (wandering, blinking, being poked, dragged and dropped).
 */
export class Pet {
  readonly view = new Container();

  private readonly body: Container;
  private readonly eyes: Container;
  private readonly bubble = new SpeechBubble();

  private mode: Mode = "idle";
  private modeTimeMs = randomBetween(1500, 4000);
  private targetX = 0;
  private velocityY = 0;
  private clockMs = 0;

  private nextBlinkMs = randomBetween(2000, 5000);
  private blinkMs = 0;
  private hopMs = 0;
  private squashMs = 0;

  private press: { x: number; y: number } | null = null;
  private dragOffset = { x: 0, y: 0 };
  private lastDragX = 0;

  constructor(
    stage: Container,
    private readonly screen: () => ScreenSize,
  ) {
    ({ body: this.body, eyes: this.eyes } = createDroplet());
    this.bubble.position.set(0, -DROPLET_HEIGHT - 12);
    this.view.addChild(this.body, this.bubble);
    this.view.position.set(screen().width * 0.8, this.groundY);

    this.body.eventMode = "static";
    this.body.cursor = "grab";
    this.body.on("pointerdown", this.onPointerDown);
    stage.on("globalpointermove", this.onPointerMove);
    stage.on("pointerup", this.onPointerUp);
    stage.on("pointerupoutside", this.onPointerUp);
  }

  get isDragging(): boolean {
    return this.mode === "dragging";
  }

  /** The pet's clickable area, in overlay coordinates. */
  hitbox(): Rect {
    const { x, y, width, height } = this.body.getBounds();
    return { x, y, width, height };
  }

  /** Reaction to the user confirming they drank water. */
  celebrate(): void {
    this.hopMs = HOP_MS;
    this.bubble.say("Yay! Thank you! 💧");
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

    this.updateBlink(deltaMs);
    this.updatePose(deltaMs);
    this.bubble.update(deltaMs);
    this.keepBubbleOnScreen();
  }

  private get groundY(): number {
    return this.screen().height - GROUND_MARGIN;
  }

  // --- Behaviour -------------------------------------------------------

  private enterIdle(): void {
    this.mode = "idle";
    this.modeTimeMs = randomBetween(2000, 6000);
  }

  private updateIdle(deltaMs: number): void {
    this.view.y = this.groundY; // Follows the taskbar if the screen changes.
    this.modeTimeMs -= deltaMs;
    if (this.modeTimeMs > 0) return;

    this.targetX = randomBetween(EDGE_MARGIN, this.screen().width - EDGE_MARGIN);
    this.mode = "walking";
  }

  private updateWalking(deltaMs: number): void {
    this.view.y = this.groundY;
    const distance = this.targetX - this.view.x;
    const step = WALK_SPEED * deltaMs;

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
      this.enterIdle();
    }
  }

  private poke(): void {
    this.hopMs = HOP_MS;
    this.bubble.say(pick(POKE_LINES));
  }

  // --- Animation -------------------------------------------------------

  private updateBlink(deltaMs: number): void {
    this.nextBlinkMs -= deltaMs;
    if (this.nextBlinkMs <= 0) {
      this.blinkMs = BLINK_MS;
      this.nextBlinkMs = randomBetween(2500, 6000);
    }

    if (this.blinkMs > 0) {
      this.blinkMs = Math.max(0, this.blinkMs - deltaMs);
      const progress = this.blinkMs / BLINK_MS; // 1 → 0: open, shut, open
      this.eyes.scale.y = Math.max(0.1, Math.abs(progress * 2 - 1));
    } else {
      this.eyes.scale.y = 1;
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

    this.body.scale.set(scaleX, scaleY);
    this.body.y = offsetY;
  }

  private keepBubbleOnScreen(): void {
    if (!this.bubble.visible) return;
    const half = this.bubble.width / 2 + 4;
    const minX = half - this.view.x;
    const maxX = this.screen().width - half - this.view.x;
    this.bubble.x = clamp(0, minX, maxX);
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
      this.body.cursor = "grabbing";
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
