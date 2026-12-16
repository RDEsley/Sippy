import { Container, Graphics, Text } from "pixi.js";

import { tr } from "../shared/i18n";

const PADDING_X = 12;
const PADDING_Y = 8;
const TAIL_SIZE = 8;
const FADE_MS = 250;
const BUTTON_GAP = 6;
const BUTTON_HEIGHT = 26;
const INK = 0x23304d;
const BUBBLE_FILL = 0xfffaf0;
const BUBBLE_STROKE = { width: 2.5, color: INK, join: "round" } as const;
const FONT = "Segoe UI, Segoe UI Emoji, sans-serif";

export interface BubbleChoice {
  label: string;
  onPick: () => void;
}

/**
 * A comic-style speech bubble whose tail points down at (0, 0). It can also
 * ask a question, with answers to click.
 */
export class SpeechBubble extends Container {
  private readonly background = new Graphics();
  private readonly text = new Text({
    text: "",
    style: {
      fontFamily: FONT,
      fontSize: 14,
      fontWeight: "600",
      fill: INK,
      align: "center",
      wordWrap: true,
      wordWrapWidth: 190,
    },
  });
  private readonly buttons = new Container();
  private remainingMs = 0;
  private pop = 0;
  private asking: string | null = null;

  constructor() {
    super();
    this.addChild(this.background, this.text, this.buttons);
    this.visible = false;
  }

  /** Whether it is waiting for an answer (and so must stay clickable). */
  get hasChoices(): boolean {
    return this.visible && this.buttons.children.length > 0;
  }

  /** The tag of the question being asked, if one is open. */
  get tag(): string | null {
    return this.hasChoices ? this.asking : null;
  }

  say(text: string, durationMs = 2500): void {
    this.asking = null;
    this.clearButtons();
    this.layout(text);
    this.show(durationMs);
  }

  /** Asks a question; the bubble closes once an answer is picked. */
  ask(text: string, choices: readonly BubbleChoice[], durationMs = 15_000, tag: string | null = null): void {
    this.asking = tag;
    this.clearButtons();
    for (const choice of choices) {
      const button = new Container();
      const label = new Text({
        text: tr(choice.label),
        style: { fontFamily: FONT, fontSize: 13, fontWeight: "800", fill: INK },
      });
      const width = Math.max(44, label.width + 20);
      const background = new Graphics();
      const paint = (hover: boolean): void => {
        background
          .clear()
          .roundRect(0, 2, width, BUTTON_HEIGHT, 13)
          .fill(INK)
          .roundRect(0, hover ? -1 : 0, width, BUTTON_HEIGHT, 13)
          .fill(hover ? 0xffcc4d : 0xd9f0fc)
          .stroke({ width: 2, color: INK });
      };
      paint(false);
      label.position.set((width - label.width) / 2, (BUTTON_HEIGHT - label.height) / 2);
      button.addChild(background, label);
      button.eventMode = "static";
      button.cursor = "pointer";
      button.on("pointerover", () => paint(true));
      button.on("pointerout", () => paint(false));
      button.on("pointertap", (event) => {
        event.stopPropagation();
        this.clearButtons();
        this.hide();
        choice.onPick();
      });
      this.buttons.addChild(button);
    }
    this.layout(text);
    this.show(durationMs);
  }

  hide(): void {
    this.remainingMs = 0;
    this.visible = false;
    this.clearButtons();
  }

  update(deltaMs: number): void {
    if (!this.visible) return;
    this.remainingMs -= deltaMs;
    this.alpha = Math.min(1, Math.max(0, this.remainingMs / FADE_MS));
    // A little pop when it appears.
    this.pop = Math.min(1, this.pop + deltaMs / 160);
    const overshoot = 1 + Math.sin(this.pop * Math.PI) * 0.08;
    this.scale.set(this.pop < 1 ? (0.6 + this.pop * 0.4) * overshoot : 1);
    if (this.remainingMs <= 0) this.hide();
  }

  private show(durationMs: number): void {
    this.remainingMs = durationMs;
    this.alpha = 1;
    this.pop = this.visible ? 1 : 0;
    this.visible = true;
  }

  private clearButtons(): void {
    for (const child of this.buttons.removeChildren()) child.destroy({ children: true });
  }

  private layout(text: string): void {
    // Texts are written in English; the dictionary has the other language.
    this.text.text = tr(text);

    // Answers go in a row (or two) under the text.
    const rows: Container[][] = [[]];
    let rowWidth = 0;
    for (const button of this.buttons.children as Container[]) {
      if (rowWidth > 0 && rowWidth + button.width > 220) {
        rows.push([]);
        rowWidth = 0;
      }
      rows[rows.length - 1].push(button);
      rowWidth += button.width + BUTTON_GAP;
    }
    const hasButtons = this.buttons.children.length > 0;
    const rowWidths = rows.map((row) => row.reduce((sum, b) => sum + b.width, 0) + BUTTON_GAP * (row.length - 1));
    const buttonsHeight = hasButtons ? rows.length * (BUTTON_HEIGHT + BUTTON_GAP) + 4 : 0;

    const width = Math.max(this.text.width, ...rowWidths) + PADDING_X * 2;
    const height = this.text.height + buttonsHeight + PADDING_Y * 2;
    const top = -height - TAIL_SIZE;

    this.text.position.set(-this.text.width / 2, top + PADDING_Y);
    rows.forEach((row, r) => {
      let x = -rowWidths[r] / 2;
      const y = top + PADDING_Y + this.text.height + 8 + r * (BUTTON_HEIGHT + BUTTON_GAP);
      for (const button of row) {
        button.position.set(x, y);
        x += button.width + BUTTON_GAP;
      }
    });

    this.background
      .clear()
      // A hard, flat shadow under the bubble, like a sticker.
      .roundRect(-width / 2, top + 3, width, height, 12)
      .fill(INK)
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
  }
}
