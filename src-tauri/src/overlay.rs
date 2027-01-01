//! Placement of the transparent overlay window the pet lives in.
//!
//! The overlay spans the work areas of every monitor (the screens minus
//! their taskbars), so the pet can wander from one monitor to the next.
//! The UI gets the list of work areas to know where the floor is.

use std::thread;
use std::time::{Duration, Instant};

use tauri::{Emitter, Monitor, PhysicalPosition, PhysicalSize, WebviewWindow};

use crate::hit_test::Rect;

/// Label of the overlay window, as declared in `tauri.conf.json`.
pub const MAIN_WINDOW: &str = "main";

/// Sent when monitors are plugged in, removed or rearranged.
pub const SCREENS_CHANGED: &str = "screens:changed";

const WATCH_INTERVAL: Duration = Duration::from_secs(3);
/// How many times to put the overlay back in place for the same monitors.
const MAX_REFITS: u32 = 5;

/// The bounding box of all work areas (left, top, right, bottom), if there's any monitor.
fn desktop(window: &WebviewWindow) -> tauri::Result<Option<(i32, i32, i32, i32)>> {
    Ok(window
        .available_monitors()?
        .iter()
        .map(|monitor| {
            let area = monitor.work_area();
            (
                area.position.x,
                area.position.y,
                area.position.x + area.size.width as i32,
                area.position.y + area.size.height as i32,
            )
        })
        .reduce(|a, b| (a.0.min(b.0), a.1.min(b.1), a.2.max(b.2), a.3.max(b.3))))
}

/// Whether the overlay covers the desktop. While Windows is still starting
/// up, a move or resize can get lost and leave the pet off the screen.
fn fits_desktop(window: &WebviewWindow) -> bool {
    let (Ok(Some((left, top, right, bottom))), Ok(at), Ok(size)) = (
        desktop(window),
        window.inner_position(),
        window.inner_size(),
    ) else {
        return true; // Can't tell: leave it alone.
    };
    (at.x, at.y) == (left, top)
        && (size.width as i32, size.height as i32) == (right - left, bottom - top)
}

/// Stretches the overlay over the bounding box of all work areas.
pub fn fit_to_desktop(window: &WebviewWindow) -> tauri::Result<()> {
    let Some((left, top, right, bottom)) = desktop(window)? else {
        return Ok(());
    };

    window.set_position(PhysicalPosition::new(left, top))?;
    window.set_size(PhysicalSize::new(
        (right - left) as u32,
        (bottom - top) as u32,
    ))?;
    crate::hit_test::forget_geometry();
    Ok(())
}

/// The work area of each monitor, in CSS pixels relative to the overlay.
#[tauri::command]
pub fn screen_layout(window: WebviewWindow) -> Result<Vec<Rect>, String> {
    work_areas(&window).map_err(|error| error.to_string())
}

fn work_areas(window: &WebviewWindow) -> tauri::Result<Vec<Rect>> {
    let origin = window.inner_position()?;
    let scale = window.scale_factor()?;
    Ok(window
        .available_monitors()?
        .iter()
        .map(|monitor| {
            let area = monitor.work_area();
            Rect {
                x: f64::from(area.position.x - origin.x) / scale,
                y: f64::from(area.position.y - origin.y) / scale,
                width: f64::from(area.size.width) / scale,
                height: f64::from(area.size.height) / scale,
            }
        })
        .collect())
}

/// Re-fits the overlay whenever the monitor setup changes, or it lost its place.
pub fn watch_monitors(window: WebviewWindow) {
    thread::spawn(move || {
        let mut last = signature(&window);
        let mut retries = 0;
        loop {
            thread::sleep(WATCH_INTERVAL);
            let current = signature(&window);
            if current != last {
                retries = 0;
            }
            // Some setups never match exactly: a few tries, not one every time.
            let lost = retries < MAX_REFITS && !fits_desktop(&window);
            if current != last || lost {
                retries += u32::from(lost);
                if fit_to_desktop(&window).is_ok() {
                    last = current;
                    let _ = window.emit(SCREENS_CHANGED, ());
                }
            }
        }
    });
}

/// A cheap fingerprint of the monitor layout.
fn signature(window: &WebviewWindow) -> Vec<(i32, i32, u32, u32, u64)> {
    window
        .available_monitors()
        .unwrap_or_default()
        .iter()
        .map(|monitor: &Monitor| {
            let area = monitor.work_area();
            (
                area.position.x,
                area.position.y,
                area.size.width,
                area.size.height,
                monitor.scale_factor().to_bits(),
            )
        })
        .collect()
}

/// How often the window in front is looked at.
const FRONT_CHECK: Duration = Duration::from_millis(350);
/// How long at most before the overlay is put back on top anyway.
const TOP_AGAIN: Duration = Duration::from_secs(2);

