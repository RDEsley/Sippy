//! System tray icon: the app has no taskbar entry, so this is how the
//! user reaches the settings, confirms a drink or quits.

use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, Wry};

use crate::shortcuts::{PANIC_SHORTCUT_LABEL, drink_label};
use crate::{hydration, settings_window};

const MENU_DRANK: &str = "drank";
const MENU_REMIND: &str = "remind";
const MENU_SETTINGS: &str = "settings";
const MENU_PAUSE: &str = "pause";
const MENU_QUIT: &str = "quit";
/// The menu's words in English and Portuguese.
struct Labels {
    drank: &'static str,
    remind: &'static str,
    pause: &'static str,
    resume: &'static str,
    settings: &'static str,
    calm: &'static str,
    quit: &'static str,
}

const EN: Labels = Labels {
    drank: "I drank water 💧",
    remind: "Remind me now",
    pause: "Pause the pet",
    resume: "Bring the pet back ▶",
    settings: "Dashboard & settings…",
    calm: "Calm down",
    quit: "Quit",
};

const PT: Labels = Labels {
    drank: "Bebi água 💧",
    remind: "Me lembre agora",
    pause: "Pausar o pet",
    resume: "Trazer o pet de volta ▶",
    settings: "Painel e configurações…",
    calm: "Acalmar",
    quit: "Sair",
};

fn labels(app: &AppHandle) -> &'static Labels {
    let english = app
        .try_state::<crate::settings::Store>()
        .is_some_and(|store| store.settings().language == "en");
    if english { &EN } else { &PT }
}

/// The menu items, kept so their labels can follow the pause state and language.
struct Items {
    drank: MenuItem<Wry>,
    remind: MenuItem<Wry>,
    pause: MenuItem<Wry>,
    settings: MenuItem<Wry>,
    calm: MenuItem<Wry>,
    quit: MenuItem<Wry>,
}

/// Hides the icon before the app exits, or Windows leaves it behind until the mouse passes over it.
pub fn set_visible(app: &AppHandle, visible: bool) {
    if let Some(tray) = app.tray_by_id("main") {
        let _ = tray.set_visible(visible);
    }
}

/// Shows "Pause" or "Bring back" in the tray menu.
pub fn sync_pause(app: &AppHandle, paused: bool) {
    if let Some(items) = app.try_state::<Items>() {
        let words = labels(app);
        let _ = items
            .pause
            .set_text(if paused { words.resume } else { words.pause });
    }
}

/// Puts the menu in the language from the settings.
pub fn sync_language(app: &AppHandle) {
    let Some(items) = app.try_state::<Items>() else {
        return;
    };
    let words = labels(app);
    let _ = items.drank.set_text(words.drank);
    let _ = items.drank.set_accelerator(Some(drink_label(app).as_str()));
    let _ = items.remind.set_text(words.remind);
    let _ = items.settings.set_text(words.settings);
    let _ = items
        .calm
        .set_text(format!("{}: {PANIC_SHORTCUT_LABEL}", words.calm));
    let _ = items.quit.set_text(words.quit);
    let paused = app
        .try_state::<hydration::Hydration>()
        .is_some_and(|state| state.pause().is_some());
    sync_pause(app, paused);
}

pub fn create(app: &AppHandle) -> tauri::Result<()> {
    let drank = MenuItem::with_id(app, MENU_DRANK, "I drank water 💧", true, None::<&str>)?;
    let remind = MenuItem::with_id(app, MENU_REMIND, "Remind me now", true, None::<&str>)?;
    let pause = MenuItem::with_id(app, MENU_PAUSE, EN.pause, true, None::<&str>)?;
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
        .tooltip("Sippy")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            MENU_DRANK => {
                let _ = hydration::confirm(app);
            }
            MENU_REMIND => hydration::remind_now(app),
            MENU_PAUSE => hydration::toggle_pause(app),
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
    app.manage(Items {
        drank,
        remind,
        pause,
        settings,
        calm: panic_hint,
        quit,
    });
    sync_language(app);
    Ok(())
}
