import { describe, expect, it, vi } from "vitest";
import { Container, Graphics } from "pixi.js";

import type { Effects } from "./Effects";
import { ATTACKS, nextSeal, SEALS, SpellThrow } from "./lumiAttacks";

/** An empty stage that remembers what's still on it. */
function stage() {
  const props = new Set<Container>();
  const effects = new Proxy({} as Effects, {
    get: (_, name) => {
      if (name === "thing")
        return (view: Container, at: { x: number; y: number }, motion: { lifeMs: number }) => {
          view.position.set(at.x, at.y);
          if (motion.lifeMs >= 60_000) props.add(view); // The rest goes away on its own.
        };
      if (name === "remove") return (view: Container) => props.delete(view);
      return vi.fn();
    },
  });
  return { effects, props };
}

const cast = (effects: Effects, kind?: string): SpellThrow =>
  new SpellThrow(
    effects,
    1,
    700,
    600,
    () => ({ x: 100, y: 500 }),
    () => ({ x: 600, y: 400 }),
    kind,
  );

describe("Lumi's spells on the cursor", () => {
  it.each(Object.keys(ATTACKS))("%s lands when told to, and clears up after itself", (kind) => {
    const { effects, props } = stage();
    const spell = cast(effects, kind);
    for (let ms = 0; ms < 1300; ms += 16) spell.update(16);
    spell.hit(30, -10);
    expect(spell.done).toBe(true);
    expect(props.size).toBe(0);
  });

  it.each(Object.keys(ATTACKS))("%s fades if the hit never comes", (kind) => {
    const { effects, props } = stage();
    const spell = cast(effects, kind);
    for (let ms = 0; ms < 3000; ms += 16) spell.update(16);
    expect(spell.done).toBe(true);
    expect(props.size).toBe(0);
  });

  it("never throws the same spell twice in a row", () => {
    const { effects } = stage();
    let last = "";
    for (let i = 0; i < 40; i++) {
      const { kind } = cast(effects);
      expect(kind).not.toBe(last);
      last = kind;
    }
  });

  it("holds the cursor in a different way each time", () => {
    const { effects } = stage();
    let seal = nextSeal();
    for (let i = 0; i < 20; i++) {
      const next = nextSeal(seal);
      expect(next).not.toBe(seal);
      seal = next;
    }
    for (const each of SEALS) {
      const g = new Graphics();
      each.pull(g, { x: 500, y: 300 }, { x: 100, y: 500 }, 1200, effects);
      each.hold(g, { x: 100, y: 500 }, 1200, effects);
      each.burst(effects, { x: 100, y: 500 });
    }
  });
});
