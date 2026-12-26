/**
 * Burg's grudge: slam him into something and he turns his side to you, arms
 * folded. Pats don't help. A burger lands somewhere else on the screen, and
 * only bringing it to him makes peace.
 */
import { Container, Graphics, Rectangle, type FederatedPointerEvent } from "pixi.js";

import type { Point, Rect } from "../shared/bridge";
import { clamp, pick, randomBetween } from "../shared/math";
import { drawBurger } from "./burgArt";
import { BurgBody } from "./burgBody";
import type { SideLook } from "./burgSide";
import type { Activity, PetHandle } from "./hobbies";
import { sounds } from "./sounds";

/** He sulks this long before the burger shows up. */
const SERVE_MS = 3500;
/** How far from him it lands, in px. */
const FAR = [340, 560] as const;
const EDGE = 70;
const TURN_MS = 260;
const GLANCE_MS = 1500;
/** He can't look away from a burger this close, in his own units. */
const TEMPTING = 190;
const GRAVITY = 0.0024;
const BURGER_SCALE = 1.35;
/** From the middle of the burger to its bottom, in its own units. */
const BURGER_BASE = 13;

const START = ["Hmph. I'm not talking to you.", "The label says: do NOT throw.", "I need a moment. And a burger."];
const AGAIN = ["Again?! It's going to take a really good burger now.", "Noted. In my little book. In pen."];
const GRUMBLES = [
  "No pats. ...I'm hungry.",
  "Hmph.",
  "I'm busy being mad.",
  "Sorry doesn't have cheese on it.",
  "Talk to my jacket.",
];
const SMELLS = ["...What's that smell?", "...Did something just land? Not that I care."];
const TEMPTED = ["...Is that with cheese?", "...I'm still mad. Bring it closer."];

/** A burger lying around, to pick up with the mouse. */
export class LooseBurger extends Container {
  held = false;
  /** Falling, or in your hand. */
  moving = true;
  private vy = 0;
  private bounced = false;
  private clockMs = 0;
  private readonly grab: Point = { x: 0, y: 0 };
  private readonly steam = new Graphics();

  constructor(
    private readonly onLand: () => void,
    private readonly onDrop: () => void,
  ) {
    super();
    this.addChild(this.steam, drawBurger());
    this.hitArea = new Rectangle(-24, -22, 48, 40);
    this.eventMode = "static";
    this.cursor = "grab";
    this.on("pointerdown", (event: FederatedPointerEvent) => {
      if (event.button !== 0) return;
      this.held = this.moving = true;
      this.cursor = "grabbing";
      this.grab.x = this.x - event.global.x;
      this.grab.y = this.y - event.global.y;
      sounds.play("pop");
    });
    this.on("globalpointermove", (event: FederatedPointerEvent) => {
      if (this.held) this.position.set(event.global.x + this.grab.x, event.global.y + this.grab.y);
    });
    this.on("pointerup", () => this.release());
    this.on("pointerupoutside", () => this.release());
  }

  /** Lets go of it: it falls from wherever it is. */
  release(): void {
    if (!this.held) return;
    this.held = false;
    this.cursor = "grab";
    this.vy = 0;
    this.bounced = false;
    this.onDrop();
  }

  update(deltaMs: number, floorAt: (x: number) => number, span: { left: number; right: number }): void {
    this.clockMs += deltaMs;
    this.drawSteam();
    this.x = clamp(this.x, span.left + 24, span.right - 24);
    const floor = floorAt(this.x) - BURGER_BASE * this.scale.y;
    if (this.held || !this.moving) {
      // The taskbar may move, or the screen may change under it.
      this.y = this.held ? Math.min(this.y, floor) : floor;
      return;
    }
    this.vy += GRAVITY * deltaMs;
    this.y += this.vy * deltaMs;
    if (this.y < floor) return;
    this.y = floor;
    if (!this.bounced && this.vy > 0.3) {
      this.bounced = true;
      this.vy *= -0.28;
      return;
    }
    this.vy = 0;
    this.moving = false;
    this.onLand();
  }

  private drawSteam(): void {
    this.steam.clear();
    for (let i = 0; i < 3; i++) {
      const t = (this.clockMs / 1700 + i / 3) % 1;
      const [x, y] = [(i - 1) * 8, -17 - t * 13];
      this.steam
        .moveTo(x, y)
        .quadraticCurveTo(x + 3.5, y - 4, x, y - 8)
        .quadraticCurveTo(x - 3.5, y - 12, x, y - 16)
        .stroke({ width: 1.8, color: 0xc3ccd9, alpha: Math.sin(t * Math.PI) * 0.8, cap: "round" });
    }
  }
}

export class Grudge {
  /** The way out of it, once it's been served. */
  burger: LooseBurger | null = null;
  /** Standing there with his arms folded right now. */
  sulking = false;
  private serveInMs = SERVE_MS;
  private glanceMs = 0;
  private lastLineMs = -Infinity;
  private clockMs = 0;
  private times = 1;
  private greeted = 0;
  private begged = false;
  private landed = false;

  /**
   * @param table Where the burger goes, in overlay coordinates.
   * @param onGiven You let go of the burger right on him.
   */
  constructor(
    private readonly pet: PetHandle,
    private readonly table: Container,
    private readonly onGiven: () => void,
  ) {}

