import * as THREE from 'three';
import type { DifficultyMode, InteractableItem } from '../../../types/game';
import {
  createSharedItemPalette,
  type SharedItemPalette,
} from '../../entities/items/ItemSpecRegistry';
import type { FlashlightFogUniforms } from '../../FogMaterials';
import { DOOR_OPENING_WIDTH, HospitalLayout } from '../../map/HospitalLayout';
import { HorrorSurfaceMaterial } from '../../shaders/HorrorShaderEngine';
import { applyDoorLeafPartUVs, applyMetricBoxUVs } from '../MeshUvUtils';
import type { PotionLiquidUniformRef } from '../PotionMeshBuilder';
import type { HospitalTextureSet } from '../ProceduralTextures';
import type {
  HitMeshEntry,
  PropsBuildContext,
  PropsBuildMaterials,
} from '../PropsAndFurnitureBuilder';

export interface Locker3D {
  id: string;
  group: THREE.Group;
  doorPivot: THREE.Group;
  worldPos: THREE.Vector3;
  facingAngle: number;
  scaleZ: number;
  targetDoorAngle: number;
  currentDoorAngle: number;
  doorAutoCloseTimer: number;
  playerSpottedInside: boolean;
}

export interface Door3D {
  id: string;
  group: THREE.Group;
  col: number;
  row: number;
  isBasementEntry: boolean;
  doorPivot: THREE.Group;
  worldPos: THREE.Vector3;
  facingAngle: number;
  isOpen: boolean;
  targetAngle: number;
  currentAngle: number;
  isLocked: boolean;
  lockTimer: number;
  breachProgress: number;
  breachRequired: number;
  nextBashSoundAt: number;
  bashShake: number;
  padlockPivot: THREE.Group;
  padlockShacklePivot: THREE.Group;
  lockProgress: number;
  padlockSwingVel: number;
  lockLedMat: HorrorSurfaceMaterial;
}

export interface ElectricalPanel3D {
  id: string;
  group: THREE.Group;
  coverPivot: THREE.Group;
  screws: THREE.Mesh[];
  cutWireMesh: THREE.Mesh;
  cutWireBrokenMeshes: THREE.Mesh[];
  ledMat: HorrorSurfaceMaterial;
  targetOpen: number;
  currentOpen: number;
  isCut: boolean;
}

export interface ChainedBarrier3D {
  id: string;
  group: THREE.Group;
  gatePivot: THREE.Group;
  chainGroup: THREE.Group;
  padlockGroup: THREE.Group;
  targetAngle: number;
  currentAngle: number;
  isUnlocked: boolean;
}

export interface NailedCrate3D {
  id: string;
  group: THREE.Group;
  plankGroup: THREE.Group;
  lootHolder: THREE.Group;
  lootMesh: THREE.Object3D | null;
  isBroken: boolean;
}

export interface VentGrate3D {
  id: string;
  group: THREE.Group;
  gratePivot: THREE.Group;
  screwMeshes: THREE.Mesh[];
  targetAngle: number;
  currentAngle: number;
  isOpen: boolean;
}

export function applyDoorPadlockPose(door: Door3D, dt: number, timeAccum: number): void {
  const target = door.isLocked ? 1 : 0;
  door.lockProgress = THREE.MathUtils.damp(door.lockProgress, target, 12, dt);
  const openFrac = 1 - door.lockProgress;
  door.padlockShacklePivot.position.y = openFrac * 0.034;
  door.padlockShacklePivot.rotation.y = openFrac * 1.32;

  const springAccel = -18.0 * door.padlockPivot.rotation.z - 5.2 * door.padlockSwingVel;
  door.padlockSwingVel += springAccel * dt;
  door.padlockPivot.rotation.z = Math.max(
    -0.45,
    Math.min(0.45, door.padlockPivot.rotation.z + door.padlockSwingVel * dt),
  );
  const idleSway =
    door.bashShake > 0.01
      ? Math.sin(timeAccum * 36) * door.bashShake * 0.16
      : openFrac * Math.sin(timeAccum * 2.4 + door.col * 0.9) * 0.04;
  door.padlockPivot.rotation.x = openFrac * 0.18 + idleSway;
}

