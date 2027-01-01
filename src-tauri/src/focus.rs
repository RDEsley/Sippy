//! Detects when the user should not be disturbed or isn't there, and reads the
//! local clock.

use std::sync::Mutex;

/// Without any keyboard or mouse input for this long, the user is away: a
/// pending reminder waits for them instead of escalating to an empty room, and
/// the pet leaves the cursor alone.
const AWAY_AFTER_MS: u64 = 5 * 60 * 1000;
/// An input this close to one of our own cursor moves (before and after it, in
/// ms) may just be that move. It's done by the UI thread, so it can take a bit.
const OUR_MOVE_MS: (u32, u32) = (100, 250);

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

/// An input this close to a turn of the wheel (ms) belongs to the scrolling.
const SCROLL_MS: u32 = 300;
/// An input has to be this old (ms) to be judged: the wheel is heard from a
/// little after Windows has counted it as input.
const JUDGE_AFTER_MS: u32 = 30;

/// When the last input was, and where the cursor was.
type Reading = (u32, i32, i32);

/// When the mouse wheel last turned, in Windows ticks.
static WHEEL: Mutex<Option<u32>> = Mutex::new(None);

/// Whether the user typed since the last call (0 or 1). It never looks at the
/// keyboard: Windows says when the last input was, and an input that neither
/// moved the mouse, pressed its buttons nor turned its wheel is taken for
/// typing.
#[tauri::command]
#[cfg(windows)]
pub fn key_presses() -> u32 {
    use std::sync::Once;
    use windows::Win32::Foundation::POINT;
    use windows::Win32::System::SystemInformation::GetTickCount;
    use windows::Win32::UI::Input::KeyboardAndMouse::GetAsyncKeyState;
    use windows::Win32::UI::WindowsAndMessaging::GetCursorPos;

    /// The last reading, and whether there was a click since.
    static LAST: Mutex<(Option<Reading>, bool)> = Mutex::new((None, false));
    static WATCH_WHEEL: Once = Once::new();
    WATCH_WHEEL.call_once(|| {
        std::thread::spawn(watch_wheel);
    });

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
    let mut last = LAST.lock().unwrap();
    last.1 |= clicks > 0;
    // Too fresh to tell from the wheel: the next call judges it.
    // Safety: the call has no preconditions and only returns a value.
    if unsafe { GetTickCount() }.wrapping_sub(input) < JUDGE_AFTER_MS {
        return 0;
    }
    let now = (input, cursor.x, cursor.y);
    let (before, clicked) = std::mem::replace(&mut *last, (Some(now), false));
    let scrolled = is_scroll(input, *WHEEL.lock().unwrap());
    u32::from(before.is_some_and(|before| typed(before, now, clicked || scrolled)))
}

/// Notes when the mouse wheel turns, for as long as the app runs. Windows is
/// asked for a copy of the mouse's input only (never the keyboard's). Unlike
/// with a hook, the mouse never waits for us. Without it (Windows said no),
/// scrolling just looks like typing.
#[cfg(windows)]
fn watch_wheel() {
    use std::time::Duration;
    use windows::Win32::UI::Input::{RAWINPUTDEVICE, RIDEV_INPUTSINK, RegisterRawInputDevices};
    use windows::Win32::UI::WindowsAndMessaging::{
        CreateWindowExW, DispatchMessageW, GetMessageW, HWND_MESSAGE, MSG, PM_REMOVE, PeekMessageW,
        WINDOW_EX_STYLE, WINDOW_STYLE, WM_INPUT,
    };
    use windows::core::w;

    // Safety: the window is made, used and read from this thread only, and
    // every pointer refers to a live local.
    unsafe {
        // Never on screen: it only receives messages.
        let Ok(window) = CreateWindowExW(
            WINDOW_EX_STYLE(0),
            w!("STATIC"),
            w!(""),
            WINDOW_STYLE(0),
            0,
            0,
            0,
            0,
            Some(HWND_MESSAGE),
            None,
            None,
            None,
        ) else {
            return;
        };
        let mouse = RAWINPUTDEVICE {
            usUsagePage: 0x01, // Generic desktop...
            usUsage: 0x02,     // ...mouse.
            dwFlags: RIDEV_INPUTSINK,
            hwndTarget: window,
        };
        if RegisterRawInputDevices(&[mouse], size_of::<RAWINPUTDEVICE>() as u32).is_err() {
            return;
        }

        let mut message = MSG::default();
        // Sleeps for as long as the mouse is still.
        while GetMessageW(&mut message, None, 0, 0).0 > 0 {
            loop {
                if message.message == WM_INPUT && is_wheel(message.lParam) {
                    *WHEEL.lock().unwrap() = Some(message.time);
                }
                DispatchMessageW(&message);
                if !PeekMessageW(&mut message, None, 0, 0, PM_REMOVE).as_bool() {
                    break;
                }
            }
            // A gaming mouse reports up to 8000 times a second: take them in
            // batches instead of waking up for each.
            std::thread::sleep(Duration::from_millis(10));
        }
    }
}

