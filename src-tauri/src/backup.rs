//! Backups as a file, for people who don't want an account: a copy of the
//! save goes to the Downloads folder, and a file brought in is merged with
//! what's here (see [`crate::sync`]), so importing never loses anything.

use std::fs::OpenOptions;
use std::io::{ErrorKind, Write};
use std::path::{Path, PathBuf};

use serde_json::Value;
use tauri::{AppHandle, Manager, State};

use crate::account;
use crate::settings::{SavedData, Store};

/// Far bigger than any real save.
const MOST_BYTES: usize = 32 * 1024 * 1024;

/// Writes `text` to a new "Sippy backup.json" in `dir`, numbered when there's
/// one already: an older backup is never overwritten.
fn write_new(dir: &Path, text: &str) -> std::io::Result<PathBuf> {
    for number in 1..1000 {
        let name = if number == 1 {
            "Sippy backup.json".to_string()
        } else {
            format!("Sippy backup ({number}).json")
        };
        let path = dir.join(name);
        match OpenOptions::new().write(true).create_new(true).open(&path) {
            Ok(mut file) => {
                file.write_all(text.as_bytes())?;
                file.sync_all()?;
                return Ok(path);
            }
            Err(error) if error.kind() == ErrorKind::AlreadyExists => {}
            Err(error) => return Err(error),
        }
    }
    Err(ErrorKind::AlreadyExists.into())
}

/// The save in a file, or `None` when it isn't one of ours. Every field has a
/// default, so any JSON object would load: look for the ones it must have.
fn read(text: &str) -> Option<SavedData> {
    if text.len() > MOST_BYTES {
        return None;
    }
    let json: Value = serde_json::from_str(text).ok()?;
    let ours = ["settings", "wallet"]
        .iter()
        .all(|key| json.get(key).is_some_and(Value::is_object))
        && json.get("drinks").is_some_and(Value::is_array);
    ours.then(|| serde_json::from_value(json).ok()).flatten()
}

/// Saves a copy in the Downloads folder and returns its name.
#[tauri::command]
pub fn export_backup(app: AppHandle, store: State<'_, Store>) -> Result<String, String> {
    let failed = "The backup couldn't be written to your Downloads folder.";
    let dir = app.path().download_dir().map_err(|_| failed)?;
    let text = serde_json::to_string(&store.snapshot()).map_err(|_| failed)?;
    let path = write_new(&dir, &text).map_err(|error| {
        eprintln!("Could not write the backup: {error}");
        failed
    })?;
    let name = path.file_name().unwrap_or_default().to_string_lossy();
    Ok(name.into_owned())
}

/// Folds the save in a backup file into this one.
#[tauri::command]
pub fn import_backup(app: AppHandle, text: String) -> Result<(), String> {
    let saved = read(&text).ok_or("That file isn't a Sippy backup. Nothing was changed.")?;
    account::bring_in(&app, saved, true);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_backup_comes_back_as_it_was() {
        let mut data = SavedData::default();
        data.history.drinks = vec![1, 2, 3];
        data.wallet.credit(40);
        let back = read(&serde_json::to_string(&data).unwrap()).unwrap();
        assert_eq!(back.history.drinks, vec![1, 2, 3]);
        assert_eq!(back.wallet.drops, 40);
    }

    #[test]
    fn other_files_are_refused() {
        for text in ["", "hello", "{}", "[1]", r#"{"settings":{},"wallet":{}}"#] {
            assert!(read(text).is_none(), "{text}");
        }
        let broken = r#"{"settings":{},"wallet":{},"drinks":["water"]}"#;
        assert!(read(broken).is_none());
    }

    #[test]
    fn an_older_backup_is_never_overwritten() {
        let dir = std::env::temp_dir().join(format!("sippy-backup-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let first = write_new(&dir, "one").unwrap();
        let second = write_new(&dir, "two").unwrap();
        assert_ne!(first, second);
        assert_eq!(std::fs::read_to_string(first).unwrap(), "one");
        assert_eq!(std::fs::read_to_string(second).unwrap(), "two");
        let _ = std::fs::remove_dir_all(dir);
    }
}
