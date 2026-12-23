import { Container } from "pixi.js";
import { describe, expect, it, vi } from "vitest";

import { characterById } from "./characters";
import type { PetHandle } from "./hobbies";
import { PersonBody } from "./personBody";
import { becomePerson, becomeSlime, PERSON_MS, SLIME_MS, type Shifter, UpThrows } from "./shapeshift";

// Gradients are painted on a canvas, which only a browser has: a plain color will do here.
vi.mock("pixi.js", async (original) => ({
  ...(await original<typeof import("pixi.js")>()),
  FillGradient: function () {
    return { color: 0x62c4fb };
  },
}));

function setUp() {
  const pose = { hover: 0, headroom: 0, lean: 0, spin: 0, scaleX: 1, scaleY: 1, alpha: 1 };
  const effects = { splash: vi.fn(), puddle: vi.fn() };
  const pet = { pose, effects, x: 0, ground: 0, scale: 1, say: vi.fn(), react: vi.fn() } as unknown as PetHandle;
  const become = vi.fn();
  const shifter: Shifter = { pet, layer: new Container(), become };
  return { pose, become, shifter };
}

describe("Gloop's two shapes", () => {
  it("last 10 minutes as a slime and 5 as a person", () => {
    expect(SLIME_MS).toBe(600_000);
    expect(PERSON_MS).toBe(300_000);
  });

  it("bounces exactly twice before turning into a person", () => {
    const { pose, become, shifter } = setUp();
    const activity = becomePerson(shifter);
    let bounces = 0;
    let up = false;
    while (activity.update(16)) {
      if (pose.hover > 5 && !up) bounces++;
      up = pose.hover > 5;
      if (become.mock.calls.length === 0) expect(bounces).toBeLessThanOrEqual(2);
    }
    expect(bounces).toBe(2);
    expect(become.mock.calls).toEqual([[true]]);
    expect(shifter.layer.children).toHaveLength(0);
  });

  it("turns back into a slime in the middle of a jump", () => {
    const { pose, become, shifter } = setUp();
    let height = 0;
    become.mockImplementation(() => (height = pose.hover));
    const activity = becomeSlime(shifter);
    while (activity.update(16));
    expect(become.mock.calls).toEqual([[false]]);
    expect(height).toBeGreaterThan(60);
    expect(shifter.layer.children).toHaveLength(0);
  });

  it("counts two throws up in a row, and only those", () => {
    const throws = new UpThrows();
    expect(throws.add(0.1, -1.5, 0)).toBe(false);
    expect(throws.add(0.1, -1.5, 4000)).toBe(true);
    expect(throws.add(0, -1.5, 5000)).toBe(false); // A new pair starts.
    expect(throws.add(2, -1, 6000)).toBe(false); // Sideways: the row is broken.
    expect(throws.add(0, -1.5, 7000)).toBe(false);
    expect(throws.add(0, -1.5, 30_000)).toBe(false); // Too long after.
    expect(throws.add(0, -0.3, 31_000)).toBe(false); // Just let go.
  });

  it("leaves nothing behind when interrupted", () => {
    for (const start of [becomePerson, becomeSlime]) {
      for (const ms of [100, 900, 1800, 2400]) {
        const { shifter } = setUp();
        const activity = start(shifter);
        let running = true;
        for (let t = 0; t < ms && running; t += 16) running = activity.update(16);
        if (running) activity.cancel();
        expect(shifter.layer.children).toHaveLength(0);
      }
    }
  });

  it("keeps the person's legs and hair attached however it moves", () => {
    const body = characterById("slime").form!.drawBody!();
    expect(body).toBeInstanceOf(PersonBody);
    for (const dx of [4, -900, 60]) {
      for (let i = 0; i < 60; i++)
        (body as PersonBody).animate({ deltaMs: 16, dx, dy: 0, gait: 1, lift: 0, airborne: i > 30, asleep: false });
      const { minX, maxX, minY, maxY } = body.getLocalBounds();
      for (const edge of [minX, maxX, minY, maxY]) expect(Math.abs(edge)).toBeLessThan(130);
    }
  });
});
