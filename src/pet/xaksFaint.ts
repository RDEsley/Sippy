/**
 * What happens to a cursor that was standing too close: stars around its head,
 * and its little soul halfway out. It stays with the cursor wherever the user
 * takes it, until somebody throws some water on it.
 */
import { Container, Graphics } from "pixi.js";

import type { Point } from "../shared/bridge";
import type { PetHandle } from "./hobbies";
import { easeIn, easeOut, part, TAU, type Props } from "./showKit";
import { sounds } from "./sounds";
import { line, trace } from "./xaksLook";

/** How long the soul takes to come out, and to go back in. */
const LEAVE_MS = 900;
const RETURN_MS = 320;
/** From the tip of the arrow to its middle. */
const MIDDLE = { x: 6, y: 9 } as const;

/** An arrow, see-through, with a halo and nothing under its waist. */
function drawSoul(): Container {
  const g = new Graphics();
  const shape =
    "M0,0 L0,24 L5,19.4 C7,24 6,28 9.4,31 C8.8,34.6 12.4,35.6 11.6,40 C16,37 17.4,33 14.6,29.6 C15,25.4 11.8,22 11,17.6 L17.4,17 Z";
  trace(g, shape, 0xeaf8ff, line(0x6fb4dc, 1.6));
  // Fast asleep, somewhere nicer.
  trace(g, "M2.6,11.4 q1.7,-2 3.4,0 M7.4,12.8 q1.6,-1.9 3.2,0", undefined, line(0x2f5f86, 1.2));
  g.circle(6.4, 16, 1).fill(0x2f5f86);
  g.ellipse(4, -7, 8, 2.7).stroke(line(0xffd66b, 2));
  g.pivot.set(8, 18);
  g.alpha = 0.92;
  return new Container({ children: [g] });
}

function drawStars(): { view: Container; stars: Graphics[] } {
  const stars = Array.from({ length: 3 }, (_, i) =>
    new Graphics()
      .star(0, 0, 5, 5.4, 2.5)
      .fill(i % 2 ? 0xfff0b0 : 0xffd14a)
      .stroke(line(0x8a5a10, 1)),
  );
  return { view: new Container({ children: stars }), stars };
}

export class FaintedCursor {
  private readonly soul = drawSoul();
  private readonly dizzy = drawStars();
  private readonly thread = new Graphics();
  private ms = 0;
  private wokenMs: number | null = null;

  constructor(
    private readonly pet: PetHandle,
    private readonly props: Props,
  ) {
    for (const view of [this.thread, this.soul, this.dizzy.view]) props.add(view, this.at, { front: true });
    this.update(0);
  }

  /** The middle of the arrow. */
  get at(): Point {
    const cursor = this.pet.chaseCursor() ?? { x: this.pet.x, y: this.pet.ground };
    return { x: cursor.x + MIDDLE.x, y: cursor.y + MIDDLE.y };
  }

  get awake(): boolean {
    return this.wokenMs !== null;
  }

  update(deltaMs: number): void {
    this.ms += deltaMs;
    if (this.wokenMs !== null) this.wokenMs += deltaMs;
    const { at, ms } = this;
    const back = this.wokenMs === null ? 0 : easeIn(part(this.wokenMs, 0, RETURN_MS));
    const out = easeOut(part(ms, 260, 260 + LEAVE_MS)) * (1 - back);
    const gone = this.wokenMs !== null && this.wokenMs >= RETURN_MS;
    const sway = Math.sin(ms / 460);
    this.soul.visible = this.thread.visible = out > 0.02 && !gone;
    this.soul.position.set(at.x + sway * 11 * out, at.y - 54 * out + Math.sin(ms / 330) * 3 * out);
    this.soul.rotation = sway * 0.16 * out;
    this.soul.scale.set(0.35 + 0.65 * out);
    // Still tied to its body by a thread.
    this.thread.position.set(0, 0);
    this.thread
      .clear()
      .moveTo(at.x, at.y)
      .quadraticCurveTo(at.x - sway * 9 * out, at.y - 20 * out, this.soul.x, this.soul.y + 16 * out)
      .stroke({ width: 2, color: 0xcfeeff, alpha: 0.6, cap: "round" });

    this.dizzy.view.visible = !gone;
    this.dizzy.view.position.set(at.x, at.y - 12);
    this.dizzy.view.alpha = part(ms, 0, 200) * (1 - back);
    this.dizzy.stars.forEach((star, i) => {
      const a = ms / 260 + (i / 3) * TAU;
      star.position.set(Math.cos(a) * 19, Math.sin(a) * 6);
      star.scale.set(0.82 + Math.sin(a) * 0.24);
      star.rotation = ms / 500 + i;
    });
  }

  /** Water on its face: everything goes back where it belongs. */
  wake(): void {
    if (this.wokenMs !== null) return;
    this.wokenMs = 0;
    const { effects } = this.pet;
    effects.splash(this.at, 0, -1, 0x8fd8ff, 12, 1);
    effects.sparkles(this.at, 8, 26, [0xffffff, 0xbfeaff, 0xffd14a]);
    effects.ring(this.at, 0x8fd8ff, 40, 420, 3);
    sounds.play("splash");
  }

  remove(): void {
    for (const view of [this.thread, this.soul, this.dizzy.view]) this.props.remove(view);
  }
}

/** Drops of water flying from one place to a cursor that needs them. */
export function throwWater(pet: PetHandle, from: Point, to: () => Point, forMs: number, high: number): void {
  for (let i = 0; i < 12; i++) {
    const late = i * 16;
    const size = 2.4 + (i % 4) * 1.1;
    const drop = new Graphics()
      .ellipse(0, 0, size, size * 1.25)
      .fill(i % 3 ? 0x6fc8f5 : 0xe6f8ff)
      .stroke({ width: 1, color: 0x2f86b8, alpha: 0.7 });
    const aside = Math.sin(i * 2.4) * 7;
    pet.effects.thing(drop, from, {
      lifeMs: forMs + late,
      fade: "none",
      front: true,
      tick: (p) => {
        const t = part(p.maxLifeMs - p.lifeMs, late, forMs + late);
        const end = to();
        drop.position.set(
          from.x + (end.x - from.x) * t + aside * Math.sin(t * Math.PI),
          from.y + (end.y - from.y) * t - Math.sin(t * Math.PI) * high,
        );
        drop.visible = t > 0;
      },
    });
  }
}
