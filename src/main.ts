import { Application } from "pixi.js";

import { onHydrationConfirmed, updateHitbox, type Rect } from "./bridge";
import { HitboxReporter } from "./hitbox";
import { Pet } from "./pet/Pet";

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

  const pet = new Pet(app.stage, () => app.screen);
  app.stage.addChild(pet.view);

  const hitbox = new HitboxReporter(updateHitbox);
  const wholeScreen = (): Rect => ({ x: 0, y: 0, width: app.screen.width, height: app.screen.height });

  app.ticker.add((ticker) => {
    pet.update(ticker.deltaMS);
    // While dragging, capture the whole overlay so a fast flick can never
    // leave the cursor outside the pet and drop the pointer-up event.
    hitbox.report(pet.isDragging ? wholeScreen() : pet.hitbox());
  });

  await onHydrationConfirmed(() => pet.celebrate());

  window.addEventListener("contextmenu", (event) => event.preventDefault());
}

main().catch((error) => console.error("Failed to start the pet:", error));
