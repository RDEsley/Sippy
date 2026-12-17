//! Mouse mischief: what the pet does to your cursor when ignored.
//!
//! * **Mischievous**: every few seconds the pet shoves the cursor away.
//!   Pebble, who can't walk up to it, throws a stone: the cursor only moves
//!   when the stone arrives.
//! * **Hungry**: the pet inhales the cursor and swallows it. While it's in
//!   its belly, moving the mouse carries the pet around the screen, until it
//!   spits the cursor back out and drops to the floor. From the second
//!   swallow on, the pet is too heavy to lift: it only waddles sideways.
//!
//! Every action is a short burst followed by a pause, so the computer stays
//! usable, and nothing happens while the user is busy with a full-screen
//! app or after the panic hotkey. Each action is announced to the UI so the
//! pet can animate it.

use std::sync::atomic::{AtomicBool, Ordering};
use std::thread;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use serde::Serialize;
use tauri::{Emitter, LogicalPosition, Manager, WebviewWindow};

use crate::escalation::Mood;
use crate::focus;
use crate::hit_test;
use crate::hydration::Hydration;
use crate::settings::{Event, STATS_CHANGED, Store};

/// Event the UI listens to, carrying a [`Mischief`] payload.
pub const MISCHIEF: &str = "mischief";

const FRAME: Duration = Duration::from_millis(16);
/// While the pet is calm there's nothing to animate: check the mood now and
/// then instead of every frame.
const IDLE_CHECK: Duration = Duration::from_millis(250);

/// Frames a shove or a spit takes to play out.
const PUSH_FRAMES: u32 = 10;
const SHOVE_DISTANCE: (f64, f64) = (60.0, 130.0);
/// The pet that throws stones at the cursor instead of shoving it.
const STONE_THROWER: &str = "rock";
/// How long it takes aim before letting go of the stone.
const WINDUP_MS: u64 = 700;
/// How long a stone flies: longer the further the cursor is, within reason.
const FLIGHT_MS: (f64, f64) = (450.0, 900.0);

const SHOVE_PAUSE_SECS: (f64, f64) = (3.0, 6.0);

const INHALE_PULL: f64 = 0.2; // fraction of the remaining distance per frame
const INHALE_MAX_FRAMES: u32 = 90; // give up after ~1.5 s if the user fights it
const SWALLOW_DISTANCE: f64 = 10.0;

const CARRY_FRAMES: u32 = 240; // ~4 s with the cursor in its belly
const HEAVY_FRAMES: u32 = 330; // ~5.5 s when it's too heavy to lift
/// From this swallow on, the pet refuses to be lifted.
const HEAVY_FROM_SWALLOW: u32 = 2;
/// How much of the user's sideways motion a heavy pet follows.
const HEAVY_DRAG: f64 = 0.15;
const STRUGGLE_COOLDOWN: Duration = Duration::from_millis(900);
const SWALLOW_PAUSE_SECS: (f64, f64) = (3.0, 5.0);
/// After the user clicks the pet to get the cursor back: time to go and drink.
const LET_GO_PAUSE_SECS: f64 = 12.0;

/// Set when the user clicks the pet that has the cursor: spit it out now.
static LET_GO: AtomicBool = AtomicBool::new(false);
/// Set alongside [`LET_GO`]: the next pause is a long one.
static GRACE: AtomicBool = AtomicBool::new(false);

/// What the pet is doing to the cursor, as announced to the UI.
#[derive(Debug, Clone, Copy, Serialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum Mischief {
    /// A stone is being thrown at the cursor: `windup` ms taking aim, then
    /// `flight` ms in the air. A [`Mischief::Nudge`] follows when it hits.
    Throw { windup: u64, flight: u64 },
    /// The cursor is being shoved in direction (dx, dy).
    Nudge { dx: f64, dy: f64 },
    /// The pet opened wide and is inhaling the cursor.
    Inhale,
    /// The cursor is in the pet's belly. `heavy`: it can't be lifted.
    Swallow { heavy: bool, count: u32 },
    /// The user moved the mouse: the pet's mouth should now be at (x, y).
    Carry { x: f64, y: f64 },
    /// The user is trying to lift a pet that is too heavy.
    Struggle,
    /// The pet spits the cursor out in direction (dx, dy).
    Spit { dx: f64, dy: f64 },
    /// The pet gave up or was interrupted.
    Release,
}

