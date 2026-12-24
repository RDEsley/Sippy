import { describe, expect, it, vi } from "vitest";
import { Container } from "pixi.js";

import { AzulBody } from "./azulBody";
import { checkUp, cottonCandy, gentleGiant, grassNap } from "./azulPlay";
import { characterById } from "./characters";
import type { Effects } from "./Effects";
import { NEUTRAL_POSE, type Activity, type PetHandle } from "./hobbies";

const azul = characterById("reindeer");
const still = { deltaMs: 16, dx: 0, dy: 0, gait: 0, lift: 0, airborne: false, asleep: false };

/** A pet on an empty stage that keeps track of the props still on it. */
function stage(body: Container = new AzulBody()) {
  const props = new Set<Container>();
  const layer = new Container();
  const effects = new Proxy({} as Effects, {
    get: (_, name) => {
      if (name === "thing")
        return (view: Container, _at: unknown, motion: { lifeMs: number }) => {
          layer.addChild(view);
          if (motion.lifeMs >= 60_000) props.add(view); // The rest goes away on its own.
        };
      if (name === "remove")
        return (view: Container) => {
          if (props.delete(view)) view.destroy({ children: true });
        };
      return vi.fn();
    },
  });
  const pet = {
    effects,
    body,
    character: azul,
    pose: { ...NEUTRAL_POSE },
    x: 400,
    ground: 900,
    scale: 1,
    screens: { areaAt: () => ({ x: 0, y: 0, width: 1600, height: 900 }) },
    toGlobal: ({ x, y }: { x: number; y: number }) => ({ x: 400 + x, y: 900 + y }),
    mouth: () => ({ x: 400, y: 849 }),
    say: vi.fn(),
    react: vi.fn(),
    drawHat: () => new Container(),
  } as unknown as PetHandle;
  return { pet, props };
}

function finish(activity: Activity): boolean {
  for (let ms = 0; ms < 40_000; ms += 16) if (!activity.update(16)) return true;
  return false;
}

describe("Azul's arms", () => {
  it("reach for something, and go back to its sides", () => {
    const body = new AzulBody();
    const rest = { ...body.hand(1) };
    body.reach({ right: { x: 46, y: -20 } });
    for (let i = 0; i < 80; i++) azul.animate!(body, still);
    expect(body.hand(1).x).toBeCloseTo(46, 1);
    body.reach();
    for (let i = 0; i < 80; i++) azul.animate!(body, still);
    expect(body.hand(1).x).toBeCloseTo(rest.x, 1);
  });

  it("leave a pet wearing the user's picture alone", () => {
    expect(() => azul.animate!(new Container(), still)).not.toThrow();
  });
});

describe("Azul's hobbies and special move", () => {
  it.each([cottonCandy, checkUp, grassNap])("%o ends with nothing left on screen", (hobby) => {
    for (const body of [new AzulBody(), new Container()]) {
      const { pet, props } = stage(body);
      expect(finish(hobby(pet))).toBe(true);
      expect(props.size).toBe(0);
    }
  });

  it("turns into a giant, and is itself again at the end", () => {
    const { pet, props } = stage();
    expect(finish(gentleGiant(pet))).toBe(true);
    expect(props.size).toBe(0);
    expect(pet.pose.alpha).toBe(1);
  });

  it("can be interrupted at any moment", () => {
    for (let after = 0; after < 12_000; after += 700) {
      const { pet, props } = stage();
      const activity = gentleGiant(pet);
      for (let ms = 0; ms < after; ms += 16) activity.update(16);
      activity.cancel();
      expect(props.size).toBe(0);
    }
  });
});
