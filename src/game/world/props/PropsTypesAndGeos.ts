import * as THREE from 'three';
import type { DecorStyle, SceneObjectRecord } from '../../../types/editor';
import type { InteractableItem } from '../../../types/game';
import {
  createSharedItemPalette,
  type SharedItemPalette,
} from '../../entities/items/ItemSpecRegistry';
import type { FlashlightFogUniforms } from '../../FogMaterials';
import { HorrorSurfaceMaterial } from '../../shaders/HorrorShaderEngine';
import { applyAspectBandBoxUVs, applyMetricBoxUVs } from '../MeshUvUtils';
import type { PotionLiquidUniformRef } from '../PotionMeshBuilder';
import type { CabinetStyle } from '../../../types/editor';

export interface Cabinet3D {
  id: string;
  style: CabinetStyle;
  group: THREE.Group;
  doorPivot: THREE.Group;
  secondDoorPivot?: THREE.Group;
  drawerPivot: THREE.Group;
  targetOpen: number;
  currentOpen: number;
  lootMesh: THREE.Object3D | null;
  setLootType: (lootType: InteractableItem['lootType']) => void;
}

export interface AnimatedDecorEntry {
  id: string;
  style: DecorStyle;
  phase: number;
  foliagePivot?: THREE.Group;
  ecgScreenMat?: HorrorSurfaceMaterial;
  ecgPulseBar?: THREE.Mesh;
  lampShadeMat?: HorrorSurfaceMaterial;
}

export function applyCabinetOpenPose(cab: Cabinet3D): void {
  if (cab.style === 'drawer' || cab.style === 'chest_drawer') {
    cab.drawerPivot.position.z = cab.currentOpen * 0.42;
    return;
  }
  if (cab.style === 'double_door') {
    cab.doorPivot.rotation.y = cab.currentOpen * -1.58;
    if (cab.secondDoorPivot) {
      cab.secondDoorPivot.rotation.y = cab.currentOpen * 1.58;
    }
    return;
  }
  cab.doorPivot.rotation.y = cab.currentOpen * -1.68;
}

export function updateAnimatedDecorEntries(entries: AnimatedDecorEntry[], timeSec: number): void {
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (entry.foliagePivot) {
      entry.foliagePivot.rotation.z = Math.sin(timeSec * 1.35 + entry.phase) * 0.035;
      entry.foliagePivot.rotation.x = Math.cos(timeSec * 1.05 + entry.phase) * 0.022;
    }
    if (entry.ecgScreenMat) {
      const beat = Math.pow(Math.max(0, Math.sin(timeSec * 3.8 + entry.phase)), 8);
      entry.ecgScreenMat.emissiveIntensity = 0.95 + beat * 1.45;
      if (entry.ecgPulseBar) {
        entry.ecgPulseBar.scale.x = 0.28 + beat * 0.85;
      }
    }
    if (entry.lampShadeMat) {
      entry.lampShadeMat.emissiveIntensity =
        0.92 + Math.sin(timeSec * 5.2 + entry.phase) * 0.14 + Math.sin(timeSec * 17.3 + entry.phase) * 0.05;
    }
  }
}

export interface Generator3D {
  group: THREE.Group;
  dieselVisual: THREE.Mesh;
  batteryVisual: THREE.Mesh;
  flywheel: THREE.Mesh;
  powerLedMat: HorrorSurfaceMaterial;
  lightsLedMat: HorrorSurfaceMaterial;
}

export interface Safe3D {
  group: THREE.Group;
  doorPivot: THREE.Group;
  targetAngle: number;
  currentAngle: number;
  masterKeyVisual: THREE.Group;
}

export interface MorgueGlass3D {
  group: THREE.Group;
  glassPane: THREE.Mesh;
  safeKeyInside: THREE.Group;
  brokenShards: THREE.Group;
}

export interface PropsBuildMaterials {
  steelMat: THREE.Material;
  gripMat: THREE.Material;
  brassMat: THREE.Material;
  redMat: THREE.Material;
  woodMat: THREE.Material;
  amberMat: THREE.Material;
  cyanMat: THREE.Material;
  paperMat?: THREE.Material;
  lockerMat: THREE.Material;
  woodCabinetMat: THREE.Material;
  drawerFrontMat: THREE.Material;
  glassMat: THREE.Material;
  invisibleHitMat: THREE.Material;
  bedFrameMat: THREE.Material;
  mattressMat: THREE.Material;
  rustPipeMat: THREE.Material;
}

