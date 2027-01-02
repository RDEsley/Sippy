import { describe, expect, it, vi } from "vitest";
import { Container } from "pixi.js";

import { CHARACTERS } from "./characters";
import type { Effects } from "./Effects";
import { grandFinale } from "./finale";
import { SCENES } from "./finaleScenes";
import { NEUTRAL_POSE, type Activity, type PetHandle } from "./hobbies";
import { formHobbies, MOVES } from "./moves";
import { neverHit } from "./xaksDeeds";
import { openPlace } from "./xaksScenes";

// Text and filters need a browser; here they only have to take up a place.
vi.mock("pixi.js", async (original) => {
  const pixi = await original<typeof import("pixi.js")>();
  class Text extends pixi.Container {
    text = "";
    style = {};
    anchor = { set: vi.fn() };
    override get width(): number {
      return 100;
    }
  }
  class AlphaFilter {
    alpha = 1;
  }
  class ColorMatrixFilter {
    matrix: number[] = [];
  }
  // Gradients are painted on a canvas: a plain color will do here.
  const FillGradient = function () {
    return { color: 0xffffff };
  };
  return { ...pixi, Text, AlphaFilter, ColorMatrixFilter, FillGradient };
});

/** A pet on an empty stage that keeps track of the props still on it. */
function stage(id: string, x = 400) {
  const props = new Set<Container>();
  const layer = new Container();
  const front = new Container();
  const effects = new Proxy({} as Effects, {
    get: (_, name) => {
      if (name === "front") return front;
      if (name === "position") return layer.position;
      if (name === "addChildAt") return (view: Container) => layer.addChild(view);
      if (name === "thing")
        return (view: Container, at: { x: number; y: number }, motion: { lifeMs: number }) => {
          view.position.set(at.x, at.y);
          layer.addChild(view);
          if (motion.lifeMs >= 60_000) props.add(view); // The rest goes away on its own.
        };
      if (name === "remove")
        return (view: Container) => {
          if (props.delete(view)) view.destroy({ children: true });
        };
      if (name === "release") return (view: Container) => props.delete(view);
      return vi.fn();
    },
  });
  const pose = { ...NEUTRAL_POSE };
  const pet = {
    effects,
    pose,
    x,
    ground: 900,
    scale: 1,
    level: 10,
    cursor: { x: 900, y: 500 },
    front: new Container(),
    body: new Container(),
    character: CHARACTERS.find((character) => character.id === id)!,
    screens: {
      areaAt: () => ({ x: 0, y: 0, width: 1600, height: 900 }),
      groundAt: () => 900,
      span: { left: 0, right: 1600 },
    },
    toGlobal: (at: { x: number; y: number }) => ({ x: pet.x + at.x, y: 900 + at.y - pose.hover }),
    mouth: () => ({ x: pet.x, y: 870 }),
    headTop: () => ({ x: pet.x, y: 820 }),
    setX: (to: number) => (pet.x = to),
    walkTowards: (to: number, speed: number, deltaMs: number) => {
      const step = Math.min(Math.abs(to - pet.x), speed * deltaMs);
      pet.x += Math.sign(to - pet.x) * step;
      return Math.abs(to - pet.x) < 1;
    },
    say: vi.fn(),
    react: vi.fn(),
    pushCursor: vi.fn(),
    dropCursor: vi.fn(() => true),
    chaseCursor: () => ({ x: 900, y: 500 }),
    takeKeys: () => 0,
    drawHat: () => new Container(),
  };
  return { pet: pet as unknown as PetHandle, props };
}

function finish(activity: Activity): boolean {
  for (let ms = 0; ms < 40_000; ms += 16) if (!activity.update(16)) return true;
  return false;
}

/** The big ones: every ultimate, its rare surprise and every grand finale. */
const shows = Object.entries(MOVES).flatMap(([id, { ultimate, encore }]) => [
  { id, name: "ultimate", play: ultimate.play },
  ...(encore ? [{ id, name: "surprise", play: encore }] : []),
  { id, name: "grand finale", play: grandFinale },
]);

const hobbies = Object.entries(MOVES).flatMap(([id, set]) =>
  [...set.hobbies, ...(formHobbies(id) ?? []), ...(set.subHobbies ?? [])].map((hobby) => ({ id, ...hobby })),
);

/** The ones that are only around for an event come with more to do. */
const EVENT_PETS = ["elf", "mage", "ghost", "slime", "reindeer", "pirate"];

