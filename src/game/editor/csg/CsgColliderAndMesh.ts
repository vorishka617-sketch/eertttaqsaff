import * as THREE from 'three';
import type { CarvedWallCollider, SceneSubtractionRecord } from '../../../types/editor';
import {
  BASEMENT_COL_END,
  BASEMENT_COL_START,
  BASEMENT_END_ROW,
  BASEMENT_START_ROW,
  BASEMENT_Y,
  CELL_SIZE,
  DOOR_OPENING_WIDTH,
  MAP_COLS,
  MAP_ROWS,
  STAIR_COL_END,
  STAIR_COL_START,
  STAIR_END_ROW,
  STAIR_START_ROW,
  UPPER_MAX_ROW,
  WALL_HEIGHT,
} from '../../map/MapConstants';
import {
  computeSubtractionObbPlanes,
  createBoxPolySolid,
  type CsgUvMode,
  type ObbSubtractionPlanes,
  type PolySolid,
  type Vec3,
} from './CsgSolidOps';

export function solidsToBufferGeometry(
  solids: PolySolid[],
  uvMode: CsgUvMode,
): THREE.BufferGeometry | null {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];

  const upperW = MAP_COLS * CELL_SIZE;
  const upperD = UPPER_MAX_ROW * CELL_SIZE;
  const baseMinX = BASEMENT_COL_START * CELL_SIZE;
  const baseW = (BASEMENT_COL_END - BASEMENT_COL_START) * CELL_SIZE;
  const baseMinZ = BASEMENT_START_ROW * CELL_SIZE;
  const baseD = (BASEMENT_END_ROW - BASEMENT_START_ROW) * CELL_SIZE;

  const pushVertex = (v: Vec3, n: Vec3) => {
    positions.push(v.x, v.y, v.z);
    normals.push(n.x, n.y, n.z);

    if (uvMode === 'wall') {
      if (Math.abs(n.y) > 0.7) {
        uvs.push(v.x / CELL_SIZE, v.z / CELL_SIZE);
      } else if (Math.abs(n.x) >= Math.abs(n.z)) {
        uvs.push(v.z / CELL_SIZE, v.y / WALL_HEIGHT);
      } else {
        uvs.push(v.x / CELL_SIZE, v.y / WALL_HEIGHT);
      }
    } else if (uvMode === 'upper_floor') {
      uvs.push(v.x / upperW, 1 - v.z / upperD);
    } else if (uvMode === 'upper_ceil') {
      uvs.push(v.x / upperW, v.z / upperD);
    } else if (uvMode === 'basement_floor') {
      uvs.push((v.x - baseMinX) / baseW, 1 - (v.z - baseMinZ) / baseD);
    } else {
      uvs.push((v.x - baseMinX) / baseW, (v.z - baseMinZ) / baseD);
    }
  };

  for (let s = 0; s < solids.length; s++) {
    const faces = solids[s].faces;
    for (let f = 0; f < faces.length; f++) {
      const face = faces[f];
      const verts = face.verts;
      if (verts.length < 3) continue;
      const v0 = verts[0];
      for (let i = 1; i < verts.length - 1; i++) {
        pushVertex(v0, face.normal);
        pushVertex(verts[i], face.normal);
        pushVertex(verts[i + 1], face.normal);
      }
    }
  }

  if (positions.length === 0) return null;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Andrew's monotone chain 2D convex hull in XZ plane (returns CCW vertices).
 */
export function computeConvexHullXZ(
  points: { x: number; z: number }[],
): { x: number; z: number }[] {
  if (points.length <= 2) return [];
  const sorted = [...points].sort((a, b) =>
    Math.abs(a.x - b.x) > 1e-5 ? a.x - b.x : a.z - b.z,
  );
  const unique: { x: number; z: number }[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const p = sorted[i];
    const last = unique[unique.length - 1];
    if (!last || Math.hypot(p.x - last.x, p.z - last.z) > 1e-4) {
      unique.push(p);
    }
  }
  if (unique.length < 3) return [];

  const cross = (
    o: { x: number; z: number },
    a: { x: number; z: number },
    b: { x: number; z: number },
  ) => (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x);

  const lower: { x: number; z: number }[] = [];
  for (let i = 0; i < unique.length; i++) {
    const p = unique[i];
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 1e-6) {
      lower.pop();
    }
    lower.push(p);
  }

  const upper: { x: number; z: number }[] = [];
  for (let i = unique.length - 1; i >= 0; i--) {
    const p = unique[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 1e-6) {
      upper.pop();
    }
    upper.push(p);
  }

  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

