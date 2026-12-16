//! The reminder schedule and escalation state machine.
//!
//! This module is pure logic with no OS or Tauri dependencies: time is
//! passed in explicitly, which keeps every transition unit-testable.

use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};

/// How hard the pet is currently trying to get you to drink water.
/// Ordered from harmless to most disruptive.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Mood {
    /// No reminder pending.
    Calm,
    /// A reminder is due: the pet asks politely.
    Reminding,
    /// Ignored once: the pet pouts and follows the cursor around.
    Pouting,
    /// Ignored twice: the pet starts shoving the cursor around.
    Mischievous,
    /// Ignored three times: the pet swallows the cursor.
    Hungry,
}

impl Mood {
    fn escalated(self) -> Self {
        match self {
            Mood::Calm => Mood::Reminding,
            Mood::Reminding => Mood::Pouting,
            Mood::Pouting => Mood::Mischievous,
            Mood::Mischievous | Mood::Hungry => Mood::Hungry,
        }
    }
}

/// How long the pet waits before reminding, and how far it may escalate.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Schedule {
    /// Time between a confirmed drink and the next reminder.
    pub interval: Duration,
    /// Time spent in each stage before escalating to the next one.
    pub escalation_step: Duration,
    /// The most disruptive mood the pet is allowed to reach.
    pub max_mood: Mood,
}

impl Default for Schedule {
    fn default() -> Self {
        Self {
            interval: Duration::from_secs(45 * 60),
            escalation_step: Duration::from_secs(3 * 60),
            max_mood: Mood::Hungry,
        }
    }
}

/// The reminders keep a steady beat: one every `interval` while the app is
/// running and on duty. Drinking, snoozing, postponing or asking for a
/// reminder by hand never moves that beat; those are one-offs on the side.
#[derive(Debug)]
pub struct Escalation {
    schedule: Schedule,
    mood: Mood,
    /// When the current stage's clock started.
    since: Instant,
    /// The last time the clock was looked at, to know how long a hold lasted.
    last_tick: Instant,
    /// The next regular reminder.
    next_due: Instant,
    /// A one-off reminder (after a postponement), outside the regular beat.
    extra: Option<Instant>,
}

impl Escalation {
    pub fn new(schedule: Schedule, now: Instant) -> Self {
        Self {
            schedule,
            mood: Mood::Calm,
            since: now,
            last_tick: now,
            next_due: now + schedule.interval,
            extra: None,
        }
    }

    /// Counts `waited` towards the next reminder, so a restart doesn't push
    /// it back: the timer goes on from where it was.
    pub fn resume(&mut self, waited: Duration) {
        if self.mood == Mood::Calm {
            self.next_due = self.since + self.schedule.interval.saturating_sub(waited);
        }
    }

    pub fn schedule(&self) -> Schedule {
        self.schedule
    }

    pub fn mood(&self) -> Mood {
        self.mood
    }

    /// When the next reminder comes, regular or one-off.
    fn due_at(&self) -> Instant {
        self.extra
            .map_or(self.next_due, |extra| extra.min(self.next_due))
    }

    /// How long until the next reminder, while calm.
    pub fn due_in(&self, now: Instant) -> Option<Duration> {
        (self.mood == Mood::Calm).then(|| self.due_at().saturating_duration_since(now))
    }

    /// Advances the state machine. Returns the new mood if it changed.
    #[cfg(test)]
    pub fn tick(&mut self, now: Instant) -> Option<Mood> {
        self.tick_up_to(now, Mood::Hungry)
    }

    /// Like [`tick`](Self::tick), but never past `limit` (with the day's
    /// goal reached, the pet only reminds: no pouting, no mischief).
    pub fn tick_up_to(&mut self, now: Instant, limit: Mood) -> Option<Mood> {
        self.last_tick = now;
        let next = self.mood.escalated();
        if next == self.mood || next > self.schedule.max_mood.min(limit) {
            return None;
        }

        if self.mood == Mood::Calm {
            if now < self.due_at() {
                return None;
            }
            if self.extra.is_some_and(|extra| extra <= now) {
                self.extra = None;
            }
            self.catch_up(now);
        } else if now.saturating_duration_since(self.since) < self.schedule.escalation_step {
            return None;
        }

        self.set(next, now);
        Some(next)
    }

    /// Applies new settings. A mood above the new limit is lowered to it;
    /// the returned value is the new mood if it changed. A new interval
    /// keeps the time already waited towards the next reminder.
    pub fn reschedule(&mut self, schedule: Schedule, now: Instant) -> Option<Mood> {
        if schedule.interval != self.schedule.interval {
            let left = self.next_due.saturating_duration_since(now);
            let waited = self.schedule.interval.saturating_sub(left);
            self.next_due = now + schedule.interval.saturating_sub(waited);
        }
        self.schedule = schedule;
        if self.mood > schedule.max_mood {
            self.set(schedule.max_mood, now);
            return Some(self.mood);
        }
        None
    }

