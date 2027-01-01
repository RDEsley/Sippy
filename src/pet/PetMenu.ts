/**
 * The pet's menu, opened with a double-click or a right click: round
 * sticker buttons that pop out in an arc around the pet, with its name and level on top.
 * Hovering a button shows what it does; locked ones say when they unlock.
 */
import { Container, Graphics, Text } from "pixi.js";

import { tr } from "../shared/i18n";
import { iconSvg, type IconName } from "../shared/icons";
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
const WIGGLE_MS = 200;
/** The arc normally runs from a little below the left to a little below the right. */
const ARC_FROM = Math.PI * 0.98;
const ARC_TO = Math.PI * 2.02;
const MAX_RADIUS = 320;
/** From the arc to the top edge of the pill with the pet's name. */
const TITLE_ROOM = 66;

/** How much room the menu has around the pet's center, in px (the screen edges). */
export interface MenuRoom {
  left: number;
  right: number;
  /** From the pet's feet to the top of the screen. */
  top?: number;
}

/**
 * Where the buttons go: angles on an arc over the pet and its radius. Next to
 * a screen edge the arc swings away from it, and it grows until the buttons
 * no longer overlap, so every button stays on screen and clickable.
 */
export function menuArc(
  count: number,
  baseRadius: number,
  room: MenuRoom = { left: Infinity, right: Infinity },
  buttonRadius = BUTTON_RADIUS,
): { angles: number[]; radius: number } {
  const margin = buttonRadius + 4;
  // The angle (between pi and 2 pi) where a button's center is x px from the middle.
  const angleAt = (x: number, r: number): number => 2 * Math.PI - Math.acos(Math.max(-1, Math.min(1, x / r)));
  let radius = baseRadius;
  for (;;) {
    const left = room.left - margin;
    const right = room.right - margin;
    let from = left >= radius ? ARC_FROM : Math.max(ARC_FROM, angleAt(-left, radius));
    let to = right >= radius ? ARC_TO : Math.min(ARC_TO, angleAt(right, radius));
    if (from > to) from = to = (from + to) / 2; // No room at all: stack them on top.
    if (count <= 1) {
      const middle = Math.max(from, Math.min(to, Math.PI * 1.5));
      return { angles: count === 1 ? [middle] : [], radius };
    }
    const step = (to - from) / (count - 1);
    const chord = 2 * radius * Math.sin(step / 2);
    if (chord >= buttonRadius * 2 + 2 || radius >= MAX_RADIUS) {
      return { angles: Array.from({ length: count }, (_, i) => from + step * i), radius };
    }
    radius = Math.min(MAX_RADIUS, radius + 6);
  }
}

export interface MenuItem {
  icon: IconName;
  label: string;
  /** Shown instead of the label while locked, like "Level 10". */
  locked?: string;
  /** How many of it are left, for things out of the bag. */
  count?: number;
  onPick: () => void;
}

/** One of the app's icons, `size` px wide, centered on (0, 0). */
function drawIcon(name: IconName, size: number): Graphics {
  const icon = new Graphics().svg(iconSvg(name));
  icon.pivot.set(12, 12);
  icon.scale.set(size / 24);
  return icon;
}

interface Button {
  view: Container;
  face: Graphics;
  item: MenuItem;
  angle: number;
  /** A locked button shakes its head for a moment when clicked. */
  wiggleMs: number;
}

export class PetMenu extends Container {
  private buttons: Button[] = [];
  private readonly title = new Container();
  private readonly titleBack = new Graphics();
  private readonly titleText = new Text({
    text: "",
    style: { fontFamily: FONT, fontSize: 13, fontWeight: "800", fill: INK },
  });
  /** A mastered pet's name: one text per letter, each going through the colors. */
  private readonly letters = new Container<Text>();
  private readonly bar = new Graphics();
  private heading = "";
  private progress = 0;
  private ageMs = 0;
  private radius = 90;
  private room: MenuRoom = { left: Infinity, right: Infinity };
  private closing = false;

  constructor() {
    super();
    this.visible = false;
    this.title.addChild(this.titleBack, this.bar, this.titleText, this.letters);
    this.addChild(this.title);
  }

  /**
   * Not while it's closing: picking an option starts the pet's answer right
   * away, and a pet with its menu open neither talks nor starts anything.
   */
  get isOpen(): boolean {
    return this.visible && !this.closing;
  }

