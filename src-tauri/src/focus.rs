//! Detects when the user should not be disturbed.

/// True while a full-screen app, game or presentation is in the
/// foreground, or Windows "Do not disturb" is on. The pet stays quiet then.
#[cfg(windows)]
pub fn user_is_busy() -> bool {
    use windows::Win32::UI::Shell::{
        QUNS_ACCEPTS_NOTIFICATIONS, QUNS_APP, QUNS_QUIET_TIME, SHQueryUserNotificationState,
    };

    // Safety: the call has no preconditions and only returns a value.
    match unsafe { SHQueryUserNotificationState() } {
        Ok(state) => !matches!(
            state,
            QUNS_ACCEPTS_NOTIFICATIONS | QUNS_APP | QUNS_QUIET_TIME
        ),
        Err(_) => false,
    }
}

#[cfg(not(windows))]
pub fn user_is_busy() -> bool {
    false
}
