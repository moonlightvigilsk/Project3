// Desktop app (US-21). The logic lives in TypeScript (desktop/src, packages/core); Rust hosts the
// windows and the plugins, and does what needs the operating system: the global look-up
// shortcut, reading the selection of other apps and placing the popup (US-22).
mod popup;
mod selection;
mod shortcut;

use tauri::{Manager, WebviewWindowBuilder, WindowEvent};
use tauri_plugin_global_shortcut::ShortcutState as KeyState;
use tauri_plugin_store::StoreBuilder;

/// The only store file of the app, in the app data folder. Rust opens it; the windows only get
/// it with `getStore` (desktop/src/platform/tauri-store.ts). They have no `store:allow-load`,
/// so they cannot open or create other files (the plugin accepts any path, even absolute ones).
pub const LOCAL_STORE: &str = "local.json";

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                // One shortcut for now (US-23 adds the check shortcut).
                .with_handler(|app, _shortcut, event| {
                    if event.state == KeyState::Pressed {
                        popup::on_shortcut(app);
                    }
                })
                .build(),
        )
        .manage(popup::PopupState::default())
        .manage(shortcut::ShortcutState::default())
        .setup(|app| {
            // The adapter calls save() after each write: no auto-save timer.
            let local = StoreBuilder::new(app, LOCAL_STORE).disable_auto_save().build()?;
            let saved = shortcut::saved_shortcut(local.get("settings"));
            shortcut::register(app.handle(), saved.as_deref().unwrap_or(shortcut::DEFAULT_SHORTCUT));
            // The windows are built last, once the store and the shortcut status exist. Tauri
            // builds the windows of tauri.conf.json before this hook, and a page that asked for
            // them that early got nothing ("not opened by the app", "not registered"). So they
            // are `"create": false` there.
            for config in app.config().app.windows.clone() {
                WebviewWindowBuilder::from_config(app.handle(), &config)?.build()?;
            }
            Ok(())
        })
        .on_window_event(|window, event| match (window.label(), event) {
            // Clicking elsewhere (or Alt+Tab) puts the popup away.
            (popup::POPUP, WindowEvent::Focused(false)) => {
                let _ = window.hide();
            }
            // Alt+F4 in the popup would destroy it, and the shortcut would show nothing until the
            // app restarts. The popup is made once at start-up: hide it instead.
            (popup::POPUP, WindowEvent::CloseRequested { api, .. }) => {
                api.prevent_close();
                let _ = window.hide();
            }
            // No tray yet (US-24): closing the main window quits, the hidden popup with it.
            ("main", WindowEvent::CloseRequested { .. }) => window.app_handle().exit(0),
            _ => {}
        })
        .invoke_handler(tauri::generate_handler![
            popup::popup_request,
            shortcut::lookup_shortcut_status,
            shortcut::set_lookup_shortcut
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
