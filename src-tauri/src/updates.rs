//! Checks GitHub for a newer signed release in the background. Installing
//! it is left to the app window, so the user decides when it happens.

use std::sync::Mutex;
use std::time::Duration;

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_updater::UpdaterExt;

/// Sent with an [`Update`] when a new version is found.
pub const UPDATE_AVAILABLE: &str = "update:available";

const FIRST_CHECK_DELAY: Duration = Duration::from_secs(30);
const CHECK_INTERVAL: Duration = Duration::from_secs(6 * 60 * 60);

#[derive(Debug, Clone, Serialize)]
pub struct Update {
    pub version: String,
    pub notes: Option<String>,
}

/// The newest update found, if any.
#[derive(Default)]
pub struct Updates(Mutex<Option<Update>>);

pub fn spawn(app: AppHandle) {
    // A development build has nothing to update.
    if cfg!(debug_assertions) {
        return;
    }
    tauri::async_runtime::spawn(async move {
        tokio_sleep(FIRST_CHECK_DELAY).await;
        loop {
            match check(&app).await {
                Ok(Some(update)) => {
                    *app.state::<Updates>().0.lock().unwrap() = Some(update.clone());
                    let _ = app.emit(UPDATE_AVAILABLE, update);
                }
                Ok(None) => {}
                Err(error) => eprintln!("Update check failed: {error}"),
            }
            tokio_sleep(CHECK_INTERVAL).await;
        }
    });
}

async fn check(app: &AppHandle) -> tauri_plugin_updater::Result<Option<Update>> {
    Ok(app.updater()?.check().await?.map(|update| Update {
        version: update.version,
        notes: update.body,
    }))
}

/// Sleeps without blocking one of the async runtime's threads.
async fn tokio_sleep(duration: Duration) {
    let _ = tauri::async_runtime::spawn_blocking(move || std::thread::sleep(duration)).await;
}

#[tauri::command]
pub fn available_update(updates: State<'_, Updates>) -> Option<Update> {
    updates.0.lock().unwrap().clone()
}