export interface SharedPropsGeometries {
  cabBackGeo: THREE.BoxGeometry;
  cabShelfGeo: THREE.BoxGeometry;
  cabDoorGeo: THREE.BoxGeometry;
  cabTrimGeo: THREE.BoxGeometry;
  cabHandleGeo: THREE.BoxGeometry;
  cabHitGeo: THREE.BoxGeometry;
  cabSideGeo: THREE.BoxGeometry;
  cabTopBotGeo: THREE.BoxGeometry;
  cabLowerBodyGeo: THREE.BoxGeometry;
  cabDrawerSideGeo: THREE.BoxGeometry;
  cabDrawerBackGeo: THREE.BoxGeometry;
  cabDrawerBotGeo: THREE.BoxGeometry;
  cabDrawerFrontGeo: THREE.BoxGeometry;
  cabDrawerKnobGeo: THREE.BoxGeometry;
  lootDieselCanGeo: THREE.BoxGeometry;
  lootDieselSpoutGeo: THREE.CylinderGeometry;
  lootGenBatBoxGeo: THREE.BoxGeometry;
  lootGenBatCapGeo: THREE.CylinderGeometry;
  lootBatteryGeo: THREE.BoxGeometry;
  lootEyeVialGeo: THREE.CylinderGeometry;
  bedFrameGeo: THREE.BoxGeometry;
  bedHeadGeo: THREE.BoxGeometry;
  bedFootGeo: THREE.BoxGeometry;
  bedMattressGeo: THREE.BoxGeometry;
  bedPillowGeo: THREE.BoxGeometry;
  bedIvPoleGeo: THREE.CylinderGeometry;
  bedIvBagGeo: THREE.BoxGeometry;
  bedHitGeo: THREE.BoxGeometry;
  crateBodyGeo: THREE.BoxGeometry;
  crateTrimGeo: THREE.BoxGeometry;
  crateCrossHGeo: THREE.BoxGeometry;
  crateCrossVGeo: THREE.BoxGeometry;
  crateHitGeo: THREE.BoxGeometry;
  tableTopGeo: THREE.BoxGeometry;
  tableRimGeo: THREE.BoxGeometry;
  tableLegGeo: THREE.BoxGeometry;
  tableShelfGeo: THREE.BoxGeometry;
  tableHitGeo: THREE.BoxGeometry;
}

export interface SharedDecorPalette {
  terracottaMat: HorrorSurfaceMaterial;
  soilMat: HorrorSurfaceMaterial;
  foliageMat: HorrorSurfaceMaterial;
  cactusMat: HorrorSurfaceMaterial;
  cardboardMat: HorrorSurfaceMaterial;
  tapeMat: HorrorSurfaceMaterial;
  whiteEnamelMat: HorrorSurfaceMaterial;
  strapMat: HorrorSurfaceMaterial;
  salineMat: HorrorSurfaceMaterial;
}

export interface HitMeshEntry {
  mesh: THREE.Mesh;
  baseSizeX: number;
  baseSizeY: number;
  baseSizeZ: number;
}

export interface PropsBuildContext {
  root: THREE.Group;
  disposables: { dispose: () => void }[];
  raycastTargets: THREE.Object3D[];
  interactableMeshes: Map<string, THREE.Object3D>;
  sceneObjectGroups: Map<string, THREE.Group>;
  triggerHitMeshes: Map<string, HitMeshEntry>;
  cabinets: Map<string, Cabinet3D>;
  animatedDecor?: AnimatedDecorEntry[];
  mats: PropsBuildMaterials;
  fogUniforms?: FlashlightFogUniforms | null;
  sharedGeos?: SharedPropsGeometries;
  sharedDecorPalette?: SharedDecorPalette;
  sharedItemPalette?: SharedItemPalette;
  potionLiquidUniforms?: PotionLiquidUniformRef[];
}

export function getSharedWorldItemPalette(ctx?: PropsBuildContext): SharedItemPalette {
  if (ctx?.sharedItemPalette) return ctx.sharedItemPalette;
  const palette = createSharedItemPalette();
  if (ctx) {
    ctx.sharedItemPalette = palette;
    ctx.disposables.push({
      dispose: () => {
        for (let i = 0; i < palette.disposables.length; i++) {
          palette.disposables[i].dispose();
        }
      },
    });
  }
  return palette;
}

export function tagSceneObjectHierarchy(group: THREE.Object3D, id: string): void {
  group.userData.sceneObjectId = id;
  group.traverse((child) => {
    child.userData.sceneObjectId = id;
  });
}

