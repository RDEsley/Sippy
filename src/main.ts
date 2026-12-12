import { Application } from "pixi.js";

import {
  confirmDrink,
  currentMood,
  cursorPosition,
  onHydrationConfirmed,
  onMoodChanged,
  onSnoozed,
  updatePetBounds,
  type Rect,
} from "./bridge";
import { BoundsReporter } from "./hitbox";
import { Pet } from "./pet/Pet";

/** How often an annoyed pet checks where the cursor is. */
const CURSOR_POLL_MS = 150;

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

  const pet = new Pet(app.stage, () => app.screen, {
    onDrink: () => confirmDrink().catch((error) => console.error("Could not confirm drink:", error)),
  });
  app.stage.addChild(pet.view);

  const bounds = new BoundsReporter(updatePetBounds);
  const wholeScreen = (): Rect => ({ x: 0, y: 0, width: app.screen.width, height: app.screen.height });

  app.ticker.add((ticker) => {
    pet.update(ticker.deltaMS);
    // While dragging, capture the whole overlay so a fast flick can never
    // leave the cursor outside the pet and drop the pointer-up event.
    const body = pet.bodyBounds();
    bounds.report({ hitbox: pet.isDragging ? wholeScreen() : pet.hitbox(), body });
  });

  // The overlay is click-through, so it cannot see the cursor by itself:
  // ask the core while the pet is chasing it.
  setInterval(() => {
    if (!pet.followsCursor) return;
    cursorPosition()
      .then((point) => pet.lookAt(point))
      .catch(() => {});
  }, CURSOR_POLL_MS);

  await onMoodChanged((mood) => pet.setMood(mood));
  await onHydrationConfirmed(() => pet.celebrate());
  await onSnoozed(() => pet.sulk());
  pet.setMood(await currentMood());

  window.addEventListener("contextmenu", (event) => event.preventDefault());
}

main().catch((error) => console.error("Failed to start the pet:", error));
