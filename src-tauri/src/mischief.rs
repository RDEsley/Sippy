//! Mouse mischief: what the pet does to your cursor when ignored.
//!
//! * **Mischievous**: every few seconds the pet throws something at the
//!   cursor (a stone, a snowball, a spell...), which only moves when it
//!   arrives.
//! * **Hungry**: once a minute, the pet inhales the cursor and swallows it. While it's in
//!   its belly, moving the mouse carries the pet around the screen, until it
//!   spits the cursor back out and drops to the floor. From the second
//!   swallow on, the pet is too heavy to lift: it only waddles sideways.
//!
//! Every action is a short burst followed by a pause, so the computer stays
//! usable, and nothing happens while the user is busy with a full-screen
//! app, away from the computer, or after the panic hotkey. Each action is
//! announced to the UI so the pet can animate it.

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
/// How long it takes aim before throwing.
const WINDUP_MS: u64 = 700;
/// How long a throw flies: longer the further the cursor is, within reason.
const FLIGHT_MS: (f64, f64) = (450.0, 900.0);

const SHOVE_PAUSE_SECS: (f64, f64) = (3.0, 6.0);

const INHALE_PULL: f64 = 0.2; // fraction of the remaining distance per frame
const INHALE_MAX_FRAMES: u32 = 90; // give up after ~1.5 s if the user fights it
const SWALLOW_DISTANCE: f64 = 10.0;

/// ~2.5 s with the cursor in its belly: enough to be noticed, not to get in the way.
const CARRY_FRAMES: u32 = 150;
/// From this swallow on, the pet refuses to be lifted.
const HEAVY_FROM_SWALLOW: u32 = 2;
/// How much of the user's sideways motion a heavy pet follows.
const HEAVY_DRAG: f64 = 0.15;
const STRUGGLE_COOLDOWN: Duration = Duration::from_millis(900);
/// Between one swallow (or attempt) and the next: time to go and drink.
const SWALLOW_PAUSE_SECS: (f64, f64) = (60.0, 60.0);

/// How a cursor that fainted falls, in CSS pixels and ms: a little hop, then
/// all the way down.
const FAINT_GRAVITY: f64 = 0.0026;
const FAINT_HOP: f64 = 0.34;
/// How much of its speed is left after hitting the floor...
const FAINT_BOUNCE: f64 = 0.36;
/// ...and how slow a bounce has to be to leave it there.
const FAINT_REST: f64 = 0.14;
/// The arrow hangs below its tip: this much of it has to fit over the floor.
const ARROW_HEIGHT: f64 = 19.0;
/// Further than this from where we put it, the user has it back.
const TAKEN_BACK: f64 = 3.0;

/// A cursor just swallowed takes a few frames to get to the mouth. Until then,
/// finding it somewhere else doesn't mean that the user moved it.
const SETTLE_FRAMES: u32 = 10;

/// Set when the user clicks the pet that has the cursor: spit it out now.
static LET_GO: AtomicBool = AtomicBool::new(false);

/// What the pet is doing to the cursor, as announced to the UI.
#[derive(Debug, Clone, Copy, Serialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum Mischief {
    /// Something is being thrown at the cursor: `windup` ms taking aim, then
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
    /// Something is on its way: shove when it arrives.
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

        if !may_play(mood, focus::user_is_away()) {
            if matches!(
                self.action,
                Action::Inhale { .. } | Action::Swallowed { .. }
            ) {
                self.announce(Mischief::Release);
            }
            self.action = Action::Waiting;
            // With the user just away, it's still as full as it was.
            if !is_mischievous(mood) {
                self.swallows = 0;
            }
            LET_GO.store(false, Ordering::SeqCst);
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
            // A full-screen app came up meanwhile: it misses.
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

        // Takes aim: the shove comes when what it threw arrives.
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
        Action::Incoming {
            hits_at: Instant::now() + Duration::from_millis(WINDUP_MS + flight),
        }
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
            self.window.state::<Store>().record(Event::Swallow);
            let _ = self.window.emit(STATS_CHANGED, ());
            let heavy = self.swallows >= HEAVY_FROM_SWALLOW;
            put_cursor(&self.window, mouth);
            self.announce(Mischief::Swallow {
                heavy,
                count: self.swallows,
            });
            return Action::Swallowed {
                belly: mouth,
                heavy,
                frames_left: CARRY_FRAMES,
            };
        }

        if frames >= INHALE_MAX_FRAMES {
            self.announce(Mischief::Release); // The user won this round.
            return self.pause(mood);
        }

        put_cursor(
            &self.window,
            LogicalPosition::new(
                cursor.x + (mouth.x - cursor.x) * INHALE_PULL,
                cursor.y + (mouth.y - cursor.y) * INHALE_PULL,
            ),
        );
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
            if is_user_moving(frames_left, dx.hypot(dy)) {
                focus::user_seen();
            }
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

            put_cursor(&self.window, belly);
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
            put_cursor(
                &self.window,
                LogicalPosition::new(cursor.x + dx, cursor.y + dy),
            );
        }
    }

    fn announce(&self, mischief: Mischief) {
        let _ = self.window.emit(MISCHIEF, mischief);
    }
}

/// The user clicked the pet while it has the cursor: it spits it out right
/// away and leaves it alone for a minute, so they can go and drink.
#[tauri::command]
pub fn let_go() {
    focus::user_seen();
    LET_GO.store(true, Ordering::SeqCst);
}

