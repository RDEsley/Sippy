//! Runs the escalation state machine in real time and keeps the UI in sync.

use std::sync::Mutex;
use std::thread;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, State};

use crate::escalation::{Escalation, Mood, Schedule};
use crate::settings::{Event, STATS_CHANGED, Store};
use crate::{focus, tray};

/// Sent with the new [`Mood`] whenever it changes.
pub const MOOD_CHANGED: &str = "mood:changed";
/// Sent when the user confirms they drank water.
pub const HYDRATION_CONFIRMED: &str = "hydration:confirmed";
/// Sent when the user calms the pet with the panic hotkey.
pub const SNOOZED: &str = "hydration:snoozed";
/// Sent with the new [`Status`] when pausing or resuming.
pub const STATUS_CHANGED: &str = "status:changed";

const TICK: Duration = Duration::from_secs(1);

/// How long reminders are paused for.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Pause {
    /// Until this time, in ms since the Unix epoch.
    Until(u64),
    /// Until the user resumes them, even across restarts.
    Indefinite,
}

pub struct Hydration {
    escalation: Mutex<Escalation>,
    pause: Mutex<Option<Pause>>,
}

/// What the dashboard shows about the reminder right now.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    pub mood: Mood,
    pub paused: bool,
    /// When a timed pause ends; `None` for a pause until resumed.
    pub paused_until: Option<u64>,
    /// Why reminders are on hold, if they are.
    pub holding: Option<&'static str>,
}

impl Hydration {
    pub fn new(schedule: Schedule, paused: bool) -> Self {
        Self {
            escalation: Mutex::new(Escalation::new(schedule, Instant::now())),
            pause: Mutex::new(paused.then_some(Pause::Indefinite)),
        }
    }

    pub fn mood(&self) -> Mood {
        self.escalation.lock().unwrap().mood()
    }

    /// The current pause, dropping a timed one that ran out.
    pub fn pause(&self) -> Option<Pause> {
        let mut pause = self.pause.lock().unwrap();
        if matches!(*pause, Some(Pause::Until(until)) if until <= now_ms()) {
            *pause = None;
        }
        *pause
    }
}

/// Why reminders should wait right now, if they should.
fn hold_reason(app: &AppHandle) -> Option<&'static str> {
    if app.state::<Hydration>().pause().is_some() {
        return Some("paused");
    }
    let settings = app.state::<Store>().settings();
    if settings.quiet_hours
        && focus::in_window(
            focus::local_minutes(),
            settings.quiet_start,
            settings.quiet_end,
        )
    {
        return Some("quiet hours");
    }
    focus::user_is_busy().then_some("full screen")
}

/// Starts the thread that advances the state machine.
pub fn spawn(app: AppHandle) {
    thread::spawn(move || {
        let mut was_paused = false;
        loop {
            thread::sleep(TICK);
            let now = Instant::now();
            let hold = hold_reason(&app);
            let state = app.state::<Hydration>();

            // A pause that just ran out: let the dashboard know.
            let paused = hold == Some("paused");
            if was_paused && !paused {
                let _ = app.emit(STATUS_CHANGED, status(&app));
                tray::sync_pause(&app, false);
            }
            was_paused = paused;

            let changed = {
                let mut escalation = state.escalation.lock().unwrap();
                if hold.is_some() {
                    escalation.hold(now);
                    None
                } else {
                    escalation.tick(now)
                }
            };
            if let Some(mood) = changed {
                if mood == Mood::Reminding {
                    app.state::<Store>().record(Event::Reminder);
                    let _ = app.emit(STATS_CHANGED, ());
                }
                let _ = app.emit(MOOD_CHANGED, mood);
            }
        }
    });
}

/// The user drank water: record it, celebrate and restart the timer.
pub fn confirm(app: &AppHandle) {
    app.state::<Store>().record(Event::Drink);
    reset(app);
    let _ = app.emit(HYDRATION_CONFIRMED, ());
    let _ = app.emit(STATS_CHANGED, ());
}

/// Panic button: calm the pet and release the mouse without counting a drink.
pub fn snooze(app: &AppHandle) {
    if app.state::<Hydration>().mood() != Mood::Calm {
        app.state::<Store>().record(Event::Snooze);
        reset(app);
        let _ = app.emit(SNOOZED, ());
        let _ = app.emit(STATS_CHANGED, ());
    }
}

/// Pauses reminders: for `Some(minutes)`, or until resumed for `None`.
/// `Some(0)` resumes them. A pause until resumed survives restarts.
pub fn pause(app: &AppHandle, minutes: Option<u32>) {
    let pause = match minutes {
        Some(0) => None,
        Some(minutes) => Some(Pause::Until(now_ms() + u64::from(minutes) * 60_000)),
        None => Some(Pause::Indefinite),
    };
    *app.state::<Hydration>().pause.lock().unwrap() = pause;
    app.state::<Store>()
        .set_paused(pause == Some(Pause::Indefinite));
    reset(app);
    let _ = app.emit(STATUS_CHANGED, status(app));
    tray::sync_pause(app, pause.is_some());
}

/// Pauses until resumed, or resumes if already paused (tray menu).
pub fn toggle_pause(app: &AppHandle) {
    let paused = app.state::<Hydration>().pause().is_some();
    pause(app, if paused { Some(0) } else { None });
}

/// Starts a reminder right away (tray menu, handy for demos).
pub fn remind_now(app: &AppHandle) {
    if app.state::<Hydration>().pause().is_some() {
        pause(app, Some(0));
    }
    let mood = app
        .state::<Hydration>()
        .escalation
        .lock()
        .unwrap()
        .remind_now(Instant::now());
    if let Some(mood) = mood {
        app.state::<Store>().record(Event::Reminder);
        let _ = app.emit(STATS_CHANGED, ());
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

fn status(app: &AppHandle) -> Status {
    let hydration = app.state::<Hydration>();
    let pause = hydration.pause();
    Status {
        mood: hydration.mood(),
        paused: pause.is_some(),
        paused_until: match pause {
            Some(Pause::Until(until)) => Some(until),
            _ => None,
        },
        holding: hold_reason(app),
    }
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |elapsed| elapsed.as_millis() as u64)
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

#[tauri::command]
pub fn pause_reminders(app: AppHandle, minutes: Option<u32>) {
    pause(&app, minutes);
}

#[tauri::command]
pub fn reminder_status(app: AppHandle) -> Status {
    status(&app)
}

/// Tester mode only: jumps to any mood right away, without recording a
/// reminder or a snooze, so testing never touches the real stats.
#[tauri::command]
pub fn test_mood(app: AppHandle, mood: Mood) {
    if !app.state::<Store>().settings().tester_mode {
        return;
    }
    if app.state::<Hydration>().pause().is_some() {
        pause(&app, Some(0));
    }
    app.state::<Hydration>()
        .escalation
        .lock()
        .unwrap()
        .force(mood, Instant::now());
    let _ = app.emit(MOOD_CHANGED, mood);
    let _ = app.emit(STATUS_CHANGED, status(&app));
}
