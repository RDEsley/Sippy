import { Container, Graphics, Text } from "pixi.js";

const PADDING_X = 12;
const PADDING_Y = 8;
const TAIL_SIZE = 8;
const FADE_MS = 250;
const BUBBLE_FILL = 0xffffff;
const BUBBLE_STROKE = { width: 2, color: 0x2a8fd6, join: "round" } as const;

/** A comic-style speech bubble whose tail points down at (0, 0). */
export class SpeechBubble extends Container {
  private readonly background = new Graphics();
  private readonly text = new Text({
    text: "",
    style: {
      fontFamily: "Segoe UI, sans-serif",
      fontSize: 14,
      fontWeight: "600",
      fill: 0x1b2a4a,
      align: "center",
      wordWrap: true,
      wordWrapWidth: 180,
    },
  });
  private remainingMs = 0;

  constructor() {
    super();
    this.addChild(this.background, this.text);
    this.visible = false;
  }

  say(text: string, durationMs = 2500): void {
    this.text.text = text;

    const width = this.text.width + PADDING_X * 2;
    const height = this.text.height + PADDING_Y * 2;
    const top = -height - TAIL_SIZE;

    this.text.position.set(-this.text.width / 2, top + PADDING_Y);
    this.background
      .clear()
      .roundRect(-width / 2, top, width, height, 12)
      .fill(BUBBLE_FILL)
      .stroke(BUBBLE_STROKE)
      // The tail is filled slightly into the box to hide its border there,
      // then only its two slanted edges are outlined.
      .poly([-TAIL_SIZE, -TAIL_SIZE - 2, 0, 0, TAIL_SIZE, -TAIL_SIZE - 2])
      .fill(BUBBLE_FILL)
      .moveTo(-TAIL_SIZE, -TAIL_SIZE)
      .lineTo(0, 0)
      .lineTo(TAIL_SIZE, -TAIL_SIZE)
      .stroke(BUBBLE_STROKE);

    this.remainingMs = durationMs;
    this.alpha = 1;
    this.visible = true;
  }

  hide(): void {
    this.remainingMs = 0;
    this.visible = false;
  }

  update(deltaMs: number): void {
    if (!this.visible) return;
    this.remainingMs -= deltaMs;
    this.alpha = Math.min(1, Math.max(0, this.remainingMs / FADE_MS));
    if (this.remainingMs <= 0) this.visible = false;
  }
}
