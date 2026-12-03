import * as THREE from 'three';
import type { PbrSlotKey } from '../../../types/editor';
import type { GameSettings, InteractableItem, InventoryItemId, PotionColor } from '../../../types/game';
import type { AudioEngine } from '../../audio/AudioEngine';
import type { DoctorAI } from '../../entities/DoctorAI';
import type { DoctorRig3D } from '../../entities/DoctorModel3D';
import type { HeldViewmodels } from '../../entities/HeldViewmodels';
import type { PlayerController } from '../../entities/PlayerController';
import type { FlashlightFogUniforms } from '../../FogMaterials';
import type { FlashlightFadeController } from '../../lighting/FlashlightFadeController';
import type { HorrorPostProcessPipeline } from '../../HorrorPostProcess';
import type { CollisionSystem } from '../../map/CollisionSystem';
import type { HospitalLayout } from '../../map/HospitalLayout';
import type { Pathfinder } from '../../map/Pathfinder';
import type { PhysicalGrabSystem } from '../../physics/PhysicalGrabSystem';
import type { OffscreenRenderClient } from '../../render/OffscreenRenderClient';
import type { PooledLampInput } from '../../shaders/HorrorShaderEngine';
import type { SignalBus } from '../../signals/SignalBus';
import type { ComputeWorkerPool, ShaderLutTextures } from '../../workers/ComputeWorkerPool';
import type {
  Cabinet3D,
  ChainedBarrier3D,
  Door3D,
  ElectricalPanel3D,
  HospitalGeometryResult,
  Locker3D,
  NailedCrate3D,
  VentGrate3D,
} from '../../world/HospitalGeometryBuilder';
import type { StoredPbrAssetRecord } from '../../world/PbrTextureAssetStore';
import type { SceneCuller } from '../../world/SceneCuller';
import { TextureManager } from '../../world/TextureManager';
import type { CreakingFloorManager } from '../CreakingFloorManager';
import type { CombatEndingContext } from '../EngineCombatAndEndings';
import type { InteractionContext } from '../EngineInteractionSystem';
import { PerfMetricsStore } from '../PerfMetricsStore';
import type { PotionAlchemyManager } from '../PotionAlchemyManager';
import type { EngineEditorFacade, EditorFacadeHost } from './EngineEditorFacade';
import type { RenderLoopHost } from './EngineRenderLoop';
import type { EngineCallbacks, EngineCombinedState } from './EngineTypes';
import type { WorkerSyncContext } from './EngineWorkerSync';
import type { WorldStepHost } from './EngineWorldStep';

