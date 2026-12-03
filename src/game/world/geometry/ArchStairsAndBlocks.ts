import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SceneArchBlockRecord, SceneArchMaterial } from '../../../types/editor';
import type { FlashlightFogUniforms } from '../../FogMaterials';
import { HorrorSurfaceMaterial } from '../../shaders/HorrorShaderEngine';
import {
  BASEMENT_COL_END,
  BASEMENT_COL_START,
  BASEMENT_END_ROW,
  BASEMENT_START_ROW,
  BASEMENT_Y,
  CELL_SIZE,
  EXIT_DOOR_ROW,
  EXIT_WORLD_X,
  HospitalLayout,
  MAP_COLS,
  MAP_ROWS,
  STAIR_COL_END,
  STAIR_COL_START,
  STAIR_END_Z,
  STAIR_START_Z,
  UPPER_MAX_ROW,
  WALL_HEIGHT,
} from '../../map/HospitalLayout';
import { applyMetricBoxUVs, scaleCylinderUVs } from '../MeshUvUtils';
import { createWallSignAtlasTexture, type HospitalTextureSet } from '../ProceduralTextures';
import { bakeStaticVertexLightmap } from '../StaticLightmapBaker';
import { buildMergedArchMeshIntoGroup, type CullableArchChunk, SLAB_THICK } from './ArchCsgChunkBuilder';

export interface CeilingLampVisual {
  id: string;
  x: number;
  y: number;
  z: number;
  isBasement: boolean;
  color: number;
  speed: number;
  bulbMat: HorrorSurfaceMaterial;
  fixtureMesh: THREE.Mesh;
  bulbMesh: THREE.Mesh;
}

export function buildStairsPipesCourtyard(
  root: THREE.Group,
  layout: HospitalLayout,
  basementWallMat: THREE.Material,
  rustPipeMat: THREE.Material,
  fogUniforms: FlashlightFogUniforms,
  disposables: { dispose: () => void }[],
  archChunks: CullableArchChunk[],
): void {
  const c = CELL_SIZE;
  const bCols = BASEMENT_COL_END - BASEMENT_COL_START;
  const bW = bCols * c;
  const bCenterX = BASEMENT_COL_START * c + bW / 2;

  const stairSteps = 18;
  const stairX = ((STAIR_COL_START + STAIR_COL_END) * 0.5) * c;
  const stairWidth = (STAIR_COL_END - STAIR_COL_START) * c;
  const stepLen = (STAIR_END_Z - STAIR_START_Z) / stairSteps;
  const stepDrop = Math.abs(BASEMENT_Y) / stairSteps;
  const stairGeos: THREE.BufferGeometry[] = [];

  for (let s = 0; s < stairSteps; s++) {
    const stepTopY = -s * stepDrop;
    const stepBottomY = BASEMENT_Y - SLAB_THICK;
    const stepH = Math.max(0.25, stepTopY - stepBottomY + 0.02);
    const stepZ = STAIR_START_Z + (s + 0.5) * stepLen;
    const g = new THREE.BoxGeometry(stairWidth, stepH, stepLen + 0.04);
    g.translate(stairX, stepBottomY + stepH * 0.5, stepZ);
    stairGeos.push(g);
  }
  const stairCeilGeo = new THREE.BoxGeometry(stairWidth, 0.34, 10.6);
  stairCeilGeo.rotateX(Math.atan2(-BASEMENT_Y, STAIR_END_Z - STAIR_START_Z));
  stairCeilGeo.translate(stairX, WALL_HEIGHT + BASEMENT_Y / 2 + 0.14, (STAIR_START_Z + STAIR_END_Z) / 2);
  stairGeos.push(stairCeilGeo);

  const pipeGeos: THREE.BufferGeometry[] = [];
  for (const railX of [(STAIR_COL_START + 0.08) * c, (STAIR_COL_END - 0.08) * c]) {
    const rail = applyMetricBoxUVs(new THREE.BoxGeometry(0.06, 0.06, 9.8), 0.75);
    rail.rotateX(Math.atan2(-BASEMENT_Y, STAIR_END_Z - STAIR_START_Z));
    rail.translate(railX, BASEMENT_Y / 2 + 0.96, (STAIR_START_Z + STAIR_END_Z) / 2);
    pipeGeos.push(rail);
  }
  for (const pz of [
    (BASEMENT_START_ROW + 1.2) * c,
    (BASEMENT_START_ROW + 3.0) * c,
    (BASEMENT_START_ROW + 4.8) * c,
  ]) {
    const p = scaleCylinderUVs(new THREE.CylinderGeometry(0.075, 0.075, bW - 0.6, 8), 1, 12);
    p.rotateZ(Math.PI / 2);
    p.translate(bCenterX, BASEMENT_Y + WALL_HEIGHT - 0.28, pz);
    pipeGeos.push(p);
  }

  buildMergedArchMeshIntoGroup(
    stairGeos, basementWallMat, root, disposables as THREE.BufferGeometry[], layout, archChunks, undefined, undefined,
    { castShadow: true, receiveShadow: true, bakeLightmap: true, isBasement: true },
  );
  buildMergedArchMeshIntoGroup(
    pipeGeos, rustPipeMat, root, disposables as THREE.BufferGeometry[], layout, archChunks, undefined, undefined,
    { castShadow: true, receiveShadow: true, bakeLightmap: false },
  );

  const extGroundGeo = new THREE.PlaneGeometry(24, 16);
  extGroundGeo.rotateX(-Math.PI / 2);
  extGroundGeo.translate(EXIT_WORLD_X, -0.04, EXIT_DOOR_ROW * c + 8.0);
  const extMat = new HorrorSurfaceMaterial({
    globals: fogUniforms,
    color: 0x0b1116,
    roughness: 0.92,
    metalness: 0.05,
  });
  const extMesh = new THREE.Mesh(extGroundGeo, extMat);
  extMesh.castShadow = false;
  extMesh.receiveShadow = true;
  root.add(extMesh);
  disposables.push(extGroundGeo, extMat);
}

