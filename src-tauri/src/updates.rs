//! Checks GitHub for a newer signed release in the background, and installs
//! it when the user asks for it in the app window.

use std::sync::Mutex;
use std::time::Duration;

use serde::Serialize;
use tauri::ipc::Channel;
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

/// Why an update didn't go through.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum UpdateError {
    /// It couldn't be found or downloaded.
    Download,
    /// It was downloaded, but Windows or an antivirus didn't let it run.
    Blocked,
}

/// Downloads the newest version and starts its installer, which closes the
/// app and opens the new one. Returns false if there's nothing newer.
///
/// The plugin's own command hides every window *before* starting the
/// installer. When an antivirus blocks it, the app would be left running
/// with nothing on screen, so here the windows stay until it's really gone.
#[tauri::command]
pub async fn install_update(app: AppHandle, on_progress: Channel<u8>) -> Result<bool, UpdateError> {
    let failed = |error| {
        eprintln!("Update download failed: {error}");
        UpdateError::Download
    };
    let handle = app.clone();
    let updater = app
        .updater_builder()
        .on_before_exit(move || crate::tray::set_visible(&handle, false))
        .build()
        .map_err(failed)?;
    let Some(update) = updater.check().await.map_err(failed)? else {
        return Ok(false);
    };
    let mut downloaded = 0;
    let installer = update
        .download(
            |chunk, total| {
                downloaded += chunk as u64;
                let _ = on_progress.send(percent(downloaded, total));
            },
            || {},
        )
        .await
        .map_err(failed)?;
    // Only comes back if the installer couldn't start.
    update.install(installer).map_err(|error| {
        eprintln!("Update installer didn't start: {error}");
        crate::tray::set_visible(&app, true);
        UpdateError::Blocked
    })?;
    Ok(true)
}

fn percent(downloaded: u64, total: Option<u64>) -> u8 {
    match total {
        Some(total) if total > 0 => (downloaded * 100 / total).min(100) as u8,
        _ => 0,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn progress_never_passes_100_or_divides_by_zero() {
        assert_eq!(percent(50, Some(200)), 25);
        assert_eq!(percent(300, Some(200)), 100);
        assert_eq!(percent(10, Some(0)), 0);
        assert_eq!(percent(10, None), 0);
    }

    #[test]
    fn errors_reach_the_window_by_name() {
        let name = serde_json::to_string(&UpdateError::Blocked).unwrap();
        assert_eq!(name, "\"blocked\"");
    }
}