/// Whether a `WM_INPUT` message is about the wheel (up, down or sideways).
#[cfg(windows)]
fn is_wheel(input: windows::Win32::Foundation::LPARAM) -> bool {
    use windows::Win32::UI::Input::{
        GetRawInputData, HRAWINPUT, RAWINPUT, RAWINPUTHEADER, RID_INPUT, RIM_TYPEMOUSE,
    };
    use windows::Win32::UI::WindowsAndMessaging::{RI_MOUSE_HWHEEL, RI_MOUSE_WHEEL};

    let mut raw = RAWINPUT::default();
    let mut size = size_of::<RAWINPUT>() as u32;
    // Safety: `raw` is a live local of the size passed, and the part of the
    // union that is read is the one its type says.
    unsafe {
        let read = GetRawInputData(
            HRAWINPUT(input.0 as _),
            RID_INPUT,
            Some((&raw mut raw).cast()),
            &mut size,
            size_of::<RAWINPUTHEADER>() as u32,
        );
        if read == 0 || read == u32::MAX || raw.header.dwType != RIM_TYPEMOUSE.0 {
            return false;
        }
        let flags = u32::from(raw.data.mouse.Anonymous.Anonymous.usButtonFlags);
        flags & (RI_MOUSE_WHEEL | RI_MOUSE_HWHEEL) != 0
    }
}

/// Whether the last input was the wheel turning, or came along with it.
#[cfg_attr(not(windows), allow(dead_code))]
fn is_scroll(input: u32, wheel: Option<u32>) -> bool {
    // Wrapping: Windows ticks start over every 49 days.
    wheel.is_some_and(|wheel| (input.wrapping_sub(wheel) as i32).unsigned_abs() <= SCROLL_MS)
}