  /**
   * Opens around a pet of the given size. `heading` is the name and level,
   * `progress` (0 to 1) fills the bar under it, and `room` is how far the
   * screen goes on each side of the pet. A mastered pet's name shines.
   */
  open(
    items: readonly MenuItem[],
    heading: string,
    progress: number,
    petHeight: number,
    petWidth: number,
    room?: MenuRoom,
    mastered = false,
  ): void {
    this.clearButtons();
    this.spell(mastered ? heading : "");
    this.heading = heading;
    this.progress = progress;
    this.room = room ?? { left: Infinity, right: Infinity };
    this.y = -petHeight / 2;

    // An arc over the top of the pet, from lower left to lower right.
    const arc = menuArc(items.length, Math.max(84, Math.max(petHeight, petWidth) * 0.62 + 34), this.room);
    this.radius = arc.radius;
    // Up by the top of the screen, the menu slides down so its title still fits.
    this.y = Math.max(this.y, arc.radius + TITLE_ROOM - (this.room.top ?? Infinity));
    items.forEach((item, i) => {
      const button = this.makeButton(item, arc.angles[i]);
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
    this.letters.children.forEach((letter, i) => {
      letter.tint = legendary(performance.now() / 2600 - i * 0.075);
      letter.y = Math.sin(performance.now() / 260 - i * 0.5) * 0.9;
    });
    if (!this.closing && this.ageMs > CLOSE_AFTER_MS) this.close();

    const t = (i: number): number => Math.max(0, Math.min(1, (this.ageMs - i * STAGGER_MS) / POP_MS));
    const pop = (x: number): number => (x <= 0 ? 0 : 1 + Math.sin(x * Math.PI) * 0.25 * (1 - x)) * x;
    this.buttons.forEach((button, i) => {
      const k = this.closing ? 1 - Math.min(1, this.ageMs / 160) : pop(t(i));
      const r = this.radius * (0.45 + 0.55 * Math.min(1, k));
      button.view.position.set(Math.cos(button.angle) * r, Math.sin(button.angle) * r);
      button.view.scale.set(Math.max(0.01, k));
      button.wiggleMs = Math.max(0, button.wiggleMs - deltaMs);
      button.view.rotation = button.wiggleMs > 0 ? Math.sin((1 - button.wiggleMs / WIGGLE_MS) * Math.PI * 3) * 0.25 : 0;
    });
    const titleK = this.closing ? 1 - Math.min(1, this.ageMs / 160) : t(0);
    this.title.alpha = titleK;
    // The pill stays on screen too, even when the pet stands by an edge.
    const half = this.titleBack.width / 2 + 4;
    const x = Math.max(Math.min(0, this.room.right - half), half - this.room.left);
    this.title.position.set(Number.isFinite(x) ? x : 0, -this.radius - 44 + (1 - titleK) * 10);
    if (this.closing && this.ageMs >= 160) {
      this.visible = false;
      this.clearButtons();
    }
  }

  private makeButton(item: MenuItem, angle: number): Button {
    const view = new Container();
    const shadow = new Graphics().circle(0, 3, BUTTON_RADIUS).fill(INK);
    const face = new Graphics();
    const icon = drawIcon(item.icon, 25);
    icon.alpha = item.locked ? 0.45 : 1;
    view.addChild(shadow, face, icon);
    if (item.locked) {
      const lock = drawIcon("lock", 15);
      lock.position.set(BUTTON_RADIUS * 0.62, BUTTON_RADIUS * 0.62);
      view.addChild(lock);
    }
    if (item.count !== undefined) {
      const label = new Text({
        text: `${item.count}`,
        style: { fontFamily: FONT, fontSize: 11, fontWeight: "900", fill: 0xffffff },
      });
      label.anchor.set(0.5);
      const half = Math.max(9, label.width / 2 + 5);
      const badge = new Container();
      badge.addChild(
        new Graphics()
          .roundRect(-half, -9, half * 2, 18, 9)
          .fill(0xff7b5c)
          .stroke({ width: 2, color: INK }),
        label,
      );
      badge.position.set(BUTTON_RADIUS * 0.72, -BUTTON_RADIUS * 0.72);
      view.addChild(badge);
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
    const button: Button = { view, face, item, angle, wiggleMs: 0 };
    view.on("pointertap", (event) => {
      event.stopPropagation();
      if (this.closing) return;
      if (item.locked) {
        button.wiggleMs = WIGGLE_MS; // A little "nope" wiggle.
        return;
      }
      this.close();
      item.onPick();
    });
    return button;
  }

  /** Writes a mastered pet's name letter by letter; nothing for everybody else. */
  private spell(name: string): void {
    for (const letter of this.letters.removeChildren()) letter.destroy();
    let x = 0;
    for (const char of name) {
      const letter = new Text({
        text: char,
        style: {
          fontFamily: FONT,
          fontSize: 15,
          fontWeight: "900",
          fill: 0xffffff,
          stroke: { color: INK, width: 3.5, join: "round" },
        },
      });
      letter.anchor.set(0, 0.5);
      letter.x = x;
      x += letter.width - 3;
      this.letters.addChild(letter);
    }
  }

  /** The pill on top: the pet's name and level, or what the hovered button does. */
  private showHeading(text: string): void {
    this.titleText.text = text;
    const shining = text === this.heading && this.letters.children.length > 0;
    this.titleText.visible = !shining;
    this.letters.visible = shining;
    this.letters.position.set(-this.letters.width / 2, -3);
    const width = Math.max(110, (shining ? this.letters.width : this.titleText.width) + 26);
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

/** The colors of a legendary name, going round and round. */
const LEGENDARY = [0xffd23f, 0xff8a3d, 0xff5d8f, 0xb77bff, 0x4fc3ff, 0x4fe0a8];

function legendary(at: number): number {
  const turn = (at - Math.floor(at)) * LEGENDARY.length;
  const from = LEGENDARY[Math.floor(turn) % LEGENDARY.length];
  const to = LEGENDARY[(Math.floor(turn) + 1) % LEGENDARY.length];
  const t = turn % 1;
  const part = (shift: number): number => {
    const a = (from >> shift) & 255;
    return Math.round(a + (((to >> shift) & 255) - a) * t) << shift;
  };
  return part(16) | part(8) | part(0);
}
