import * as THREE from 'three';
import {
  BASEMENT_Y,
  CELL_SIZE,
  HospitalLayout,
  MAP_COLS,
  MAP_ROWS,
  WALL_HEIGHT,
} from '../map/HospitalLayout';

function isSolidCell(grid: number[][], col: number, row: number): boolean {
  if (row < 0 || row >= MAP_ROWS || col < 0 || col >= MAP_COLS) return true;
  return grid[row][col] === 1;
}

/**
 * Bakes a static vertex-color lightmap (corner ambient occlusion + floor/ceiling crevice AO +
 * soft room-corner lamp bounce) onto static hospital geometry. Zero per-frame GPU overhead while
 * giving room corners, wainscots, and corridors deep grounded contact shadows.
 */
export function bakeStaticVertexLightmap(
  geo: THREE.BufferGeometry,
  layout: HospitalLayout,
  options?: { isBasement?: boolean; baseTint?: number; worldOffset?: THREE.Vector3 },
): THREE.BufferGeometry {
  const posAttr = geo.getAttribute('position');
  const normAttr = geo.getAttribute('normal');
  if (!posAttr || !normAttr) return geo;

  const count = posAttr.count;
  const colors = new Float32Array(count * 3);
  const grid = layout.grid;
  const lamps = layout.ceilingLamps;
  const ox = options?.worldOffset?.x ?? 0;
  const oy = options?.worldOffset?.y ?? 0;
  const oz = options?.worldOffset?.z ?? 0;

  // Base tint factor for subtle warm/cool tone separation
  const tmpColor = new THREE.Color(options?.baseTint ?? 0xffffff);
  const baseR = tmpColor.r;
  const baseG = tmpColor.g;
  const baseB = tmpColor.b;

  for (let i = 0; i < count; i++) {
    const wx = posAttr.getX(i) + ox;
    const wy = posAttr.getY(i) + oy;
    const wz = posAttr.getZ(i) + oz;
    const nx = normAttr.getX(i);
    const ny = normAttr.getY(i);
    const nz = normAttr.getZ(i);

    const isBasementLevel = wy < -1.2 || options?.isBasement === true;
    const floorRefY = isBasementLevel ? BASEMENT_Y : 0;
    const localY = wy - floorRefY;

    // 1. Vertical crevice Ambient Occlusion (floor-wall seam + ceiling-wall corner)
    const distFromFloor = Math.max(0, localY);
    const distFromCeil = Math.max(0, WALL_HEIGHT - localY);
    const floorSeamAo = Math.min(1, 0.56 + 0.44 * Math.min(1, distFromFloor / 0.85));
    const ceilSeamAo = Math.min(1, 0.62 + 0.38 * Math.min(1, distFromCeil / 0.72));
    let ao = floorSeamAo * ceilSeamAo;

    // 2. Horizontal wall-corner AO by probing sample point slightly along surface normal
    const px = wx + nx * 0.14;
    const pz = wz + nz * 0.14;
    const col = Math.floor(px / CELL_SIZE);
    const row = Math.floor(pz / CELL_SIZE);
    const localCellX = px - col * CELL_SIZE;
    const localCellZ = pz - row * CELL_SIZE;

    const wallW = isSolidCell(grid, col - 1, row);
    const wallE = isSolidCell(grid, col + 1, row);
    const wallN = isSolidCell(grid, col, row - 1);
    const wallS = isSolidCell(grid, col, row + 1);

    let wallCornerMul = 1.0;
    if (wallW && localCellX < 0.75) {
      wallCornerMul *= 0.64 + 0.36 * (localCellX / 0.75);
    }
    if (wallE && CELL_SIZE - localCellX < 0.75) {
      wallCornerMul *= 0.64 + 0.36 * ((CELL_SIZE - localCellX) / 0.75);
    }
    if (wallN && localCellZ < 0.75) {
      wallCornerMul *= 0.64 + 0.36 * (localCellZ / 0.75);
    }
    if (wallS && CELL_SIZE - localCellZ < 0.75) {
      wallCornerMul *= 0.64 + 0.36 * ((CELL_SIZE - localCellZ) / 0.75);
    }

    // Extra darkening for downward-facing ceiling underside & stairwell recesses
    if (ny < -0.5) {
      ao *= 0.84;
    }

    const totalAo = Math.max(0.32, Math.min(1.0, ao * wallCornerMul));

    // 3. Static baked soft corner bounce from room/corridor fixtures (non-zero in shadows)
    let bounceR = totalAo * 0.76;
    let bounceG = totalAo * 0.78;
    let bounceB = totalAo * 0.77;

    for (let li = 0; li < lamps.length; li++) {
      const l = lamps[li];
      if (l.isBasement !== isBasementLevel) continue;
      const dx = l.x - wx;
      const dy = l.y - wy;
      const dz = l.z - wz;
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq > 64.0) continue; // 8m static bounce radius

      const d = Math.sqrt(dSq);
      const invD = 1 / Math.max(0.35, d);
      const ndotl = Math.max(0.15, (nx * dx + ny * dy + nz * dz) * invD);
      const atten = Math.pow(Math.max(0, 1 - d / 8.0), 1.85) * 0.34 * ndotl * totalAo;

      const lr = ((l.color >> 16) & 255) / 255;
      const lg = ((l.color >> 8) & 255) / 255;
      const lb = (l.color & 255) / 255;
      bounceR += lr * atten;
      bounceG += lg * atten;
      bounceB += lb * atten;
    }

    colors[i * 3] = Math.min(1.12, bounceR * baseR);
    colors[i * 3 + 1] = Math.min(1.12, bounceG * baseG);
    colors[i * 3 + 2] = Math.min(1.12, bounceB * baseB);
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}
