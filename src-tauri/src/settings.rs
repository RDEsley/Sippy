//! User settings and drink history, persisted as JSON in the app's config
//! folder, and the commands the settings window uses to read and change them.

use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, State};

use crate::escalation::{Mood, Schedule};
use crate::hydration;
use crate::wallet::{DROPS_PER_GLASS, Wallet};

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
    /// The user petted the pet.
    Pet,
    /// The user threw the pet across the screen.
    Throw,
    /// The pet spilled its glass of water.
    Spill,
    /// The user answered one of the pet's questions.
    Chat,
    /// The pet showed off its hobby.
    Trick,
    /// The user did something from one of their own reminders.
    Task,
    /// The pet got hurt: shaken hard, or slammed into a wall or the floor.
    Hurt,
    /// The user comforted the pet (a cuddle from its menu).
    Comfort,
}

impl Event {
    /// Events the pet itself reports from the UI.
    fn from_ui(kind: &str) -> Option<Self> {
        Some(match kind {
            "pet" => Self::Pet,
            "throw" => Self::Throw,
            "spill" => Self::Spill,
            "chat" => Self::Chat,
            "trick" => Self::Trick,
            "task" => Self::Task,
            "hurt" => Self::Hurt,
            "comfort" => Self::Comfort,
            _ => return None,
        })
    }
}

/// What the pet wears, one item per slot (empty: nothing).
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Accessories {
    pub hat: String,
    pub face: String,
    pub neck: String,
    /// Wisp's cape is off. It's on in saves from before this option.
    pub capeless: bool,
    /// Gloop wears its mask as a person. It's off in saves from before this option.
    pub masked: bool,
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
    /// Open the app window too when Windows starts it, not just the pet.
    pub open_window_at_startup: bool,
    pub speech_bubbles: bool,
    /// Most frames per second the pet is drawn at while it moves: 60
    /// (smooth) or 30 (lighter).
    pub frame_rate: u32,
    /// Volume of the pet's sound effects, 0 (off) to 100.
    pub sound_volume: u32,
    /// How long the pet's chatter stays on screen, in seconds. Questions
    /// (reminders) stay until they're answered.
    pub message_seconds: u32,
    /// How long a reminder is postponed by its "postpone" button, in minutes.
    pub postpone_minutes: u32,
    /// After each glass, spread what's left of the daily goal over what's
    /// left of the day, instead of always waiting `reminder_minutes`.
    pub adaptive_interval: bool,
    /// Little adventures: now and then the pet leaves the screen for a
    /// while, and once in a blue moon it walks on the ceiling.
    pub wanders: bool,
    /// Pets that change as they level up do: Nix grows up to nine tails.
    pub pet_growth: bool,
    /// Game mode: hold reminders during full-screen games and apps.
    /// On for new installs; saves without the choice keep it off.
    #[serde(default)]
    pub hide_in_full_screen: bool,
    /// Keep the pet on screen over full-screen games and apps. Off by
    /// default: then it steps away, and reminders wait for it.
    pub show_in_full_screen: bool,
    /// No reminders between these times (minutes since midnight).
    pub quiet_hours: bool,
    pub quiet_start: u32,
    pub quiet_end: u32,
    /// Size of one glass, for the litres shown on the dashboard.
    pub glass_ml: u32,
    /// Let the pet comment on what you're doing (never leaves the computer).
    pub curious: bool,
    /// How often the pet shows off its hobby: 0 never, 1 sometimes, 2 often.
    pub hobbies: u32,
    /// Let the pet use its special move on its own now and then (less often
    /// than its hobby), once it has learned one. On for new installs; saves
    /// from before the switch existed keep it off.
    #[serde(default)]
    pub auto_specials: bool,
    /// How much the pet bothers you between reminders: chill, normal or chaotic.
    pub personality: String,
    /// Water reminders at all. Off, the pet is just a pet.
    pub water_reminders: bool,
    /// Whether the user has set up their water plan.
    pub planned: bool,
    /// Daily goal in ml; the plan turns it into `daily_goal` drinks of `glass_ml`.
    pub goal_ml: u32,
    /// Interface language: "pt" (default) or "en".
    pub language: String,
    /// Global shortcut that confirms a drink, like "ctrl+alt+shift+d".
    pub drink_shortcut: String,
    pub accessories: Accessories,
    pub profile: Profile,
    /// The user's own reminders, besides water.
    pub reminders: Vec<CustomReminder>,
    /// Beta testing: every accessory and move unlocked, plus a test lab in the
    /// app window. Hidden; it never touches the real stats.
    pub tester_mode: bool,
    /// What the pet likes to talk about besides water (see lessons.ts).
    #[serde(default = "default_topics")]
    pub topics: Vec<String>,
    /// Lines the user asked the pet never to say again.
    pub muted_lines: Vec<String>,
}

