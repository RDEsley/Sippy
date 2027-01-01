/**
 * The user's own reminders (stretching, eye breaks, meds...): decides when
 * each one is due and lets the pet bring it up. Water stays in the core;
 * these are lighter, so they live with the pet.
 */
import type { CustomReminder } from "../shared/bridge";

const CHECK_MS = 20_000;
/** After an answer, the next one in line comes this soon. */
const NEXT_MS = 4_000;
const SNOOZE_MS = 10 * 60_000;
/** After a restart, a reminder that came due while the app was closed waits this long. */
const RESUME_GRACE_MS = 2 * 60_000;
/** One that came due longer ago than this (yesterday, say) starts over instead. */
const RESUME_WITHIN_MS = 4 * 60 * 60_000;
const DAILY_KEY = "pdsw.reminder-day.";
/** The reminder on screen, unanswered: it stays (even across a restart) until done or snoozed. */
const PENDING_KEY = "pdsw.reminder-pending";
/** When each reminder is next due (a daily one only while snoozed), for restarts and the dashboard. */
const DUE_KEY = "pdsw.reminders-due";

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

const dayKey = (day: Date): string => `${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`;

/** The last time a daily reminder's hour came: today, or yesterday if it's still to come today. */
function lastOccurrence(reminder: CustomReminder, now: number): Date {
  const at = new Date(now);
  at.setHours(0, reminder.minutes, 0, 0);
  if (at.getTime() > now) at.setDate(at.getDate() - 1);
  return at;
}

/** Starts the reminders. Call the function it returns whenever the settings change. */
export function startReminders(reminders: () => CustomReminder[], hooks: ReminderHooks): () => void {
  /** When each reminder is next due, by id (with its schedule, to spot edits). */
  const due = new Map<string, { at: number; signature: string }>();
  /** Where the timers were before the app last closed (an update, a reboot). */
  const saved = ((): Record<string, number> => {
    try {
      return (JSON.parse(localStorage.getItem(DUE_KEY) ?? "{}") ?? {}) as Record<string, number>;
    } catch {
      return {};
    }
  })();
  let starting = true;
  let checking = false;
  /** The reminder on screen as it was shown, to spot edits. */
  let shownAs = "";

  const signatureOf = (reminder: CustomReminder): string => `${reminder.kind}:${reminder.minutes}`;
  const active = (): CustomReminder[] => reminders().filter((reminder) => reminder.enabled && reminder.text);

  /** This time's daily reminder is dealt with. Kept by its own day: one answered after midnight is still yesterday's. */
  const markDay = (reminder: CustomReminder, now: number): void =>
    localStorage.setItem(DAILY_KEY + reminder.id, dayKey(lastOccurrence(reminder, now)));

  /**
   * Starts the clock of every reminder that is new, edited or back on, even
   * while another one is on screen, and forgets those deleted or turned off.
   */
  const register = (now: number): void => {
    const list = active();
    for (const id of due.keys()) if (!list.some((reminder) => reminder.id === id)) due.delete(id);
    for (const reminder of list) {
      const signature = signatureOf(reminder);
      if (due.get(reminder.id)?.signature === signature) continue;
      const before = starting ? saved[reminder.id] : undefined;
      let at = 0;
      if (reminder.kind === "every") {
        // Right after the app starts, it goes on from where it was (an overdue one comes shortly).
        const interval = reminder.minutes * 60_000;
        const resumes =
          typeof before === "number" &&
          before - now <= Math.max(interval, SNOOZE_MS) &&
          now - before < RESUME_WITHIN_MS;
        at = resumes ? Math.max(before, now + RESUME_GRACE_MS) : now + interval;
      } else if (starting) {
        if (typeof before === "number" && before - now <= SNOOZE_MS) at = before; // Still snoozed.
      } else {
        markDay(reminder, now); // Set up after its hour: it starts with the next one.
      }
      due.set(reminder.id, { at, signature });
    }
    starting = false;
  };

  /** Since when a reminder is due, or null if it isn't. */
  const dueSince = (reminder: CustomReminder, now: number): number | null => {
    const at = due.get(reminder.id)?.at;
    if (at === undefined || now < at) return null;
    if (reminder.kind !== "daily") return at;
    const last = lastOccurrence(reminder, now);
    if (localStorage.getItem(DAILY_KEY + reminder.id) === dayKey(last)) return null;
    // Midnight doesn't cancel one that was waiting, but yesterday morning's is long gone.
    const fresh = dayKey(last) === dayKey(new Date(now)) || now - last.getTime() < RESUME_WITHIN_MS;
    return fresh ? Math.max(at, last.getTime()) : null;
  };

  /** Answered: it's scheduled again, and the next one in line gets its turn. */
  const settle = (reminder: CustomReminder, at: number): void => {
    localStorage.removeItem(PENDING_KEY);
    hooks.pending(false);
    due.set(reminder.id, { at, signature: signatureOf(reminder) });
    share();
    setTimeout(() => void check(), NEXT_MS);
  };

  const show = (reminder: CustomReminder): void => {
    const shown = hooks.remind(
      reminder,
      () => {
        hooks.done();
        if (reminder.kind === "daily") markDay(reminder, Date.now());
        settle(reminder, reminder.kind === "every" ? Date.now() + reminder.minutes * 60_000 : 0);
      },
      () => settle(reminder, Date.now() + SNOOZE_MS),
    );
    if (!shown) return;
    shownAs = JSON.stringify(reminder);
    localStorage.setItem(PENDING_KEY, reminder.id);
    hooks.pending(true);
  };

  const check = async (): Promise<void> => {
    if (checking) return;
    checking = true;
    try {
      register(Date.now());
      const ready = await hooks.canRemind();
      // Only now: it may have been answered, or deleted, in the meantime.
      const now = Date.now();
      register(now);

      // One on screen stays until it's answered; the next waits its turn.
      const pendingId = localStorage.getItem(PENDING_KEY);
      const pending = active().find((reminder) => reminder.id === pendingId);
      if (pending) {
        const held = hooks.held() === pendingId;
        if (!ready || (held && shownAs === JSON.stringify(pending))) return;
        if (held) hooks.drop(); // Edited: it's asked again with the new words.
        show(pending); // After a restart, it comes back.
        return;
      }
      if (pendingId) {
        localStorage.removeItem(PENDING_KEY);
        hooks.pending(false);
        if (hooks.held() === pendingId) hooks.drop();
      }

      if (!ready) return;
      // Whichever has waited longest, so a frequent one never starves the rest.
      const [next] = active()
        .map((reminder) => ({ reminder, since: dueSince(reminder, now) }))
        .filter((entry): entry is { reminder: CustomReminder; since: number } => entry.since !== null)
        .sort((a, b) => a.since - b.since);
      if (next) show(next.reminder);
    } catch (error) {
      console.error("Could not check reminders:", error);
    } finally {
      checking = false;
      // Always, not only when one is due: the dashboard counts down to them.
      share();
    }
  };

  const share = (): void => {
    const shared: Record<string, number> = {};
    for (const [id, { at }] of due) if (at > 0) shared[id] = at;
    localStorage.setItem(DUE_KEY, JSON.stringify(shared));
  };

  setInterval(() => void check(), CHECK_MS);
  void check();
  return () => {
    register(Date.now());
    share();
    void check();
  };
}