export interface InteractablesBuildMaterials extends PropsBuildMaterials {
  doorMat: THREE.Material;
  plankMat: THREE.Material;
  paperMat: THREE.Material;
  eyeSocketMat: THREE.Material;
  eyeIrisMat: THREE.Material;
}

export interface InteractablesSharedGeos {
  lockerBackGeo: THREE.BoxGeometry;
  lockerSideGeo: THREE.BoxGeometry;
  lockerCapGeo: THREE.BoxGeometry;
  lockerLowerGeo: THREE.BoxGeometry;
  lockerUpperGeo: THREE.BoxGeometry;
  lockerStileGeo: THREE.BoxGeometry;
  lockerSlatGeo: THREE.BoxGeometry;
  lockerHandleGeo: THREE.BoxGeometry;
  lockerHitGeo: THREE.BoxGeometry;
  doorLeafGeo: THREE.BoxGeometry;
  doorHandleGeo: THREE.BoxGeometry;
  padlockHaspGeo: THREE.BoxGeometry;
  padlockBodyGeo: THREE.BoxGeometry;
  padlockShackleGeo: THREE.TorusGeometry;
  lockLedGeo: THREE.SphereGeometry;
  doorHitGeo: THREE.BoxGeometry;
  weaponStandGeo: THREE.BoxGeometry;
  weaponPadGeo: THREE.BoxGeometry;
  axeHandleGeo: THREE.CylinderGeometry;
  axeCollarGeo: THREE.BoxGeometry;
  axeHeadGeo: THREE.BoxGeometry;
  axeEdgeGeo: THREE.BoxGeometry;
  weaponHitGeo: THREE.BoxGeometry;
  crowbarTableGeo: THREE.BoxGeometry;
  crowbarShaftGeo: THREE.CylinderGeometry;
  crowbarBendGeo: THREE.TorusGeometry;
  crowbarHitGeo: THREE.BoxGeometry;
  keyRingGeo: THREE.TorusGeometry;
  keyShaftGeo: THREE.CylinderGeometry;
  keyHitGeo: THREE.BoxGeometry;
  upgTableGeo: THREE.BoxGeometry;
  upgCoreGeo: THREE.CylinderGeometry;
  upgLensGeo: THREE.SphereGeometry;
  upgHitGeo: THREE.BoxGeometry;
  eyeSocketGeo: THREE.CylinderGeometry;
  eyeIrisGeo: THREE.SphereGeometry;
  eyeHitGeo: THREE.BoxGeometry;
  batStoolGeo: THREE.BoxGeometry;
  batBodyGeo: THREE.BoxGeometry;
  batBandGeo: THREE.BoxGeometry;
  batHitGeo: THREE.BoxGeometry;
  noteTableGeo: THREE.BoxGeometry;
  noteSheetGeo: THREE.BoxGeometry;
  noteHitGeo: THREE.BoxGeometry;
}

export interface ExitDoorRefs {
  exitDoorPivot: THREE.Group | null;
  exitIndicatorMat: HorrorSurfaceMaterial | null;
  mainDoorPlanks: THREE.Mesh[];
  mainDoorElectricGroup: THREE.Group | null;
  mainDoorSparkMat: HorrorSurfaceMaterial | null;
  mainDoorSparks: THREE.Mesh[];
  mainDoorWires: THREE.Mesh[];
}

