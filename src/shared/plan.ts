/**
 * The water plan: from a daily goal, the hours you're at the computer and
 * how much you drink each time, works out how many reminders you need and
 * how far apart, so the pet bothers you just often enough.
 */
import { num } from "./i18n";

/** Average sip: 250 ml takes about 8 to 12 sips. */
const SIP_ML = { small: 21, big: 31 } as const;
const MIN_INTERVAL = 15;
const MAX_INTERVAL = 180;
/** Time to answer each reminder: the next gap only starts counting from the drink. */
const ANSWER_MINUTES = 3;
/** The biggest drink the app works with. */
const MAX_SERVING = 1000;
/** The day suggested to someone who hasn't picked their hours yet. */
const DEFAULT_DAY = { start: 9 * 60, end: 18 * 60 } as const;
/** A comfortable gap between reminders, used for suggestions. */
const IDEAL_INTERVAL = 50;
const TOO_OFTEN = 25;
const TOO_SPACED = 120;

export interface PlanInput {
  goalMl: number;
  /** Minutes since midnight. The window may wrap past midnight; equal times mean the whole day. */
  start: number;
  end: number;
  servingMl: number;
}

export interface Plan {
  /** Minutes at the computer. */
  windowMinutes: number;
  /** Drinks it takes to reach the goal. */
  drinks: number;
  /** How many of them really fit in the day: fewer than `drinks` when the goal is out of reach. */
  fits: number;
  /** Minutes between reminders. */
  interval: number;
  /** What the drinks add up to, at least the goal. */
  totalMl: number;
  sips: [number, number];
  /** Whether the reminders come too often or too far apart to be pleasant. */
  pace: "ok" | "often" | "spaced";
  /** A serving that gives a comfortable interval, or null if none reaches the goal in these hours. */
  suggestedServingMl: number | null;
}

/**
 * The hours at the computer, from the quiet hours in the settings. Equal
 * times are a choice too: no quiet hours, so the whole day.
 */
export function dayHours(settings: { quietHours: boolean; quietStart: number; quietEnd: number }): {
  start: number;
  end: number;
} {
  return settings.quietHours ? { start: settings.quietEnd, end: settings.quietStart } : { ...DEFAULT_DAY };
}

export function windowMinutes(start: number, end: number): number {
  const span = (end - start + 24 * 60) % (24 * 60);
  return span === 0 ? 24 * 60 : span;
}

/** How many sips a serving takes, as a range. */
export function sipsFor(ml: number): [number, number] {
  return [Math.max(1, Math.round(ml / SIP_ML.big)), Math.max(1, Math.round(ml / SIP_ML.small))];
}

const roundTo = (value: number, step: number): number => Math.round(value / step) * step;

/**
 * How many drinks fit in the day. The first reminder comes a full interval
 * after the day starts, and each answer pushes the next one back.
 */
const drinksThatFit = (minutes: number, interval: number): number => Math.floor(minutes / (interval + ANSWER_MINUTES));

/** The serving that splits the goal into reminders at least `interval` minutes apart. */
export function servingFor(goalMl: number, minutes: number, interval: number): number {
  const drinks = Math.max(1, drinksThatFit(minutes, interval));
  return Math.min(MAX_SERVING, Math.max(30, Math.ceil(goalMl / drinks / 10) * 10));
}

export function makePlan({ goalMl, start, end, servingMl }: PlanInput): Plan {
  const minutes = windowMinutes(start, end);
  const serving = Math.max(10, servingMl);
  const drinks = Math.max(1, Math.ceil(goalMl / serving));
  const raw = Math.floor(minutes / drinks) - ANSWER_MINUTES;
  const interval = Math.min(MAX_INTERVAL, Math.max(MIN_INTERVAL, raw));
  const most = drinksThatFit(minutes, MIN_INTERVAL);
  // Rounded up, never down: a smaller serving would need more reminders.
  const suggested = Math.max(50, Math.ceil(servingFor(goalMl, minutes, IDEAL_INTERVAL) / 25) * 25);
  return {
    windowMinutes: minutes,
    drinks,
    fits: Math.min(drinks, most),
    interval,
    totalMl: drinks * serving,
    sips: sipsFor(serving),
    pace: raw < TOO_OFTEN ? "often" : raw > TOO_SPACED ? "spaced" : "ok",
    suggestedServingMl: Math.ceil(goalMl / suggested) <= most ? suggested : null,
  };
}

/** A daily goal from body weight: about 35 ml per kg, rounded to 0.25 L. */
export function goalFromWeight(weightKg: number): number {
  return Math.min(5000, Math.max(1000, roundTo(weightKg * 35, 250)));
}

export const litres = (ml: number): string => `${num(ml / 1000, 2)} L`;

export const duration = (minutes: number): string => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
};
