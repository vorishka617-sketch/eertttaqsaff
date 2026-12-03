import * as THREE from 'three';
import {
  BASEMENT_OCCLUDE_Z,
  CELL_SIZE,
  HospitalLayout,
  MAP_COLS,
  MAP_ROWS,
  UPPER_OCCLUDE_Z,
} from '../map/HospitalLayout';
import type { InteractableItem } from '../../types/game';
import type { PvsBakeResult } from '../workers/ComputeWorkerPool';
import type { HospitalGeometryResult } from './HospitalGeometryBuilder';
import {
  isBoxOccludedByGridWalls,
  isPointOccludedByGridWalls,
  NEAR_GRACE_SQ,
  PERSISTENT_INTERACTABLE_TYPES,
} from './PvsDdaSolver';

export interface SceneCullOptions {
  playerY: number;
  playerZ: number;
  isNoclipFlyover: boolean;
  basementKeyDropped: boolean;
}

export interface PvsBakeInputs {
  generation: number;
  grid: Uint8Array;
  carved: Uint8Array;
  boxes: Float32Array;
  boxCount: number;
}

export class SceneCuller {
  private readonly frustum = new THREE.Frustum();
  private readonly projScreenMatrix = new THREE.Matrix4();
  private readonly box = new THREE.Box3();
  private readonly minVec = new THREE.Vector3();
  private readonly maxVec = new THREE.Vector3();

  private pvsGeneration = 0;
  private pvsBake: PvsBakeResult | null = null;
  private pvsIndexByChunk = new Map<object, number>();
  private pvsIndexByArch = new Map<string, number>();
  private pvsIndexByObject = new Map<string, number>();
  private pvsIndexByLamp = new Map<number, number>();
  private pvsIndexByDecal = new Map<number, number>();

  private localCellOcclusionCache = new Map<number, Uint8Array>();
  private localCacheCellKey = -1;

  public invalidateCache(): void {
    this.pvsGeneration++;
    this.pvsBake = null;
    this.localCellOcclusionCache.clear();
    this.localCacheCellKey = -1;
  }

  public getGeneration(): number {
    return this.pvsGeneration;
  }

  public applyPvsBake(bake: PvsBakeResult): void {
    if (bake.generation !== this.pvsGeneration) return;
    this.pvsBake = bake;
  }

  public buildPvsInputs(layout: HospitalLayout, geom: HospitalGeometryResult): PvsBakeInputs {
    this.pvsGeneration++;
    this.pvsBake = null;
    this.localCellOcclusionCache.clear();
    this.pvsIndexByChunk.clear();
    this.pvsIndexByArch.clear();
    this.pvsIndexByObject.clear();
    this.pvsIndexByLamp.clear();
    this.pvsIndexByDecal.clear();

    const coords: number[] = [];
    let nextIdx = 0;

    for (let i = 0; i < geom.archChunks.length; i++) {
      const ch = geom.archChunks[i];
      this.pvsIndexByChunk.set(ch, nextIdx++);
      coords.push(ch.bounds.min.x, ch.bounds.min.z, ch.bounds.max.x, ch.bounds.max.z);
    }

    for (const [id, grp] of geom.archBlockGroups) {
      const child = grp.children[0] as THREE.Mesh | undefined;
      if (!child?.geometry) continue;
      if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
      const bb = child.geometry.boundingBox;
      if (!bb) continue;
      const hw = (bb.max.x - bb.min.x) * 0.5;
      const hd = (bb.max.z - bb.min.z) * 0.5;
      const absCos = Math.abs(Math.cos(grp.rotation.y));
      const absSin = Math.abs(Math.sin(grp.rotation.y));
      const rx = hw * absCos + hd * absSin + 0.08;
      const rz = hw * absSin + hd * absCos + 0.08;
      this.pvsIndexByArch.set(id, nextIdx++);
      coords.push(grp.position.x - rx, grp.position.z - rz, grp.position.x + rx, grp.position.z + rz);
    }

    for (const [id, grp] of geom.sceneObjectGroups) {
      const rad = 1.95 * Math.max(1, grp.scale.x, grp.scale.z);
      this.pvsIndexByObject.set(id, nextIdx++);
      coords.push(grp.position.x - rad, grp.position.z - rad, grp.position.x + rad, grp.position.z + rad);
    }

    for (let i = 0; i < geom.ceilingLampVisuals.length; i++) {
      const l = geom.ceilingLampVisuals[i];
      this.pvsIndexByLamp.set(i, nextIdx++);
      coords.push(l.x - 0.35, l.z - 0.35, l.x + 0.35, l.z + 0.35);
    }

    for (let i = 0; i < geom.bloodDecalMeshes.length; i++) {
      const d = geom.bloodDecalMeshes[i];
      let dBox = d.userData._cullBox as THREE.Box3 | undefined;
      if (!dBox) {
        dBox = new THREE.Box3().setFromObject(d);
        d.userData._cullBox = dBox;
      }
      this.pvsIndexByDecal.set(i, nextIdx++);
      coords.push(dBox.min.x, dBox.min.z, dBox.max.x, dBox.max.z);
    }

    const totalCells = MAP_ROWS * MAP_COLS;
    const grid = new Uint8Array(totalCells);
    const carved = new Uint8Array(totalCells);
    for (let r = 0; r < MAP_ROWS; r++) {
      const rowArr = layout.grid[r];
      const off = r * MAP_COLS;
      for (let c = 0; c < MAP_COLS; c++) {
        const idx = off + c;
        grid[idx] = rowArr[c];
        carved[idx] = layout.carvedWallCellKeys.has(idx) ? 1 : 0;
      }
    }

    return {
      generation: this.pvsGeneration,
      grid,
      carved,
      boxes: new Float32Array(coords),
      boxCount: nextIdx,
    };
  }