export interface EngineContextAccess {
  st: EngineCombinedState;
  container: HTMLElement;
  layout: HospitalLayout;
  collision: CollisionSystem;
  pathfinder: Pathfinder;
  player: PlayerController;
  doctor: DoctorAI;
  audio: AudioEngine;
  culler: SceneCuller;
  creakingFloors: CreakingFloorManager;
  physicalGrab: PhysicalGrabSystem;
  potionManager: PotionAlchemyManager;
  flashlightFade: FlashlightFadeController;
  signals: SignalBus;
  callbacks: EngineCallbacks;
  interactables: InteractableItem[];
  interactableById: Map<string, InteractableItem>;
  pbrAssetsById: Map<string, StoredPbrAssetRecord>;
  pbrTexturesById: Map<string, Partial<Record<PbrSlotKey, THREE.Texture>>>;
  sentWorkerPbrKeys: Set<string>;
  tempCollisionOut: { x: number; z: number };
  lightCullState: { blackedOut: boolean; needsSync: boolean };
  raycaster: THREE.Raycaster;
  rayHits: THREE.Intersection[];
  rayCandidates: THREE.Object3D[];
  getSettings: () => GameSettings;
  getCamera: () => THREE.PerspectiveCamera;
  getFlashlight: () => THREE.SpotLight;
  getPlayerBounceLight: () => THREE.PointLight;
  getFogUniforms: () => FlashlightFogUniforms;
  getScene: () => THREE.Scene | null;
  getRenderer: () => THREE.WebGLRenderer | null;
  getPostProcess: () => HorrorPostProcessPipeline | null;
  getWorldGeom: () => HospitalGeometryResult | null;
  getAmbientLight: () => THREE.AmbientLight | null;
  getHemiLight: () => THREE.HemisphereLight | null;
  getDoctorRig: () => DoctorRig3D;
  getHeldViewmodels: () => HeldViewmodels;
  getPlayCanvas: () => HTMLCanvasElement | null;
  getActiveCanvas: () => HTMLCanvasElement | null;
  getWorkerPool: () => ComputeWorkerPool;
  getLutTextures: () => ShaderLutTextures | null;
  setLutTextures: (l: ShaderLutTextures | null) => void;
  getOffscreenClient: () => OffscreenRenderClient | null;
  getIsOffscreenActive: () => boolean;
  getIsSoftwareGl: () => boolean;
  getIsDisposed: () => boolean;
  getEditorFacade: () => EngineEditorFacade;
  getLastActiveLamps: () => PooledLampInput[];
  setLastActiveLamps: (l: PooledLampInput[]) => void;
  getSimDoors: () => Map<string, Door3D>;
  getSimLockers: () => Map<string, Locker3D>;
  getSimCabinets: () => Map<string, Cabinet3D>;
  getSimElectricalPanels: () => Map<string, ElectricalPanel3D>;
  getSimChainedBarriers: () => Map<string, ChainedBarrier3D>;
  getSimNailedCrates: () => Map<string, NailedCrate3D>;
  getSimVentGrates: () => Map<string, VentGrate3D>;
  getHeadlessFlags: () => { speed: number; state: string; lightEnraged: boolean };
  onHeadlessAnimUpdate: (sp: number, st: string, enr: boolean) => void;
  getLookDeltas: () => { dx: number; dy: number };
  getVmMotionFlags: () => { isMoving: boolean; isSprinting: boolean };
  getMainPrewarmStage: () => number;
  setMainPrewarmStage: (v: number) => void;
  recordMainPerfFrame: (frameMs: number) => void;
  createPlayCanvas: () => HTMLCanvasElement;
  initMainRenderer: (c: HTMLCanvasElement, s: boolean) => void;
  disposeMainRenderer: () => void;
  setHeadlessRigs: (dr: DoctorRig3D, vm: HeldViewmodels) => void;
  setWorldSim: (sim: ReturnType<typeof import('../../world/HeadlessWorldSim').buildHeadlessWorldSim> | null) => void;
  resetGame: () => void;
  emitHud: () => void;
  setStatus: (m: string, s?: number) => void;
  emitNoise: (lvl: number, r: number, x?: number, z?: number, f?: boolean) => void;
  syncInventoryUI: () => void;
  firstInventoryItemId: () => InventoryItemId | null;
  installFlashlightUpgrade: () => void;
  handleDrinkPotion: (c: PotionColor, l?: string) => void;
  toggleStandardDoor: (d: Door3D, it: InteractableItem, byDoc?: boolean) => void;
  renderFrame: (dt: number, danger?: number, pan?: number) => void;
}

export function createEditorFacadeHost(a: EngineContextAccess): EditorFacadeHost {
  return {
    st: a.st, layout: a.layout, collision: a.collision, pathfinder: a.pathfinder, player: a.player, doctor: a.doctor,
    audio: a.audio, culler: a.culler, creakingFloors: a.creakingFloors,
    interactables: a.interactables, interactableById: a.interactableById, pbrAssetsById: a.pbrAssetsById,
    tempCollisionOut: a.tempCollisionOut, lightCullState: a.lightCullState, callbacks: a.callbacks,
    getSettings: a.getSettings, getContainer: () => a.container, getPlayCanvas: a.getPlayCanvas,
    getActiveCanvas: a.getActiveCanvas, getCamera: a.getCamera, getFlashlight: a.getFlashlight,
    getPlayerBounceLight: a.getPlayerBounceLight, getScene: a.getScene, getRenderer: a.getRenderer,
    getWorldGeom: a.getWorldGeom, getAmbientLight: a.getAmbientLight, getHemiLight: a.getHemiLight,
    getFogUniforms: a.getFogUniforms, getDoctorRig: a.getDoctorRig,
    getIsOffscreenActive: a.getIsOffscreenActive, getIsSoftwareGl: a.getIsSoftwareGl,
    getOffscreenClient: a.getOffscreenClient, getWorkerSyncCtx: () => buildWorkerSyncCtx(a),
    createPlayCanvas: a.createPlayCanvas, initMainThreadRenderer: a.initMainRenderer,
    disposeMainThreadRenderer: a.disposeMainRenderer, setHeadlessRigs: a.setHeadlessRigs,
    setWorldSim: a.setWorldSim, onHeadlessAnimUpdate: a.onHeadlessAnimUpdate,
    resetGame: a.resetGame, emitHud: a.emitHud,
  };
}