/// Something was pressed, and it wasn't the mouse. Each reading is when the
/// last input was, and where the cursor was; `mouse` is whether its buttons or
/// its wheel were used.
#[cfg_attr(not(windows), allow(dead_code))]
fn typed(before: Reading, now: Reading, mouse: bool) -> bool {
    before.0 != now.0 && (before.1, before.2) == (now.1, now.2) && !mouse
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

/// Tells the user's input from the pet moving the cursor, which Windows may
/// count as input too. All times are Windows ticks.
#[cfg_attr(not(windows), allow(dead_code))]
struct Presence {
    /// The last input looked at, anyone's.
    last_input: Option<u32>,
    /// When the user was last there.
    seen_at: u32,
    /// When the pet last moved the cursor.
    our_move: Option<u32>,
}

#[cfg_attr(not(windows), allow(dead_code))]
impl Presence {
    /// How long the user has been gone at `now`, with the last input at `input`.
    fn idle(&mut self, input: u32, now: u32) -> u64 {
        if self.last_input != Some(input) {
            if self.last_input.is_none() || !self.is_ours(input) {
                self.seen_at = input;
            }
            self.last_input = Some(input);
        }
        u64::from(now.wrapping_sub(self.seen_at))
    }

    /// Whether an input may be our own move. One of the user's at the very
    /// same time is missed, but the pet is never at it for long.
    fn is_ours(&self, input: u32) -> bool {
        let (before, after) = OUR_MOVE_MS;
        self.our_move
            .is_some_and(|at| input.wrapping_sub(at).wrapping_add(before) <= before + after)
    }
}

static PRESENCE: Mutex<Presence> = Mutex::new(Presence {
    last_input: None,
    seen_at: 0,
    our_move: None,
});

/// Time since the user's last keyboard or mouse input, in ms.
#[cfg(windows)]
pub fn idle_ms() -> u64 {
    use windows::Win32::System::SystemInformation::GetTickCount;

    let mut presence = PRESENCE.lock().unwrap();
    last_input_tick().map_or(0, |input| {
        // Safety: the call has no preconditions and only returns a value.
        presence.idle(input, unsafe { GetTickCount() })
    })
}

/// Call right before moving the cursor, so it doesn't pass for the user.
#[cfg(windows)]
pub fn moving_cursor() {
    use windows::Win32::System::SystemInformation::GetTickCount;

    // Whatever the user did until now still counts as theirs.
    idle_ms();
    // Safety: the call has no preconditions and only returns a value.
    PRESENCE.lock().unwrap().our_move = Some(unsafe { GetTickCount() });
}

/// The user is surely there: they're pulling at the cursor the pet is holding.
#[cfg(windows)]
pub fn user_seen() {
    use windows::Win32::System::SystemInformation::GetTickCount;

    // Safety: the call has no preconditions and only returns a value.
    PRESENCE.lock().unwrap().seen_at = unsafe { GetTickCount() };
}

/// Nobody has been at the computer for a while.
pub fn user_is_away() -> bool {
    idle_ms() >= AWAY_AFTER_MS
}

#[cfg(not(windows))]
fn foreground_app() -> Option<(String, String)> {
    None
}

#[cfg(not(windows))]
pub fn idle_ms() -> u64 {
    0
}

#[cfg(not(windows))]
pub fn moving_cursor() {}

#[cfg(not(windows))]
pub fn user_seen() {}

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
    use super::{AWAY_AFTER_MS, Presence, in_window, is_scroll};

    fn presence() -> Presence {
        Presence {
            last_input: None,
            seen_at: 0,
            our_move: None,
        }
    }

    #[test]
    fn the_pet_moving_the_cursor_does_not_pass_for_the_user() {
        let mut presence = presence();
        assert_eq!(presence.idle(1_000, 1_000), 0);
        // A move every second for ten minutes, each counted as input.
        for second in 2..=600 {
            let at = second * 1_000;
            presence.our_move = Some(at);
            assert_eq!(presence.idle(at + 16, at + 20), u64::from(at + 20 - 1_000));
        }
        assert!(presence.idle(600_016, 600_500) >= AWAY_AFTER_MS);
        // Back at the computer: noticed with the first input.
        assert_eq!(presence.idle(601_000, 601_010), 10);
    }

    #[test]
    fn input_between_two_moves_is_the_users() {
        let mut presence = presence();
        presence.idle(1_000, 1_000);
        presence.our_move = Some(50_000);
        assert_eq!(presence.idle(52_000, 52_100), 100);
        // And it still is after the next move.
        presence.our_move = Some(52_050);
        assert_eq!(presence.idle(52_000, 52_200), 200);
    }

    #[test]
    fn being_away_works_while_the_ticks_start_over() {
        let mut presence = presence();
        presence.idle(u32::MAX - 999, u32::MAX - 999);
        presence.our_move = Some(u32::MAX);
        assert_eq!(presence.idle(20, 1_000), 2_000);
    }

    #[test]
    fn scrolling_is_not_typing() {
        assert!(is_scroll(5_000, Some(5_000)));
        assert!(is_scroll(5_000, Some(4_990)));
        assert!(is_scroll(5_000, Some(5_015)));
        assert!(!is_scroll(5_000, Some(3_000)), "typing after a scroll");
        assert!(!is_scroll(5_000, None));
        assert!(is_scroll(10, Some(u32::MAX - 10)), "ticks start over");
        assert!(!super::typed(
            (100, 5, 5),
            (5_000, 5, 5),
            is_scroll(5_000, Some(5_000))
        ));
    }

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
