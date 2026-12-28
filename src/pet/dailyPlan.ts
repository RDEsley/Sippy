/**
 * Things the pet does so many times a day, like its hobbies and its naps:
 * spread over the hours somebody is likely to be around. Whatever couldn't
 * happen on time (away, busy, the app closed) is still owed, and the ones left
 * share what's left of the day.
 */
import { clamp, randomBetween } from "../shared/math";

/** The pet's day, in minutes from midnight: 8 in the morning to 11 at night. */
export const DAY_START = 8 * 60;
export const DAY_END = 23 * 60;

const MINUTE = 60_000;
/** Nothing the moment the app opens, in minutes. */
const SETTLING_IN = [2, 6] as const;
/** The first of a day comes soon after it starts, in minutes. */
const FIRST = [3, 25] as const;

type Store = Pick<Storage, "getItem" | "setItem">;

interface Day {
  day: string;
  done: number;
  total: number;
  /** When the next one is due, in ms since the epoch. */
  nextAt: number;
}

const dayOf = (now: Date): string => `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
const minuteOf = (now: Date): number => now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
/** `minute` minutes into the day of `now`. */
const at = (now: Date, minute: number): number => new Date(now).setHours(0, 0, 0, 0) + minute * MINUTE;

export const inPetDay = (now: Date): boolean => minuteOf(now) >= DAY_START && minuteOf(now) < DAY_END;

export class DailyPlan {
  private state: Day = { day: "", done: 0, total: 0, nextAt: 0 };

  /**
   * `count` says how many a day (asked again each new day, and on `retarget`),
   * `gap` is the least and the most time between two of them, in minutes.
   */
  constructor(
    private readonly key: string,
    private readonly count: () => number,
    private readonly gap: readonly [least: number, most: number],
    private readonly store: Store | undefined = globalThis.localStorage,
    private readonly now: () => Date = () => new Date(),
  ) {
    try {
      const saved = JSON.parse(store?.getItem(key) ?? "null") as Partial<Day> | null;
      if (saved?.day)
        this.state = {
          day: String(saved.day),
          done: Number(saved.done) || 0,
          total: Number(saved.total) || 0,
          nextAt: Number(saved.nextAt) || 0,
        };
    } catch {
      // Unreadable: it simply starts the day over.
    }
    this.today();
    this.state.nextAt = Math.max(this.state.nextAt, now().getTime() + randomBetween(...SETTLING_IN) * MINUTE);
  }

  /** How many are done today. */
  get done(): number {
    this.today();
    return this.state.done;
  }

  /** Whether one more should happen now. */
  get due(): boolean {
    this.today();
    const now = this.now();
    return this.state.done < this.state.total && inPetDay(now) && now.getTime() >= this.state.nextAt;
  }

  /** One just happened: sets the time of the next. */
  tick(): void {
    this.today();
    this.state.done += 1;
    this.schedule();
  }

  /** The number a day changed (a setting). */
  retarget(): void {
    this.today();
    const total = this.count();
    if (total === this.state.total) return;
    this.state.total = total;
    this.schedule();
  }

  /** Shares what's left of the day among the ones still to come. */
  private schedule(): void {
    const now = this.now();
    const from = Math.max(minuteOf(now), DAY_START);
    const room = Math.max(0, DAY_END - from);
    const left = Math.max(1, this.state.total - this.state.done);
    let wait = clamp((room / left) * randomBetween(0.6, 1.2), ...this.gap);
    // Better a bit early than not at all.
    if (wait >= room) wait = room * randomBetween(0.3, 0.9);
    this.state.nextAt = at(now, from + wait);
    this.save();
  }

  private today(): void {
    const now = this.now();
    const day = dayOf(now);
    if (this.state.day === day) return;
    const first = Math.max(minuteOf(now), DAY_START) + randomBetween(...FIRST);
    this.state = { day, done: 0, total: this.count(), nextAt: at(now, first) };
    this.save();
  }

  private save(): void {
    try {
      this.store?.setItem(this.key, JSON.stringify(this.state));
    } catch {
      // No storage: the count starts over after a restart. No harm done.
    }
  }
}
