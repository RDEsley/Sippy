//! Mouse mischief: what the pet does to your cursor when ignored.
//!
//! * **Angry**: every few seconds the pet shoves the cursor away from itself.
//! * **Chaos**: every few seconds the pet sucks the cursor into its mouth.
//!   Pull the mouse away and it turns into a tug-of-war: the pet sucks
//!   harder, holds on longer and finally spits the cursor across the screen.
//!
//! Every action is a short burst followed by a pause, so the computer stays
//! usable, and nothing happens while the user is busy with a full-screen
//! app or after the panic hotkey. Each action is announced to the UI so the
//! pet can animate it.

use std::thread;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use serde::Serialize;
use tauri::{Emitter, LogicalPosition, Manager, WebviewWindow};

use crate::escalation::Mood;
use crate::focus;
use crate::hit_test;
use crate::hydration::Hydration;

/// Event the UI listens to, carrying a [`Mischief`] payload.
pub const MISCHIEF: &str = "mischief";

const FRAME: Duration = Duration::from_millis(16);

/// Frames a shove or a spit takes to play out.
const PUSH_FRAMES: u32 = 10;
const NUDGE_DISTANCE: (f64, f64) = (60.0, 130.0);
const NUDGE_PAUSE_SECS: (f64, f64) = (3.0, 6.0);

const GRAB_FRAMES: u32 = 70; // ~1.1 s when the user lets it happen
const GRAB_MAX_FRAMES: u32 = 190; // ~3 s once the user fights back
const GRAB_PULL: f64 = 0.18; // fraction of the remaining distance per frame
const GRAB_PULL_RESISTED: f64 = 0.35;
/// How far (px) the user must drag the cursor away in one frame to count as resisting.
const RESIST_THRESHOLD: f64 = 5.0;
const GRAB_PAUSE_SECS: (f64, f64) = (2.5, 4.5);

const SPIT_DISTANCE: (f64, f64) = (250.0, 450.0);

/// What the pet is doing to the cursor, as announced to the UI.
#[derive(Debug, Clone, Copy, Serialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum Mischief {
    /// The cursor is being shoved in direction (dx, dy).
    Nudge { dx: f64, dy: f64 },
    /// The pet started sucking the cursor in.
    Grab,
    /// The user is pulling the cursor away: tug-of-war!
    Resist,
    /// The pet spits the cursor out in direction (dx, dy).
    Spit { dx: f64, dy: f64 },
    /// The pet let go of the cursor.
    Release,
}

#[derive(Debug, Clone, Copy)]
struct Grab {
    frames: u32,
    limit: u32,
    resisted: bool,
    /// Where we last put the cursor, to tell our moves from the user's.
    last_set: Option<LogicalPosition<f64>>,
}

#[derive(Debug, Clone, Copy)]
enum Action {
    Waiting,
    Push { dx: f64, dy: f64, frames_left: u32 },
    Grab(Grab),
}

pub fn spawn(window: WebviewWindow) {
    thread::spawn(move || {
        let mut mischief = MischiefLoop {
            window,
            rng: Rng::seeded(),
            action: Action::Waiting,
            next_action_at: Instant::now(),
        };
        loop {
            thread::sleep(FRAME);
            mischief.frame();
        }
    });
}

struct MischiefLoop {
    window: WebviewWindow,
    rng: Rng,
    action: Action,
    next_action_at: Instant,
}

impl MischiefLoop {
    fn frame(&mut self) {
        let mood = self.window.state::<Hydration>().mood();

        if !matches!(mood, Mood::Angry | Mood::Chaos) {
            if matches!(self.action, Action::Grab(_)) {
                self.announce(Mischief::Release);
            }
            self.action = Action::Waiting;
            self.next_action_at = Instant::now() + Duration::from_secs(2);
            return;
        }

        self.action = match self.action {
            Action::Waiting if Instant::now() < self.next_action_at => Action::Waiting,
            Action::Waiting if focus::user_is_busy() => {
                self.next_action_at = Instant::now() + Duration::from_secs(1);
                Action::Waiting
            }
            Action::Waiting => self.start(mood),
            Action::Push { frames_left: 0, .. } => self.pause(mood),
            Action::Push {
                dx,
                dy,
                frames_left,
            } => {
                let step = 1.0 / f64::from(PUSH_FRAMES);
                self.move_cursor(|cursor| {
                    LogicalPosition::new(cursor.x + dx * step, cursor.y + dy * step)
                });
                Action::Push {
                    dx,
                    dy,
                    frames_left: frames_left - 1,
                }
            }
            Action::Grab(grab) => self.grab_frame(grab, mood),
        };
    }

