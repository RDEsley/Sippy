import { Container, Graphics, Text } from "pixi.js";

import { tr } from "../shared/i18n";

const PADDING_X = 12;
const PADDING_Y = 8;
const TAIL_SIZE = 8;
const FADE_MS = 250;
const BUTTON_GAP = 6;
const BUTTON_HEIGHT = 27;
/** How far a button stands off the bubble, and so how far it sinks when pressed. */
const BUTTON_LIP = 3;
const INK = 0x23304d;
/** The usual, almost white bubble. */
export const BUBBLE_FILL = 0xfffaf0;
const BUBBLE_STROKE = { width: 2.5, color: INK, join: "round" } as const;
const FONT = "Segoe UI, Segoe UI Emoji, sans-serif";
/** Answers always sit side by side; past this width they get more compact. */
const ROW_WIDTH = 300;
/** Short lines wrap here; little stories get a wider bubble, so it isn't a tall column. */
const LINE_WIDTH = 190;
const STORY_WIDTH = 290;
const STORY_LENGTH = 110;
const MUTE_RADIUS = 8;
/** Two clicks this close together dismiss a line early. */
const DOUBLE_CLICK_MS = 400;
/** Lines waiting their turn; past this many, the oldest is dropped. */
const MAX_QUEUED = 3;
/** Once let go, a line stays at least this long: no vanishing the moment the cursor slips off. */
const AFTER_HOLD_MS = 1200;
/** A waiting line about something that just happened goes stale after this long. */
const STALE_MS = 10_000;

export interface BubbleChoice {
  label: string;
  onPick: () => void;
  /** A yes stands out, a no stays quiet; anything else is just one of the answers. */
  kind?: "yes" | "no";
}

/** Face, face under the cursor, side edge and lettering of each kind of button. */
export const BUTTON_LOOKS = {
  yes: { fill: 0x2f8fe8, hover: 0x4aa8ff, edge: 0x1b5e9e, text: 0xffffff },
  no: { fill: 0xffffff, hover: 0xffe1e1, edge: 0xaab3c9, text: INK },
  answer: { fill: 0xffffff, hover: 0xffe08a, edge: 0x8b9cc2, text: INK },
} as const;

/** A line or question waiting for the one on screen to finish. */
interface Queued {
  text: string;
  durationMs: number;
  onMute?: () => void;
  choices?: readonly BubbleChoice[];
  tag: string | null;
  /** The bubble's color. */
  fill: number;
  queuedAt: number;
}

