// Desktop app (US-21). The logic lives in TypeScript (desktop/src, packages/core); Rust only
// hosts the window and the plugins. Commands that need native code come with US-22+.
mod selection;

use tauri::WebviewWindowBuilder;
use tauri_plugin_store::StoreBuilder;

/// The only store file of the app, in the app data folder. Rust opens it; the window only gets
/// it with `getStore` (desktop/src/platform/tauri-store.ts). The window has no `store:allow-load`,
/// so it cannot open or create other files (the plugin accepts any path, even absolute ones).
pub const LOCAL_STORE: &str = "local.json";

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .setup(|app| {
            // The adapter calls save() after each write: no auto-save timer.
            StoreBuilder::new(app, LOCAL_STORE).disable_auto_save().build()?;
            // The windows are built here, after the store. Tauri builds the windows of
            // tauri.conf.json before this hook, and a page that asked for local.json that early
            // got nothing ("not opened by the app"). So they are `"create": false` there.
            for config in app.config().app.windows.clone() {
                WebviewWindowBuilder::from_config(app.handle(), &config)?.build()?;
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
