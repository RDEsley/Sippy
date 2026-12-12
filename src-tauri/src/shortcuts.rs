//! Global hotkeys, available even while the pet holds the mouse.

use tauri::AppHandle;
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

use crate::hydration;

/// Panic button: instantly calms the pet and releases the mouse.
const PANIC_SHORTCUT: &str = "ctrl+alt+shift+w";
pub const PANIC_SHORTCUT_LABEL: &str = "Ctrl+Alt+Shift+W";

pub fn register(app: &AppHandle) -> tauri::Result<()> {
    app.global_shortcut()
        .on_shortcut(PANIC_SHORTCUT, |app, _shortcut, event| {
            if event.state() == ShortcutState::Pressed {
                hydration::snooze(app);
            }
        })
        .map_err(|error| tauri::Error::Anyhow(error.into()))
}
