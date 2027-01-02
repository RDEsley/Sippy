/**
 * The reminder in the corner of the screen, for those who turned speech
 * bubbles off: what the bubble would ask, with the same two answers.
 */
import { Container, Graphics, Text } from "pixi.js";

import type { Rect } from "../shared/bridge";
import { L, tr } from "../shared/i18n";
import { iconFor, iconSvg } from "../shared/icons";
import { characterById } from "./characters";
import { bodyOf, faceOf, hasPetImage } from "./petImages";
import { drawPet } from "./RewardCards";
import { easeIn, overshoot } from "./showKit";
import { BUTTON_LOOKS } from "./SpeechBubble";

export interface CardQuestion {
  /** The user's own reminder, or null for water. */
  reminder: { emoji: string; text: string } | null;
  /** The pet that asks (an id). */
  pet: string;
  /** How long the second button puts it off. */
  minutes: number;
  onYes: () => void;
  onLater: () => void;
}

const INK = 0x23304d;
const PAPER = 0xfffaf0;
const MUTED = 0x5a6076;
const WELL = 0xd9f0fc;
const FONT = "Segoe UI, Segoe UI Emoji, sans-serif";
const WIDTH = 300;
const PADDING = 14;
const PICTURE = 48;
const BUTTON = { height: 32, gap: 8, lip: 3, radius: 11 } as const;
/** How far it stays from the edges of the screen. */
const MARGIN = 16;
const IN_MS = 420;
const OUT_MS = 220;

/** The bottom right corner of a screen's work area, for a card this tall. */
export function cornerOf(area: Rect, height: number): { x: number; y: number } {
  return { x: area.x + area.width - WIDTH - MARGIN, y: area.y + area.height - height - MARGIN };
}

/** What makes a card different from another: it's only drawn again when this changes. */
const keyOf = ({ reminder, pet, minutes }: CardQuestion): string =>
  JSON.stringify([reminder?.emoji, reminder && tr(reminder.text), pet, minutes, L("en", "pt")]);

export class ReminderCard extends Container {
  private question: CardQuestion | null = null;
  private key = "";
  private card: Container | null = null;
  private height_ = 0;
  private ageMs = 0;
  /** How long it has been leaving; 0 while it's being asked. */
  private leavingMs = 0;
  /** Where the pet was when it came up: the card stays on that screen. */
  private anchorX = 0;

  /** `progress` is the line about today's water, asked for when the card is drawn. */
  constructor(private readonly progress: () => string) {
    super();
    this.visible = false;
  }

  /** Whether it's coming or going: it needs a smooth frame rate. */
  get moving(): boolean {
    return this.card !== null && (this.ageMs < IN_MS || this.leavingMs > 0);
  }

  /** Where it catches clicks, or null. */
  hitbox(): Rect | null {
    if (!this.card || this.leavingMs > 0) return null;
    return { x: this.x, y: this.y, width: WIDTH, height: this.height_ + 4 };
  }

  /** Moves it along. `question` is what to ask now, if anything; `petX` is where the pet is. */
  update(deltaMs: number, question: CardQuestion | null, petX: number, areaAt: (x: number) => Rect): void {
    this.question = question;
    if (question) {
      const key = keyOf(question);
      if (!this.card || this.leavingMs > 0) {
        this.anchorX = petX;
        this.ageMs = 0;
        this.leavingMs = 0;
        this.build(question);
      } else if (key !== this.key) this.build(question);
      this.key = key;
    } else if (this.card) {
      this.leavingMs += Math.max(1, deltaMs);
      if (this.leavingMs >= OUT_MS) this.clear();
    }
    this.visible = this.card !== null;
    if (!this.card) return;
    this.ageMs += deltaMs;
    const { x, y } = cornerOf(areaAt(this.anchorX), this.height_);
    this.position.set(x, y);
    const leave = easeIn(this.leavingMs / OUT_MS);
    this.card.x = (1 - overshoot(this.ageMs / IN_MS)) * 60 + leave * 40;
    this.alpha = Math.min(1, this.ageMs / 160) * (1 - leave);
  }

  private clear(): void {
    this.card?.destroy({ children: true });
    this.card = null;
    this.leavingMs = 0;
  }

