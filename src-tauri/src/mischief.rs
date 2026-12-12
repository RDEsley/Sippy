//! Mouse mischief: what the pet does to your cursor when ignored.
//!
//! * **Angry**: every few seconds, the cursor gets a short shove.
//! * **Chaos**: every few seconds, the pet grabs the cursor and pulls it
//!   towards itself for a moment.
//!
//! Every action is a short burst followed by a pause, so the computer
//! stays usable, and nothing happens while the user is busy with a
//! full-screen app or after the panic hotkey.

use std::thread;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use tauri::{LogicalPosition, Manager, WebviewWindow};

use crate::escalation::Mood;
use crate::focus;
use crate::hit_test;
use crate::hydration::Hydration;

const FRAME: Duration = Duration::from_millis(16);

const NUDGE_FRAMES: u32 = 8;
const NUDGE_DISTANCE: (f64, f64) = (40.0, 110.0);
const NUDGE_PAUSE_SECS: (f64, f64) = (3.0, 6.0);

const GRAB_FRAMES: u32 = 75; // ~1.2 s
const GRAB_PULL: f64 = 0.18; // fraction of the remaining distance per frame
const GRAB_PAUSE_SECS: (f64, f64) = (2.5, 4.5);

#[derive(Debug, Clone, Copy)]
enum Action {
    Waiting,
    Nudge { dx: f64, dy: f64, frames_left: u32 },
    Grab { frames_left: u32 },
}

pub fn spawn(window: WebviewWindow) {
    thread::spawn(move || {
        let mut rng = Rng::seeded();
        let mut action = Action::Waiting;
        let mut next_action_at = Instant::now();

        loop {
            thread::sleep(FRAME);
            let mood = window.state::<Hydration>().mood();

            if !matches!(mood, Mood::Angry | Mood::Chaos) {
                action = Action::Waiting;
                next_action_at = Instant::now() + Duration::from_secs(2);
                continue;
            }

            action = match action {
                Action::Waiting if Instant::now() >= next_action_at => {
                    if focus::user_is_busy() {
                        next_action_at = Instant::now() + Duration::from_secs(1);
                        Action::Waiting
                    } else {
                        start_action(mood, &mut rng)
                    }
                }
                Action::Waiting => Action::Waiting,
                Action::Nudge { frames_left: 0, .. } | Action::Grab { frames_left: 0 } => {
                    let (min, max) = match mood {
                        Mood::Chaos => GRAB_PAUSE_SECS,
                        _ => NUDGE_PAUSE_SECS,
                    };
                    next_action_at = Instant::now() + Duration::from_secs_f64(rng.range(min, max));
                    Action::Waiting
                }
                Action::Nudge {
                    dx,
                    dy,
                    frames_left,
                } => {
                    let step = 1.0 / f64::from(NUDGE_FRAMES);
                    move_cursor(&window, |cursor| {
                        LogicalPosition::new(cursor.x + dx * step, cursor.y + dy * step)
                    });
                    Action::Nudge {
                        dx,
                        dy,
                        frames_left: frames_left - 1,
                    }
                }
                Action::Grab { frames_left } => {
                    if let Some(pet) = hit_test::pet_center(&window) {
                        move_cursor(&window, |cursor| {
                            LogicalPosition::new(
                                cursor.x + (pet.x - cursor.x) * GRAB_PULL,
                                cursor.y + (pet.y - cursor.y) * GRAB_PULL,
                            )
                        });
                    }
                    Action::Grab {
                        frames_left: frames_left - 1,
                    }
                }
            };
        }
    });
}

fn start_action(mood: Mood, rng: &mut Rng) -> Action {
    if mood == Mood::Chaos {
        return Action::Grab {
            frames_left: GRAB_FRAMES,
        };
    }
    let angle = rng.range(0.0, std::f64::consts::TAU);
    let distance = rng.range(NUDGE_DISTANCE.0, NUDGE_DISTANCE.1);
    Action::Nudge {
        dx: angle.cos() * distance,
        dy: angle.sin() * distance,
        frames_left: NUDGE_FRAMES,
    }
}

fn move_cursor(
    window: &WebviewWindow,
    target: impl FnOnce(LogicalPosition<f64>) -> LogicalPosition<f64>,
) {
    if let Ok(cursor) = hit_test::local_cursor(window) {
        let _ = window.set_cursor_position(target(cursor));
    }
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
