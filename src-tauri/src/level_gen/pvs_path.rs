use nalgebra::Vector2;
use rayon::prelude::*;
use serde::Serialize;
use std::cmp::Ordering;
use std::collections::BinaryHeap;
use std::time::Instant;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PvsBakeResult {
    pub generation: u32,
    pub words_per_cell: usize,
    pub box_count: usize,
    pub bitset: Vec<u32>,
    pub elapsed_ms: f64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PathSolveResult {
    pub query_id: u32,
    pub found: bool,
    pub next_x: f32,
    pub next_z: f32,
    pub path_len: usize,
    pub elapsed_ms: f64,
}

const NEAR_GRACE_SQ: f32 = 5.4 * 5.4;

#[inline]
fn is_point_occluded_dda(
    cam_x: f32,
    cam_z: f32,
    tx: f32,
    tz: f32,
    cols: usize,
    rows: usize,
    inv_cell: f32,
    grid: &[u8],
    carved: &[u8],
) -> bool {
    let dx = tx - cam_x;
    let dz = tz - cam_z;
    if dx * dx + dz * dz <= NEAR_GRACE_SQ {
        return false;
    }

    let x0 = cam_x * inv_cell;
    let z0 = cam_z * inv_cell;
    let x1 = tx * inv_cell;
    let z1 = tz * inv_cell;

    let mut col = x0.floor() as i32;
    let mut row = z0.floor() as i32;
    let target_col = x1.floor() as i32;
    let target_row = z1.floor() as i32;

    if col == target_col && row == target_row {
        return false;
    }

    let rdx = x1 - x0;
    let rdz = z1 - z0;
    let step_x = if rdx >= 0.0 { 1 } else { -1 };
    let step_z = if rdz >= 0.0 { 1 } else { -1 };

    let t_delta_x = if rdx.abs() > 1e-6 { (1.0 / rdx).abs() } else { 1e9 };
    let t_delta_z = if rdz.abs() > 1e-6 { (1.0 / rdz).abs() } else { 1e9 };

    let mut t_max_x = if rdx.abs() > 1e-6 {
        let edge = if rdx > 0.0 { (col + 1) as f32 - x0 } else { x0 - col as f32 };
        edge * t_delta_x
    } else {
        1e9
    };
    let mut t_max_z = if rdz.abs() > 1e-6 {
        let edge = if rdz > 0.0 { (row + 1) as f32 - z0 } else { z0 - row as f32 };
        edge * t_delta_z
    } else {
        1e9
    };

    let cols_i = cols as i32;
    let rows_i = rows as i32;
    let max_steps = (cols + rows + 8).max(70);

    for _ in 0..max_steps {
        if t_max_x < t_max_z {
            col += step_x;
            t_max_x += t_delta_x;
        } else {
            row += step_z;
            t_max_z += t_delta_z;
        }
        if col == target_col && row == target_row {
            return false;
        }
        if row < 0 || row >= rows_i || col < 0 || col >= cols_i {
            continue;
        }
        let cell_idx = (row as usize) * cols + (col as usize);
        if grid[cell_idx] == 1 && carved[cell_idx] == 0 {
            return true;
        }
    }
    false
}

#[inline]
fn is_box_visible_from_cam(
    cam_x: f32,
    cam_z: f32,
    min_x: f32,
    min_z: f32,
    max_x: f32,
    max_z: f32,
    cols: usize,
    rows: usize,
    inv_cell: f32,
    grid: &[u8],
    carved: &[u8],
) -> bool {
    let cx = (min_x + max_x) * 0.5;
    let cz = (min_z + max_z) * 0.5;
    let dx = cx - cam_x;
    let dz = cz - cam_z;
    if dx * dx + dz * dz <= NEAR_GRACE_SQ {
        return true;
    }
    if !is_point_occluded_dda(cam_x, cam_z, cx, cz, cols, rows, inv_cell, grid, carved) {
        return true;
    }
    let pad_x = ((max_x - min_x) * 0.1).min(0.15);
    let pad_z = ((max_z - min_z) * 0.1).min(0.15);
    let x0 = min_x + pad_x;
    let x1 = max_x - pad_x;
    let z0 = min_z + pad_z;
    let z1 = max_z - pad_z;

    !is_point_occluded_dda(cam_x, cam_z, x0, z0, cols, rows, inv_cell, grid, carved)
        || !is_point_occluded_dda(cam_x, cam_z, x1, z0, cols, rows, inv_cell, grid, carved)
        || !is_point_occluded_dda(cam_x, cam_z, x1, z1, cols, rows, inv_cell, grid, carved)
        || !is_point_occluded_dda(cam_x, cam_z, x0, z1, cols, rows, inv_cell, grid, carved)
}

pub fn bake_pvs_bitset_impl(
    generation: u32,
    cols: usize,
    rows: usize,
    cell_size: f32,
    grid: Vec<u8>,
    carved: Vec<u8>,
    boxes: Vec<f32>,
) -> PvsBakeResult {
    let t0 = Instant::now();
    let total_cells = cols.saturating_mul(rows);
    let box_count = boxes.len() / 4;
    if cols == 0
        || rows == 0
        || box_count == 0
        || grid.len() < total_cells
        || carved.len() < total_cells
    {
        return PvsBakeResult {
            generation,
            words_per_cell: 1,
            box_count: 0,
            bitset: Vec::new(),
            elapsed_ms: 0.0,
        };
    }

    let safe_cell = cell_size.max(0.25);
    let inv_cell = 1.0 / safe_cell;
    let half = safe_cell * 0.38;
    let words_per_cell = ((box_count + 31) / 32).max(1);
    let mut bitset = vec![0u32; total_cells * words_per_cell];

    bitset
        .par_chunks_mut(cols * words_per_cell)
        .enumerate()
        .for_each(|(r, row_words)| {
            let base_z = (r as f32 + 0.5) * safe_cell;
            for c in 0..cols {
                let cell_idx = r * cols + c;
                if grid[cell_idx] == 1 && carved[cell_idx] == 0 {
                    continue;
                }
                let base_x = (c as f32 + 0.5) * safe_cell;
                let samples = [
                    (base_x, base_z),
                    (base_x - half, base_z - half),
                    (base_x + half, base_z - half),
                    (base_x + half, base_z + half),
                    (base_x - half, base_z + half),
                ];
                let cell_word_offset = c * words_per_cell;
                for b in 0..box_count {
                    let b4 = b * 4;
                    let min_x = boxes[b4];
                    let min_z = boxes[b4 + 1];
                    let max_x = boxes[b4 + 2];
                    let max_z = boxes[b4 + 3];

                    let mut vis = false;
                    for &(sx, sz) in &samples {
                        if is_box_visible_from_cam(
                            sx, sz, min_x, min_z, max_x, max_z, cols, rows, inv_cell, &grid,
                            &carved,
                        ) {
                            vis = true;
                            break;
                        }
                    }
                    if vis {
                        row_words[cell_word_offset + (b >> 5)] |= 1u32 << (b & 31);
                    }
                }
            }
        });

    PvsBakeResult {
        generation,
        words_per_cell,
        box_count,
        bitset,
        elapsed_ms: (t0.elapsed().as_secs_f64() * 1000.0 * 100.0).round() / 100.0,
    }
}

#[derive(Copy, Clone, Eq, PartialEq)]
struct AStarNode {
    f_cost: u32,
    g_cost: u32,
    idx: usize,
}

impl Ord for AStarNode {
    fn cmp(&self, other: &Self) -> Ordering {
        other
            .f_cost
            .cmp(&self.f_cost)
            .then_with(|| other.g_cost.cmp(&self.g_cost))
            .then_with(|| self.idx.cmp(&other.idx))
    }
}

impl PartialOrd for AStarNode {
    fn partial_cmp(&self, other: &Self) -> Option<Ordering> {
        Some(self.cmp(other))
    }
}

fn has_body_los_native(
    x1: f32,
    z1: f32,
    x2: f32,
    z2: f32,
    cols: usize,
    rows: usize,
    cell_size: f32,
    grid: &[u8],
    carved_passable: &[u8],
    half_width: f32,
) -> bool {
    let delta = Vector2::new(x2 - x1, z2 - z1);
    let dist = delta.norm();
    if dist < 0.15 {
        return true;
    }
    let perp = Vector2::new(-delta.y / dist, delta.x / dist);
    let steps = (dist / 0.4).ceil().max(1.0) as usize;
    let step_vec = delta / steps as f32;

    let blocked = |px: f32, pz: f32| -> bool {
        let col = (px / cell_size).floor() as i32;
        let row = (pz / cell_size).floor() as i32;
        if row < 0 || row >= rows as i32 || col < 0 || col >= cols as i32 {
            return true;
        }
        let idx = (row as usize) * cols + (col as usize);
        grid[idx] == 1 && carved_passable[idx] == 0
    };

    for i in 1..=steps {
        let c = Vector2::new(x1, z1) + step_vec * (i as f32);
        let l = c + perp * half_width;
        let r = c - perp * half_width;
        if blocked(c.x, c.y) || blocked(l.x, l.y) || blocked(r.x, r.y) {
            return false;
        }
    }
    true
}

#[allow(clippy::too_many_arguments)]
pub fn solve_path_impl(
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
    let t0 = Instant::now();
    let total_cells = cols.saturating_mul(rows);
    let safe_cell = cell_size.max(0.25);

    if cols < 3
        || rows < 3
        || grid.len() < total_cells
        || carved_passable.len() < total_cells
    {
        return PathSolveResult {
            query_id,
            found: false,
            next_x: to_x,
            next_z: to_z,
            path_len: 0,
            elapsed_ms: 0.0,
        };
    }

    let start_c = ((from_x / safe_cell).floor() as i32).clamp(1, cols as i32 - 2) as usize;
    let start_r = ((from_z / safe_cell).floor() as i32).clamp(1, rows as i32 - 2) as usize;
    let goal_c = ((to_x / safe_cell).floor() as i32).clamp(1, cols as i32 - 2) as usize;
    let goal_r = ((to_z / safe_cell).floor() as i32).clamp(1, rows as i32 - 2) as usize;

    if start_c == goal_c && start_r == goal_r {
        return PathSolveResult {
            query_id,
            found: true,
            next_x: to_x,
            next_z: to_z,
            path_len: 1,
            elapsed_ms: 0.0,
        };
    }

    let start_idx = start_r * cols + start_c;
    let goal_idx = goal_r * cols + goal_c;
    let mut g_scores = vec![u32::MAX; total_cells];
    let mut parent = vec![usize::MAX; total_cells];
    let mut closed = vec![false; total_cells];
    let mut heap = BinaryHeap::with_capacity(128);

    let manhattan = |c: usize, r: usize| -> u32 {
        (c.abs_diff(goal_c) + r.abs_diff(goal_r)) as u32
    };

    g_scores[start_idx] = 0;
    heap.push(AStarNode {
        f_cost: manhattan(start_c, start_r),
        g_cost: 0,
        idx: start_idx,
    });

    const DIRS: [(i32, i32); 4] = [(1, 0), (-1, 0), (0, 1), (0, -1)];
    let mut found = false;

    while let Some(curr) = heap.pop() {
        if curr.idx == goal_idx {
            found = true;
            break;
        }
        if closed[curr.idx] {
            continue;
        }
        closed[curr.idx] = true;

        let cr = (curr.idx / cols) as i32;
        let cc = (curr.idx % cols) as i32;

        for (dc, dr) in DIRS {
            let nc_i = cc + dc;
            let nr_i = cr + dr;
            if nc_i < 0 || nc_i >= cols as i32 || nr_i < 0 || nr_i >= rows as i32 {
                continue;
            }
            if !basement_unlocked && nc_i == basement_door_col && nr_i == basement_door_row {
                continue;
            }
            let nc = nc_i as usize;
            let nr = nr_i as usize;
            let n_idx = nr * cols + nc;
            if closed[n_idx] {
                continue;
            }
            let cell = grid[n_idx];
            let can_pass_carved = cell == 1 && carved_passable[n_idx] == 1;
            if cell != 0 && cell != 3 && !can_pass_carved {
                continue;
            }

            let next_g = curr.g_cost.saturating_add(1);
            if next_g < g_scores[n_idx] {
                g_scores[n_idx] = next_g;
                parent[n_idx] = curr.idx;
                heap.push(AStarNode {
                    f_cost: next_g.saturating_add(manhattan(nc, nr)),
                    g_cost: next_g,
                    idx: n_idx,
                });
            }
        }
    }

    if !found {
        return PathSolveResult {
            query_id,
            found: false,
            next_x: to_x,
            next_z: to_z,
            path_len: 0,
            elapsed_ms: (t0.elapsed().as_secs_f64() * 1000.0 * 100.0).round() / 100.0,
        };
    }

    let mut path_cells = Vec::with_capacity(64);
    let mut trace = goal_idx;
    while trace != usize::MAX && trace != start_idx && path_cells.len() < total_cells {
        path_cells.push(trace);
        trace = parent[trace];
    }

    let path_len = path_cells.len();
    let mut chosen_idx = if path_len > 0 {
        path_cells[path_len - 1]
    } else {
        goal_idx
    };

    if path_len > 1 {
        let max_lookahead = path_len.min(10);
        let start_k = path_len - max_lookahead;
        for &cell_idx in &path_cells[start_k..(path_len - 1)] {
            let cr = cell_idx / cols;
            let cc = cell_idx % cols;
            let wx = (cc as f32 + 0.5) * safe_cell;
            let wz = (cr as f32 + 0.5) * safe_cell;
            if has_body_los_native(
                from_x,
                from_z,
                wx,
                wz,
                cols,
                rows,
                safe_cell,
                &grid,
                &carved_passable,
                0.34,
            ) {
                chosen_idx = cell_idx;
                break;
            }
        }
    }

    let next_r = chosen_idx / cols;
    let next_c = chosen_idx % cols;
    let next_x = if chosen_idx == goal_idx {
        to_x
    } else {
        (next_c as f32 + 0.5) * safe_cell
    };
    let next_z = if chosen_idx == goal_idx {
        to_z
    } else {
        (next_r as f32 + 0.5) * safe_cell
    };

    PathSolveResult {
        query_id,
        found: true,
        next_x,
        next_z,
        path_len,
        elapsed_ms: (t0.elapsed().as_secs_f64() * 1000.0 * 100.0).round() / 100.0,
    }
}
