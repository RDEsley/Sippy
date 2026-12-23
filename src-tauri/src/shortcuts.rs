//! Global hotkeys, available even while the pet has the mouse.

use std::sync::Mutex;

use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};

use crate::hydration;
use crate::settings::{SETTINGS_CHANGED, Store};

/// Panic button: instantly calms the pet and releases the mouse.
const PANIC_SHORTCUT: &str = "ctrl+alt+shift+w";
pub const PANIC_SHORTCUT_LABEL: &str = "Ctrl+Alt+Shift+W";

/// Confirms a drink without touching the mouse, unless the user picked another.
pub const DEFAULT_DRINK_SHORTCUT: &str = "ctrl+alt+shift+d";

/// The drink shortcut currently registered.
static DRINK: Mutex<Option<Shortcut>> = Mutex::new(None);

/// Another app may already use one of them: the pet still works without it.
pub fn register(app: &AppHandle) {
    let panic = app
        .global_shortcut()
        .on_shortcut(PANIC_SHORTCUT, |app, _shortcut, event| {
            if event.state() == ShortcutState::Pressed {
                hydration::snooze(app);
            }
        });
    if let Err(error) = panic {
        eprintln!("Could not set the panic shortcut: {error}");
    }
    let wanted = saved_drink(app).unwrap_or_else(|| DEFAULT_DRINK_SHORTCUT.to_string());
    if set_drink(app, &wanted).is_err() {
        // Taken by another app: fall back to the default.
        let _ = set_drink(app, DEFAULT_DRINK_SHORTCUT);
    }
}

/// "ctrl+alt+shift+d" as people write it: "Ctrl+Alt+Shift+D".
pub fn label(shortcut: &str) -> String {
    shortcut
        .split('+')
        .map(|part| {
            let part = part.trim();
            let part = part.strip_prefix("Key").unwrap_or(part);
            let part = part.strip_prefix("Digit").unwrap_or(part);
            let mut chars = part.chars();
            chars.next().map_or_else(String::new, |first| {
                first.to_uppercase().collect::<String>() + chars.as_str()
            })
        })
        .collect::<Vec<_>>()
        .join("+")
}

/// Registers the drink shortcut, replacing the previous one. Nothing
/// changes when the new one can't be parsed or is taken.
pub fn set_drink(app: &AppHandle, wanted: &str) -> Result<(), String> {
    let shortcut: Shortcut = wanted
        .parse()
        .map_err(|error| format!("{wanted:?} is not a shortcut: {error}"))?;
    if PANIC_SHORTCUT.parse::<Shortcut>().ok() == Some(shortcut) {
        return Err("That one is the panic button".into());
    }
    let mut current = DRINK.lock().unwrap();
    if *current == Some(shortcut) {
        return Ok(());
    }
    let shortcuts = app.global_shortcut();
    shortcuts
        .on_shortcut(shortcut, |app, _shortcut, event| {
            if event.state() == ShortcutState::Pressed {
                let _ = hydration::confirm(app);
            }
        })
        .map_err(|error| error.to_string())?;
    if let Some(previous) = current.replace(shortcut) {
        let _ = shortcuts.unregister(previous);
    }
    drop(current);
    crate::tray::sync_language(app);
    Ok(())
}

/// The settings window picked a new drink shortcut: registers it and, if
/// that worked, saves it.
#[tauri::command]
pub fn set_drink_shortcut(
    app: AppHandle,
    store: State<'_, Store>,
    shortcut: String,
) -> Result<(), String> {
    set_drink(&app, &shortcut)?;
    let mut settings = store.settings();
    settings.drink_shortcut = shortcut;
    store.set_settings(settings.clone());
    crate::tray::sync_language(&app);
    let _ = app.emit(SETTINGS_CHANGED, settings);
    Ok(())
}

/// The drink shortcut as shown in the tray menu.
pub fn drink_label(app: &AppHandle) -> String {
    label(&saved_drink(app).unwrap_or_else(|| DEFAULT_DRINK_SHORTCUT.to_string()))
}

/// The drink shortcut from the settings, if there is one.
fn saved_drink(app: &AppHandle) -> Option<String> {
    app.try_state::<Store>()
        .map(|store| store.settings().drink_shortcut)
        .filter(|shortcut| !shortcut.is_empty())
}
