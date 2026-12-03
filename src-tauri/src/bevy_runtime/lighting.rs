use bevy::core_pipeline::bloom::Bloom;
use bevy::core_pipeline::tonemapping::Tonemapping;
use bevy::pbr::{FogVolume, VolumetricFog, VolumetricLight};
use bevy::prelude::*;

#[derive(Component)]
pub struct AsylumFlashlightSpot;

#[derive(Resource)]
pub struct FlashlightFadeEnvelope {
    pub level: f32,
    pub target_on: bool,
}

impl Default for FlashlightFadeEnvelope {
    fn default() -> Self {
        Self {
            level: 1.0,
            target_on: true,
        }
    }
}

pub fn setup_horror_lighting(mut commands: Commands) {
    commands.init_resource::<FlashlightFadeEnvelope>();

    // 3D camera with ACES Filmic tonemapping, Bloom, and Bevy 0.15 VolumetricFog
    commands.spawn((
        Camera3d::default(),
        Tonemapping::AcesFitted,
        Bloom::NATURAL,
        VolumetricFog {
            ambient_color: Color::srgb(0.03, 0.045, 0.045),
            ambient_intensity: 0.08,
            step_count: 64,
            ..default()
        },
        Transform::from_xyz(7.5, 1.68, 7.5).looking_at(Vec3::new(10.0, 1.6, 7.5), Vec3::Y),
    ));

    // Hospital volumetric fog volume enclosing upper wing and basement stairwell
    commands.spawn((
        FogVolume {
            density_factor: 0.022,
            scattering: 0.45,
            absorption: 0.12,
            ..default()
        },
        Transform::from_xyz(54.0, 1.5, 44.0).with_scale(Vec3::new(120.0, 12.0, 100.0)),
    ));

    // Player flashlight SpotLight paired with VolumetricLight for visible dusty light shafts
    commands.spawn((
        AsylumFlashlightSpot,
        SpotLight {
            color: Color::srgb(0.95, 0.96, 0.92),
            intensity: 45_000.0,
            range: 26.0,
            outer_angle: 0.56,
            inner_angle: 0.24,
            shadows_enabled: true,
            ..default()
        },
        VolumetricLight,
        Transform::from_xyz(7.5, 1.65, 7.5),
    ));
}

pub fn update_volumetric_atmosphere(
    time: Res<Time>,
    mut envelope: ResMut<FlashlightFadeEnvelope>,
    mut flash_q: Query<&mut SpotLight, With<AsylumFlashlightSpot>>,
) {
    let dt = time.delta_secs().min(0.05);
    let target = if envelope.target_on { 1.0 } else { 0.0 };
    let rate = if target > envelope.level { 9.5 } else { 5.4 };
    let alpha = 1.0 - (-rate * dt).exp();
    envelope.level += (target - envelope.level) * alpha;
    let shaped = envelope.level * envelope.level * (3.0 - 2.0 * envelope.level);

    let t = time.elapsed_secs();
    let gentle_breath = 1.0 + (t * 2.6).sin() * 0.012;
    for mut spot in &mut flash_q {
        spot.intensity = 45_000.0 * shaped * gentle_breath;
        spot.color = Color::srgb(
            0.98,
            0.64 + 0.32 * envelope.level,
            0.34 + 0.58 * envelope.level,
        );
    }
}
