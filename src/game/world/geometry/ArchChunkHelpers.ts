import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { RoomGroupId } from '../../../types/editor';
import { CELL_SIZE, HospitalLayout, MAP_COLS, WALL_HEIGHT } from '../../map/HospitalLayout';
import { bakeStaticVertexLightmap } from '../StaticLightmapBaker';

export interface CullableArchChunk {
  mesh: THREE.Mesh;
  bounds: THREE.Box3;
  tier: 'upper' | 'basement' | 'shared';
}

export const SLAB_THICK = 0.22;
export const CHUNK_CELLS = 3;

export function clearArchMeshGroup(grp: THREE.Group, geos: THREE.BufferGeometry[]): void {
  for (let i = grp.children.length - 1; i >= 0; i--) {
    grp.remove(grp.children[i]);
  }
  for (let i = 0; i < geos.length; i++) {
    geos[i].dispose();
  }
  geos.length = 0;
}

export function buildMergedArchMeshIntoGroup(
  geos: THREE.BufferGeometry[],
  mat: THREE.Material,
  targetGroup: THREE.Group,
  trackDisposables: THREE.BufferGeometry[],
  layout: HospitalLayout,
  archChunks: CullableArchChunk[],
  uncutWallMeshes?: THREE.Mesh[],
  chunkTier?: 'upper' | 'basement' | 'shared',
  shadowOpts?: {
    castShadow: boolean;
    receiveShadow: boolean;
    bakeLightmap?: boolean;
    isBasement?: boolean;
    wallTag?: { room: RoomGroupId; tier: 'upper' | 'basement' | 'shared' };
  },
): void {
  if (geos.length === 0) return;
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  if (!merged) return;
  if (shadowOpts?.bakeLightmap) {
    bakeStaticVertexLightmap(merged, layout, { isBasement: shadowOpts.isBasement });
  }
  merged.computeBoundingBox();
  trackDisposables.push(merged);
  const mesh = new THREE.Mesh(merged, mat);
  mesh.castShadow = shadowOpts?.castShadow ?? false;
  mesh.receiveShadow = shadowOpts?.receiveShadow ?? true;
  if (shadowOpts?.wallTag && uncutWallMeshes) {
    mesh.userData.isLevelWallMesh = true;
    mesh.userData.levelWallRoom = shadowOpts.wallTag.room;
    mesh.userData.levelWallTier = shadowOpts.wallTag.tier;
    uncutWallMeshes.push(mesh);
  }
  targetGroup.add(mesh);
  if (chunkTier && merged.boundingBox) {
    archChunks.push({
      mesh,
      bounds: merged.boundingBox.clone(),
      tier: chunkTier,
    });
  }
}

export function makeSlabCellBox(
  col: number,
  row: number,
  minY: number,
  maxY: number,
  u0: number,
  u1: number,
  vTop: number,
  vBot: number,
  flipVForCeiling: boolean,
): THREE.BufferGeometry {
  const c = CELL_SIZE;
  const h = maxY - minY;
  const g = new THREE.BoxGeometry(c, h, c);
  const uvAttr = g.getAttribute('uv');
  const normAttr = g.getAttribute('normal');
  for (let i = 0; i < uvAttr.count; i++) {
    const ny = normAttr.getY(i);
    if (Math.abs(ny) > 0.5) {
      const lu = uvAttr.getX(i);
      const lv = uvAttr.getY(i);
      const mappedU = u0 + lu * (u1 - u0);
      const mappedV = flipVForCeiling
        ? (ny > 0 ? vTop + lv * (vBot - vTop) : vBot + lv * (vTop - vBot))
        : vBot + lv * (vTop - vBot);
      uvAttr.setXY(i, mappedU, mappedV);
    } else {
      uvAttr.setXY(i, uvAttr.getX(i) / (MAP_COLS * 0.5), uvAttr.getY(i) * 0.08);
    }
  }
  g.translate((col + 0.5) * c, (minY + maxY) * 0.5, (row + 0.5) * c);
  return g;
}

export function makeSolidWallCellBox(
  col: number,
  row: number,
  bottomY: number,
  topY: number,
): THREE.BufferGeometry {
  const c = CELL_SIZE;
  const h = Math.max(0.2, topY - bottomY);
  const g = new THREE.BoxGeometry(c, h, c);
  const uvAttr = g.getAttribute('uv');
  const normAttr = g.getAttribute('normal');
  const vScale = h / WALL_HEIGHT;
  for (let i = 0; i < uvAttr.count; i++) {
    if (Math.abs(normAttr.getY(i)) < 0.5) {
      uvAttr.setY(i, uvAttr.getY(i) * vScale);
    }
  }
  g.translate((col + 0.5) * c, bottomY + h * 0.5, (row + 0.5) * c);
  return g;
}

export function serializeSetSig(s: Set<number>): string {
  if (s.size === 0) return '';
  return Array.from(s).sort((a, b) => a - b).join(',');
}