export function buildBloodDecalsAndLampsAndSigns(
  root: THREE.Group,
  layout: HospitalLayout,
  textures: HospitalTextureSet,
  bedFrameMat: THREE.Material,
  fogUniforms: FlashlightFogUniforms,
  disposables: { dispose: () => void }[],
): {
  bloodDecalMeshes: THREE.Mesh[];
  ceilingLampVisuals: CeilingLampVisual[];
} {
  const c = CELL_SIZE;
  const bloodMat = new HorrorSurfaceMaterial({
    globals: fogUniforms,
    map: textures.bloodDecalMap,
    transparent: true,
    roughness: 0.18,
    metalness: 0.05,
    clearcoat: 0.9,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  disposables.push(bloodMat);

  const bloodSpots = [
    { x: 4.5 * c, y: 0.015, z: 10.6 * c, s: 2.3 },
    { x: 10.5 * c, y: 0.015, z: 7.5 * c, s: 2.6 },
    { x: 24.5 * c, y: 0.015, z: 7.5 * c, s: 2.2 },
    { x: 16.5 * c, y: 0.015, z: 14.5 * c, s: 2.8 },
    { x: 24.5 * c, y: BASEMENT_Y + 0.015, z: 22.8 * c, s: 2.5 },
  ];
  const bloodGeo = new THREE.PlaneGeometry(1, 1);
  bloodGeo.rotateX(-Math.PI / 2);
  disposables.push(bloodGeo);
  const bloodDecalMeshes: THREE.Mesh[] = [];
  for (const b of bloodSpots) {
    const bm = new THREE.Mesh(bloodGeo, bloodMat);
    bm.position.set(b.x, b.y, b.z);
    bm.scale.set(b.s, 1, b.s);
    bm.rotation.y = b.x * 0.7;
    bm.castShadow = false;
    bm.receiveShadow = true;
    root.add(bm);
    bloodDecalMeshes.push(bm);
  }

  const ceilingLampVisuals: CeilingLampVisual[] = [];
  const fixtureGeo = new THREE.BoxGeometry(0.66, 0.08, 0.2);
  const bulbGeo = new THREE.BoxGeometry(0.56, 0.04, 0.14);
  disposables.push(fixtureGeo, bulbGeo);

  for (const spec of layout.ceilingLamps) {
    const fixture = new THREE.Mesh(fixtureGeo, bedFrameMat);
    fixture.position.set(spec.x, spec.y, spec.z);
    fixture.castShadow = false;
    fixture.receiveShadow = true;
    const bulbMat = new HorrorSurfaceMaterial({
      globals: fogUniforms,
      color: spec.color,
      emissive: spec.color,
      emissiveIntensity: 1.5,
    });
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set(spec.x, spec.y - 0.05, spec.z);
    bulb.castShadow = false;
    bulb.receiveShadow = false;
    disposables.push(bulbMat);
    root.add(fixture, bulb);
    ceilingLampVisuals.push({
      id: spec.id,
      x: spec.x,
      y: spec.y,
      z: spec.z,
      isBasement: spec.isBasement,
      color: spec.color,
      speed: spec.flickerSpeed,
      bulbMat,
      fixtureMesh: fixture,
      bulbMesh: bulb,
    });
  }

  const signFrameMat = new HorrorSurfaceMaterial({
    globals: fogUniforms,
    color: 0x161b19,
    roughness: 0.68,
    metalness: 0.38,
  });
  disposables.push(signFrameMat);

  if (layout.wallSigns.length > 0) {
    const signCount = layout.wallSigns.length;
    const atlasTex = createWallSignAtlasTexture(layout.wallSigns);
    textures.signTextures.push(atlasTex);

    const signAtlasMat = new HorrorSurfaceMaterial({
      globals: fogUniforms,
      map: atlasTex,
      emissiveMap: atlasTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.72,
      roughness: 0.36,
    });
    disposables.push(signAtlasMat);

    const baseSignGeo = new THREE.PlaneGeometry(1.92, 0.5);
    const baseFrameGeo = new THREE.BoxGeometry(2.0, 0.58, 0.035);
    const signGeos: THREE.BufferGeometry[] = [];
    const frameGeos: THREE.BufferGeometry[] = [];
    const rotMat = new THREE.Matrix4();
    const transMat = new THREE.Matrix4();
    const fullMat = new THREE.Matrix4();
    const frameLocalMat = new THREE.Matrix4().makeTranslation(0, 0, -0.02);
    const frameFullMat = new THREE.Matrix4();

    for (let i = 0; i < signCount; i++) {
      const spec = layout.wallSigns[i];
      rotMat.makeRotationY(spec.rotY);
      transMat.makeTranslation(spec.x, spec.y, spec.z);
      fullMat.multiplyMatrices(transMat, rotMat);

      const sGeo = baseSignGeo.clone();
      const uvAttr = sGeo.getAttribute('uv');
      const vTop = 1 - i / signCount;
      const vBottom = 1 - (i + 1) / signCount;
      const vSpan = vTop - vBottom;
      for (let vIdx = 0; vIdx < uvAttr.count; vIdx++) {
        uvAttr.setY(vIdx, vBottom + uvAttr.getY(vIdx) * vSpan);
      }
      sGeo.applyMatrix4(fullMat);
      signGeos.push(sGeo);

      const fGeo = baseFrameGeo.clone();
      frameFullMat.multiplyMatrices(fullMat, frameLocalMat);
      fGeo.applyMatrix4(frameFullMat);
      frameGeos.push(fGeo);
    }

    const mergedSignGeo = mergeGeometries(signGeos, false);
    const mergedFrameGeo = mergeGeometries(frameGeos, false);
    baseSignGeo.dispose();
    baseFrameGeo.dispose();
    signGeos.forEach((g) => g.dispose());
    frameGeos.forEach((g) => g.dispose());

    if (mergedSignGeo) {
      const sm = new THREE.Mesh(mergedSignGeo, signAtlasMat);
      sm.castShadow = false;
      sm.receiveShadow = true;
      root.add(sm);
      disposables.push(mergedSignGeo);
    }
    if (mergedFrameGeo) {
      const fm = new THREE.Mesh(mergedFrameGeo, signFrameMat);
      fm.castShadow = true;
      fm.receiveShadow = true;
      root.add(fm);
      disposables.push(mergedFrameGeo);
    }
  }

  return { bloodDecalMeshes, ceilingLampVisuals };
}

export function createCustomArchBlockManager(
  archCustomGroup: THREE.Group,
  archBlockGroups: Map<string, THREE.Group>,
  archBlockGeos: Map<string, THREE.BufferGeometry>,
  layout: HospitalLayout,
  mats: {
    upperWallMat: THREE.Material;
    basementWallMat: THREE.Material;
    upperFloorMat: THREE.Material;
    basementFloorMat: THREE.Material;
    ceilMat: THREE.Material;
    partitionMat: THREE.Material;
  },
) {
  const c = CELL_SIZE;
  const bCols = BASEMENT_COL_END - BASEMENT_COL_START;
  const bRows = BASEMENT_END_ROW - BASEMENT_START_ROW;

  const getArchMaterial = (matKey: SceneArchMaterial): { mat: THREE.Material; repeatX: number; repeatY: number } => {
    switch (matKey) {
      case 'upper_wall': return { mat: mats.upperWallMat, repeatX: 1, repeatY: 1 };
      case 'basement_wall': return { mat: mats.basementWallMat, repeatX: 1, repeatY: 1 };
      case 'upper_floor': return { mat: mats.upperFloorMat, repeatX: MAP_COLS, repeatY: UPPER_MAX_ROW };
      case 'basement_floor': return { mat: mats.basementFloorMat, repeatX: bCols, repeatY: bRows };
      case 'ceiling': return { mat: mats.ceilMat, repeatX: MAP_COLS, repeatY: MAP_ROWS };
      case 'partition':
      default: return { mat: mats.partitionMat, repeatX: 1, repeatY: 1 };
    }
  };

  const applyArchUvScale = (
    geo: THREE.BufferGeometry,
    sizeX: number,
    sizeY: number,
    sizeZ: number,
    repeatX: number,
    repeatY: number,
  ): void => {
    const uvAttr = geo.getAttribute('uv');
    const normAttr = geo.getAttribute('normal');
    for (let i = 0; i < uvAttr.count; i++) {
      const nx = Math.abs(normAttr.getX(i));
      const ny = Math.abs(normAttr.getY(i));
      const rawU = uvAttr.getX(i) > 0.5 ? 1 : 0;
      const rawV = uvAttr.getY(i) > 0.5 ? 1 : 0;
      if (ny > 0.5) {
        uvAttr.setXY(i, (rawU * sizeX) / (c * repeatX), (rawV * sizeZ) / (c * repeatY));
      } else if (nx > 0.5) {
        uvAttr.setXY(i, (rawU * sizeZ) / (c * repeatX), (rawV * sizeY) / (WALL_HEIGHT * repeatY));
      } else {
        uvAttr.setXY(i, (rawU * sizeX) / (c * repeatX), (rawV * sizeY) / (WALL_HEIGHT * repeatY));
      }
    }
    uvAttr.needsUpdate = true;
  };

  const bakeCustomArchLightmap = (
    unitGeo: THREE.BufferGeometry,
    arch: SceneArchBlockRecord,
    pivotOffsetY: number,
  ): void => {
    const sx = Math.max(0.1, arch.sizeX);
    const sy = Math.max(0.05, arch.sizeY);
    const sz = Math.max(0.1, arch.sizeZ);
    const worldProbe = new THREE.BoxGeometry(sx, sy, sz);
    worldProbe.translate(0, pivotOffsetY * sy, 0);
    if (arch.yaw) worldProbe.rotateY(arch.yaw);
    worldProbe.translate(arch.x, arch.y, arch.z);
    bakeStaticVertexLightmap(worldProbe, layout, {
      isBasement: arch.y < -1.2 || arch.material === 'basement_wall' || arch.material === 'basement_floor',
    });
    const bakedColor = worldProbe.getAttribute('color');
    if (bakedColor) {
      unitGeo.setAttribute('color', bakedColor.clone());
    }
    worldProbe.dispose();
  };

  const removeArchBlock = (id: string): void => {
    const grp = archBlockGroups.get(id);
    if (grp) {
      archCustomGroup.remove(grp);
      archBlockGroups.delete(id);
    }
    const geo = archBlockGeos.get(id);
    if (geo) {
      geo.dispose();
      archBlockGeos.delete(id);
    }
  };

  const spawnArchBlock = (arch: SceneArchBlockRecord): void => {
    const existing = archBlockGroups.get(arch.id);
    const matInfo = getArchMaterial(arch.material);
    const pivotOffsetY = arch.group === 'floor' ? -0.5 : 0.5;
    const isWallBlock = arch.group === 'wall';

    if (existing) {
      existing.position.set(arch.x, arch.y, arch.z);
      existing.rotation.set(0, arch.yaw || 0, 0);
      existing.scale.set(Math.max(0.1, arch.sizeX), Math.max(0.05, arch.sizeY), Math.max(0.1, arch.sizeZ));
      const mesh = existing.children[0] as THREE.Mesh | undefined;
      if (mesh) {
        mesh.position.set(0, pivotOffsetY, 0);
        mesh.material = matInfo.mat;
        mesh.castShadow = isWallBlock;
        mesh.receiveShadow = true;
        applyArchUvScale(mesh.geometry, arch.sizeX, arch.sizeY, arch.sizeZ, matInfo.repeatX, matInfo.repeatY);
        bakeCustomArchLightmap(mesh.geometry, arch, pivotOffsetY);
      }
      return;
    }

    const grp = new THREE.Group();
    grp.position.set(arch.x, arch.y, arch.z);
    grp.rotation.set(0, arch.yaw || 0, 0);
    grp.scale.set(Math.max(0.1, arch.sizeX), Math.max(0.05, arch.sizeY), Math.max(0.1, arch.sizeZ));
    const geo = new THREE.BoxGeometry(1, 1, 1);
    applyArchUvScale(geo, arch.sizeX, arch.sizeY, arch.sizeZ, matInfo.repeatX, matInfo.repeatY);
    bakeCustomArchLightmap(geo, arch, pivotOffsetY);
    const mesh = new THREE.Mesh(geo, matInfo.mat);
    mesh.position.set(0, pivotOffsetY, 0);
    mesh.castShadow = isWallBlock;
    mesh.receiveShadow = true;
    grp.userData.archBlockId = arch.id;
    mesh.userData.archBlockId = arch.id;
    grp.add(mesh);
    archCustomGroup.add(grp);
    archBlockGroups.set(arch.id, grp);
    archBlockGeos.set(arch.id, geo);
  };

  const rebuildAllArchBlocks = (blocks: SceneArchBlockRecord[]): void => {
    const ids = Array.from(archBlockGroups.keys());
    for (const id of ids) removeArchBlock(id);
    for (let i = 0; i < blocks.length; i++) {
      spawnArchBlock(blocks[i]);
    }
  };

  return { removeArchBlock, spawnArchBlock, rebuildAllArchBlocks };
}
