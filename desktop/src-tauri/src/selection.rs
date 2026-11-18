//! Reads the text selected in the app that has the focus (US-22).
//!
//! Windows has no API that returns the selection of any app, so this does what a person would:
//! save the clipboard, press Ctrl+C, read the clipboard, put the old clipboard back.
//! https://learn.microsoft.com/en-us/windows/win32/dataxchg/clipboard-formats

/// Longest text sent to the popup: a look-up is for a word or a short phrase.
pub const MAX_CHARS: usize = 100;

/// Whitespace collapsed, cut to `MAX_CHARS`; `None` when nothing is left.
pub fn clean_selection(raw: &str) -> Option<String> {
    let collapsed = raw.split_whitespace().collect::<Vec<_>>().join(" ");
    let cut: String = collapsed.chars().take(MAX_CHARS).collect();
    let cut = cut.trim_end();
    (!cut.is_empty()).then(|| cut.to_string())
}

/// Formats whose data is a memory block (HGLOBAL) that can be copied and put back.
/// The others hold GDI handles (bitmap, metafile, palette), are drawn by their owner
/// (CF_OWNERDISPLAY, CF_DSP*) or are private handles the system does not manage.
/// Windows makes CF_BITMAP again from CF_DIB, so a copied image survives.
pub fn is_copyable_format(format: u32) -> bool {
    const CF_BITMAP: u32 = 2;
    const CF_METAFILEPICT: u32 = 3;
    const CF_PALETTE: u32 = 9;
    const CF_ENHMETAFILE: u32 = 14;
    const CF_OWNERDISPLAY: u32 = 0x80;
    const CF_DSPBITMAP: u32 = 0x82;
    const CF_DSPMETAFILEPICT: u32 = 0x83;
    const CF_DSPENHMETAFILE: u32 = 0x8E;
    const CF_PRIVATEFIRST: u32 = 0x200;
    const CF_PRIVATELAST: u32 = 0x2FF;
    let excluded = matches!(
        format,
        CF_BITMAP
            | CF_METAFILEPICT
            | CF_PALETTE
            | CF_ENHMETAFILE
            | CF_OWNERDISPLAY
            | CF_DSPBITMAP
            | CF_DSPMETAFILEPICT
            | CF_DSPENHMETAFILE
    );
    format != 0 && !excluded && !(CF_PRIVATEFIRST..=CF_PRIVATELAST).contains(&format)
}

/// CF_UNICODETEXT data (UTF-16, ends with a 0) as a string.
pub fn utf16_text(bytes: &[u8]) -> String {
    let units: Vec<u16> = bytes
        .chunks_exact(2)
        .map(|pair| u16::from_le_bytes([pair[0], pair[1]]))
        .take_while(|&unit| unit != 0)
        .collect();
    String::from_utf16_lossy(&units)
}

#[cfg(windows)]
pub use win::capture_selection;

#[cfg(windows)]
mod win {
    use super::{clean_selection, is_copyable_format, utf16_text};
    use std::thread::sleep;
    use std::time::{Duration, Instant};
    use windows::Win32::Foundation::{GlobalFree, HANDLE, HGLOBAL, HWND};
    use windows::Win32::System::DataExchange::{
        CloseClipboard, EmptyClipboard, EnumClipboardFormats, GetClipboardData,
        GetClipboardSequenceNumber, OpenClipboard, RegisterClipboardFormatW, SetClipboardData,
    };
    use windows::Win32::System::Memory::{GMEM_MOVEABLE, GlobalAlloc, GlobalLock, GlobalSize, GlobalUnlock};
    use windows::Win32::UI::Input::KeyboardAndMouse::{
        GetAsyncKeyState, INPUT, INPUT_0, INPUT_KEYBOARD, KEYBD_EVENT_FLAGS, KEYBDINPUT, KEYEVENTF_KEYUP,
        SendInput, VIRTUAL_KEY, VK_C, VK_CONTROL, VK_LWIN, VK_MENU, VK_RWIN, VK_SHIFT,
    };
    use windows::core::w;

