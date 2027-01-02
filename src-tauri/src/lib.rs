//! Native core of Sippy.
//!
//! The pet is rendered by the web UI inside a transparent, always-on-top
//! overlay that covers the desktop. The core makes that overlay behave like
//! part of the desktop and owns everything that touches the operating system:
//!
//! * [`overlay`] and [`hit_test`]: an overlay across every monitor that is
//!   click-through everywhere except on the pet.
//! * [`escalation`] and [`hydration`]: reminder timer and mood state machine.
//! * [`mischief`]: what the pet does to the mouse when ignored.
//! * [`settings`] and [`settings_window`]: persisted preferences and stats.
//! * [`pet_images`]: the user's own pictures for their pets, kept on this computer.
//! * [`chests`]: what completing the quests brings.
//! * [`passives`]: a small perk for each pet.
//! * [`wallet`]: drops 💧, the currency that unlocks pets.
//! * [`account`] and [`sync`]: optional accounts that back progress up to the cloud.
//! * [`backup`]: the same progress as a file, for those without an account.
//! * [`presence`]: game mode (hide in full screen) and uptime.
//! * [`updates`]: background check for new signed releases.
//! * [`shortcuts`] and [`tray`]: global hotkeys and tray menu.
//!
//! The pet is always active: launching the app again (or starting it by
//! hand) only opens the settings window.

mod account;
mod backup;
mod chests;
mod escalation;
mod focus;
mod hit_test;
mod hydration;
mod legacy;
mod mischief;
mod overlay;
mod passives;
mod pet_images;
mod presence;
mod secret;
mod settings;
mod settings_window;
mod shortcuts;
mod sync;
mod tray;
mod updates;
mod wallet;

use tauri::Manager;

/// Passed by the Windows startup entry, so the app starts silently.
const AUTOSTART_ARG: &str = "--autostart";

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // Must come first: a second launch just opens the settings.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            settings_window::open(app);
        }))
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(
            tauri_plugin_autostart::Builder::new()
                .arg(AUTOSTART_ARG)
                .build(),
        )
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(hit_test::PetBounds::default())
        .manage(updates::Updates::default())
        .invoke_handler(tauri::generate_handler![
            hit_test::update_pet_bounds,
            hit_test::cursor_position,
            hit_test::foreground_bounds,
            overlay::screen_layout,
            hydration::confirm_drink,
            hydration::undo_drink,
            hydration::postpone_reminder,
            hydration::current_mood,
            hydration::remind_me_now,
            hydration::pause_reminders,
            hydration::reminder_status,
            hydration::task_reminder,
            hydration::test_mood,
            settings::get_settings,
            settings::save_settings,
            settings::get_history,
            settings::record_event,
            shortcuts::set_drink_shortcut,
            focus::foreground_activity,
            focus::key_presses,
            mischief::push_cursor,
            mischief::drop_cursor,
            mischief::let_go,
            settings_window::open_settings,
            settings_window::quit_app,
            updates::available_update,
            updates::install_update,
            pet_images::get_pet_images,
            pet_images::set_pet_image,
            wallet::get_wallet,
            wallet::claim_rewards,
            wallet::buy_pet,
            wallet::buy_item,
            chests::open_chests,
            chests::use_item,
            account::account_status,
            account::sign_up,
            account::sign_in,
            account::sign_out,
            account::sync_now,
            account::send_reset_code,
            account::reset_password,
            account::delete_account,
            backup::export_backup,
            backup::import_backup,
        ])
        .setup(|app| {
            let store = settings::Store::load(app.handle());
            let user_settings = store.settings();
            let first_run = store.first_run;
            app.manage(hydration::Hydration::new(
                user_settings.schedule(),
                store.pause(),
                store.last_drink_or_snooze(),
                store.postponed_until(),
            ));
            app.manage(store);
            app.manage(account::Account::load(app.handle()));
            settings::apply(app.handle(), &user_settings);

            let window = app
                .get_webview_window(overlay::MAIN_WINDOW)
                .expect("main window is declared in tauri.conf.json");
            overlay::fit_to_desktop(&window)?;
            overlay::never_activate(&window);
            overlay::keep_on_top(&window);
            tray::create(app.handle())?;
            tray::sync_pause(
                app.handle(),
                app.state::<hydration::Hydration>().pause().is_some(),
            );
            shortcuts::register(app.handle());

            hit_test::spawn(window.clone());
            hydration::spawn(app.handle().clone());
            mischief::spawn(window.clone());
            presence::spawn(window.clone());
            overlay::watch_monitors(window);
            updates::spawn(app.handle().clone());
            account::spawn(app.handle().clone());
            legacy::spawn();

            // If the app ever crashes, or Windows restarts for an update,
            // Windows brings the pet back on its own.
            restart_after_crash();

            // Started by hand (not by Windows at login): show the settings,
            // always on the very first run, and at login if the user asked.
            let autostarted = std::env::args().any(|arg| arg == AUTOSTART_ARG);
            if first_run || !autostarted || user_settings.open_window_at_startup {
                settings_window::open(app.handle());
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running the application");
}

/// Asks Windows to start the app again (silently) if it crashes or hangs,
/// or after a restart for Windows Update. Quitting on purpose doesn't count.
#[cfg(windows)]
fn restart_after_crash() {
    use windows::Win32::System::Recovery::{
        REGISTER_APPLICATION_RESTART_FLAGS, RegisterApplicationRestart,
    };
    use windows::core::HSTRING;

    // A debug build restarting itself would only get in the way.
    if cfg!(debug_assertions) {
        return;
    }
    // Safety: the call copies the command line before returning.
    let _ = unsafe {
        RegisterApplicationRestart(
            &HSTRING::from(AUTOSTART_ARG),
            REGISTER_APPLICATION_RESTART_FLAGS(0),
        )
    };
}

#[cfg(not(windows))]
fn restart_after_crash() {}