export interface InteractablesBuildContext {
  root: THREE.Group;
  layout: HospitalLayout;
  textures: HospitalTextureSet;
  difficulty: DifficultyMode;
  fogUniforms: FlashlightFogUniforms;
  disposables: { dispose: () => void }[];
  raycastTargets: THREE.Object3D[];
  interactableMeshes: Map<string, THREE.Object3D>;
  sceneObjectGroups: Map<string, THREE.Group>;
  triggerHitMeshes: Map<string, HitMeshEntry>;
  floatingProps: THREE.Object3D[];
  potionLiquidUniforms: PotionLiquidUniformRef[];
  lockers: Map<string, Locker3D>;
  doors: Map<string, Door3D>;
  electricalPanels: Map<string, ElectricalPanel3D>;
  chainedBarriers: Map<string, ChainedBarrier3D>;
  nailedCrates: Map<string, NailedCrate3D>;
  ventGrates: Map<string, VentGrate3D>;
  propsCtx?: PropsBuildContext;
  sharedItemPalette?: SharedItemPalette;
  mats: InteractablesBuildMaterials;
  geos: InteractablesSharedGeos;
  exitRefs: ExitDoorRefs;
}

export function getInteractablesItemPalette(ctx: InteractablesBuildContext): SharedItemPalette {
  if (ctx.propsCtx?.sharedItemPalette) return ctx.propsCtx.sharedItemPalette;
  if (ctx.sharedItemPalette) return ctx.sharedItemPalette;
  const palette = createSharedItemPalette();
  ctx.sharedItemPalette = palette;
  if (ctx.propsCtx) ctx.propsCtx.sharedItemPalette = palette;
  ctx.disposables.push({
    dispose: () => {
      for (let i = 0; i < palette.disposables.length; i++) {
        palette.disposables[i].dispose();
      }
    },
  });
  return palette;
}

export function enableGroupMeshShadows(
  group: THREE.Object3D,
  mats: InteractablesBuildMaterials,
  castDefault: boolean,
  receiveDefault: boolean,
): void {
  group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.material === mats.invisibleHitMat) {
      obj.castShadow = false;
      obj.receiveShadow = false;
      return;
    }
    if (obj.material === mats.glassMat) {
      obj.castShadow = false;
      obj.receiveShadow = receiveDefault;
      return;
    }
    obj.castShadow = castDefault;
    obj.receiveShadow = receiveDefault;
  });
}

