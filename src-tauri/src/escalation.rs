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

#[derive(Debug)]
pub struct Escalation {
    schedule: Schedule,
    mood: Mood,
    since: Instant,
}

impl Escalation {
    pub fn new(schedule: Schedule, now: Instant) -> Self {
        Self {
            schedule,
            mood: Mood::Calm,
            since: now,
        }
    }

    pub fn mood(&self) -> Mood {
        self.mood
    }

    /// Advances the state machine. Returns the new mood if it changed.
    pub fn tick(&mut self, now: Instant) -> Option<Mood> {
        let next = self.mood.escalated();
        if next == self.mood || next > self.schedule.max_mood {
            return None;
        }

        let wait = match self.mood {
            Mood::Calm => self.schedule.interval,
            _ => self.schedule.escalation_step,
        };
        if now.saturating_duration_since(self.since) < wait {
            return None;
        }

        self.set(next, now);
        Some(next)
    }

    /// Applies new settings. A mood above the new limit is lowered to it;
    /// the returned value is the new mood if it changed.
    pub fn reschedule(&mut self, schedule: Schedule, now: Instant) -> Option<Mood> {
        self.schedule = schedule;
        if self.mood > schedule.max_mood {
            self.set(schedule.max_mood, now);
            return Some(self.mood);
        }
        None
    }

    /// Holds the current stage in place, e.g. while a full-screen app is
    /// running, by restarting the stage's clock.
    pub fn hold(&mut self, now: Instant) {
        self.since = now;
    }

    /// The user drank water (or snoozed): back to calm, timer restarted.
    pub fn reset(&mut self, now: Instant) {
        self.set(Mood::Calm, now);
    }

    /// Skips the wait and starts a reminder immediately.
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

    fn set(&mut self, mood: Mood, now: Instant) {
        self.mood = mood;
        self.since = now;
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
    fn reset_returns_to_calm_and_restarts_the_interval() {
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
    fn hold_postpones_escalation() {
        let start = Instant::now();
        let mut e = escalation(start);

        e.hold(start + INTERVAL - Duration::from_secs(1));
        assert_eq!(e.tick(start + INTERVAL), None);
    }

    #[test]
    fn remind_now_only_starts_from_calm() {
        let start = Instant::now();
        let mut e = escalation(start);

        assert_eq!(e.remind_now(start), Some(Mood::Reminding));
        assert_eq!(e.remind_now(start), None);
    }
}
