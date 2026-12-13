/**
 * The pet's menu, opened with a double-click: round sticker buttons that
 * pop out in an arc around the pet, with its name and level on top.
 * Hovering a button shows what it does; locked ones say when they unlock.
 */
import { Container, Graphics, Text } from "pixi.js";

import { tr } from "../shared/i18n";
import { PALETTE } from "./palette";

const INK = PALETTE.outline;
const PAPER = 0xfffaf0;
const LOCKED = 0xe9e2d2;
const HOVER = 0xffcc4d;
const BUTTON_RADIUS = 21;
const POP_MS = 260;
const STAGGER_MS = 35;
const CLOSE_AFTER_MS = 12_000;
const FONT = "Segoe UI, Segoe UI Emoji, sans-serif";

export interface MenuItem {
  icon: string;
  label: string;
  /** Shown instead of the label while locked, like "Level 10". */
  locked?: string;
  onPick: () => void;
}

interface Button {
  view: Container;
  face: Graphics;
  item: MenuItem;
  angle: number;
}

export class PetMenu extends Container {
  private buttons: Button[] = [];
  private readonly title = new Container();
  private readonly titleBack = new Graphics();
  private readonly titleText = new Text({
    text: "",
    style: { fontFamily: FONT, fontSize: 13, fontWeight: "800", fill: INK },
  });
  private readonly bar = new Graphics();
  private heading = "";
  private progress = 0;
  private ageMs = 0;
  private radius = 90;
  private closing = false;

  constructor() {
    super();
    this.visible = false;
    this.title.addChild(this.titleBack, this.bar, this.titleText);
    this.addChild(this.title);
  }

  get isOpen(): boolean {
    return this.visible;
  }

  /**
   * Opens around a pet of the given size. `heading` is the name and level,
   * `progress` (0 to 1) fills the bar under it.
   */
  open(items: readonly MenuItem[], heading: string, progress: number, petHeight: number, petWidth: number): void {
    this.clearButtons();
    this.heading = heading;
    this.progress = progress;
    this.radius = Math.max(84, Math.max(petHeight, petWidth) * 0.62 + 34);
    this.y = -petHeight / 2;

    // An arc over the top of the pet, from lower left to lower right.
    const from = Math.PI * 0.98;
    const to = Math.PI * 2.02;
    items.forEach((item, i) => {
      const angle = items.length === 1 ? Math.PI * 1.5 : from + ((to - from) * i) / (items.length - 1);
      const button = this.makeButton(item, angle);
      this.buttons.push(button);
      this.addChild(button.view);
    });
    this.showHeading(heading);
    this.ageMs = 0;
    this.closing = false;
    this.visible = true;
  }

  close(): void {
    if (!this.visible || this.closing) return;
    this.closing = true;
    this.ageMs = 0;
  }

  update(deltaMs: number): void {
    if (!this.visible) return;
    this.ageMs += deltaMs;
    if (!this.closing && this.ageMs > CLOSE_AFTER_MS) this.close();

    const t = (i: number): number => Math.max(0, Math.min(1, (this.ageMs - i * STAGGER_MS) / POP_MS));
    const pop = (x: number): number => (x <= 0 ? 0 : 1 + Math.sin(x * Math.PI) * 0.25 * (1 - x)) * x;
    this.buttons.forEach((button, i) => {
      const k = this.closing ? 1 - Math.min(1, this.ageMs / 160) : pop(t(i));
      const r = this.radius * (0.45 + 0.55 * Math.min(1, k));
      button.view.position.set(Math.cos(button.angle) * r, Math.sin(button.angle) * r);
      button.view.scale.set(Math.max(0.01, k));
    });
    const titleK = this.closing ? 1 - Math.min(1, this.ageMs / 160) : t(0);
    this.title.alpha = titleK;
    this.title.position.set(0, -this.radius - 44 + (1 - titleK) * 10);
    if (this.closing && this.ageMs >= 160) {
      this.visible = false;
      this.clearButtons();
    }
  }

  private makeButton(item: MenuItem, angle: number): Button {
    const view = new Container();
    const shadow = new Graphics().circle(0, 3, BUTTON_RADIUS).fill(INK);
    const face = new Graphics();
    const icon = new Text({
      text: item.icon,
      style: { fontFamily: FONT, fontSize: 20 },
    });
    icon.anchor.set(0.5);
    icon.alpha = item.locked ? 0.45 : 1;
    view.addChild(shadow, face, icon);
    if (item.locked) {
      const lock = new Text({ text: "🔒", style: { fontFamily: FONT, fontSize: 11 } });
      lock.anchor.set(0.5);
      lock.position.set(BUTTON_RADIUS * 0.62, BUTTON_RADIUS * 0.62);
      view.addChild(lock);
    }
    const paint = (hover: boolean): void => {
      face
        .clear()
        .circle(0, 0, BUTTON_RADIUS)
        .fill(item.locked ? LOCKED : hover ? HOVER : PAPER)
        .stroke({ width: 2.5, color: INK });
    };
    paint(false);
    view.eventMode = "static";
    view.cursor = item.locked ? "not-allowed" : "pointer";
    view.on("pointerover", () => {
      paint(true);
      face.y = -1;
      icon.y = -1;
      this.showHeading(item.locked ? `${tr(item.label)} · ${item.locked}` : tr(item.label));
    });
    view.on("pointerout", () => {
      paint(false);
      face.y = 0;
      icon.y = 0;
      this.showHeading(this.heading);
    });
    view.on("pointertap", (event) => {
      event.stopPropagation();
      if (item.locked) {
        // A little "nope" wiggle.
        view.rotation = 0.25;
        setTimeout(() => (view.rotation = -0.2), 70);
        setTimeout(() => (view.rotation = 0), 140);
        return;
      }
      this.close();
      item.onPick();
    });
    return { view, face, item, angle };
  }

  /** The pill on top: the pet's name and level, or what the hovered button does. */
  private showHeading(text: string): void {
    this.titleText.text = text;
    const width = Math.max(110, this.titleText.width + 26);
    const height = 34;
    this.titleText.position.set(-this.titleText.width / 2, -height / 2 + 5);
    this.titleBack
      .clear()
      .roundRect(-width / 2, -height / 2 + 3, width, height, 12)
      .fill(INK)
      .roundRect(-width / 2, -height / 2, width, height, 12)
      .fill(PAPER)
      .stroke({ width: 2.5, color: INK });
    // The level bar along the bottom of the pill, only with the name.
    this.bar.clear();
    if (text === this.heading) {
      const inner = width - 24;
      this.bar
        .roundRect(-inner / 2, height / 2 - 9, inner, 4, 2)
        .fill(0xe9e2d2)
        .roundRect(-inner / 2, height / 2 - 9, inner * Math.max(0.04, this.progress), 4, 2)
        .fill(0x4fd39a);
      this.titleText.y = -height / 2 + 3;
    }
  }

  private clearButtons(): void {
    for (const button of this.buttons) button.view.destroy({ children: true });
    this.buttons = [];
  }
}