    fn start(&mut self, mood: Mood) -> Action {
        if mood == Mood::Chaos {
            self.announce(Mischief::Grab);
            return Action::Grab(Grab {
                frames: 0,
                limit: GRAB_FRAMES,
                resisted: false,
                last_set: None,
            });
        }

        // Shove the cursor away from the pet, or anywhere if we can't tell.
        let away = match (
            hit_test::local_cursor(&self.window).ok(),
            hit_test::pet_mouth(&self.window),
        ) {
            (Some(cursor), Some(mouth)) if distance(cursor, mouth) > 1.0 => {
                (cursor.y - mouth.y).atan2(cursor.x - mouth.x)
            }
            _ => self.rng.range(0.0, std::f64::consts::TAU),
        };
        let (dx, dy) = self.vector(away, NUDGE_DISTANCE);
        self.announce(Mischief::Nudge { dx, dy });
        Action::Push {
            dx,
            dy,
            frames_left: PUSH_FRAMES,
        }
    }

    fn grab_frame(&mut self, mut grab: Grab, mood: Mood) -> Action {
        let (Ok(cursor), Some(mouth)) = (
            hit_test::local_cursor(&self.window),
            hit_test::pet_mouth(&self.window),
        ) else {
            self.announce(Mischief::Release);
            return self.pause(mood);
        };

        // The cursor moved away from where we put it, and away from the
        // mouth: that's the user pulling back.
        if let Some(last) = grab.last_set {
            let pulled_back = distance(cursor, last) > RESIST_THRESHOLD
                && distance(cursor, mouth) > distance(last, mouth);
            if pulled_back {
                if !grab.resisted {
                    self.announce(Mischief::Resist);
                }
                grab.resisted = true;
                grab.limit = GRAB_MAX_FRAMES;
            }
        }

        if grab.frames >= grab.limit {
            if grab.resisted {
                // Ptui! Send the cursor flying somewhere upwards.
                let angle = self
                    .rng
                    .range(1.15 * std::f64::consts::PI, 1.85 * std::f64::consts::PI);
                let (dx, dy) = self.vector(angle, SPIT_DISTANCE);
                self.announce(Mischief::Spit { dx, dy });
                return Action::Push {
                    dx,
                    dy,
                    frames_left: PUSH_FRAMES,
                };
            }
            self.announce(Mischief::Release);
            return self.pause(mood);
        }

        let pull = if grab.resisted {
            GRAB_PULL_RESISTED
        } else {
            GRAB_PULL
        };
        let target = LogicalPosition::new(
            cursor.x + (mouth.x - cursor.x) * pull,
            cursor.y + (mouth.y - cursor.y) * pull,
        );
        let _ = self.window.set_cursor_position(target);
        grab.last_set = Some(target);
        grab.frames += 1;
        Action::Grab(grab)
    }

    fn pause(&mut self, mood: Mood) -> Action {
        let (min, max) = match mood {
            Mood::Chaos => GRAB_PAUSE_SECS,
            _ => NUDGE_PAUSE_SECS,
        };
        self.next_action_at = Instant::now() + Duration::from_secs_f64(self.rng.range(min, max));
        Action::Waiting
    }

    fn vector(&mut self, angle: f64, (min, max): (f64, f64)) -> (f64, f64) {
        let length = self.rng.range(min, max);
        (angle.cos() * length, angle.sin() * length)
    }

    fn move_cursor(&self, target: impl FnOnce(LogicalPosition<f64>) -> LogicalPosition<f64>) {
        if let Ok(cursor) = hit_test::local_cursor(&self.window) {
            let _ = self.window.set_cursor_position(target(cursor));
        }
    }

    fn announce(&self, mischief: Mischief) {
        let _ = self.window.emit(MISCHIEF, mischief);
    }
}

fn distance(a: LogicalPosition<f64>, b: LogicalPosition<f64>) -> f64 {
    (a.x - b.x).hypot(a.y - b.y)
}

/// A tiny xorshift generator: plenty for jittering a cursor, and it saves
/// a dependency.
struct Rng(u64);

impl Rng {
    fn seeded() -> Self {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_or(0, |elapsed| elapsed.as_nanos() as u64);
        Self(nanos | 1)
    }

    fn next_f64(&mut self) -> f64 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 7;
        self.0 ^= self.0 << 17;
        (self.0 >> 11) as f64 / (1u64 << 53) as f64
    }

    fn range(&mut self, min: f64, max: f64) -> f64 {
        min + self.next_f64() * (max - min)
    }
}
