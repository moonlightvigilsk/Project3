//! The global look-up shortcut (US-22), registered with the operating system
//! (tauri-plugin-global-shortcut, RegisterHotKey on Windows): it works in every app.
use serde::Serialize;
use std::sync::Mutex;
use tauri::{AppHandle, Manager, Runtime, State};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut};

/// Physical keys (`KeyD` is the D key on QWERTY and AZERTY), as `KeyboardEvent.code`.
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

/// The shortcut saved in the settings (`lookupShortcut`, desktop/src/settings.ts), if it is one.
pub fn saved_shortcut(settings: Option<serde_json::Value>) -> Option<String> {
    let value = settings?.get("lookupShortcut")?.as_str()?.to_string();
    value.parse::<Shortcut>().is_ok().then_some(value)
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
    fn the_default_shortcut_parses() {
        assert!(DEFAULT_SHORTCUT.parse::<Shortcut>().is_ok());
    }
}