  private isPvsVisible(
    camCellIdx: number,
    pvsBoxIdx: number | undefined,
  ): boolean | null {
    if (!this.pvsBake || pvsBoxIdx === undefined || camCellIdx < 0) return null;
    const wordOffset = camCellIdx * this.pvsBake.wordsPerCell + (pvsBoxIdx >>> 5);
    if (wordOffset >= this.pvsBake.bitset.length) return null;
    return (this.pvsBake.bitset[wordOffset] & (1 << (pvsBoxIdx & 31))) !== 0;
  }

  public isLampPointVisible(
    camCellIdx: number,
    lampIndex: number,
    camX: number,
    camZ: number,
    lx: number,
    lz: number,
    layout: HospitalLayout,
  ): boolean {
    const dx = lx - camX;
    const dz = lz - camZ;
    if (dx * dx + dz * dz <= NEAR_GRACE_SQ) return true;

    const pvsVis = this.isPvsVisible(camCellIdx, this.pvsIndexByLamp.get(lampIndex));
    if (pvsVis === false) return false;
    if (pvsVis === true) return true;
    return !isPointOccludedByGridWalls(camX, camZ, lx, lz, layout);
  }

  public update(
    camera: THREE.PerspectiveCamera,
    layout: HospitalLayout,
    geom: HospitalGeometryResult,
    interactableById: Map<string, InteractableItem>,
    options: SceneCullOptions,
  ): void {
    camera.updateMatrixWorld();
    this.projScreenMatrix.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    );
    this.frustum.setFromProjectionMatrix(this.projScreenMatrix);

    const camX = camera.position.x;
    const camY = camera.position.y;
    const camZ = camera.position.z;

    const camCol = Math.floor(camX / CELL_SIZE);
    const camRow = Math.floor(camZ / CELL_SIZE);
    const inGrid = camCol >= 0 && camCol < MAP_COLS && camRow >= 0 && camRow < MAP_ROWS;
    const camCellIdx = inGrid ? camRow * MAP_COLS + camCol : -1;

    if (camCellIdx !== this.localCacheCellKey) {
      this.localCacheCellKey = camCellIdx;
      if (this.localCellOcclusionCache.size > 64) {
        this.localCellOcclusionCache.clear();
      }
    }

    const enableOcclusion = !options.isNoclipFlyover;
    const inUpperDeep = enableOcclusion && camY > -0.65 && camZ < UPPER_OCCLUDE_Z;
    const inBasementDeep = enableOcclusion && camY < -1.75 && camZ > BASEMENT_OCCLUDE_Z;

