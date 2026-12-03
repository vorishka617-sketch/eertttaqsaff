import * as THREE from 'three';
import type { PbrSlotKey, SurfaceMaterialConfig } from '../../types/editor';
import type {
  DifficultyMode,
  EffectResolutionScale,
  InteractableItem,
  InventoryItemId,
  ShaderQuality,
} from '../../types/game';
import type { DoctorRig3D } from '../entities/DoctorModel3D';
import type { HeldViewmodels } from '../entities/HeldViewmodels';
import { SharedItemModelFactory } from '../entities/items/ItemFactory';
import type { FlashlightFogUniforms } from '../FogMaterials';
import type { HorrorPostProcessPipeline } from '../HorrorPostProcess';
import { FramePacer } from '../core/FramePacer';
import type { HospitalLayout } from '../map/HospitalLayout';
import type { HospitalGeometryResult } from '../world/HospitalGeometryBuilder';
import type { HospitalTextureSet } from '../world/ProceduralTextures';
import { SceneCuller } from '../world/SceneCuller';
import { createWorkerRaycastState } from './WorkerRaycastAndAnim';
import { FRAME_FLOAT_COUNT, type RenderWorkerOutMsg } from './RenderProtocol';

export interface RenderWorkerRuntime {
  renderer: THREE.WebGLRenderer | null;
  scene: THREE.Scene | null;
  camera: THREE.PerspectiveCamera | null;
  postProcess: HorrorPostProcessPipeline | null;
  flashlight: THREE.SpotLight | null;
  playerBounceLight: THREE.PointLight | null;
  ambientLight: THREE.AmbientLight | null;
  hemiLight: THREE.HemisphereLight | null;
  fogUniforms: FlashlightFogUniforms | null;
  textures: HospitalTextureSet | null;
  worldGeom: HospitalGeometryResult | null;
  doctorRig: DoctorRig3D | null;
  heldViewmodels: HeldViewmodels | null;
  layout: HospitalLayout | null;
  interactables: InteractableItem[];
  interactableById: Map<string, InteractableItem>;
  culler: SceneCuller;
  blueNoiseTex: THREE.DataTexture | null;
  mistTex: THREE.DataTexture | null;
  isSoftwareGl: boolean;
  workerActive: boolean;
  contextLost: boolean;
  prewarmDone: boolean;
  disposed: boolean;
  framePacer: FramePacer;
  exitElectrified: boolean;
  lastPowerCut: boolean;
  lastPanelBypassed: boolean;
  curDifficulty: DifficultyMode;
  curShaderQuality: ShaderQuality;
  curEffectScale: EffectResolutionScale;
  workerCanvas: OffscreenCanvas | null;
  hasLatestFrame: boolean;
  latestFrame: Float32Array;
  pendingLookDX: number;
  pendingLookDY: number;
  perfSampleFrames: number;
  perfLastSampleMs: number;
  perfFrameMsAccum: number;
  workerPbrCache: Map<string, Partial<Record<PbrSlotKey, THREE.DataTexture>>>;
  lastSurfaceMaterials: Record<string, SurfaceMaterialConfig>;
  lightCullState: { blackedOut: boolean; needsSync: boolean };
  rayState: ReturnType<typeof createWorkerRaycastState>;
  tempVec2: THREE.Vector3;
  propFactory: SharedItemModelFactory;
  carriedPropMesh: THREE.Group | null;
  carriedPropType: InventoryItemId | null;
  droppedPropMeshes: Map<string, THREE.Group>;
}

export function createRenderWorkerRuntime(): RenderWorkerRuntime {
  return {
    renderer: null,
    scene: null,
    camera: null,
    postProcess: null,
    flashlight: null,
    playerBounceLight: null,
    ambientLight: null,
    hemiLight: null,
    fogUniforms: null,
    textures: null,
    worldGeom: null,
    doctorRig: null,
    heldViewmodels: null,
    layout: null,
    interactables: [],
    interactableById: new Map<string, InteractableItem>(),
    culler: new SceneCuller(),
    blueNoiseTex: null,
    mistTex: null,
    isSoftwareGl: false,
    workerActive: true,
    contextLost: false,
    prewarmDone: false,
    disposed: false,
    framePacer: new FramePacer({ targetFps: 60, vsync: true }),
    exitElectrified: true,
    lastPowerCut: false,
    lastPanelBypassed: false,
    curDifficulty: 'normal',
    curShaderQuality: 'high',
    curEffectScale: 1.0,
    workerCanvas: null,
    hasLatestFrame: false,
    latestFrame: new Float32Array(FRAME_FLOAT_COUNT),
    pendingLookDX: 0,
    pendingLookDY: 0,
    perfSampleFrames: 0,
    perfLastSampleMs: performance.now(),
    perfFrameMsAccum: 0,
    workerPbrCache: new Map<string, Partial<Record<PbrSlotKey, THREE.DataTexture>>>(),
    lastSurfaceMaterials: {},
    lightCullState: { blackedOut: false, needsSync: true },
    rayState: createWorkerRaycastState(),
    tempVec2: new THREE.Vector3(),
    propFactory: new SharedItemModelFactory(),
    carriedPropMesh: null,
    carriedPropType: null,
    droppedPropMeshes: new Map<string, THREE.Group>(),
  };
}

export function postWorkerOut(msg: RenderWorkerOutMsg, transfer?: Transferable[]): void {
  if (transfer && transfer.length > 0) {
    (self as unknown as Worker).postMessage(msg, transfer);
  } else {
    (self as unknown as Worker).postMessage(msg);
  }
}
