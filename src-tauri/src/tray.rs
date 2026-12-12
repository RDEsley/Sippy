//! System tray icon: the app has no taskbar entry, so this is how the
//! user confirms a drink or quits.

use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{AppHandle, Emitter};

/// Event sent to the UI when the user confirms they drank water.
pub const HYDRATION_CONFIRMED: &str = "hydration:confirmed";

const MENU_DRANK: &str = "drank";
const MENU_QUIT: &str = "quit";

pub fn create(app: &AppHandle) -> tauri::Result<()> {
    let drank = MenuItem::with_id(app, MENU_DRANK, "I drank water 💧", true, None::<&str>)?;
    let separator = PredefinedMenuItem::separator(app)?;
    let quit = MenuItem::with_id(app, MENU_QUIT, "Quit", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&drank, &separator, &quit])?;

    let mut tray = TrayIconBuilder::with_id("main")
        .tooltip("Please Drink Some Water")
        .menu(&menu)
        .show_menu_on_left_click(true)
        .on_menu_event(|app, event| match event.id.as_ref() {
            MENU_DRANK => {
                let _ = app.emit(HYDRATION_CONFIRMED, ());
            }
            MENU_QUIT => app.exit(0),
            _ => {}
        });

    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }

    tray.build(app)?;
    Ok(())
}
