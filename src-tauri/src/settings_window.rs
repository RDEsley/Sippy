//! The settings window, created on demand so it costs nothing while closed.

use std::sync::atomic::{AtomicBool, Ordering};

use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder};

const SETTINGS_WINDOW: &str = "settings";

/// While the window is being built, asking for it again must not build a second one.
static OPENING: AtomicBool = AtomicBool::new(false);

/// Opens the settings window, or brings it to the front if it's already open.
pub fn open(app: &AppHandle) {
    // Not a lock: the main thread would wait here for a window that needs it.
    if OPENING.swap(true, Ordering::AcqRel) {
        return;
    }
    show_or_build(app);
    OPENING.store(false, Ordering::Release);
}

fn show_or_build(app: &AppHandle) {
    if let Some(window) = app.get_webview_window(SETTINGS_WINDOW) {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
        return;
    }

    let result = WebviewWindowBuilder::new(
        app,
        SETTINGS_WINDOW,
        WebviewUrl::App("settings.html".into()),
    )
    .title("Sippy")
    .inner_size(1180.0, 780.0)
    .min_inner_size(860.0, 600.0)
    .center()
    .build();
    if let Err(error) = result {
        eprintln!("Could not open the settings window: {error}");
    }
}

/// Async on purpose: on Windows, building a webview window from a synchronous
/// command blocks the main thread WebView2 needs, which leaves a blank window.
#[tauri::command]
pub async fn open_settings(app: AppHandle) {
    open(&app);
}

#[tauri::command]
pub fn quit_app(app: AppHandle) {
    app.exit(0);
}
