//! Runs the escalation state machine in real time and keeps the UI in sync.

use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, Ordering};
use std::thread;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, State};

use crate::escalation::{Escalation, Mood, Schedule};
use crate::settings::{Event, STATS_CHANGED, Store};
use crate::wallet::{WALLET_CHANGED, WalletView};
use crate::{focus, tray};

/// Sent with the new [`Mood`] whenever it changes.
pub const MOOD_CHANGED: &str = "mood:changed";
/// Sent when the user confirms they drank water.
pub const HYDRATION_CONFIRMED: &str = "hydration:confirmed";
/// Sent when the user calms the pet with the panic hotkey.
pub const SNOOZED: &str = "hydration:snoozed";
/// Sent with the new [`Status`] when pausing or resuming.
pub const STATUS_CHANGED: &str = "status:changed";
/// Sent with the pet's [`Mood`] about one of the user's own reminders (a
/// stretch, meds...) left unanswered: it escalates like the water one.
pub const TASK_MOOD_CHANGED: &str = "task-mood:changed";

const TICK: Duration = Duration::from_secs(1);
/// After a restart, a reminder that was already overdue comes this soon.
const OVERDUE_GRACE: Duration = Duration::from_secs(2 * 60);
/// A drink longer ago than this (yesterday, say) doesn't count towards the
/// first reminder after the app starts.
const RESUME_WITHIN: Duration = Duration::from_secs(4 * 60 * 60);
/// A second click within a few seconds is a double click, not a second glass.
const MIN_DRINK_GAP_MS: u64 = 3_000;

/// How long reminders are paused for.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Pause {
    /// Until this time, in ms since the Unix epoch.
    Until(u64),
    /// Until the user resumes them, even across restarts.
    Indefinite,
}

impl Pause {
    /// The pause that was on when the app last closed, if it isn't over.
    pub fn saved(indefinite: bool, until: Option<u64>, now_ms: u64) -> Option<Self> {
        if indefinite {
            return Some(Self::Indefinite);
        }
        until.filter(|&until| until > now_ms).map(Self::Until)
    }
}

pub struct Hydration {
    escalation: Mutex<Escalation>,
    pause: Mutex<Option<Pause>>,
    /// How long the user's own reminder on screen has gone unanswered, while
    /// one is.
    task: Mutex<Option<Duration>>,
    /// Whether that reminder had to wait at the last tick. The mouse mischief
    /// asks on every frame, and finding out is too slow for that.
    task_held: AtomicBool,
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
    /// Why the user's own reminders are on hold, if they are.
    pub own_holding: Option<&'static str>,
    /// When the next reminder is due (ms since the Unix epoch), while calm
    /// and on duty.
    pub next_reminder_at: Option<u64>,
}

impl Hydration {
    /// `last_drink` (ms since the Unix epoch) lets the timer pick up where it
    /// was before the app restarted (an update, a reboot), and so does
    /// `postponed`, when a postponed reminder was to come back.
    pub fn new(
        schedule: Schedule,
        pause: Option<Pause>,
        last_drink: Option<u64>,
        postponed: Option<u64>,
    ) -> Self {
        let mut escalation = Escalation::new(schedule, Instant::now());
        if let Some(waited) = last_drink.and_then(|at| waited_since(at, now_ms(), schedule)) {
            escalation.resume(waited);
        }
        if let Some(wait) = postponed.and_then(|until| postponed_wait(until, now_ms())) {
            escalation.postpone_for(wait, Instant::now());
        }
        Self {
            escalation: Mutex::new(escalation),
            pause: Mutex::new(pause),
            task: Mutex::new(None),
            task_held: AtomicBool::new(false),
        }
    }

    pub fn mood(&self) -> Mood {
        self.escalation.lock().unwrap().mood()
    }

