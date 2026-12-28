import { beforeEach, describe, expect, it } from "vitest";

import { Cycle } from "./cycle";

const LINES = ["one", "two", "three", "four"];

describe("taking turns", () => {
  let saved: Map<string, string>;
  const store = {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
  };
  const take = (cycle: Cycle, times: number, list = "a", items = LINES): (string | undefined)[] =>
    Array.from({ length: times }, () => cycle.next(list, items, String));

  beforeEach(() => (saved = new Map()));

  it("goes in order, and only repeats after everything else", () => {
    expect(take(new Cycle(store), 10)).toEqual([...LINES, ...LINES, "one", "two"]);
  });

  it("keeps a place in each list, across restarts", () => {
    take(new Cycle(store), 2, "animals");
    take(new Cycle(store), 1, "history");
    const later = new Cycle(store);
    expect(later.next("animals", LINES, String)).toBe("three");
    expect(later.next("history", LINES, String)).toBe("two");
  });

  it("doesn't bring a hidden line's neighbours back early", () => {
    const cycle = new Cycle(store);
    take(cycle, 2);
    expect(take(cycle, 2, "a", ["one", "three", "four"])).toEqual(["three", "four"]);
  });

  it("starts over only what it was asked for", () => {
    const cycle = new Cycle(store);
    take(cycle, 4);
    // A round of just some of them...
    expect(take(cycle, 1, "a", ["one", "two"])).toEqual(["one"]);
    // ...leaves the others as said, so the one still owed comes first.
    expect(take(cycle, 1)).toEqual(["two"]);
  });

  it("never opens a new round with what closed the last", () => {
    const cycle = new Cycle(store);
    take(cycle, 2, "a", ["one", "two"]);
    expect(take(cycle, 1, "a", ["two"])).toEqual(["two"]);
    expect(take(cycle, 1, "a", ["two", "one"])).toEqual(["one"]);
  });

  it("takes new lines into the round, and survives a broken save", () => {
    take(new Cycle(store), 4);
    expect(new Cycle(store).next("a", [...LINES, "five"], String)).toBe("five");
    for (const broken of ["{oops", "[1,2]", '{"a":7}', "null"]) {
      saved.set("pdsw.said", broken);
      expect(new Cycle(store).next("a", LINES, String)).toBe("one");
    }
    const full = {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      },
    };
    expect(new Cycle(full).next("a", LINES, String)).toBe("one");
    expect(new Cycle(store).next("a", [], String)).toBeUndefined();
  });
});
