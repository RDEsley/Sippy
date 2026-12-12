//! System tray icon: the app has no taskbar entry, so this is how the
//! user confirms a drink, triggers a reminder or quits.

use tauri::AppHandle;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::TrayIconBuilder;

use crate::hydration;
use crate::shortcuts::PANIC_SHORTCUT_LABEL;

const MENU_DRANK: &str = "drank";
const MENU_REMIND: &str = "remind";
const MENU_QUIT: &str = "quit";

pub fn create(app: &AppHandle) -> tauri::Result<()> {
    let drank = MenuItem::with_id(app, MENU_DRANK, "I drank water 💧", true, None::<&str>)?;
    let remind = MenuItem::with_id(app, MENU_REMIND, "Remind me now", true, None::<&str>)?;
    let panic_hint = MenuItem::new(
        app,
        format!("Calm down: {PANIC_SHORTCUT_LABEL}"),
        false,
        None::<&str>,
    )?;
    let separator = PredefinedMenuItem::separator(app)?;
    let quit = MenuItem::with_id(app, MENU_QUIT, "Quit", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&drank, &remind, &panic_hint, &separator, &quit])?;

    let mut tray = TrayIconBuilder::with_id("main")
        .tooltip("Please Drink Some Water")
        .menu(&menu)
        .show_menu_on_left_click(true)
        .on_menu_event(|app, event| match event.id.as_ref() {
            MENU_DRANK => hydration::confirm(app),
            MENU_REMIND => hydration::remind_now(app),
            MENU_QUIT => app.exit(0),
            _ => {}
        });

    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }

    tray.build(app)?;
    Ok(())
}
