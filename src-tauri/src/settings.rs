//! User settings and drink history, persisted as JSON in the app's config
//! folder, and the commands the settings window uses to read and change them.

use std::collections::HashMap;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, State};

use crate::chests::Dice;
use crate::escalation::{Mood, Schedule};
use crate::hydration::{self, Pause};
use crate::passives::{self, Glass};
use crate::wallet::{DROPS_PER_GLASS, Wallet};

/// Sent with the new [`Settings`] after they change.
pub const SETTINGS_CHANGED: &str = "settings:changed";
/// Sent after a drink is recorded, so stats can refresh.
pub const STATS_CHANGED: &str = "stats:changed";

/// How many entries each history keeps: years of heavy use. Levels, trophies
/// and lifetime totals are worked out from it, so trimming it too early would
/// take progress away.
pub(crate) const HISTORY_LIMIT: usize = 20_000;
/// How many changes of plan are kept: far more than anyone makes.
const PLANS_LIMIT: usize = 2_000;
/// How often a second copy of the save is made, for the day the main one is damaged.
const BACK_UP_EVERY: Duration = Duration::from_secs(60 * 60);
/// A glass can be taken back this long after it was logged.
pub const UNDO_WITHIN_MS: u64 = 10 * 60 * 1000;
/// The last minute of a day, counted from midnight.
const LAST_MINUTE: u32 = 24 * 60 - 1;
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
    /// Capes, wings and backpacks. Empty in saves from before this slot.
    pub back: String,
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
    /// Masters sit on their throne. Off: on the cushion, as before level 99.
    pub throne: bool,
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
    /// Very rarely, the pet uses its ultimate without asking first. Off for
    /// everyone until they turn it on (it replaced an older switch that was on).
    #[serde(default)]
    pub surprise_ultimate: bool,
    /// Each thing the pet talks about has a bubble color of its own; off,
    /// every bubble is white.
    pub bubble_colors: bool,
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
    /// A pet that no longer exists hands over to the default one. So does one
    /// that isn't out yet, except for testers.
    pub fn replace_retired_pet(&mut self) {
        use crate::wallet::{is_pet, is_upcoming};
        let trying = self.tester_mode && is_upcoming(&self.character);
        if !is_pet(&self.character) && !trying {
            self.character = Self::default().character;
        }
    }

    /// Every value within what the app can work with, whatever was asked for
    /// (a slip while typing, a file edited by hand).
    pub fn within_limits(mut self) -> Self {
        self.scale = self.scale.clamp(0.6, 1.6);
        self.reminder_minutes = self.reminder_minutes.clamp(1, LAST_MINUTE);
        self.escalation_minutes = self.escalation_minutes.clamp(1, 60);
        self.daily_goal = self.daily_goal.clamp(1, 500);
        self.sound_volume = self.sound_volume.min(100);
        self.message_seconds = self.message_seconds.clamp(1, 60);
        self.postpone_minutes = self.postpone_minutes.clamp(1, 240);
        self.quiet_start = self.quiet_start.min(LAST_MINUTE);
        self.quiet_end = self.quiet_end.min(LAST_MINUTE);
        self.glass_ml = self.glass_ml.clamp(25, 1000);
        self.goal_ml = self.goal_ml.clamp(250, 12_000);
        self.hobbies = self.hobbies.min(2);
        self.profile.weight_kg = self.profile.weight_kg.min(300);
        for reminder in &mut self.reminders {
            reminder.minutes = match reminder.kind.as_str() {
                "daily" => reminder.minutes.min(LAST_MINUTE),
                _ => reminder.minutes.clamp(1, LAST_MINUTE),
            };
        }
        self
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
            throne: true,
            hide_in_full_screen: true,
            show_in_full_screen: false,
            quiet_hours: false,
            quiet_start: 22 * 60,
            quiet_end: 8 * 60,
            glass_ml: 250,
            curious: true,
            hobbies: 1,
            surprise_ultimate: false,
            bubble_colors: true,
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
            escalation_step: env_secs("PDSW_STEP_SECS").unwrap_or(
                Duration::from_secs(u64::from(self.escalation_minutes.max(1)) * 60)
                    .mul_f64(passives::patience(&self.character)),
            ),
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
    /// When a timed pause ends (ms since the Unix epoch). It may be over.
    #[serde(rename = "pausedUntil")]
    pub paused_until: Option<u64>,
    /// The last time a water reminder was postponed, and until when.
    pub postponed: Option<[u64; 2]>,
    #[serde(flatten)]
    pub history: History,
    /// Drops and the pets bought or unlocked with them.
    pub wallet: Wallet,
}

