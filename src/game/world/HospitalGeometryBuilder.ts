import * as THREE from 'three';
import type {
  CarvedWallCollider,
  SceneArchBlockRecord,
  SceneObjectRecord,
  SceneSubtractionRecord,
  SurfaceMaterialConfig,
} from '../../types/editor';
import type { DifficultyMode, InteractableItem } from '../../types/game';
import type { PotionLiquidUniformRef } from './PotionMeshBuilder';
import type { FlashlightFogUniforms } from '../FogMaterials';
import { HorrorSurfaceMaterial } from '../shaders/HorrorShaderEngine';
import {
  createPooledCorridorShadowRig,
  type PooledCorridorShadowRig,
} from '../lighting/LightingAndCullingManager';
import { BASEMENT_Y, HospitalLayout } from '../map/HospitalLayout';
import {
  createInteractablesSharedGeos,
  spawnInteractableObject,
  type ChainedBarrier3D,
  type Door3D,
  type ElectricalPanel3D,
  type ExitDoorRefs,
  type InteractablesBuildContext,
  type InteractablesBuildMaterials,
  type Locker3D,
  type NailedCrate3D,
  type VentGrate3D,
} from './InteractablesGeometryBuilder';
import { ParticleEffectsPool } from './ParticleEffectsPool';
import type { HospitalTextureSet } from './ProceduralTextures';
import {
  buildBasementGenerator3D,
  buildBasementSafe3D,
  buildCabinet3D,
  buildDecorProp3D,
  buildHospitalBed3D,
  buildMedicalCrate3D,
  buildMorgueGlass3D,
  buildUtilityTable3D,
  syncTriggerHitMesh,
  type AnimatedDecorEntry,
  type Cabinet3D,
  type Generator3D,
  type HitMeshEntry,
  type MorgueGlass3D,
  type PropsBuildContext,
  type Safe3D,
} from './PropsAndFurnitureBuilder';
import { TextureManager } from './TextureManager';
import { createSurfaceMaterialPool } from './geometry/SurfaceMaterialPool';
import {
  clearArchMeshGroup,
  type CullableArchChunk,
  runRebuildCsgArchitecture,
} from './geometry/ArchCsgChunkBuilder';
import {
  buildBloodDecalsAndLampsAndSigns,
  buildStairsPipesCourtyard,
  type CeilingLampVisual,
  createCustomArchBlockManager,
} from './geometry/ArchStairsAndBlocks';

export type { AnimatedDecorEntry, Cabinet3D } from './PropsAndFurnitureBuilder';
export type {
  ChainedBarrier3D,
  Door3D,
  ElectricalPanel3D,
  Locker3D,
  NailedCrate3D,
  VentGrate3D,
} from './InteractablesGeometryBuilder';
export type { CeilingLampVisual, CullableArchChunk };

export interface HospitalGeometryResult {
  root: THREE.Group;
  lockers: Map<string, Locker3D>;
  doors: Map<string, Door3D>;
  cabinets: Map<string, Cabinet3D>;
  electricalPanels: Map<string, ElectricalPanel3D>;
  chainedBarriers: Map<string, ChainedBarrier3D>;
  nailedCrates: Map<string, NailedCrate3D>;
  ventGrates: Map<string, VentGrate3D>;
  generator: Generator3D | null;
  safeBox: Safe3D | null;
  morgueGlass: MorgueGlass3D | null;
  interactableMeshes: Map<string, THREE.Object3D>;
  sceneObjectGroups: Map<string, THREE.Group>;
  archBlockGroups: Map<string, THREE.Group>;
  archChunks: CullableArchChunk[];
  levelWallMeshes: THREE.Mesh[];
  bloodDecalMeshes: THREE.Mesh[];
  triggerHitMeshes: Map<string, HitMeshEntry>;
  raycastTargets: THREE.Object3D[];
  ceilingLampVisuals: CeilingLampVisual[];
  pooledLights: THREE.PointLight[];
  shadowRig: PooledCorridorShadowRig;
  floatingProps: THREE.Object3D[];
  animatedDecor: AnimatedDecorEntry[];
  potionLiquidUniforms: PotionLiquidUniformRef[];
  exitDoorPivot: THREE.Group | null;
  exitIndicatorMat: HorrorSurfaceMaterial | null;
  mainDoorPlanks: THREE.Mesh[];
  mainDoorElectricGroup: THREE.Group | null;
  mainDoorSparkMat: HorrorSurfaceMaterial | null;
  mainDoorSparks: THREE.Mesh[];
  mainDoorWires: THREE.Mesh[];
  particlePool: ParticleEffectsPool;
  bakeTimeMs: number;
  spawnSceneObject: (rec: SceneObjectRecord, item?: InteractableItem | null) => void;
  removeSceneObject: (id: string) => void;
  spawnArchBlock: (arch: SceneArchBlockRecord) => void;
  removeArchBlock: (id: string) => void;
  rebuildAllArchBlocks: (blocks: SceneArchBlockRecord[]) => void;
  syncTriggerHit: (rec: SceneObjectRecord) => void;
  applySurfaceMaterials: (
    configs: Record<string, SurfaceMaterialConfig>,
    customTextures: Map<string, { albedo?: THREE.Texture; roughness?: THREE.Texture; metalness?: THREE.Texture; normal?: THREE.Texture }>,
    maxAnisotropy?: number,
  ) => void;
  rebuildCsgArchitecture: (
    subtractions: SceneSubtractionRecord[],
    bakeColliders: boolean,
  ) => {
    csgMs: number;
    colliders: CarvedWallCollider[];
    carvedCells: Set<number>;
    passableCells: Set<number>;
  };
  dispose: () => void;
}

