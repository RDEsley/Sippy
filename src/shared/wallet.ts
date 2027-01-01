/**
 * Drops 💧 and the pet shop, on the UI side: which pets everyone starts
 * with, the mission that unlocks each of the others for free, and which
 * rewards the history has earned. What a reward pays and what a pet costs
 * is decided by the core (src-tauri/src/wallet.rs), which also keeps the
 * balance and pays each reward only once.
 */
import type { History, Settings, Wallet } from "./bridge";
import { L } from "./i18n";
import { petLevel } from "./petLevel";
import { achievements, dailyQuests, experience, levelFor, startOfWeek, weeklyQuests } from "./progress";
import { bestStreak, daySpans, goalOn, metGoal, responseTimes } from "./stats";

/** Pets everyone has from the start. */
export const STARTER_PETS: readonly string[] = ["droplet", "rock", "cloud"];

/** Event pets, shown apart from the rest (the core decides until when they can join). */
export const SPECIAL_PETS: readonly string[] = ["elf", "mage", "ghost", "slime", "reindeer", "pirate"];

const COMMON_PETS: readonly string[] = ["bunny", "frog", "mochi", "penguin", "rock", "spider"];

export type PetRarity = "common" | "rare" | "special";

/** How rare a pet is. Only the rare ones and up get the band across the screen in their ultimate. */
export function petRarity(pet: string): PetRarity {
  return SPECIAL_PETS.includes(pet) ? "special" : COMMON_PETS.includes(pet) ? "common" : "rare";
}

export const petRarityName = (rarity: PetRarity): string =>
  ({ common: L("Common", "Comum"), rare: L("Rare", "Raro"), special: L("Special", "Especial") })[rarity];

const QUICK_MS = 5 * 60 * 1000;
/** Pet levels that pay drops (the core knows how many). */
const PET_MILESTONES = [5, 10, 25, 50, 99] as const;

export interface Mission {
  pet: string;
  icon: string;
  /** What to do, in the current language. */
  text: () => string;
  /** `streak` is the best goal streak so far, for a caller that already knows it. */
  progress: (history: History, goal: number, streak?: number) => { value: number; target: number };
}

/** Reaching the goal `target` days in a row, each day with the goal it had. */
const streakOf =
  (target: number): Mission["progress"] =>
  (history, goal, streak = bestStreak(history.drinks, goalOn(history, goal))) => ({ value: streak, target });

/** The highest level any pet has reached. */
function topPetLevel(history: History): number {
  return Math.max(1, ...Object.values(history.petTime ?? {}).map((ms) => petLevel(ms).level));
}

/** One mission per locked pet, roughly from the quickest to the hardest. Ferris, Zip and Burg have none: they're only for sale. */
export const MISSIONS: readonly Mission[] = [
  {
    pet: "frog",
    icon: "⭐",
    text: () => L("Get any pet to level 5", "Leve qualquer pet ao nível 5"),
    progress: (history) => ({ value: topPetLevel(history), target: 5 }),
  },
  {
    pet: "mochi",
    icon: "⏱️",
    text: () =>
      L("Drink within 5 minutes of a reminder 10 times", "Beba até 5 minutos depois de um lembrete, 10 vezes"),
    progress: (history) => ({
      value: responseTimes(history.reminders, history.drinks).filter((time) => time <= QUICK_MS).length,
      target: 10,
    }),
  },
  {
    pet: "penguin",
    icon: "🎯",
    text: () => L("Reach your daily goal 3 days in a row", "Bata sua meta 3 dias seguidos"),
    progress: streakOf(3),
  },
  {
    pet: "slime",
    icon: "🤾",
    text: () => L("Throw your pet 25 times", "Arremesse seu pet 25 vezes"),
    progress: (history) => ({ value: history.throws?.length ?? 0, target: 25 }),
  },
  {
    pet: "ghost",
    icon: "💬",
    text: () => L("Answer 20 of your pet's questions", "Responda 20 perguntas do seu pet"),
    progress: (history) => ({ value: history.chats?.length ?? 0, target: 20 }),
  },
  {
    pet: "fox",
    icon: "🦊",
    text: () => L("Pet your pet 40 times", "Faça carinho no seu pet 40 vezes"),
    progress: (history) => ({ value: history.pets?.length ?? 0, target: 40 }),
  },
  {
    pet: "spider",
    icon: "🕷️",
    text: () => L("Reach your daily goal 5 days in a row", "Bata sua meta 5 dias seguidos"),
    progress: streakOf(5),
  },
  {
    pet: "reindeer",
    icon: "🩺",
    text: () => L("Reach your daily goal 7 days in a row", "Bata sua meta 7 dias seguidos"),
    progress: streakOf(7),
  },
  {
    pet: "elf",
    icon: "🌟",
    text: () => L("Get any pet to level 25", "Leve qualquer pet ao nível 25"),
    progress: (history) => ({ value: topPetLevel(history), target: 25 }),
  },
  {
    pet: "mage",
    icon: "🔥",
    text: () => L("Reach your daily goal 10 days in a row", "Bata sua meta 10 dias seguidos"),
    progress: streakOf(10),
  },
  {
    pet: "pirate",
    icon: "🏴‍☠️",
    text: () => L("Reach your daily goal 14 days in a row", "Bata sua meta 14 dias seguidos"),
    progress: streakOf(14),
  },
];

export const missionFor = (pet: string): Mission | undefined => MISSIONS.find((mission) => mission.pet === pet);