impl SavedData {
    /// When the postponed reminder comes back, unless a glass or another
    /// snooze came after it (here or on another computer).
    fn postponed_until(&self) -> Option<u64> {
        let [at, until] = self.postponed?;
        let history = &self.history;
        let answered = history.drinks.last().max(history.snoozes.last());
        (answered <= Some(&at)).then_some(until)
    }

    /// Replaces the settings, noting the plan if it changed.
    pub fn change_settings(&mut self, settings: Settings, now: u64) {
        self.note_plan(now); // A save without plans: what was true until now.
        self.settings = settings;
        self.note_plan(now);
    }

    /// Makes the last of the plans the one in the settings. `now` is when it
    /// started to apply.
    pub fn note_plan(&mut self, now: u64) {
        let goal = u64::from(self.settings.daily_goal);
        let glass = u64::from(self.settings.glass_ml);
        let plans = &mut self.history.plans;
        // The first one is for everything before it, too.
        match plans.first_mut() {
            Some(first) => first[0] = 0,
            None => plans.push([0, goal, glass]),
        }
        let last = plans[plans.len() - 1];
        if last[1..] == [goal, glass] {
            return;
        }
        // No water since the last change (trying out values, say): that plan
        // was never used, so this one takes its place.
        let used = self.history.drinks.last().is_some_and(|&at| at >= last[0]);
        if !used {
            plans.pop();
        }
        match plans.last() {
            None => plans.push([0, goal, glass]),
            Some(last) if last[1..] == [goal, glass] => {}
            Some(last) => plans.push([now.max(last[0] + 1), goal, glass]),
        }
        trim_plans(plans);
    }
}

/// Drops the oldest plans past the limit, except the one from the start.
pub(crate) fn trim_plans(plans: &mut Vec<[u64; 3]>) {
    let excess = plans.len().saturating_sub(PLANS_LIMIT);
    plans.drain(1..=excess);
}

/// When things happened, in milliseconds since the Unix epoch. Grouping
/// them into days happens in the UI, which knows the local time zone.
#[derive(Debug, Default, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct History {
    pub drinks: Vec<u64>,
    /// Glasses taken back: kept so a cloud copy can't bring them back.
    pub undone: Vec<u64>,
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
    /// The daily goal and the glass size over time: [since, goal in glasses,
    /// glass in ml], oldest first. Once loaded it's never empty, the first one
    /// is since 0 and the last one is what the settings say now.
    pub plans: Vec<[u64; 3]>,
}

pub struct Store {
    path: Option<PathBuf>,
    data: Mutex<SavedData>,
    /// Held while writing: saves come from several threads and share a file.
    /// Remembers when the backup copy was last refreshed.
    writing: Mutex<Option<Instant>>,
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
        let (found, damaged) = path.as_deref().map_or((None, false), read_save);
        let first_run = found.is_none() && !damaged;
        let mut data = found.unwrap_or_default();
        data.settings = data.settings.within_limits();
        data.settings.replace_retired_pet();
        // The first run of a version with drops: keep the user's pets and progress.
        let opening = !data.wallet.started || !data.wallet.mochi_checked;
        let SavedData {
            settings,
            history,
            wallet,
            ..
        } = &mut data;
        wallet.open(settings, history);
        wallet.keep_mochi(!first_run);
        data.note_plan(now_ms());
        let store = Self {
            first_run,
            data: Mutex::new(data),
            writing: Mutex::new(None),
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
        self.data
            .lock()
            .unwrap()
            .change_settings(settings, now_ms());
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
        // Never twice the same moment: it's what tells two glasses apart.
        let now = match (now_ms(), list.last()) {
            (now, Some(&last)) if last >= now && last - now < 1000 => last + 1,
            (now, _) => now,
        };
        let before_today = list.iter().filter(|&&at| at >= day_start_ms(now)).count();
        list.push(now);
        trim(list);
        let answered_after_ms = answered_after(history, now);
        // Glasses pay drops up to the daily goal: past it, water is still
        // logged and celebrated, but drinking more doesn't earn more.
        if matches!(event, Event::Drink) {
            let glass = Glass {
                hour: crate::focus::local_minutes() / 60,
                before_today,
                daily_goal: data.settings.daily_goal.max(1) as usize,
                answered_after_ms,
                luck: Dice::new().roll(),
            };
            let paid = if pays_drops(before_today, data.settings.daily_goal) {
                DROPS_PER_GLASS + passives::glass_bonus(&data.settings.character, glass)
            } else {
                0
            };
            data.wallet.pay_glass(now, paid);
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
            let earned = passives::time_earned(&character, spent);
            *data.history.pet_time.entry(character).or_default() += earned;
        }
        drop(data);
        self.save();
    }

