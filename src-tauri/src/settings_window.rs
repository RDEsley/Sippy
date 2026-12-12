//! The settings window, created on demand so it costs nothing while closed.

use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder};

const SETTINGS_WINDOW: &str = "settings";

/// Opens the settings window, or brings it to the front if it's already open.
pub fn open(app: &AppHandle) {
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
    .title("Please Drink Some Water · Settings")
    .inner_size(920.0, 720.0)
    .min_inner_size(760.0, 560.0)
    .center()
    .build();
    if let Err(error) = result {
        eprintln!("Could not open the settings window: {error}");
    }
}

#[tauri::command]
pub fn open_settings(app: AppHandle) {
    open(&app);
}

#[tauri::command]
pub fn quit_app(app: AppHandle) {
    app.exit(0);
}
