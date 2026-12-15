//! Full screen and uptime: hides the pet while a full-screen game or app is
//! in front (unless the user wants it on top of those), and samples
//! how long the computer has been in use for the dashboard.

use std::thread;
use std::time::{Duration, Instant};

use tauri::{Manager, WebviewWindow};

use crate::focus;
use crate::settings::Store;

const CHECK_INTERVAL: Duration = Duration::from_millis(750);
const ACTIVITY_INTERVAL: Duration = Duration::from_secs(60);
/// Minutes without any input stop counting as time spent together (and so
/// as XP): leaving the computer on doesn't level you up.
const IDLE_AFTER_MS: u64 = 5 * 60 * 1000;
/// How long full screen must last (or be gone) before the pet hides (or
/// comes back), so alt-tabbing or a brief pop-up never makes it blink.
const SETTLE: Duration = Duration::from_secs(2);

pub fn spawn(window: WebviewWindow) {
    thread::spawn(move || {
        let store = window.state::<Store>();
        let mut last_activity = Instant::now();
        let mut visible = true;
        let mut wanted_since = Instant::now();

        loop {
            thread::sleep(CHECK_INTERVAL);

            let hide = store.settings().hides_in_full_screen() && focus::user_is_busy();
            if hide != visible {
                wanted_since = Instant::now(); // Already in the wanted state.
            } else if wanted_since.elapsed() >= SETTLE {
                let result = if hide { window.hide() } else { window.show() };
                if result.is_err() {
                    break; // The window is gone: the app is shutting down.
                }
                visible = !hide;
            }

            if last_activity.elapsed() >= ACTIVITY_INTERVAL {
                last_activity = Instant::now();
                if focus::idle_ms() < IDLE_AFTER_MS {
                    store.record_activity();
                }
            }
        }
    });
}