    /// Takes back the last glass, if it was logged by mistake just now, along
    /// with the drops it paid. Returns whether there was one to take back.
    pub fn undo_drink(&self) -> bool {
        let now = now_ms();
        let mut data = self.data.lock().unwrap();
        let recent = |at: &u64| now.saturating_sub(*at) <= UNDO_WITHIN_MS;
        let Some(at) = data.history.drinks.last().copied().filter(recent) else {
            return false;
        };
        data.history.drinks.pop();
        data.history.undone.push(at);
        trim(&mut data.history.undone);
        let start = day_start_ms(at);
        let before = data.history.drinks.iter().filter(|&&d| d >= start).count();
        // Only for a glass from before the ledger.
        let unlisted = if pays_drops(before, data.settings.daily_goal) {
            DROPS_PER_GLASS
        } else {
            0
        };
        data.wallet.undo_glass(at, unlisted);
        drop(data);
        self.save();
        true
    }

    /// The pause that was on when the app last closed, if it isn't over.
    pub fn pause(&self) -> Option<Pause> {
        let data = self.data.lock().unwrap();
        Pause::saved(data.paused, data.paused_until, now_ms())
    }

    /// When the postponed reminder comes back, if there's one.
    pub fn postponed_until(&self) -> Option<u64> {
        self.data.lock().unwrap().postponed_until()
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
        crate::sync::merge(&mut data, cloud, take_settings, now_ms());
        let changed = data.settings != before;
        drop(data);
        self.save();
        changed
    }

    pub fn set_pause(&self, pause: Option<Pause>) {
        let mut data = self.data.lock().unwrap();
        data.paused = pause == Some(Pause::Indefinite);
        data.paused_until = match pause {
            Some(Pause::Until(until)) => Some(until),
            _ => None,
        };
        drop(data);
        self.save();
    }

    /// The reminder was just postponed (and recorded as a snooze).
    pub fn set_postponed(&self, until: u64) {
        let mut data = self.data.lock().unwrap();
        data.postponed = data.history.snoozes.last().map(|&at| [at, until]);
        drop(data);
        self.save();
    }

    /// Writes everything to disk. One save at a time, each with the newest data.
    fn save(&self) {
        let Some(path) = &self.path else { return };
        let mut backed_up = self.writing.lock().unwrap();
        let json = serde_json::to_string(&*self.data.lock().unwrap());
        let written = json.map_err(std::io::Error::from).and_then(|json| {
            write_whole(path, &json)?;
            if backed_up.is_none_or(|at| at.elapsed() >= BACK_UP_EVERY) {
                write_whole(&path.with_extension("json.bak"), &json)?;
                *backed_up = Some(Instant::now());
            }
            Ok(())
        });
        if let Err(error) = written {
            eprintln!("Could not save: {error}");
        }
    }
}

fn parse(json: &str) -> Option<SavedData> {
    serde_json::from_str(json).ok()
}

/// The save at `path`, or its backup when it's missing or damaged. Also tells
/// whether there was a damaged one: it's kept aside, never just overwritten,
/// so the progress in it can still be recovered by hand.
fn read_save(path: &Path) -> (Option<SavedData>, bool) {
    let bytes = fs::read(path).ok();
    let saved = bytes
        .as_deref()
        .and_then(|bytes| std::str::from_utf8(bytes).ok())
        .and_then(parse);
    if saved.is_some() {
        return (saved, false);
    }
    let damaged = bytes.is_some();
    if damaged {
        let _ = fs::copy(path, path.with_extension("json.unreadable"));
    }
    let backup = fs::read_to_string(path.with_extension("json.bak")).ok();
    (backup.as_deref().and_then(parse), damaged)
}