/// Topics on for everyone: light ones and curious facts. Faith, relationships
/// and the other school subjects are opt-in.
fn default_topics() -> Vec<String> {
    ["animals", "world", "life", "inspiration", "deep", "science"]
        .map(String::from)
        .to_vec()
}

/// Something else the pet reminds you of: stretching, eye breaks, meds...
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct CustomReminder {
    pub id: String,
    pub emoji: String,
    pub text: String,
    /// `every`: every `minutes`; `daily`: once a day, `minutes` after midnight.
    pub kind: String,
    pub minutes: u32,
    pub enabled: bool,
}

impl Default for CustomReminder {
    fn default() -> Self {
        Self {
            id: String::new(),
            emoji: "⏰".into(),
            text: String::new(),
            kind: "every".into(),
            minutes: 60,
            enabled: true,
        }
    }
}

/// Who the user is, for the profile page and the pet's greetings.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Profile {
    pub name: String,
    /// An emoji picked as avatar.
    pub avatar: String,
    /// For the suggested daily goal; 0 when not given.
    pub weight_kg: u32,
}

impl Default for Profile {
    fn default() -> Self {
        Self {
            name: String::new(),
            avatar: "🧑".into(),
            weight_kg: 0,
        }
    }
}

impl Settings {
    /// A pet that no longer exists hands over to the default one.
    pub fn replace_retired_pet(&mut self) {
        if !crate::wallet::is_pet(&self.character) {
            self.character = Self::default().character;
        }
    }

    /// Whether the pet steps off the screen while something is full screen.
    pub fn hides_in_full_screen(&self) -> bool {
        !self.show_in_full_screen
    }

