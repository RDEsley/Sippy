import { Container } from "pixi.js";
import { describe, expect, it } from "vitest";

import { SpeechBubble } from "./SpeechBubble";

// Text can't be measured without a canvas; these tests are about timing, not layout.
(SpeechBubble.prototype as unknown as { layout: () => void }).layout = () => {};
(SpeechBubble.prototype as unknown as { addButtons: () => void }).addButtons = function (this: { buttons: Container }) {
  this.buttons.addChild(new Container());
};

const tick = (bubble: SpeechBubble, ms: number): void => {
  for (let t = 0; t < ms; t += 16) bubble.update(16);
};

describe("SpeechBubble", () => {
  it("lets a line finish before the next one shows", () => {
    const bubble = new SpeechBubble();
    const shown: string[] = [];
    bubble.onShow = (text) => shown.push(text);
    bubble.say("first", 2000);
    bubble.say("second", 2000);
    bubble.hide(); // Only closes questions: the line stays.
    expect(shown).toEqual(["first"]);
    tick(bubble, 2100);
    expect(shown).toEqual(["first", "second"]);
  });

  it("goes away on a double click, along with whatever was waiting", () => {
    const bubble = new SpeechBubble();
    const shown: string[] = [];
    bubble.onShow = (text) => shown.push(text);
    bubble.say("first", 5000);
    bubble.say("second", 5000);
    bubble.emit("pointertap", undefined as never);
    expect(shown).toEqual(["first"]);
    expect(bubble.visible).toBe(true);
    bubble.emit("pointertap", undefined as never);
    expect(shown).toEqual(["first"]);
    expect(bubble.busy).toBe(false);
  });

  it("stays up while it's being read, and a moment longer", () => {
    const bubble = new SpeechBubble();
    bubble.say("long story", 1000);
    tick(bubble, 900); // Already fading.
    bubble.held = true;
    tick(bubble, 20_000);
    expect(bubble.visible).toBe(true);
    expect(bubble.alpha).toBe(1);
    bubble.held = false;
    tick(bubble, 800);
    expect(bubble.visible).toBe(true);
    tick(bubble, 600);
    expect(bubble.visible).toBe(false);
  });

  it("keeps a reminder in line only once, however often it asks", () => {
    const bubble = new SpeechBubble();
    const shown: string[] = [];
    bubble.onShow = (text) => shown.push(text);
    bubble.say("line", 500);
    for (let i = 0; i < 5; i++) bubble.ask("Drink?", [{ label: "Yes", onPick: () => {} }], 5000, "water");
    tick(bubble, 600);
    bubble.hide();
    expect(shown).toEqual(["line", "Drink?"]);
    expect(bubble.busy).toBe(false);
  });

  it("puts a waiting question before waiting lines, and clear() forgets them all", () => {
    const bubble = new SpeechBubble();
    const shown: string[] = [];
    bubble.onShow = (text) => shown.push(text);
    bubble.say("line", 1000);
    bubble.say("chatter", 1000);
    bubble.ask("Drink?", [{ label: "Yes", onPick: () => {} }], 5000, "task");
    tick(bubble, 1100);
    expect(shown).toEqual(["line", "Drink?"]);
    bubble.clear();
    expect(bubble.busy).toBe(false);
  });
});