    const CF_UNICODETEXT: u32 = 13;
    const POLL: Duration = Duration::from_millis(10);
    /// The shortcut's keys are still down when it fires: Ctrl+C sent with Shift down would be
    /// Ctrl+Shift+C (DevTools in Chrome). Wait for the person to let go.
    const KEYS_RELEASED_WAIT: Duration = Duration::from_millis(1500);
    /// Time the app has to answer Ctrl+C.
    const COPY_WAIT: Duration = Duration::from_millis(600);
    /// Another app may hold the clipboard open for a moment (the one that is copying).
    const OPEN_WAIT: Duration = Duration::from_millis(500);

    /// The clipboard, opened by `owner` and closed on drop.
    struct Open;

    impl Open {
        fn new(owner: HWND) -> Option<Open> {
            let start = Instant::now();
            loop {
                // A window is needed: with no owner, SetClipboardData fails after EmptyClipboard.
                if unsafe { OpenClipboard(Some(owner)) }.is_ok() {
                    return Some(Open);
                }
                if start.elapsed() > OPEN_WAIT {
                    return None;
                }
                sleep(POLL);
            }
        }

        fn read(&self, format: u32) -> Option<Vec<u8>> {
            let handle = unsafe { GetClipboardData(format) }.ok()?;
            let global = HGLOBAL(handle.0);
            let size = unsafe { GlobalSize(global) };
            let ptr = unsafe { GlobalLock(global) } as *const u8;
            if size == 0 || ptr.is_null() {
                return None;
            }
            let bytes = unsafe { std::slice::from_raw_parts(ptr, size) }.to_vec();
            let _ = unsafe { GlobalUnlock(global) };
            Some(bytes)
        }

        /// Every format that can be put back, in the order the owner offered them.
        fn read_all(&self) -> Vec<(u32, Vec<u8>)> {
            let mut saved = Vec::new();
            let mut format = 0;
            loop {
                format = unsafe { EnumClipboardFormats(format) };
                if format == 0 {
                    return saved;
                }
                if is_copyable_format(format) {
                    if let Some(bytes) = self.read(format) {
                        saved.push((format, bytes));
                    }
                }
            }
        }

        fn write(&self, format: u32, bytes: &[u8]) {
            let Ok(global) = (unsafe { GlobalAlloc(GMEM_MOVEABLE, bytes.len().max(1)) }) else {
                return;
            };
            let ptr = unsafe { GlobalLock(global) } as *mut u8;
            if ptr.is_null() {
                let _ = unsafe { GlobalFree(Some(global)) };
                return;
            }
            unsafe { std::ptr::copy_nonoverlapping(bytes.as_ptr(), ptr, bytes.len()) };
            let _ = unsafe { GlobalUnlock(global) };
            // On success the system owns the memory; on failure it is still ours.
            if unsafe { SetClipboardData(format, Some(HANDLE(global.0))) }.is_err() {
                let _ = unsafe { GlobalFree(Some(global)) };
            }
        }

        /// Puts the saved formats back. Marked so that Windows clipboard history (Win+V) and the
        /// cloud clipboard do not record them a second time.
        fn restore(&self, saved: &[(u32, Vec<u8>)]) {
            let _ = unsafe { EmptyClipboard() };
            if saved.is_empty() {
                return;
            }
            for (format, bytes) in saved {
                self.write(*format, bytes);
            }
            let no = 0u32.to_le_bytes();
            self.write(unsafe { RegisterClipboardFormatW(w!("CanIncludeInClipboardHistory")) }, &no);
            self.write(unsafe { RegisterClipboardFormatW(w!("CanUploadToCloudClipboard")) }, &no);
        }
    }

    impl Drop for Open {
        fn drop(&mut self) {
            let _ = unsafe { CloseClipboard() };
        }
    }

