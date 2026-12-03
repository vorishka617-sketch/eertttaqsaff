use tauri::State;

use super::physics::resolve_grab_step_sync;
use super::{
    BevyFramePacingConfig, BevyGrabItemInput, BevyPhysicsStepInput, BevyPhysicsStepResult,
    BevyRuntimeState, BevyRuntimeStatus,
};

#[tauri::command]
pub fn rust_bevy_get_status(state: State<BevyRuntimeState>) -> BevyRuntimeStatus {
    let Ok(snap) = state.bridge.inner.lock() else {
        return BevyRuntimeStatus {
            available: false,
            engine: "bevy-0.15".to_string(),
            physics_backend: "bevy_rapier3d-0.28".to_string(),
            vsync: true,
            target_fps: 120,
            active_grab_id: None,
            tracked_bodies: 0,
        };
    };

    BevyRuntimeStatus {
        available: true,
        engine: "bevy-0.15".to_string(),
        physics_backend: "bevy_rapier3d-0.28".to_string(),
        vsync: snap.vsync,
        target_fps: snap.target_fps,
        active_grab_id: snap.active_grab.as_ref().map(|g| g.id.clone()),
        tracked_bodies: snap.bodies.len(),
    }
}

#[tauri::command]
pub fn rust_bevy_set_frame_pacing(
    state: State<BevyRuntimeState>,
    vsync: bool,
    target_fps: u32,
) -> BevyFramePacingConfig {
    let sanitized_fps = match target_fps {
        0 | 60 | 90 | 120 | 144 | 160 | 180 | 240 => target_fps,
        _ => 120,
    };
    if let Ok(mut snap) = state.bridge.inner.lock() {
        snap.vsync = vsync;
        snap.target_fps = sanitized_fps;
    }
    BevyFramePacingConfig {
        vsync,
        target_fps: sanitized_fps,
    }
}

#[tauri::command]
pub fn rust_bevy_grab_item(state: State<BevyRuntimeState>, input: BevyGrabItemInput) -> bool {
    let Ok(mut snap) = state.bridge.inner.lock() else {
        return false;
    };
    snap.carried_pos = input.start_pos;
    snap.carried_vel = [0.0, 0.0, 0.0];
    snap.active_grab = Some(input);
    true
}

#[tauri::command]
pub fn rust_bevy_release_item(state: State<BevyRuntimeState>) -> bool {
    let Ok(mut snap) = state.bridge.inner.lock() else {
        return false;
    };
    let had = snap.active_grab.is_some();
    snap.active_grab = None;
    snap.carried_vel = [0.0, 0.0, 0.0];
    had
}

#[tauri::command]
pub fn rust_bevy_step_physics(
    state: State<BevyRuntimeState>,
    input: BevyPhysicsStepInput,
) -> Option<BevyPhysicsStepResult> {
    let Ok(mut snap) = state.bridge.inner.lock() else {
        return None;
    };
    let grab = snap.active_grab.clone()?;
    if !input.wall_obstacles.is_empty() {
        snap.wall_obstacles = input.wall_obstacles;
    }
    let (resolved_pos, velocity, collided, pushback) = resolve_grab_step_sync(
        input.dt,
        snap.carried_pos,
        snap.carried_vel,
        input.target_anchor,
        grab.half_extents,
        grab.weight_kg,
        grab.restitution,
        &snap.wall_obstacles,
    );
    snap.carried_pos = resolved_pos;
    snap.carried_vel = velocity;
    snap.bodies.insert(grab.id, resolved_pos);

    Some(BevyPhysicsStepResult {
        resolved_pos,
        velocity,
        collided,
        pushback,
    })
}