    this.cullArchChunks(geom, layout, camX, camZ, camCellIdx, enableOcclusion, inUpperDeep, inBasementDeep);
    this.cullArchBlocks(geom, layout, camX, camZ, camCellIdx, enableOcclusion, inUpperDeep, inBasementDeep);
    this.cullSceneObjects(geom, layout, interactableById, options, camX, camZ, camCellIdx, enableOcclusion, inUpperDeep, inBasementDeep);
    this.cullLamps(geom, layout, camX, camZ, camCellIdx, enableOcclusion, inUpperDeep, inBasementDeep);
    this.cullDecals(geom, layout, camX, camZ, camCellIdx, enableOcclusion, inUpperDeep, inBasementDeep);
  }

  private cullArchChunks(
    geom: HospitalGeometryResult,
    layout: HospitalLayout,
    camX: number,
    camZ: number,
    camCellIdx: number,
    enableOcclusion: boolean,
    inUpperDeep: boolean,
    inBasementDeep: boolean,
  ): void {
    const chunks = geom.archChunks;
    for (let i = 0; i < chunks.length; i++) {
      const ch = chunks[i];
      if ((inUpperDeep && ch.tier === 'basement') || (inBasementDeep && ch.tier === 'upper')) {
        ch.mesh.visible = false;
        continue;
      }
      if (!this.frustum.intersectsBox(ch.bounds)) {
        ch.mesh.visible = false;
        continue;
      }
      if (enableOcclusion) {
        const pvsVis = this.isPvsVisible(camCellIdx, this.pvsIndexByChunk.get(ch));
        if (
          pvsVis === false ||
          (pvsVis === null &&
            isBoxOccludedByGridWalls(
              camX, camZ, ch.bounds.min.x, ch.bounds.max.x, ch.bounds.min.z, ch.bounds.max.z, layout,
            ))
        ) {
          ch.mesh.visible = false;
          continue;
        }
      }
      ch.mesh.visible = true;
    }
  }

  private cullArchBlocks(
    geom: HospitalGeometryResult,
    layout: HospitalLayout,
    camX: number,
    camZ: number,
    camCellIdx: number,
    enableOcclusion: boolean,
    inUpperDeep: boolean,
    inBasementDeep: boolean,
  ): void {
    for (const [id, grp] of geom.archBlockGroups) {
      const child = grp.children[0] as THREE.Mesh | undefined;
      if (!child?.geometry) {
        grp.visible = true;
        continue;
      }
      if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
      const bb = child.geometry.boundingBox;
      if (!bb) {
        grp.visible = true;
        continue;
      }
      const hw = (bb.max.x - bb.min.x) * 0.5;
      const hd = (bb.max.z - bb.min.z) * 0.5;
      const absCos = Math.abs(Math.cos(grp.rotation.y));
      const absSin = Math.abs(Math.sin(grp.rotation.y));
      const rx = hw * absCos + hd * absSin + 0.08;
      const rz = hw * absSin + hd * absCos + 0.08;
      const minY = grp.position.y + child.position.y + bb.min.y - 0.08;
      const maxY = grp.position.y + child.position.y + bb.max.y + 0.08;

      if ((inUpperDeep && maxY < -1.1) || (inBasementDeep && minY > -0.35 && grp.position.z < UPPER_OCCLUDE_Z)) {
        grp.visible = false;
        continue;
      }

      this.minVec.set(grp.position.x - rx, minY, grp.position.z - rz);
      this.maxVec.set(grp.position.x + rx, maxY, grp.position.z + rz);
      this.box.set(this.minVec, this.maxVec);

      if (!this.frustum.intersectsBox(this.box)) {
        grp.visible = false;
        continue;
      }
      if (enableOcclusion) {
        const pvsVis = this.isPvsVisible(camCellIdx, this.pvsIndexByArch.get(id));
        if (
          pvsVis === false ||
          (pvsVis === null &&
            isBoxOccludedByGridWalls(
              camX, camZ, this.minVec.x, this.maxVec.x, this.minVec.z, this.maxVec.z, layout,
            ))
        ) {
          grp.visible = false;
          continue;
        }
      }
      grp.visible = true;
    }
  }

  private cullSceneObjects(
    geom: HospitalGeometryResult,
    layout: HospitalLayout,
    interactableById: Map<string, InteractableItem>,
    options: SceneCullOptions,
    camX: number,
    camZ: number,
    camCellIdx: number,
    enableOcclusion: boolean,
    inUpperDeep: boolean,
    inBasementDeep: boolean,
  ): void {
    for (const [id, grp] of geom.sceneObjectGroups) {
      const item = interactableById.get(id);
      if (item) {
        if (item.type === 'basement_key') {
          if (!options.basementKeyDropped || item.collected) {
            grp.visible = false;
            continue;
          }
        } else if (!PERSISTENT_INTERACTABLE_TYPES.has(item.type) && item.collected) {
          grp.visible = false;
          continue;
        }
      }

      const gx = grp.position.x;
      const gy = grp.position.y;
      const gz = grp.position.z;

      if ((inUpperDeep && gy < -1.2) || (inBasementDeep && gy > -0.35 && gz < UPPER_OCCLUDE_Z)) {
        grp.visible = false;
        continue;
      }

      const rad = 1.95 * Math.max(1, grp.scale.x, grp.scale.z);
      const heightSpan = 2.85 * Math.max(1, grp.scale.y);
      this.minVec.set(gx - rad, gy - 0.55, gz - rad);
      this.maxVec.set(gx + rad, gy + heightSpan, gz + rad);
      this.box.set(this.minVec, this.maxVec);

      if (!this.frustum.intersectsBox(this.box)) {
        grp.visible = false;
        continue;
      }
      const distSq = (gx - camX) * (gx - camX) + (gz - camZ) * (gz - camZ);
      if (enableOcclusion && distSq > NEAR_GRACE_SQ) {
        const pvsVis = this.isPvsVisible(camCellIdx, this.pvsIndexByObject.get(id));
        if (
          pvsVis === false ||
          (pvsVis === null &&
            isBoxOccludedByGridWalls(
              camX, camZ, this.minVec.x, this.maxVec.x, this.minVec.z, this.maxVec.z, layout,
            ))
        ) {
          grp.visible = false;
          continue;
        }
      }
      grp.visible = true;
    }
  }

  private cullLamps(
    geom: HospitalGeometryResult,
    layout: HospitalLayout,
    camX: number,
    camZ: number,
    camCellIdx: number,
    enableOcclusion: boolean,
    inUpperDeep: boolean,
    inBasementDeep: boolean,
  ): void {
    const lamps = geom.ceilingLampVisuals;
    for (let i = 0; i < lamps.length; i++) {
      const l = lamps[i];
      if ((inUpperDeep && l.isBasement) || (inBasementDeep && !l.isBasement)) {
        l.fixtureMesh.visible = false;
        l.bulbMesh.visible = false;
        continue;
      }
      this.minVec.set(l.x - 0.35, l.y - 0.25, l.z - 0.35);
      this.maxVec.set(l.x + 0.35, l.y + 0.25, l.z + 0.35);
      this.box.set(this.minVec, this.maxVec);

      let vis = this.frustum.intersectsBox(this.box);
      if (vis && enableOcclusion) {
        const pvsVis = this.isPvsVisible(camCellIdx, this.pvsIndexByLamp.get(i));
        if (pvsVis === false) {
          vis = false;
        } else if (pvsVis === null && isPointOccludedByGridWalls(camX, camZ, l.x, l.z, layout)) {
          vis = false;
        }
      }
      l.fixtureMesh.visible = vis;
      l.bulbMesh.visible = vis;
    }
  }

  private cullDecals(
    geom: HospitalGeometryResult,
    layout: HospitalLayout,
    camX: number,
    camZ: number,
    camCellIdx: number,
    enableOcclusion: boolean,
    inUpperDeep: boolean,
    inBasementDeep: boolean,
  ): void {
    const decals = geom.bloodDecalMeshes;
    for (let i = 0; i < decals.length; i++) {
      const d = decals[i];
      let dBox = d.userData._cullBox as THREE.Box3 | undefined;
      if (!dBox) {
        dBox = new THREE.Box3().setFromObject(d);
        d.userData._cullBox = dBox;
      }
      if ((inUpperDeep && dBox.max.y < -1.1) || (inBasementDeep && dBox.min.y > -0.35 && dBox.max.z < UPPER_OCCLUDE_Z)) {
        d.visible = false;
        continue;
      }
      if (!this.frustum.intersectsBox(dBox)) {
        d.visible = false;
        continue;
      }
      if (enableOcclusion) {
        const pvsVis = this.isPvsVisible(camCellIdx, this.pvsIndexByDecal.get(i));
        if (
          pvsVis === false ||
          (pvsVis === null &&
            isBoxOccludedByGridWalls(
              camX, camZ, dBox.min.x, dBox.max.x, dBox.min.z, dBox.max.z, layout,
            ))
        ) {
          d.visible = false;
          continue;
        }
      }
      d.visible = true;
    }
  }
}