    /// How far the pet goes with the cursor: the water reminder or one of
    /// the user's own, whichever has waited longer. One of their own that is
    /// on hold leaves the mouse alone, and goes on from there afterwards.
    pub fn mischief_mood(&self) -> Mood {
        let (mood, schedule) = {
            let escalation = self.escalation.lock().unwrap();
            (escalation.mood(), escalation.schedule())
        };
        let waited = *self.task.lock().unwrap();
        // A pause counts right away, without waiting for the next tick.
        let held = self.task_held.load(Ordering::SeqCst) || self.pause().is_some();
        mood.max(task_mischief(waited, schedule, held))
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

/// How much of the interval to count as already waited when the app starts,
/// from the last drink: all of it while the timer is still running, almost
/// all of it if the reminder is overdue (it comes shortly, never the very
/// second the app opens), and none for a drink from long ago.
fn waited_since(drink_ms: u64, now_ms: u64, schedule: Schedule) -> Option<Duration> {
    let waited = Duration::from_millis(now_ms.checked_sub(drink_ms)?);
    if waited >= RESUME_WITHIN {
        return None;
    }
    Some(waited.min(schedule.interval.saturating_sub(OVERDUE_GRACE)))
}

/// How long a postponed reminder still has to wait when the app starts. One
/// that came due meanwhile, or is about to, comes shortly; one from long ago
/// is forgotten.
fn postponed_wait(until_ms: u64, now_ms: u64) -> Option<Duration> {
    if Duration::from_millis(now_ms.saturating_sub(until_ms)) >= RESUME_WITHIN {
        return None;
    }
    Some(Duration::from_millis(until_ms.saturating_sub(now_ms)).max(OVERDUE_GRACE))
}

/// Why reminders should wait right now, if they should.
fn hold_reason(app: &AppHandle) -> Option<&'static str> {
    if app.state::<Hydration>().pause().is_some() {
        return Some("paused");
    }
    if !app.state::<Store>().settings().water_reminders {
        return Some("water reminders off");
    }
    own_hold_reason(app)
}

/// Why the user's own reminders should wait: like the water one, but they
/// go on when only the water reminders are turned off.
fn own_hold_reason(app: &AppHandle) -> Option<&'static str> {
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
    // In game mode, or with the pet off the screen, reminders wait for the
    // full-screen app to end; with the pet shown on top, they carry on.
    (settings.holds_in_full_screen() && focus::user_is_busy()).then_some("full screen")
}

/// How far the pet may go today: with the daily goal reached it still
/// reminds, but stops pouting, shoving or eating the cursor.
fn mood_limit(app: &AppHandle) -> Mood {
    let store = app.state::<Store>();
    if goal_reached(store.drinks_today(), store.settings().daily_goal) {
        Mood::Reminding
    } else {
        Mood::Hungry
    }
}

fn goal_reached(drinks_today: usize, daily_goal: u32) -> bool {
    drinks_today >= daily_goal.max(1) as usize
}

/// Holds that mean "off duty": no reminders at all until they end. The rest
/// (full screen) only make a reminder wait.
fn is_off_duty(hold: Option<&str>) -> bool {
    matches!(hold, Some("paused" | "water reminders off" | "quiet hours"))
}

/// How the pet feels about one of the user's own reminders left unanswered
/// for `waited`: the same stages as the water reminder, one step apart.
fn task_mood(waited: Duration, schedule: Schedule) -> Mood {
    let step = schedule.escalation_step.max(Duration::from_secs(1));
    let mood = match waited.as_secs() / step.as_secs() {
        0 => Mood::Reminding,
        1 => Mood::Pouting,
        2 => Mood::Mischievous,
        _ => Mood::Hungry,
    };
    mood.min(schedule.max_mood)
}

/// How far the user's own reminder on screen, if any, lets the pet go with
/// the cursor: nowhere while it's on hold.
fn task_mischief(waited: Option<Duration>, schedule: Schedule, held: bool) -> Mood {
    match waited {
        Some(waited) if !held => task_mood(waited, schedule),
        _ => Mood::Calm,
    }
}

