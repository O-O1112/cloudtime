#[derive(Debug, Clone)]
pub struct ForegroundSample {
    pub app_name: String,
    pub window_title: String,
    pub idle_seconds: u32,
}

pub fn sanitize_window_title(app_name: &str, raw_title: &str, redact_keywords: &[String]) -> String {
    let app_l = app_name.to_lowercase();
    let title_l = raw_title.to_lowercase();

    for kw in redact_keywords {
        let kw_clean = kw.trim().to_lowercase();
        if !kw_clean.is_empty() && (app_l.contains(&kw_clean) || title_l.contains(&kw_clean)) {
            return "[已遮罩]".to_string();
        }
    }

    let trimmed = raw_title.trim();
    if trimmed.is_empty() {
        app_name.to_string()
    } else {
        trimmed.chars().take(180).collect()
    }
}

#[cfg(windows)]
pub fn sample_foreground(redact_keywords: &[String]) -> ForegroundSample {
    use std::ffi::OsString;
    use std::os::windows::ffi::OsStringExt;
    use std::path::Path;
    use windows_sys::Win32::Foundation::{CloseHandle, BOOL, HWND, LPARAM};
    use windows_sys::Win32::System::SystemInformation::GetTickCount;
    use windows_sys::Win32::System::Threading::{
        OpenProcess, QueryFullProcessImageNameW, PROCESS_QUERY_LIMITED_INFORMATION,
    };
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{GetLastInputInfo, LASTINPUTINFO};
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        EnumChildWindows, GetForegroundWindow, GetWindowTextW, GetWindowThreadProcessId,
    };

    unsafe fn process_exe_from_pid(pid: u32) -> Option<String> {
        if pid == 0 {
            return None;
        }
        let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
        if handle.is_null() {
            return None;
        }
        let mut buf = vec![0u16; 512];
        let mut len = buf.len() as u32;
        let ok = QueryFullProcessImageNameW(handle, 0, buf.as_mut_ptr(), &mut len);
        CloseHandle(handle);
        if ok == 0 || len == 0 {
            return None;
        }
        let full = OsString::from_wide(&buf[..len as usize])
            .to_string_lossy()
            .to_string();
        Path::new(&full)
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
    }

    unsafe extern "system" fn child_pid_callback(hwnd: HWND, lparam: LPARAM) -> BOOL {
        let state = &mut *(lparam as *mut (u32, u32));
        let mut child_pid = 0u32;
        GetWindowThreadProcessId(hwnd, &mut child_pid);
        if child_pid != 0 && child_pid != state.0 {
            state.1 = child_pid;
            return 0; // stop enumerating
        }
        1
    }

    unsafe {
        let mut lii = LASTINPUTINFO {
            cbSize: std::mem::size_of::<LASTINPUTINFO>() as u32,
            dwTime: 0,
        };
        let idle_seconds = if GetLastInputInfo(&mut lii) != 0 {
            let now_tick = GetTickCount();
            now_tick.wrapping_sub(lii.dwTime) / 1000
        } else {
            0
        };

        let hwnd = GetForegroundWindow();
        if hwnd.is_null() {
            return ForegroundSample {
                app_name: "Desktop".to_string(),
                window_title: "桌面".to_string(),
                idle_seconds,
            };
        }

        let mut pid = 0u32;
        GetWindowThreadProcessId(hwnd, &mut pid);
        let mut app_name = process_exe_from_pid(pid).unwrap_or_else(|| "Unknown".to_string());

        if app_name.eq_ignore_ascii_case("ApplicationFrameHost.exe") {
            let mut child_state = (pid, 0u32);
            EnumChildWindows(
                hwnd,
                Some(child_pid_callback),
                &mut child_state as *mut (u32, u32) as LPARAM,
            );
            if child_state.1 != 0 {
                if let Some(real_app) = process_exe_from_pid(child_state.1) {
                    app_name = real_app;
                }
            }
        }

        let mut title_buf = vec![0u16; 512];
        let title_len = GetWindowTextW(hwnd, title_buf.as_mut_ptr(), title_buf.len() as i32);
        let raw_title = if title_len > 0 {
            OsString::from_wide(&title_buf[..title_len as usize])
                .to_string_lossy()
                .to_string()
        } else {
            String::new()
        };

        let window_title = sanitize_window_title(&app_name, &raw_title, redact_keywords);
        ForegroundSample {
            app_name,
            window_title,
            idle_seconds,
        }
    }
}

#[cfg(not(windows))]
pub fn sample_foreground(_redact_keywords: &[String]) -> ForegroundSample {
    ForegroundSample {
        app_name: "Code.exe".to_string(),
        window_title: "CloudTime".to_string(),
        idle_seconds: 0,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_sensitive_title_redaction() {
        let kws = vec![
            "1password".to_string(),
            "inprivate".to_string(),
            "無痕".to_string(),
            "銀行".to_string(),
        ];
        assert_eq!(
            sanitize_window_title("chrome.exe", "網路銀行轉帳 - Chrome", &kws),
            "[已遮罩]"
        );
        assert_eq!(
            sanitize_window_title("1Password.exe", "Master Vault", &kws),
            "[已遮罩]"
        );
        assert_eq!(
            sanitize_window_title("msedge.exe", "[InPrivate] Private Tab", &kws),
            "[已遮罩]"
        );
        assert_eq!(
            sanitize_window_title("Code.exe", "main.rs - cloudtime", &kws),
            "main.rs - cloudtime"
        );
    }
}
