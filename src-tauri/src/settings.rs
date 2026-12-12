//! User settings and drink history, persisted as JSON in the app's config
//! folder, and the commands the settings window uses to read and change them.

use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, State};

use crate::escalation::{Mood, Schedule};
use crate::hydration;

/// Sent with the new [`Settings`] after they change.
pub const SETTINGS_CHANGED: &str = "settings:changed";
/// Sent after a drink is recorded, so stats can refresh.
pub const STATS_CHANGED: &str = "stats:changed";

/// How many entries each history keeps (a few months' worth).
const HISTORY_LIMIT: usize = 2000;
/// Two activity samples further apart than this start a new session.
const SESSION_GAP_MS: u64 = 3 * 60 * 1000;

/// Something worth counting on the dashboard.
#[derive(Debug, Clone, Copy)]
pub enum Event {
    Drink,
    Reminder,
    Swallow,
    Snooze,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Settings {
    /// Which pet lives on the desktop (an id from the UI's character list).
    pub character: String,
    /// Size multiplier for the pet.
    pub scale: f64,
    pub reminder_minutes: u32,
    pub escalation_minutes: u32,
    /// The most disruptive mood the pet may reach.
    pub max_mood: Mood,
    /// Glasses per day.
    pub daily_goal: u32,
    pub start_with_windows: bool,
    pub speech_bubbles: bool,
    /// Hide the pet and pause reminders during full-screen games and apps.
    pub hide_in_full_screen: bool,
    /// No reminders between these times (minutes since midnight).
    pub quiet_hours: bool,
    pub quiet_start: u32,
    pub quiet_end: u32,
    /// Size of one glass, for the litres shown on the dashboard.
    pub glass_ml: u32,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            character: "droplet".into(),
            scale: 1.0,
            reminder_minutes: 45,
            escalation_minutes: 3,
            max_mood: Mood::Hungry,
            daily_goal: 8,
            start_with_windows: true,
            speech_bubbles: true,
            hide_in_full_screen: true,
            quiet_hours: false,
            quiet_start: 22 * 60,
            quiet_end: 8 * 60,
            glass_ml: 250,
        }
    }
}

impl Settings {
    /// The reminder schedule, unless overridden by `PDSW_INTERVAL_SECS` /
    /// `PDSW_STEP_SECS` (handy for development and demos).
    pub fn schedule(&self) -> Schedule {
        let env_secs = |name: &str| {
            std::env::var(name)
                .ok()
                .and_then(|value| value.parse().ok())
                .map(Duration::from_secs)
        };
        Schedule {
            interval: env_secs("PDSW_INTERVAL_SECS").unwrap_or(Duration::from_secs(
                u64::from(self.reminder_minutes.max(1)) * 60,
            )),
            escalation_step: env_secs("PDSW_STEP_SECS").unwrap_or(Duration::from_secs(
                u64::from(self.escalation_minutes.max(1)) * 60,
            )),
            max_mood: self.max_mood.max(Mood::Reminding),
        }
    }
}

/// Everything that is saved to disk.
#[derive(Debug, Default, Serialize, Deserialize)]
#[serde(default)]
struct SavedData {
    settings: Settings,
    #[serde(flatten)]
    history: History,
}

/// When things happened, in milliseconds since the Unix epoch. Grouping
/// them into days happens in the UI, which knows the local time zone.
#[derive(Debug, Default, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct History {
    pub drinks: Vec<u64>,
    pub reminders: Vec<u64>,
    pub swallows: Vec<u64>,
    pub snoozes: Vec<u64>,
    /// Periods the computer was on with the pet running: [start, end].
    pub sessions: Vec<[u64; 2]>,
}

pub struct Store {
    path: Option<PathBuf>,
    data: Mutex<SavedData>,
    /// True when there was no saved data yet: this is the first launch.
    pub first_run: bool,
}

impl Store {
    pub fn load(app: &AppHandle) -> Self {
        let path = app
            .path()
            .app_config_dir()
            .ok()
            .map(|dir| dir.join("data.json"));
        let saved = path
            .as_ref()
            .and_then(|path| fs::read_to_string(path).ok())
            .and_then(|json| serde_json::from_str::<SavedData>(&json).ok());
        Self {
            first_run: saved.is_none(),
            data: Mutex::new(saved.unwrap_or_default()),
            path,
        }
    }

    pub fn settings(&self) -> Settings {
        self.data.lock().unwrap().settings.clone()
    }

    pub fn record(&self, event: Event) {
        let mut data = self.data.lock().unwrap();
        let history = &mut data.history;
        let list = match event {
            Event::Drink => &mut history.drinks,
            Event::Reminder => &mut history.reminders,
            Event::Swallow => &mut history.swallows,
            Event::Snooze => &mut history.snoozes,
        };
        list.push(now_ms());
        trim(list);
        drop(data);
        self.save();
    }

    /// Notes that the computer is in use right now, extending the current
    /// session or starting a new one after a gap (sleep, shutdown).
    pub fn record_activity(&self) {
        let now = now_ms();
        let mut data = self.data.lock().unwrap();
        let sessions = &mut data.history.sessions;
        match sessions.last_mut() {
            Some(last) if now.saturating_sub(last[1]) < SESSION_GAP_MS => last[1] = now,
            _ => sessions.push([now, now]),
        }
        trim(sessions);
        drop(data);
        self.save();
    }
    fn save(&self) {
        let Some(path) = &self.path else { return };
        let json = serde_json::to_string_pretty(&*self.data.lock().unwrap());
        if let (Some(dir), Ok(json)) = (path.parent(), json) {
            let _ = fs::create_dir_all(dir);
            let _ = fs::write(path, json);
        }
    }
}

/// Applies settings that live outside the UI: schedule and autostart.
pub fn apply(app: &AppHandle, settings: &Settings) {
    hydration::reschedule(app, settings.schedule());

    // Autostart only makes sense for an installed build: in development it
    // would register the debug executable.
    if !cfg!(debug_assertions) {
        use tauri_plugin_autostart::ManagerExt;
        let autolaunch = app.autolaunch();
        let result = if settings.start_with_windows {
            autolaunch.enable()
        } else {
            autolaunch.disable()
        };
        if let Err(error) = result {
            eprintln!("Could not update autostart: {error}");
        }
    }
}

#[tauri::command]
pub fn get_settings(store: State<'_, Store>) -> Settings {
    store.settings()
}

#[tauri::command]
pub fn save_settings(app: AppHandle, store: State<'_, Store>, settings: Settings) {
    store.data.lock().unwrap().settings = settings.clone();
    store.save();
    apply(&app, &settings);
    let _ = app.emit(SETTINGS_CHANGED, settings);
}

#[tauri::command]
pub fn get_history(store: State<'_, Store>) -> History {
    store.data.lock().unwrap().history.clone()
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |elapsed| elapsed.as_millis() as u64)
}

fn trim<T>(list: &mut Vec<T>) {
    let excess = list.len().saturating_sub(HISTORY_LIMIT);
    list.drain(..excess);
}