/// Keeps the overlay above the other windows. "Always on top" isn't enough:
/// any other window of that kind that gets used afterwards goes over it, and
/// the overlay never becomes active to claim its place back, so the pet would
/// stay behind until Windows reshuffled everything (say, from the task view).
#[cfg(windows)]
pub fn keep_on_top(window: &WebviewWindow) {
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::WindowsAndMessaging::{
        GetForegroundWindow, HWND_TOPMOST, IsWindow, IsWindowVisible, SWP_ASYNCWINDOWPOS,
        SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOOWNERZORDER, SWP_NOSIZE, SetWindowPos,
    };

    let Ok(handle) = window.hwnd() else {
        return;
    };
    let raw = handle.0 as isize;
    thread::spawn(move || {
        let hwnd = HWND(raw as _);
        let mut front = 0;
        let mut raised = Instant::now();
        loop {
            thread::sleep(FRONT_CHECK);
            // Safety: these only read window state, and a handle that went
            // stale just makes them fail.
            if !unsafe { IsWindow(Some(hwnd)) }.as_bool() {
                break; // The app is shutting down.
            }
            if !unsafe { IsWindowVisible(hwnd) }.as_bool() {
                front = 0; // Hidden: raise it as soon as it's back.
                continue;
            }
            let now = unsafe { GetForegroundWindow() }.0 as isize;
            if now == front && raised.elapsed() < TOP_AGAIN {
                continue;
            }
            front = now;
            raised = Instant::now();
            // Safety: only its place in the stack changes: it doesn't move,
            // resize or take the focus.
            let _ = unsafe {
                SetWindowPos(
                    hwnd,
                    Some(HWND_TOPMOST),
                    0,
                    0,
                    0,
                    0,
                    SWP_NOMOVE
                        | SWP_NOSIZE
                        | SWP_NOACTIVATE
                        | SWP_NOOWNERZORDER
                        | SWP_ASYNCWINDOWPOS,
                )
            };
        }
    });
}

#[cfg(not(windows))]
pub fn keep_on_top(_window: &WebviewWindow) {}

/// Keeps the overlay from ever becoming the foreground window, even when the
/// pet is clicked or dragged, and out of Alt+Tab, where it looked like a second
/// Sippy. Windows treats a foreground window that covers a whole monitor as a
/// full-screen app and turns on Do Not Disturb, so an activatable overlay would
/// switch Focus Assist on and off by itself.
///
/// Setting the style once isn't enough: the window library writes its own over
/// it whenever the overlay is shown, hidden or made click-through. So every
/// change of style is corrected on its way in.
#[cfg(windows)]
pub fn never_activate(window: &WebviewWindow) {
    use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, WPARAM};
    use windows::Win32::UI::Shell::{DefSubclassProc, SetWindowSubclass};
    use windows::Win32::UI::WindowsAndMessaging::{
        GWL_EXSTYLE, GetWindowLongPtrW, STYLESTRUCT, SetWindowLongPtrW, WM_STYLECHANGING,
    };

    unsafe extern "system" fn keep_style(
        hwnd: HWND,
        message: u32,
        which: WPARAM,
        change: LPARAM,
        _id: usize,
        _data: usize,
    ) -> LRESULT {
        // Safety: with this message, Windows passes a live STYLESTRUCT that is
        // meant to be changed.
        unsafe {
            if message == WM_STYLECHANGING && which.0 as i32 == GWL_EXSTYLE.0 {
                let styles = &mut *(change.0 as *mut STYLESTRUCT);
                styles.styleNew = background_style(styles.styleNew);
            }
            DefSubclassProc(hwnd, message, which, change)
        }
    }

    let overlay = window.clone();
    // A window can only be subclassed from the thread it belongs to.
    let _ = window.run_on_main_thread(move || {
        let Ok(handle) = overlay.hwnd() else {
            return;
        };
        let hwnd = HWND(handle.0 as _);
        // Safety: the handle belongs to a live window of this thread, and
        // `keep_style` lives as long as the app.
        unsafe {
            let _ = SetWindowSubclass(hwnd, Some(keep_style), 1, 0);
            // Goes through `keep_style`, which adds what's missing.
            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, GetWindowLongPtrW(hwnd, GWL_EXSTYLE));
        }
    });
}

/// An extended window style, made one of a window that is never activated and
/// that the taskbar and Alt+Tab leave out.
#[cfg(windows)]
fn background_style(style: u32) -> u32 {
    use windows::Win32::UI::WindowsAndMessaging::{
        WS_EX_APPWINDOW, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW,
    };

    (style | WS_EX_NOACTIVATE.0 | WS_EX_TOOLWINDOW.0) & !WS_EX_APPWINDOW.0
}

#[cfg(not(windows))]
pub fn never_activate(_window: &WebviewWindow) {}

#[cfg(all(test, windows))]
mod tests {
    use super::*;

    #[test]
    fn the_overlay_stays_out_of_alt_tab_whatever_the_library_sets() {
        // What the window library was seen leaving behind: an app window,
        // click-through and always on top.
        let fixed = background_style(0x000C_0138);
        assert_eq!(fixed & 0x0004_0000, 0, "no longer an app window");
        assert_eq!(
            fixed & 0x0800_0080,
            0x0800_0080,
            "never activated, and a tool"
        );
        assert_eq!(fixed & 0x28, 0x28, "still click-through and on top");
        assert_eq!(background_style(fixed), fixed);
    }
}
