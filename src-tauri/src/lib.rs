mod audio_dsp;
mod bevy_runtime;
mod level_gen;
mod sim_math;

use serde::Serialize;
use std::fs;
use tauri::Manager;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeInfo {
    product_name: String,
    version: String,
    os: String,
    arch: String,
}

#[tauri::command]
fn get_runtime_info() -> RuntimeInfo {
    RuntimeInfo {
        product_name: "Deadbolt: The Asylum Shift".to_string(),
        version: env!("CARGO_PKG_VERSION").to_string(),
        os: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
    }
}

#[tauri::command]
fn window_minimize(window: tauri::Window) {
    let _ = window.minimize();
}

#[tauri::command]
fn window_toggle_maximize(window: tauri::Window) -> bool {
    let is_max = window.is_maximized().unwrap_or(false);
    if is_max {
        let _ = window.unmaximize();
        false
    } else {
        let _ = window.maximize();
        true
    }
}

#[tauri::command]
fn window_is_maximized(window: tauri::Window) -> bool {
    window.is_maximized().unwrap_or(false)
}

#[tauri::command]
fn window_set_fullscreen(window: tauri::Window, fullscreen: bool) -> bool {
    let _ = window.set_fullscreen(fullscreen);
    window.is_fullscreen().unwrap_or(fullscreen)
}

#[tauri::command]
fn window_is_fullscreen(window: tauri::Window) -> bool {
    window.is_fullscreen().unwrap_or(false)
}

#[tauri::command]
fn window_close(window: tauri::Window) {
    let _ = window.close();
}

#[tauri::command]
fn exit_app(app: tauri::AppHandle) {
    app.exit(0);
}

#[tauri::command]
fn save_scene_layout_backup(app: tauri::AppHandle, json_content: String) -> Result<String, String> {
    let dir = app
        .path()
        .app_local_data_dir()
        .map_err(|e| format!("Failed to resolve app data dir: {e}"))?;
    fs::create_dir_all(&dir).map_err(|e| format!("Failed to create app data dir: {e}"))?;
    let target = dir.join("sceneLayout.backup.json");
    fs::write(&target, json_content).map_err(|e| format!("Failed to write backup: {e}"))?;
    Ok(target.to_string_lossy().into_owned())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(audio_dsp::AudioDspHandle::new())
        .manage(bevy_runtime::BevyRuntimeState::new())
        .setup(|app| {
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.set_title("Deadbolt: The Asylum Shift");
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_runtime_info,
            window_minimize,
            window_toggle_maximize,
            window_is_maximized,
            window_set_fullscreen,
            window_is_fullscreen,
            window_close,
            exit_app,
            save_scene_layout_backup,
            audio_dsp::rust_audio_init,
            audio_dsp::rust_audio_play_sfx,
            audio_dsp::rust_audio_set_ambience,
            audio_dsp::rust_audio_stop_all,
            sim_math::rust_compute_light_grid,
            sim_math::rust_bake_noise_texture,
            level_gen::rust_bake_shader_luts,
            level_gen::rust_bake_pvs_bitset,
            level_gen::rust_solve_path,
            level_gen::rust_generate_pbr_texture_maps,
            bevy_runtime::commands::rust_bevy_get_status,
            bevy_runtime::commands::rust_bevy_set_frame_pacing,
            bevy_runtime::commands::rust_bevy_grab_item,
            bevy_runtime::commands::rust_bevy_release_item,
            bevy_runtime::commands::rust_bevy_step_physics
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
