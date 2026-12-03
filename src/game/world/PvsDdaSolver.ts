import {
  CELL_SIZE,
  HospitalLayout,
  MAP_COLS,
  MAP_ROWS,
} from '../map/HospitalLayout';

export const NEAR_GRACE_SQ = 5.4 * 5.4;
const DDA_MAX_STEPS = MAP_COLS + MAP_ROWS + 8;

export const PERSISTENT_INTERACTABLE_TYPES = new Set<string>([
  'cabinet',
  'nailed_crate',
  'vent_grate',
  'chained_barrier',
  'electrical_panel',
  'generator_power',
  'generator_lights',
  'safe_box',
  'morgue_glass',
  'door',
  'basement_door',
  'locker',
  'exit',
]);

export function isPointOccludedByGridWalls(
  camX: number,
  camZ: number,
  tx: number,
  tz: number,
  layout: HospitalLayout,
): boolean {
  const dx = tx - camX;
  const dz = tz - camZ;
  if (dx * dx + dz * dz <= NEAR_GRACE_SQ) return false;

  const invCell = 1 / CELL_SIZE;
  const x0 = camX * invCell;
  const z0 = camZ * invCell;
  const x1 = tx * invCell;
  const z1 = tz * invCell;

  let col = Math.floor(x0);
  let row = Math.floor(z0);
  const targetCol = Math.floor(x1);
  const targetRow = Math.floor(z1);

  if (col === targetCol && row === targetRow) return false;

  const rdx = x1 - x0;
  const rdz = z1 - z0;
  const stepX = rdx >= 0 ? 1 : -1;
  const stepZ = rdz >= 0 ? 1 : -1;

  const tDeltaX = Math.abs(rdx) > 1e-6 ? Math.abs(1 / rdx) : 1e9;
  const tDeltaZ = Math.abs(rdz) > 1e-6 ? Math.abs(1 / rdz) : 1e9;

  let tMaxX =
    Math.abs(rdx) > 1e-6
      ? (rdx > 0 ? col + 1 - x0 : x0 - col) * tDeltaX
      : 1e9;
  let tMaxZ =
    Math.abs(rdz) > 1e-6
      ? (rdz > 0 ? row + 1 - z0 : z0 - row) * tDeltaZ
      : 1e9;

  const grid = layout.grid;
  const carved = layout.carvedWallCellKeys;

  for (let step = 0; step < DDA_MAX_STEPS; step++) {
    if (tMaxX < tMaxZ) {
      col += stepX;
      tMaxX += tDeltaX;
    } else {
      row += stepZ;
      tMaxZ += tDeltaZ;
    }

    if (col === targetCol && row === targetRow) return false;
    if (row < 0 || row >= MAP_ROWS || col < 0 || col >= MAP_COLS) continue;
    if (grid[row][col] === 1 && !carved.has(row * MAP_COLS + col)) {
      return true;
    }
  }

  return false;
}

export function isBoxOccludedByGridWalls(
  camX: number,
  camZ: number,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  layout: HospitalLayout,
): boolean {
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const dxCenter = cx - camX;
  const dzCenter = cz - camZ;
  if (dxCenter * dxCenter + dzCenter * dzCenter <= NEAR_GRACE_SQ) {
    return false;
  }

  if (!isPointOccludedByGridWalls(camX, camZ, cx, cz, layout)) return false;
  const padX = Math.min(0.15, (maxX - minX) * 0.1);
  const padZ = Math.min(0.15, (maxZ - minZ) * 0.1);
  const x0 = minX + padX;
  const x1 = maxX - padX;
  const z0 = minZ + padZ;
  const z1 = maxZ - padZ;
  if (!isPointOccludedByGridWalls(camX, camZ, x0, z0, layout)) return false;
  if (!isPointOccludedByGridWalls(camX, camZ, x1, z0, layout)) return false;
  if (!isPointOccludedByGridWalls(camX, camZ, x1, z1, layout)) return false;
  if (!isPointOccludedByGridWalls(camX, camZ, x0, z1, layout)) return false;
  return true;
}
