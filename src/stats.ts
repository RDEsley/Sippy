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
