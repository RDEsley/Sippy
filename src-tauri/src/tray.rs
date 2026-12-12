//! System tray icon: the app has no taskbar entry, so this is how the
//! user reaches the settings, confirms a drink or quits.

use tauri::AppHandle;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};

use crate::shortcuts::{DRINK_SHORTCUT_LABEL, PANIC_SHORTCUT_LABEL};
use crate::{hydration, settings_window};

const MENU_DRANK: &str = "drank";
const MENU_REMIND: &str = "remind";
const MENU_SETTINGS: &str = "settings";
const MENU_PAUSE: &str = "pause";
const MENU_QUIT: &str = "quit";

pub fn create(app: &AppHandle) -> tauri::Result<()> {
    let drank = MenuItem::with_id(
        app,
        MENU_DRANK,
        "I drank water 💧",
        true,
        Some(DRINK_SHORTCUT_LABEL),
    )?;
    let remind = MenuItem::with_id(app, MENU_REMIND, "Remind me now", true, None::<&str>)?;
    let pause = MenuItem::with_id(app, MENU_PAUSE, "Pause for 1 hour", true, None::<&str>)?;
    let settings = MenuItem::with_id(
        app,
        MENU_SETTINGS,
        "Dashboard & settings…",
        true,
        None::<&str>,
    )?;
    let panic_hint = MenuItem::new(
        app,
        format!("Calm down: {PANIC_SHORTCUT_LABEL}"),
        false,
        None::<&str>,
    )?;
    let separator = PredefinedMenuItem::separator(app)?;
    let quit = MenuItem::with_id(app, MENU_QUIT, "Quit", true, None::<&str>)?;
    let menu = Menu::with_items(
        app,
        &[
            &drank,
            &remind,
            &pause,
            &settings,
            &panic_hint,
            &separator,
            &quit,
        ],
    )?;

    let mut tray = TrayIconBuilder::with_id("main")
        .tooltip("Please Drink Some Water")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            MENU_DRANK => hydration::confirm(app),
            MENU_REMIND => hydration::remind_now(app),
            MENU_PAUSE => hydration::pause(app, 60),
            MENU_SETTINGS => settings_window::open(app),
            MENU_QUIT => app.exit(0),
            _ => {}
        })
        // Left click opens the settings; right click shows the menu.
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                settings_window::open(tray.app_handle());
            }
        });

    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }

    tray.build(app)?;
    Ok(())
}
