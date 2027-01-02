//! Per-region click-through for the overlay window.
//!
//! An OS window is either click-through or not as a whole. To let clicks
//! pass through the empty, transparent parts of the overlay while the pet
//! itself stays interactive, the UI reports the pet's bounding box and a
//! background thread watches the cursor: the window only accepts mouse
//! input while the cursor is inside that box.

use std::sync::Mutex;
use std::thread;
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use tauri::{LogicalPosition, LogicalSize, Manager, PhysicalPosition, State, WebviewWindow};

/// How often the cursor is checked against the pet's hitbox (~60 Hz)...
const POLL_INTERVAL: Duration = Duration::from_millis(16);
/// ...and while it's far from the pet, or the pet is away: nobody can click
/// it from there, so there's no hurry.
const FAR_POLL_INTERVAL: Duration = Duration::from_millis(60);
/// Closer than this (CSS pixels) to the hitbox counts as near. A thrown
/// pet covers some 190 in one slow check, so it has to be more than that.
const NEAR: f64 = 320.0;
/// Where the overlay is and its scale only change with the monitors. Asking
/// the window every time is a round trip to the UI thread, so it's cached.
const GEOMETRY_TTL: Duration = Duration::from_secs(2);

static GEOMETRY: Mutex<Option<(PhysicalPosition<i32>, f64, Instant)>> = Mutex::new(None);