/**
 * A comic-style speech bubble whose tail points down at (0, 0). It can also
 * ask a question, with answers to click.
 *
 * Whatever it says stays up for its whole time, so it can be read to the
 * end: anything said meanwhile waits its turn, and it lingers for as long as
 * it's `held`. Only a double click on the bubble (or the pet's menu opening,
 * or the pet going away) cuts a line short.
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
      wordWrapWidth: LINE_WIDTH,
    },
  });
  private readonly buttons = new Container();
  private remainingMs = 0;
  private pop = 0;
  private asking: string | null = null;
  /** The little × that asks the pet never to say a line again. */
  private readonly mute = new Container();
  private readonly muteHint = new Text({
    text: "",
    style: { fontFamily: FONT, fontSize: 11, fontWeight: "700", fill: 0xffffff },
  });
  private onMute: (() => void) | null = null;
  /** Being read (the cursor is on it): time stands still for it. */
  held = false;
  private readonly queue: Queued[] = [];
  private lastTapAt = -Infinity;
  /** Told whenever a line or question actually shows up, with how long it stays. */
  onShow: ((text: string, durationMs: number) => void) | null = null;

  /** Told when the user double-clicks it away. */
  onDismiss: (() => void) | null = null;

  constructor() {
    super();
    this.addChild(this.background, this.text, this.buttons, this.mute);
    this.visible = false;
    this.eventMode = "static";
    this.on("pointertap", () => {
      const now = performance.now();
      if (now - this.lastTapAt < DOUBLE_CLICK_MS) {
        this.lastTapAt = -Infinity;
        this.dismiss();
      } else this.lastTapAt = now;
    });
    this.buildMute();
  }

  /** Whether it catches clicks: always while showing, since a double click dismisses it. */
  get clickable(): boolean {
    return this.visible;
  }

  /** Whether something is on screen or waiting to be. */
  get busy(): boolean {
    return this.visible || this.queue.length > 0;
  }

  /** Whether it is waiting for an answer (and so must stay clickable). */
  get hasChoices(): boolean {
    return this.visible && this.buttons.children.length > 0;
  }

  /** The tag of the question being asked, if one is open. */
  get tag(): string | null {
    return this.hasChoices ? this.asking : null;
  }

  /**
   * Says something. With `onMute`, a small × in the corner lets the user ask
   * for that line never to come back.
   */
  say(text: string, durationMs = 2500, onMute?: () => void, fill: number = BUBBLE_FILL): void {
    if (this.enqueue({ text, durationMs, onMute, tag: null, fill, queuedAt: performance.now() })) return;
    this.showLine(text, durationMs, onMute, fill);
  }

  private showLine(text: string, durationMs: number, onMute: (() => void) | undefined, fill: number): void {
    this.asking = null;
    this.clearButtons();
    this.onMute = onMute ?? null;
    this.layout(text, fill);
    this.show(text, durationMs);
  }

  /** Asks a question; the bubble closes once an answer is picked. */
  ask(
    text: string,
    choices: readonly BubbleChoice[],
    durationMs = 15_000,
    tag: string | null = null,
    fill: number = BUBBLE_FILL,
  ): void {
    if (this.enqueue({ text, durationMs, choices, tag, fill, queuedAt: performance.now() })) return;
    this.showQuestion(text, choices, durationMs, tag, fill);
  }

  private showQuestion(
    text: string,
    choices: readonly BubbleChoice[],
    durationMs: number,
    tag: string | null,
    fill: number,
  ): void {
    this.asking = tag;
    this.onMute = null;
    this.clearButtons();
    this.addButtons(choices, false);
    // Long answers: smaller and tighter, but still side by side.
    if (this.buttons.width > ROW_WIDTH) {
      this.clearButtons();
      this.addButtons(choices, true);
    }
    this.layout(text, fill);
    this.show(text, durationMs);
  }

  /** Puts it in line if something is still showing. Questions go before plain lines. */
  private enqueue(item: Queued): boolean {
    if (!this.visible) return false;
    // A reminder asks again until it's answered: once in line is enough.
    if (item.tag !== null && this.queue.some((queued) => queued.tag === item.tag)) return true;
    if (item.choices) {
      const firstLine = this.queue.findIndex((queued) => !queued.choices);
      this.queue.splice(firstLine < 0 ? this.queue.length : firstLine, 0, item);
    } else this.queue.push(item);
    while (this.queue.length > MAX_QUEUED) {
      const oldestLine = this.queue.findIndex((queued) => !queued.choices);
      this.queue.splice(oldestLine < 0 ? 0 : oldestLine, 1);
    }
    return true;
  }

  /** Shows whatever is next in line, skipping lines about things long past. */
  private next(): void {
    const now = performance.now();
    while (this.queue.length > 0) {
      const item = this.queue.shift()!;
      if (item.choices) return this.showQuestion(item.text, item.choices, item.durationMs, item.tag, item.fill);
      if (now - item.queuedAt <= STALE_MS) return this.showLine(item.text, item.durationMs, item.onMute, item.fill);
    }
  }

  /** Forgets a waiting question, e.g. a reminder that was deleted meanwhile. */
  drop(tag: string): void {
    for (let i = this.queue.length - 1; i >= 0; i--) if (this.queue[i].tag === tag) this.queue.splice(i, 1);
  }

  private addButtons(choices: readonly BubbleChoice[], compact: boolean): void {
    let x = 0;
    for (const choice of choices) {
      const button = new Container();
      const look = BUTTON_LOOKS[choice.kind ?? "answer"];
      const label = new Text({
        text: tr(choice.label),
        style: { fontFamily: FONT, fontSize: compact ? 11.5 : 13, fontWeight: "800", fill: look.text },
      });
      // A yes or a no is one short word: it gets room to be easy to hit.
      const least = choice.kind ? 58 : compact ? 36 : 44;
      const width = Math.max(least, label.width + (compact ? 12 : 22));
      const background = new Graphics();
      const radius = BUTTON_HEIGHT / 2;
      const paint = (state: "rest" | "over" | "down"): void => {
        const lift = state === "down" ? BUTTON_LIP - 1 : state === "over" ? -1 : 0;
        background
          .clear()
          .roundRect(0, BUTTON_LIP, width, BUTTON_HEIGHT, radius)
          .fill(look.edge)
          .stroke({ width: 1.6, color: INK })
          .roundRect(0, lift, width, BUTTON_HEIGHT, radius)
          .fill(state === "rest" ? look.fill : look.hover)
          .stroke({ width: 1.6, color: INK })
          // A glint along the top, like a candy.
          .roundRect(radius * 0.7, lift + 3, width - radius * 1.4, 3, 1.5)
          .fill({ color: 0xffffff, alpha: choice.kind === "yes" ? 0.35 : 0.8 });
        label.position.set((width - label.width) / 2, (BUTTON_HEIGHT - label.height) / 2 + lift);
      };
      paint("rest");
      button.addChild(background, label);
      button.eventMode = "static";
      button.cursor = "pointer";
      button.on("pointerover", () => paint("over"));
      button.on("pointerout", () => paint("rest"));
      button.on("pointerdown", () => paint("down"));
      button.on("pointerup", () => paint("over"));
      button.on("pointerupoutside", () => paint("rest"));
      button.on("pointertap", (event) => {
        event.stopPropagation();
        this.clearButtons();
        this.close();
        choice.onPick();
      });
      button.x = x;
      x += width + BUTTON_GAP;
      this.buttons.addChild(button);
    }
  }

  private buildMute(): void {
    const circle = new Graphics();
    const paint = (hover: boolean): void => {
      circle
        .clear()
        .circle(0, 0, MUTE_RADIUS)
        .fill(hover ? 0xff8f8f : 0xffffff)
        .stroke({ width: 1.8, color: INK })
        .moveTo(-3, -3)
        .lineTo(3, 3)
        .moveTo(3, -3)
        .lineTo(-3, 3)
        .stroke({ width: 1.8, color: INK, cap: "round" });
    };
    paint(false);
    const hint = new Container();
    const hintBack = new Graphics();
    hint.addChild(hintBack, this.muteHint);
    hint.visible = false;
    this.mute.addChild(circle, hint);
    this.mute.eventMode = "static";
    this.mute.cursor = "pointer";
    this.mute.hitArea = { contains: (x: number, y: number) => x * x + y * y <= (MUTE_RADIUS + 3) ** 2 };
    this.mute.on("pointerover", () => {
      paint(true);
      this.muteHint.text = tr("Don't show again");
      hintBack
        .clear()
        .roundRect(-this.muteHint.width / 2 - 6, -MUTE_RADIUS - 24, this.muteHint.width + 12, 19, 9)
        .fill(INK);
      this.muteHint.position.set(-this.muteHint.width / 2, -MUTE_RADIUS - 22);
      hint.visible = true;
    });
    this.mute.on("pointerout", () => {
      paint(false);
      hint.visible = false;
    });
    this.mute.on("pointertap", (event) => {
      event.stopPropagation();
      const onMute = this.onMute;
      this.close();
      onMute?.();
    });
  }

  /**
   * Closes an open question. A plain line is left alone: it stays up for its
   * whole time, so it can be read to the end.
   */
  hide(): void {
    if (this.hasChoices) this.close();
  }

  /** The user double-clicked: it goes, and so does whatever was waiting, so nothing pops up in its place. */
  dismiss(): void {
    this.clear();
    this.onDismiss?.();
  }

  /** Wipes everything, shown and waiting: the pet left, or speech bubbles were turned off. */
  clear(): void {
    this.queue.length = 0;
    this.close(false);
  }

  private close(thenNext = true): void {
    this.remainingMs = 0;
    this.visible = false;
    this.held = false;
    this.onMute = null;
    this.clearButtons();
    if (thenNext) this.next();
  }

  update(deltaMs: number): void {
    if (!this.visible) return;
    // Even one already fading comes back when the cursor reaches it.
    if (this.held) this.remainingMs = Math.max(this.remainingMs, AFTER_HOLD_MS);
    else this.remainingMs -= deltaMs;
    this.alpha = Math.min(1, Math.max(0, this.remainingMs / FADE_MS));
    // A little pop when it appears.
    this.pop = Math.min(1, this.pop + deltaMs / 160);
    const overshoot = 1 + Math.sin(this.pop * Math.PI) * 0.08;
    this.scale.set(this.pop < 1 ? (0.6 + this.pop * 0.4) * overshoot : 1);
    if (this.remainingMs <= 0) this.close();
  }

  private show(text: string, durationMs: number): void {
    this.onShow?.(text, durationMs);
    this.remainingMs = durationMs;
    this.alpha = 1;
    this.pop = this.visible ? 1 : 0;
    this.visible = true;
  }

  private clearButtons(): void {
    for (const child of this.buttons.removeChildren()) child.destroy({ children: true });
  }

  private layout(text: string, fill: number): void {
    // Texts are written in English; the dictionary has the other language.
    this.text.text = tr(text);

    // Answers sit side by side in one row under the text, never stacked.
    const hasButtons = this.buttons.children.length > 0;
    const rowWidth = hasButtons ? this.buttons.width : 0;
    const buttonsHeight = hasButtons ? BUTTON_HEIGHT + BUTTON_LIP + BUTTON_GAP + 2 : 0;
    // Wider text when there are answers, so the bubble isn't tall and thin over a wide row.
    const wrap = this.text.text.length > STORY_LENGTH ? STORY_WIDTH : LINE_WIDTH;
    this.text.style.wordWrapWidth = hasButtons ? Math.max(wrap, Math.min(rowWidth, 280)) : wrap;

    const width = Math.max(this.text.width, rowWidth) + PADDING_X * 2;
    const height = this.text.height + buttonsHeight + PADDING_Y * 2;
    const top = -height - TAIL_SIZE;

    this.text.position.set(-this.text.width / 2, top + PADDING_Y);
    this.buttons.position.set(-rowWidth / 2, top + PADDING_Y + this.text.height + 8);
    this.mute.visible = this.onMute !== null;
    this.mute.position.set(width / 2 - 2, top + 2);

    this.background
      .clear()
      // A hard, flat shadow under the bubble, like a sticker.
      .roundRect(-width / 2, top + 3, width, height, 12)
      .fill(INK)
      .roundRect(-width / 2, top, width, height, 12)
      .fill(fill)
      .stroke(BUBBLE_STROKE)
      // The tail is filled slightly into the box to hide its border there,
      // then only its two slanted edges are outlined.
      .poly([-TAIL_SIZE, -TAIL_SIZE - 2, 0, 0, TAIL_SIZE, -TAIL_SIZE - 2])
      .fill(fill)
      .moveTo(-TAIL_SIZE, -TAIL_SIZE)
      .lineTo(0, 0)
      .lineTo(TAIL_SIZE, -TAIL_SIZE)
      .stroke(BUBBLE_STROKE);
  }
}
