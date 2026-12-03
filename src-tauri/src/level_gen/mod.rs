mod luts;
mod pvs_path;
mod textures;

pub use luts::ShaderLutBakeResult;
pub use pvs_path::{PathSolveResult, PvsBakeResult};
pub use textures::PbrTextureMapsResult;

#[inline]
pub(crate) fn hash_2d(x: i32, y: i32, seed: i32) -> f32 {
    let mut h = x
        .wrapping_mul(374_761_393)
        .wrapping_add(y.wrapping_mul(668_265_263))
        .wrapping_add(seed.wrapping_mul(1_442_695_041));
    h ^= (h as u32 >> 13) as i32;
    h = h.wrapping_mul(1_274_126_177);
    let u = (h as u32) ^ ((h as u32) >> 16);
    (u as f32) / 4_294_967_295.0
}

#[inline]
pub(crate) fn tileable_value_noise(u: f32, v: f32, freq: i32, seed: i32) -> f32 {
    let f = freq.max(1);
    let gx = u * f as f32;
    let gy = v * f as f32;
    let x0 = gx.floor() as i32;
    let y0 = gy.floor() as i32;
    let fx = gx - x0 as f32;
    let fy = gy - y0 as f32;
    let sx = fx * fx * (3.0 - 2.0 * fx);
    let sy = fy * fy * (3.0 - 2.0 * fy);

    let ix0 = x0.rem_euclid(f);
    let iy0 = y0.rem_euclid(f);
    let ix1 = (ix0 + 1) % f;
    let iy1 = (iy0 + 1) % f;

    let n00 = hash_2d(ix0, iy0, seed);
    let n10 = hash_2d(ix1, iy0, seed);
    let n01 = hash_2d(ix0, iy1, seed);
    let n11 = hash_2d(ix1, iy1, seed);

    let nx0 = n00 + (n10 - n00) * sx;
    let nx1 = n01 + (n11 - n01) * sx;
    nx0 + (nx1 - nx0) * sy
}

#[inline]
pub(crate) fn f32_to_u8(v: f32) -> u8 {
    (v.clamp(0.0, 1.0) * 255.0).round() as u8
}

#[tauri::command]
pub fn rust_bake_shader_luts(size: usize) -> ShaderLutBakeResult {
    luts::bake_shader_luts_impl(size)
}

#[tauri::command]
pub fn rust_bake_pvs_bitset(
    generation: u32,
    cols: usize,
    rows: usize,
    cell_size: f32,
    grid: Vec<u8>,
    carved: Vec<u8>,
    boxes: Vec<f32>,
) -> PvsBakeResult {
    pvs_path::bake_pvs_bitset_impl(generation, cols, rows, cell_size, grid, carved, boxes)
}

#[tauri::command]
pub fn rust_solve_path(
    query_id: u32,
    from_x: f32,
    from_z: f32,
    to_x: f32,
    to_z: f32,
    cols: usize,
    rows: usize,
    cell_size: f32,
    basement_unlocked: bool,
    basement_door_col: i32,
    basement_door_row: i32,
    grid: Vec<u8>,
    carved_passable: Vec<u8>,
) -> PathSolveResult {
    pvs_path::solve_path_impl(
        query_id,
        from_x,
        from_z,
        to_x,
        to_z,
        cols,
        rows,
        cell_size,
        basement_unlocked,
        basement_door_col,
        basement_door_row,
        grid,
        carved_passable,
    )
}

#[tauri::command]
pub fn rust_generate_pbr_texture_maps(
    size: usize,
    seed: u32,
    surface_kind: String,
) -> PbrTextureMapsResult {
    textures::generate_pbr_texture_maps_impl(size, seed, surface_kind)
}