/// A rectangle in CSS pixels, relative to the overlay window.
#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
pub struct Rect {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

impl Rect {
    /// How far `point` is from the rectangle (0 inside).
    fn distance(&self, point: LogicalPosition<f64>) -> f64 {
        let dx = (self.x - point.x)
            .max(point.x - (self.x + self.width))
            .max(0.0);
        let dy = (self.y - point.y)
            .max(point.y - (self.y + self.height))
            .max(0.0);
        dx.hypot(dy)
    }
}

/// Where the pet is, as last reported by the UI.
#[derive(Default)]
pub struct PetBounds {
    /// The area that should receive mouse input (`None`: none of it).
    hitbox: Mutex<Option<Rect>>,
    /// The pet's mouth: where the cursor ends up when the pet sucks it in.
    mouth: Mutex<Option<LogicalPosition<f64>>>,
    /// Other things to click, away from the pet (a burger on the floor, the
    /// card in the corner).
    extras: Mutex<Vec<Rect>>,
}

impl PetBounds {
    /// How far `point` is from the closest thing to click (infinite without any).
    fn distance(&self, point: LogicalPosition<f64>) -> f64 {
        let hitbox = *self.hitbox.lock().unwrap();
        let extras = self.extras.lock().unwrap();
        hitbox
            .iter()
            .chain(extras.iter())
            .map(|area| area.distance(point))
            .fold(f64::INFINITY, f64::min)
    }
}

/// Called by the UI whenever the pet moves.
#[tauri::command]
pub fn update_pet_bounds(
    state: State<'_, PetBounds>,
    hitbox: Option<Rect>,
    mouth: Option<LogicalPosition<f64>>,
    extras: Vec<Rect>,
) {
    *state.hitbox.lock().unwrap() = hitbox;
    *state.mouth.lock().unwrap() = mouth;
    *state.extras.lock().unwrap() = extras;
}

/// The cursor position relative to the overlay, in CSS pixels.
#[tauri::command]
pub fn cursor_position(window: WebviewWindow) -> Result<LogicalPosition<f64>, String> {
    local_cursor(&window).map_err(|error| error.to_string())
}

/// The window the user is working in (where they type), relative to the
/// overlay in CSS pixels, so the pet can step out of its way. `None` when
/// there's none, or when it covers the whole desktop (the pet's own overlay,
/// a game): there's no "out of the way" from those.
#[tauri::command]
pub fn foreground_bounds(window: WebviewWindow) -> Option<Rect> {
    foreground_rect(&window).ok().flatten()
}

#[cfg(windows)]
fn foreground_rect(window: &WebviewWindow) -> tauri::Result<Option<Rect>> {
    use windows::Win32::Foundation::RECT;
    use windows::Win32::UI::WindowsAndMessaging::{GetForegroundWindow, GetWindowRect};

    // Safety: no preconditions; it only returns a handle (maybe null).
    let hwnd = unsafe { GetForegroundWindow() };
    if hwnd.is_invalid() {
        return Ok(None);
    }
    let mut rect = RECT::default();
    // Safety: `rect` is a live local the call writes into.
    if unsafe { GetWindowRect(hwnd, &mut rect) }.is_err() {
        return Ok(None);
    }
    let (origin, scale) = geometry(window)?;
    let size = overlay_size(window)?;
    let bounds = Rect {
        x: f64::from(rect.left - origin.x) / scale,
        y: f64::from(rect.top - origin.y) / scale,
        width: f64::from(rect.right - rect.left) / scale,
        height: f64::from(rect.bottom - rect.top) / scale,
    };
    let whole_desktop = bounds.width >= size.width - 2.0 && bounds.height >= size.height - 2.0;
    Ok((!whole_desktop && bounds.width > 0.0 && bounds.height > 0.0).then_some(bounds))
}

#[cfg(not(windows))]
fn foreground_rect(_window: &WebviewWindow) -> tauri::Result<Option<Rect>> {
    Ok(None)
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
    let cursor = screen_cursor(window)?;
    let (origin, scale) = geometry(window)?;
    Ok(LogicalPosition::new(
        (cursor.x - f64::from(origin.x)) / scale,
        (cursor.y - f64::from(origin.y)) / scale,
    ))
}

/// The overlay's position and scale, from the cache while it's fresh.
fn geometry(window: &WebviewWindow) -> tauri::Result<(PhysicalPosition<i32>, f64)> {
    if let Some((origin, scale, at)) = *GEOMETRY.lock().unwrap()
        && at.elapsed() < GEOMETRY_TTL
    {
        return Ok((origin, scale));
    }
    // Never hold the lock while asking the window: these calls wait for the
    // UI thread, and the UI thread takes the same lock in
    // `forget_geometry` when the overlay is resized. Holding it here froze
    // the app (Windows then shows the frozen, see-through overlay as a white
    // sheet over every screen and closes it).
    let origin = window.inner_position()?;
    let scale = window.scale_factor()?;
    *GEOMETRY.lock().unwrap() = Some((origin, scale, Instant::now()));
    Ok((origin, scale))
}

/// Call after moving or resizing the overlay.
pub fn forget_geometry() {
    *GEOMETRY.lock().unwrap() = None;
}

/// The cursor in physical screen pixels. On Windows it's read straight from
/// the system, without a round trip to the UI thread.
#[cfg(windows)]
fn screen_cursor(window: &WebviewWindow) -> tauri::Result<PhysicalPosition<f64>> {
    use windows::Win32::Foundation::POINT;
    use windows::Win32::UI::WindowsAndMessaging::GetCursorPos;

    let mut point = POINT::default();
    // Safety: `point` is a live local the call writes into.
    if unsafe { GetCursorPos(&mut point) }.is_ok() {
        return Ok(PhysicalPosition::new(
            f64::from(point.x),
            f64::from(point.y),
        ));
    }
    window.cursor_position()
}

#[cfg(not(windows))]
fn screen_cursor(window: &WebviewWindow) -> tauri::Result<PhysicalPosition<f64>> {
    window.cursor_position()
}

/// Starts the thread that toggles click-through as the cursor moves.
pub fn spawn(window: WebviewWindow) {
    thread::spawn(move || {
        // `None` until the first update, so the initial state is always applied.
        let mut interactive: Option<bool> = None;

        loop {
            let distance = distance_to_hitbox(&window).unwrap_or(f64::INFINITY);
            let over_pet = distance == 0.0;

            if interactive != Some(over_pet) {
                if window.set_ignore_cursor_events(!over_pet).is_err() {
                    break; // The window is gone: the app is shutting down.
                }
                interactive = Some(over_pet);
            }

            thread::sleep(if distance < NEAR {
                POLL_INTERVAL
            } else {
                FAR_POLL_INTERVAL
            });
        }
    });
}

/// How far the cursor is from the pet, or from anything else to click
/// (infinite while there's nothing).
fn distance_to_hitbox(window: &WebviewWindow) -> tauri::Result<f64> {
    let cursor = local_cursor(window)?;
    Ok(window.state::<PetBounds>().distance(cursor))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn both_the_pet_and_what_lies_around_can_be_clicked() {
        let square = |x| Rect {
            x,
            y: 0.0,
            width: 10.0,
            height: 10.0,
        };
        let mut bounds = PetBounds::default();
        let at = |x| LogicalPosition::new(x, 5.0);
        assert_eq!(bounds.distance(at(5.0)), f64::INFINITY);
        bounds.hitbox = Mutex::new(Some(square(0.0)));
        assert_eq!(bounds.distance(at(105.0)), 95.0);
        bounds.extras = Mutex::new(vec![square(100.0), square(300.0)]);
        assert_eq!(bounds.distance(at(5.0)), 0.0);
        assert_eq!(bounds.distance(at(105.0)), 0.0);
        assert_eq!(bounds.distance(at(305.0)), 0.0);
        // Everything in between still goes through to what's behind.
        assert_eq!(bounds.distance(at(50.0)), 40.0);
    }

    #[test]
    fn distance_to_a_rectangle() {
        let rect = Rect {
            x: 10.0,
            y: 10.0,
            width: 20.0,
            height: 20.0,
        };
        assert_eq!(rect.distance(LogicalPosition::new(15.0, 15.0)), 0.0);
        assert_eq!(rect.distance(LogicalPosition::new(30.0, 30.0)), 0.0);
        assert_eq!(rect.distance(LogicalPosition::new(33.0, 34.0)), 5.0);
        assert_eq!(rect.distance(LogicalPosition::new(0.0, 20.0)), 10.0);
    }
}
