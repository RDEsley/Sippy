import { Container } from "pixi.js";
import { describe, expect, it } from "vitest";

import { characterById } from "./characters";
import { Effects } from "./Effects";
import { fidgetNames, startFidget } from "./fidgets";
import { NEUTRAL_POSE, type PetHandle } from "./hobbies";

/** Just enough of a pet for it to fidget. */
function standIn(id: string): PetHandle {
  const at = { x: 400, y: 600 };
  return {
    effects: new Effects(),
    character: characterById(id),
    pose: { ...NEUTRAL_POSE },
    body: new Container(),
    x: at.x,
    ground: at.y,
    scale: 1,
    toGlobal: (local: { x: number; y: number }) => ({ x: at.x + local.x, y: at.y + local.y }),
    mouth: () => at,
    headTop: () => at,
    react: () => {},
  } as unknown as PetHandle;
}

describe("Wisp's donut", () => {
  const DONUT = fidgetNames("ghost").indexOf("Eats a donut");

  it.each([16, 100, 160, 250])("is eaten to the last bite, even with frames of %i ms", (ms) => {
    const pet = standIn("ghost");
    const activity = startFidget(pet, DONUT)!;
    activity.update(ms);
    const donut = pet.effects.front.children[0];
    pet.effects.update(ms);
    for (let t = ms * 2; t < 2000; t += ms) {
      activity.update(ms);
      pet.effects.update(ms);
      expect(donut.destroyed, `after ${t} ms`).toBe(false);
    }
    while (activity.update(ms)) pet.effects.update(ms);
    pet.effects.update(ms);
    expect(donut.destroyed).toBe(true);
  });

  it("doesn't stay in the air when something interrupts it", () => {
    const pet = standIn("ghost");
    const activity = startFidget(pet, DONUT)!;
    activity.update(16);
    const donut = pet.effects.front.children[0];
    pet.effects.update(16);
    activity.cancel();
    for (let frame = 0; frame < 3; frame++) pet.effects.update(16);
    expect(donut.destroyed).toBe(true);
  });
});
