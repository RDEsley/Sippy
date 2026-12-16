/**
 * The user's own reminders (stretching, eye breaks, meds...): decides when
 * each one is due and lets the pet bring it up. Water stays in the core;
 * these are lighter, so they live with the pet.
 */
import type { CustomReminder } from "../shared/bridge";

const CHECK_MS = 20_000;
const SNOOZE_MS = 10 * 60_000;
/** After a restart, a reminder that came due while the app was closed waits this long. */
const RESUME_GRACE_MS = 2 * 60_000;
/** One that came due longer ago than this (yesterday, say) starts over instead. */
const RESUME_WITHIN_MS = 4 * 60 * 60_000;
const DAILY_KEY = "pdsw.reminder-day.";
/** The reminder on screen, unanswered: it stays (even across a restart) until done or snoozed. */
const PENDING_KEY = "pdsw.reminder-pending";
/** When each interval reminder is next due, for the dashboard's "Coming up". */
export const DUE_KEY = "pdsw.reminders-due";

export interface ReminderHooks {
  /** Shows the reminder and holds it until answered; false if the pet can't right now. */
  remind: (reminder: CustomReminder, onDone: () => void, onSnooze: () => void) => boolean;
  /** The reminder the pet is holding, if any. */
  held: () => string | null;
  /** Lets go of a reminder that was deleted or turned off meanwhile. */
  drop: () => void;
  /** Whether a reminder is on screen, unanswered (the pet escalates over it). */
  pending: (showing: boolean) => void;
  /** Counts a reminder the user acted on. */
  done: () => void;
  /** Whether it's a good moment (not paused, no water reminder going on...). */
  canRemind: () => Promise<boolean>;
}

const today = (now = new Date()): string => `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
const minutesNow = (now = new Date()): number => now.getHours() * 60 + now.getMinutes();

export function startReminders(reminders: () => CustomReminder[], hooks: ReminderHooks): void {
  /** When each reminder is next due, by id (with its schedule, to spot edits). */
  const due = new Map<string, { at: number; signature: string }>();
  /** Where the timers were before the app last closed (an update, a reboot). */
  const saved = ((): Record<string, number> => {
    try {
      return JSON.parse(localStorage.getItem(DUE_KEY) ?? "{}") as Record<string, number>;
    } catch {
      return {};
    }
  })();

  const isDue = (reminder: CustomReminder, now: number): boolean => {
    const signature = `${reminder.kind}:${reminder.minutes}`;
    const entry = due.get(reminder.id);
    if (!entry || entry.signature !== signature) {
      // New or edited: an interval starts counting now. Right after the app
      // starts, it goes on from where it was (an overdue one comes shortly).
      const interval = reminder.minutes * 60_000;
      const before = entry ? undefined : saved[reminder.id];
      const resumed =
        typeof before === "number" && before - now <= interval && now - before < RESUME_WITHIN_MS
          ? Math.max(before, now + RESUME_GRACE_MS)
          : null;
      const at = reminder.kind === "every" ? (resumed ?? now + interval) : 0;
      due.set(reminder.id, { at, signature });
      return false;
    }
    if (now < entry.at) return false;
    if (reminder.kind === "daily") {
      return minutesNow() >= reminder.minutes && localStorage.getItem(DAILY_KEY + reminder.id) !== today();
    }
    return true;
  };

  /** Answered: the next one is scheduled from now. */
  const settle = (reminder: CustomReminder, at: number): void => {
    localStorage.removeItem(PENDING_KEY);
    hooks.pending(false);
    due.set(reminder.id, { at, signature: `${reminder.kind}:${reminder.minutes}` });
    share();
  };

  const show = (reminder: CustomReminder): void => {
    const shown = hooks.remind(
      reminder,
      () => {
        hooks.done();
        if (reminder.kind === "daily") localStorage.setItem(DAILY_KEY + reminder.id, today());
        settle(reminder, reminder.kind === "every" ? Date.now() + reminder.minutes * 60_000 : 0);
      },
      () => settle(reminder, Date.now() + SNOOZE_MS),
    );
    if (!shown) return;
    localStorage.setItem(PENDING_KEY, reminder.id);
    hooks.pending(true);
  };

  const check = async (): Promise<void> => {
    try {
      // One on screen stays until it's answered; the next waits its turn.
      const pendingId = localStorage.getItem(PENDING_KEY);
      if (pendingId) {
        const pending = reminders().find((reminder) => reminder.id === pendingId && reminder.enabled && reminder.text);
        if (!pending) {
          localStorage.removeItem(PENDING_KEY);
          hooks.pending(false);
          if (hooks.held() === pendingId) hooks.drop();
        } else if (hooks.held() !== pendingId && (await hooks.canRemind())) {
          show(pending); // After a restart, it comes back.
        }
        return;
      }

      const now = Date.now();
      const next = reminders().find((reminder) => reminder.enabled && reminder.text && isDue(reminder, now));
      if (next && (await hooks.canRemind())) show(next);
    } catch (error) {
      console.error("Could not check reminders:", error);
    } finally {
      // Always, not only when one is due: the dashboard counts down to them.
      share();
    }
  };

  const share = (): void => {
    const shared: Record<string, number> = {};
    for (const reminder of reminders()) {
      const entry = due.get(reminder.id);
      if (reminder.kind === "every" && entry) shared[reminder.id] = entry.at;
    }
    localStorage.setItem(DUE_KEY, JSON.stringify(shared));
  };

  window.setInterval(() => void check(), CHECK_MS);
  void check();
}