describe("Pets' moves", () => {
  it("are three hobbies and an ultimate for every pet, and six hobbies for the event ones", () => {
    expect(Object.keys(MOVES).sort()).toEqual(CHARACTERS.map(({ id }) => id).sort());
    for (const [id, { hobbies, ultimate }] of Object.entries(MOVES)) {
      const all = [...hobbies, ...(formHobbies(id) ?? [])];
      expect(all.length, id).toBe(EVENT_PETS.includes(id) ? 6 : 3);
      expect(new Set([...all, ultimate].map(({ name }) => name)).size, id).toBe(all.length + 1);
    }
  });

  it.each(hobbies)("$id: $name ends on its own, back to normal and with nothing left on screen", ({ id, play }) => {
    for (const x of [400, 1500]) {
      const { pet, props } = stage(id, x);
      expect(finish(play(pet))).toBe(true);
      expect(props.size).toBe(0);
      expect(pet.pose.alpha).toBe(1);
      expect(pet.x).toBeGreaterThanOrEqual(0);
      expect(pet.x).toBeLessThanOrEqual(1600);
    }
  });

  it.each([true, false])("Xaks gets away from a wall, and only answers a hard throw (hard: %s)", (hard) => {
    const { pet, props } = stage("pirate");
    expect(finish(neverHit(pet, hard))).toBe(true);
    expect(pet.dropCursor).toHaveBeenCalledTimes(hard ? 1 : 0);
    expect(props.size).toBe(0);
    expect(pet.pose.alpha).toBe(1);
  });

  it("leave the place they opened, with a fade", () => {
    const { pet } = stage("pirate");
    type Motion = Parameters<Effects["thing"]>[2];
    let motion: Motion | undefined;
    const effects = { thing: (_view: Container, _at: unknown, given: Motion) => void (motion = given) };
    const leave = openPlace({ ...pet, effects } as unknown as PetHandle, "voyage");
    const particle = { lifeMs: 50_000 } as Parameters<NonNullable<Motion["tick"]>>[0];
    motion!.tick!(particle, 16);
    expect(particle.lifeMs).toBe(50_000);
    leave();
    motion!.tick!(particle, 16);
    expect(particle.lifeMs).toBeLessThan(1000);
  });

  it.each(hobbies)("$id: $name can be interrupted at any moment", ({ id, play }) => {
    for (let after = 0; after < 13_000; after += 650) {
      const { pet, props } = stage(id);
      const activity = play(pet);
      for (let ms = 0; ms < after; ms += 16) activity.update(16);
      activity.cancel();
      expect(props.size).toBe(0);
    }
  });

  it.each(shows)("$id: its $name ends on its own and leaves nothing on screen", ({ id, play }) => {
    const { pet, props } = stage(id);
    expect(finish(play(pet))).toBe(true);
    expect(props.size).toBe(0);
    expect(pet.pose.alpha).toBe(1);
  });

  it.each(shows)("$id: its $name can be interrupted at any moment", ({ id, play }) => {
    for (let after = 0; after < 18_000; after += 1500) {
      const { pet, props } = stage(id);
      const activity = play(pet);
      for (let ms = 0; ms < after; ms += 32) activity.update(32);
      activity.cancel();
      expect(props.size).toBe(0);
    }
  });

  it("give Lumi nine sub hobbies, and every one of them can be interrupted", () => {
    const games = MOVES.elf.subHobbies ?? [];
    expect(games).toHaveLength(9);
    for (const { play } of games) {
      for (let after = 0; after < 24_000; after += 1700) {
        const { pet, props } = stage("elf");
        const activity = play(pet);
        for (let ms = 0; ms < after; ms += 32) activity.update(32);
        activity.cancel();
        expect(props.size).toBe(0);
        expect(pet.pose).toEqual(NEUTRAL_POSE);
      }
    }
  });

  it("give every pet a world of its own for the grand finale", () => {
    const worlds = CHARACTERS.map(({ id }) => SCENES[id]);
    expect(worlds).not.toContain(undefined);
    expect(new Set(worlds).size).toBe(CHARACTERS.length);
  });

  it("tell every hobby of a pet apart by name, to take turns", () => {
    for (const { id } of CHARACTERS) {
      for (const hobbies of [MOVES[id].hobbies, formHobbies(id) ?? []])
        expect(new Set(hobbies.map(({ name }) => name)).size, id).toBe(hobbies.length);
    }
  });
});
