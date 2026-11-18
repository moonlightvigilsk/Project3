//! The look-up popup (US-22): a small window without frame, always on top, shown next to the
//! mouse pointer with the text selected in another app. It is created hidden at start-up
//! (tauri.conf.json, label "popup") and hidden again when it loses the focus (lib.rs).
use serde::Serialize;
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, Runtime, State};

pub const POPUP: &str = "popup";
/// Sent to the popup page with a `PopupRequest` each time the shortcut is used.
pub const LOOKUP_EVENT: &str = "popup:lookup";
/// Logical size: the `width` and `height` of the popup window in tauri.conf.json.
const WIDTH: f64 = 400.0;
const HEIGHT: f64 = 480.0;
/// Space between the mouse pointer and the popup (logical px).
const GAP: f64 = 12.0;

/// A screen rectangle in physical pixels (a monitor's work area: without the taskbar).
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Area {
    pub x: i32,
    pub y: i32,
    pub width: i32,
    pub height: i32,
}

/// Top-left corner of the popup: below and right of the pointer; above or left of it when
/// there is no room; always inside `area` (at its top-left when the popup is larger).
pub fn place(pointer: (i32, i32), size: (i32, i32), gap: i32, area: Area) -> (i32, i32) {
    fn axis(pointer: i32, len: i32, gap: i32, start: i32, span: i32) -> i32 {
        let end = start + span;
        let mut pos = pointer + gap;
        if pos + len > end {
            pos = pointer - gap - len;
        }
        pos.min(end - len).max(start)
    }
    (
        axis(pointer.0, size.0, gap, area.x, area.width),
        axis(pointer.1, size.1, gap, area.y, area.height),
    )
}

/// What the popup shows. `seq` changes on every use of the shortcut, even with the same text.
#[derive(Clone, Debug, Default, Serialize)]
pub struct PopupRequest {
    pub seq: u64,
    /// The selected text, cleaned (selection.rs); `None` when nothing could be read.
    pub text: Option<String>,
}

#[derive(Default)]
pub struct PopupState {
    request: Mutex<PopupRequest>,
    /// A capture is running: a second press would fight over the clipboard.
    busy: AtomicBool,
}

/// The last request, for a popup page that (re)loads after the event was sent.
#[tauri::command]
pub fn popup_request(state: State<'_, PopupState>) -> PopupRequest {
    state.request.lock().unwrap().clone()
}

/// The look-up shortcut was pressed: read the selection off the main thread, then show the popup.
pub fn on_shortcut<R: Runtime>(app: &AppHandle<R>) {
    let state = app.state::<PopupState>();
    if state.busy.swap(true, Ordering::SeqCst) {
        return;
    }
    let owner = app
        .get_webview_window(POPUP)
        .and_then(|window| window.hwnd().ok())
        .map(|hwnd| hwnd.0 as isize);
    let app = app.clone();
    std::thread::spawn(move || {
        let text = owner.and_then(crate::selection::capture_selection);
        let state = app.state::<PopupState>();
        let request = {
            let mut request = state.request.lock().unwrap();
            request.seq += 1;
            request.text = text;
            request.clone()
        };
        if let Err(error) = show(&app, &request) {
            eprintln!("popup: {error}");
        }
        state.busy.store(false, Ordering::SeqCst);
    });
}

fn show<R: Runtime>(app: &AppHandle<R>, request: &PopupRequest) -> tauri::Result<()> {
    let Some(window) = app.get_webview_window(POPUP) else {
        return Ok(());
    };
    let pointer = app.cursor_position()?;
    let monitor = match app.monitor_from_point(pointer.x, pointer.y)? {
        Some(monitor) => Some(monitor),
        None => app.primary_monitor()?,
    };
    if let Some(monitor) = monitor {
        // Sizes in the pixels of the monitor the popup goes to (each monitor has its own scale).
        let scale = monitor.scale_factor();
        let px = |logical: f64| (logical * scale).round() as i32;
        let work = monitor.work_area();
        let area = Area {
            x: work.position.x,
            y: work.position.y,
            width: work.size.width as i32,
            height: work.size.height as i32,
        };
        let (x, y) = place(
            (pointer.x.round() as i32, pointer.y.round() as i32),
            (px(WIDTH), px(HEIGHT)),
            px(GAP),
            area,
        );
        window.set_position(PhysicalPosition::new(x, y))?;
    }
    app.emit_to(POPUP, LOOKUP_EVENT, request)?;
    window.show()?;
    window.set_focus()?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    const SCREEN: Area = Area { x: 0, y: 0, width: 1920, height: 1040 };

    #[test]
    fn below_right_of_the_pointer() {
        assert_eq!(place((500, 300), (400, 480), 12, SCREEN), (512, 312));
    }

    #[test]
    fn left_of_the_pointer_near_the_right_edge() {
        assert_eq!(place((1800, 300), (400, 480), 12, SCREEN), (1388, 312));
    }

    #[test]
    fn above_the_pointer_near_the_bottom() {
        assert_eq!(place((500, 900), (400, 480), 12, SCREEN), (512, 408));
    }

    #[test]
    fn inside_the_area_when_neither_side_fits() {
        // Pointer in the middle of a short screen: below leaves the bottom, above leaves the top.
        let short = Area { x: 0, y: 0, width: 1920, height: 600 };
        assert_eq!(place((500, 300), (400, 480), 12, short), (512, 0));
        // Larger than the area: top-left corner of the area.
        let tiny = Area { x: 0, y: 0, width: 300, height: 300 };
        assert_eq!(place((100, 100), (400, 480), 12, tiny), (0, 0));
    }

    #[test]
    fn monitor_left_of_the_primary_one() {
        // Second monitor at negative x, scale 1.5 (sizes already in its pixels).
        let left = Area { x: -2880, y: 0, width: 2880, height: 1560 };
        assert_eq!(place((-100, 50), (600, 720), 18, left), (-718, 68));
        assert_eq!(place((-2870, 1550), (600, 720), 18, left), (-2852, 812));
    }
}