export function buildWorkerSyncCtx(a: EngineContextAccess): WorkerSyncContext {
  return {
    st: a.st, layout: a.layout, settings: a.getSettings, culler: a.culler, workerPool: a.getWorkerPool(),
    pbrAssetsById: a.pbrAssetsById, pbrTexturesById: a.pbrTexturesById, sentWorkerPbrKeys: a.sentWorkerPbrKeys,
    getIsDisposed: a.getIsDisposed, getIsOffscreenActive: a.getIsOffscreenActive,
    getEditorActive: () => Boolean(a.getEditorFacade().editor?.active),
    getRenderer: a.getRenderer, getWorldGeom: a.getWorldGeom, getFogUniforms: a.getFogUniforms,
    getPostProcess: a.getPostProcess, getOffscreenClient: a.getOffscreenClient, setLutTextures: a.setLutTextures,
    getSimDoors: a.getSimDoors, getSimCabinets: a.getSimCabinets, getSimElectricalPanels: a.getSimElectricalPanels,
    getSimChainedBarriers: a.getSimChainedBarriers, getSimNailedCrates: a.getSimNailedCrates,
    getSimVentGrates: a.getSimVentGrates, interactables: a.interactables,
  };
}

export function buildWorldStepHost(a: EngineContextAccess): WorldStepHost {
  return {
    st: a.st, settings: a.getSettings(), layout: a.layout, player: a.player, doctor: a.doctor, audio: a.audio,
    culler: a.culler, physicalGrab: a.physicalGrab, camera: a.getCamera(), flashlight: a.getFlashlight(),
    playerBounceLight: a.getPlayerBounceLight(), fogUniforms: a.getFogUniforms(), flashlightFade: a.flashlightFade, interactableById: a.interactableById,
    lightCullState: a.lightCullState, getEditor: () => a.getEditorFacade().editor, getWorldGeom: a.getWorldGeom,
    getAmbientLight: a.getAmbientLight, getHemiLight: a.getHemiLight, getDoctorRig: a.getDoctorRig,
    getHeldViewmodels: a.getHeldViewmodels, getOffscreenClient: a.getOffscreenClient,
    getIsOffscreenActive: a.getIsOffscreenActive, getIsSoftwareGl: a.getIsSoftwareGl,
    setLastActiveLamps: a.setLastActiveLamps, getSimDoors: a.getSimDoors, getSimLockers: a.getSimLockers,
    toggleStandardDoor: a.toggleStandardDoor, emitNoise: a.emitNoise, setStatus: a.setStatus,
    emitHud: a.emitHud, renderFrame: a.renderFrame,
  };
}

