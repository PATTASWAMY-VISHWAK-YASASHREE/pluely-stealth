//! Stealth support.
//!
//! Keeps the Pluely windows out of screen shares, screen recordings and
//! screenshots so the overlay stays invisible to everyone else in the call.
//!
//! * On macOS this is the `NSWindow.sharingType = .none` behaviour, exposed by
//!   Tauri as `content_protected`.
//! * On Windows there is no equivalent in Tauri, so we talk to
//!   `SetWindowDisplayAffinity` with `WDA_EXCLUDEFROMCAPTURE` directly. It is
//!   supported from Windows 10 2004 and Windows 11.

use tauri::{AppHandle, Manager, Runtime, WebviewWindow};

#[cfg(target_os = "windows")]
mod capture {
    use std::ffi::c_void;

    #[link(name = "user32")]
    unsafe extern "system" {
        fn SetWindowDisplayAffinity(hwnd: *mut c_void, dwAffinity: u32) -> i32;
    }

    /// Render the window normally in captures.
    pub const WDA_NONE: u32 = 0x0000_0000;

    /// Exclude the window from screen capture entirely.
    pub const WDA_EXCLUDEFROMCAPTURE: u32 = 0x0000_0011;

    /// Returns true when the affinity was applied successfully.
    pub fn set_excluded(hwnd: *mut c_void, excluded: bool) -> bool {
        let affinity = if excluded {
            WDA_EXCLUDEFROMCAPTURE
        } else {
            WDA_NONE
        };

        // Safety: `hwnd` is a live window handle owned by Tauri.
        unsafe { SetWindowDisplayAffinity(hwnd, affinity) != 0 }
    }
}

/// Keeps the window out of screen captures when `excluded` is true.
pub fn set_capture_exclusion<R: Runtime>(
    window: &WebviewWindow<R>,
    excluded: bool,
) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        let hwnd = window
            .hwnd()
            .map_err(|e| format!("Failed to get window handle: {}", e))?;

        if capture::set_excluded(hwnd.0 as *mut std::ffi::c_void, excluded) {
            Ok(())
        } else {
            Err("SetWindowDisplayAffinity returned FALSE".to_string())
        }
    }

    #[cfg(not(target_os = "windows"))]
    {
        window
            .set_content_protected(excluded)
            .map_err(|e| format!("Failed to set content protected: {}", e))
    }
}

/// The capture overlay has to stay visible so the user can pick a region,
/// every other window is invisible to screen shares.
fn should_exclude(label: &str) -> bool {
    !label.starts_with("capture-overlay-")
}

/// Applies the capture exclusion to every window of the app except the
/// screenshot selection overlay.
pub fn apply_to_all<R: Runtime>(app: &AppHandle<R>, excluded: bool) {
    for (label, window) in app.webview_windows() {
        if !should_exclude(&label) {
            continue;
        }

        if let Err(e) = set_capture_exclusion(&window, excluded) {
            eprintln!("Failed to apply Windows capture exclusion: {}", e);
        }
    }
}

/// Tauri command to toggle the capture exclusion at runtime.
#[tauri::command]
pub fn set_stealth_mode<R: Runtime>(app: AppHandle<R>, enabled: bool) -> Result<(), String> {
    apply_to_all(&app, enabled);
    Ok(())
}
