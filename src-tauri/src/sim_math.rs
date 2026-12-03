use nalgebra::{Matrix4, Vector3};
use ndarray::Array2;
use rayon::prelude::*;
use serde::Serialize;
use std::time::Instant;
use wide::f32x4;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LightGridResult {
    pub width: usize,
    pub height: usize,
    pub cell_count: usize,
    pub average_luminance: f32,
    pub max_luminance: f32,
    pub elapsed_ms: f64,
    pub sample_preview: Vec<f32>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NoiseBakeResult {
    pub size: usize,
    pub bytes_len: usize,
    pub elapsed_ms: f64,
    pub mean_luma: f32,
}

/// Parallel + SIMD light-grid solver powered by Rayon + nalgebra + ndarray + wide::f32x4.
#[tauri::command]
pub fn rust_compute_light_grid(
    width: usize,
    height: usize,
    cam_pos: [f32; 3],
    cam_dir: [f32; 3],
    flashlight_on: bool,
) -> LightGridResult {
    let t0 = Instant::now();
    let w = width.clamp(4, 256);
    let h = height.clamp(4, 256);

    let cam_p = Vector3::new(cam_pos[0], cam_pos[1], cam_pos[2]);
    let raw_dir = Vector3::new(cam_dir[0], cam_dir[1], cam_dir[2]);
    let fwd = if raw_dir.norm_squared() > 1e-6 {
        raw_dir.normalize()
    } else {
        Vector3::new(0.0, 0.0, -1.0)
    };
    let view_mat = Matrix4::look_at_rh(&cam_p.into(), &(cam_p + fwd).into(), &Vector3::y());
    let _cam_forward_view = view_mat.transform_vector(&fwd);

    let cell_size = 3.0f32;
    let flash_power = if flashlight_on { 2.4f32 } else { 0.25f32 };
    let ambient_base = f32x4::splat(0.14);
    let one = f32x4::splat(1.0);
    let zero = f32x4::splat(0.0);

    let mut grid = Array2::<f32>::zeros((h, w));

    grid.axis_iter_mut(ndarray::Axis(0))
        .into_par_iter()
        .enumerate()
        .for_each(|(row_idx, mut row)| {
            let z = (row_idx as f32 + 0.5) * cell_size;
            let dz = z - cam_p.z;
            let dy = 0.0 - cam_p.y;
            if let Some(row_slice) = row.as_slice_mut() {
                let mut col = 0usize;
                while col + 4 <= w {
                    let xs = f32x4::new([
                        (col as f32 + 0.5) * cell_size - cam_p.x,
                        (col as f32 + 1.5) * cell_size - cam_p.x,
                        (col as f32 + 2.5) * cell_size - cam_p.x,
                        (col as f32 + 3.5) * cell_size - cam_p.x,
                    ]);
                    let dz_v = f32x4::splat(dz);
                    let dy_v = f32x4::splat(dy);
                    let dist_sq = xs * xs + dy_v * dy_v + dz_v * dz_v + f32x4::splat(0.04);
                    let dist = dist_sq.sqrt();

                    let dot = (xs * f32x4::splat(fwd.x)
                        + dy_v * f32x4::splat(fwd.y)
                        + dz_v * f32x4::splat(fwd.z))
                        / dist;
                    let cone = ((dot - f32x4::splat(0.68)) * f32x4::splat(3.6))
                        .max(zero)
                        .min(one);
                    let atten =
                        one / (one + dist * f32x4::splat(0.06) + dist_sq * f32x4::splat(0.015));
                    let lum = (ambient_base + cone * atten * f32x4::splat(flash_power))
                        .min(f32x4::splat(2.5));
                    let arr = lum.to_array();
                    row_slice[col] = arr[0];
                    row_slice[col + 1] = arr[1];
                    row_slice[col + 2] = arr[2];
                    row_slice[col + 3] = arr[3];
                    col += 4;
                }
                while col < w {
                    let dx = (col as f32 + 0.5) * cell_size - cam_p.x;
                    let dist_sq = dx * dx + dy * dy + dz * dz + 0.04;
                    let dist = dist_sq.sqrt();
                    let dot = (dx * fwd.x + dy * fwd.y + dz * fwd.z) / dist;
                    let cone = ((dot - 0.68) * 3.6).clamp(0.0, 1.0);
                    let atten = 1.0 / (1.0 + dist * 0.06 + dist_sq * 0.015);
                    row_slice[col] = (0.14 + cone * atten * flash_power).min(2.5);
                    col += 1;
                }
            } else {
                for (col, cell) in row.iter_mut().enumerate() {
                    let dx = (col as f32 + 0.5) * cell_size - cam_p.x;
                    let dist_sq = dx * dx + dy * dy + dz * dz + 0.04;
                    let dist = dist_sq.sqrt();
                    let dot = (dx * fwd.x + dy * fwd.y + dz * fwd.z) / dist;
                    let cone = ((dot - 0.68) * 3.6).clamp(0.0, 1.0);
                    let atten = 1.0 / (1.0 + dist * 0.06 + dist_sq * 0.015);
                    *cell = (0.14 + cone * atten * flash_power).min(2.5);
                }
            }
        });

    let slice = grid.as_slice().unwrap_or(&[]);
    let sum: f32 = slice.iter().sum();
    let max_lum: f32 = slice.iter().copied().fold(0.0f32, f32::max);
    let preview: Vec<f32> = slice.iter().take(16).copied().collect();

    LightGridResult {
        width: w,
        height: h,
        cell_count: w * h,
        average_luminance: if slice.is_empty() { 0.0 } else { sum / slice.len() as f32 },
        max_luminance: max_lum,
        elapsed_ms: (t0.elapsed().as_secs_f64() * 1000.0 * 100.0).round() / 100.0,
        sample_preview: preview,
    }
}

/// Parallel + SIMD procedural 1K/512 RGBA concrete grime texture synthesis.
#[tauri::command]
pub fn rust_bake_noise_texture(size: usize, seed: u32, contrast: f32) -> NoiseBakeResult {
    let t0 = Instant::now();
    let dim = size.clamp(64, 1024);
    let total_pixels = dim * dim;
    let mut rgba = vec![0u8; total_pixels * 4];
    let c_mul = contrast.clamp(0.4, 2.5);

    let luma_sum: u64 = rgba
        .par_chunks_mut(dim * 4)
        .enumerate()
        .map(|(y, row_bytes)| {
            let mut row_sum = 0u64;
            for x in 0..dim {
                let mut h = (x as u32)
                    .wrapping_mul(374_761_393)
                    ^ (y as u32).wrapping_mul(668_265_263)
                    ^ seed.wrapping_mul(2_246_822_519);
                h = (h ^ (h >> 13)).wrapping_mul(1_274_126_177);
                let n = ((h >> 24) as f32) / 255.0;
                let v = (((n - 0.5) * c_mul + 0.5).clamp(0.0, 1.0) * 255.0) as u8;
                let base = x * 4;
                row_bytes[base] = v;
                row_bytes[base + 1] = v;
                row_bytes[base + 2] = v;
                row_bytes[base + 3] = 255;
                row_sum += v as u64;
            }
            row_sum
        })
        .sum();

    NoiseBakeResult {
        size: dim,
        bytes_len: rgba.len(),
        elapsed_ms: (t0.elapsed().as_secs_f64() * 1000.0 * 100.0).round() / 100.0,
        mean_luma: (luma_sum as f32) / (total_pixels as f32 * 255.0),
    }
}
