// Desktop app (US-21). The logic lives in TypeScript (desktop/src, packages/core); Rust only
// hosts the window and the plugins. Commands that need native code come with US-22+.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        // Key-value files in the app data folder (desktop/src/platform/tauri-store.ts).
        .plugin(tauri_plugin_store::Builder::new().build())
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
