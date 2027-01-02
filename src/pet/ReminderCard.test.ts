import { Container } from "pixi.js";
import { describe, expect, it } from "vitest";

import { cornerOf, ReminderCard, type CardQuestion } from "./ReminderCard";

// Text can't be measured without a canvas; these tests are about when it shows, not how it looks.
let built = 0;
(ReminderCard.prototype as unknown as { build: () => void }).build = function (this: {
  card: Container;
  height_: number;
}) {
  built++;
  this.card = new Container();
  this.height_ = 120;
};

const left = { x: 0, y: 0, width: 1000, height: 760 };
const right = { x: 1000, y: 100, width: 800, height: 600 };
const areaAt = (x: number) => (x < 1000 ? left : right);
const water = (): CardQuestion => ({ reminder: null, pet: "droplet", minutes: 10, onYes: () => {}, onLater: () => {} });

describe("ReminderCard", () => {
  it("sits in the corner, inside the work area", () => {
    const { x, y } = cornerOf(right, 120);
    expect(x + 300).toBeLessThan(1800);
    expect(y + 120).toBeLessThan(700);
  });

  it("stays on the screen it came up on, even if the pet walks to another", () => {
    const card = new ReminderCard(() => "");
    card.update(16, water(), 500, areaAt);
    const { x } = card;
    card.update(16, water(), 1500, areaAt);
    expect(card.x).toBe(x);
  });

  it("is drawn once while it asks the same thing, and again when that changes", () => {
    const card = new ReminderCard(() => "");
    built = 0;
    for (let i = 0; i < 50; i++) card.update(16, water(), 500, areaAt);
    expect(built).toBe(1);
    card.update(16, { ...water(), reminder: { emoji: "⏰", text: "Stretch" } }, 500, areaAt);
    expect(built).toBe(2);
  });

  it("catches clicks only while it asks", () => {
    const card = new ReminderCard(() => "");
    expect(card.hitbox()).toBeNull();
    card.update(16, water(), 500, areaAt);
    expect(card.hitbox()).toMatchObject({ width: 300 });
    card.update(16, null, 500, areaAt);
    expect(card.hitbox()).toBeNull();
    for (let i = 0; i < 20; i++) card.update(16, null, 500, areaAt);
    expect(card.visible).toBe(false);
  });
});
