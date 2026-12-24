import { Container } from "pixi.js";
import { describe, expect, it, vi } from "vitest";

import { characterById } from "./characters";
import type { PetHandle } from "./hobbies";
import { PersonBody } from "./personBody";
import { becomePerson, becomeSlime, PERSON_MS, pourInto, SLIME_MS, WALL_SHIFT_MS, type Shifter } from "./shapeshift";

// Gradients are painted on a canvas, which only a browser has: a plain color will do here.
vi.mock("pixi.js", async (original) => ({
  ...(await original<typeof import("pixi.js")>()),
  FillGradient: function () {
    return { color: 0x62c4fb };
  },
}));

function setUp() {
  const pose = { hover: 0, headroom: 0, lean: 0, spin: 0, scaleX: 1, scaleY: 1, alpha: 1, sit: 0 };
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

  it("takes the person's cape off and puts it back on", () => {
    const form = characterById("slime").form!;
    const body = form.drawBody!();
    const shown = (): number => body.children.filter((part) => part.visible).length;
    const dressed = shown();
    form.dress!(body, { hat: "", face: "", neck: "", capeless: true });
    expect(shown()).toBeLessThan(dressed);
    form.dress!(body, { hat: "", face: "", neck: "" });
    expect(shown()).toBe(dressed);
  });

  it("changes against a wall in well under a second, and leaves the new body as it was", () => {
    for (const person of [true, false]) {
      const body = new Container({ children: [new Container(), new Container({ alpha: 0.5 })] });
      const change = pourInto(body, person);
      expect(body.children[0].alpha).toBe(0); // Nothing pops up before the jelly gets there.
      let ms = 0;
      while (change.update(16)) ms += 16;
      expect(ms).toBeLessThanOrEqual(WALL_SHIFT_MS);
      expect(WALL_SHIFT_MS).toBeLessThan(700);
      expect(body.children.map(({ alpha }) => alpha)).toEqual([1, 0.5]);
    }
  });

  it("walks with one foot on the floor and the other in the air", () => {
    const body = characterById("slime").form!.drawBody!() as PersonBody;
    const [left, right] = body.children.slice(2, 4);
    const pose = (step: number): number[] => {
      body.animate({ deltaMs: 16, dx: 1, dy: 0, gait: 1, lift: 0, step, airborne: false, asleep: false });
      return [left.y - left.pivot.y, right.y - right.pivot.y];
    };
    const [a, b] = pose(0.25);
    expect(a).toBeLessThan(-3);
    expect(b).toBeGreaterThanOrEqual(-0.01);
    const [c, d] = pose(0.75);
    expect(c).toBeGreaterThanOrEqual(-0.01);
    expect(d).toBeLessThan(-3);
  });

  it("wears its mask only when asked to", () => {
    const form = characterById("slime").form!;
    const body = form.drawBody!();
    const shown = (): number => body.children.filter((part) => part.visible).length;
    const bare = shown();
    form.dress!(body, { hat: "", face: "", neck: "", masked: true });
    expect(shown()).toBe(bare + 1);
    form.dress!(body, { hat: "", face: "", neck: "" });
    expect(shown()).toBe(bare);
  });
});