    /// Holds things as they are for a moment (a full-screen game, the user
    /// away from the computer): a pending reminder doesn't escalate, but the
    /// timer to the next one keeps running, so a reminder that comes due
    /// meanwhile shows up as soon as the hold ends instead of starting over.
    pub fn hold(&mut self, now: Instant) {
        if self.mood != Mood::Calm {
            self.since += now.saturating_duration_since(self.last_tick);
        }
        self.last_tick = now;
    }

    /// Off duty (outside the user's hours, reminders off): the timer to the
    /// next reminder starts over, and one asked for by hand stays as it is.
    pub fn rest(&mut self, now: Instant) {
        if self.mood == Mood::Calm {
            self.next_due = now + self.schedule.interval;
            self.extra = None;
        } else {
            self.since += now.saturating_duration_since(self.last_tick);
        }
        self.last_tick = now;
    }

    /// Paused by the user: every clock stops, the timer to the next reminder
    /// included, and picks up where it was when the pause ends.
    pub fn pause(&mut self, now: Instant) {
        let stopped = now.saturating_duration_since(self.last_tick);
        self.since += stopped;
        self.next_due += stopped;
        if let Some(extra) = self.extra.as_mut() {
            *extra += stopped;
        }
        self.last_tick = now;
    }

    /// Back to calm with a one-off reminder in `within` (a reminder cut short
    /// by a pause comes back soon after it). The regular beat goes on.
    pub fn postpone_for(&mut self, within: Duration, now: Instant) {
        self.set(Mood::Calm, now);
        self.catch_up(now);
        self.extra = Some(now + within);
    }

    /// The user drank water, however they logged it: back to calm, and the
    /// full interval starts over from this glass.
    #[cfg(test)]
    pub fn drank(&mut self, now: Instant) {
        self.drank_with(now, self.schedule.interval);
    }

    /// Like [`Self::drank`], with the next reminder `wait` away (the pace
    /// adjusted to what's left of the daily goal).
    pub fn drank_with(&mut self, now: Instant, wait: Duration) {
        self.set(Mood::Calm, now);
        self.next_due = now + wait;
        self.extra = None;
    }

    /// Calmed without a drink (snoozed, off duty): back to calm until the
    /// next regular reminder. The beat isn't restarted.
    pub fn reset(&mut self, now: Instant) {
        self.set(Mood::Calm, now);
        self.catch_up(now);
        self.extra = None;
    }

    /// Skips the wait and starts a reminder immediately, without moving the
    /// next regular one.
    pub fn remind_now(&mut self, now: Instant) -> Option<Mood> {
        (self.mood == Mood::Calm).then(|| {
            self.set(Mood::Reminding, now);
            self.mood
        })
    }

    /// Jumps straight to a mood (tester mode). It escalates from there as usual.
    pub fn force(&mut self, mood: Mood, now: Instant) {
        self.set(mood, now);
    }

    /// Moves the regular beat past `now`, skipping the reminders missed
    /// while one was going on, so none fires twice in a row.
    fn catch_up(&mut self, now: Instant) {
        let interval = self.schedule.interval.max(Duration::from_secs(1));
        while self.next_due <= now {
            self.next_due += interval;
        }
    }

