import * as THREE from 'three';
import type {
  CarvedWallCollider,
  RoomGroupId,
  SceneSubtractionRecord,
  SurfaceChannelKind,
} from '../../../types/editor';
import {
  computeAffectedArchitectureCells,
  createBoxPolySolid,
  createDoorJambSolids,
  extractCarvedCollidersAndPassability,
  solidsToBufferGeometry,
  subtractObbFromSolids,
} from '../../editor/CsgSubtractionEngine';
import type { HorrorSurfaceMaterial } from '../../shaders/HorrorShaderEngine';
import {
  BASEMENT_COL_END,
  BASEMENT_COL_START,
  BASEMENT_END_ROW,
  BASEMENT_START_ROW,
  BASEMENT_Y,
  CELL_SIZE,
  DOOR_OPENING_WIDTH,
  getRoomGroupForCell,
  getWallVerticalBoundsForCell,
  HospitalLayout,
  isVoidMapCell,
  MAP_COLS,
  MAP_ROWS,
  UPPER_MAX_ROW,
  WALL_HEIGHT,
} from '../../map/HospitalLayout';
import { bakeStaticVertexLightmap } from '../StaticLightmapBaker';
import {
  buildMergedArchMeshIntoGroup,
  CHUNK_CELLS,
  clearArchMeshGroup,
  type CullableArchChunk,
  makeSlabCellBox,
  makeSolidWallCellBox,
  serializeSetSig,
  SLAB_THICK,
} from './ArchChunkHelpers';

export { buildMergedArchMeshIntoGroup, clearArchMeshGroup, SLAB_THICK, type CullableArchChunk };

export interface ArchCsgBuilderState {
  archUncutGroup: THREE.Group;
  archCsgGroup: THREE.Group;
  archChunks: CullableArchChunk[];
  levelWallMeshes: THREE.Mesh[];
  uncutWallMeshes: THREE.Mesh[];
  csgWallMeshes: THREE.Mesh[];
  uncutGeosToDispose: THREE.BufferGeometry[];
  csgGeosToDispose: THREE.BufferGeometry[];
  lastUncutSignature: string | null;
}

