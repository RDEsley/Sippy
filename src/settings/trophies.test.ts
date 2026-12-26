import { describe, expect, it } from "vitest";
import type { Achievement } from "../shared/progress";
import { sortTrophies } from "./trophies";

const trophy = (id: string, unlocked: boolean, rate: number): Achievement => ({
  id,
  icon: "🏆",
  name: id,
  description: id,
  unlocked,
  rate,
});

describe("the trophies on the profile", () => {
  it("start with yours, the rarest first, then what's left, the easiest first", () => {
    const list = [
      trophy("hard", false, 1),
      trophy("common", true, 90),
      trophy("easy", false, 60),
      trophy("rare", true, 5),
    ];
    expect(sortTrophies(list).map(({ id }) => id)).toEqual(["rare", "common", "easy", "hard"]);
  });
});
