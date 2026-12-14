import { describe, expect, it } from "vitest";
import { beakFor, type Mouth } from "./Face";

describe("beakFor", () => {
  it("only ever opens or shuts a beak", () => {
    const mouths: Mouth[] = [
      ...["smile", "grin", "flat", "pout", "shout", "smirk", "drool", "inhale", "full", "o", "wavy", "blep"],
      ...["cat", "frown", "laugh", "scream"],
    ] as Mouth[];
    for (const mouth of mouths) expect(["closed", "open", "wide"]).toContain(beakFor(mouth));
  });

  it("opens wide for big sounds and shuts for quiet faces", () => {
    expect(beakFor("shout")).toBe("wide");
    expect(beakFor("scream")).toBe("wide");
    expect(beakFor("o")).toBe("open");
    expect(beakFor("laugh")).toBe("open");
    expect(beakFor("smile")).toBe("closed");
    expect(beakFor("pout")).toBe("closed");
  });
});