/** Whether the user can pick a pet: owned, a starter, or anything in tester mode. */
export function ownsPet(pet: string, wallet: Wallet | null, settings: Pick<Settings, "testerMode">): boolean {
  return !!settings.testerMode || STARTER_PETS.includes(pet) || !!wallet?.pets.includes(pet);
}

/** Special pets come with an event: they can only join until it ends. */
export const isEventPet = (pet: string, wallet: Wallet | null): boolean => !!wallet?.eventPets.includes(pet);

export function eventOver(wallet: Wallet | null, now = Date.now()): boolean {
  return !!wallet && now >= wallet.eventEndsMs;
}

/** Whole days and hours until the event ends; the last hour still counts as one. */
export function eventTimeLeft(wallet: Wallet, now = Date.now()): { days: number; hours: number } {
  const hours = Math.max(0, Math.ceil((wallet.eventEndsMs - now) / 3_600_000));
  return { days: Math.floor(hours / 24), hours: hours % 24 };
}

/** The event's last day, like "January 31". */
export function eventLastDay(wallet: Wallet): string {
  return new Date(wallet.eventEndsMs - 1).toLocaleDateString(L("en-US", "pt-BR"), { day: "numeric", month: "long" });
}

export function priceOf(pet: string, wallet: Wallet | null): number | undefined {
  return wallet?.prices.find((tag) => tag.id === pet)?.price;
}

/** What a pet costs in rare coins. */
export function coinPriceOf(pet: string, wallet: Wallet | null): number | undefined {
  return wallet?.petCoinPrices?.find((tag) => tag.id === pet)?.price;
}

export type PetSort = { by: "level" | "rarity"; descending: boolean };

/** Where a pet goes by rarity. Between two as rare as each other, starters first, then by price. */
function rarity(pet: string, wallet: Wallet | null): number {
  const group = { common: 0, rare: 1_000_000, special: 2_000_000 }[petRarity(pet)];
  return group + (STARTER_PETS.includes(pet) ? 0 : (priceOf(pet, wallet) ?? 1));
}

/** Pets in the chosen order. Ties keep the order they came in. */
export function sortPets(
  pets: readonly string[],
  { by, descending }: PetSort,
  wallet: Wallet | null,
  petTime: History["petTime"] | undefined,
): string[] {
  const value = (pet: string): number => (by === "level" ? (petTime?.[pet] ?? 0) : rarity(pet, wallet));
  return [...pets].sort((a, b) => (value(a) - value(b)) * (descending ? -1 : 1));
}

/** "2026-12-13", in local time. */
function dayId(time: number | Date): string {
  const date = new Date(time);
  const pad = (n: number): string => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * Every reward the history has earned, as ids the core knows how to pay:
 * goal days, today's and yesterday's quests, this and last week's quests,
 * trophies, player levels, pet level milestones and finished missions.
 * Older quests aren't listed: they were paid back then, or never will be.
 */
export function earnedRewards(
  history: History,
  goal: number,
  now = new Date(),
  wallet: Wallet | null = null,
  glassMl?: number,
): string[] {
  const ids: string[] = [];

  const goals = goalOn(history, goal, now);
  for (const day of daySpans(history.drinks)) if (metGoal(day, goals)) ids.push(`goal:${dayId(day.start)}`);

  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12);
  for (const day of [yesterday, now]) {
    const quests = dailyQuests(history, goal, day, now);
    // The first one is the daily goal, already paid as a goal day.
    for (const quest of quests.slice(1)) if (quest.value >= quest.target) ids.push(`daily:${dayId(day)}:${quest.id}`);
    if (quests.every((quest) => quest.value >= quest.target)) ids.push(`dailies:${dayId(day)}`);
  }

  const thisWeek = startOfWeek(now);
  for (const week of [new Date(thisWeek.getTime() - 1), now]) {
    const monday = dayId(startOfWeek(week));
    const quests = weeklyQuests(history, goal, week, now);
    for (const quest of quests) if (quest.value >= quest.target) ids.push(`weekly:${monday}:${quest.id}`);
    if (quests.every((quest) => quest.value >= quest.target)) ids.push(`weeklies:${monday}`);
  }

  for (const trophy of achievements(history, goal, wallet, glassMl, now))
    if (trophy.unlocked) ids.push(`trophy:${trophy.id}`);

  const level = levelFor(experience(history, goal, now)).level;
  for (let n = 2; n <= level; n++) ids.push(`level:${n}`);

  for (const [pet, ms] of Object.entries(history.petTime ?? {})) {
    const reached = petLevel(ms).level;
    for (const milestone of PET_MILESTONES) if (reached >= milestone) ids.push(`petlevel:${pet}:${milestone}`);
  }

  const streak = bestStreak(history.drinks, goals);
  for (const mission of MISSIONS) {
    const { value, target } = mission.progress(history, goal, streak);
    if (value >= target) ids.push(`unlock:${mission.pet}`);
  }
  return ids;
}

/** Only the rewards the core hasn't paid yet, so nothing is sent twice. */
export function newRewards(
  history: History,
  goal: number,
  wallet: Wallet,
  now = new Date(),
  glassMl?: number,
): string[] {
  const claimed = new Set(wallet.claimed);
  const over = eventOver(wallet, now.getTime());
  return earnedRewards(history, goal, now, wallet, glassMl).filter(
    (id) => !claimed.has(id) && !(over && id.startsWith("unlock:") && isEventPet(id.slice(7), wallet)),
  );
}