/// Writes a temporary file, makes sure it reached the disk and swaps it in, so
/// a crash or a power cut can never leave a half-written file.
pub(crate) fn write_whole(path: &Path, text: &str) -> std::io::Result<()> {
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir)?;
    }
    let mut temp = path.as_os_str().to_owned();
    temp.push(".tmp");
    let mut file = fs::File::create(&temp)?;
    file.write_all(text.as_bytes())?;
    file.sync_all()?;
    drop(file);
    fs::rename(&temp, path)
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
    let mut settings = settings.within_limits();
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
        data.change_settings(settings.clone(), now_ms());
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

/// How long the glass just logged took to answer the last reminder, if none
/// was logged since that reminder.
fn answered_after(history: &History, now: u64) -> Option<u64> {
    let reminder = *history.reminders.last()?;
    let previous = history.drinks.iter().rev().nth(1).copied().unwrap_or(0);
    (previous < reminder).then(|| now.saturating_sub(reminder))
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
    fn a_glass_answers_only_the_reminder_right_before_it() {
        let mut history = History {
            reminders: vec![100],
            drinks: vec![50, 160],
            ..History::default()
        };
        assert_eq!(answered_after(&history, 160), Some(60));
        history.drinks.push(200);
        assert_eq!(answered_after(&history, 200), None);
        assert_eq!(answered_after(&History::default(), 5), None);
    }

    #[test]
    fn saves_from_before_the_chests_still_load() {
        let json = r#"{"wallet":{"drops":7,"earned":9,"items":["heroscarf"],"started":true}}"#;
        let data: SavedData = serde_json::from_str(json).unwrap();
        assert_eq!(data.wallet.drops, 7);
        assert!(data.wallet.bag.waiting().is_empty());
        assert_eq!(data.settings.accessories.back, "");
        let again: SavedData =
            serde_json::from_str(&serde_json::to_string(&data).unwrap()).unwrap();
        assert_eq!(again.wallet, data.wallet);
    }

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
        assert!(
            data.settings.bubble_colors,
            "old saves get the colored bubbles"
        );
        assert!(data.history.hurts.is_empty() && data.history.comforts.is_empty());
        // Someone who turned every topic off keeps it that way.
        let json = r#"{"settings":{"topics":[]}}"#;
        let data: SavedData = serde_json::from_str(json).unwrap();
        assert!(data.settings.topics.is_empty());
    }

    #[test]
    fn a_postponed_reminder_is_over_once_answered() {
        let json = r#"{"drinks":[10],"snoozes":[20],"postponed":[20,90],"pausedUntil":70}"#;
        let mut data: SavedData = serde_json::from_str(json).unwrap();
        assert_eq!(data.paused_until, Some(70));
        assert_eq!(data.postponed_until(), Some(90));
        // It's all still there after saving and loading.
        let again: SavedData =
            serde_json::from_str(&serde_json::to_string(&data).unwrap()).unwrap();
        assert_eq!(again.postponed_until(), Some(90));
        assert_eq!(again.paused_until, Some(70));

        data.history.drinks.push(30);
        assert_eq!(data.postponed_until(), None, "drank since");
        data.history.drinks.pop();
        data.history.snoozes.push(40);
        assert_eq!(data.postponed_until(), None, "the panic button since");

        // A save from before any of this.
        let old: SavedData = serde_json::from_str(r#"{"paused":true,"drinks":[1]}"#).unwrap();
        assert!(old.paused);
        assert_eq!((old.paused_until, old.postponed_until()), (None, None));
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
    fn a_pet_that_isnt_out_yet_stays_only_with_testers() {
        let mut settings = Settings {
            character: "zombie".into(),
            tester_mode: true,
            ..Settings::default()
        };
        settings.replace_retired_pet();
        assert_eq!(settings.character, "zombie");
        settings.tester_mode = false;
        settings.replace_retired_pet();
        assert_eq!(settings.character, Settings::default().character);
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
            writing: Mutex::new(None),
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

    fn store_at(path: PathBuf) -> Store {
        Store {
            path: Some(path),
            data: Mutex::new(SavedData::default()),
            writing: Mutex::new(None),
            first_run: false,
        }
    }

    fn test_dir(name: &str) -> PathBuf {
        std::env::temp_dir().join(format!("sippy-{name}-{}", std::process::id()))
    }

    #[test]
    fn saves_from_many_threads_never_clash() {
        let dir = test_dir("threads");
        let store = store_at(dir.join("data.json"));
        std::thread::scope(|scope| {
            for _ in 0..8 {
                scope.spawn(|| (0..10).for_each(|_| store.record(Event::Pet)));
            }
        });
        let (saved, damaged) = read_save(&dir.join("data.json"));
        assert!(!damaged);
        assert_eq!(saved.unwrap().history.pets.len(), 80);
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn a_damaged_save_comes_back_from_its_backup() {
        let dir = test_dir("damaged");
        let path = dir.join("data.json");
        let store = store_at(path.clone());
        store.record(Event::Drink);
        // What a power cut can leave behind: not even text.
        fs::write(&path, [0u8, 255, 0, 255]).unwrap();

        let (saved, damaged) = read_save(&path);
        assert!(damaged);
        assert_eq!(saved.unwrap().history.drinks.len(), 1);
        assert!(path.with_extension("json.unreadable").exists());
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn a_glass_logged_by_mistake_can_be_taken_back_with_its_drops() {
        let dir = test_dir("undo");
        let store = store_at(dir.join("data.json"));
        assert!(!store.undo_drink(), "nothing to take back");
        store.record(Event::Drink);
        assert!(store.undo_drink());
        let data = store.snapshot();
        assert!(data.history.drinks.is_empty());
        assert_eq!((data.wallet.drops, data.wallet.earned), (0, 0));

        // An old glass stays.
        store.data.lock().unwrap().history.drinks = vec![now_ms() - UNDO_WITHIN_MS - 1000];
        assert!(!store.undo_drink());
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn every_glass_undone_takes_back_what_it_paid() {
        let dir = test_dir("undo-many");
        let store = store_at(dir.join("data.json"));
        store.data.lock().unwrap().settings.daily_goal = 3;
        let now = now_ms();
        {
            let data = &mut *store.data.lock().unwrap();
            data.wallet.credit(100);
            // Bonuses of different sizes, and one past the goal.
            for (at, paid) in [(now - 4, 5), (now - 3, 15), (now - 2, 8), (now - 1, 0)] {
                data.history.drinks.push(at);
                data.wallet.pay_glass(at, paid);
            }
        }
        for left in [128, 120, 105, 100] {
            assert!(store.undo_drink());
            let wallet = store.snapshot().wallet;
            assert_eq!((wallet.drops, wallet.earned), (left, left));
        }
        assert!(store.snapshot().wallet.ledger.earned.is_empty());
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn a_glass_from_before_the_ledger_is_undone_with_its_bonus() {
        let dir = test_dir("undo-old");
        let store = store_at(dir.join("data.json"));
        {
            let data = &mut *store.data.lock().unwrap();
            data.history.drinks.push(now_ms());
            data.wallet.credit(50);
            data.wallet.last_glass = 12;
        }
        store.record(Event::Drink);
        assert!(store.undo_drink() && store.undo_drink());
        assert_eq!(store.snapshot().wallet.drops, 38);
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn two_glasses_never_share_a_moment() {
        let dir = test_dir("moments");
        let store = store_at(dir.join("data.json"));
        (0..5).for_each(|_| store.record(Event::Drink));
        let data = store.snapshot();
        assert!(data.history.drinks.windows(2).all(|two| two[0] < two[1]));
        assert_eq!(data.wallet.ledger.earned.len(), 5);
        let _ = fs::remove_dir_all(dir);
    }

    fn plan(goal: u32, glass: u32) -> Settings {
        Settings {
            daily_goal: goal,
            glass_ml: glass,
            ..Settings::default()
        }
    }

    #[test]
    fn an_old_save_starts_its_plans_with_the_one_it_has() {
        let json = r#"{"settings":{"dailyGoal":6,"glassMl":300},"drinks":[1,2]}"#;
        let mut data: SavedData = serde_json::from_str(json).unwrap();
        assert!(data.history.plans.is_empty());
        data.note_plan(50);
        assert_eq!(data.history.plans, vec![[0, 6, 300]]);
        let json = serde_json::to_value(&data).unwrap();
        assert_eq!(json["plans"], serde_json::json!([[0, 6, 300]]));
    }

    #[test]
    fn a_new_plan_leaves_the_past_alone() {
        let mut data = SavedData {
            settings: plan(8, 250),
            ..SavedData::default()
        };
        // Setting up a fresh install: still just one.
        data.change_settings(plan(10, 200), 5);
        assert_eq!(data.history.plans, vec![[0, 10, 200]]);

        data.history.drinks.push(10);
        data.change_settings(plan(5, 200), 20);
        data.change_settings(plan(6, 200), 21);
        data.change_settings(plan(7, 200), 22);
        assert_eq!(data.history.plans, vec![[0, 10, 200], [22, 7, 200]]);
        // Anything else in the settings is no change of plan.
        let mut other = plan(7, 200);
        other.scale = 1.2;
        data.change_settings(other, 23);
        assert_eq!(data.history.plans.len(), 2);
        // Back to how it was before any water.
        data.change_settings(plan(10, 200), 24);
        assert_eq!(data.history.plans, vec![[0, 10, 200]]);
        // And a glass in between keeps both.
        data.change_settings(plan(5, 200), 30);
        data.history.drinks.push(31);
        data.change_settings(plan(10, 200), 40);
        assert_eq!(data.history.plans.len(), 3);
    }

    #[test]
    fn plans_are_trimmed_but_never_the_first() {
        let mut plans: Vec<[u64; 3]> = (0..3000).map(|n| [n, 8, 250]).collect();
        trim_plans(&mut plans);
        assert_eq!(plans.len(), PLANS_LIMIT);
        assert_eq!((plans[0][0], plans[PLANS_LIMIT - 1][0]), (0, 2999));
        assert_eq!(plans[1][0], 1001);
        trim_plans(&mut plans);
        assert_eq!(plans.len(), PLANS_LIMIT);
    }

    #[test]
    fn years_of_glasses_keep_counting() {
        let mut drinks: Vec<u64> = (0..15_000).collect();
        trim(&mut drinks);
        assert_eq!(drinks.len(), 15_000);
    }

    #[test]
    fn odd_settings_are_brought_within_limits() {
        let odd = Settings {
            scale: 90.0,
            daily_goal: 0,
            glass_ml: 0,
            sound_volume: 900,
            quiet_start: 9999,
            ..Settings::default()
        };
        let fixed = odd.within_limits();
        assert_eq!(fixed.scale, 1.6);
        assert_eq!((fixed.daily_goal, fixed.glass_ml), (1, 25));
        assert_eq!((fixed.sound_volume, fixed.quiet_start), (100, 1439));
        // Ordinary ones are left alone.
        let usual = Settings::default();
        assert_eq!(usual.clone().within_limits(), usual);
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
    fn the_ultimate_only_comes_as_a_surprise_if_asked_to() {
        assert!(!Settings::default().surprise_ultimate);
        let surprise = |json: &str| {
            serde_json::from_str::<Settings>(json)
                .unwrap()
                .surprise_ultimate
        };
        assert!(!surprise(r#"{"hobbies":1}"#));
        // The old switch doesn't carry over.
        assert!(!surprise(r#"{"autoSpecials":true}"#));
        assert!(surprise(r#"{"surpriseUltimate":true}"#));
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
        assert!(data.settings.throne);
        assert!(!data.settings.adaptive_interval);
        assert!(!data.settings.surprise_ultimate);
        assert!(!data.settings.show_in_full_screen);
        assert!(!data.settings.hide_in_full_screen);
        assert_eq!(data.settings.frame_rate, 60);
        assert_eq!(data.settings.reminder_minutes, 30);

        let store = Store {
            path: None,
            data: Mutex::new(data),
            writing: Mutex::new(None),
            first_run: false,
        };
        assert_eq!(store.last_drink_or_snooze(), Some(9));
    }
}
