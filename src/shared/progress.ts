/**
 * The game layer: experience, levels, achievements and daily quests, all
 * computed from the history so nothing extra has to be stored.
 */
import { CHARACTERS } from "../pet/characters";
import type { History, Wallet } from "./bridge";
import { MAX_PET_LEVEL, petLevel } from "./petLevel";
import type { Rarity } from "./rarity";
import { bestStreak, drinksToday, goalStreak, lastDays, responseTimes, startOfToday } from "./stats";
import { UPCOMING_PETS } from "./upcoming";

/*
 * Where XP comes from. Time spent at the computer with the pet is the
 * steady trickle (only active minutes: idle time doesn't count), and the
 * big rewards are for actually drinking: goals, streaks and quests.
 */
const XP_PER_ACTIVE_MINUTE = 1;
const XP_PER_GLASS = 15;
const XP_QUICK_BONUS = 10; // drank within QUICK_MS of a reminder
const XP_GOAL_DAY = 100;
const XP_STREAK_DAY = 50; // each goal day that extends a streak of 3+
const XP_ALL_DAILIES = 100; // bonus for finishing every daily quest
const XP_ALL_WEEKLIES = 300; // bonus for finishing every weekly quest
const QUICK_MS = 5 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
/** XP needed to go from level n to n + 1 is XP_STEP * n. */
const XP_STEP = 250;
/** Petting the pet quietly earns XP, at most once every two hours. */
const XP_PER_PETTING = 10;
const PETTING_COOLDOWN_MS = 2 * HOUR_MS;

/** Playing with the pet and doing your own reminders earn a little XP, up to a daily cap. */
const PLAY_XP = [
  { key: "throws", xp: 5, cap: 5 },
  { key: "chats", xp: 10, cap: 5 },
  { key: "tricks", xp: 5, cap: 5 },
  { key: "tasks", xp: 10, cap: 10 },
] as const;

const TITLES = [
  "Dry Sponge",
  "Damp Pebble",
  "Puddle",
  "Little Stream",
  "River Runner",
  "Lake Keeper",
  "Waterfall Chaser",
  "Rain Dancer",
  "Ocean Spirit",
  "Storm Caller",
  "Tide Master",
  "Glacier Guardian",
  "Spring Eternal",
  "Hydration Legend",
  "Water Deity",
] as const;

export interface Level {
  level: number;
  title: string;
  xp: number;
  /** XP earned inside the current level, and needed to finish it. */
  into: number;
  needed: number;
}