export function isPointInsideConvexPolygonXZ(
  x: number,
  z: number,
  poly: { x: number; z: number }[],
): boolean {
  const n = poly.length;
  if (n < 3) return false;
  for (let i = 0; i < n; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % n];
    const cross = (b.x - a.x) * (z - a.z) - (b.z - a.z) * (x - a.x);
    if (cross < -1e-4) return false;
  }
  return true;
}

function getCellBaseFloorY(col: number, row: number): number {
  const isStairZone =
    row >= STAIR_START_ROW &&
    row < STAIR_END_ROW &&
    col >= STAIR_COL_START - 1 &&
    col <= STAIR_COL_END;
  const isBaseZone = row >= BASEMENT_START_ROW;
  return isBaseZone || isStairZone ? BASEMENT_Y : 0;
}

export function extractCarvedCollidersAndPassability(
  col: number,
  row: number,
  solids: PolySolid[],
  cellMinY?: number,
): { colliders: CarvedWallCollider[]; passable: boolean } {
  const floorY = cellMinY ?? getCellBaseFloorY(col, row);
  const walkMinY = floorY + 0.16;
  const walkMaxY = floorY + 1.68;

  const colliders: CarvedWallCollider[] = [];

  for (let i = 0; i < solids.length; i++) {
    const s = solids[i];
    if (s.maxY <= walkMinY || s.minY >= walkMaxY) {
      continue;
    }

    const ptsXZ: { x: number; z: number }[] = [];
    for (let f = 0; f < s.faces.length; f++) {
      const verts = s.faces[f].verts;
      for (let v = 0; v < verts.length; v++) {
        ptsXZ.push({ x: verts[v].x, z: verts[v].z });
      }
    }
    const hull = computeConvexHullXZ(ptsXZ);
    if (hull.length < 3) continue;

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let h = 0; h < hull.length; h++) {
      const p = hull[h];
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    if (maxX - minX < 0.03 || maxZ - minZ < 0.03) continue;

    colliders.push({
      id: `carved_${col}_${row}_${i}`,
      col,
      row,
      minX,
      maxX,
      minY: s.minY,
      maxY: s.maxY,
      minZ,
      maxZ,
      polyXZ: hull,
    });
  }

  const cellX0 = col * CELL_SIZE;
  const cellZ0 = row * CELL_SIZE;
  const gridN = 9;
  const step = CELL_SIZE / gridN;
  const clearanceR = 0.24;
  let clearCount = 0;

  for (let gz = 0; gz < gridN; gz++) {
    for (let gx = 0; gx < gridN; gx++) {
      const px = cellX0 + (gx + 0.5) * step;
      const pz = cellZ0 + (gz + 0.5) * step;
      let blocked = false;
      for (let cIdx = 0; cIdx < colliders.length; cIdx++) {
        const colBox = colliders[cIdx];
        if (
          px + clearanceR < colBox.minX ||
          px - clearanceR > colBox.maxX ||
          pz + clearanceR < colBox.minZ ||
          pz - clearanceR > colBox.maxZ
        ) {
          continue;
        }
        if (isPointInsideConvexPolygonXZ(px, pz, colBox.polyXZ)) {
          blocked = true;
          break;
        }
        const poly = colBox.polyXZ;
        for (let e = 0; e < poly.length; e++) {
          const a = poly[e];
          const b = poly[(e + 1) % poly.length];
          const abx = b.x - a.x;
          const abz = b.z - a.z;
          const lenSq = abx * abx + abz * abz || 1;
          const t = Math.max(0, Math.min(1, ((px - a.x) * abx + (pz - a.z) * abz) / lenSq));
          const cx = a.x + abx * t;
          const cz = a.z + abz * t;
          if ((px - cx) * (px - cx) + (pz - cz) * (pz - cz) < clearanceR * clearanceR) {
            blocked = true;
            break;
          }
        }
        if (blocked) break;
      }
      if (!blocked) clearCount++;
    }
  }

  return { colliders, passable: clearCount >= 8 };
}

