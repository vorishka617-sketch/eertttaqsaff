pub mod commands;
pub mod lighting;
pub mod physics;

use bevy::app::AppExit;
use bevy::prelude::*;
use bevy_rapier3d::prelude::*;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::{Arc, Mutex};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BevyFramePacingConfig {
    pub vsync: bool,
    pub target_fps: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BevyRuntimeStatus {
    pub available: bool,
    pub engine: String,
    pub physics_backend: String,
    pub vsync: bool,
    pub target_fps: u32,
    pub active_grab_id: Option<String>,
    pub tracked_bodies: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BevyGrabItemInput {
    pub id: String,
    pub half_extents: [f32; 3],
    pub weight_kg: f32,
    pub restitution: f32,
    pub start_pos: [f32; 3],
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BevyPhysicsStepInput {
    pub dt: f32,
    pub target_anchor: [f32; 3],
    pub wall_obstacles: Vec<[f32; 4]>, // [cx, cz, half_w, half_d]
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BevyPhysicsStepResult {
    pub resolved_pos: [f32; 3],
    pub velocity: [f32; 3],
    pub collided: bool,
    pub pushback: f32,
}

#[derive(Resource, Clone)]
pub struct SharedBevyBridge {
    pub inner: Arc<Mutex<BevySharedSnapshot>>,
}

pub struct BevySharedSnapshot {
    pub vsync: bool,
    pub target_fps: u32,
    pub active_grab: Option<BevyGrabItemInput>,
    pub carried_pos: [f32; 3],
    pub carried_vel: [f32; 3],
    pub wall_obstacles: Vec<[f32; 4]>,
    pub bodies: HashMap<String, [f32; 3]>,
    pub shutdown_requested: bool,
}

impl Default for BevySharedSnapshot {
    fn default() -> Self {
        Self {
            vsync: true,
            target_fps: 120,
            active_grab: None,
            carried_pos: [0.0, 1.4, 0.0],
            carried_vel: [0.0, 0.0, 0.0],
            wall_obstacles: Vec::new(),
            bodies: HashMap::new(),
            shutdown_requested: false,
        }
    }
}

pub struct BevyRuntimeState {
    pub bridge: SharedBevyBridge,
}

impl BevyRuntimeState {
    pub fn new() -> Self {
        Self {
            bridge: SharedBevyBridge {
                inner: Arc::new(Mutex::new(BevySharedSnapshot::default())),
            },
        }
    }
}

/// Builds the Bevy 0.15 + Rapier3D desktop App pipeline for native PBR, volumetric fog,
/// and 3D rigid-body physics execution alongside the Tauri WebView HUD.
pub fn build_asylum_bevy_app(bridge: SharedBevyBridge) -> App {
    let mut app = App::new();
    app.insert_resource(bridge)
        .add_plugins((
            DefaultPlugins.set(WindowPlugin {
                primary_window: Some(Window {
                    title: "Deadbolt: The Asylum Shift — Bevy Render".into(),
                    present_mode: bevy::window::PresentMode::AutoVsync,
                    ..default()
                }),
                ..default()
            }),
            RapierPhysicsPlugin::<NoUserData>::default(),
        ))
        .add_systems(
            Startup,
            (lighting::setup_horror_lighting, physics::setup_physics_world),
        )
        .add_systems(
            Update,
            (
                lighting::update_volumetric_atmosphere,
                physics::step_grab_spring_system,
                check_shutdown_signal,
            ),
        );
    app
}

fn check_shutdown_signal(bridge: Res<SharedBevyBridge>, mut exit: EventWriter<AppExit>) {
    if let Ok(snap) = bridge.inner.lock() {
        if snap.shutdown_requested {
            exit.send(AppExit::Success);
        }
    }
}
