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

use serde::{Deserialize, Serialize};
use tauri::{LogicalPosition, LogicalSize, Manager, State, WebviewWindow};

/// How often the cursor is checked against the pet's hitbox (~60 Hz).
const POLL_INTERVAL: Duration = Duration::from_millis(16);

/// A rectangle in CSS pixels, relative to the overlay window.
#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
pub struct Rect {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

impl Rect {
    fn contains(&self, point: LogicalPosition<f64>) -> bool {
        point.x >= self.x
            && point.x <= self.x + self.width
            && point.y >= self.y
            && point.y <= self.y + self.height
    }
}

/// Where the pet is, as last reported by the UI.
#[derive(Default)]
pub struct PetBounds {
    /// The area that should receive mouse input (`None`: none of it).
    hitbox: Mutex<Option<Rect>>,
    /// The pet's mouth: where the cursor ends up when the pet sucks it in.
    mouth: Mutex<Option<LogicalPosition<f64>>>,
}

/// Called by the UI whenever the pet moves.
#[tauri::command]
pub fn update_pet_bounds(
    state: State<'_, PetBounds>,
    hitbox: Option<Rect>,
    mouth: Option<LogicalPosition<f64>>,
) {
    *state.hitbox.lock().unwrap() = hitbox;
    *state.mouth.lock().unwrap() = mouth;
}

/// The cursor position relative to the overlay, in CSS pixels.
#[tauri::command]
pub fn cursor_position(window: WebviewWindow) -> Result<LogicalPosition<f64>, String> {
    local_cursor(&window).map_err(|error| error.to_string())
}

/// The pet's mouth, relative to the overlay, in CSS pixels.
pub fn pet_mouth(window: &WebviewWindow) -> Option<LogicalPosition<f64>> {
    *window.state::<PetBounds>().mouth.lock().unwrap()
}

/// The overlay's size in CSS pixels.
pub fn overlay_size(window: &WebviewWindow) -> tauri::Result<LogicalSize<f64>> {
    Ok(window.inner_size()?.to_logical(window.scale_factor()?))
}

/// Converts the cursor from physical screen pixels to CSS pixels
/// relative to the overlay, the coordinate space the UI works in.
pub fn local_cursor(window: &WebviewWindow) -> tauri::Result<LogicalPosition<f64>> {
    let cursor = window.cursor_position()?;
    let origin = window.inner_position()?;
    let scale = window.scale_factor()?;
    Ok(LogicalPosition::new(
        (cursor.x - f64::from(origin.x)) / scale,
        (cursor.y - f64::from(origin.y)) / scale,
    ))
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
    let Some(hitbox) = *window.state::<PetBounds>().hitbox.lock().unwrap() else {
        return Ok(false);
    };
    Ok(hitbox.contains(local_cursor(window)?))
}
