import { Application, Container, Rectangle } from "pixi.js";

import type { Accessories, Mood } from "../shared/bridge";
import { dressUp, NO_ACCESSORIES, wearBack } from "../pet/accessories";
import type { Character } from "../pet/characters";
import { type Face, type Expression } from "../pet/Face";
import { bodyOf, faceOf } from "../pet/petImages";
import { Glass } from "../pet/Glass";
import { MOOD_STYLES } from "../pet/moods";
import { clamp } from "../shared/math";

const PREVIEW_SCALE = 1.6;
/** Pets over this height share one scale in the picker; its pictures are at least this tall. */
const TALL = 100;
const TALL_FRAME = 132;
/** Half of the glass it holds, outline included. */
const GLASS_HALF_WIDTH = 15;

/** Expressions the preview cycles through when clicked. */
const SHOWCASE: readonly Expression[] = [
  { eyes: "star", mouth: "laugh", brows: "none" },
  { eyes: "heart", mouth: "cat", brows: "none", blush: true },
  { eyes: "tiny", mouth: "scream", brows: "worried", sweat: true },
  { eyes: "teary", mouth: "wavy", brows: "worried", tears: true },
  { eyes: "confused", mouth: "o", brows: "confused" },
  { eyes: "wink", mouth: "blep", brows: "none" },
];

/** A live, animated preview of a character in the settings window. */
export class Preview {
  private readonly figure = new Container();
  private readonly glass = new Glass();
  private body = new Container();
  private face: Face | null = null;
  /** The pet picked, and the shape of it on show. */
  private chosen: Character | null = null;
  private character: Character | null = null;
  /** How much longer it shows its other shape. */
  private formMs = 0;
  private accessories: Accessories = NO_ACCESSORIES;
  /** The pet's level, for the ones that change with it. */
  private level = 0;
  private mood: Mood = "calm";
  private pointer = { x: 0, y: 0 };
  private clockMs = 0;
  private showcase = { index: 0, remainingMs: 0 };
  /** How far the drawing reaches above the feet (staffs, halos, hats...). */
  private reach = 0;
  /** Where the glass goes, with room to spare. */
  private glassX = 0;

  private constructor(private readonly app: Application) {
    this.figure.addChild(this.glass);
    this.figure.scale.set(PREVIEW_SCALE);
    app.stage.addChild(this.figure);
    app.ticker.maxFPS = 30;
    app.ticker.add((ticker) => this.update(ticker.deltaMS));
    window.addEventListener("pointermove", (event) => {
      const rect = app.canvas.getBoundingClientRect();
      this.pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    });
    // Clicking the preview shows off a few expressions.
    app.canvas.addEventListener("click", () => {
      this.showcase = { index: (this.showcase.index + 1) % SHOWCASE.length, remainingMs: 1600 };
    });
    app.canvas.style.cursor = "pointer";
    app.canvas.title = "Click me!";
  }

  static async create(host: HTMLElement): Promise<Preview> {
    const app = new Application();
    await app.init({
      backgroundAlpha: 0,
      resizeTo: host,
      antialias: true,
      resolution: window.devicePixelRatio,
      autoDensity: true,
    });
    host.appendChild(app.canvas);
    return new Preview(app);
  }

  show(chosen: Character, accessories: Accessories = this.accessories, redraw = false): void {
    if (!redraw && chosen === this.chosen && sameOutfit(accessories, this.accessories)) return;
    if (chosen !== this.chosen) this.formMs = 0;
    this.chosen = chosen;
    const character = this.formMs > 0 ? { ...chosen, ...chosen.form } : chosen;
    this.character = character;
    this.accessories = accessories;
    this.body.destroy({ children: true });
    this.body = bodyOf(character);
    this.face = faceOf(character);
    const back = wearBack(character, accessories, this.body.getLocalBounds().width);
    this.body.addChildAt(back, 0);
    this.body.addChild(this.face, dressUp(character, accessories));
    character.dress?.(this.body, accessories);
    this.figure.addChildAt(this.body, 0);
    character.growth?.apply(this.body, this.level, true);
    this.measure();
  }

  /** Shows the pet's other shape for a moment, if it has one. */
  showForm(ms = 6000): void {
    if (!this.chosen?.form) return;
    this.formMs = ms;
    this.show(this.chosen, this.accessories, true);
  }

  /** Shows the pet as it is at this level (0: as it started). */
  setLevel(level: number): void {
    if (level === this.level) return;
    this.level = level;
    this.character?.growth?.apply(this.body, level, false);
    this.measure();
  }

  private measure(): void {
    const bounds = this.body.getLocalBounds();
    this.glassX = bounds.maxX + 18;
    this.reach = -bounds.minY;
  }

