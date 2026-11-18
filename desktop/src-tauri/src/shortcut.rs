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
