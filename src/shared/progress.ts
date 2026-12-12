/**
 * The game layer: experience, levels, achievements and daily quests, all
 * computed from the history so nothing extra has to be stored.
 */
import type { History } from "./bridge";
import { bestStreak, drinksToday, goalStreak, lastDays, responseTimes, startOfToday } from "./stats";

const XP_PER_GLASS = 10;
const XP_QUICK_BONUS = 5; // drank within QUICK_MS of a reminder
const XP_GOAL_DAY = 25;
const QUICK_MS = 5 * 60 * 1000;
/** XP needed to go from level n to n + 1 is XP_STEP * n. */
const XP_STEP = 60;

const TITLES = [
  "Dry Sponge",
  "Damp Pebble",
  "Puddle",
  "Little Stream",
  "River Runner",
  "Lake Keeper",
  "Waterfall Chaser",
  "Ocean Spirit",
  "Tide Master",
  "Hydration Legend",
] as const;

export interface Level {
  level: number;
  title: string;
  xp: number;
  /** XP earned inside the current level, and needed to finish it. */
  into: number;
  needed: number;
}

export function experience(history: History, goal: number): number {
  const quick = responseTimes(history.reminders, history.drinks).filter((time) => time <= QUICK_MS).length;
  const goalDays = daysMeetingGoal(history.drinks, goal);
  return history.drinks.length * XP_PER_GLASS + quick * XP_QUICK_BONUS + goalDays * XP_GOAL_DAY;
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
  const counts = new Map<string, number>();
  for (const time of drinks) {
    const date = new Date(time);
    const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.values()].filter((count) => count >= goal).length;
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
}

export function achievements(history: History, goal: number): Achievement[] {
  const { drinks, swallows, snoozes } = history;
  const hours = drinks.map((time) => new Date(time).getHours());
  const best = Math.max(bestStreak(drinks, goal), goalStreak(drinks, goal));
  const fastest = Math.min(Infinity, ...responseTimes(history.reminders, drinks));
  const litres = drinks.length * 0.25;
  const goalDays = daysMeetingGoal(drinks, goal);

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
  ];
}

function zenDay(history: History, goal: number): boolean {
  return lastDays(history.drinks, 60).some(({ date, count }) => {
    if (count < goal) return false;
    const start = date.getTime();
    const end = start + 24 * 60 * 60 * 1000;
    return !history.snoozes.some((time) => time >= start && time < end);
  });
}

// --- Daily quests ----------------------------------------------------------

export interface Quest {
  icon: string;
  title: string;
  /** Current value and target. */
  value: number;
  target: number;
  xp: number;
}

export function dailyQuests(history: History, goal: number, now = new Date()): Quest[] {
  const today = startOfToday(now);
  const drinksToday_ = drinksToday(history.drinks, now);
  const quickToday = responseTimes(
    history.reminders.filter((time) => time >= today),
    history.drinks,
  ).filter((time) => time <= QUICK_MS).length;
  const morning = today + 10 * 60 * 60 * 1000;
  const earlyGlass = history.drinks.some((time) => time >= today && time < morning) ? 1 : 0;
  const panicked = history.snoozes.some((time) => time >= today);

  return [
    { icon: "🥤", title: `Drink ${goal} glasses`, value: Math.min(drinksToday_, goal), target: goal, xp: XP_GOAL_DAY },
    { icon: "⏱️", title: "Answer a reminder within 5 minutes", value: Math.min(quickToday, 1), target: 1, xp: 15 },
    { icon: "🌅", title: "Have a glass before 10 AM", value: earlyGlass, target: 1, xp: 10 },
    {
      icon: "🧘",
      title: "Don't press the panic button",
      value: panicked ? 0 : 1,
      target: 1,
      xp: 10,
    },
  ];
}