export function buildHospitalGeometry(
  layout: HospitalLayout,
  textures: HospitalTextureSet,
  interactables: InteractableItem[],
  fogUniforms: FlashlightFogUniforms,
  difficulty: DifficultyMode,
): HospitalGeometryResult {
  const startMs = performance.now();
  const root = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const surfacePool = createSurfaceMaterialPool(textures, fogUniforms, disposables);
  const getRoomMat = surfacePool.getRoomMat;
  const upperFloorMat = getRoomMat('hall', 'floor');
  const upperWallMat = getRoomMat('corridor', 'wall');
  const basementFloorMat = getRoomMat('basement', 'floor');
  const basementWallMat = getRoomMat('basement', 'wall');
  const ceilMat = getRoomMat('corridor', 'ceiling');

  const partitionMat = new HorrorSurfaceMaterial({
    globals: fogUniforms, color: 0x3b443e, roughness: 0.68, metalness: 0.04, clearcoat: 0.14, vertexColors: true,
  });
  const bedFrameMat = new HorrorSurfaceMaterial({
    globals: fogUniforms, color: 0x2f2924, roughness: 0.44, metalness: 0.58, clearcoat: 0.28,
  });
  const mattressMat = new HorrorSurfaceMaterial({
    globals: fogUniforms, color: difficulty === 'nightmare' ? 0x5c4a48 : 0x565e57, roughness: 0.9, metalness: 0.01,
  });
  const rustPipeMat = new HorrorSurfaceMaterial({
    globals: fogUniforms, color: 0x745c4e, map: TextureManager.getRustedMetalTexture(4), roughness: 0.52, metalness: 0.52, clearcoat: 0.18,
  });
  disposables.push(partitionMat, bedFrameMat, mattressMat, rustPipeMat);

  const archRoot = new THREE.Group();
  const archUncutGroup = new THREE.Group();
  const archCsgGroup = new THREE.Group();
  const archCustomGroup = new THREE.Group();
  archRoot.add(archUncutGroup, archCsgGroup, archCustomGroup);
  root.add(archRoot);

  const archChunks: CullableArchChunk[] = [];
  const archBlockGroups = new Map<string, THREE.Group>();
  const archBlockGeos = new Map<string, THREE.BufferGeometry>();

  const csgState = {
    archUncutGroup,
    archCsgGroup,
    archChunks,
    levelWallMeshes: [] as THREE.Mesh[],
    uncutWallMeshes: [] as THREE.Mesh[],
    csgWallMeshes: [] as THREE.Mesh[],
    uncutGeosToDispose: [] as THREE.BufferGeometry[],
    csgGeosToDispose: [] as THREE.BufferGeometry[],
    lastUncutSignature: null as string | null,
  };

  buildStairsPipesCourtyard(root, layout, basementWallMat, rustPipeMat, fogUniforms, disposables, archChunks);

  const rebuildCsgArchitecture = (subtractions: SceneSubtractionRecord[], bakeColliders: boolean) =>
    runRebuildCsgArchitecture(csgState, layout, getRoomMat, partitionMat, subtractions, bakeColliders);

  const archMgr = createCustomArchBlockManager(archCustomGroup, archBlockGroups, archBlockGeos, layout, {
    upperWallMat, basementWallMat, upperFloorMat, basementFloorMat, ceilMat, partitionMat,
  });

  rebuildCsgArchitecture(layout.sceneLayout.subtractions ?? [], true);
  archMgr.rebuildAllArchBlocks(layout.sceneLayout.archBlocks ?? []);

  const { bloodDecalMeshes, ceilingLampVisuals } = buildBloodDecalsAndLampsAndSigns(
    root, layout, textures, bedFrameMat, fogUniforms, disposables,
  );

  const pooledLights: THREE.PointLight[] = [];
  for (let i = 0; i < 2; i++) {
    const pl = new THREE.PointLight(0xa3c2b8, 0, 14.0, 1.35);
    pl.castShadow = false;
    pl.visible = false;
    root.add(pl);
    pooledLights.push(pl);
  }
  const shadowRig = createPooledCorridorShadowRig(root);

  const lockerMat = new HorrorSurfaceMaterial({
    globals: fogUniforms, map: textures.lockerMap, normalMap: textures.lockerNormalMap,
    normalScale: new THREE.Vector2(0.95, 0.95), roughnessMap: textures.lockerRoughnessMap,
    roughness: 0.42, metalness: 0.5, clearcoat: 0.36,
  });
  const woodCabinetMat = new HorrorSurfaceMaterial({
    globals: fogUniforms, map: textures.woodCabinetMap, normalMap: textures.woodCabinetNormalMap,
    normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.56, metalness: 0.05, clearcoat: 0.2,
  });
  const drawerFrontMat = new HorrorSurfaceMaterial({
    globals: fogUniforms, map: textures.drawerFrontMap, normalMap: textures.woodCabinetNormalMap,
    normalScale: new THREE.Vector2(0.88, 0.88), roughness: 0.54, metalness: 0.05, clearcoat: 0.22,
  });
  const doorMat = new HorrorSurfaceMaterial({
    globals: fogUniforms, map: textures.doorMap, normalMap: textures.doorNormalMap,
    normalScale: new THREE.Vector2(1.05, 1.05), roughnessMap: textures.doorRoughnessMap,
    roughness: 0.48, metalness: 0.24, clearcoat: 0.35,
  });
  const plankMat = new HorrorSurfaceMaterial({ globals: fogUniforms, map: textures.plankMap, roughness: 0.84, metalness: 0.02 });
  const redMat = new HorrorSurfaceMaterial({ globals: fogUniforms, color: 0xb91c1c, roughness: 0.45, metalness: 0.32 });
  const steelMat = new HorrorSurfaceMaterial({ globals: fogUniforms, color: 0xdbe4ee, roughness: 0.28, metalness: 0.82 });
  const gripMat = new HorrorSurfaceMaterial({ globals: fogUniforms, color: 0x18181b, roughness: 0.82, metalness: 0.15 });
  const woodMat = new HorrorSurfaceMaterial({ globals: fogUniforms, color: 0x7c4a14, roughness: 0.82, metalness: 0.05 });
  const brassMat = new HorrorSurfaceMaterial({
    globals: fogUniforms, color: 0xfbbf24, emissive: 0x92400e, emissiveIntensity: 0.55, roughness: 0.24, metalness: 0.85,
  });
  const cyanMat = new HorrorSurfaceMaterial({
    globals: fogUniforms, color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.5, roughness: 0.2,
  });
  const amberMat = new HorrorSurfaceMaterial({
    globals: fogUniforms, color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.9, roughness: 0.35,
  });
  const paperMat = new HorrorSurfaceMaterial({ globals: fogUniforms, color: 0xd4cfc0, roughness: 0.9 });
  const glassMat = new HorrorSurfaceMaterial({
    globals: fogUniforms, color: 0x9bd3e6, transparent: true, opacity: 0.34,
    roughness: 0.1, metalness: 0.18, clearcoat: 1.0, depthWrite: false,
  });
  const invisibleHitMat = new THREE.MeshBasicMaterial({ visible: false });
  const eyeSocketMat = new HorrorSurfaceMaterial({ globals: fogUniforms, color: 0x240608, roughness: 0.65 });
  const eyeIrisMat = new HorrorSurfaceMaterial({ globals: fogUniforms, color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 2.2 });

  disposables.push(
    lockerMat, woodCabinetMat, drawerFrontMat, doorMat, plankMat, redMat, steelMat, gripMat,
    woodMat, brassMat, cyanMat, amberMat, paperMat, glassMat, invisibleHitMat, eyeSocketMat, eyeIrisMat,
  );

  const lockers = new Map<string, Locker3D>();
  const doors = new Map<string, Door3D>();
  const cabinets = new Map<string, Cabinet3D>();
  const electricalPanels = new Map<string, ElectricalPanel3D>();
  const chainedBarriers = new Map<string, ChainedBarrier3D>();
  const nailedCrates = new Map<string, NailedCrate3D>();
  const ventGrates = new Map<string, VentGrate3D>();
  const interactableMeshes = new Map<string, THREE.Object3D>();
  const sceneObjectGroups = new Map<string, THREE.Group>();
  const triggerHitMeshes = new Map<string, HitMeshEntry>();
  const raycastTargets: THREE.Object3D[] = [];
  const floatingProps: THREE.Object3D[] = [];
  const animatedDecor: AnimatedDecorEntry[] = [];
  const potionLiquidUniforms: PotionLiquidUniformRef[] = [];

  const mats: InteractablesBuildMaterials = {
    steelMat, gripMat, brassMat, redMat, woodMat, amberMat, cyanMat,
    lockerMat, woodCabinetMat, drawerFrontMat, doorMat, plankMat, paperMat, glassMat,
    invisibleHitMat, bedFrameMat, mattressMat, rustPipeMat, eyeSocketMat, eyeIrisMat,
  };

  const propsCtx: PropsBuildContext = {
    root, disposables, raycastTargets, interactableMeshes, sceneObjectGroups,
    triggerHitMeshes, cabinets, animatedDecor, mats, fogUniforms, potionLiquidUniforms,
  };

  let generator: Generator3D | null = null;
  let safeBox: Safe3D | null = null;
  let morgueGlass: MorgueGlass3D | null = null;

  const exitRefs: ExitDoorRefs = {
    exitDoorPivot: null,
    exitIndicatorMat: null,
    mainDoorPlanks: [],
    mainDoorElectricGroup: null,
    mainDoorSparkMat: null,
    mainDoorSparks: [],
    mainDoorWires: [],
  };

  const interactablesCtx: InteractablesBuildContext = {
    root, layout, textures, difficulty, fogUniforms, disposables, raycastTargets,
    interactableMeshes, sceneObjectGroups, triggerHitMeshes, floatingProps, potionLiquidUniforms,
    lockers, doors, electricalPanels, chainedBarriers, nailedCrates, ventGrates,
    propsCtx, mats, geos: createInteractablesSharedGeos(disposables), exitRefs,
  };

  const removeSceneObject = (id: string): void => {
    const grp = sceneObjectGroups.get(id);
    if (grp) {
      for (const arr of [floatingProps, raycastTargets]) {
        for (let i = arr.length - 1; i >= 0; i--) {
          let p: THREE.Object3D | null = arr[i];
          let belongs = false;
          while (p) {
            if (p === grp) { belongs = true; break; }
            p = p.parent;
          }
          if (belongs) arr.splice(i, 1);
        }
      }
      root.remove(grp);
      sceneObjectGroups.delete(id);
    }
    interactableMeshes.delete(id);
    triggerHitMeshes.delete(id);
    lockers.delete(id);
    doors.delete(id);
    cabinets.delete(id);
    electricalPanels.delete(id);
    chainedBarriers.delete(id);
    nailedCrates.delete(id);
    ventGrates.delete(id);
    for (let i = animatedDecor.length - 1; i >= 0; i--) {
      if (animatedDecor[i].id === id) animatedDecor.splice(i, 1);
    }
    if (id === 'gen_btn_power') {
      interactableMeshes.delete('gen_btn_lights');
      generator = null;
    }
    if (morgueGlass && morgueGlass.group === grp) morgueGlass = null;
    if (safeBox && safeBox.group === grp) safeBox = null;
  };

  const spawnSceneObject = (rec: SceneObjectRecord, explicitItem?: InteractableItem | null): void => {
    if (sceneObjectGroups.has(rec.id)) removeSceneObject(rec.id);
    if (rec.kind === 'spawn' || rec.kind === 'patrol') return;

    if (rec.type === 'bed') { buildHospitalBed3D(rec, propsCtx); return; }
    if (rec.type === 'crate') { buildMedicalCrate3D(rec, propsCtx); return; }
    if (rec.type === 'table') { buildUtilityTable3D(rec, propsCtx); return; }
    if (rec.type === 'decor') {
      const decorItem = explicitItem ?? layout.recordToInteractableItem(rec);
      buildDecorProp3D(rec, propsCtx, decorItem);
      return;
    }

    const item: InteractableItem | null = explicitItem ?? layout.recordToInteractableItem(rec);
    if (!item) return;

    if (item.type === 'cabinet') buildCabinet3D(item, propsCtx, rec);
    else if (item.type === 'morgue_glass') morgueGlass = buildMorgueGlass3D(item, propsCtx, rec);
    else if (item.type === 'generator_power') generator = buildBasementGenerator3D(rec.x, rec.y ?? BASEMENT_Y, rec.z, propsCtx, rec);
    else if (item.type === 'safe_box') safeBox = buildBasementSafe3D(item, propsCtx, rec);
    else spawnInteractableObject(item, rec, interactablesCtx);
  };

  const interactableMap = new Map<string, InteractableItem>();
  for (const it of interactables) interactableMap.set(it.id, it);

  const spawnedIds = new Set<string>();
  for (const rec of layout.sceneLayout.objects) {
    spawnSceneObject(rec, interactableMap.get(rec.id) ?? null);
    spawnedIds.add(rec.id);
  }

  for (const it of interactables) {
    if (spawnedIds.has(it.id) || it.type === 'generator_lights' || it.type === 'safe_key' || it.type === 'master_key') {
      continue;
    }
    if (it.type === 'basement_key') {
      spawnSceneObject(
        {
          id: it.id, kind: 'interactable', type: 'basement_key', label: it.label, sublabel: it.sublabel,
          x: it.x, y: it.y ?? 0, z: it.z, yaw: it.facingAngle ?? 0, scale: { x: 1, y: 1, z: 1 },
          collider: { enabled: false, autoSync: false, halfW: 0.25, halfD: 0.25, offsetX: 0, offsetZ: 0 },
          trigger: { autoSync: true, sizeX: 1.05, sizeY: 1.35, sizeZ: 1.05, offsetX: 0, offsetY: 0.32, offsetZ: 0 },
          anchors: {},
        },
        it,
      );
    }
  }

  const particlePool = new ParticleEffectsPool(48);
  root.add(particlePool.root);

  return {
    root, lockers, doors, cabinets, electricalPanels, chainedBarriers, nailedCrates, ventGrates,
    get generator() { return generator; },
    get safeBox() { return safeBox; },
    get morgueGlass() { return morgueGlass; },
    interactableMeshes, sceneObjectGroups, archBlockGroups, archChunks,
    levelWallMeshes: csgState.levelWallMeshes,
    bloodDecalMeshes, triggerHitMeshes, raycastTargets, ceilingLampVisuals, pooledLights, shadowRig,
    floatingProps, animatedDecor, potionLiquidUniforms,
    get exitDoorPivot() { return exitRefs.exitDoorPivot; },
    get exitIndicatorMat() { return exitRefs.exitIndicatorMat; },
    mainDoorPlanks: exitRefs.mainDoorPlanks,
    get mainDoorElectricGroup() { return exitRefs.mainDoorElectricGroup; },
    get mainDoorSparkMat() { return exitRefs.mainDoorSparkMat; },
    mainDoorSparks: exitRefs.mainDoorSparks,
    mainDoorWires: exitRefs.mainDoorWires,
    particlePool,
    bakeTimeMs: Math.round((performance.now() - startMs) * 10) / 10,
    spawnSceneObject,
    removeSceneObject,
    spawnArchBlock: archMgr.spawnArchBlock,
    removeArchBlock: archMgr.removeArchBlock,
    rebuildAllArchBlocks: archMgr.rebuildAllArchBlocks,
    syncTriggerHit: (rec: SceneObjectRecord) => syncTriggerHitMesh(triggerHitMeshes.get(rec.id), rec),
    applySurfaceMaterials: surfacePool.applySurfaceMaterials,
    rebuildCsgArchitecture,
    dispose: () => {
      clearArchMeshGroup(archUncutGroup, csgState.uncutGeosToDispose);
      clearArchMeshGroup(archCsgGroup, csgState.csgGeosToDispose);
      for (const geo of archBlockGeos.values()) geo.dispose();
      archBlockGeos.clear();
      archBlockGroups.clear();
      shadowRig.dispose();
      particlePool.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}
