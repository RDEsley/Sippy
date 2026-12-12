//! The reminder schedule and escalation state machine.
//!
//! This module is pure logic with no OS or Tauri dependencies: time is
//! passed in explicitly, which keeps every transition unit-testable.

use std::time::{Duration, Instant};

use serde::Serialize;

/// How the pet feels about your hydration, from fine to furious.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Mood {
    /// No reminder pending.
    Calm,
    /// A reminder is due: the pet asks politely.
    Reminding,
    /// Ignored once: the pet follows the cursor and complains.
    Annoyed,
    /// Ignored twice: the pet grows and starts nudging the mouse.
    Angry,
    /// Ignored three times: the pet grabs the mouse in bursts.
    Chaos,
}

impl Mood {
    fn escalated(self) -> Self {
        match self {
            Mood::Calm => Mood::Reminding,
            Mood::Reminding => Mood::Annoyed,
            Mood::Annoyed => Mood::Angry,
            Mood::Angry | Mood::Chaos => Mood::Chaos,
        }
    }
}

/// How long the pet waits before reminding, and before each escalation.
#[derive(Debug, Clone, Copy)]
pub struct Schedule {
    /// Time between a confirmed drink and the next reminder.
    pub interval: Duration,
    /// Time spent in each stage before escalating to the next one.
    pub escalation_step: Duration,
}

impl Default for Schedule {
    fn default() -> Self {
        Self {
            interval: Duration::from_secs(45 * 60),
            escalation_step: Duration::from_secs(3 * 60),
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
        if self.mood == Mood::Chaos {
            return None;
        }

        let wait = match self.mood {
            Mood::Calm => self.schedule.interval,
            _ => self.schedule.escalation_step,
        };
        if now.saturating_duration_since(self.since) < wait {
            return None;
        }

        self.set(self.mood.escalated(), now);
        Some(self.mood)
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

    fn escalation(start: Instant) -> Escalation {
        Escalation::new(
            Schedule {
                interval: INTERVAL,
                escalation_step: STEP,
            },
            start,
        )
    }

    #[test]
    fn stays_calm_until_the_interval_elapses() {
        let start = Instant::now();
        let mut e = escalation(start);

        assert_eq!(e.tick(start + INTERVAL - Duration::from_secs(1)), None);
        assert_eq!(e.tick(start + INTERVAL), Some(Mood::Reminding));
    }

    #[test]
    fn escalates_one_stage_per_step_and_stops_at_chaos() {
        let start = Instant::now();
        let mut e = escalation(start);
        let mut now = start + INTERVAL;
        e.tick(now);

        for expected in [Mood::Annoyed, Mood::Angry, Mood::Chaos] {
            assert_eq!(e.tick(now + STEP / 2), None, "escalated too early");
            now += STEP;
            assert_eq!(e.tick(now), Some(expected));
        }

        assert_eq!(e.tick(now + STEP * 10), None);
        assert_eq!(e.mood(), Mood::Chaos);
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
