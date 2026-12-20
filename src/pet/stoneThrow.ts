/**
 * A shove from afar: the pet throws something at your cursor. The core
 * announces the throw, waits for it to arrive and only then pushes the
 * cursor, so what you see is what moves it. Pebble throws stones; everyone
 * else throws a bit of themselves (see ammo.ts).
 */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import { tr } from "../shared/i18n";
import { clamp, pick } from "../shared/math";
import { ammoFor, type Ammo } from "./ammo";
import type { Effects } from "./Effects";
import { sounds } from "./sounds";

/** How long a stone waits for the hit before it just falls (you drank in time). */
const PATIENCE_MS = 400;

export class StoneThrow {
  private readonly view = new Container();
  private readonly target = new Graphics();
  private readonly ammo: Ammo;
  private readonly radius: number;
  private ageMs = 0;
  private trailMs = 0;
  private from: Point | null = null;
  private thrown = false;
  /** Set once the stone has hit, or fallen: nothing left to animate here. */
  done = false;

  constructor(
    private readonly effects: Effects,
    petId: string,
    private readonly scale: number,
    private readonly windupMs: number,
    private readonly flightMs: number,
    /** Where it holds the stone before throwing. */
    private readonly hold: () => Point,
    private readonly cursor: () => Point | null,
  ) {
    this.radius = 21 * Math.max(0.8, scale);
    this.ammo = ammoFor(petId);
    this.view.addChild(this.ammo.draw(this.radius));
    const lifeMs = 60_000;
    effects.thing(this.target, cursor() ?? hold(), { lifeMs, fade: "none", front: true });
    effects.thing(this.view, hold(), { lifeMs, fade: "none", front: true });
    this.view.scale.set(0);
    sounds.play("pop");
  }

  /** 0 to 1 while winding up, for the pet to lean back with it. */
  get windup(): number {
    return this.thrown ? 0 : clamp(this.ageMs / this.windupMs, 0, 1);
  }

  update(deltaMs: number): void {
    if (this.done) return;
    this.ageMs += deltaMs;
    const aim = this.cursor() ?? this.hold();
    this.drawTarget(aim);

    if (this.ageMs < this.windupMs) {
      const t = this.ageMs / this.windupMs;
      const at = this.hold();
      const back = Math.sign(at.x - aim.x) * 20 * this.scale * t * t;
      const shake = t > 0.6 ? Math.sin(this.ageMs / 12) * 1.5 : 0;
      this.view.position.set(at.x + back + shake, at.y - 10 * this.scale * t);
      this.view.scale.set(Math.min(1, t * 3.5) * (1 + Math.sin(Math.min(1, t * 2.5) * Math.PI) * 0.2));
      return;
    }

    if (!this.thrown) {
      this.thrown = true;
      this.from = { x: this.view.x, y: this.view.y };
      this.view.scale.set(1);
      sounds.play("whoosh");
    }
    const from = this.from!;
    const flown = this.ageMs - this.windupMs;
    if (flown > this.flightMs + PATIENCE_MS) {
      this.drop();
      return;
    }
    const t = Math.min(1, flown / this.flightMs);
    const reach = Math.hypot(aim.x - from.x, aim.y - from.y);
    const arc = clamp(reach * 0.22, 30, 130);
    // It follows the cursor, so moving the mouse away doesn't dodge it.
    this.view.position.set(from.x + (aim.x - from.x) * t, from.y + (aim.y - from.y) * t - Math.sin(t * Math.PI) * arc);
    this.view.rotation += deltaMs * 0.016 * (aim.x < from.x ? -1 : 1);
    this.trailMs -= deltaMs;
    if (t < 1 && this.trailMs <= 0) {
      this.trailMs = 22;
      this.effects.thing(
        new Graphics().circle(0, 0, this.radius * 0.62).fill({ color: this.ammo.light, alpha: 0.45 }),
        { x: this.view.x, y: this.view.y },
        { lifeMs: 380, grow: -0.0018, fade: "linear" },
      );
    }
  }

  /** The core is pushing the cursor right now: bonk! */
  hit(dx: number, dy: number): void {
    if (this.done) return;
    const at = this.cursor() ?? { x: this.view.x, y: this.view.y };
    const length = Math.hypot(dx, dy) || 1;
    const [nx, ny] = [dx / length, dy / length];
    const burst = new Graphics()
      .star(0, 0, 9, 34, 19)
      .fill({ color: this.ammo.light, alpha: 0.75 })
      .star(0, 0, 9, 20, 11)
      .fill({ color: 0xfff6d8, alpha: 0.8 });
    this.effects.thing(burst, at, { lifeMs: 260, grow: 0.0016, spin: 0.002, front: true });
    this.effects.ring(at, this.ammo.line, 58, 340, 2);
    this.ammo.burst(this.effects, at, -nx, -ny);
    this.effects.emote({ x: at.x, y: at.y - 52 }, tr(pick(this.ammo.sounds)), this.ammo.line);
    for (const sound of this.ammo.noise) sounds.play(sound);
    if (!this.ammo.solid) {
      // It burst on the cursor: nothing left to fall.
      this.done = true;
      this.effects.remove(this.target);
      this.effects.remove(this.view);
      return;
    }
    // It bounces back off the cursor, lands on the floor and stays a moment.
    this.view.position.set(at.x - nx * this.radius, at.y - ny * this.radius);
    this.fall(-nx * 0.22, -0.3);
  }

  /** Called off: it falls where it is. */
  drop(): void {
    if (!this.done) this.fall(0, 0);
  }

  private fall(vx: number, vy: number): void {
    this.done = true;
    this.effects.remove(this.target);
    const at = { x: this.view.x, y: this.view.y };
    this.effects.release(this.view);
    this.view.removeFromParent();
    this.view.scale.set(1);
    this.effects.thing(this.view, at, {
      vx,
      vy,
      gravity: 0.0018,
      spin: vx * 0.05,
      bounce: 0.4,
      settles: true,
      radius: this.ammo.halfHeight(this.radius),
      front: true,
      lifeMs: 2400,
    });
  }

  /** A target closing in on the cursor: it's about to get hit. */
  private drawTarget(aim: Point): void {
    if (this.target.destroyed) return;
    const t = clamp(this.ageMs / (this.windupMs + this.flightMs), 0, 1);
    const r = 42 - 22 * t;
    // Four thin arcs closing in: enough to see it coming, easy on the eyes.
    this.target.clear();
    for (let i = 0; i < 4; i++) {
      const from = (i * Math.PI) / 2 + 0.3;
      this.target
        .moveTo(Math.cos(from) * r, Math.sin(from) * r)
        .arc(0, 0, r, from, from + 0.97)
        .stroke({ width: 2, color: this.ammo.line, cap: "round" });
    }
    this.target.position.set(aim.x, aim.y);
    this.target.rotation = t * 1.6;
    this.target.alpha = Math.min(0.55, t * 3);
  }
}