  /** Thrown again before making up. */
  worsen(): void {
    this.times++;
  }

  /** Something other than a burger: he only looks at you out of the corner of his eye. */
  grumble(): void {
    this.glanceMs = GLANCE_MS;
    if (this.clockMs - this.lastLineMs < 1600) return;
    this.say(pick(GRUMBLES));
  }

  /** Where the burger can be picked up, in overlay coordinates. */
  hitbox(): Rect | null {
    if (!this.burger || !this.table.visible) return null;
    const { x, y, width, height } = this.burger.hitArea as Rectangle;
    const k = this.burger.scale.x;
    return { x: this.burger.x + x * k, y: this.burger.y + y * k, width: width * k, height: height * k };
  }

  /** The burger moves on its own, whatever he's doing. */
  update(deltaMs: number): void {
    this.clockMs += deltaMs;
    this.burger?.update(deltaMs, (x) => this.pet.screens.groundAt(x), this.pet.screens.span);
  }

  end(): void {
    this.burger?.destroy({ children: true });
    this.burger = null;
  }

  /** Turns his side to you, until something else comes up or he gets his burger. */
  sulk(): Activity {
    const { pet } = this;
    const body = pet.body instanceof BurgBody ? pet.body : null;
    let side = pet.cursor && pet.cursor.x > pet.x ? -1 : 1;
    let shown = 0;
    let turnMs = 0;
    let huffInMs = 2500;
    let huffMs = 0;
    this.sulking = true;
    const stop = (): void => {
      this.sulking = false;
      body?.aside(0);
    };
    return {
      update: (deltaMs) => {
        const tempted = this.isTempting();
        if (tempted) side = Math.sign(this.burger!.x - pet.x) || side;
        // Thin for a moment, as he turns around.
        if (shown !== side) {
          turnMs += deltaMs;
          if (turnMs >= TURN_MS / 2) shown = side;
        } else if (turnMs > 0) turnMs = turnMs >= TURN_MS ? 0 : turnMs + deltaMs;
        pet.pose.scaleX = 1 - Math.sin(Math.min(1, turnMs / TURN_MS) * Math.PI) * 0.55;

        this.glanceMs = Math.max(0, this.glanceMs - deltaMs);
        const look: SideLook = tempted ? "tempted" : this.glanceMs > 0 ? "back" : "away";
        if (shown) body?.aside(shown, look);

        if (this.greeted < this.times) {
          this.say(pick(this.greeted === 0 ? START : AGAIN));
          this.greeted = this.times;
        }
        if (tempted && !this.begged) this.say(pick(TEMPTED));
        this.begged = tempted || (this.begged && !!this.burger?.held);

        // A huff now and then, so nobody forgets.
        huffInMs -= deltaMs;
        if (huffInMs <= 0) {
          huffInMs = randomBetween(5000, 9000);
          huffMs = 700;
          if (!tempted) pet.effects.puff(pet.toGlobal({ x: shown * 34, y: -82 }), 0.5);
          if (Math.random() < 0.12) this.say(pick(GRUMBLES));
        }
        huffMs = Math.max(0, huffMs - deltaMs);
        const breath = Math.sin(this.clockMs / 420) * 0.012;
        pet.pose.scaleY = 1 + breath + Math.sin((huffMs / 700) * Math.PI) * 0.05;
        pet.pose.hover = tempted ? Math.abs(Math.sin(this.clockMs / 130)) * 1.8 * pet.scale : 0;

        if (!this.burger && (this.serveInMs -= deltaMs) <= 0) this.serve();
        return true;
      },
      cancel: stop,
    };
  }

  private say(line: string): void {
    this.lastLineMs = this.clockMs;
    this.pet.say(line, 2400);
  }

  private isTempting(): boolean {
    const { burger, pet } = this;
    if (!burger?.held) return false;
    return Math.hypot(burger.x - pet.x, burger.y - (pet.ground - 60 * pet.scale)) < TEMPTING * pet.scale;
  }

  /** Drops a burger well away from him, on the side with more room. */
  private serve(): void {
    const { pet } = this;
    const area = pet.screens.areaAt(pet.x);
    const roomy = pet.x < area.x + area.width / 2 ? 1 : -1;
    const burger = new LooseBurger(
      () => {
        sounds.play("clack");
        if (!this.sulking || this.landed) return;
        this.landed = true;
        this.glanceMs = GLANCE_MS;
        this.say(pick(SMELLS));
      },
      () => this.offer(),
    );
    burger.scale.set(BURGER_SCALE * pet.scale);
    burger.position.set(
      clamp(pet.x + roomy * randomBetween(...FAR), area.x + EDGE, area.x + area.width - EDGE),
      Math.max(area.y, area.y + area.height - 520),
    );
    this.burger = this.table.addChild(burger);
  }

  /** Let go of the burger: if that was on him, it's his. */
  private offer(): void {
    const { burger, pet } = this;
    if (!burger) return;
    const near =
      Math.abs(burger.x - pet.x) < 72 * pet.scale &&
      burger.y > pet.ground - 135 * pet.scale &&
      burger.y < pet.ground + 20;
    if (near) this.onGiven();
  }
}
