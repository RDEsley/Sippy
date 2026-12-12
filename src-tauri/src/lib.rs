//! Native core of Please Drink Some Water.
//!
//! The pet is rendered by the web UI inside a transparent, always-on-top
//! overlay that covers the desktop work area. The core makes that overlay
//! behave like part of the desktop: it is click-through everywhere except
//! on the pet itself (see [`hit_test`]), and it is controlled from the
//! system tray (see [`tray`]).

mod hit_test;
mod overlay;
mod tray;

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(hit_test::HitTestState::default())
        .invoke_handler(tauri::generate_handler![hit_test::update_hitbox])
        .setup(|app| {
            let window = app
                .get_webview_window(overlay::MAIN_WINDOW)
                .expect("main window is declared in tauri.conf.json");

            overlay::fit_to_work_area(&window)?;
            tray::create(app.handle())?;
            hit_test::spawn(window);
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running the application");
}
