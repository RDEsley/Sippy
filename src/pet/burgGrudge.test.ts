import { Container } from "pixi.js";
import { describe, expect, it, vi } from "vitest";

import { BurgBody } from "./burgBody";
import { Grudge } from "./burgGrudge";
import { NEUTRAL_POSE, type PetHandle } from "./hobbies";

const GROUND = 1000;

function setUp() {
  const body = new BurgBody();
  const said: string[] = [];
  const pet = {
    x: 400,
    ground: GROUND,
    scale: 1,
    cursor: { x: 900, y: 500 },
    pose: { ...NEUTRAL_POSE },
    body,
    effects: { puff: () => {} },
    screens: {
      areaAt: () => ({ x: 0, y: 0, width: 1920, height: GROUND }),
      groundAt: () => GROUND,
      span: { left: 0, right: 1920 },
    },
    toGlobal: (point: { x: number; y: number }) => point,
    say: (line: string) => said.push(line),
  } as unknown as PetHandle;
  const given = vi.fn();
  const grudge = new Grudge(pet, new Container(), given);
  const sulk = grudge.sulk();
  const run = (ms: number): void => {
    for (let t = 0; t < ms; t += 16) {
      grudge.update(16);
      sulk.update(16);
    }
  };
  /** Carries the burger somewhere and lets go of it. */
  const bring = (x: number, y: number): void => {
    const burger = grudge.burger!;
    burger.held = burger.moving = true;
    burger.position.set(x, y);
    run(32);
    burger.release();
  };
  return { body, said, given, grudge, sulk, run, bring };
}

describe("Burg's grudge", () => {
  it("is served a burger far from him, on the screen, that waits on the floor", () => {
    const { grudge, run } = setUp();
    run(2000);
    expect(grudge.burger).toBeNull();
    expect(grudge.hitbox()).toBeNull();
    run(5000);
    const burger = grudge.burger!;
    expect(Math.abs(burger.x - 400)).toBeGreaterThan(300);
    expect(burger.moving).toBe(false);
    const box = grudge.hitbox()!;
    expect(box.y + box.height).toBeGreaterThan(GROUND - 5);
    expect(box.width).toBeLessThan(80);
  });

  it("only ends with the burger on him", () => {
    const { given, run, bring, grudge } = setUp();
    run(7000);
    for (let i = 0; i < 5; i++) grudge.grumble();
    bring(900, 700);
    expect(given).not.toHaveBeenCalled();
    run(3000);
    expect(grudge.burger!.moving).toBe(false);
    bring(420, GROUND - 60);
    expect(given).toHaveBeenCalledOnce();
  });

  it("turns his side to you, and shows all of himself again after", () => {
    const { body, sulk, run } = setUp();
    const shown = (): number => body.children.filter((part) => part.visible).length;
    const before = shown();
    run(600);
    expect(shown()).toBe(1);
    sulk.cancel();
    body.animate({ deltaMs: 16, dx: 0, dy: 0, gait: 0, lift: 0, airborne: false, asleep: false });
    expect(shown()).toBe(before);
  });

  it("complains more when it happens again, without a second burger", () => {
    const { said, grudge, run } = setUp();
    run(7000);
    const { burger } = grudge;
    const lines = said.length;
    grudge.worsen();
    run(100);
    expect(said.length).toBe(lines + 1);
    expect(grudge.burger).toBe(burger);
  });
});