    fn any_modifier_down() -> bool {
        [VK_SHIFT, VK_CONTROL, VK_MENU, VK_LWIN, VK_RWIN]
            .iter()
            .any(|key| unsafe { GetAsyncKeyState(key.0 as i32) } < 0)
    }

    fn key(code: VIRTUAL_KEY, up: bool) -> INPUT {
        INPUT {
            r#type: INPUT_KEYBOARD,
            Anonymous: INPUT_0 {
                ki: KEYBDINPUT {
                    wVk: code,
                    wScan: 0,
                    dwFlags: if up { KEYEVENTF_KEYUP } else { KEYBD_EVENT_FLAGS(0) },
                    time: 0,
                    dwExtraInfo: 0,
                },
            },
        }
    }

    fn press_ctrl_c() -> bool {
        let inputs = [key(VK_CONTROL, false), key(VK_C, false), key(VK_C, true), key(VK_CONTROL, true)];
        let sent = unsafe { SendInput(&inputs, std::mem::size_of::<INPUT>() as i32) };
        sent as usize == inputs.len()
    }

    /// The selected text of the focused app, or `None` (nothing selected, keys held down,
    /// clipboard busy, or the app ignores Ctrl+C, e.g. an app running as administrator).
    /// `owner` is one of this app's windows. Blocks for up to about 3 s: call off the main thread.
    pub fn capture_selection(owner: isize) -> Option<String> {
        let owner = HWND(owner as *mut core::ffi::c_void);

        let start = Instant::now();
        while any_modifier_down() {
            if start.elapsed() > KEYS_RELEASED_WAIT {
                return None;
            }
            sleep(POLL);
        }

        let saved = Open::new(owner)?.read_all();
        let before = unsafe { GetClipboardSequenceNumber() };
        if !press_ctrl_c() {
            return None;
        }
        let start = Instant::now();
        while unsafe { GetClipboardSequenceNumber() } == before {
            if start.elapsed() > COPY_WAIT {
                // Nothing was copied: the clipboard was not touched, nothing to put back.
                return None;
            }
            sleep(POLL);
        }

        let clipboard = Open::new(owner)?;
        let text = clipboard.read(CF_UNICODETEXT).map(|bytes| utf16_text(&bytes));
        clipboard.restore(&saved);
        drop(clipboard);
        text.and_then(|t| clean_selection(&t))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cleans_the_selection() {
        assert_eq!(clean_selection("  maison \r\n"), Some("maison".into()));
        assert_eq!(clean_selection("l'ami\t de\n\nPierre"), Some("l'ami de Pierre".into()));
        assert_eq!(clean_selection(" \r\n\t "), None);
        assert_eq!(clean_selection(""), None);
    }

    #[test]
    fn cuts_long_text_by_characters() {
        let long = "é".repeat(MAX_CHARS + 20);
        assert_eq!(clean_selection(&long).unwrap().chars().count(), MAX_CHARS);
        // No trailing space when the cut falls after a word.
        let words = format!("{} b", "a".repeat(MAX_CHARS - 1));
        assert_eq!(clean_selection(&words), Some("a".repeat(MAX_CHARS - 1)));
    }

    #[test]
    fn keeps_memory_formats_only() {
        for format in [1, 7, 8, 13, 15, 16, 17, 0xC000, 0xC123, 0x300, 0x3FF] {
            assert!(is_copyable_format(format), "{format:#x} should be kept");
        }
        for format in [0, 2, 3, 9, 14, 0x80, 0x82, 0x83, 0x8E, 0x200, 0x2FF] {
            assert!(!is_copyable_format(format), "{format:#x} should be skipped");
        }
    }

    #[test]
    fn reads_utf16_text_up_to_the_terminator() {
        let mut bytes: Vec<u8> = "fenêtre".encode_utf16().flat_map(u16::to_le_bytes).collect();
        bytes.extend([0, 0, 0x41, 0]); // terminator, then garbage
        assert_eq!(utf16_text(&bytes), "fenêtre");
        assert_eq!(utf16_text(&[0x41]), ""); // odd byte count
    }
}
