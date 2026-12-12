//! Global hotkeys, available even while the pet has the mouse.

use tauri::AppHandle;
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

use crate::hydration;

/// Panic button: instantly calms the pet and releases the mouse.
const PANIC_SHORTCUT: &str = "ctrl+alt+shift+w";
pub const PANIC_SHORTCUT_LABEL: &str = "Ctrl+Alt+Shift+W";

/// Confirms a drink without touching the mouse.
const DRINK_SHORTCUT: &str = "ctrl+alt+shift+d";
pub const DRINK_SHORTCUT_LABEL: &str = "Ctrl+Alt+Shift+D";

pub fn register(app: &AppHandle) -> tauri::Result<()> {
    let shortcuts = app.global_shortcut();
    shortcuts
        .on_shortcut(PANIC_SHORTCUT, |app, _shortcut, event| {
            if event.state() == ShortcutState::Pressed {
                hydration::snooze(app);
            }
        })
        .and_then(|()| {
            shortcuts.on_shortcut(DRINK_SHORTCUT, |app, _shortcut, event| {
                if event.state() == ShortcutState::Pressed {
                    hydration::confirm(app);
                }
            })
        })
        .map_err(|error| tauri::Error::Anyhow(error.into()))
}
