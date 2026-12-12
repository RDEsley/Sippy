//! Detects when the user should not be disturbed, and reads the local clock.

/// True while a full-screen app, game or presentation is in the foreground
/// (exclusive or borderless), or Windows "Do not disturb" is on.
#[cfg(windows)]
pub fn user_is_busy() -> bool {
    notifications_suppressed() || foreground_is_full_screen()
}

#[cfg(windows)]
fn notifications_suppressed() -> bool {
    use windows::Win32::UI::Shell::{
        QUNS_PRESENTATION_MODE, QUNS_RUNNING_D3D_FULL_SCREEN, SHQueryUserNotificationState,
    };

    // Only exclusive full-screen games and presentation mode count here.
    // The generic "busy" state is left out on purpose: Windows can report it
    // because of our own always-on-top overlay, and hiding the pet would then
    // flip it back, making the pet (and Do Not Disturb) blink on and off.
    // Safety: the call has no preconditions and only returns a value.
    matches!(
        unsafe { SHQueryUserNotificationState() },
        Ok(QUNS_RUNNING_D3D_FULL_SCREEN | QUNS_PRESENTATION_MODE)
    )
}

/// Borderless "full-screen" games don't always tell the shell they are
/// full screen, so also check whether the foreground window covers its
/// whole monitor. The desktop itself and our own windows don't count.
#[cfg(windows)]
fn foreground_is_full_screen() -> bool {
    use windows::Win32::Foundation::RECT;
    use windows::Win32::Graphics::Gdi::{
        GetMonitorInfoW, MONITOR_DEFAULTTONEAREST, MONITORINFO, MonitorFromWindow,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        GetClassNameW, GetForegroundWindow, GetWindowRect, GetWindowThreadProcessId,
    };

    // Safety: plain queries on a window handle; every out-pointer refers to
    // a live local, and failures are reported through return values.
    unsafe {
        let window = GetForegroundWindow();
        if window.is_invalid() {
            return false;
        }

        let mut pid = 0;
        GetWindowThreadProcessId(window, Some(&mut pid));
        if pid == std::process::id() {
            return false;
        }

        let mut class = [0u16; 64];
        let length = GetClassNameW(window, &mut class) as usize;
        let class = String::from_utf16_lossy(&class[..length]);
        if matches!(class.as_str(), "Progman" | "WorkerW" | "Shell_TrayWnd") {
            return false;
        }

        let mut rect = RECT::default();
        if GetWindowRect(window, &mut rect).is_err() {
            return false;
        }
        let mut monitor = MONITORINFO {
            cbSize: size_of::<MONITORINFO>() as u32,
            ..Default::default()
        };
        if !GetMonitorInfoW(
            MonitorFromWindow(window, MONITOR_DEFAULTTONEAREST),
            &mut monitor,
        )
        .as_bool()
        {
            return false;
        }
        let screen = monitor.rcMonitor;
        rect.left <= screen.left
            && rect.top <= screen.top
            && rect.right >= screen.right
            && rect.bottom >= screen.bottom
    }
}

/// Minutes since local midnight.
#[cfg(windows)]
pub fn local_minutes() -> u32 {
    // Safety: the call has no preconditions and only returns a value.
    let time = unsafe { windows::Win32::System::SystemInformation::GetLocalTime() };
    u32::from(time.wHour) * 60 + u32::from(time.wMinute)
}

#[cfg(not(windows))]
pub fn user_is_busy() -> bool {
    false
}

#[cfg(not(windows))]
pub fn local_minutes() -> u32 {
    12 * 60
}

/// Whether `now` falls in the window from `start` to `end` (minutes since
/// midnight), which may wrap past midnight, like 22:00 to 08:00.
pub fn in_window(now: u32, start: u32, end: u32) -> bool {
    if start <= end {
        (start..end).contains(&now)
    } else {
        now >= start || now < end
    }
}

#[cfg(test)]
mod tests {
    use super::in_window;

    #[test]
    fn windows_within_a_day() {
        assert!(in_window(13 * 60, 12 * 60, 14 * 60));
        assert!(!in_window(14 * 60, 12 * 60, 14 * 60));
    }

    #[test]
    fn windows_that_wrap_past_midnight() {
        assert!(in_window(23 * 60, 22 * 60, 8 * 60));
        assert!(in_window(7 * 60, 22 * 60, 8 * 60));
        assert!(!in_window(12 * 60, 22 * 60, 8 * 60));
    }
}