/// Advances the user's own reminder by one tick, unless it has to wait
/// (paused, quiet hours, a full-screen app, nobody at the computer, or the
/// water reminder is the one being asked).
/// Returns the new mood when it changes.
fn tick_task(app: &AppHandle) -> Option<Mood> {
    let hydration = app.state::<Hydration>();
    hydration.task.lock().unwrap().as_ref()?;
    let held = own_hold_reason(app).is_some();
    hydration.task_held.store(held, Ordering::SeqCst);
    let waits = held || focus::user_is_away() || hydration.mood() != Mood::Calm;
    let schedule = hydration.escalation.lock().unwrap().schedule();
    let mut task = hydration.task.lock().unwrap();
    let waited = task.as_mut()?;
    if waits {
        return None;
    }
    let before = task_mood(*waited, schedule);
    *waited += TICK;
    let after = task_mood(*waited, schedule);
    (after != before).then_some(after)
}

/// Starts the thread that advances the state machine.
pub fn spawn(app: AppHandle) {
    thread::spawn(move || {
        let mut was_paused = false;
        let mut was_off_duty = false;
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

            let off_duty = is_off_duty(hold);
            let starting_off_duty = off_duty && !was_off_duty;
            was_off_duty = off_duty;

            let changed = {
                let mut escalation = state.escalation.lock().unwrap();
                let mood = escalation.mood();
                if paused {
                    // The user's pause: time stands still until it ends.
                    escalation.pause(now);
                    None
                } else if starting_off_duty {
                    // The day is over (or reminders were turned off): a
                    // reminder still going on ends, and the mouse is let go.
                    escalation.reset(now);
                    (mood != Mood::Calm).then_some(Mood::Calm)
                } else if off_duty {
                    escalation.rest(now);
                    None
                } else if hold.is_some() || (mood != Mood::Calm && focus::user_is_away()) {
                    escalation.hold(now);
                    None
                } else {
                    escalation.tick_up_to(now, mood_limit(&app))
                }
            };
            if let Some(mood) = tick_task(&app) {
                let _ = app.emit(TASK_MOOD_CHANGED, mood);
            }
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
/// Returns false for a repeat within a few seconds (a double click, or mashing
/// the button): the pet still calms down, but it isn't counted twice.
pub fn confirm(app: &AppHandle) -> Drink {
    let store = app.state::<Store>();
    let glass_ml = store.settings().glass_ml.max(1);
    let today_ml = store.drinks_today() as u32 * glass_ml;
    if store
        .last_drink()
        .is_some_and(|last| is_repeat(last, now_ms()))
    {
        drank(app);
        return Drink::refused("repeat", today_ml);
    }
    store.record(Event::Drink);
    drank(app);
    let _ = app.emit(HYDRATION_CONFIRMED, ());
    let _ = app.emit(STATS_CHANGED, ());
    Drink {
        counted: true,
        reason: None,
        today_ml: today_ml + glass_ml,
    }
}

/// Takes back a glass logged by mistake: the timer goes back to where the
/// glass before it (or a snooze) had left it. Returns whether there was one.
#[tauri::command]
pub fn undo_drink(app: AppHandle) -> bool {
    let store = app.state::<Store>();
    if !store.undo_drink() {
        return false;
    }
    {
        let state = app.state::<Hydration>();
        let mut escalation = state.escalation.lock().unwrap();
        let schedule = escalation.schedule();
        let waited = store
            .last_drink_or_snooze()
            .and_then(|at| waited_since(at, now_ms(), schedule));
        escalation.drank_with(Instant::now(), schedule.interval);
        if let Some(waited) = waited {
            escalation.resume(waited);
        }
    }
    let _ = app.emit(MOOD_CHANGED, Mood::Calm);
    let _ = app.emit(STATUS_CHANGED, status(&app));
    let wallet = store.wallet(|wallet, _| WalletView::from(wallet));
    let _ = app.emit(WALLET_CHANGED, wallet);
    let _ = app.emit(STATS_CHANGED, ());
    true
}

/// What came of logging a glass.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Drink {
    pub counted: bool,
    /// Why it wasn't counted: "repeat" (the same glass twice).
    pub reason: Option<&'static str>,
    /// Water logged today, this glass included.
    pub today_ml: u32,
}

impl Drink {
    fn refused(reason: &'static str, today_ml: u32) -> Self {
        Self {
            counted: false,
            reason: Some(reason),
            today_ml,
        }
    }
}

/// Postpones the reminder: the pet calms down and asks again in `minutes`.
pub fn postpone(app: &AppHandle, minutes: u32) {
    let changed = {
        let state = app.state::<Hydration>();
        let mut escalation = state.escalation.lock().unwrap();
        let mood = escalation.mood();
        if mood != Mood::Calm {
            escalation.postpone_for(Duration::from_secs(u64::from(minutes) * 60), Instant::now());
            let store = app.state::<Store>();
            store.record(Event::Snooze);
            store.set_postponed(now_ms() + u64::from(minutes) * 60_000);
        }
        mood != Mood::Calm
    };
    if changed {
        let _ = app.emit(MOOD_CHANGED, Mood::Calm);
        let _ = app.emit(STATS_CHANGED, ());
        let _ = app.emit(STATUS_CHANGED, status(app));
    }
}

#[tauri::command]
pub fn postpone_reminder(app: AppHandle) {
    let minutes = app.state::<Store>().settings().postpone_minutes;
    postpone(&app, minutes);
}

/// A drink logged this soon after the last one is the same glass.
fn is_repeat(last_drink_ms: u64, now_ms: u64) -> bool {
    now_ms.saturating_sub(last_drink_ms) < MIN_DRINK_GAP_MS
}

/// Panic button: calm the pet and release the mouse without counting a drink.
pub fn snooze(app: &AppHandle) {
    // One of the user's own reminders starts over gently (it stays up).
    if let Some(waited) = app.state::<Hydration>().task.lock().unwrap().as_mut() {
        *waited = Duration::ZERO;
        let _ = app.emit(TASK_MOOD_CHANGED, Mood::Reminding);
    }
    if app.state::<Hydration>().mood() != Mood::Calm {
        app.state::<Store>().record(Event::Snooze);
        reset(app);
        let _ = app.emit(SNOOZED, ());
        let _ = app.emit(STATS_CHANGED, ());
    }
}

/// Pauses reminders: for `Some(minutes)`, or until resumed for `None`.
/// `Some(0)` resumes them. It survives restarts.
pub fn pause(app: &AppHandle, minutes: Option<u32>) {
    let pause = match minutes {
        Some(0) => None,
        Some(minutes) => Some(Pause::Until(now_ms() + u64::from(minutes) * 60_000)),
        None => Some(Pause::Indefinite),
    };
    *app.state::<Hydration>().pause.lock().unwrap() = pause;
    app.state::<Store>().set_pause(pause);
    // The timer isn't restarted: it stops while paused and goes on from
    // there afterwards. A reminder going on ends (the pet leaves and lets go
    // of the mouse) and comes back shortly after the pause.
    if pause.is_some() {
        let hydration = app.state::<Hydration>();
        let calmed = {
            let mut escalation = hydration.escalation.lock().unwrap();
            let mood = escalation.mood();
            if mood != Mood::Calm {
                escalation.postpone_for(OVERDUE_GRACE, Instant::now());
            }
            mood != Mood::Calm
        };
        if calmed {
            let _ = app.emit(MOOD_CHANGED, Mood::Calm);
        }
    }
    let _ = app.emit(STATUS_CHANGED, status(app));
    tray::sync_pause(app, pause.is_some());
}

/// Pauses until resumed, or resumes if already paused (tray menu).
pub fn toggle_pause(app: &AppHandle) {
    let paused = app.state::<Hydration>().pause().is_some();
    pause(app, if paused { Some(0) } else { None });
}

/// Starts a reminder right away (tray menu, handy for demos). Not with
/// water reminders turned off: then the pet is just a pet.
pub fn remind_now(app: &AppHandle) {
    if !app.state::<Store>().settings().water_reminders {
        return;
    }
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

/// A glass, from anywhere (pet, glass, button, tray, shortcut): calm, and
/// the timer to the next reminder starts over.
fn drank(app: &AppHandle) {
    let wait = next_wait(app);
    app.state::<Hydration>()
        .escalation
        .lock()
        .unwrap()
        .drank_with(Instant::now(), wait);
    let _ = app.emit(MOOD_CHANGED, Mood::Calm);
    let _ = app.emit(STATUS_CHANGED, status(app));
}

/// How long until the next reminder after a glass: the usual interval, or,
/// with the pace adjusted, what's left of the day split over the glasses
/// still to go.
fn next_wait(app: &AppHandle) -> Duration {
    let store = app.state::<Store>();
    let settings = store.settings();
    let fixed = Duration::from_secs(u64::from(settings.reminder_minutes.max(1)) * 60);
    if !settings.adaptive_interval {
        return fixed;
    }
    let quiet = settings
        .quiet_hours
        .then_some((settings.quiet_start, settings.quiet_end));
    let left = settings
        .daily_goal
        .saturating_sub(store.drinks_today() as u32);
    adaptive_wait(fixed, left, minutes_left(focus::local_minutes(), quiet))
}

/// Minutes from `now` until the user's day ends: when the quiet hours (start and
/// end, minutes since midnight) begin, even if that's tomorrow, or midnight
/// without them. Equal hours are never quiet, as in [`focus::in_window`]. 0 once
/// the day is over.
fn minutes_left(now: u32, quiet: Option<(u32, u32)>) -> u32 {
    const DAY: u32 = 24 * 60;
    match quiet {
        Some((start, end)) if start < end && now >= end => DAY - now + start,
        Some((start, end)) if start != end => start.saturating_sub(now),
        _ => DAY.saturating_sub(now),
    }
}

/// Shortest and longest wait an adjusted pace may pick.
const ADAPTIVE_MIN: Duration = Duration::from_secs(20 * 60);
const ADAPTIVE_MAX: Duration = Duration::from_secs(3 * 60 * 60);

/// Splits `minutes_left` of the day over the `glasses_left`, within sane
/// bounds. Goal reached or day over: the usual interval.
fn adaptive_wait(fixed: Duration, glasses_left: u32, minutes_left: u32) -> Duration {
    if glasses_left == 0 || minutes_left == 0 {
        return fixed;
    }
    let even = Duration::from_secs(u64::from(minutes_left / glasses_left) * 60);
    even.clamp(ADAPTIVE_MIN, ADAPTIVE_MAX)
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
    let holding = hold_reason(app);
    let due_in = hydration.escalation.lock().unwrap().due_in(Instant::now());
    Status {
        mood: hydration.mood(),
        paused: pause.is_some(),
        paused_until: match pause {
            Some(Pause::Until(until)) => Some(until),
            _ => None,
        },
        holding,
        own_holding: own_hold_reason(app),
        next_reminder_at: due_in
            .filter(|_| !is_off_duty(holding))
            .map(|due| now_ms() + due.as_millis() as u64),
    }
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |elapsed| elapsed.as_millis() as u64)
}

/// Whether the drink was counted (false for a repeat within a few seconds).
#[tauri::command]
pub fn confirm_drink(app: AppHandle) -> Drink {
    confirm(&app)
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

/// One of the user's own reminders is on screen (or answered, `false`):
/// left alone, the pet escalates over it like over the water one.
#[tauri::command]
pub fn task_reminder(app: AppHandle, showing: bool) {
    let hydration = app.state::<Hydration>();
    let mut task = hydration.task.lock().unwrap();
    match (showing, task.is_some()) {
        (true, false) => *task = Some(Duration::ZERO),
        // Shown again (the overlay started over): tell it how far things went.
        (true, true) => {
            let waited = task.unwrap_or_default();
            drop(task);
            let schedule = hydration.escalation.lock().unwrap().schedule();
            let _ = app.emit(TASK_MOOD_CHANGED, task_mood(waited, schedule));
        }
        (false, true) => {
            *task = None;
            let _ = app.emit(TASK_MOOD_CHANGED, Mood::Calm);
        }
        _ => {}
    }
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_unanswered_reminder_of_your_own_escalates_step_by_step() {
        let mut schedule = schedule(45);
        let step = schedule.escalation_step;
        assert_eq!(task_mood(Duration::ZERO, schedule), Mood::Reminding);
        assert_eq!(task_mood(step, schedule), Mood::Pouting);
        assert_eq!(task_mood(step * 2, schedule), Mood::Mischievous);
        assert_eq!(task_mood(step * 9, schedule), Mood::Hungry);
        schedule.max_mood = Mood::Pouting;
        assert_eq!(
            task_mood(step * 9, schedule),
            Mood::Pouting,
            "never past the user's limit"
        );
    }

    #[test]
    fn a_reminder_of_your_own_on_hold_leaves_the_mouse_alone() {
        let schedule = schedule(45);
        let waited = Some(schedule.escalation_step * 9);
        assert_eq!(task_mischief(waited, schedule, false), Mood::Hungry);
        assert_eq!(task_mischief(waited, schedule, true), Mood::Calm);
        assert_eq!(task_mischief(None, schedule, false), Mood::Calm);
    }

    #[test]
    fn pausing_lets_go_of_the_mouse_at_once_and_resuming_goes_on() {
        let schedule = schedule(45);
        let hydration = Hydration::new(schedule, None, None, None);
        *hydration.task.lock().unwrap() = Some(schedule.escalation_step * 9);
        assert_eq!(hydration.mischief_mood(), Mood::Hungry);

        *hydration.pause.lock().unwrap() = Some(Pause::Indefinite);
        assert_eq!(hydration.mischief_mood(), Mood::Calm);
        *hydration.pause.lock().unwrap() = None;
        assert_eq!(hydration.mischief_mood(), Mood::Hungry);

        // Quiet hours or a full-screen app, as seen by the last tick.
        hydration.task_held.store(true, Ordering::SeqCst);
        assert_eq!(hydration.mischief_mood(), Mood::Calm);
    }

    #[test]
    fn a_timed_pause_survives_a_restart_until_it_ends() {
        assert_eq!(
            Pause::saved(false, Some(5_000), 4_000),
            Some(Pause::Until(5_000))
        );
        assert_eq!(Pause::saved(false, Some(5_000), 5_000), None);
        assert_eq!(Pause::saved(false, None, 4_000), None);
        assert_eq!(Pause::saved(true, None, 4_000), Some(Pause::Indefinite));
    }

    #[test]
    fn a_postponed_reminder_survives_a_restart() {
        let now = now_ms();
        let due_in = |postponed| {
            let hydration = Hydration::new(schedule(45), None, Some(now), postponed);
            let escalation = hydration.escalation.lock().unwrap();
            escalation.due_in(Instant::now()).unwrap().as_secs_f64() / 60.0
        };
        let about = |minutes: f64, expected: f64| (minutes - expected).abs() < 0.2;
        assert!(about(due_in(None), 45.0));
        assert!(about(due_in(Some(now + 10 * MINUTE)), 10.0));
        // It came due with the app closed: shortly, not right away.
        assert!(about(due_in(Some(now - 30 * MINUTE)), 2.0));
        // Yesterday's is forgotten.
        assert!(about(due_in(Some(now - 20 * 60 * MINUTE)), 45.0));
    }

    #[test]
    fn the_pet_calms_down_once_the_goal_is_reached() {
        assert!(!goal_reached(7, 8));
        assert!(goal_reached(8, 8));
        assert!(goal_reached(9, 8));
        // A goal of zero counts as one glass.
        assert!(!goal_reached(0, 0));
    }

    #[test]
    fn an_adjusted_pace_splits_the_day_over_what_is_left() {
        let fixed = Duration::from_secs(45 * 60);
        // 4 glasses left, 4 hours left: one an hour.
        assert_eq!(adaptive_wait(fixed, 4, 240), Duration::from_secs(60 * 60));
        // Behind: never nags more than every 20 minutes.
        assert_eq!(adaptive_wait(fixed, 10, 60), ADAPTIVE_MIN);
        // Ahead: never waits more than 3 hours.
        assert_eq!(adaptive_wait(fixed, 1, 600), ADAPTIVE_MAX);
        // Goal reached, or the day is over: the usual interval.
        assert_eq!(adaptive_wait(fixed, 0, 240), fixed);
        assert_eq!(adaptive_wait(fixed, 3, 0), fixed);
    }

    #[test]
    fn the_day_ends_when_the_quiet_hours_start() {
        let at = |hour: u32| hour * 60;
        // A normal day, 9:00 to 18:00.
        let day = Some((at(18), at(9)));
        assert_eq!(minutes_left(at(10), day), at(8));
        assert_eq!(minutes_left(at(20), day), 0);
        // Quiet hours off, or equal (never quiet): until midnight.
        assert_eq!(minutes_left(at(20), None), at(4));
        assert_eq!(minutes_left(at(20), Some((at(8), at(8)))), at(4));
        // 14:00 to 2:00, before and after midnight, and once it's over.
        let late = Some((at(2), at(14)));
        assert_eq!(minutes_left(at(14), late), at(12));
        assert_eq!(minutes_left(at(23), late), at(3));
        assert_eq!(minutes_left(at(1), late), at(1));
        assert_eq!(minutes_left(at(2), late), 0);
        // Until exactly midnight.
        assert_eq!(minutes_left(at(23), Some((0, at(9)))), at(1));
    }

    #[test]
    fn a_day_past_midnight_keeps_an_adjusted_pace() {
        let fixed = Duration::from_secs(45 * 60);
        let late = Some((2 * 60, 14 * 60));
        // 23:00, 3 glasses left and 3 hours: one an hour.
        assert_eq!(
            adaptive_wait(fixed, 3, minutes_left(23 * 60, late)),
            Duration::from_secs(60 * 60)
        );
        // 1:00, with the count just back to zero: never below the shortest.
        assert_eq!(
            adaptive_wait(fixed, 8, minutes_left(60, late)),
            ADAPTIVE_MIN
        );
    }

    const MINUTE: u64 = 60_000;

    fn schedule(interval_minutes: u64) -> Schedule {
        Schedule {
            interval: Duration::from_secs(interval_minutes * 60),
            ..Schedule::default()
        }
    }

    #[test]
    fn a_restart_keeps_counting_from_the_last_drink() {
        let now = 1_000 * MINUTE;
        assert_eq!(
            waited_since(now - 10 * MINUTE, now, schedule(30)),
            Some(Duration::from_secs(10 * 60))
        );
    }

    #[test]
    fn an_overdue_reminder_comes_shortly_after_a_restart() {
        let now = 1_000 * MINUTE;
        assert_eq!(
            waited_since(now - 50 * MINUTE, now, schedule(30)),
            Some(Duration::from_secs(28 * 60))
        );
    }

    #[test]
    fn an_old_drink_starts_a_fresh_interval() {
        let now = 10_000 * MINUTE;
        assert_eq!(
            waited_since(now - 16 * 60 * MINUTE, now, schedule(30)),
            None
        );
        // A clock set back never makes the timer negative.
        assert_eq!(waited_since(now + MINUTE, now, schedule(30)), None);
    }

    #[test]
    fn a_drink_right_after_another_is_the_same_glass() {
        let now = 1_000 * MINUTE;
        assert!(is_repeat(now - 1_000, now));
        assert!(is_repeat(now - 2_000, now));
        assert!(!is_repeat(now - MINUTE, now));
        assert!(!is_repeat(now - 45 * MINUTE, now));
    }

    #[test]
    fn only_some_holds_are_off_duty() {
        assert!(is_off_duty(Some("quiet hours")));
        assert!(is_off_duty(Some("water reminders off")));
        assert!(is_off_duty(Some("paused")));
        assert!(!is_off_duty(Some("full screen")));
        assert!(!is_off_duty(None));
    }
}