export function buildRenderLoopHost(a: EngineContextAccess): RenderLoopHost {
  return {
    st: a.st, settings: a.getSettings(), layout: a.layout, player: a.player, culler: a.culler,
    physicalGrab: a.physicalGrab, potionManager: a.potionManager, camera: a.getCamera(), flashlight: a.getFlashlight(),
    playerBounceLight: a.getPlayerBounceLight(), fogUniforms: a.getFogUniforms(), interactableById: a.interactableById,
    getEditor: () => a.getEditorFacade().editor, getWorldGeom: a.getWorldGeom, getScene: a.getScene,
    getAmbientLight: a.getAmbientLight, getHemiLight: a.getHemiLight, getPostProcess: a.getPostProcess,
    getDoctorRig: a.getDoctorRig, getHeldViewmodels: a.getHeldViewmodels, getLutTextures: a.getLutTextures,
    getOffscreenClient: a.getOffscreenClient, getIsOffscreenActive: a.getIsOffscreenActive,
    getIsSoftwareGl: a.getIsSoftwareGl, getLastActiveLamps: a.getLastActiveLamps,
    getHeadlessFlags: a.getHeadlessFlags, getLookDeltas: a.getLookDeltas, getVmMotionFlags: a.getVmMotionFlags,
    getMainPrewarmStage: a.getMainPrewarmStage,
    stepMainPrewarm: (isHigh) => {
      const pp = a.getPostProcess();
      if (!pp) { a.setMainPrewarmStage(2); return; }
      const done = pp.stepPrewarm(isHigh);
      a.setMainPrewarmStage(done ? 2 : 1);
      if (done) { PerfMetricsStore.update({ prewarmed: true }); PerfMetricsStore.logStartupSummary(TextureManager.getStats()); }
    },
    recordMainPerfFrame: a.recordMainPerfFrame,
  };
}

export function buildCombatCtx(a: EngineContextAccess): CombatEndingContext {
  return {
    state: a.st, player: a.player, doctor: a.doctor, doctorRig: a.getDoctorRig(), camera: a.getCamera(),
    flashlight: a.getFlashlight(), layout: a.layout, pathfinder: a.pathfinder, audio: a.audio,
    signals: a.signals, settings: a.getSettings(), worldGeom: a.getWorldGeom(), offscreenClient: a.getOffscreenClient(),
    getActiveCanvas: a.getActiveCanvas,
    clearLockerTransitionForJumpscare: () => {
      if (a.st.lockerTransition) {
        a.st.lockerTransition.locker.targetDoorAngle = 0;
        a.getOffscreenClient()?.sendCommand({ type: 'lockerState', id: a.st.lockerTransition.locker.id, targetDoorAngle: 0, doorAutoCloseTimer: 0 });
        a.st.lockerTransition = null;
      }
    },
    syncInventoryUI: a.syncInventoryUI, emitNoise: a.emitNoise, emitHud: a.emitHud,
    onPlayerDied: (s, c) => a.callbacks.onPlayerDied(s, c), onPlayerEscaped: (s) => a.callbacks.onPlayerEscaped(s),
  };
}

export function buildInteractionCtx(a: EngineContextAccess): InteractionContext {
  return {
    state: a.st, player: a.player, doctor: a.doctor, camera: a.getCamera(), layout: a.layout, collision: a.collision,
    audio: a.audio, signals: a.signals, settings: a.getSettings(), physicalGrab: a.physicalGrab,
    worldGeom: a.getWorldGeom(), isOffscreenActive: a.getIsOffscreenActive(),
    editorActive: Boolean(a.getEditorFacade().editor?.active), offscreenClient: a.getOffscreenClient(),
    interactables: a.interactables, interactableById: a.interactableById, raycaster: a.raycaster,
    rayHits: a.rayHits, rayCandidates: a.rayCandidates, tempCollisionOut: a.tempCollisionOut,
    getSimDoors: a.getSimDoors, getSimLockers: a.getSimLockers, getSimCabinets: a.getSimCabinets,
    getSimElectricalPanels: a.getSimElectricalPanels, getSimChainedBarriers: a.getSimChainedBarriers,
    getSimNailedCrates: a.getSimNailedCrates, getSimVentGrates: a.getSimVentGrates,
    invalidatePathfinder: () => a.pathfinder.invalidateCache(), getActiveCanvas: a.getActiveCanvas,
    syncInventoryUI: a.syncInventoryUI, firstInventoryItemId: a.firstInventoryItemId,
    installFlashlightUpgrade: a.installFlashlightUpgrade, onOpenNote: (n) => a.callbacks.onOpenNote(n),
    onToggleMap: a.callbacks.onToggleMap, onDrinkPotion: a.handleDrinkPotion,
    emitNoise: a.emitNoise, setStatus: a.setStatus, emitHud: a.emitHud,
  };
}
