//! Placement of the transparent overlay window the pet lives in.

use tauri::WebviewWindow;

/// Label of the overlay window, as declared in `tauri.conf.json`.
pub const MAIN_WINDOW: &str = "main";

/// Stretches the overlay over the primary monitor's work area, i.e. the
/// whole screen minus the taskbar, so the pet can stand on top of it.
pub fn fit_to_work_area(window: &WebviewWindow) -> tauri::Result<()> {
    if let Some(monitor) = window.primary_monitor()? {
        let area = monitor.work_area();
        window.set_position(area.position)?;
        window.set_size(area.size)?;
    }
    Ok(())
}
