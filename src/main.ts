import { Application } from "pixi.js";

import {
  confirmDrink,
  currentMood,
  cursorPosition,
  onHydrationConfirmed,
  onMischief,
  onMoodChanged,
  onSnoozed,
  updatePetBounds,
  type Rect,
} from "./bridge";
import { BoundsReporter } from "./hitbox";
import { Effects } from "./pet/Effects";
import { Pet } from "./pet/Pet";

/** How often the pet checks where the cursor is (it follows it with its eyes). */
const CURSOR_POLL_MS = 120;
/** Faster polling while the pet sucks the cursor in, for smooth slurp effects. */
const CURSOR_POLL_GRABBING_MS = 33;

async function main(): Promise<void> {
  const app = new Application();
  await app.init({
    backgroundAlpha: 0,
    resizeTo: window,
    antialias: true,
    resolution: window.devicePixelRatio,
    autoDensity: true,
  });
  document.body.appendChild(app.canvas);

  // Receive pointer moves anywhere on the overlay, so drags keep tracking
  // the cursor even when it briefly outruns the pet.
  app.stage.eventMode = "static";
  app.stage.hitArea = app.screen;

  const effects = new Effects();
  const pet = new Pet(app.stage, () => app.screen, {
    effects,
    onDrink: () => confirmDrink().catch((error) => console.error("Could not confirm drink:", error)),
  });
  // Effects sit behind the pet, so slurp streaks vanish into its mouth.
  app.stage.addChild(effects, pet.view);

  const bounds = new BoundsReporter(updatePetBounds);
  const wholeScreen = (): Rect => ({ x: 0, y: 0, width: app.screen.width, height: app.screen.height });

  app.ticker.add((ticker) => {
    pet.update(ticker.deltaMS);
    effects.update(ticker.deltaMS);
    // While dragging, capture the whole overlay so a fast flick can never
    // leave the cursor outside the pet and drop the pointer-up event.
    bounds.report({ hitbox: pet.isDragging ? wholeScreen() : pet.hitbox(), mouth: pet.mouth() });
  });

  // The overlay is click-through, so it cannot see the cursor by itself:
  // ask the core where it is.
  const pollCursor = async (): Promise<void> => {
    try {
      pet.lookAt(await cursorPosition());
    } catch {
      // Not fatal: the pet just keeps looking where it last saw the cursor.
    }
    setTimeout(pollCursor, pet.isGrabbing ? CURSOR_POLL_GRABBING_MS : CURSOR_POLL_MS);
  };
  void pollCursor();

  await onMoodChanged((mood) => pet.setMood(mood));
  await onHydrationConfirmed(() => pet.celebrate());
  await onSnoozed(() => pet.sulk());
  await onMischief((mischief) => pet.onMischief(mischief));
  pet.setMood(await currentMood());

  window.addEventListener("contextmenu", (event) => event.preventDefault());
}

main().catch((error) => console.error("Failed to start the pet:", error));
