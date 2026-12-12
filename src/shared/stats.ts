/** Hydration stats computed from the drink history, in the user's local time. */

export interface DayCount {
  /** Midnight of that day, local time. */
  date: Date;
  count: number;
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function countsByDay(drinks: readonly number[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const time of drinks) {
    const key = dayKey(new Date(time));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

export function drinksToday(drinks: readonly number[], now = new Date()): number {
  return countsByDay(drinks).get(dayKey(now)) ?? 0;
}

/** The last `days` days, oldest first, including today. */
export function lastDays(drinks: readonly number[], days: number, now = new Date()): DayCount[] {
  const counts = countsByDay(drinks);
  const today = startOfDay(now);
  return Array.from({ length: days }, (_, i) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (days - 1 - i));
    return { date, count: counts.get(dayKey(date)) ?? 0 };
  });
}

/**
 * Consecutive days, ending today or yesterday, on which the daily goal was
 * met. Today still counts as "in progress" while the goal isn't met yet.
 */
export function goalStreak(drinks: readonly number[], goal: number, now = new Date()): number {
  const counts = countsByDay(drinks);
  const today = startOfDay(now);
  let streak = 0;
  for (let offset = 0; ; offset++) {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
    const met = (counts.get(dayKey(date)) ?? 0) >= goal;
    if (met) streak++;
    else if (offset > 0) break; // Today not met yet doesn't break the streak.
  }
  return streak;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** The longest run of consecutive days that met the goal. */
export function bestStreak(drinks: readonly number[], goal: number): number {
  const counts = countsByDay(drinks);
  const days = [...new Set(drinks.map((time) => startOfDay(new Date(time)).getTime()))].sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  let previous: Date | null = null;
  for (const time of days) {
    const date = new Date(time);
    if ((counts.get(dayKey(date)) ?? 0) < goal) {
      run = 0;
    } else {
      const consecutive =
        previous !== null &&
        dayKey(new Date(previous.getFullYear(), previous.getMonth(), previous.getDate() + 1)) === dayKey(date);
      run = consecutive ? run + 1 : 1;
      best = Math.max(best, run);
    }
    previous = date;
  }
  return best;
}

/** How long the computer was in use on the day of 
ow, in ms. */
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
  const sortedDrinks = [...drinks].sort((a, b) => a - b);
  const sortedReminders = [...reminders].sort((a, b) => a - b);
  const times: number[] = [];
  sortedReminders.forEach((reminder, index) => {
    const next = sortedReminders[index + 1] ?? Infinity;
    const drink = sortedDrinks.find((time) => time >= reminder);
    if (drink !== undefined && drink < next) times.push(drink - reminder);
  });
  return times;
}

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** Drinks per hour of the day (0 to 23) since since. */
export function byHour(drinks: readonly number[], since: number): number[] {
  const hours = Array.from({ length: 24 }, () => 0);
  for (const time of drinks) if (time >= since) hours[new Date(time).getHours()]++;
  return hours;
}

export function countSince(times: readonly number[], since: number): number {
  return times.filter((time) => time >= since).length;
}

export function startOfToday(now = new Date()): number {
  return startOfDay(now).getTime();
}