export function createInteractablesSharedGeos(
  disposables: { dispose: () => void }[],
): InteractablesSharedGeos {
  const lw = 1.04;
  const lh = 2.15;
  const ld = 0.84;
  const wallThick = 0.05;
  const lDoorW = lw - wallThick * 2;

  const geos: InteractablesSharedGeos = {
    lockerBackGeo: new THREE.BoxGeometry(lw, lh, wallThick),
    lockerSideGeo: new THREE.BoxGeometry(wallThick, lh, ld),
    lockerCapGeo: new THREE.BoxGeometry(lw, wallThick, ld),
    lockerLowerGeo: new THREE.BoxGeometry(lDoorW, 1.38, 0.04),
    lockerUpperGeo: new THREE.BoxGeometry(lDoorW, 0.22, 0.04),
    lockerStileGeo: new THREE.BoxGeometry(0.09, 0.48, 0.04),
    lockerSlatGeo: new THREE.BoxGeometry(lDoorW - 0.16, 0.035, 0.045),
    lockerHandleGeo: new THREE.BoxGeometry(0.04, 0.18, 0.06),
    lockerHitGeo: new THREE.BoxGeometry(lw + 0.24, lh + 0.1, ld + 0.44),

    doorLeafGeo: new THREE.BoxGeometry(DOOR_OPENING_WIDTH - 0.04, 2.34, 0.09),
    doorHandleGeo: new THREE.BoxGeometry(0.14, 0.036, 0.15),
    padlockHaspGeo: new THREE.BoxGeometry(0.16, 0.055, 0.03),
    padlockBodyGeo: new THREE.BoxGeometry(0.088, 0.096, 0.044),
    padlockShackleGeo: new THREE.TorusGeometry(0.032, 0.009, 8, 14, Math.PI),
    lockLedGeo: new THREE.SphereGeometry(0.044, 8, 8),
    doorHitGeo: new THREE.BoxGeometry(DOOR_OPENING_WIDTH, 2.34, 0.36),

    weaponStandGeo: new THREE.BoxGeometry(0.66, 0.78, 0.66),
    weaponPadGeo: new THREE.BoxGeometry(0.54, 0.03, 0.54),
    axeHandleGeo: new THREE.CylinderGeometry(0.022, 0.026, 0.74, 8),
    axeCollarGeo: new THREE.BoxGeometry(0.068, 0.095, 0.058),
    axeHeadGeo: new THREE.BoxGeometry(0.17, 0.12, 0.038),
    axeEdgeGeo: new THREE.BoxGeometry(0.045, 0.145, 0.022),
    weaponHitGeo: new THREE.BoxGeometry(0.88, 1.38, 0.88),

    crowbarTableGeo: new THREE.BoxGeometry(0.68, 0.78, 0.56),
    crowbarShaftGeo: new THREE.CylinderGeometry(0.024, 0.024, 0.68, 10),
    crowbarBendGeo: new THREE.TorusGeometry(0.068, 0.022, 8, 12, Math.PI),
    crowbarHitGeo: new THREE.BoxGeometry(0.85, 1.25, 0.85),

    keyRingGeo: new THREE.TorusGeometry(0.09, 0.022, 8, 16),
    keyShaftGeo: new THREE.CylinderGeometry(0.018, 0.018, 0.3, 8),
    keyHitGeo: new THREE.BoxGeometry(1.05, 1.35, 1.05),

    upgTableGeo: new THREE.BoxGeometry(0.66, 0.76, 0.66),
    upgCoreGeo: new THREE.CylinderGeometry(0.09, 0.095, 0.22, 12),
    upgLensGeo: new THREE.SphereGeometry(0.075, 10, 8),
    upgHitGeo: new THREE.BoxGeometry(0.82, 1.3, 0.82),

    eyeSocketGeo: new THREE.CylinderGeometry(0.22, 0.26, 0.06, 12),
    eyeIrisGeo: new THREE.SphereGeometry(0.14, 12, 10),
    eyeHitGeo: new THREE.BoxGeometry(0.75, 0.75, 0.55),

    batStoolGeo: new THREE.BoxGeometry(0.56, 0.72, 0.56),
    batBodyGeo: new THREE.BoxGeometry(0.15, 0.19, 0.1),
    batBandGeo: new THREE.BoxGeometry(0.154, 0.09, 0.104),
    batHitGeo: new THREE.BoxGeometry(0.68, 1.15, 0.68),

    noteTableGeo: new THREE.BoxGeometry(0.75, 0.74, 0.55),
    noteSheetGeo: new THREE.BoxGeometry(0.32, 0.015, 0.42),
    noteHitGeo: new THREE.BoxGeometry(0.8, 1.1, 0.65),
  };

  applyMetricBoxUVs(geos.lockerBackGeo, 1.15);
  applyMetricBoxUVs(geos.lockerSideGeo, 1.15);
  applyMetricBoxUVs(geos.lockerCapGeo, 1.15);
  applyMetricBoxUVs(geos.lockerLowerGeo, 1.15);
  applyMetricBoxUVs(geos.lockerUpperGeo, 1.15);
  applyMetricBoxUVs(geos.lockerStileGeo, 1.15);
  applyMetricBoxUVs(geos.lockerSlatGeo, 1.15);
  applyDoorLeafPartUVs(geos.doorLeafGeo, 0, 0, DOOR_OPENING_WIDTH - 0.04, 2.34, 1.2);

  for (const g of Object.values(geos)) {
    disposables.push(g as THREE.BufferGeometry);
  }
  return geos;
}
