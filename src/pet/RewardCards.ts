/**
 * What you just won, on a card next to the pet: levels, chests, items,
 * trophies and new friends. One at a time, each in the colour of its rarity.
 */
import { Container, Graphics, Text } from "pixi.js";

import { iconSvg, type IconName } from "../shared/icons";
import { RARITY_COLORS, type Rarity } from "../shared/rarity";
import { characterById } from "./characters";
import { bodyOf, faceOf } from "./petImages";
import { easeIn, overshoot, TAU } from "./showKit";
import { sounds } from "./sounds";

export interface RewardCard {
  icon: IconName;
  /** Shows this pet instead of the icon. */
  pet?: string;
  title: string;
  text: string;
  rarity: Rarity;
}

const INK = 0x23304d;
const PAPER = 0xfffaf0;
const FONT = "Segoe UI, sans-serif";
const HEIGHT = 66;
const IN_MS = 420;
const OUT_MS = 260;
const STAY_MS = 3000;
/** A backlog doesn't turn into a parade. */
const MOST = 6;

/** A pet's portrait, `size` pixels at most, around (0, 0). */
export function drawPet(id: string, size = 48): Container {
  const character = characterById(id);
  const face = faceOf(character);
  face.show({ eyes: "happy", mouth: "smile", brows: "none" });
  const view = new Container();
  const inner = new Container();
  inner.addChild(bodyOf(character), face);
  const box = inner.getLocalBounds();
  inner.scale.set(size / Math.max(box.width, box.height));
  inner.position.set((-(box.x + box.width / 2) * size) / Math.max(box.width, box.height), 0);
  inner.y = -(box.y + box.height / 2) * inner.scale.y;
  view.addChild(inner);
  return view;
}

export class RewardCards extends Container {
  private readonly queue: RewardCard[] = [];
  private card: Container | null = null;
  private rays: Graphics | null = null;
  private shine: Graphics | null = null;
  private width_ = 0;
  private ageMs = 0;

  constructor() {
    super();
    this.eventMode = "none";
  }

  add(cards: readonly RewardCard[]): void {
    this.queue.push(...cards);
    if (this.queue.length > MOST) this.queue.length = MOST;
  }

  /** Whether one is showing or waiting: it needs a smooth frame rate. */
  get busy(): boolean {
    return this.card !== null || this.queue.length > 0;
  }

  /**
   * Moves it all along. `spot` is where the pet is, or null while it can't be
   * seen: cards wait for it.
   */
  update(deltaMs: number, spot: { x: number; y: number; half: number; left: number; right: number } | null): void {
    this.visible = spot !== null;
    if (!spot) return;
    if (!this.card) {
      const next = this.queue.shift();
      if (!next) return;
      this.build(next);
      this.ageMs = 0;
      sounds.play(next.rarity === "common" ? "sparkle" : "chime");
    }
    this.ageMs += deltaMs;
    const card = this.card!;
    const end = IN_MS + STAY_MS;
    if (this.ageMs >= end + OUT_MS) {
      card.destroy({ children: true });
      this.card = null;
      return;
    }
    // Beside the pet, on the side with more room, and always on its screen.
    const side = spot.right - spot.x > spot.x - spot.left ? 1 : -1;
    const reach = spot.half + this.width_ / 2 + 18;
    const x = Math.max(
      spot.left + this.width_ / 2 + 8,
      Math.min(spot.right - this.width_ / 2 - 8, spot.x + side * reach),
    );
    const enter = overshoot(this.ageMs / IN_MS);
    const leave = this.ageMs > end ? easeIn((this.ageMs - end) / OUT_MS) : 0;
    card.position.set(x - side * (1 - enter) * 40, spot.y + Math.sin(this.ageMs / 520) * 2.5 - leave * 18);
    card.scale.set(Math.max(0.01, enter) * (1 - leave * 0.25));
    card.alpha = Math.min(1, this.ageMs / 160) * (1 - leave);
    if (this.rays) this.rays.rotation = this.ageMs / 1900;
    if (this.shine) {
      const t = ((this.ageMs - IN_MS) % 1900) / 650;
      this.shine.visible = t > 0 && t < 1;
      this.shine.x = -this.width_ / 2 + t * this.width_;
    }
  }

  private build({ icon, pet, title, text, rarity }: RewardCard): void {
    const color = RARITY_COLORS[rarity];
    const card = new Container();
    const heading = new Text({
      text: title,
      style: { fontFamily: FONT, fontSize: 11, fontWeight: "800", fill: color, letterSpacing: 0.8 },
    });
    const label = new Text({
      text,
      style: {
        fontFamily: FONT,
        fontSize: 15,
        fontWeight: "800",
        fill: INK,
        wordWrap: true,
        wordWrapWidth: 210,
        lineHeight: 18,
      },
    });
    const inner = Math.max(heading.width, label.width, 96);
    const width = inner + 92;
    const height = Math.max(HEIGHT, 38 + label.height);
    const [x, y] = [-width / 2, -height / 2];
    const plate = new Graphics()
      .roundRect(x, y + 4, width, height, 16)
      .fill(INK)
      .roundRect(x, y, width, height, 16)
      .fill(PAPER)
      .stroke({ width: 2.5, color: INK })
      .roundRect(x + 3.4, y + 3.4, width - 6.8, height - 6.8, 12.8)
      .stroke({ width: 2.4, color });
    const middle = { x: x + 40, y: 0 };
    const well = new Graphics().circle(middle.x, middle.y, 26).fill({ color, alpha: 0.16 });
    const rays = new Graphics();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      rays
        .poly([
          0,
          0,
          Math.cos(a - 0.17) * 26,
          Math.sin(a - 0.17) * 26,
          Math.cos(a + 0.17) * 26,
          Math.sin(a + 0.17) * 26,
        ])
        .fill({ color, alpha: 0.26 });
    }
    rays.position.set(middle.x, middle.y);
    let picture: Container;
    if (pet) picture = drawPet(pet);
    else {
      const drawing = new Graphics().svg(iconSvg(icon));
      drawing.pivot.set(12, 12);
      drawing.scale.set(1.62);
      picture = drawing;
    }
    picture.position.set(middle.x, middle.y);
    const mask = new Graphics().roundRect(x + 3, y + 3, width - 6, height - 6, 13).fill(0xffffff);
    const shine = new Graphics()
      .poly([-10, y, 12, y, -4, y + height, -26, y + height])
      .fill({ color: 0xffffff, alpha: 0.55 });
    shine.mask = mask;
    heading.position.set(x + 76, -(heading.height + label.height + 1) / 2);
    label.position.set(x + 76, heading.y + heading.height + 1);
    card.addChild(plate, well, rays, picture, heading, label, mask, shine);
    this.addChild(card);
    this.card = card;
    this.rays = rays;
    this.shine = shine;
    this.width_ = width;
  }
}
