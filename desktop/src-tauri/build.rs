fn main() {
    // The app's own commands get `allow-<command>` permissions, given per window in capabilities/.
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&["popup_request", "lookup_shortcut_status", "set_lookup_shortcut", "backend_status"]),
    ))
    .expect("failed to run tauri-build");
}
