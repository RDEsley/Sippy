//! The user's own pictures for their pets.
//!
//! They stay on this computer, in their own file next to `data.json`: they
//! are never part of the settings, so the cloud backup never sees them.

use std::{collections::HashMap, fs, path::PathBuf};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager};

const CHANGED: &str = "pet-images:changed";
/// Pictures are shrunk before they get here; anything this big is a mistake.
const MAX_BYTES: usize = 8 * 1024 * 1024;
const MAX_POSES: usize = 40;

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct PetImage {
    /// The whole pet, as a PNG data URL.
    body: String,
    /// Only its pupils, on a canvas of the same size. Empty: none.
    pupils: String,
    /// Other drawings of the same pet, by pose name.
    poses: HashMap<String, PosePicture>,
}

/// One pose: a picture, where the feet are in it, and its height next to the body's.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct PosePicture {
    image: String,
    x: f64,
    y: f64,
    height: f64,
}

type PetImages = HashMap<String, PetImage>;

impl PetImage {
    fn is_valid(&self) -> bool {
        let png = |url: &str| url.starts_with("data:image/png;base64,") && url.len() <= MAX_BYTES;
        png(&self.body)
            && (self.pupils.is_empty() || png(&self.pupils))
            && self.poses.len() <= MAX_POSES
            && self.poses.values().all(|pose| png(&pose.image))
    }
}

fn path(app: &AppHandle) -> Option<PathBuf> {
    let dir = app.path().app_config_dir().ok()?;
    Some(dir.join("pet-images.json"))
}

fn parse(json: &str) -> PetImages {
    let mut images: PetImages = serde_json::from_str(json).unwrap_or_default();
    images.retain(|_, image| image.is_valid());
    images
}

#[tauri::command]
pub fn get_pet_images(app: AppHandle) -> PetImages {
    path(&app)
        .and_then(|path| fs::read_to_string(path).ok())
        .map(|json| parse(&json))
        .unwrap_or_default()
}

/// Dresses a pet in a picture, or gives it its own look back (no picture).
#[tauri::command]
pub fn set_pet_image(app: AppHandle, id: String, image: Option<PetImage>) -> Result<(), String> {
    let mut images = get_pet_images(app.clone());
    match image {
        Some(image) if image.is_valid() => {
            images.insert(id, image);
        }
        Some(_) => return Err("That picture can't be used".into()),
        None => {
            images.remove(&id);
        }
    }
    let path = path(&app).ok_or("No folder to save the picture in")?;
    let json = serde_json::to_string(&images).map_err(|error| error.to_string())?;
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(|error| error.to_string())?;
    }
    let temp = path.with_extension("json.tmp");
    fs::write(&temp, json).map_err(|error| error.to_string())?;
    fs::rename(&temp, &path).map_err(|error| error.to_string())?;
    let _ = app.emit(CHANGED, ());
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_good_pictures_and_drops_broken_ones() {
        let images = parse(
            r#"{"ghost":{"body":"data:image/png;base64,AA=="},
                "slime":{"body":"https://example.com/a.png"}}"#,
        );
        assert_eq!(images.len(), 1);
        assert_eq!(images["ghost"].pupils, "");
        assert!(images["ghost"].poses.is_empty());
    }

    #[test]
    fn survives_a_damaged_file() {
        assert!(parse("{nope").is_empty());
    }
}
