/** Hydration stats computed from the drink history, in the user's local time. */
import type { History } from "./bridge";

export interface DayCount {
  /** Midnight of that day, local time. */
  date: Date;
  count: number;
}

/** A day with something in it, from its midnight to the next one (ms). */
export interface DaySpan {
  start: number;
  end: number;
  count: number;
}

/** The daily goal: always the same, or the one of the day that holds `time`. */
export type Goal = number | ((time: number) => number);

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Midnight `days` days after the day of `time` (before it, if negative). */
function midnight(time: number, days = 0): number {
  const date = new Date(time);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days).getTime();
}

/** The times from oldest to newest: the same list when it's already in order, as the core keeps it. */
export function inOrder(times: readonly number[] | undefined): readonly number[] {
  if (!times) return [];
  for (let i = 1; i < times.length; i++) if (times[i] < times[i - 1]) return [...times].sort((a, b) => a - b);
  return times;
}

/** How many of `length` things in order come before the first one that `reached` is true for. */
export function firstWhere(length: number, reached: (index: number) => boolean): number {
  let low = 0;
  let high = length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (reached(middle)) high = middle;
    else low = middle + 1;
  }
  return low;
}

/** The part of a list in order that goes from `start` up to (not including) `end`. */
export function within(sorted: readonly number[], start: number, end = Infinity): readonly number[] {
  const from = firstWhere(sorted.length, (i) => sorted[i] >= start);
  return sorted.slice(
    from,
    firstWhere(sorted.length, (i) => sorted[i] >= end),
  );
}

/** Every day with something in `times`, oldest first, and how many there were. */
export function daySpans(times: readonly number[]): DaySpan[] {
  const days: DaySpan[] = [];
  let day: DaySpan | undefined;
  for (const time of inOrder(times)) {
    if (!day || time >= day.end) days.push((day = { start: midnight(time), end: midnight(time, 1), count: 0 }));
    day.count++;
  }
  return days;
}

/**
 * The goal to judge each day by: `goal` (the current one) for today, and for
 * a past day the one that was in effect when it ended. Changing the goal
 * never rewrites the past.
 */
export function goalOn({ plans }: Pick<History, "plans">, goal: number, now = new Date()): Goal {
  if (!plans?.length) return goal;
  const today = startOfToday(now);
  return (time) => {
    if (time >= today) return goal;
    const end = midnight(time, 1);
    const plan = plans[firstWhere(plans.length, (i) => plans[i][0] >= end) - 1] ?? plans[0];
    return Math.max(1, plan[1]);
  };
}

/** Whether a day met its goal. */
export function metGoal({ start, count }: Pick<DaySpan, "start" | "count">, goal: Goal): boolean {
  return count >= (typeof goal === "number" ? goal : goal(start));
}

/** All the water in `drinks`, in ml, each with the glass size of its time (`glassMl` if that isn't known). */
export function volumeMl({ plans }: Pick<History, "plans">, drinks: readonly number[], glassMl: number): number {
  if (!plans?.length) return drinks.length * glassMl;
  const sorted = inOrder(drinks);
  const before = (time: number): number => firstWhere(sorted.length, (i) => sorted[i] >= time);
  return plans.reduce((total, [since, , ml], i) => {
    const from = i === 0 ? 0 : before(since);
    const to = i === plans.length - 1 ? sorted.length : before(plans[i + 1][0]);
    return total + (to - from) * ml;
  }, 0);
}

/** The drinks logged on the day of `now`. */
export function drinksOn(drinks: readonly number[], now = new Date()): number[] {
  const start = midnight(now.getTime());
  const end = midnight(now.getTime(), 1);
  return drinks.filter((time) => time >= start && time < end);
}

export function drinksToday(drinks: readonly number[], now = new Date()): number {
  return drinksOn(drinks, now).length;
}

/** The last `days` days, oldest first, including today. */
export function lastDays(drinks: readonly number[], days: number, now = new Date()): DayCount[] {
  const first = midnight(now.getTime(), 1 - days);
  const counts = new Map(daySpans(drinks.filter((time) => time >= first)).map(({ start, count }) => [start, count]));
  return Array.from({ length: days }, (_, i) => {
    const date = new Date(midnight(now.getTime(), i + 1 - days));
    return { date, count: counts.get(date.getTime()) ?? 0 };
  });
}

/**
 * Consecutive days, ending today or yesterday, on which the daily goal was
 * met. Today still counts as "in progress" while the goal isn't met yet.
 */
export function goalStreak(drinks: readonly number[], goal: Goal, now = new Date()): number {
  const today = startOfToday(now);
  const days = daySpans(drinks).filter((day) => day.start <= today);
  let streak = 0;
  let next = today;
  for (const day of days.reverse()) {
    const met = metGoal(day, goal);
    if (day.start === today) {
      if (met) streak++; // Today not met yet doesn't break the streak.
      continue;
    }
    if (!met || day.end !== next) break;
    streak++;
    next = day.start;
  }
  return streak;
}

/** The longest run of consecutive days that met the goal. */
export function bestStreak(drinks: readonly number[], goal: Goal): number {
  return goalRuns(daySpans(drinks), goal).reduce((best, run) => Math.max(best, run), 0);
}

/** For each day, how many days in a row had met the goal by then (0 if it didn't). */
export function goalRuns(days: readonly DaySpan[], goal: Goal): number[] {
  let run = 0;
  return days.map((day, i) => {
    if (!metGoal(day, goal)) run = 0;
    else run = i > 0 && days[i - 1].end === day.start ? run + 1 : 1;
    return run;
  });
}

/** How long the computer was in use on the day of `now`, in ms. */
export function activeTimeOn(sessions: readonly [number, number][], now = new Date()): number {
  const start = startOfDay(now).getTime();
  const end = start + DAY_MS;
  return sessions.reduce((total, [from, to]) => total + Math.max(0, Math.min(to, end) - Math.max(from, start)), 0);
}

/**
 * How long it took to drink after each reminder, in ms: from a reminder
 * to the first drink after it (and before the next reminder).
 */
export function responseTimes(reminders: readonly number[], drinks: readonly number[]): number[] {
  return answerTimes(inOrder(reminders), inOrder(drinks));
}

/** The same for lists already in order, in a single pass over both. */
export function answerTimes(reminders: readonly number[], drinks: readonly number[]): number[] {
  const times: number[] = [];
  let next = firstWhere(drinks.length, (i) => drinks[i] >= reminders[0]);
  for (let i = 0; i < reminders.length; i++) {
    while (next < drinks.length && drinks[next] < reminders[i]) next++;
    if (next === drinks.length) break;
    if (drinks[next] < (reminders[i + 1] ?? Infinity)) times.push(drinks[next] - reminders[i]);
  }
  return times;
}

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** Drinks per hour of the day (0 to 23) from `since` on. */
export function byHour(drinks: readonly number[], since: number): number[] {
  const hours = Array.from({ length: 24 }, () => 0);
  for (const time of drinks) if (time >= since) hours[new Date(time).getHours()]++;
  return hours;
}

export function startOfToday(now = new Date()): number {
  return startOfDay(now).getTime();
}