    /// Whether reminders wait while something is full screen: in game mode,
    /// and whenever the pet isn't there to give them.
    pub fn holds_in_full_screen(&self) -> bool {
        self.hide_in_full_screen || self.hides_in_full_screen()
    }
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            character: "droplet".into(),
            scale: 1.0,
            reminder_minutes: 45,
            escalation_minutes: 3,
            // Pouting ("Clingy"): it insists, but only touches the cursor if asked to.
            max_mood: Mood::Pouting,
            daily_goal: 8,
            start_with_windows: true,
            open_window_at_startup: false,
            speech_bubbles: true,
            frame_rate: 60,
            sound_volume: 40,
            message_seconds: 5,
            postpone_minutes: 10,
            adaptive_interval: false,
            wanders: true,
            pet_growth: true,
            hide_in_full_screen: true,
            show_in_full_screen: false,
            quiet_hours: false,
            quiet_start: 22 * 60,
            quiet_end: 8 * 60,
            glass_ml: 250,
            curious: true,
            hobbies: 1,
            auto_specials: true,
            personality: "normal".into(),
            water_reminders: true,
            planned: false,
            goal_ml: 2000,
            language: "pt".into(),
            drink_shortcut: crate::shortcuts::DEFAULT_DRINK_SHORTCUT.into(),
            accessories: Accessories::default(),
            profile: Profile::default(),
            reminders: Vec::new(),
            tester_mode: false,
            topics: default_topics(),
            muted_lines: Vec::new(),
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
#[derive(Debug, Default, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct SavedData {
    pub settings: Settings,
    /// Reminders are paused until the user resumes them.
    pub paused: bool,
    #[serde(flatten)]
    pub history: History,
    /// Drops and the pets bought or unlocked with them.
    pub wallet: Wallet,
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
    pub pets: Vec<u64>,
    pub throws: Vec<u64>,
    pub spills: Vec<u64>,
    pub chats: Vec<u64>,
    pub tricks: Vec<u64>,
    pub tasks: Vec<u64>,
    /// Times the pet got hurt (shaken hard, slammed into things): it remembers.
    pub hurts: Vec<u64>,
    /// Times the user comforted the pet.
    pub comforts: Vec<u64>,
    /// Periods the computer was on with the pet running: [start, end].
    pub sessions: Vec<[u64; 2]>,
    /// Time each pet has spent on the desktop with you, in ms, by character
    /// id: pets level up with it.
    #[serde(rename = "petTime")]
    pub pet_time: HashMap<String, u64>,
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
        let json = path.as_ref().and_then(|path| fs::read_to_string(path).ok());
        let saved = json
            .as_deref()
            .and_then(|json| serde_json::from_str::<SavedData>(json).ok());
        // A file that exists but can't be read is kept aside, never
        // overwritten: the progress in it can still be recovered by hand.
        if let (Some(path), Some(_), None) = (&path, &json, &saved) {
            let _ = fs::copy(path, path.with_extension("json.unreadable"));
        }
        let first_run = json.is_none();
        let mut data = saved.unwrap_or_default();
        data.settings.replace_retired_pet();
        // The first run of a version with drops: keep the user's pets and progress.
        let opening = !data.wallet.started;
        let SavedData {
            settings,
            history,
            wallet,
            ..
        } = &mut data;
        wallet.open(settings, history);
        let store = Self {
            first_run,
            data: Mutex::new(data),
            path,
        };
        if opening {
            store.save();
        }
        store
    }

    /// Reads the wallet, with the settings for context (tester mode...).
    pub fn wallet<R>(&self, read: impl FnOnce(&Wallet, &Settings) -> R) -> R {
        let data = self.data.lock().unwrap();
        read(&data.wallet, &data.settings)
    }

    /// Changes the wallet and saves it.
    pub fn wallet_mut<R>(&self, change: impl FnOnce(&mut Wallet, &Settings) -> R) -> R {
        let mut data = self.data.lock().unwrap();
        let SavedData {
            settings, wallet, ..
        } = &mut *data;
        let result = change(wallet, settings);
        drop(data);
        self.save();
        result
    }

    pub fn settings(&self) -> Settings {
        self.data.lock().unwrap().settings.clone()
    }

    /// Replaces the settings and saves them (without applying them).
    pub fn set_settings(&self, settings: Settings) {
        self.data.lock().unwrap().settings = settings;
        self.save();
    }

    pub fn record(&self, event: Event) {
        let mut data = self.data.lock().unwrap();
        let history = &mut data.history;
        let list = match event {
            Event::Drink => &mut history.drinks,
            Event::Reminder => &mut history.reminders,
            Event::Swallow => &mut history.swallows,
            Event::Snooze => &mut history.snoozes,
            Event::Pet => &mut history.pets,
            Event::Throw => &mut history.throws,
            Event::Spill => &mut history.spills,
            Event::Chat => &mut history.chats,
            Event::Trick => &mut history.tricks,
            Event::Task => &mut history.tasks,
            Event::Hurt => &mut history.hurts,
            Event::Comfort => &mut history.comforts,
        };
        let now = now_ms();
        let before_today = list.iter().filter(|&&at| at >= day_start_ms(now)).count();
        list.push(now);
        trim(list);
        // Glasses pay drops up to the daily goal: past it, water is still
        // logged and celebrated, but drinking more doesn't earn more.
        if matches!(event, Event::Drink) && pays_drops(before_today, data.settings.daily_goal) {
            data.wallet.credit(DROPS_PER_GLASS);
        }
        drop(data);
        self.save();
    }

    /// Notes that the computer is in use right now, extending the current
    /// session or starting a new one after a gap (sleep, shutdown).
    pub fn record_activity(&self) {
        let now = now_ms();
        let mut data = self.data.lock().unwrap();
        let character = data.settings.character.clone();
        let paused = data.paused;
        let sessions = &mut data.history.sessions;
        let mut spent = 0;
        match sessions.last_mut() {
            Some(last) if now.saturating_sub(last[1]) < SESSION_GAP_MS => {
                spent = now.saturating_sub(last[1]);
                last[1] = now;
            }
            _ => sessions.push([now, now]),
        }
        trim(sessions);
        // The pet on the desktop (not away on a break) earns the time.
        if !paused && spent > 0 {
            *data.history.pet_time.entry(character).or_default() += spent;
        }
        drop(data);
        self.save();
    }
    pub fn paused(&self) -> bool {
        self.data.lock().unwrap().paused
    }

    /// Glasses logged since local midnight.
    pub fn drinks_today(&self) -> usize {
        let start = day_start_ms(now_ms());
        let data = self.data.lock().unwrap();
        data.history
            .drinks
            .iter()
            .filter(|&&at| at >= start)
            .count()
    }

    pub fn last_drink(&self) -> Option<u64> {
        self.data.lock().unwrap().history.drinks.last().copied()
    }

    /// When the reminder timer last started over: the last drink or snooze.
    pub fn last_drink_or_snooze(&self) -> Option<u64> {
        let data = self.data.lock().unwrap();
        let history = &data.history;
        history.drinks.last().max(history.snoozes.last()).copied()
    }

    /// A copy of everything saved, for the cloud backup.
    pub fn snapshot(&self) -> SavedData {
        self.data.lock().unwrap().clone()
    }

    /// Folds a save from the cloud into this one (see [`crate::sync::merge`])
    /// and saves the result. Returns whether the settings changed.
    pub fn merge_in(&self, cloud: SavedData, take_settings: bool) -> bool {
        let mut data = self.data.lock().unwrap();
        let before = data.settings.clone();
        crate::sync::merge(&mut data, cloud, take_settings);
        let changed = data.settings != before;
        drop(data);
        self.save();
        changed
    }

    pub fn set_paused(&self, paused: bool) {
        self.data.lock().unwrap().paused = paused;
        self.save();
    }

    /// Writes a temporary file and swaps it in, so a crash or a power cut
    /// mid-save can never leave a half-written, unreadable `data.json`.
    fn save(&self) {
        let Some(path) = &self.path else { return };
        let json = serde_json::to_string_pretty(&*self.data.lock().unwrap());
        if let (Some(dir), Ok(json)) = (path.parent(), json) {
            let _ = fs::create_dir_all(dir);
            let temp = path.with_extension("json.tmp");
            if fs::write(&temp, json).is_ok() {
                let _ = fs::rename(&temp, path);
            }
        }
    }
}

