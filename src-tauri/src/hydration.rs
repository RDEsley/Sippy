//! Runs the escalation state machine in real time and keeps the UI in sync.

use std::sync::Mutex;
use std::thread;
use std::time::{Duration, Instant};

use tauri::{AppHandle, Emitter, Manager, State};

use crate::escalation::{Escalation, Mood, Schedule};
use crate::focus;
use crate::settings::{STATS_CHANGED, Store};

/// Sent with the new [`Mood`] whenever it changes.
pub const MOOD_CHANGED: &str = "mood:changed";
/// Sent when the user confirms they drank water.
pub const HYDRATION_CONFIRMED: &str = "hydration:confirmed";
/// Sent when the user calms the pet with the panic hotkey.
pub const SNOOZED: &str = "hydration:snoozed";

const TICK: Duration = Duration::from_secs(1);

pub struct Hydration {
    escalation: Mutex<Escalation>,
}

impl Hydration {
    pub fn new(schedule: Schedule) -> Self {
        Self {
            escalation: Mutex::new(Escalation::new(schedule, Instant::now())),
        }
    }

    pub fn mood(&self) -> Mood {
        self.escalation.lock().unwrap().mood()
    }
}

/// Starts the thread that advances the state machine.
pub fn spawn(app: AppHandle) {
    thread::spawn(move || {
        loop {
            thread::sleep(TICK);
            let now = Instant::now();
            let busy = focus::user_is_busy();
            let state = app.state::<Hydration>();
            let changed = {
                let mut escalation = state.escalation.lock().unwrap();
                if busy {
                    escalation.hold(now);
                    None
                } else {
                    escalation.tick(now)
                }
            };
            if let Some(mood) = changed {
                let _ = app.emit(MOOD_CHANGED, mood);
            }
        }
    });
}

/// The user drank water: record it, celebrate and restart the timer.
pub fn confirm(app: &AppHandle) {
    app.state::<Store>().record_drink();
    reset(app);
    let _ = app.emit(HYDRATION_CONFIRMED, ());
    let _ = app.emit(STATS_CHANGED, ());
}

/// Panic button: calm the pet and release the mouse without counting a drink.
pub fn snooze(app: &AppHandle) {
    if app.state::<Hydration>().mood() != Mood::Calm {
        reset(app);
        let _ = app.emit(SNOOZED, ());
    }
}

/// Starts a reminder right away (tray menu, handy for demos).
pub fn remind_now(app: &AppHandle) {
    let mood = app
        .state::<Hydration>()
        .escalation
        .lock()
        .unwrap()
        .remind_now(Instant::now());
    if let Some(mood) = mood {
        let _ = app.emit(MOOD_CHANGED, mood);
    }
}

/// Applies a new schedule from the settings.
pub fn reschedule(app: &AppHandle, schedule: Schedule) {
    let changed = app
        .state::<Hydration>()
        .escalation
        .lock()
        .unwrap()
        .reschedule(schedule, Instant::now());
    if let Some(mood) = changed {
        let _ = app.emit(MOOD_CHANGED, mood);
    }
}

fn reset(app: &AppHandle) {
    app.state::<Hydration>()
        .escalation
        .lock()
        .unwrap()
        .reset(Instant::now());
    let _ = app.emit(MOOD_CHANGED, Mood::Calm);
}

#[tauri::command]
pub fn confirm_drink(app: AppHandle) {
    confirm(&app);
}

#[tauri::command]
pub fn current_mood(state: State<'_, Hydration>) -> Mood {
    state.mood()
}

#[tauri::command]
pub fn remind_me_now(app: AppHandle) {
    remind_now(&app);
}