    fn set(&mut self, mood: Mood, now: Instant) {
        self.mood = mood;
        self.since = now;
        self.last_tick = now;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const INTERVAL: Duration = Duration::from_secs(60);
    const STEP: Duration = Duration::from_secs(10);

    fn schedule(max_mood: Mood) -> Schedule {
        Schedule {
            interval: INTERVAL,
            escalation_step: STEP,
            max_mood,
        }
    }

    fn escalation(start: Instant) -> Escalation {
        Escalation::new(schedule(Mood::Hungry), start)
    }

    #[test]
    fn a_pause_stops_the_timer_and_it_goes_on_afterwards() {
        let start = Instant::now();
        let mut e = escalation(start);
        let s = Duration::from_secs;
        e.tick(start + s(40));
        // Paused for ten minutes, 20 s before the reminder.
        for t in (50..=640).step_by(10) {
            e.pause(start + s(t));
        }
        assert_eq!(e.due_in(start + s(640)), Some(s(20)));
        assert_eq!(e.tick(start + s(655)), None);
        assert_eq!(e.tick(start + s(660)), Some(Mood::Reminding));
    }

    #[test]
    fn a_postponed_reminder_comes_back_after_its_own_wait() {
        let start = Instant::now();
        let mut e = escalation(start);
        e.force(Mood::Pouting, start);
        e.postpone_for(Duration::from_secs(20), start);
        assert_eq!(e.mood(), Mood::Calm);
        assert_eq!(e.due_in(start), Some(Duration::from_secs(20)));
        assert_eq!(e.tick(start + Duration::from_secs(19)), None);
        assert_eq!(
            e.tick(start + Duration::from_secs(20)),
            Some(Mood::Reminding)
        );
        // The postponement is over: the regular beat goes on as before.
        e.reset(start + Duration::from_secs(20));
        assert_eq!(
            e.due_in(start + Duration::from_secs(20)),
            Some(INTERVAL - Duration::from_secs(20))
        );
    }

    #[test]
    fn a_reminder_cut_short_comes_back_soon() {
        let start = Instant::now();
        let mut e = escalation(start);
        e.force(Mood::Mischievous, start);
        e.postpone_for(Duration::from_secs(5), start);
        assert_eq!(e.mood(), Mood::Calm);
        assert_eq!(
            e.tick(start + Duration::from_secs(5)),
            Some(Mood::Reminding)
        );
    }

    #[test]
    fn force_jumps_to_a_mood_and_escalates_from_there() {
        let start = Instant::now();
        let mut e = escalation(start);
        e.force(Mood::Mischievous, start);
        assert_eq!(e.mood(), Mood::Mischievous);
        assert_eq!(e.tick(start + STEP), Some(Mood::Hungry));
    }

    #[test]
    fn stays_calm_until_the_interval_elapses() {
        let start = Instant::now();
        let mut e = escalation(start);

        assert_eq!(e.tick(start + INTERVAL - Duration::from_secs(1)), None);
        assert_eq!(e.tick(start + INTERVAL), Some(Mood::Reminding));
    }

    #[test]
    fn escalates_one_stage_per_step_and_stops_at_hungry() {
        let start = Instant::now();
        let mut e = escalation(start);
        let mut now = start + INTERVAL;
        e.tick(now);

        for expected in [Mood::Pouting, Mood::Mischievous, Mood::Hungry] {
            assert_eq!(e.tick(now + STEP / 2), None, "escalated too early");
            now += STEP;
            assert_eq!(e.tick(now), Some(expected));
        }

        assert_eq!(e.tick(now + STEP * 10), None);
        assert_eq!(e.mood(), Mood::Hungry);
    }

    #[test]
    fn never_escalates_past_the_limit() {
        let start = Instant::now();
        let mut e = Escalation::new(schedule(Mood::Pouting), start);
        let mut now = start + INTERVAL;
        e.tick(now);
        now += STEP;
        assert_eq!(e.tick(now), Some(Mood::Pouting));
        assert_eq!(e.tick(now + STEP * 10), None);
    }

    #[test]
    fn rescheduling_lowers_a_mood_above_the_new_limit() {
        let start = Instant::now();
        let mut e = escalation(start);
        let mut now = start + INTERVAL;
        e.tick(now);
        for _ in 0..3 {
            now += STEP;
            e.tick(now);
        }

        assert_eq!(
            e.reschedule(schedule(Mood::Reminding), now),
            Some(Mood::Reminding)
        );
        assert_eq!(e.reschedule(schedule(Mood::Hungry), now), None);
    }

    #[test]
    fn reset_returns_to_calm_until_the_next_beat() {
        let start = Instant::now();
        let mut e = escalation(start);
        let now = start + INTERVAL;
        e.tick(now);

        e.reset(now);
        assert_eq!(e.mood(), Mood::Calm);
        assert_eq!(e.tick(now + INTERVAL - Duration::from_secs(1)), None);
        assert_eq!(e.tick(now + INTERVAL), Some(Mood::Reminding));
    }

    #[test]
    fn a_hold_never_restarts_the_reminder_timer() {
        let start = Instant::now();
        let mut e = escalation(start);

        // A moment in full screen used to start the whole interval over.
        for second in 1..INTERVAL.as_secs() + 5 {
            e.hold(start + Duration::from_secs(second));
        }
        assert_eq!(e.mood(), Mood::Calm, "never reminds during a hold");
        assert_eq!(
            e.tick(start + INTERVAL + Duration::from_secs(6)),
            Some(Mood::Reminding),
            "reminds as soon as the hold ends"
        );
    }

    #[test]
    fn a_hold_pauses_escalation_without_restarting_it() {
        let start = Instant::now();
        let mut e = escalation(start);
        let mut now = start + INTERVAL;
        assert_eq!(e.tick(now), Some(Mood::Reminding));

        now += STEP / 2;
        assert_eq!(e.tick(now), None);
        for _ in 0..30 {
            now += Duration::from_secs(1);
            e.hold(now);
        }
        assert_eq!(e.mood(), Mood::Reminding);
        assert_eq!(e.tick(now + STEP / 2 - Duration::from_secs(1)), None);
        assert_eq!(e.tick(now + STEP / 2), Some(Mood::Pouting));
    }

    #[test]
    fn resting_restarts_the_timer_but_keeps_a_reminder_asked_for() {
        let start = Instant::now();
        let mut e = escalation(start);
        let later = start + INTERVAL * 3;
        e.rest(later);
        assert_eq!(e.tick(later + INTERVAL - Duration::from_secs(1)), None);
        assert_eq!(e.tick(later + INTERVAL), Some(Mood::Reminding));

        let mut now = later + INTERVAL;
        for _ in 0..30 {
            now += Duration::from_secs(1);
            e.rest(now);
        }
        assert_eq!(e.mood(), Mood::Reminding);
        assert_eq!(e.tick(now + STEP), Some(Mood::Pouting));
    }

    #[test]
    fn resume_counts_the_time_already_waited() {
        let start = Instant::now();
        let mut e = escalation(start);
        e.resume(INTERVAL - Duration::from_secs(5));

        assert_eq!(e.tick(start + Duration::from_secs(4)), None);
        assert_eq!(
            e.tick(start + Duration::from_secs(5)),
            Some(Mood::Reminding)
        );

        // After a drink, the full interval again.
        e.reset(start + Duration::from_secs(10));
        assert_eq!(e.tick(start + Duration::from_secs(10) + INTERVAL / 2), None);
    }

    #[test]
    fn due_in_counts_down_to_the_next_reminder() {
        let start = Instant::now();
        let mut e = escalation(start);
        e.resume(Duration::from_secs(20));
        assert_eq!(
            e.due_in(start + Duration::from_secs(10)),
            Some(Duration::from_secs(30))
        );
        e.tick(start + INTERVAL);
        assert_eq!(e.due_in(start + INTERVAL), None);
    }

    #[test]
    fn remind_now_only_starts_from_calm() {
        let start = Instant::now();
        let mut e = escalation(start);

        assert_eq!(e.remind_now(start), Some(Mood::Reminding));
        assert_eq!(e.remind_now(start), None);
    }

    #[test]
    fn with_a_limit_it_only_reminds() {
        let start = Instant::now();
        let mut e = Escalation::new(Schedule::default(), start);
        let due = start + Schedule::default().interval;
        assert_eq!(e.tick_up_to(due, Mood::Reminding), Some(Mood::Reminding));
        let later = due + Schedule::default().escalation_step * 5;
        assert_eq!(e.tick_up_to(later, Mood::Reminding), None);
        assert_eq!(e.mood(), Mood::Reminding);
    }

    #[test]
    fn a_glass_restarts_the_timer() {
        let start = Instant::now();
        let mut e = escalation(start);
        // A glass halfway through: the next reminder is a full interval later.
        let glass = start + INTERVAL / 2;
        e.drank(glass);
        assert_eq!(e.tick(start + INTERVAL), None);
        assert_eq!(e.tick(glass + INTERVAL), Some(Mood::Reminding));
    }

    #[test]
    fn a_late_drink_restarts_from_the_glass() {
        let start = Instant::now();
        let mut e = escalation(start);
        e.tick(start + INTERVAL);
        let glass = start + INTERVAL + Duration::from_secs(25);
        e.drank(glass);
        assert_eq!(e.mood(), Mood::Calm);
        assert_eq!(e.due_in(glass), Some(INTERVAL));
    }

    #[test]
    fn a_snooze_keeps_the_beat() {
        let start = Instant::now();
        let mut e = escalation(start);
        e.tick(start + INTERVAL);
        // Calmed without drinking 25 s later: the next one is still at 2x.
        e.reset(start + INTERVAL + Duration::from_secs(25));
        assert_eq!(e.tick(start + INTERVAL * 2), Some(Mood::Reminding));
    }

    #[test]
    fn a_reminder_by_hand_is_outside_the_beat() {
        let start = Instant::now();
        let mut e = escalation(start);
        let s = Duration::from_secs;
        e.remind_now(start + s(30));
        // Calmed down by hand, without a glass.
        e.reset(start + s(35));
        assert_eq!(e.due_in(start + s(35)), Some(s(25)));
        assert_eq!(e.tick(start + INTERVAL), Some(Mood::Reminding));
    }

    #[test]
    fn a_long_ignored_reminder_skips_the_missed_beats() {
        let start = Instant::now();
        let mut e = escalation(start);
        e.tick(start + INTERVAL);
        let later = start + INTERVAL * 3 + Duration::from_secs(5);
        e.reset(later);
        assert_eq!(e.due_in(later), Some(INTERVAL - Duration::from_secs(5)));
    }

    #[test]
    fn a_new_interval_keeps_the_time_waited() {
        let start = Instant::now();
        let mut e = escalation(start);
        let s = Duration::from_secs;
        let mut longer = schedule(Mood::Hungry);
        longer.interval = s(120);
        e.reschedule(longer, start + s(20));
        assert_eq!(e.due_in(start + s(20)), Some(s(100)));
    }
}
