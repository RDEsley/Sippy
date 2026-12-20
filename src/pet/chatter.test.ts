import { describe, expect, it } from "vitest";

import { DECK, Recent, SubjectDeck } from "./chatter";

describe("chatter", () => {
  it("every round brings lessons, and just one question", () => {
    const deck = new SubjectDeck();
    for (let round = 0; round < 20; round++) {
      const dealt = DECK.map(() => deck.next());
      expect(dealt.filter((subject) => subject === "lesson")).toHaveLength(4);
      expect(dealt.filter((subject) => subject === "question")).toHaveLength(1);
    }
  });

  it("doesn't repeat what was just said", () => {
    const recent = new Recent(2);
    recent.add("a");
    recent.add("b");
    expect(recent.fresh(["a", "b", "c"], String)).toEqual(["c"]);
    recent.add("c");
    expect(recent.fresh(["a", "b", "c"], String)).toEqual(["a"]);
    expect(recent.fresh(["b", "c"], String)).toEqual(["b", "c"]);
  });
});
