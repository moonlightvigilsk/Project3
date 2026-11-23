//! The global look-up shortcut (US-22), registered with the operating system
//! (tauri-plugin-global-shortcut, RegisterHotKey on Windows): it works in every app.
use serde::Serialize;
use std::sync::Mutex;
use tauri::{AppHandle, Manager, Runtime, State};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut};

/// Key names as `KeyboardEvent.code`, but registered as Windows virtual keys (`KeyD` → VK_D, the key
/// labelled D in the current layout: the same key on QWERTY and AZERTY).
pub const DEFAULT_SHORTCUT: &str = "Ctrl+Shift+KeyD";

/// What the Settings tab shows.
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ShortcutStatus {
    pub shortcut: String,
    pub registered: bool,
    /// Why it is not registered (taken by another app, invalid keys).
    pub error: Option<String>,
}

pub struct ShortcutState(Mutex<ShortcutStatus>);

impl Default for ShortcutState {
    fn default() -> Self {
        ShortcutState(Mutex::new(ShortcutStatus {
            shortcut: DEFAULT_SHORTCUT.into(),
            registered: false,
            error: None,
        }))
    }
}

/// Registers `shortcut` as the look-up shortcut (replacing the current one) and remembers the result.
pub fn register<R: Runtime>(app: &AppHandle<R>, shortcut: &str) -> ShortcutStatus {
    let state = app.state::<ShortcutState>();
    let mut status = state.0.lock().unwrap();
    let manager = app.global_shortcut();
    if let Ok(current) = status.shortcut.parse::<Shortcut>() {
        if status.registered {
            let _ = manager.unregister(current);
        }
    }
    let result = shortcut
        .parse::<Shortcut>()
        .map_err(|e| e.to_string())
        .and_then(|parsed| manager.register(parsed).map_err(|e| e.to_string()));
    *status = ShortcutStatus {
        shortcut: shortcut.into(),
        registered: result.is_ok(),
        error: result.err(),
    };
    status.clone()
}

#[tauri::command]
pub fn lookup_shortcut_status(state: State<'_, ShortcutState>) -> ShortcutStatus {
    state.0.lock().unwrap().clone()
}

/// Settings tab: use `shortcut` from now on. If it cannot be registered (taken by another app),
/// the previous one is registered again and the reason is returned; nothing is saved here (the
/// page saves the setting once this succeeds).
#[tauri::command]
pub fn set_lookup_shortcut<R: Runtime>(app: AppHandle<R>, shortcut: String) -> Result<ShortcutStatus, String> {
    if !is_allowed(&shortcut) {
        return Err(format!("not an allowed look-up shortcut: {shortcut}"));
    }
    let previous = app.state::<ShortcutState>().0.lock().unwrap().clone();
    if previous.registered && previous.shortcut == shortcut {
        return Ok(previous);
    }
    let status = register(&app, &shortcut);
    if status.registered {
        return Ok(status);
    }
    register(&app, &previous.shortcut);
    Err(status.error.unwrap_or_default())
}

/// The rule of the Settings tab (`isValidShortcut` in desktop/src/shortcuts.ts), checked again here
/// so that no saved value can take Ctrl+C or Alt+F4 from every app: "Ctrl" or "Alt" (not both),
/// then "Shift" if present, in this order; the key is a letter, a digit, F1–F12 or one of a few
/// keys that are the same in every layout; without Shift it must be F1–F12; never Alt+F4.
pub fn is_allowed(shortcut: &str) -> bool {
    let mut parts: Vec<&str> = shortcut.split('+').collect();
    let Some(key) = parts.pop() else { return false };
    let has = |name: &str| parts.contains(&name);
    let (ctrl, alt, shift) = (has("Ctrl"), has("Alt"), has("Shift"));
    let canonical: Vec<&str> = [(ctrl, "Ctrl"), (alt, "Alt"), (shift, "Shift")]
        .into_iter()
        .filter_map(|(on, name)| on.then_some(name))
        .collect();
    let function = (1..=12).any(|n| key == format!("F{n}"));
    // "Key" + one of A–Z, "Digit" + one of 0–9.
    let one_byte = |prefix: &str, ok: fn(&u8) -> bool| key.strip_prefix(prefix).is_some_and(|r| r.len() == 1 && ok(&r.as_bytes()[0]));
    let main = function
        || one_byte("Key", u8::is_ascii_uppercase)
        || one_byte("Digit", u8::is_ascii_digit)
        || ["Space", "Insert", "Home", "End", "PageUp", "PageDown"].contains(&key);
    canonical == parts && ctrl != alt && main && (shift || function) && !(alt && key == "F4")
}

/// The shortcut saved in the settings (`lookupShortcut`, desktop/src/settings.ts), if it is one.
pub fn saved_shortcut(settings: Option<serde_json::Value>) -> Option<String> {
    let value = settings?.get("lookupShortcut")?.as_str()?.to_string();
    (is_allowed(&value) && value.parse::<Shortcut>().is_ok()).then_some(value)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn reads_the_saved_shortcut() {
        assert_eq!(saved_shortcut(Some(json!({ "lookupShortcut": "Alt+Shift+KeyL" }))), Some("Alt+Shift+KeyL".into()));
        assert_eq!(saved_shortcut(Some(json!({ "lookupShortcut": "Ctrl+Shift+F9" }))), Some("Ctrl+Shift+F9".into()));
    }

    #[test]
    fn ignores_missing_or_broken_settings() {
        assert_eq!(saved_shortcut(None), None);
        assert_eq!(saved_shortcut(Some(json!({ "uiLanguage": "fr" }))), None);
        assert_eq!(saved_shortcut(Some(json!({ "lookupShortcut": 42 }))), None);
        assert_eq!(saved_shortcut(Some(json!({ "lookupShortcut": "Ctrl+Nope" }))), None);
        assert_eq!(saved_shortcut(Some(json!("not an object"))), None);
    }

    #[test]
    fn ignores_saved_shortcuts_the_settings_would_refuse() {
        // Parseable, but would take Ctrl+C or Alt+F4 from every app (file edited by hand, other version).
        for refused in ["Ctrl+KeyC", "Alt+F4", "Alt+Shift+F4", "Ctrl+Alt+KeyD", "Shift+Ctrl+KeyD", "Ctrl+Shift+Semicolon", "Super+Shift+KeyD"] {
            assert_eq!(saved_shortcut(Some(json!({ "lookupShortcut": refused }))), None, "{refused}");
        }
    }

    #[test]
    fn same_rule_as_the_settings_tab() {
        // The cases of desktop/src/__tests__/shortcuts.test.ts ("checks saved shortcuts the same way").
        for ok in ["Ctrl+Shift+KeyD", "Alt+F9", "Alt+Shift+KeyL", "Ctrl+F4", "Ctrl+Shift+Digit5", "Ctrl+Shift+PageUp", "Ctrl+Shift+Space"] {
            assert!(is_allowed(ok), "{ok} should be allowed");
        }
        for refused in ["Ctrl+KeyC", "Shift+Ctrl+KeyD", "Ctrl+Ctrl+KeyD", "Ctrl+Alt+KeyD", "KeyD", "Alt+F4", "Alt+Shift+F4", "Ctrl+Shift+Semicolon", "Ctrl+Shift+Keyd", "Ctrl+Shift+F13", ""] {
            assert!(!is_allowed(refused), "{refused} should be refused");
        }
        assert!(is_allowed(DEFAULT_SHORTCUT));
    }

    #[test]
    fn the_default_shortcut_parses() {
        assert!(DEFAULT_SHORTCUT.parse::<Shortcut>().is_ok());
    }
}
