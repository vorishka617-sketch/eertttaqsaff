use rayon::prelude::*;
use serde::Serialize;
use std::time::Instant;
use wide::f32x4;

use super::{f32_to_u8, hash_2d, tileable_value_noise};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ShaderLutBakeResult {
    pub size: usize,
    pub blue_noise_rgba: Vec<u8>,
    pub volumetric_mist_rgba: Vec<u8>,
    pub elapsed_ms: f64,
}

/// Parallel + SIMD 128x128 tileable Blue-Noise & Volumetric Mist LUT synthesis.
pub fn bake_shader_luts_impl(size: usize) -> ShaderLutBakeResult {
    let t0 = Instant::now();
    let dim = size.clamp(32, 256);
    let count = dim * dim;

    let mut raw_a = vec![0.0f32; count];
    let mut raw_b = vec![0.0f32; count];

    raw_a
        .par_chunks_mut(dim)
        .zip(raw_b.par_chunks_mut(dim))
        .enumerate()
        .for_each(|(y, (row_a, row_b))| {
            let yi = y as i32;
            for x in 0..dim {
                let xi = x as i32;
                row_a[x] = hash_2d(xi, yi, 17);
                row_b[x] = hash_2d(xi, yi, 91);
            }
        });

    let mut blue_noise_rgba = vec![0u8; count * 4];
    blue_noise_rgba
        .par_chunks_mut(dim * 4)
        .enumerate()
        .for_each(|(y, row_bytes)| {
            let ym = (y + dim - 1) % dim;
            let yp = (y + 1) % dim;
            let row_ym = ym * dim;
            let row_y = y * dim;
            let row_yp = yp * dim;
            let half = f32x4::splat(0.5);
            let boost = f32x4::splat(1.38);
            let zero = f32x4::splat(0.0);
            let one = f32x4::splat(1.0);
            let eighth = f32x4::splat(0.125);

            let mut x = 0usize;
            while x + 4 <= dim {
                let mut cur_a = [0.0f32; 4];
                let mut avg_a = [0.0f32; 4];
                let mut cur_b = [0.0f32; 4];
                let mut avg_b = [0.0f32; 4];
                let mut mote = [0.0f32; 4];
                let mut ig = [0.0f32; 4];

                for k in 0..4 {
                    let xk = x + k;
                    let xm = (xk + dim - 1) % dim;
                    let xp = (xk + 1) % dim;
                    cur_a[k] = raw_a[row_y + xk];
                    cur_b[k] = raw_b[row_y + xk];
                    avg_a[k] = raw_a[row_ym + xm]
                        + raw_a[row_ym + xk]
                        + raw_a[row_ym + xp]
                        + raw_a[row_y + xm]
                        + raw_a[row_y + xp]
                        + raw_a[row_yp + xm]
                        + raw_a[row_yp + xk]
                        + raw_a[row_yp + xp];
                    avg_b[k] = raw_b[row_ym + xm]
                        + raw_b[row_ym + xk]
                        + raw_b[row_ym + xp]
                        + raw_b[row_y + xm]
                        + raw_b[row_y + xp]
                        + raw_b[row_yp + xm]
                        + raw_b[row_yp + xk]
                        + raw_b[row_yp + xp];

                    let mote_seed = hash_2d((xk >> 1) as i32, (y >> 1) as i32, 211);
                    mote[k] = if mote_seed > 0.965 && cur_a[k] > 0.72 {
                        ((cur_a[k] - 0.72) * 3.5).min(1.0)
                    } else {
                        0.0
                    };
                    ig[k] = (52.9829189 * ((0.06711056 * xk as f32 + 0.00583715 * y as f32).fract()))
                        .fract();
                }

                let hp_a = (half + (f32x4::new(cur_a) - f32x4::new(avg_a) * eighth) * boost)
                    .clamp(zero, one)
                    .to_array();
                let hp_b = (half + (f32x4::new(cur_b) - f32x4::new(avg_b) * eighth) * boost)
                    .clamp(zero, one)
                    .to_array();

                for k in 0..4 {
                    let p = (x + k) * 4;
                    row_bytes[p] = f32_to_u8(hp_a[k]);
                    row_bytes[p + 1] = f32_to_u8(hp_b[k]);
                    row_bytes[p + 2] = f32_to_u8(mote[k]);
                    row_bytes[p + 3] = f32_to_u8(ig[k]);
                }
                x += 4;
            }

            while x < dim {
                let xm = (x + dim - 1) % dim;
                let xp = (x + 1) % dim;
                let avg_a = (raw_a[row_ym + xm]
                    + raw_a[row_ym + x]
                    + raw_a[row_ym + xp]
                    + raw_a[row_y + xm]
                    + raw_a[row_y + xp]
                    + raw_a[row_yp + xm]
                    + raw_a[row_yp + x]
                    + raw_a[row_yp + xp])
                    * 0.125;
                let avg_b = (raw_b[row_ym + xm]
                    + raw_b[row_ym + x]
                    + raw_b[row_ym + xp]
                    + raw_b[row_y + xm]
                    + raw_b[row_y + xp]
                    + raw_b[row_yp + xm]
                    + raw_b[row_yp + x]
                    + raw_b[row_yp + xp])
                    * 0.125;
                let cur = raw_a[row_y + x];
                let hp_a = (0.5 + (cur - avg_a) * 1.38).clamp(0.0, 1.0);
                let hp_b = (0.5 + (raw_b[row_y + x] - avg_b) * 1.38).clamp(0.0, 1.0);
                let mote_seed = hash_2d((x >> 1) as i32, (y >> 1) as i32, 211);
                let dust_mote = if mote_seed > 0.965 && cur > 0.72 {
                    ((cur - 0.72) * 3.5).min(1.0)
                } else {
                    0.0
                };
                let ig = (52.9829189 * ((0.06711056 * x as f32 + 0.00583715 * y as f32).fract()))
                    .fract();

                let p = x * 4;
                row_bytes[p] = f32_to_u8(hp_a);
                row_bytes[p + 1] = f32_to_u8(hp_b);
                row_bytes[p + 2] = f32_to_u8(dust_mote);
                row_bytes[p + 3] = f32_to_u8(ig);
                x += 1;
            }
        });

    let inv = 1.0 / dim as f32;
    let mut volumetric_mist_rgba = vec![0u8; count * 4];
    volumetric_mist_rgba
        .par_chunks_mut(dim * 4)
        .enumerate()
        .for_each(|(y, row_bytes)| {
            let v = y as f32 * inv;
            for x in 0..dim {
                let u = x as f32 * inv;
                let cloud = tileable_value_noise(u, v, 4, 11) * 0.58
                    + tileable_value_noise(u, v, 8, 29) * 0.28
                    + tileable_value_noise(u, v, 16, 47) * 0.14;
                let wisp = tileable_value_noise(u + 0.31, v + 0.17, 6, 73) * 0.55
                    + tileable_value_noise(u, v, 12, 101) * 0.30
                    + tileable_value_noise(u, v, 24, 137) * 0.15;
                let speck_raw = tileable_value_noise(u, v, 32, 181);
                let speck = ((speck_raw - 0.62) * 2.9).clamp(0.0, 1.0);
                let sheen = tileable_value_noise(u, v, 10, 223) * 0.65
                    + tileable_value_noise(u, v, 20, 251) * 0.35;

                let p = x * 4;
                row_bytes[p] = f32_to_u8(cloud);
                row_bytes[p + 1] = f32_to_u8(wisp);
                row_bytes[p + 2] = f32_to_u8(speck);
                row_bytes[p + 3] = f32_to_u8(sheen);
            }
        });

    ShaderLutBakeResult {
        size: dim,
        blue_noise_rgba,
        volumetric_mist_rgba,
        elapsed_ms: (t0.elapsed().as_secs_f64() * 1000.0 * 100.0).round() / 100.0,
    }
}