export function runRebuildCsgArchitecture(
  state: ArchCsgBuilderState,
  layout: HospitalLayout,
  getRoomMat: (room: RoomGroupId, channel: SurfaceChannelKind) => HorrorSurfaceMaterial,
  partitionMat: THREE.Material,
  subtractions: SceneSubtractionRecord[],
  bakeColliders: boolean,
): {
  csgMs: number;
  colliders: CarvedWallCollider[];
  carvedCells: Set<number>;
  passableCells: Set<number>;
} {
  const c = CELL_SIZE;
  const bCols = BASEMENT_COL_END - BASEMENT_COL_START;
  const bRows = BASEMENT_END_ROW - BASEMENT_START_ROW;
  const jambWidth = (c - DOOR_OPENING_WIDTH) / 2;
  const doorHeight = 2.38;
  const t0 = performance.now();

  const hasOpen8Neighbor = (r: number, col: number): boolean => {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = col + dc;
        if (nr < 0 || nr >= MAP_ROWS || nc < 0 || nc >= MAP_COLS) continue;
        if (layout.grid[nr][nc] !== 1) return true;
      }
    }
    return false;
  };

  const affected = computeAffectedArchitectureCells(subtractions, layout.grid);
  const sig = [
    serializeSetSig(affected.wallCellKeys),
    serializeSetSig(affected.upperFloorCellKeys),
    serializeSetSig(affected.upperCeilCellKeys),
    serializeSetSig(affected.basementFloorCellKeys),
    serializeSetSig(affected.basementCeilCellKeys),
  ].join('|');

  if (sig !== state.lastUncutSignature) {
    state.lastUncutSignature = sig;
    state.archChunks.length = 0;
    state.uncutWallMeshes.length = 0;
    clearArchMeshGroup(state.archUncutGroup, state.uncutGeosToDispose);

    const chunkCols = Math.ceil(MAP_COLS / CHUNK_CELLS);
    const chunkRows = Math.ceil(MAP_ROWS / CHUNK_CELLS);

    for (let cr = 0; cr < chunkRows; cr++) {
      const rStart = cr * CHUNK_CELLS;
      const rEnd = Math.min(MAP_ROWS, rStart + CHUNK_CELLS);
      for (let cc = 0; cc < chunkCols; cc++) {
        const cStart = cc * CHUNK_CELLS;
        const cEnd = Math.min(MAP_COLS, cStart + CHUNK_CELLS);

        const buckets = new Map<
          string,
          {
            geos: THREE.BufferGeometry[];
            mat: THREE.Material;
            tier: 'upper' | 'basement' | 'shared';
            castShadow: boolean;
            isBasement: boolean;
            wallTag?: { room: RoomGroupId; tier: 'upper' | 'basement' | 'shared' };
          }
        >();
        const pushToBucket = (
          bucketKey: string,
          geo: THREE.BufferGeometry,
          mat: THREE.Material,
          tier: 'upper' | 'basement' | 'shared',
          castShadow: boolean,
          isBasement: boolean,
          wallTag?: { room: RoomGroupId; tier: 'upper' | 'basement' | 'shared' },
        ) => {
          let b = buckets.get(bucketKey);
          if (!b) {
            b = { geos: [], mat, tier, castShadow, isBasement, wallTag };
            buckets.set(bucketKey, b);
          }
          b.geos.push(geo);
        };
        const jambGeos: THREE.BufferGeometry[] = [];

        for (let r = rStart; r < rEnd; r++) {
          for (let col = cStart; col < cEnd; col++) {
            const key = r * MAP_COLS + col;
            const room = getRoomGroupForCell(col, r);

            if (r < UPPER_MAX_ROW && !isVoidMapCell(col, r)) {
              const u0 = col / MAP_COLS;
              const u1 = (col + 1) / MAP_COLS;
              if (!affected.upperFloorCellKeys.has(key)) {
                pushToBucket(
                  `${room}_floor_u`,
                  makeSlabCellBox(col, r, -SLAB_THICK, 0, u0, u1, 1 - r / UPPER_MAX_ROW, 1 - (r + 1) / UPPER_MAX_ROW, false),
                  getRoomMat(room, 'floor'),
                  'upper',
                  false,
                  false,
                );
              }
              if (!affected.upperCeilCellKeys.has(key)) {
                pushToBucket(
                  `${room}_ceiling_u`,
                  makeSlabCellBox(col, r, WALL_HEIGHT, WALL_HEIGHT + SLAB_THICK, u0, u1, (r + 1) / UPPER_MAX_ROW, r / UPPER_MAX_ROW, true),
                  getRoomMat(room, 'ceiling'),
                  'upper',
                  false,
                  false,
                );
              }
            }

            if (
              r >= BASEMENT_START_ROW &&
              r < BASEMENT_END_ROW &&
              col >= BASEMENT_COL_START &&
              col < BASEMENT_COL_END &&
              !isVoidMapCell(col, r)
            ) {
              const u0 = (col - BASEMENT_COL_START) / bCols;
              const u1 = (col - BASEMENT_COL_START + 1) / bCols;
              if (!affected.basementFloorCellKeys.has(key)) {
                pushToBucket(
                  `${room}_floor_b`,
                  makeSlabCellBox(
                    col, r, BASEMENT_Y - SLAB_THICK, BASEMENT_Y, u0, u1,
                    1 - (r - BASEMENT_START_ROW) / bRows,
                    1 - (r - BASEMENT_START_ROW + 1) / bRows,
                    false,
                  ),
                  getRoomMat(room, 'floor'),
                  'basement',
                  false,
                  true,
                );
              }
              if (!affected.basementCeilCellKeys.has(key)) {
                pushToBucket(
                  `${room}_ceiling_b`,
                  makeSlabCellBox(
                    col, r, BASEMENT_Y + WALL_HEIGHT, BASEMENT_Y + WALL_HEIGHT + SLAB_THICK, u0, u1,
                    (r - BASEMENT_START_ROW + 1) / bRows,
                    (r - BASEMENT_START_ROW) / bRows,
                    true,
                  ),
                  getRoomMat(room, 'ceiling'),
                  'basement',
                  false,
                  true,
                );
              }
            }

            if (affected.wallCellKeys.has(key)) continue;

            const cell = layout.grid[r][col];
            const wx = (col + 0.5) * c;
            const wz = (r + 0.5) * c;

            if (cell === 1) {
              if (!hasOpen8Neighbor(r, col)) continue;
              const bounds = getWallVerticalBoundsForCell(r, col);
              const wallBox = makeSolidWallCellBox(col, r, bounds.bottomY, bounds.topY);
              const wallRoom: RoomGroupId = bounds.isBasementMat
                ? room === 'boiler' ? 'boiler' : 'basement'
                : room;
              pushToBucket(
                `${wallRoom}_wall_${bounds.tier}`,
                wallBox,
                getRoomMat(wallRoom, 'wall'),
                bounds.tier,
                true,
                bounds.isBasementMat,
                { room: wallRoom, tier: bounds.tier },
              );
            } else if (cell === 3) {
              const gL = new THREE.BoxGeometry(jambWidth, WALL_HEIGHT, 0.46);
              gL.translate(col * c + jambWidth / 2, WALL_HEIGHT / 2, wz);
              const gR = new THREE.BoxGeometry(jambWidth, WALL_HEIGHT, 0.46);
              gR.translate((col + 1) * c - jambWidth / 2, WALL_HEIGHT / 2, wz);
              const topH = WALL_HEIGHT - doorHeight;
              const gT = new THREE.BoxGeometry(DOOR_OPENING_WIDTH, topH, 0.46);
              gT.translate(wx, doorHeight + topH / 2, wz);
              jambGeos.push(gL, gR, gT);
            }
          }
        }

        for (const b of buckets.values()) {
          buildMergedArchMeshIntoGroup(
            b.geos, b.mat, state.archUncutGroup, state.uncutGeosToDispose, layout, state.archChunks, state.uncutWallMeshes,
            b.tier, { castShadow: b.castShadow, receiveShadow: true, bakeLightmap: true, isBasement: b.isBasement, wallTag: b.wallTag },
          );
        }
        buildMergedArchMeshIntoGroup(
          jambGeos, partitionMat, state.archUncutGroup, state.uncutGeosToDispose, layout, state.archChunks, state.uncutWallMeshes,
          'upper', { castShadow: true, receiveShadow: true, bakeLightmap: true, isBasement: false },
        );
      }
    }
  }

  state.csgWallMeshes.length = 0;
  clearArchMeshGroup(state.archCsgGroup, state.csgGeosToDispose);

  const colliders: CarvedWallCollider[] = [];
  const carvedCells = new Set<number>();
  const passableCells = new Set<number>();
  const allObbs = affected.obbs;
  const collisionObbs = allObbs.filter((o) => o.sub.carveCollision);

  const wallCsgByRoom = new Map<
    string,
    { room: RoomGroupId; isBasement: boolean; solids: ReturnType<typeof createBoxPolySolid>[] }
  >();
  const doorJambCsgSolids: ReturnType<typeof createBoxPolySolid>[] = [];

  for (const key of affected.wallCellKeys) {
    const r = Math.floor(key / MAP_COLS);
    const col = key % MAP_COLS;
    const cell = layout.grid[r][col];
    const x0 = col * c;
    const x1 = (col + 1) * c;
    const z0 = r * c;
    const z1 = (r + 1) * c;
    const bounds = getWallVerticalBoundsForCell(r, col);

    const initialSolids =
      cell === 3
        ? createDoorJambSolids(col, r)
        : [createBoxPolySolid(x0, x1, bounds.bottomY, bounds.topY, z0, z1)];

    let carvedVisual = initialSolids;
    for (let i = 0; i < allObbs.length; i++) {
      carvedVisual = subtractObbFromSolids(carvedVisual, allObbs[i]);
    }

    if (cell === 3) {
      doorJambCsgSolids.push(...carvedVisual);
    } else {
      const baseCellRoom = getRoomGroupForCell(col, r);
      const wallRoom: RoomGroupId = bounds.isBasementMat
        ? baseCellRoom === 'boiler' ? 'boiler' : 'basement'
        : baseCellRoom;
      const wKey = `${wallRoom}_${bounds.isBasementMat ? 'b' : 'u'}`;
      let entry = wallCsgByRoom.get(wKey);
      if (!entry) {
        entry = { room: wallRoom, isBasement: bounds.isBasementMat, solids: [] };
        wallCsgByRoom.set(wKey, entry);
      }
      entry.solids.push(...carvedVisual);
    }

    if (bakeColliders && collisionObbs.length > 0) {
      let carvedColSolids = initialSolids;
      for (let i = 0; i < collisionObbs.length; i++) {
        carvedColSolids = subtractObbFromSolids(carvedColSolids, collisionObbs[i]);
      }
      const touched = collisionObbs.some(
        (o) => o.maxX >= x0 - 0.045 && o.minX <= x1 + 0.045 && o.maxZ >= z0 - 0.045 && o.minZ <= z1 + 0.045,
      );
      if (touched) {
        carvedCells.add(key);
        const extracted = extractCarvedCollidersAndPassability(col, r, carvedColSolids, bounds.bottomY);
        colliders.push(...extracted.colliders);
        if (extracted.passable) passableCells.add(key);
      }
    }
  }

  const pushCsgSolidsMesh = (
    solids: ReturnType<typeof createBoxPolySolid>[],
    uvMode: Parameters<typeof solidsToBufferGeometry>[1],
    mat: THREE.Material,
    castShadow: boolean,
    isBasement: boolean,
    wallTag?: { room: RoomGroupId; tier: 'upper' | 'basement' | 'shared' },
  ) => {
    if (solids.length === 0) return;
    const geo = solidsToBufferGeometry(solids, uvMode);
    if (!geo) return;
    bakeStaticVertexLightmap(geo, layout, { isBasement });
    state.csgGeosToDispose.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    if (wallTag) {
      mesh.userData.isLevelWallMesh = true;
      mesh.userData.levelWallRoom = wallTag.room;
      mesh.userData.levelWallTier = wallTag.tier;
      state.csgWallMeshes.push(mesh);
    }
    state.archCsgGroup.add(mesh);
  };

  for (const entry of wallCsgByRoom.values()) {
    pushCsgSolidsMesh(entry.solids, 'wall', getRoomMat(entry.room, 'wall'), true, entry.isBasement, {
      room: entry.room,
      tier: entry.isBasement ? 'basement' : 'upper',
    });
  }
  pushCsgSolidsMesh(doorJambCsgSolids, 'wall', partitionMat, true, false);

  const carveSlabGroup = (
    cellKeys: Set<number>,
    minY: number,
    maxY: number,
    uvMode: Parameters<typeof solidsToBufferGeometry>[1],
    channel: SurfaceChannelKind,
    isBasement: boolean,
  ) => {
    if (cellKeys.size === 0) return;
    const byRoom = new Map<RoomGroupId, ReturnType<typeof createBoxPolySolid>[]>();
    for (const key of cellKeys) {
      const r = Math.floor(key / MAP_COLS);
      const col = key % MAP_COLS;
      const room = getRoomGroupForCell(col, r);
      let slab = [createBoxPolySolid(col * c, (col + 1) * c, minY, maxY, r * c, (r + 1) * c)];
      for (let i = 0; i < allObbs.length; i++) {
        slab = subtractObbFromSolids(slab, allObbs[i]);
      }
      let arr = byRoom.get(room);
      if (!arr) {
        arr = [];
        byRoom.set(room, arr);
      }
      arr.push(...slab);
    }
    for (const [room, solids] of byRoom.entries()) {
      pushCsgSolidsMesh(solids, uvMode, getRoomMat(room, channel), false, isBasement);
    }
  };

  carveSlabGroup(affected.upperFloorCellKeys, -SLAB_THICK, 0, 'upper_floor', 'floor', false);
  carveSlabGroup(affected.upperCeilCellKeys, WALL_HEIGHT, WALL_HEIGHT + SLAB_THICK, 'upper_ceil', 'ceiling', false);
  carveSlabGroup(affected.basementFloorCellKeys, BASEMENT_Y - SLAB_THICK, BASEMENT_Y, 'basement_floor', 'floor', true);
  carveSlabGroup(affected.basementCeilCellKeys, BASEMENT_Y + WALL_HEIGHT, BASEMENT_Y + WALL_HEIGHT + SLAB_THICK, 'basement_ceil', 'ceiling', true);

  state.levelWallMeshes.length = 0;
  for (let i = 0; i < state.uncutWallMeshes.length; i++) state.levelWallMeshes.push(state.uncutWallMeshes[i]);
  for (let i = 0; i < state.csgWallMeshes.length; i++) state.levelWallMeshes.push(state.csgWallMeshes[i]);

  if (bakeColliders) {
    layout.applyBakedCsgColliders(colliders, carvedCells, passableCells);
  }

  return {
    csgMs: Math.round((performance.now() - t0) * 100) / 100,
    colliders,
    carvedCells,
    passableCells,
  };
}
