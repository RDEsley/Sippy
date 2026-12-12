import { Application, Container } from "pixi.js";

import type { Mood } from "../shared/bridge";
import { createGlass, type Character } from "../pet/characters";
import { Face } from "../pet/Face";
import { MOOD_STYLES } from "../pet/moods";
import { clamp } from "../shared/math";

const PREVIEW_SCALE = 1.6;

/** A live, animated preview of a character in the settings window. */
export class Preview {
  private readonly figure = new Container();
  private readonly glass = createGlass();
  private body = new Container();
  private face: Face | null = null;
  private character: Character | null = null;
  private mood: Mood = "calm";
  private pointer = { x: 0, y: 0 };
  private clockMs = 0;

  private constructor(private readonly app: Application) {
    this.figure.addChild(this.glass);
    this.figure.scale.set(PREVIEW_SCALE);
    app.stage.addChild(this.figure);
    app.ticker.add((ticker) => this.update(ticker.deltaMS));
    window.addEventListener("pointermove", (event) => {
      const rect = app.canvas.getBoundingClientRect();
      this.pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    });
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

  show(character: Character): void {
    if (character === this.character) return;
    this.character = character;
    this.body.destroy({ children: true });
    this.body = character.drawBody();
    this.face = new Face(character.face);
    this.body.addChild(this.face);
    this.figure.addChildAt(this.body, 0);
    this.glass.x = this.body.getLocalBounds().maxX + 18;
  }

  /** Fits the canvas to its box again, e.g. once its tab becomes visible. */
  resize(): void {
    this.app.resize();
  }

  setMood(mood: Mood): void {
    this.mood = mood;
  }

  /** A still image of a character, for the picker. */
  async thumbnail(character: Character): Promise<string> {
    const view = character.drawBody();
    const face = new Face(character.face);
    face.show(MOOD_STYLES.calm.expression);
    view.addChild(face);
    const image = await this.app.renderer.extract.base64({ target: view, resolution: 2 });
    view.destroy({ children: true });
    return image;
  }

  private update(deltaMs: number): void {
    if (!this.face || !this.character) return;
    this.clockMs += deltaMs;
    const style = MOOD_STYLES[this.mood];

    const { width, height } = this.app.screen;
    this.figure.position.set(width / 2 - 12, height - 34);
    this.glass.visible = style.showGlass;

    const breath = Math.sin(this.clockMs / 400) * 0.02;
    this.body.scale.set(1 - breath / 2, 1 + breath);
    this.body.y = style.bounces ? -Math.max(0, Math.sin(this.clockMs / 160)) * 3 : 0;
    this.body.rotation = style.tapsFoot && Math.sin(this.clockMs / 140) > 0.3 ? 0.04 : 0;

    this.face.show(style.expression);
    const eyes = this.body.toGlobal({ x: 0, y: this.character.face.eyesY });
    this.face.look(clamp((this.pointer.x - eyes.x) / 150, -1, 1), clamp((this.pointer.y - eyes.y) / 150, -1, 1));
    this.face.update(deltaMs);
  }
}