/// Applies settings that live outside the UI: schedule and autostart.
pub fn apply(app: &AppHandle, settings: &Settings) {
    hydration::reschedule(app, settings.schedule());
    if let Err(error) = crate::shortcuts::set_drink(app, &settings.drink_shortcut) {
        eprintln!("Could not set the drink shortcut: {error}");
    }
    crate::tray::sync_language(app);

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

/// Saves the settings and returns them as saved: a pet the user doesn't own
/// (outside tester mode) is swapped back for the one they had.
#[tauri::command]
pub fn save_settings(app: AppHandle, store: State<'_, Store>, settings: Settings) -> Settings {
    let mut settings = settings;
    {
        let mut data = store.data.lock().unwrap();
        if !settings.tester_mode && !data.wallet.owns(&settings.character) {
            let previous = &data.settings.character;
            settings.character = if data.wallet.owns(previous) {
                previous.clone()
            } else {
                Settings::default().character
            };
        }
        data.settings = settings.clone();
    }
    store.save();
    apply(&app, &settings);
    let _ = app.emit(SETTINGS_CHANGED, settings.clone());
    settings
}

#[tauri::command]
pub fn get_history(store: State<'_, Store>) -> History {
    store.data.lock().unwrap().history.clone()
}

/// The pet reports something worth counting (petting, throws, spills...).
#[tauri::command]
pub fn record_event(app: AppHandle, store: State<'_, Store>, kind: String) {
    if let Some(event) = Event::from_ui(&kind) {
        store.record(event);
        let _ = app.emit(STATS_CHANGED, ());
    }
}

/// Whether a glass, with `before_today` glasses already logged today, still
/// earns drops: only up to the daily goal.
fn pays_drops(before_today: usize, daily_goal: u32) -> bool {
    before_today < daily_goal.max(1) as usize
}

/// Local midnight of the day `now` (ms since the Unix epoch) falls in.
fn day_start_ms(now: u64) -> u64 {
    let since_midnight = u64::from(crate::focus::local_minutes()) * 60_000 + now % 60_000;
    now.saturating_sub(since_midnight)
}

pub fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |elapsed| elapsed.as_millis() as u64)
}