#[derive(Debug, Clone, Copy)]
enum Action {
    Waiting,
    /// A stone is on its way: shove when it arrives.
    Incoming {
        hits_at: Instant,
    },
    Push {
        dx: f64,
        dy: f64,
        frames_left: u32,
    },
    Inhale {
        frames: u32,
    },
    Swallowed {
        belly: LogicalPosition<f64>,
        heavy: bool,
        frames_left: u32,
    },
}

pub fn spawn(window: WebviewWindow) {
    thread::spawn(move || {
        let mut mischief = MischiefLoop {
            window,
            rng: Rng::seeded(),
            action: Action::Waiting,
            next_action_at: Instant::now(),
            swallows: 0,
            last_struggle: Instant::now(),
        };
        loop {
            let busy = mischief.frame();
            thread::sleep(if busy { FRAME } else { IDLE_CHECK });
        }
    });
}

struct MischiefLoop {
    window: WebviewWindow,
    rng: Rng,
    action: Action,
    next_action_at: Instant,
    /// Swallows since the last drink: the pet gets heavier each time.
    swallows: u32,
    last_struggle: Instant,
}

impl MischiefLoop {
    /// Plays one frame. Returns whether the pet is up to mischief (and so
    /// wants the next frame soon).
    fn frame(&mut self) -> bool {
        let mood = self.window.state::<Hydration>().mischief_mood();

        if !matches!(mood, Mood::Mischievous | Mood::Hungry) {
            if matches!(
                self.action,
                Action::Inhale { .. } | Action::Swallowed { .. }
            ) {
                self.announce(Mischief::Release);
            }
            self.action = Action::Waiting;
            self.swallows = 0;
            LET_GO.store(false, Ordering::SeqCst);
            GRACE.store(false, Ordering::SeqCst);
            self.next_action_at = Instant::now() + Duration::from_secs(2);
            return false;
        }

        self.action = match self.action {
            Action::Waiting if Instant::now() < self.next_action_at => Action::Waiting,
            Action::Waiting if focus::user_is_busy() => {
                self.next_action_at = Instant::now() + Duration::from_secs(1);
                Action::Waiting
            }
            Action::Waiting => self.start(mood),
            Action::Incoming { hits_at } if Instant::now() < hits_at => self.action,
            // A full-screen app came up meanwhile: the stone misses.
            Action::Incoming { .. } if focus::user_is_busy() => self.pause(mood),
            Action::Incoming { .. } => self.shove(),
            Action::Push { frames_left: 0, .. } => self.pause(mood),
            Action::Push {
                dx,
                dy,
                frames_left,
            } => {
                let step = 1.0 / f64::from(PUSH_FRAMES);
                self.move_cursor_by(dx * step, dy * step);
                Action::Push {
                    dx,
                    dy,
                    frames_left: frames_left - 1,
                }
            }
            Action::Inhale { frames } => self.inhale(frames, mood),
            Action::Swallowed {
                belly,
                heavy,
                frames_left,
            } => self.digest(belly, heavy, frames_left),
        };
        // Waiting for the next move needs no frame-by-frame care.
        !matches!(self.action, Action::Waiting)
    }

