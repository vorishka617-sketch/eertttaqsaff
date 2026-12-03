use bevy::prelude::*;
use bevy_rapier3d::prelude::*;

use super::SharedBevyBridge;

#[derive(Component)]
pub struct PlayerPhysicsCapsule;

#[derive(Component)]
pub struct DynamicCarryItem {
    pub item_id: String,
    pub weight_kg: f32,
}

pub fn setup_physics_world(mut commands: Commands) {
    // Upper hospital floor static slab collider
    commands.spawn((
        RigidBody::Fixed,
        Collider::cuboid(64.0, 0.25, 54.0),
        Transform::from_xyz(54.0, -0.25, 44.0),
    ));

    // Player kinematic capsule controller baseline
    commands.spawn((
        PlayerPhysicsCapsule,
        RigidBody::KinematicPositionBased,
        Collider::capsule_y(0.55, 0.34),
        Transform::from_xyz(7.5, 1.0, 7.5),
    ));
}

pub fn step_grab_spring_system(
    time: Res<Time>,
    bridge: Res<SharedBevyBridge>,
    mut carry_q: Query<(&DynamicCarryItem, &mut Transform, &mut Velocity)>,
) {
    let dt = time.delta_secs().clamp(0.001, 0.05);
    let Ok(mut snap) = bridge.inner.lock() else {
        return;
    };

    let Some(grab) = snap.active_grab.clone() else {
        return;
    };

    let target = Vec3::from_array(snap.carried_pos);
    for (item, mut tf, mut vel) in &mut carry_q {
        if item.item_id != grab.id {
            continue;
        }
        let delta = target - tf.translation;
        let stiffness = (165.0 - item.weight_kg * 12.0).max(80.0);
        let damping = 18.0;
        let accel = delta * stiffness - vel.linvel * damping;
        vel.linvel += accel * dt;
        tf.translation += vel.linvel * dt;
        snap.carried_vel = vel.linvel.to_array();
    }
}

/// Deterministic Rapier-aligned impulse + OBB containment step invoked synchronously
/// by Tauri IPC during WebView + Bevy HUD parity ticks.
pub fn resolve_grab_step_sync(
    dt: f32,
    pos: [f32; 3],
    vel: [f32; 3],
    target: [f32; 3],
    half_extents: [f32; 3],
    weight_kg: f32,
    restitution: f32,
    obstacles: &[[f32; 4]],
) -> ([f32; 3], [f32; 3], bool, f32) {
    let dt = dt.clamp(0.001, 0.05);
    let stiffness = (165.0 - weight_kg * 12.0).max(85.0);
    let damping = 18.0;

    let mut vx = vel[0] + ((target[0] - pos[0]) * stiffness - vel[0] * damping) * dt;
    let mut vy = vel[1] + ((target[1] - pos[1]) * stiffness - vel[1] * damping) * dt;
    let mut vz = vel[2] + ((target[2] - pos[2]) * stiffness - vel[2] * damping) * dt;

    let mut nx = pos[0] + vx * dt;
    let mut ny = pos[1] + vy * dt;
    let mut nz = pos[2] + vz * dt;

    let sphere_r = (half_extents[0].hypot(half_extents[2]) * 0.72).clamp(0.055, 0.24);
    let mut collided = false;
    let mut max_pen: f32 = 0.0;

    for obs in obstacles {
        let left = obs[0] - obs[2];
        let right = obs[0] + obs[2];
        let top = obs[1] - obs[3];
        let bottom = obs[1] + obs[3];

        let cx = nx.clamp(left, right);
        let cz = nz.clamp(top, bottom);
        let dx = nx - cx;
        let dz = nz - cz;
        let dist_sq = dx * dx + dz * dz;
        if dist_sq < sphere_r * sphere_r && dist_sq > 1e-6 {
            let dist = dist_sq.sqrt();
            let pen = sphere_r - dist;
            let norm_x = dx / dist;
            let norm_z = dz / dist;
            nx += norm_x * pen;
            nz += norm_z * pen;
            collided = true;
            max_pen = max_pen.max(pen);
            let vn = vx * norm_x + vz * norm_z;
            if vn < 0.0 {
                vx -= (1.0 + restitution) * vn * norm_x;
                vz -= (1.0 + restitution) * vn * norm_z;
            }
        }
    }

    let min_y = (half_extents[1] * 0.85).max(0.06);
    if ny < min_y {
        max_pen = max_pen.max(min_y - ny);
        ny = min_y;
        vy = vy.abs() * restitution;
        collided = true;
    }

    let pushback = if collided {
        (max_pen * 6.0 + 0.35).min(1.0)
    } else {
        0.0
    };
    ([nx, ny, nz], [vx, vy, vz], collided, pushback)
}
