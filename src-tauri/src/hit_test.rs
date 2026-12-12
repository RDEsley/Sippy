//! Per-region click-through for the overlay window.
//!
//! An OS window is either click-through or not as a whole. To let clicks
//! pass through the empty, transparent parts of the overlay while the pet
//! itself stays interactive, the UI reports the pet's bounding box and a
//! background thread watches the cursor: the window only accepts mouse
//! input while the cursor is inside that box.

use std::sync::Mutex;
use std::thread;
use std::time::Duration;

use serde::Deserialize;
use tauri::{Manager, State, WebviewWindow};

/// How often the cursor is checked against the pet's hitbox (~60 Hz).
const POLL_INTERVAL: Duration = Duration::from_millis(16);

/// A rectangle in CSS pixels, relative to the overlay window.
#[derive(Debug, Clone, Copy, Deserialize)]
pub struct Rect {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

impl Rect {
    fn contains(&self, x: f64, y: f64) -> bool {
        x >= self.x && x <= self.x + self.width && y >= self.y && y <= self.y + self.height
    }
}

/// The area of the overlay that should currently receive mouse input.
#[derive(Default)]
pub struct HitTestState {
    hitbox: Mutex<Option<Rect>>,
}

/// Called by the UI whenever the pet moves. `None` makes the whole
/// overlay click-through.
#[tauri::command]
pub fn update_hitbox(state: State<'_, HitTestState>, rect: Option<Rect>) {
    *state.hitbox.lock().unwrap() = rect;
}

/// Starts the thread that toggles click-through as the cursor moves.
pub fn spawn(window: WebviewWindow) {
    thread::spawn(move || {
        // `None` until the first update, so the initial state is always applied.
        let mut interactive: Option<bool> = None;

        loop {
            let over_pet = cursor_over_hitbox(&window).unwrap_or(false);

            if interactive != Some(over_pet) {
                if window.set_ignore_cursor_events(!over_pet).is_err() {
                    break; // The window is gone: the app is shutting down.
                }
                interactive = Some(over_pet);
            }

            thread::sleep(POLL_INTERVAL);
        }
    });
}

fn cursor_over_hitbox(window: &WebviewWindow) -> tauri::Result<bool> {
    let Some(hitbox) = *window.state::<HitTestState>().hitbox.lock().unwrap() else {
        return Ok(false);
    };

    // The cursor is reported in physical screen pixels; the hitbox is in
    // CSS pixels relative to the window, so convert before comparing.
    let cursor = window.cursor_position()?;
    let origin = window.inner_position()?;
    let scale = window.scale_factor()?;

    let x = (cursor.x - f64::from(origin.x)) / scale;
    let y = (cursor.y - f64::from(origin.y)) / scale;

    Ok(hitbox.contains(x, y))
}