  private build({ reminder, pet, minutes }: CardQuestion): void {
    this.card?.destroy({ children: true });
    const card = new Container();
    const left = PADDING + PICTURE + 12;
    const title = new Text({
      text: reminder ? tr(reminder.text) : L("Did you drink water?", "Bebeu água?"),
      style: {
        fontFamily: FONT,
        fontSize: 16,
        fontWeight: "800",
        fill: INK,
        lineHeight: 20,
        wordWrap: true,
        breakWords: true,
        wordWrapWidth: WIDTH - left - PADDING,
      },
    });
    const note = new Text({
      text: reminder ? L("Your reminder", "Seu lembrete") : this.progress(),
      style: { fontFamily: FONT, fontSize: 12.5, fontWeight: "600", fill: MUTED },
    });
    const words = title.height + note.height + 1;
    const top = Math.max(PICTURE, words);
    title.position.set(left, PADDING + (top - words) / 2);
    note.position.set(left, title.y + title.height + 1);
    this.height_ = PADDING + top + 12 + BUTTON.height + BUTTON.lip + PADDING;

    const plate = new Graphics()
      .roundRect(0, 4, WIDTH, this.height_, 16)
      .fill(INK)
      .roundRect(0, 0, WIDTH, this.height_, 16)
      .fill(PAPER)
      .stroke({ width: 2.5, color: INK });
    plate.eventMode = "static"; // A click on it isn't one on the desktop behind.

    const middle = { x: PADDING + PICTURE / 2, y: PADDING + top / 2 };
    const well = new Graphics()
      .roundRect(middle.x - PICTURE / 2, middle.y - PICTURE / 2, PICTURE, PICTURE, 12)
      .fill(WELL)
      .stroke({ width: 2, color: INK });
    const picture = reminder ? drawEmoji(reminder.emoji || "⏰") : drawFace(pet);
    picture.position.set(middle.x, middle.y);
    // A big head stays inside its frame.
    const frame = new Graphics()
      .roundRect(middle.x - PICTURE / 2 + 1, middle.y - PICTURE / 2 + 1, PICTURE - 2, PICTURE - 2, 11)
      .fill(0xffffff);
    picture.mask = frame;

    const width = (WIDTH - PADDING * 2 - BUTTON.gap) / 2;
    const y = PADDING + top + 12;
    const yes = this.button(reminder ? "✓ Done" : "✓ I drank", "yes", width, () => this.question?.onYes());
    const later = this.button(`${minutes} min`, "no", width, () => this.question?.onLater());
    yes.position.set(PADDING, y);
    later.position.set(PADDING + width + BUTTON.gap, y);

    card.addChild(plate, well, picture, frame, title, note, yes, later);
    this.addChild(card);
    this.card = card;
  }

  private button(text: string, kind: "yes" | "no", width: number, onPick: () => void): Container {
    const look = BUTTON_LOOKS[kind];
    const button = new Container();
    const face = new Graphics();
    const label = new Text({
      text: tr(text),
      style: { fontFamily: FONT, fontSize: 14, fontWeight: "800", fill: look.text },
    });
    const paint = (state: "rest" | "over" | "down"): void => {
      const sink = state === "down" ? BUTTON.lip - 1 : 0;
      face
        .clear()
        .roundRect(0, BUTTON.lip, width, BUTTON.height, BUTTON.radius)
        .fill(INK)
        .stroke({ width: 2, color: INK })
        .roundRect(0, sink, width, BUTTON.height, BUTTON.radius)
        .fill(state === "rest" ? look.fill : look.hover)
        .stroke({ width: 2, color: INK });
      label.position.set((width - label.width) / 2, (BUTTON.height - label.height) / 2 + sink);
    };
    paint("rest");
    button.addChild(face, label);
    button.eventMode = "static";
    button.cursor = "pointer";
    button.on("pointerover", () => paint("over"));
    button.on("pointerout", () => paint("rest"));
    button.on("pointerdown", () => paint("down"));
    button.on("pointerup", () => paint("over"));
    button.on("pointerupoutside", () => paint("rest"));
    button.on("pointertap", (event) => {
      event.stopPropagation();
      onPick();
    });
    return button;
  }
}

/** Kaboo's hat counts as her head, so she needs to come closer; wide faces need some air. */
const CLOSER: Readonly<Record<string, number>> = { mage: 2.1, fox: 0.78, reindeer: 0.85, guardian: 0.82 };

/**
 * The pet's face, close up. The ones that are mostly face already, and the
 * user's own pictures (who knows where their face is), show whole. So
 * does Ribbit, whose eyes are on top of its head.
 */
export function drawFace(id: string): Container {
  const character = characterById(id);
  const { eyesY } = character.face;
  const zoom = (20 / Math.abs(character.head.y - eyesY)) * (CLOSER[id] ?? 1);
  if (hasPetImage(id) || id === "frog" || zoom * character.height < 60) return drawPet(id, 38);
  const face = faceOf(character);
  face.show({ eyes: "happy", mouth: "smile", brows: "none" });
  const inner = new Container();
  inner.addChild(bodyOf(character), face);
  inner.scale.set(zoom);
  inner.y = -eyesY * zoom + 2;
  const view = new Container();
  view.addChild(inner);
  return view;
}

/** The app's own drawing of an emoji, or the emoji itself. */
function drawEmoji(emoji: string): Container {
  const icon = iconFor(emoji);
  if (icon) {
    const drawing = new Graphics().svg(iconSvg(icon));
    drawing.pivot.set(12, 12);
    drawing.scale.set(1.3);
    return drawing;
  }
  const text = new Text({ text: emoji, style: { fontFamily: FONT, fontSize: 26 } });
  text.anchor.set(0.5);
  return text;
}
