//! Native core of Please Drink Some Water.
//!
//! The pet is rendered by the web UI inside a transparent, always-on-top
//! overlay that covers the desktop work area. The core makes that overlay
//! behave like part of the desktop and owns everything that touches the
//! operating system:
//!
//! * [`hit_test`]: click-through everywhere except on the pet.
//! * [`escalation`] and [`hydration`]: reminder timer and mood state machine.
//! * [`mischief`]: what the pet does to the mouse when ignored.
//! * [`shortcuts`] and [`tray`]: panic hotkey and tray menu.

mod escalation;
mod focus;
mod hit_test;
mod hydration;
mod mischief;
mod overlay;
mod shortcuts;
mod tray;

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .manage(hit_test::PetBounds::default())
        .manage(hydration::Hydration::new(hydration::schedule_from_env()))
        .invoke_handler(tauri::generate_handler![
            hit_test::update_pet_bounds,
            hit_test::cursor_position,
            hydration::confirm_drink,
            hydration::current_mood,
        ])
        .setup(|app| {
            let window = app
                .get_webview_window(overlay::MAIN_WINDOW)
                .expect("main window is declared in tauri.conf.json");

            overlay::fit_to_work_area(&window)?;
            tray::create(app.handle())?;
            shortcuts::register(app.handle())?;

            hit_test::spawn(window.clone());
            hydration::spawn(app.handle().clone());
            mischief::spawn(window);
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running the application");
}
