/**
 * The water plan: from a daily goal, the hours you're at the computer and
 * how much you drink each time, works out how many reminders you need and
 * how far apart, so the pet bothers you just often enough.
 */

/** Average sip: 250 ml takes about 8 to 12 sips. */
const SIP_ML = { small: 21, big: 31 } as const;
export const MIN_INTERVAL = 15;
export const MAX_INTERVAL = 180;
/** A comfortable gap between reminders, used for suggestions. */
const IDEAL_INTERVAL = 50;
const TOO_OFTEN = 25;
const TOO_SPACED = 120;

export interface PlanInput {
  goalMl: number;
  /** Minutes since midnight. The window may wrap past midnight. */
  start: number;
  end: number;
  servingMl: number;
}

export interface Plan {
  /** Minutes at the computer. */
  windowMinutes: number;
  /** Reminders (drinks) per day. */
  drinks: number;
  /** Minutes between reminders. */
  interval: number;
  /** What the drinks add up to, at least the goal. */
  totalMl: number;
  sips: [number, number];
  /** Whether the reminders come too often or too far apart to be pleasant. */
  pace: "ok" | "often" | "spaced";
  /** A serving that gives a comfortable interval. */
  suggestedServingMl: number;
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

/** The serving that splits the goal into reminders `interval` minutes apart. */
export function servingFor(goalMl: number, minutes: number, interval: number): number {
  const drinks = Math.max(1, Math.floor(minutes / interval));
  return Math.max(25, Math.ceil(goalMl / drinks / 10) * 10);
}

export function makePlan({ goalMl, start, end, servingMl }: PlanInput): Plan {
  const minutes = windowMinutes(start, end);
  const serving = Math.max(10, servingMl);
  const drinks = Math.max(1, Math.ceil(goalMl / serving));
  const raw = minutes / drinks;
  const interval = Math.round(Math.min(MAX_INTERVAL, Math.max(MIN_INTERVAL, raw)));
  return {
    windowMinutes: minutes,
    drinks,
    interval,
    totalMl: drinks * serving,
    sips: sipsFor(serving),
    pace: raw < TOO_OFTEN ? "often" : raw > TOO_SPACED ? "spaced" : "ok",
    suggestedServingMl: Math.max(50, roundTo(servingFor(goalMl, minutes, IDEAL_INTERVAL), 25)),
  };
}

/** A daily goal from body weight: about 35 ml per kg, rounded to 0.25 L. */
export function goalFromWeight(weightKg: number): number {
  return Math.min(5000, Math.max(1000, roundTo(weightKg * 35, 250)));
}

export const litres = (ml: number): string =>
  `${(ml / 1000).toLocaleString(undefined, { maximumFractionDigits: 2 })} L`;

export const duration = (minutes: number): string => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
};