function dayKey(time: number): string {
  const date = new Date(time);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

/**
 * The pats that earn XP: the first one, then the first one at least two
 * hours after the last pat that counted. Petting more often is just love.
 */
export function rewardedPets(times: readonly number[]): number[] {
  const rewarded: number[] = [];
  let last = -Infinity;
  for (const time of [...times].sort((a, b) => a - b)) {
    if (time - last < PETTING_COOLDOWN_MS) continue;
    rewarded.push(time);
    last = time;
  }
  return rewarded;
}

function countByDay(times: readonly number[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const time of times) counts.set(dayKey(time), (counts.get(dayKey(time)) ?? 0) + 1);
  return counts;
}

/** Every day with at least one drink, as the last moment of that day. */
function activeDays(history: History): Date[] {
  const days = new Set(history.drinks.map((time) => new Date(time).setHours(23, 59, 59, 0)));
  return [...days].sort((a, b) => a - b).map((time) => new Date(time));
}

export interface XpSource {
  icon: string;
  label: string;
  xp: number;
}

/** Everything that earned XP, by source, since `since` (default: ever). */
export function xpBreakdown(history: History, goal: number, since = 0): XpSource[] {
  const after = (times: readonly number[] | undefined): number[] => (times ?? []).filter((time) => time >= since);
  const drinks = after(history.drinks);
  const quick = responseTimes(after(history.reminders), history.drinks).filter((time) => time <= QUICK_MS).length;
  const goalDays = [...countByDay(drinks).values()].filter((count) => count >= goal).length;
  const minutes = activeMinutes(history.sessions, since);

  // Pats count from the whole history, so a window starting mid-cooldown matches the total.
  let play = after(rewardedPets(history.pets ?? [])).length * XP_PER_PETTING;
  for (const { key, xp: each, cap } of PLAY_XP) {
    for (const count of countByDay(after(history[key])).values()) play += Math.min(count, cap) * each;
  }

  // Finished quests (the daily goal one is already counted as a goal day).
  let daily = 0;
  for (const day of activeDays(history)) {
    if (day.getTime() < since) continue;
    const quests = dailyQuests(history, goal, day);
    for (const quest of quests.slice(1)) if (quest.value >= quest.target) daily += quest.xp;
    if (quests.every((quest) => quest.value >= quest.target)) daily += XP_ALL_DAILIES;
  }
  let weekly = 0;
  for (const week of activeWeeks(history)) {
    if (week.getTime() < since - 7 * DAY_MS) continue;
    const quests = weeklyQuests(history, goal, week);
    for (const quest of quests) if (quest.value >= quest.target) weekly += quest.xp;
    if (quests.every((quest) => quest.value >= quest.target)) weekly += XP_ALL_WEEKLIES;
  }

  return [
    { icon: "⏱️", label: "Time together", xp: Math.floor(minutes) * XP_PER_ACTIVE_MINUTE },
    { icon: "💧", label: "Glasses of water", xp: drinks.length * XP_PER_GLASS + quick * XP_QUICK_BONUS },
    {
      icon: "🎯",
      label: "Daily goals and streaks",
      xp: goalDays * XP_GOAL_DAY + streakDays(drinks, goal) * XP_STREAK_DAY,
    },
    { icon: "⚔️", label: "Daily quests", xp: daily },
    { icon: "🗓️", label: "Weekly quests", xp: weekly },
    { icon: "🎈", label: "Playing and reminders", xp: play },
  ];
}

export function experience(history: History, goal: number): number {
  return xpBreakdown(history, goal).reduce((sum, source) => sum + source.xp, 0);
}

/** Minutes of active use recorded since `since`. */
function activeMinutes(sessions: readonly [number, number][], since = 0): number {
  return sessions.reduce((total, [from, to]) => total + Math.max(0, to - Math.max(from, since)), 0) / 60_000;
}

/** Monday 00:00 of the week `date` is in. */
export function startOfWeek(date: Date): Date {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}

/** Every week with at least one drink, as its Monday. */
function activeWeeks(history: History): Date[] {
  const weeks = new Set(history.drinks.map((time) => startOfWeek(new Date(time)).getTime()));
  return [...weeks].sort((a, b) => a - b).map((time) => new Date(time));
}

/** Goal days that come third or later in a row of goal days. */
function streakDays(drinks: readonly number[], goal: number): number {
  const counts = countByDay(drinks);
  const days = [...new Set(drinks.map((time) => new Date(time).setHours(0, 0, 0, 0)))].sort((a, b) => a - b);
  let run = 0;
  let previous = -Infinity;
  let total = 0;
  for (const day of days) {
    if ((counts.get(dayKey(day)) ?? 0) < goal) {
      run = 0;
      continue;
    }
    run = day - previous <= DAY_MS + HOUR_MS ? run + 1 : 1; // An hour of slack for DST.
    previous = day;
    if (run >= 3) total++;
  }
  return total;
}

export function levelFor(xp: number): Level {
  let level = 1;
  let floor = 0;
  while (xp >= floor + XP_STEP * level) {
    floor += XP_STEP * level;
    level++;
  }
  return {
    level,
    title: TITLES[Math.min(level - 1, TITLES.length - 1)],
    xp,
    into: xp - floor,
    needed: XP_STEP * level,
  };
}

function daysMeetingGoal(drinks: readonly number[], goal: number): number {
  return [...countByDay(drinks).values()].filter((count) => count >= goal).length;
}

// --- Achievements ----------------------------------------------------------

export interface Achievement {
  id: string;
  icon: string;
  name: string;
  description: string;
  unlocked: boolean;
  /** 0 to 1, for achievements with a counter. */
  progress?: number;
  /** About how many players in a hundred get this far: an estimate, from how long it takes and how much luck. */
  rate: number;
}

/** Trophies have one more step than items, for the one nobody is expected to get. */
export type TrophyRarity = Rarity | "impossible";

export function trophyRarity(rate: number): TrophyRarity {
  if (rate >= 50) return "common";
  if (rate >= 20) return "rare";
  if (rate >= 5) return "epic";
  if (rate >= 1) return "legendary";
  return rate >= 0.05 ? "mythic" : "impossible";
}

/** Estimated percentage of players with each trophy. */
export const TROPHY_RATES: Readonly<Record<string, number>> = {
  "first-sip": 94,
  butterfingers: 71,
  "goal-day": 68,
  "quick-draw": 63,
  "early-bird": 58,
  nom: 54,
  "first-chest": 52,
  showtime: 47,
  "streak-3": 41,
  zen: 38,
  "night-owl": 33,
  "pet-10": 31,
  panic: 27,
  "best-friends": 24,
  "frequent-flyer": 22,
  chatterbox: 20,
  overachiever: 18,
  "glasses-100": 17,
  survivor: 15,
  "streak-7": 13,
  "chests-10": 11,
  "litres-50": 9,
  "epic-find": 8,
  "pets-6": 6,
  "glasses-500": 4.2,
  "streak-30": 2.6,
  "legendary-find": 2.1,
  "chests-50": 1.4,
  "pets-50-3": 0.9,
  "glasses-2000": 0.7,
  "pet-master": 0.6,
  "pets-25-all": 0.5,
  "pets-75-3": 0.4,
  "mythic-find": 0.3,
  "streak-100": 0.2,
  "pets-99-3": 0.1,
  "pets-99-all": 0.01,
};

/** Every trophy. The ones about chests need the wallet, and stay locked without it. */
export function achievements(history: History, goal: number, wallet?: Wallet | null): Achievement[] {
  return trophies(history, goal, wallet).map((trophy) => ({ ...trophy, rate: TROPHY_RATES[trophy.id] ?? 1 }));
}

function trophies(history: History, goal: number, wallet?: Wallet | null): Omit<Achievement, "rate">[] {
  const { drinks, swallows, snoozes } = history;
  const hours = drinks.map((time) => new Date(time).getHours());
  const best = Math.max(bestStreak(drinks, goal), goalStreak(drinks, goal));
  const fastest = Math.min(Infinity, ...responseTimes(history.reminders, drinks));
  const litres = drinks.length * 0.25;
  const goalDays = daysMeetingGoal(drinks, goal);
  const pets = CHARACTERS.filter(({ id }) => !UPCOMING_PETS.includes(id));
  const petLevels = pets.map(({ id }) => petLevel(history.petTime?.[id]).level);
  const bestPet = Math.max(1, ...petLevels);
  const petsAt = (level: number): number => petLevels.filter((reached) => reached >= level).length;
  const bag = wallet?.bag;
  const found = (...rarities: Rarity[]): number => rarities.reduce((sum, rarity) => sum + (bag?.found[rarity] ?? 0), 0);

  const counter = (value: number, target: number) => ({
    unlocked: value >= target,
    progress: Math.min(1, value / target),
  });

  return [
    {
      id: "first-sip",
      icon: "💧",
      name: "First Sip",
      description: "Log your first glass.",
      ...counter(drinks.length, 1),
    },
    { id: "goal-day", icon: "🎯", name: "Bullseye", description: "Reach your daily goal.", ...counter(goalDays, 1) },
    { id: "streak-3", icon: "🔥", name: "On Fire", description: "Hit your goal 3 days in a row.", ...counter(best, 3) },
    { id: "streak-7", icon: "⚡", name: "Unstoppable", description: "A 7-day goal streak.", ...counter(best, 7) },
    { id: "streak-30", icon: "👑", name: "Hydro Royalty", description: "A 30-day goal streak.", ...counter(best, 30) },
    {
      id: "glasses-100",
      icon: "💯",
      name: "Centurion",
      description: "Drink 100 glasses.",
      ...counter(drinks.length, 100),
    },
    { id: "litres-50", icon: "🌊", name: "Small Lake", description: "Drink about 50 litres.", ...counter(litres, 50) },
    {
      id: "quick-draw",
      icon: "🏎️",
      name: "Quick Draw",
      description: "Drink within a minute of a reminder.",
      unlocked: fastest <= 60_000,
    },
    {
      id: "early-bird",
      icon: "🌅",
      name: "Early Bird",
      description: "Have a glass before 8 AM.",
      unlocked: hours.some((hour) => hour < 8),
    },
    {
      id: "night-owl",
      icon: "🦉",
      name: "Night Owl",
      description: "Have a glass after 11 PM.",
      unlocked: hours.some((hour) => hour >= 23),
    },
    {
      id: "nom",
      icon: "🤤",
      name: "Snack Time",
      description: "Get your cursor swallowed.",
      ...counter(swallows.length, 1),
    },
    {
      id: "survivor",
      icon: "🛡️",
      name: "Cursor Survivor",
      description: "Survive 10 swallows.",
      ...counter(swallows.length, 10),
    },
    {
      id: "zen",
      icon: "🧘",
      name: "Zen Master",
      description: "Reach your goal on a day without the panic button.",
      unlocked: zenDay(history, goal),
    },
    {
      id: "panic",
      icon: "🆘",
      name: "Panic Room",
      description: "Use the panic button. We all have those days.",
      unlocked: snoozes.length > 0,
    },
    {
      id: "best-friends",
      icon: "🤝",
      name: "Best Friends",
      description: "Pet your pet 50 times.",
      ...counter(history.pets?.length ?? 0, 50),
    },
    {
      id: "frequent-flyer",
      icon: "✈️",
      name: "Frequent Flyer",
      description: "Throw your pet 25 times.",
      ...counter(history.throws?.length ?? 0, 25),
    },
    {
      id: "butterfingers",
      icon: "🫗",
      name: "Butterfingers",
      description: "Make your pet spill its glass.",
      ...counter(history.spills?.length ?? 0, 1),
    },
    {
      id: "chatterbox",
      icon: "💬",
      name: "Chatterbox",
      description: "Answer 20 of your pet's questions.",
      ...counter(history.chats?.length ?? 0, 20),
    },
    {
      id: "showtime",
      icon: "🎪",
      name: "Showtime",
      description: "Watch your pet's hobby 10 times.",
      ...counter(history.tricks?.length ?? 0, 10),
    },
    {
      id: "overachiever",
      icon: "🏅",
      name: "Overachiever",
      description: "Finish every daily quest in one day.",
      unlocked: activeDays(history).some((day) => dailyQuests(history, goal, day).every((q) => q.value >= q.target)),
    },
    {
      id: "pet-10",
      icon: "🌟",
      name: "Rising Star",
      description: "Get a pet to level 10.",
      ...counter(bestPet, 10),
    },
    {
      id: "pet-master",
      icon: "👑",
      name: "Pet Master",
      description: "Master a pet: level 99.",
      ...counter(bestPet, MAX_PET_LEVEL),
    },
    {
      id: "glasses-500",
      icon: "🥤",
      name: "Deep Diver",
      description: "Drink 500 glasses.",
      ...counter(drinks.length, 500),
    },
    {
      id: "glasses-2000",
      icon: "🌊",
      name: "Ocean Keeper",
      description: "Drink 2,000 glasses.",
      ...counter(drinks.length, 2000),
    },
    {
      id: "streak-100",
      icon: "🌅",
      name: "A Hundred Mornings",
      description: "A 100-day goal streak.",
      ...counter(best, 100),
    },
    {
      id: "first-chest",
      icon: "🧰",
      name: "What's in the Box?",
      description: "Open your first chest.",
      ...counter(bag?.opened ?? 0, 1),
    },
    {
      id: "chests-10",
      icon: "🎁",
      name: "Treasure Hunter",
      description: "Open 10 chests.",
      ...counter(bag?.opened ?? 0, 10),
    },
    {
      id: "chests-50",
      icon: "🪙",
      name: "Dragon's Hoard",
      description: "Open 50 chests.",
      ...counter(bag?.opened ?? 0, 50),
    },
    {
      id: "epic-find",
      icon: "✨",
      name: "Shiny!",
      description: "Find something epic, or better, in a chest.",
      ...counter(found("epic", "legendary", "mythic"), 1),
    },
    {
      id: "legendary-find",
      icon: "🌟",
      name: "Golden Touch",
      description: "Find something legendary, or better, in a chest.",
      ...counter(found("legendary", "mythic"), 1),
    },
    {
      id: "mythic-find",
      icon: "🚀",
      name: "One in a Thousand",
      description: "Find something mythic in a chest.",
      ...counter(found("mythic"), 1),
    },
    {
      id: "pets-6",
      icon: "🐾",
      name: "Full House",
      description: "Have 6 pets.",
      ...counter(wallet?.pets.length ?? 0, 6),
    },
    {
      id: "pets-25-all",
      icon: "🌱",
      name: "No Favourites",
      description: "Get every pet to level 25.",
      ...counter(petsAt(25), pets.length),
    },
    {
      id: "pets-50-3",
      icon: "🔥",
      name: "Dream Team",
      description: "Get 3 pets to level 50.",
      ...counter(petsAt(50), 3),
    },
    {
      id: "pets-75-3",
      icon: "⚡",
      name: "Elite Squad",
      description: "Get 3 pets to level 75.",
      ...counter(petsAt(75), 3),
    },
    {
      id: "pets-99-3",
      icon: "🏆",
      name: "Three Crowns",
      description: "Master 3 pets: level 99.",
      ...counter(petsAt(MAX_PET_LEVEL), 3),
    },
    {
      id: "pets-99-all",
      icon: "👑",
      name: "The Impossible",
      description: "Master every single pet: all of them at level 99.",
      ...counter(petsAt(MAX_PET_LEVEL), pets.length),
    },
  ];
}

function zenDay(history: History, goal: number): boolean {
  return lastDays(history.drinks, 60).some(({ date, count }) => {
    if (count < goal) return false;
    const start = date.getTime();
    const end = start + DAY_MS;
    return !history.snoozes.some((time) => time >= start && time < end);
  });
}

// --- Daily quests ----------------------------------------------------------

export interface Quest {
  id: string;
  icon: string;
  title: string;
  /** Current value and target. */
  value: number;
  target: number;
  xp: number;
}

/** What a quest can look at: the history narrowed down to one day. */
interface Day {
  drinks: number[];
  reminders: number[];
  allDrinks: readonly number[];
  start: number;
  count: (key: "pets" | "throws" | "chats" | "tricks" | "swallows" | "snoozes") => number;
}

type QuestTemplate = Omit<Quest, "value"> & { progress: (day: Day) => number };

const QUEST_POOL: readonly QuestTemplate[] = [
  {
    id: "quick",
    icon: "⏱️",
    title: "Answer a reminder within 5 minutes",
    target: 1,
    xp: 60,
    progress: (d) => responseTimes(d.reminders, d.allDrinks).filter((time) => time <= QUICK_MS).length,
  },
  {
    id: "early",
    icon: "🌅",
    title: "Have a glass before 10 AM",
    target: 1,
    xp: 40,
    progress: (d) => d.drinks.filter((t) => t < d.start + 10 * HOUR_MS).length,
  },
  {
    id: "zen",
    icon: "🧘",
    title: "Drink 3 glasses without the panic button",
    target: 3,
    xp: 50,
    progress: (d) => (d.count("snoozes") > 0 ? 0 : d.drinks.length),
  },
  { id: "pet", icon: "🤚", title: "Pet your pet 3 times", target: 3, xp: 40, progress: (d) => d.count("pets") },
  { id: "throw", icon: "🎈", title: "Throw your pet 3 times", target: 3, xp: 40, progress: (d) => d.count("throws") },
  {
    id: "chat",
    icon: "💬",
    title: "Answer 2 of your pet's questions",
    target: 2,
    xp: 50,
    progress: (d) => d.count("chats"),
  },
  {
    id: "trick",
    icon: "✨",
    title: "Watch your pet's hobby twice",
    target: 2,
    xp: 40,
    progress: (d) => d.count("tricks"),
  },
  {
    id: "evening",
    icon: "🌙",
    title: "Have a glass after 6 PM",
    target: 1,
    xp: 40,
    progress: (d) => d.drinks.filter((t) => t >= d.start + 18 * HOUR_MS).length,
  },
  {
    id: "morning",
    icon: "☀️",
    title: "Drink 3 glasses before noon",
    target: 3,
    xp: 70,
    progress: (d) => d.drinks.filter((t) => t < d.start + 12 * HOUR_MS).length,
  },
  {
    id: "safe",
    icon: "🛡️",
    title: "Drink 4 glasses without getting your cursor eaten",
    target: 4,
    xp: 70,
    progress: (d) => (d.count("swallows") > 0 ? 0 : d.drinks.length),
  },
  {
    id: "double",
    icon: "⚡",
    title: "Drink 2 glasses within an hour",
    target: 1,
    xp: 50,
    progress: (d) => (d.drinks.some((t, i) => i > 0 && t - d.drinks[i - 1] <= HOUR_MS) ? 1 : 0),
  },
  {
    id: "answer",
    icon: "🔔",
    title: "Answer 3 reminders",
    target: 3,
    xp: 80,
    progress: (d) => responseTimes(d.reminders, d.allDrinks).length,
  },
];

/** A small deterministic shuffle, so everyone's quests stay put all day. */
function seededPick<T>(items: readonly T[], count: number, seed: number): T[] {
  const pool = [...items];
  let state = seed || 1;
  const random = (): number => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

/** Today's quests: always the daily goal, plus three that change every day. */
export function dailyQuests(history: History, goal: number, now = new Date()): Quest[] {
  const start = startOfToday(now);
  const end = start + DAY_MS;
  const inDay = (times: readonly number[] | undefined): number[] =>
    (times ?? []).filter((time) => time >= start && time < end).sort((a, b) => a - b);
  const day: Day = {
    drinks: inDay(history.drinks),
    reminders: inDay(history.reminders),
    allDrinks: history.drinks,
    start,
    count: (key) => inDay(history[key]).length,
  };
  const seed = now.getFullYear() * 10_000 + (now.getMonth() + 1) * 100 + now.getDate();

  const goalQuest: Quest = {
    id: "goal",
    icon: "🥤",
    title: `Drink ${goal} glasses`,
    value: Math.min(drinksToday(history.drinks, now), goal),
    target: goal,
    xp: XP_GOAL_DAY,
  };
  return [
    goalQuest,
    ...seededPick(QUEST_POOL, 3, seed).map(({ progress, ...quest }) => ({
      ...quest,
      value: Math.min(progress(day), quest.target),
    })),
  ];
}

// --- Weekly quests ---------------------------------------------------------

interface Week {
  drinks: number[];
  reminders: number[];
  allDrinks: readonly number[];
  goalDays: number;
  minutes: number;
  play: number;
}

const WEEKLY_POOL: readonly (Omit<Quest, "value"> & { progress: (week: Week) => number })[] = [
  {
    id: "w-goal",
    icon: "🎯",
    title: "Reach your daily goal on 5 days",
    target: 5,
    xp: 400,
    progress: (w) => w.goalDays,
  },
  { id: "w-glasses", icon: "🌊", title: "Drink 40 glasses", target: 40, xp: 300, progress: (w) => w.drinks.length },
  {
    id: "w-time",
    icon: "⏱️",
    title: "Spend 10 active hours together",
    target: 10,
    xp: 250,
    progress: (w) => Math.floor(w.minutes / 60),
  },
  {
    id: "w-quick",
    icon: "🏎️",
    title: "Answer 10 reminders within 5 minutes",
    target: 10,
    xp: 350,
    progress: (w) => responseTimes(w.reminders, w.allDrinks).filter((time) => time <= QUICK_MS).length,
  },
  { id: "w-play", icon: "🎈", title: "Play with your pet 20 times", target: 20, xp: 250, progress: (w) => w.play },
];

/** This week's quests: three bigger ones that change every Monday. */
export function weeklyQuests(history: History, goal: number, now = new Date()): Quest[] {
  const start = startOfWeek(now).getTime();
  const end = start + 7 * DAY_MS;
  const inWeek = (times: readonly number[] | undefined): number[] =>
    (times ?? []).filter((time) => time >= start && time < end);
  const drinks = inWeek(history.drinks);
  const week: Week = {
    drinks,
    reminders: inWeek(history.reminders),
    allDrinks: history.drinks,
    goalDays: [...countByDay(drinks).values()].filter((count) => count >= goal).length,
    minutes:
      history.sessions.reduce(
        (total, [from, to]) => total + Math.max(0, Math.min(to, end) - Math.max(from, start)),
        0,
      ) / 60_000,
    play: inWeek(history.pets).length + inWeek(history.throws).length + inWeek(history.chats).length,
  };
  const seed = Math.floor(start / DAY_MS) * 7 + 3;
  return seededPick(WEEKLY_POOL, 3, seed).map(({ progress, ...quest }) => ({
    ...quest,
    value: Math.min(progress(week), quest.target),
  }));
}

/** A suggested daily goal for a body weight: about 35 ml per kg. */
export function suggestedGoal(weightKg: number, glassMl: number): number | null {
  if (!weightKg || weightKg < 20 || weightKg > 300) return null;
  return Math.max(1, Math.min(30, Math.round((weightKg * 35) / glassMl)));
}
