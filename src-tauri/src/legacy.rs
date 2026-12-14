//! Cleans up the install left behind by the app's old name.
//!
//! The app used to be called "Please Drink Some Water". The installer keys its
//! folder, shortcut and uninstall entry by product name, so updating to Sippy
//! installs a second copy next to the old one. User data is untouched (it is
//! keyed by the bundle identifier, which never changed); only the old program
//! files, its startup entry and its shortcut are removed.

/// Product name the app was installed under before it became Sippy.
const OLD_NAME: &str = "Please Drink Some Water";

/// Removes the old install, once, in the background. Only for installed
/// builds on Windows: development builds never had an old install.
pub fn spawn() {
    if cfg!(debug_assertions) || !cfg!(windows) {
        return;
    }
    std::thread::spawn(remove_old_install);
}

fn remove_old_install() {
    let Some(local) = std::env::var_os("LOCALAPPDATA") else {
        return;
    };
    let old_dir = std::path::Path::new(&local).join(OLD_NAME);
    let running_from_old = std::env::current_exe()
        .map(|exe| exe.starts_with(&old_dir))
        .unwrap_or(true);
    if running_from_old || !old_dir.exists() {
        return;
    }

    // Give the old copy a moment to exit if the updater just replaced it.
    std::thread::sleep(std::time::Duration::from_secs(10));

    const RUN: &str = r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run";
    const UNINSTALL: &str = r"HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall";
    reg(&["delete", RUN, "/v", OLD_NAME, "/f"]);
    reg(&["delete", &format!(r"{UNINSTALL}\{OLD_NAME}"), "/f"]);

    if let Some(roaming) = std::env::var_os("APPDATA") {
        let shortcut = std::path::Path::new(&roaming)
            .join(r"Microsoft\Windows\Start Menu\Programs")
            .join(format!("{OLD_NAME}.lnk"));
        let _ = std::fs::remove_file(shortcut);
    }
    if let Err(error) = std::fs::remove_dir_all(&old_dir) {
        eprintln!("Could not remove the old install: {error}");
    }
}

fn reg(args: &[&str]) {
    let mut command = std::process::Command::new("reg");
    command.args(args);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        command.creation_flags(CREATE_NO_WINDOW);
    }
    let _ = command.output();
}
