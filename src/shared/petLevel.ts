/**
 * Every pet has its own level, from the time it has spent on the desktop
 * with you (only while you're at the computer). Levels unlock new moves,
 * and level 99 masters the pet.
 */

export const MAX_PET_LEVEL = 99;

/** Minutes on the desktop needed to reach `level` (level 1 needs none). */
export function minutesForLevel(level: number): number {
  return Math.round(6 * Math.pow(Math.max(0, level - 1), 1.75));
}

export interface PetLevel {
  level: number;
  /** Minutes spent inside the current level, and needed to finish it. */
  into: number;
  needed: number;
  minutes: number;
  mastered: boolean;
}

export function petLevel(ms: number | undefined): PetLevel {
  const minutes = Math.max(0, (ms ?? 0) / 60_000);
  let level = 1;
  while (level < MAX_PET_LEVEL && minutes >= minutesForLevel(level + 1)) level++;
  const floor = minutesForLevel(level);
  const next = minutesForLevel(level + 1);
  const mastered = level >= MAX_PET_LEVEL;
  return {
    level,
    into: mastered ? 1 : minutes - floor,
    needed: mastered ? 1 : next - floor,
    minutes,
    mastered,
  };
}

export type UnlockId = "hobby" | "special" | "dance" | "stardust" | "finale";

export interface PetUnlock {
  id: UnlockId;
  level: number;
  icon: string;
  name: string;
  description: string;
}

/** What pets learn as they level up, the same levels for every pet. */
export const PET_UNLOCKS: readonly PetUnlock[] = [
  {
    id: "hobby",
    level: 1,
    icon: "🎪",
    name: "Hobbies",
    description: "Three favourite pastimes, whenever it feels like it.",
  },
  { id: "special", level: 10, icon: "✨", name: "Ultimate", description: "A special move only this pet knows." },
  { id: "dance", level: 25, icon: "💃", name: "Happy dance", description: "Dances when you reach your goal." },
  { id: "stardust", level: 50, icon: "🌠", name: "Stardust", description: "Leaves a trail of its own when thrown." },
  {
    id: "finale",
    level: MAX_PET_LEVEL,
    icon: "👑",
    name: "Grand finale",
    description: "Mastery: a show across your whole screen, a throne to sit on and a name that shines.",
  },
];

export const hasUnlocked = (level: number, id: UnlockId): boolean =>
  level >= (PET_UNLOCKS.find((unlock) => unlock.id === id)?.level ?? Infinity);

/** "4 h 20 min" of time together. */
export function timeTogether(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = Math.floor(minutes % 60);
  return hours ? `${hours} h ${String(rest).padStart(2, "0")}` : `${rest} min`;
}
