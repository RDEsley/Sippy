//! The user's own pictures for their pets.
//!
//! They stay on this computer, in their own file next to `data.json`: they
//! are never part of the settings, so the cloud backup never sees them.

use std::{
    collections::HashMap,
    fs, io,
    path::{Path, PathBuf},
};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager};

use crate::settings::write_whole;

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

/// The pictures that can be used, and whether there was anything else in the
/// file: what can't be read isn't shown, but it isn't thrown away either.
fn parse(json: &[u8]) -> (PetImages, bool) {
    let Ok(entries) = serde_json::from_slice::<HashMap<String, serde_json::Value>>(json) else {
        return (PetImages::new(), true);
    };
    let total = entries.len();
    let images: PetImages = entries
        .into_iter()
        .filter_map(|(id, entry)| Some((id, serde_json::from_value(entry).ok()?)))
        .filter(|(_, image): &(String, PetImage)| image.is_valid())
        .collect();
    let damaged = images.len() < total;
    (images, damaged)
}

/// The pictures in the file at `path`, and whether it's damaged. Having no file
/// yet is fine; one that is there but can't be opened is an error.
fn read(path: &Path) -> io::Result<(PetImages, bool)> {
    match fs::read(path) {
        Ok(json) => Ok(parse(&json)),
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok((PetImages::new(), false)),
        Err(error) => Err(error),
    }
}

/// Changes the pictures in the file at `path`. A damaged file is copied aside
/// first, and if that (or reading it) fails nothing is written: the pictures in
/// it may still be recovered by hand.
fn update(path: &Path, change: impl FnOnce(&mut PetImages)) -> io::Result<()> {
    let (mut images, damaged) = read(path)?;
    if damaged {
        fs::copy(path, free_copy_path(path))?;
    }
    change(&mut images);
    write_whole(path, &serde_json::to_string(&images)?)
}

/// Where to keep a damaged file: never on top of an older one.
fn free_copy_path(path: &Path) -> PathBuf {
    let mut copy = path.with_extension("json.unreadable");
    let mut number = 2;
    while copy.exists() {
        copy = path.with_extension(format!("json.unreadable-{number}"));
        number += 1;
    }
    copy
}

#[tauri::command]
pub fn get_pet_images(app: AppHandle) -> PetImages {
    path(&app)
        .and_then(|path| read(&path).ok())
        .map(|(images, _)| images)
        .unwrap_or_default()
}

/// Dresses a pet in a picture, or gives it its own look back (no picture).
#[tauri::command]
pub fn set_pet_image(app: AppHandle, id: String, image: Option<PetImage>) -> Result<(), String> {
    if image.as_ref().is_some_and(|image| !image.is_valid()) {
        return Err("That picture can't be used".into());
    }
    let path = path(&app).ok_or("No folder to save the picture in")?;
    update(&path, |images| {
        match image {
            Some(image) => images.insert(id, image),
            None => images.remove(&id),
        };
    })
    .map_err(|error| error.to_string())?;
    let _ = app.emit(CHANGED, ());
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_good_pictures_and_drops_broken_ones() {
        let (images, damaged) = parse(
            br#"{"ghost":{"body":"data:image/png;base64,AA=="},
                "slime":{"body":"https://example.com/a.png"}}"#,
        );
        assert!(damaged, "the broken one is worth a copy");
        assert_eq!(images.len(), 1);
        assert_eq!(images["ghost"].pupils, "");
        assert!(images["ghost"].poses.is_empty());
    }

    #[test]
    fn survives_a_damaged_file() {
        assert_eq!(parse(b"{nope"), (PetImages::new(), true));
    }

    fn picture() -> PetImage {
        PetImage {
            body: "data:image/png;base64,AA==".into(),
            ..PetImage::default()
        }
    }

    /// An empty folder for one test, and the file in it.
    fn test_file(name: &str) -> (PathBuf, PathBuf) {
        let dir = std::env::temp_dir().join(format!("sippy-images-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        let path = dir.join("pet-images.json");
        (dir, path)
    }

    #[test]
    fn a_damaged_file_is_kept_aside_before_saving() {
        let (dir, path) = test_file("damaged");
        for (damage, copy) in [
            ("{nope", "pet-images.json.unreadable"),
            ("{again", "pet-images.json.unreadable-2"),
        ] {
            fs::write(&path, damage).unwrap();
            update(&path, |images| {
                images.insert("ghost".into(), picture());
            })
            .unwrap();
            assert_eq!(fs::read_to_string(dir.join(copy)).unwrap(), damage);
            assert_eq!(read(&path).unwrap().0["ghost"], picture());
        }
        assert_eq!(
            fs::read_to_string(dir.join("pet-images.json.unreadable")).unwrap(),
            "{nope",
            "the older copy stays"
        );
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn a_first_picture_needs_no_copy() {
        let (dir, path) = test_file("first");
        for id in ["ghost", "slime"] {
            update(&path, |images| {
                images.insert(id.into(), picture());
            })
            .unwrap();
        }
        assert_eq!(read(&path).unwrap().0.len(), 2);
        assert_eq!(fs::read_dir(&dir).unwrap().count(), 1, "only the file");
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn a_file_that_cannot_be_opened_is_never_replaced() {
        // A folder in its place is there but can't be read as a file.
        let (dir, path) = test_file("locked");
        fs::create_dir(&path).unwrap();
        assert!(read(&path).is_err());
        assert!(update(&path, |_| ()).is_err());
        assert!(path.is_dir());
        fs::remove_dir_all(dir).unwrap();
    }
}
