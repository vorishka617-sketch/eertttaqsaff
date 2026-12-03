use ndarray::{Array2, Axis};
use rayon::prelude::*;
use serde::Serialize;
use std::time::Instant;

use super::{f32_to_u8, tileable_value_noise};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PbrTextureMapsResult {
    pub size: usize,
    pub albedo_rgba: Vec<u8>,
    pub normal_rgba: Vec<u8>,
    pub roughness_rgba: Vec<u8>,
    pub elapsed_ms: f64,
}

pub fn generate_pbr_texture_maps_impl(
    size: usize,
    seed: u32,
    surface_kind: String,
) -> PbrTextureMapsResult {
    let t0 = Instant::now();
    let dim = size.clamp(64, 512);
    let inv = 1.0 / dim as f32;
    let base_seed = (seed & 0x7fff) as i32;

    let mut height_field = Array2::<f32>::zeros((dim, dim));
    height_field
        .axis_iter_mut(Axis(0))
        .into_par_iter()
        .enumerate()
        .for_each(|(y, mut row)| {
            let v = y as f32 * inv;
            let eval_height = |x: usize| -> f32 {
                let u = x as f32 * inv;
                let n1 = tileable_value_noise(u, v, 6, base_seed + 13);
                let n2 = tileable_value_noise(u, v, 14, base_seed + 53);
                let n3 = tileable_value_noise(u, v, 28, base_seed + 109);
                let grime = (n1 * 0.55 + n2 * 0.30 + n3 * 0.15).clamp(0.0, 1.0);
                match surface_kind.as_str() {
                    "tile" => {
                        let gx = (u * 8.0).fract();
                        let gy = (v * 8.0).fract();
                        let seam = if gx < 0.05 || gy < 0.05 { 0.22 } else { 0.78 };
                        (seam * 0.65 + grime * 0.35).clamp(0.0, 1.0)
                    }
                    "metal" => {
                        let brush = tileable_value_noise(u * 0.25, v * 3.0, 16, base_seed + 211);
                        (grime * 0.45 + brush * 0.55).clamp(0.0, 1.0)
                    }
                    "wood" => {
                        let ring = ((u * 10.0 + grime * 1.8) * std::f32::consts::TAU).sin() * 0.5
                            + 0.5;
                        (ring * 0.52 + grime * 0.48).clamp(0.0, 1.0)
                    }
                    _ => grime,
                }
            };

            if let Some(row_slice) = row.as_slice_mut() {
                for (x, cell) in row_slice.iter_mut().enumerate() {
                    *cell = eval_height(x);
                }
            } else {
                for (x, cell) in row.iter_mut().enumerate() {
                    *cell = eval_height(x);
                }
            }
        });

    let (base_r, base_g, base_b, bump_str, rough_base) = match surface_kind.as_str() {
        "tile" => (0.56f32, 0.60, 0.58, 2.2, 0.34),
        "metal" => (0.38, 0.41, 0.44, 1.8, 0.42),
        "wood" => (0.34, 0.24, 0.16, 2.5, 0.68),
        _ => (0.48, 0.50, 0.46, 2.4, 0.78),
    };

    let height_slice = height_field.as_slice();
    let total_bytes = dim * dim * 4;
    let mut albedo_rgba = vec![0u8; total_bytes];
    let mut normal_rgba = vec![0u8; total_bytes];
    let mut roughness_rgba = vec![0u8; total_bytes];

    let sample_h = |x: usize, y: usize| -> f32 {
        if let Some(sl) = height_slice {
            sl[y * dim + x]
        } else {
            height_field[[y, x]]
        }
    };

    albedo_rgba
        .par_chunks_mut(dim * 4)
        .zip(normal_rgba.par_chunks_mut(dim * 4))
        .zip(roughness_rgba.par_chunks_mut(dim * 4))
        .enumerate()
        .for_each(|(y, ((alb_row, norm_row), rough_row))| {
            let ym = (y + dim - 1) % dim;
            let yp = (y + 1) % dim;
            for x in 0..dim {
                let xm = (x + dim - 1) % dim;
                let xp = (x + 1) % dim;

                let h = sample_h(x, y);
                let hl = sample_h(xm, y);
                let hr = sample_h(xp, y);
                let hu = sample_h(x, ym);
                let hd = sample_h(x, yp);

                let shade = 0.64 + h * 0.46;
                let p = x * 4;
                alb_row[p] = f32_to_u8(base_r * shade);
                alb_row[p + 1] = f32_to_u8(base_g * shade);
                alb_row[p + 2] = f32_to_u8(base_b * shade);
                alb_row[p + 3] = 255;

                let nx = (hl - hr) * bump_str;
                let ny = (hu - hd) * bump_str;
                let nz = 1.0f32;
                let inv_len = 1.0 / (nx * nx + ny * ny + nz * nz).sqrt();
                norm_row[p] = f32_to_u8((nx * inv_len) * 0.5 + 0.5);
                norm_row[p + 1] = f32_to_u8((ny * inv_len) * 0.5 + 0.5);
                norm_row[p + 2] = f32_to_u8((nz * inv_len) * 0.5 + 0.5);
                norm_row[p + 3] = 255;

                let r_val = (rough_base + (0.5 - h) * 0.34).clamp(0.08, 0.96);
                let r_u8 = f32_to_u8(r_val);
                rough_row[p] = r_u8;
                rough_row[p + 1] = r_u8;
                rough_row[p + 2] = r_u8;
                rough_row[p + 3] = 255;
            }
        });

    PbrTextureMapsResult {
        size: dim,
        albedo_rgba,
        normal_rgba,
        roughness_rgba,
        elapsed_ms: (t0.elapsed().as_secs_f64() * 1000.0 * 100.0).round() / 100.0,
    }
}
