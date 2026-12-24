/**
 * What only some pets have: a cape, a mask, more tails, a throne, another
 * shape. The Pet page and the test lab both ask here, so an option never
 * shows up for a pet it does nothing for.
 */
import type { Settings } from "../shared/bridge";
import type { IconName } from "../shared/icons";
import { L, tr } from "../shared/i18n";
import { characterById, type Character } from "../pet/characters";

/** A cape that comes off, in either of its shapes. */
export const hasCape = (pet: Character): boolean => !!pet.cape || !!pet.form?.cape;
/** A mask to wear, which only its other shape has. */
export const hasMask = (pet: Character): boolean => !!pet.form?.masked;

export interface PetExtra {
  id: "throne" | "growth" | "cape" | "mask";
  icon: IconName;
  name: string;
  description: string;
  on: boolean;
  /** The settings that turn it on or off. */
  set(on: boolean): Partial<Settings>;
}

/** The switches the chosen pet has, for a tester: at level 99, so with a throne. */
export function petExtras(settings: Settings): PetExtra[] {
  const pet = characterById(settings.character);
  const { accessories } = settings;
  const asPerson = L("Only seen in its person shape", "Só aparece na forma de pessoa");
  const extras: PetExtra[] = [
    {
      id: "throne",
      icon: "throne",
      name: tr("Throne"),
      description: tr("Turn it off to sit on the cushion instead"),
      on: settings.throne !== false,
      set: (throne) => ({ throne }),
    },
  ];
  if (pet.growth)
    extras.push({
      id: "growth",
      icon: "tails",
      name: tr("Nine tails"),
      description: L("All nine tails, or just one", "As nove caudas, ou só uma"),
      on: settings.petGrowth !== false,
      set: (petGrowth) => ({ petGrowth }),
    });
  if (hasCape(pet))
    extras.push({
      id: "cape",
      icon: "cape",
      name: tr("Cape"),
      description: pet.cape ? tr("Wear it, or show just the outfit") : asPerson,
      on: !accessories.capeless,
      set: (on) => ({ accessories: { ...accessories, capeless: !on } }),
    });
  if (hasMask(pet))
    extras.push({
      id: "mask",
      icon: "mask",
      name: tr("Mask"),
      description: asPerson,
      on: !!accessories.masked,
      set: (masked) => ({ accessories: { ...accessories, masked } }),
    });
  return extras;
}
