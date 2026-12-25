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
        GWL_STYLE, GetClassNameW, GetForegroundWindow, GetWindowLongW, GetWindowRect,
        GetWindowThreadProcessId, IsZoomed, WS_CAPTION,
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

        // A maximized window with a title bar is a normal app, even on a
        // monitor without a taskbar, where it covers the whole screen.
        // Borderless games and full-screen videos have no title bar.
        let style = GetWindowLongW(window, GWL_STYLE) as u32;
        if IsZoomed(window).as_bool() && style & WS_CAPTION.0 == WS_CAPTION.0 {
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

/// What the user is up to, so the pet can be curious about it. Only used
/// on this computer, to pick what the pet says.
#[derive(Debug, Clone, Default, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Activity {
    /// Executable name of the foreground app, like `code.exe` (lowercase).
    pub process: String,
    pub title: String,
    /// Time since the last keyboard or mouse input.
    pub idle_ms: u64,
}

#[tauri::command]
pub fn foreground_activity() -> Activity {
    let (process, title) = foreground_app().unwrap_or_default();
    Activity {
        process,
        title,
        idle_ms: idle_ms(),
    }
}

#[cfg(windows)]
fn foreground_app() -> Option<(String, String)> {
    use windows::Win32::Foundation::CloseHandle;
    use windows::Win32::System::Threading::{
        OpenProcess, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION,
        QueryFullProcessImageNameW,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        GetForegroundWindow, GetWindowTextW, GetWindowThreadProcessId,
    };
    use windows::core::PWSTR;

    // Safety: plain queries; every buffer is a live local sized as passed,
    // and the process handle is closed before returning.
    unsafe {
        let window = GetForegroundWindow();
        if window.is_invalid() {
            return None;
        }
        let mut pid = 0;
        GetWindowThreadProcessId(window, Some(&mut pid));
        if pid == 0 || pid == std::process::id() {
            return None;
        }

        let mut title = [0u16; 256];
        let length = GetWindowTextW(window, &mut title) as usize;
        let title = String::from_utf16_lossy(&title[..length]);

        let process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid).ok()?;
        let mut path = [0u16; 512];
        let mut size = path.len() as u32;
        let named = QueryFullProcessImageNameW(
            process,
            PROCESS_NAME_WIN32,
            PWSTR(path.as_mut_ptr()),
            &mut size,
        );
        let _ = CloseHandle(process);
        named.ok()?;
        let path = String::from_utf16_lossy(&path[..size as usize]);
        let name = path.rsplit(['\\', '/']).next().unwrap_or_default();
        Some((name.to_lowercase(), title))
    }
}

/// Whether the user typed since the last call (0 or 1). It never looks at the
/// keyboard: Windows says when the last input was, and an input that neither
/// moved the mouse nor pressed its buttons is taken for typing.
#[tauri::command]
#[cfg(windows)]
pub fn key_presses() -> u32 {
    use std::sync::Mutex;
    use windows::Win32::Foundation::POINT;
    use windows::Win32::UI::Input::KeyboardAndMouse::GetAsyncKeyState;
    use windows::Win32::UI::WindowsAndMessaging::GetCursorPos;

    static LAST: Mutex<Option<(u32, i32, i32)>> = Mutex::new(None);

    let mut cursor = POINT::default();
    // Safety: `cursor` is a live local.
    if unsafe { GetCursorPos(&mut cursor) }.is_err() {
        return 0;
    }
    // The five mouse buttons only (0x03 isn't one); every one is asked, since
    // asking also clears "pressed since the last call".
    let clicks = [0x01, 0x02, 0x04, 0x05, 0x06]
        .into_iter()
        // Safety: the call has no preconditions and only returns a value.
        .filter(|&button| unsafe { GetAsyncKeyState(button) } != 0)
        .count();
    let Some(input) = last_input_tick() else {
        return 0;
    };
    let now = (input, cursor.x, cursor.y);
    let before = LAST.lock().unwrap().replace(now);
    u32::from(before.is_some_and(|before| typed(before, now, clicks > 0)))
}

/// Something was pressed, and it wasn't the mouse. Each reading is when the
/// last input was, and where the cursor was.
#[cfg_attr(not(windows), allow(dead_code))]
fn typed(before: (u32, i32, i32), now: (u32, i32, i32), clicked: bool) -> bool {
    before.0 != now.0 && (before.1, before.2) == (now.1, now.2) && !clicked
}

#[tauri::command]
#[cfg(not(windows))]
pub fn key_presses() -> u32 {
    0
}

/// Whether a mouse button is down right now: dragging, selecting...
#[cfg(windows)]
pub fn mouse_held() -> bool {
    use windows::Win32::UI::Input::KeyboardAndMouse::GetAsyncKeyState;

    [0x01, 0x02, 0x04]
        .into_iter()
        // Safety: the call has no preconditions and only returns a value.
        // Negative: the button is down.
        .any(|button| unsafe { GetAsyncKeyState(button) } < 0)
}

#[cfg(not(windows))]
pub fn mouse_held() -> bool {
    false
}

/// When the last keyboard or mouse input was, in Windows ticks.
#[cfg(windows)]
fn last_input_tick() -> Option<u32> {
    use windows::Win32::UI::Input::KeyboardAndMouse::{GetLastInputInfo, LASTINPUTINFO};

    let mut info = LASTINPUTINFO {
        cbSize: size_of::<LASTINPUTINFO>() as u32,
        dwTime: 0,
    };
    // Safety: `info` is a live local with its size set, as the call requires.
    unsafe { GetLastInputInfo(&mut info) }
        .as_bool()
        .then_some(info.dwTime)
}

/// Time since the last keyboard or mouse input, in ms.
#[cfg(windows)]
pub fn idle_ms() -> u64 {
    use windows::Win32::System::SystemInformation::GetTickCount;

    // Safety: the call has no preconditions and only returns a value.
    last_input_tick().map_or(0, |tick| {
        u64::from(unsafe { GetTickCount() }.wrapping_sub(tick))
    })
}

#[cfg(not(windows))]
fn foreground_app() -> Option<(String, String)> {
    None
}

#[cfg(not(windows))]
pub fn idle_ms() -> u64 {
    0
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
    fn tells_typing_from_the_mouse() {
        let typed = super::typed;
        let before = (100, 5, 5);
        assert!(typed(before, (200, 5, 5), false));
        assert!(!typed(before, (100, 5, 5), false)); // Nothing happened.
        assert!(!typed(before, (200, 9, 5), false)); // The mouse moved.
        assert!(!typed(before, (200, 5, 5), true)); // A click.
    }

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