    fn start(&mut self, mood: Mood) -> Action {
        if mood == Mood::Hungry {
            self.announce(Mischief::Inhale);
            return Action::Inhale { frames: 0 };
        }

        if self.window.state::<Store>().settings().character == STONE_THROWER {
            let reach = match (
                hit_test::local_cursor(&self.window),
                hit_test::pet_mouth(&self.window),
            ) {
                (Ok(cursor), Some(mouth)) => distance(cursor, mouth),
                _ => 0.0,
            };
            let flight = flight_ms(reach);
            self.announce(Mischief::Throw {
                windup: WINDUP_MS,
                flight,
            });
            return Action::Incoming {
                hits_at: Instant::now() + Duration::from_millis(WINDUP_MS + flight),
            };
        }
        self.shove()
    }

    /// Shoves the cursor away from the pet, or anywhere if we can't tell.
    fn shove(&mut self) -> Action {
        let away = match (
            hit_test::local_cursor(&self.window).ok(),
            hit_test::pet_mouth(&self.window),
        ) {
            (Some(cursor), Some(mouth)) if distance(cursor, mouth) > 1.0 => {
                (cursor.y - mouth.y).atan2(cursor.x - mouth.x)
            }
            _ => self.rng.range(0.0, std::f64::consts::TAU),
        };
        let (dx, dy) = self.vector(away, SHOVE_DISTANCE);
        self.announce(Mischief::Nudge { dx, dy });
        Action::Push {
            dx,
            dy,
            frames_left: PUSH_FRAMES,
        }
    }

    /// Sucks the cursor towards the mouth until it's close enough to swallow.
    fn inhale(&mut self, frames: u32, mood: Mood) -> Action {
        let (Ok(cursor), Some(mouth)) = (
            hit_test::local_cursor(&self.window),
            hit_test::pet_mouth(&self.window),
        ) else {
            self.announce(Mischief::Release);
            return self.pause(mood);
        };

        if distance(cursor, mouth) <= SWALLOW_DISTANCE {
            self.swallows += 1;
            // A click that came too late for the last swallow doesn't count for this one.
            LET_GO.store(false, Ordering::SeqCst);
            GRACE.store(false, Ordering::SeqCst);
            self.window.state::<Store>().record(Event::Swallow);
            let _ = self.window.emit(STATS_CHANGED, ());
            let heavy = self.swallows >= HEAVY_FROM_SWALLOW;
            let _ = self.window.set_cursor_position(mouth);
            self.announce(Mischief::Swallow {
                heavy,
                count: self.swallows,
            });
            return Action::Swallowed {
                belly: mouth,
                heavy,
                frames_left: if heavy { HEAVY_FRAMES } else { CARRY_FRAMES },
            };
        }

        if frames >= INHALE_MAX_FRAMES {
            self.announce(Mischief::Release); // The user won this round.
            return self.pause(mood);
        }

        let _ = self.window.set_cursor_position(LogicalPosition::new(
            cursor.x + (mouth.x - cursor.x) * INHALE_PULL,
            cursor.y + (mouth.y - cursor.y) * INHALE_PULL,
        ));
        Action::Inhale { frames: frames + 1 }
    }

    /// The cursor is in the belly: whatever the user does with the mouse
    /// moves the pet instead, and the cursor stays inside it.
    fn digest(&mut self, mut belly: LogicalPosition<f64>, heavy: bool, frames_left: u32) -> Action {
        if frames_left == 0 || LET_GO.swap(false, Ordering::SeqCst) {
            // Ptui! Pop the cursor out, upwards.
            let dx = self.rng.range(-80.0, 80.0);
            let dy = -self.rng.range(120.0, 200.0);
            self.announce(Mischief::Spit { dx, dy });
            return Action::Push {
                dx,
                dy,
                frames_left: PUSH_FRAMES,
            };
        }

        if let Ok(cursor) = hit_test::local_cursor(&self.window) {
            let (dx, dy) = (cursor.x - belly.x, cursor.y - belly.y);
            if heavy {
                belly.x += dx * HEAVY_DRAG;
                let trying = dy < -6.0 || dx.abs() > 12.0;
                if trying && self.last_struggle.elapsed() > STRUGGLE_COOLDOWN {
                    self.last_struggle = Instant::now();
                    self.announce(Mischief::Struggle);
                }
            } else {
                belly.x += dx;
                belly.y += dy;
            }

            if let Ok(size) = hit_test::overlay_size(&self.window) {
                belly.x = belly.x.clamp(30.0, size.width - 30.0);
                belly.y = belly.y.clamp(80.0, size.height - 20.0);
            }

            let _ = self.window.set_cursor_position(belly);
            if dx.abs() > 0.5 || dy.abs() > 0.5 {
                self.announce(Mischief::Carry {
                    x: belly.x,
                    y: belly.y,
                });
            }
        }

        Action::Swallowed {
            belly,
            heavy,
            frames_left: frames_left - 1,
        }
    }