pub(crate) fn trim<T>(list: &mut Vec<T>) {
    let excess = list.len().saturating_sub(HISTORY_LIMIT);
    list.drain(..excess);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn old_saves_keep_their_outfit_and_get_the_cape() {
        let json = r#"{"settings":{"accessories":{"hat":"crown","face":"","neck":""}}}"#;
        let data: SavedData = serde_json::from_str(json).unwrap();
        assert_eq!(data.settings.accessories.hat, "crown");
        assert!(!data.settings.accessories.capeless);
        assert!(!data.settings.accessories.masked);
    }

    #[test]
    fn old_saves_get_the_default_topics_and_no_feelings_yet() {
        let json = r#"{"settings":{"character":"frog"},"drinks":[1]}"#;
        let data: SavedData = serde_json::from_str(json).unwrap();
        assert_eq!(data.settings.topics, default_topics());
        assert!(data.settings.muted_lines.is_empty());
        assert!(data.history.hurts.is_empty() && data.history.comforts.is_empty());
        // Someone who turned every topic off keeps it that way.
        let json = r#"{"settings":{"topics":[]}}"#;
        let data: SavedData = serde_json::from_str(json).unwrap();
        assert!(data.settings.topics.is_empty());
    }

    #[test]
    fn a_save_with_a_retired_pet_keeps_its_progress() {
        let json = r#"{"settings":{"character":"boba","dailyGoal":6},"drinks":[1,2],"petTime":{"boba":5000}}"#;
        let mut data: SavedData = serde_json::from_str(json).unwrap();
        data.settings.replace_retired_pet();
        assert_eq!(data.settings.character, Settings::default().character);
        assert_eq!(data.settings.daily_goal, 6);
        assert_eq!(data.history.drinks.len(), 2);
        assert_eq!(data.history.pet_time["boba"], 5000);
        // A pet that still exists is left alone.
        data.settings.character = "frog".into();
        data.settings.replace_retired_pet();
        assert_eq!(data.settings.character, "frog");
    }

    #[test]
    fn old_saves_load_with_a_wallet_to_open() {
        let json = r#"{"settings":{"character":"frog"},"paused":false,"drinks":[1,2,3],"petTime":{"ghost":5000}}"#;
        let mut data: SavedData = serde_json::from_str(json).unwrap();
        assert!(!data.wallet.started);
        let SavedData {
            settings,
            history,
            wallet,
            ..
        } = &mut data;
        wallet.open(settings, history);
        assert!(wallet.owns("frog") && wallet.owns("ghost"));
        assert_eq!(wallet.drops, 3 * DROPS_PER_GLASS);
        assert_eq!(data.history.drinks.len(), 3, "the history is untouched");

        // Saved next to the history, and read back the same.
        let json = serde_json::to_string(&data).unwrap();
        let again: SavedData = serde_json::from_str(&json).unwrap();
        assert_eq!(again.wallet, data.wallet);
    }

    #[test]
    fn saving_swaps_in_a_complete_file() {
        let dir = std::env::temp_dir().join(format!("sippy-save-test-{}", std::process::id()));
        let path = dir.join("data.json");
        let store = Store {
            path: Some(path.clone()),
            data: Mutex::new(SavedData::default()),
            first_run: false,
        };
        store.record(Event::Drink);
        store.record(Event::Drink);

        let saved: SavedData = serde_json::from_str(&fs::read_to_string(&path).unwrap()).unwrap();
        assert_eq!(saved.history.drinks.len(), 2);
        assert!(
            !path.with_extension("json.tmp").exists(),
            "no temporary file left"
        );
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn glasses_past_the_daily_goal_earn_no_drops() {
        assert!(pays_drops(0, 8));
        assert!(pays_drops(7, 8));
        assert!(!pays_drops(8, 8));
        assert!(!pays_drops(20, 8));
        assert!(pays_drops(0, 0));
    }

    #[test]
    fn only_new_installs_start_with_the_ultimate_on_its_own() {
        assert!(Settings::default().auto_specials);
        let auto = |json: &str| {
            serde_json::from_str::<Settings>(json)
                .unwrap()
                .auto_specials
        };
        assert!(!auto(r#"{"hobbies":1}"#));
        assert!(!auto(r#"{"autoSpecials":false}"#));
        assert!(auto(r#"{"autoSpecials":true}"#));
    }

    #[test]
    fn new_installs_start_gentle_and_saved_choices_stay() {
        let fresh = Settings::default();
        assert_eq!(fresh.max_mood, Mood::Pouting);
        assert_eq!(fresh.personality, "normal");
        assert!(fresh.hide_in_full_screen);

        let json = r#"{"settings":{"maxMood":"hungry","hideInFullScreen":false}}"#;
        let saved: SavedData = serde_json::from_str(json).unwrap();
        assert_eq!(saved.settings.max_mood, Mood::Hungry);
        assert!(!saved.settings.hide_in_full_screen);
    }

    #[test]
    fn old_settings_keep_their_startup_choice() {
        let json = r#"{"settings":{"startWithWindows":false,"reminderMinutes":30},"drinks":[5,9],"snoozes":[7]}"#;
        let data: SavedData = serde_json::from_str(json).unwrap();
        assert!(!data.settings.start_with_windows);
        assert!(!data.settings.open_window_at_startup);
        assert_eq!(data.settings.message_seconds, 5);
        assert_eq!(data.settings.postpone_minutes, 10);
        assert!(data.settings.wanders);
        assert!(data.settings.pet_growth);
        assert!(!data.settings.adaptive_interval);
        assert!(!data.settings.auto_specials);
        assert!(!data.settings.show_in_full_screen);
        assert!(!data.settings.hide_in_full_screen);
        assert_eq!(data.settings.frame_rate, 60);
        assert_eq!(data.settings.reminder_minutes, 30);

        let store = Store {
            path: None,
            data: Mutex::new(data),
            first_run: false,
        };
        assert_eq!(store.last_drink_or_snooze(), Some(9));
    }
}