export function enablePropsShadows(group: THREE.Object3D, mats: PropsBuildMaterials): void {
  group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.material === mats.invisibleHitMat) {
      obj.castShadow = false;
      obj.receiveShadow = false;
      return;
    }
    if (obj.material === mats.glassMat) {
      obj.castShadow = false;
      obj.receiveShadow = true;
      return;
    }
    obj.castShadow = true;
    obj.receiveShadow = true;
  });
}

export function applyRecordTransform(
  group: THREE.Object3D,
  rec: Pick<SceneObjectRecord, 'x' | 'y' | 'z' | 'yaw' | 'scale'>,
): void {
  group.position.set(rec.x, rec.y ?? 0, rec.z);
  group.rotation.set(0, rec.yaw || 0, 0);
  const sx = Math.max(0.1, rec.scale?.x ?? 1);
  const sy = Math.max(0.1, rec.scale?.y ?? 1);
  const sz = Math.max(0.1, rec.scale?.z ?? 1);
  group.scale.set(sx, sy, sz);
}

export function syncTriggerHitMesh(entry: HitMeshEntry | undefined, rec: SceneObjectRecord): void {
  if (!entry) return;
  const { mesh, baseSizeX, baseSizeY, baseSizeZ } = entry;
  const sx = Math.max(0.1, rec.scale?.x ?? 1);
  const sy = Math.max(0.1, rec.scale?.y ?? 1);
  const sz = Math.max(0.1, rec.scale?.z ?? 1);
  if (rec.trigger.autoSync) {
    mesh.scale.set(1, 1, 1);
    mesh.position.set(rec.trigger.offsetX, rec.trigger.offsetY, rec.trigger.offsetZ);
    return;
  }
  mesh.scale.set(
    Math.max(0.1, rec.trigger.sizeX / (baseSizeX * sx)),
    Math.max(0.1, rec.trigger.sizeY / (baseSizeY * sy)),
    Math.max(0.1, rec.trigger.sizeZ / (baseSizeZ * sz)),
  );
  mesh.position.set(
    rec.trigger.offsetX / sx,
    rec.trigger.offsetY / sy,
    rec.trigger.offsetZ / sz,
  );
}

export function getDecorPalette(ctx: PropsBuildContext): SharedDecorPalette {
  if (ctx.sharedDecorPalette) return ctx.sharedDecorPalette;
  const globals = ctx.fogUniforms ?? undefined;
  const palette: SharedDecorPalette = {
    terracottaMat: new HorrorSurfaceMaterial({ globals, color: 0x8c4a2e, roughness: 0.78, metalness: 0.04 }),
    soilMat: new HorrorSurfaceMaterial({ globals, color: 0x261a12, roughness: 0.96, metalness: 0.0 }),
    foliageMat: new HorrorSurfaceMaterial({ globals, color: 0x265c32, roughness: 0.68, metalness: 0.02 }),
    cactusMat: new HorrorSurfaceMaterial({ globals, color: 0x3b7240, roughness: 0.72, metalness: 0.02 }),
    cardboardMat: new HorrorSurfaceMaterial({ globals, color: 0x8f6b47, roughness: 0.9, metalness: 0.02 }),
    tapeMat: new HorrorSurfaceMaterial({ globals, color: 0xc2a878, roughness: 0.55, metalness: 0.05 }),
    whiteEnamelMat: new HorrorSurfaceMaterial({ globals, color: 0xd9e0de, roughness: 0.42, metalness: 0.16 }),
    strapMat: new HorrorSurfaceMaterial({ globals, color: 0x3b2314, roughness: 0.84, metalness: 0.06 }),
    salineMat: new HorrorSurfaceMaterial({
      globals,
      color: 0xa5e4f3,
      transparent: true,
      opacity: 0.52,
      roughness: 0.15,
      metalness: 0.08,
    }),
  };
  ctx.disposables.push(
    palette.terracottaMat,
    palette.soilMat,
    palette.foliageMat,
    palette.cactusMat,
    palette.cardboardMat,
    palette.tapeMat,
    palette.whiteEnamelMat,
    palette.strapMat,
    palette.salineMat,
  );
  ctx.sharedDecorPalette = palette;
  return palette;
}