    fn pause(&mut self, mood: Mood) -> Action {
        if GRACE.swap(false, Ordering::SeqCst) {
            self.next_action_at = Instant::now() + Duration::from_secs_f64(LET_GO_PAUSE_SECS);
            return Action::Waiting;
        }
        let (min, max) = match mood {
            Mood::Hungry => SWALLOW_PAUSE_SECS,
            _ => SHOVE_PAUSE_SECS,
        };
        self.next_action_at = Instant::now() + Duration::from_secs_f64(self.rng.range(min, max));
        Action::Waiting
    }

    fn vector(&mut self, angle: f64, (min, max): (f64, f64)) -> (f64, f64) {
        let length = self.rng.range(min, max);
        (angle.cos() * length, angle.sin() * length)
    }

    fn move_cursor_by(&self, dx: f64, dy: f64) {
        if let Ok(cursor) = hit_test::local_cursor(&self.window) {
            let _ = self
                .window
                .set_cursor_position(LogicalPosition::new(cursor.x + dx, cursor.y + dy));
        }
    }

    fn announce(&self, mischief: Mischief) {
        let _ = self.window.emit(MISCHIEF, mischief);
    }
}

/// The user clicked the pet while it has the cursor: it spits it out right
/// away and leaves it alone for a while, so they can go and drink.
#[tauri::command]
pub fn let_go() {
    LET_GO.store(true, Ordering::SeqCst);
    GRACE.store(true, Ordering::SeqCst);
}

/// A pet's hobby hit the cursor (lightning, a tongue, a spell...): push it
/// by (dx, dy) CSS pixels over a few frames. Skipped while the user is busy
/// with a full-screen app.
#[tauri::command]
pub fn push_cursor(window: WebviewWindow, dx: f64, dy: f64) {
    if focus::user_is_busy() {
        return;
    }
    let (dx, dy) = (dx.clamp(-200.0, 200.0), dy.clamp(-200.0, 200.0));
    thread::spawn(move || {
        let step = 1.0 / f64::from(PUSH_FRAMES);
        for _ in 0..PUSH_FRAMES {
            if let Ok(cursor) = hit_test::local_cursor(&window) {
                let _ = window.set_cursor_position(LogicalPosition::new(
                    cursor.x + dx * step,
                    cursor.y + dy * step,
                ));
            }
            thread::sleep(FRAME);
        }
    });
}

/// How long a stone takes to cover `reach` CSS pixels.
fn flight_ms(reach: f64) -> u64 {
    (300.0 + reach * 0.6).clamp(FLIGHT_MS.0, FLIGHT_MS.1) as u64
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stones_take_longer_to_reach_a_far_cursor_but_never_too_long() {
        assert_eq!(flight_ms(0.0), 450);
        assert!(flight_ms(600.0) > flight_ms(300.0));
        assert_eq!(flight_ms(5000.0), 900);
    }

    #[test]
    fn a_throw_is_announced_the_way_the_ui_expects() {
        let json = serde_json::to_value(Mischief::Throw {
            windup: 700,
            flight: 500,
        })
        .unwrap();
        assert_eq!(
            json,
            serde_json::json!({ "kind": "throw", "windup": 700, "flight": 500 })
        );
    }
}