  /** Fits the canvas to its box again, e.g. once its tab becomes visible. */
  resize(): void {
    this.app.resize();
  }

  /** Animates only while its tab is on screen (thumbnails work either way). */
  setActive(active: boolean): void {
    if (active) this.app.ticker.start();
    else this.app.ticker.stop();
  }

  setMood(mood: Mood): void {
    this.mood = mood;
  }

  /** A still image of a character, for the picker. */
  async thumbnail(character: Character): Promise<string> {
    const view = bodyOf(character);
    const face = faceOf(character);
    face.show(MOOD_STYLES.calm.expression);
    view.addChild(face, dressUp(character, NO_ACCESSORIES));
    const image = await this.app.renderer.extract.base64({
      target: view,
      frame: portrait(view, character),
      resolution: 2,
    });
    view.destroy({ children: true });
    return image;
  }

  /** A still image of anything drawn with Pixi, e.g. an accessory. */
  async render(view: Container): Promise<string> {
    const image = await this.app.renderer.extract.base64({ target: view, resolution: 3 });
    view.destroy({ children: true });
    return image;
  }

  private update(deltaMs: number): void {
    if (this.formMs > 0 && this.chosen) {
      this.formMs -= deltaMs;
      if (this.formMs <= 0) this.show(this.chosen, this.accessories, true);
    }
    if (!this.face || !this.character) return;
    this.clockMs += deltaMs;
    const style = MOOD_STYLES[this.mood];
    const traits = this.character.traits;

    const { width, height } = this.app.screen;
    // Tall pets (and tall hats) shrink a little so nothing touches the top.
    const floor = height - 34 - traits.hover / 2;
    const room = floor - 18;
    this.glass.visible = style.showGlass;
    const side = this.character.growth?.reach(this.level) ?? 0;
    this.figure.scale.set(
      Math.min(
        // One scale for everyone, that fits the tallest: sizes compare as on the desktop.
        Math.min(PREVIEW_SCALE, (height - 52) / TALL_FRAME) * (this.character.size ?? 1),
        this.reach > 0 ? room / this.reach : Infinity,
        side > 0 ? (width / 2 - 14) / side : Infinity,
      ),
    );
    this.figure.position.set(width / 2, floor);
    // The pet stays right in the middle, so beside a wide one the glass comes closer to fit.
    this.glass.x = Math.min(this.glassX, (width / 2 - 6) / this.figure.scale.x - GLASS_HALF_WIDTH);

    const breath = Math.sin(this.clockMs / 400) * 0.02 * Math.min(1.5, traits.squish + 0.2);
    this.body.scale.set((1 - breath / 2) * (this.character.wide ?? 1), 1 + breath);
    const bob = traits.hover > 0 ? Math.sin(this.clockMs / 500) * 4 : 0;
    this.body.y = (style.bounces ? -Math.max(0, Math.sin(this.clockMs / 160)) * 3 : 0) - bob;
    this.body.rotation = style.tapsFoot && Math.sin(this.clockMs / 140) > 0.3 ? 0.04 : 0;
    this.body.alpha = this.character.id === "ghost" ? 0.9 : 1;

    this.character.animate?.(this.body, {
      deltaMs,
      dx: 0,
      dy: 0,
      gait: 0,
      lift: 0,
      airborne: false,
      asleep: false,
      feeling: this.showcase.remainingMs > 0 || this.mood !== "calm",
    });

    this.showcase.remainingMs -= deltaMs;
    this.face.show(this.showcase.remainingMs > 0 ? SHOWCASE[this.showcase.index] : style.expression);
    const eyes = this.body.toGlobal({ x: 0, y: this.character.face.eyesY });
    this.face.look(clamp((this.pointer.x - eyes.x) / 150, -1, 1), clamp((this.pointer.y - eyes.y) / 150, -1, 1));
    this.face.update(deltaMs);
  }
}

/**
 * A frame with the pet's body right in the middle: whatever sticks out to one side (a sword, a tail)
 * makes it wider instead of pushing the pet aside. The tall ones share its height, so their faces
 * match from card to card.
 */
function portrait(view: Container, { height, size = 1 }: Character): Rectangle {
  const { x, y, width, height: tall } = view.getLocalBounds();
  const side = Math.max(width, tall, height > TALL ? TALL_FRAME / size : 0);
  const wide = Math.max(side, 2 * Math.max(-x, x + width));
  return new Rectangle(-wide / 2, y + tall - side, wide, side);
}

function sameOutfit(a: Accessories, b: Accessories): boolean {
  return (
    a.hat === b.hat &&
    a.face === b.face &&
    a.neck === b.neck &&
    (a.back ?? "") === (b.back ?? "") &&
    !a.capeless === !b.capeless &&
    !a.masked === !b.masked
  );
}