export interface AffectedCellsSummary {
  obbs: ObbSubtractionPlanes[];
  wallCellKeys: Set<number>;
  upperFloorCellKeys: Set<number>;
  upperCeilCellKeys: Set<number>;
  basementFloorCellKeys: Set<number>;
  basementCeilCellKeys: Set<number>;
}

export function computeAffectedArchitectureCells(
  subtractions: SceneSubtractionRecord[],
  grid: number[][],
): AffectedCellsSummary {
  const obbs: ObbSubtractionPlanes[] = [];
  const wallCellKeys = new Set<number>();
  const upperFloorCellKeys = new Set<number>();
  const upperCeilCellKeys = new Set<number>();
  const basementFloorCellKeys = new Set<number>();
  const basementCeilCellKeys = new Set<number>();

  const margin = 0.045;

  for (let i = 0; i < subtractions.length; i++) {
    const sub = subtractions[i];
    if (!sub.enabled) continue;
    const obb = computeSubtractionObbPlanes(sub);
    obbs.push(obb);

    const minCol = Math.max(0, Math.floor((obb.minX - margin) / CELL_SIZE));
    const maxCol = Math.min(MAP_COLS - 1, Math.floor((obb.maxX + margin) / CELL_SIZE));
    const minRow = Math.max(0, Math.floor((obb.minZ - margin) / CELL_SIZE));
    const maxRow = Math.min(MAP_ROWS - 1, Math.floor((obb.maxZ + margin) / CELL_SIZE));

    const hitsUpperFloor = obb.minY < -0.025 && obb.maxY > -0.22;
    const hitsUpperCeil = obb.minY < WALL_HEIGHT + 0.22 && obb.maxY > WALL_HEIGHT + 0.025;
    const hitsBaseFloor = obb.minY < BASEMENT_Y - 0.025 && obb.maxY > BASEMENT_Y - 0.22;
    const hitsBaseCeil =
      obb.minY < BASEMENT_Y + WALL_HEIGHT + 0.22 && obb.maxY > BASEMENT_Y + WALL_HEIGHT + 0.025;

    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        const key = r * MAP_COLS + c;
        const cell = grid[r]?.[c] ?? 0;
        if (cell === 1 || cell === 3) wallCellKeys.add(key);
        if (r < UPPER_MAX_ROW) {
          if (hitsUpperFloor) upperFloorCellKeys.add(key);
          if (hitsUpperCeil) upperCeilCellKeys.add(key);
        }
        if (
          r >= BASEMENT_START_ROW &&
          r < BASEMENT_END_ROW &&
          c >= BASEMENT_COL_START &&
          c < BASEMENT_COL_END
        ) {
          if (hitsBaseFloor) basementFloorCellKeys.add(key);
          if (hitsBaseCeil) basementCeilCellKeys.add(key);
        }
      }
    }
  }

  return {
    obbs,
    wallCellKeys,
    upperFloorCellKeys,
    upperCeilCellKeys,
    basementFloorCellKeys,
    basementCeilCellKeys,
  };
}

export function createDoorJambSolids(col: number, row: number): PolySolid[] {
  const c = CELL_SIZE;
  const wx = (col + 0.5) * c;
  const wz = (row + 0.5) * c;
  const jambWidth = (c - DOOR_OPENING_WIDTH) / 2;
  const doorHeight = 2.38;
  const halfT = 0.23;

  const leftMaxX = col * c + jambWidth;
  const rightMinX = (col + 1) * c - jambWidth;

  return [
    createBoxPolySolid(col * c, leftMaxX, 0, WALL_HEIGHT, wz - halfT, wz + halfT),
    createBoxPolySolid(rightMinX, (col + 1) * c, 0, WALL_HEIGHT, wz - halfT, wz + halfT),
    createBoxPolySolid(
      wx - DOOR_OPENING_WIDTH * 0.5,
      wx + DOOR_OPENING_WIDTH * 0.5,
      doorHeight,
      WALL_HEIGHT,
      wz - halfT,
      wz + halfT,
    ),
  ];
}