/// A pet's hobby hit the cursor (lightning, a tongue, a spell...): push it
/// by (dx, dy) CSS pixels over a few frames. Skipped while the user is busy
/// with a full-screen app, or away.
#[tauri::command]
pub fn push_cursor(window: WebviewWindow, dx: f64, dy: f64) {
    if focus::user_is_busy() || focus::user_is_away() {
        return;
    }
    let (dx, dy) = (dx.clamp(-200.0, 200.0), dy.clamp(-200.0, 200.0));
    thread::spawn(move || {
        let step = 1.0 / f64::from(PUSH_FRAMES);
        for _ in 0..PUSH_FRAMES {
            if let Ok(cursor) = hit_test::local_cursor(&window) {
                put_cursor(
                    &window,
                    LogicalPosition::new(cursor.x + dx * step, cursor.y + dy * step),
                );
            }
            thread::sleep(FRAME);
        }
    });
}

/// A cursor on its way to the floor.
#[derive(Debug, Clone, Copy)]
struct Faint {
    x: f64,
    y: f64,
    vx: f64,
    vy: f64,
    floor: f64,
}

impl Faint {
    /// Moves it `ms` further. Returns whether there's more to fall.
    fn fall(&mut self, ms: f64) -> bool {
        self.vy += FAINT_GRAVITY * ms;
        self.x += self.vx * ms;
        self.y += self.vy * ms;
        if self.y < self.floor {
            return true;
        }
        self.y = self.floor;
        self.vx *= 0.4;
        self.vy *= -FAINT_BOUNCE;
        self.vy < -FAINT_REST
    }
}

/// The pet's will was too much for the cursor: it faints, and falls to
/// `floor` (CSS pixels) sliding `vx` px per ms to the side. The user is always
/// stronger: moving the mouse picks it up at once. Skipped while they're away,
/// busy with a full-screen app or holding a button, or what they're dragging would
/// be dropped somewhere else.
#[tauri::command]
pub fn drop_cursor(window: WebviewWindow, floor: f64, vx: f64) {
    if focus::user_is_busy() || focus::user_is_away() || focus::mouse_held() {
        return;
    }
    thread::spawn(move || {
        let Ok(start) = hit_test::local_cursor(&window) else {
            return;
        };
        let mut cursor = Faint {
            x: start.x,
            y: start.y,
            vx: vx.clamp(-0.3, 0.3),
            vy: -FAINT_HOP,
            floor: floor - ARROW_HEIGHT,
        };
        // Already down there (or on a screen below this floor).
        if start.y >= cursor.floor {
            return;
        }
        let right = hit_test::overlay_size(&window).map_or(f64::MAX, |size| size.width - 2.0);
        let mut last = Instant::now();
        let mut put = start;
        let mut falling = true;
        while falling {
            thread::sleep(FRAME);
            let moved =
                hit_test::local_cursor(&window).is_ok_and(|now| distance(now, put) > TAKEN_BACK);
            if moved || focus::mouse_held() {
                return;
            }
            let ms = last.elapsed().as_secs_f64() * 1000.0;
            last = Instant::now();
            falling = cursor.fall(ms.min(40.0));
            cursor.x = cursor.x.clamp(2.0, right);
            put = LogicalPosition::new(cursor.x, cursor.y);
            put_cursor(&window, put);
        }
    });
}

/// Moves the cursor. Every move goes through here, so that none of them passes
/// for the user's.
fn put_cursor(window: &WebviewWindow, position: LogicalPosition<f64>) {
    focus::moving_cursor();
    let _ = window.set_cursor_position(position);
}

fn is_mischievous(mood: Mood) -> bool {
    matches!(mood, Mood::Mischievous | Mood::Hungry)
}

/// Whether the pet may touch the cursor at all: never with nobody there.
fn may_play(mood: Mood, away: bool) -> bool {
    is_mischievous(mood) && !away
}

/// Whether a swallowed cursor found `moved` CSS pixels away from the mouth is
/// the user's doing.
fn is_user_moving(frames_left: u32, moved: f64) -> bool {
    frames_left + SETTLE_FRAMES <= CARRY_FRAMES && moved > TAKEN_BACK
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
    fn no_mischief_with_nobody_at_the_computer() {
        for mood in [Mood::Mischievous, Mood::Hungry] {
            assert!(may_play(mood, false));
            assert!(!may_play(mood, true));
        }
        assert!(!may_play(Mood::Pouting, false));
    }

    #[test]
    fn pulling_a_swallowed_cursor_shows_somebody_is_there() {
        assert!(is_user_moving(CARRY_FRAMES / 2, 20.0));
        assert!(!is_user_moving(CARRY_FRAMES / 2, 0.6), "only rounding");
        assert!(!is_user_moving(CARRY_FRAMES, 9.0), "still on its way in");
    }

    #[test]
    fn throws_take_longer_to_reach_a_far_cursor_but_never_too_long() {
        assert_eq!(flight_ms(0.0), 450);
        assert!(flight_ms(600.0) > flight_ms(300.0));
        assert_eq!(flight_ms(5000.0), 900);
    }

    #[test]
    fn a_fainted_cursor_hops_falls_and_stays_on_the_floor() {
        let mut cursor = Faint {
            x: 500.0,
            y: 200.0,
            vx: 0.1,
            vy: -FAINT_HOP,
            floor: 1000.0,
        };
        let mut highest = cursor.y;
        let mut touched = 0;
        let mut ms = 0.0;
        while cursor.fall(16.0) {
            highest = highest.min(cursor.y);
            touched += u32::from(cursor.y == cursor.floor);
            ms += 16.0;
            assert!(cursor.y <= cursor.floor);
            assert!(ms < 3000.0, "it has to end");
        }
        assert!(highest < 200.0 && highest > 150.0);
        assert!(touched >= 2, "it bounces");
        assert_eq!(cursor.y, 1000.0);
        assert!(cursor.x > 500.0 && cursor.x < 700.0);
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