export function getSharedPropsGeos(ctx: PropsBuildContext): SharedPropsGeometries {
  if (ctx.sharedGeos) return ctx.sharedGeos;
  const geos: SharedPropsGeometries = {
    cabBackGeo: new THREE.BoxGeometry(0.72, 0.86, 0.04),
    cabShelfGeo: new THREE.BoxGeometry(0.7, 0.04, 0.48),
    cabDoorGeo: new THREE.BoxGeometry(0.7, 0.84, 0.04),
    cabTrimGeo: new THREE.BoxGeometry(0.78, 0.055, 0.59),
    cabHandleGeo: new THREE.BoxGeometry(0.032, 0.16, 0.05),
    cabHitGeo: new THREE.BoxGeometry(0.84, 1.5, 0.92),
    cabSideGeo: new THREE.BoxGeometry(0.045, 0.9, 0.55),
    cabTopBotGeo: new THREE.BoxGeometry(0.76, 0.045, 0.55),
    cabLowerBodyGeo: new THREE.BoxGeometry(0.74, 0.44, 0.52),
    cabDrawerSideGeo: new THREE.BoxGeometry(0.03, 0.17, 0.46),
    cabDrawerBackGeo: new THREE.BoxGeometry(0.64, 0.17, 0.03),
    cabDrawerBotGeo: new THREE.BoxGeometry(0.64, 0.03, 0.46),
    cabDrawerFrontGeo: new THREE.BoxGeometry(0.69, 0.25, 0.045),
    cabDrawerKnobGeo: new THREE.BoxGeometry(0.11, 0.04, 0.045),
    lootDieselCanGeo: new THREE.BoxGeometry(0.24, 0.3, 0.16),
    lootDieselSpoutGeo: new THREE.CylinderGeometry(0.025, 0.03, 0.1, 8),
    lootGenBatBoxGeo: new THREE.BoxGeometry(0.3, 0.22, 0.2),
    lootGenBatCapGeo: new THREE.CylinderGeometry(0.022, 0.022, 0.05, 8),
    lootBatteryGeo: new THREE.BoxGeometry(0.14, 0.16, 0.09),
    lootEyeVialGeo: new THREE.CylinderGeometry(0.05, 0.05, 0.16, 10),
    bedFrameGeo: new THREE.BoxGeometry(1.88, 0.42, 0.96),
    bedHeadGeo: new THREE.BoxGeometry(0.1, 0.9, 0.96),
    bedFootGeo: new THREE.BoxGeometry(0.08, 0.68, 0.96),
    bedMattressGeo: new THREE.BoxGeometry(1.72, 0.17, 0.86),
    bedPillowGeo: new THREE.BoxGeometry(0.36, 0.1, 0.66),
    bedIvPoleGeo: new THREE.CylinderGeometry(0.022, 0.025, 1.75, 6),
    bedIvBagGeo: new THREE.BoxGeometry(0.12, 0.22, 0.08),
    bedHitGeo: new THREE.BoxGeometry(1.96, 1.75, 1.12),
    crateBodyGeo: new THREE.BoxGeometry(0.86, 0.82, 0.86),
    crateTrimGeo: new THREE.BoxGeometry(0.92, 0.1, 0.92),
    crateCrossHGeo: new THREE.BoxGeometry(0.38, 0.025, 0.12),
    crateCrossVGeo: new THREE.BoxGeometry(0.12, 0.025, 0.38),
    crateHitGeo: new THREE.BoxGeometry(0.96, 0.96, 0.96),
    tableTopGeo: new THREE.BoxGeometry(1.4, 0.06, 0.84),
    tableRimGeo: new THREE.BoxGeometry(1.36, 0.08, 0.8),
    tableLegGeo: new THREE.BoxGeometry(0.06, 0.78, 0.06),
    tableShelfGeo: new THREE.BoxGeometry(1.26, 0.035, 0.72),
    tableHitGeo: new THREE.BoxGeometry(1.44, 0.85, 0.9),
  };

  applyMetricBoxUVs(geos.cabBackGeo, 0.85);
  applyMetricBoxUVs(geos.cabShelfGeo, 0.85);
  applyMetricBoxUVs(geos.cabDoorGeo, 0.85);
  applyMetricBoxUVs(geos.cabSideGeo, 0.85);
  applyMetricBoxUVs(geos.cabTopBotGeo, 0.85);
  applyMetricBoxUVs(geos.cabLowerBodyGeo, 0.85);
  applyMetricBoxUVs(geos.crateBodyGeo, 0.85);
  applyMetricBoxUVs(geos.tableShelfGeo, 1.15);
  applyAspectBandBoxUVs(geos.cabDrawerFrontGeo, 'z', 0.02, 0.98, 0.326, 0.674, 0.85);
  ctx.disposables.push(...Object.values(geos));
  ctx.sharedGeos = geos;
  return geos;
}

export function trackGroupGeos(group: THREE.Object3D, disposables: { dispose: () => void }[]): void {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.geometry) {
      disposables.push(obj.geometry);
    }
  });
}
