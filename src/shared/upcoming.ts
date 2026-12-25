import type { Settings } from "./bridge";

/**
 * Pets that aren't out yet. Only testers see them; nobody can get one, and
 * nothing counts them. The core has the same list (`UPCOMING_PETS` in wallet.rs).
 */
export const UPCOMING_PETS: readonly string[] = ["zombie"];

/** Whether a pet is out, or it's a tester looking. */
export const isPetVisible = (pet: string, settings: Pick<Settings, "testerMode">): boolean =>
  !!settings.testerMode || !UPCOMING_PETS.includes(pet);
