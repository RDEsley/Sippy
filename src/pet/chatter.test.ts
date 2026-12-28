import { describe, expect, it } from "vitest";

import { DECK, Recent, SubjectDeck } from "./chatter";

describe("chatter", () => {
  it("every round is mostly lessons, and only once about itself", () => {
    const deck = new SubjectDeck();
    for (let round = 0; round < 20; round++) {
      const dealt = DECK.map(() => deck.next());
      expect(dealt.filter((subject) => subject === "lesson")).toHaveLength(11);
      expect(dealt.filter((subject) => subject === "question")).toHaveLength(3);
      expect(dealt.filter((subject) => subject === "own")).toHaveLength(1);
    }
  });

  it("brings back the reactions said longest ago", () => {
    const recent = new Recent(3);
    recent.add("a");
    recent.add("b");
    expect(recent.due(["a", "b", "c"])).toEqual(["c"]);
    recent.add("c");
    expect(recent.saidAll(["a", "b", "c"])).toBe(true);
    expect(recent.due(["a", "b", "c"])).toEqual(["a", "b"]);
  });
});
