import { Application } from "pixi.js";

import {
  confirmDrink,
  currentMood,
  cursorPosition,
  getHistory,
  getSettings,
  onHydrationConfirmed,
  onMischief,
  onMoodChanged,
  onScreensChanged,
  onSettingsChanged,
  onSnoozed,
  onUpdateAvailable,
  openSettings,
  screenLayout,
  updatePetBounds,
  type Rect,
  type Settings,
} from "../shared/bridge";
import { BoundsReporter } from "./hitbox";
import { characterById } from "../pet/characters";
import { Effects } from "../pet/Effects";
import { Pet } from "../pet/Pet";
import { ScreenLayout } from "./screens";
import { drinksToday } from "../shared/stats";

/** How often the pet checks where the cursor is (it follows it with its eyes). */
const CURSOR_POLL_MS = 120;
/** Faster polling while the pet is busy with the cursor. */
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

  const wholeScreen = (): Rect => ({ x: 0, y: 0, width: app.screen.width, height: app.screen.height });
  const screens = new ScreenLayout([wholeScreen()]);
  screens.update(await screenLayout().catch(() => []));
  await onScreensChanged(async () => screens.update(await screenLayout()));

  let settings: Settings = await getSettings();
  const effects = new Effects();
  const pet = new Pet(app.stage, screens, characterById(settings.character), {
    effects,
    onDrink: () => confirmDrink().catch((error) => console.error("Could not confirm drink:", error)),
    onOpenSettings: () => void openSettings(),
  });
  app.stage.addChild(effects, pet.view);

  const applySettings = (next: Settings): void => {
    settings = next;
    pet.setCharacter(characterById(next.character));
    pet.setScale(next.scale);
    pet.setSpeechBubbles(next.speechBubbles);
  };
  applySettings(settings);
  await onSettingsChanged(applySettings);

  const bounds = new BoundsReporter(updatePetBounds);
  app.ticker.add((ticker) => {
    pet.update(ticker.deltaMS);
    effects.update(ticker.deltaMS);
    // While dragging, or while the cursor is in the pet's belly, capture the
    // whole overlay: a fast flick can't drop the pointer-up event, and the
    // swallowed cursor stays hidden wherever it goes.
    const captureAll = pet.isDragging || pet.hasCursorInside;
    document.body.classList.toggle("swallowed", pet.hasCursorInside);
    bounds.report({ hitbox: captureAll ? wholeScreen() : pet.hitbox(), mouth: pet.mouth() });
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
  await onHydrationConfirmed(async () => {
    const today = drinksToday((await getHistory().catch(() => null))?.drinks ?? []);
    pet.celebrate(today, settings.dailyGoal);
  });
  await onSnoozed(() => pet.sulk());
  await onUpdateAvailable((update) => pet.announce(`New version ${update.version}! ✨\nRight-click me to update.`));
  await onMischief((mischief) => pet.onMischief(mischief));
  pet.setMood(await currentMood());

  window.addEventListener("contextmenu", (event) => event.preventDefault());
}

main().catch((error) => console.error("Failed to start the pet:", error));
