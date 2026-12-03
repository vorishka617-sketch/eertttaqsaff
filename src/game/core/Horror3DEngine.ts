import * as THREE from 'three';
import type {
  AiNoiseConfig, DebugEditorState, EditorGizmoMode, EditorSnapSettings, PbrSlotKey,
  SceneArchBlockRecord, SceneArchGroup, SceneObjectRecord, SceneObjectType,
  SceneSubtractionRecord, SceneVariantSpec, SurfaceMaterialConfig, SurfaceScopeKey,
} from '../../types/editor';
import type {
  EffectResolutionScale, GameSettings, InteractableItem, InventoryItemId, InventorySlotItem, PotionColor, TouchInputState,
} from '../../types/game';
import { rustBevySetFramePacing } from '../../utils/tauriBridge';
import { AudioEngine } from '../audio/AudioEngine';
import { DoctorAI } from '../entities/DoctorAI';
import type { DoctorRig3D } from '../entities/DoctorModel3D';
import type { HeldViewmodels } from '../entities/HeldViewmodels';
import { PlayerController } from '../entities/PlayerController';
import { createFlashlightFogUniforms, type FlashlightFogUniforms } from '../FogMaterials';
import { FlashlightFadeController } from '../lighting/FlashlightFadeController';
import type { HorrorPostProcessPipeline } from '../HorrorPostProcess';
import { CollisionSystem } from '../map/CollisionSystem';
import { HospitalLayout, MAP_DESTINATIONS } from '../map/HospitalLayout';
import { Pathfinder } from '../map/Pathfinder';
import { PhysicalGrabSystem } from '../physics/PhysicalGrabSystem';
import type { OffscreenRenderClient } from '../render/OffscreenRenderClient';
import type { PooledLampInput } from '../shaders/HorrorShaderEngine';
import { SignalBus } from '../signals/SignalBus';
import { ComputeWorkerPool, type ShaderLutTextures } from '../workers/ComputeWorkerPool';
import type { HeadlessWorldSim } from '../world/HeadlessWorldSim';
import type {
  Cabinet3D, ChainedBarrier3D, Door3D, ElectricalPanel3D,
  HospitalGeometryResult, Locker3D, NailedCrate3D, VentGrate3D,
} from '../world/HospitalGeometryBuilder';
import type { StoredPbrAssetRecord } from '../world/PbrTextureAssetStore';
import type { HospitalTextureSet } from '../world/ProceduralTextures';
import { SceneCuller } from '../world/SceneCuller';
import { CreakingFloorManager } from './CreakingFloorManager';
import { canStrikeDoctorNow, triggerFightBack } from './EngineCombatAndEndings';
import { buildAndEmitHud, buildInventoryList } from './EngineHudSnapshot';
import {
  toggleDoorLock, toggleStandardDoor, triggerGrabOrDrop, triggerInteract,
  triggerStowCarried, updateCrosshairRaycast, updateLockerTransition,
} from './EngineInteractionSystem';
import { FramePacer } from './FramePacer';
import { HudSnapshotCache } from './HudSnapshotCache';
import { PerfMetricsStore } from './PerfMetricsStore';
import { PotionAlchemyManager } from './PotionAlchemyManager';
import {
  buildCombatCtx, buildInteractionCtx, buildRenderLoopHost,
  buildWorkerSyncCtx, createEditorFacadeHost, type EngineContextAccess,
} from './engine/EngineContextBuilders';
import { EngineEditorFacade } from './engine/EngineEditorFacade';
import { attachEngineInputHandlers, type AttachedInputBundle } from './engine/EngineInputHandlers';
import { disposeMainThreadRendererState, initMainThreadRenderer, type MainRendererContext } from './engine/EngineMainRenderer';
import { renderFrameStep } from './engine/EngineRenderLoop';
import { stepMainGameplayFrame, type EngineLoopRuntimeState } from './engine/EngineGameplayLoop';
import { applyEngineSettingsUpdate, tryAttachOffscreenEngine } from './engine/EngineSecondaryLoops';
import { bindEngineSignals } from './engine/EngineSignalBindings';
import { createInitialEngineState, type EngineCallbacks, type EngineCombinedState } from './engine/EngineTypes';
import { bakeLutsAsync, loadPbrAssetsFromDb } from './engine/EngineWorkerSync';
import { resetGameWorldState } from './engine/EngineWorldReset';

export type { EngineCallbacks };

export class Horror3DEngine {
  private container: HTMLElement;
  private audio: AudioEngine;
  private settings: GameSettings;
  private callbacks: EngineCallbacks;
  public readonly signals = new SignalBus();
  private layout: HospitalLayout;
  private collision: CollisionSystem;
  private pathfinder: Pathfinder;
  private player: PlayerController;
  private doctor: DoctorAI;
  private physicalGrab: PhysicalGrabSystem;

  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera!: THREE.PerspectiveCamera;
  private postProcess: HorrorPostProcessPipeline | null = null;
  private flashlight!: THREE.SpotLight;
  private playerBounceLight!: THREE.PointLight;
  private ambientLight: THREE.AmbientLight | null = null;
  private hemiLight: THREE.HemisphereLight | null = null;
  private fogUniforms!: FlashlightFogUniforms;
  private lastActiveLamps: PooledLampInput[] = [];
  private textures: HospitalTextureSet | null = null;
  private worldGeom: HospitalGeometryResult | null = null;
  private worldSim: HeadlessWorldSim | null = null;
  private doctorRig!: DoctorRig3D;
  private heldViewmodels!: HeldViewmodels;
  private raycaster = new THREE.Raycaster();
  private rayHits: THREE.Intersection[] = [];
  private rayCandidates: THREE.Object3D[] = [];
  private culler = new SceneCuller();

  private workerPool!: ComputeWorkerPool;
  private lutTextures: ShaderLutTextures | null = null;
  private offscreenClient: OffscreenRenderClient | null = null;
  private isOffscreenActive = false;
  private playCanvas: HTMLCanvasElement | null = null;
  private workerBakeTimeMs = 0;
  private headlessAnimState = 'PATROL';
  private headlessAnimSpeed = 0;
  private headlessLightEnraged = false;
  private vmIsMoving = false;
  private vmIsSprinting = false;

  private interactables: InteractableItem[] = [];
  private interactableById = new Map<string, InteractableItem>();
  private framePacer!: FramePacer;
  private isPaused = false;
  private isDisposed = false;
  private isSoftwareGl = false;
  private readonly st: EngineCombinedState;
  private readonly rts: EngineLoopRuntimeState = {
    timeAccum: 0, statusTimer: 0, mainContextLost: false, mainPrewarmStage: 0,
    mainPerfSampleFrames: 0, mainPerfFrameMsAccum: 0, mainPerfLastSampleMs: performance.now(),
    pendingLookDeltaX: 0, pendingLookDeltaY: 0, vmIsMoving: false, vmIsSprinting: false,
    wakeStartPos: new THREE.Vector3(4.28, 0.72, 7.5), wakeStartYaw: -Math.PI / 2 - 0.35,
  };
  private readonly tempCollisionOut = { x: 0, z: 0 };
  private readonly lightCullState = { blackedOut: false, needsSync: true };
  private readonly creakingFloors = new CreakingFloorManager();
  private readonly hudCache = new HudSnapshotCache();
  private readonly potionManager = new PotionAlchemyManager();
  private readonly flashlightFade = new FlashlightFadeController();
  private pbrAssetsById = new Map<string, StoredPbrAssetRecord>();
  private pbrTexturesById = new Map<string, Partial<Record<PbrSlotKey, THREE.Texture>>>();
  private sentWorkerPbrKeys = new Set<string>();
  private inputBundle: AttachedInputBundle | null = null;
  private editorFacade!: EngineEditorFacade;
  private readonly access: EngineContextAccess;

  constructor(container: HTMLElement, audio: AudioEngine, settings: GameSettings, callbacks: EngineCallbacks) {
    this.container = container; this.audio = audio; this.settings = { ...settings }; this.callbacks = callbacks;
    this.layout = new HospitalLayout();
    this.collision = new CollisionSystem(this.layout);
    this.pathfinder = new Pathfinder(this.layout, this.collision);
    this.player = new PlayerController(this.layout, this.collision);
    this.doctor = new DoctorAI(this.layout, this.collision, this.pathfinder, this.signals);
    this.physicalGrab = new PhysicalGrabSystem(null, this.collision, this.signals);
    this.st = createInitialEngineState(settings);
    this.framePacer = new FramePacer({ targetFps: settings.targetFps, vsync: settings.vsync });
    void rustBevySetFramePacing({ vsync: settings.vsync, targetFps: settings.targetFps });

    this.access = this.createContextAccess();
    this.editorFacade = new EngineEditorFacade(createEditorFacadeHost(this.access));
    bindEngineSignals({
      signals: this.signals, st: this.st, audio: this.audio, settings: () => this.settings,
      physicalGrab: this.physicalGrab, interactableById: this.interactableById,
      getWorldGeom: () => this.worldGeom, getOffscreenClient: () => this.offscreenClient,
      setStatus: (m, s) => this.setStatus(m, s), vibrate: (p) => this.vibrateIfEnabled(p),
    });
  }

  private createContextAccess(): EngineContextAccess {
    return {
      st: this.st, container: this.container, layout: this.layout, collision: this.collision, pathfinder: this.pathfinder,
      player: this.player, doctor: this.doctor, audio: this.audio, culler: this.culler, creakingFloors: this.creakingFloors,
      physicalGrab: this.physicalGrab, potionManager: this.potionManager, flashlightFade: this.flashlightFade, signals: this.signals, callbacks: this.callbacks,
      interactables: this.interactables, interactableById: this.interactableById, pbrAssetsById: this.pbrAssetsById,
      pbrTexturesById: this.pbrTexturesById, sentWorkerPbrKeys: this.sentWorkerPbrKeys,
      tempCollisionOut: this.tempCollisionOut, lightCullState: this.lightCullState, raycaster: this.raycaster,
      rayHits: this.rayHits, rayCandidates: this.rayCandidates,
      getSettings: () => this.settings, getCamera: () => this.camera, getFlashlight: () => this.flashlight,
      getPlayerBounceLight: () => this.playerBounceLight, getFogUniforms: () => this.fogUniforms,
      getScene: () => this.scene, getRenderer: () => this.renderer, getPostProcess: () => this.postProcess,
      getWorldGeom: () => this.worldGeom, getAmbientLight: () => this.ambientLight, getHemiLight: () => this.hemiLight,
      getDoctorRig: () => this.doctorRig, getHeldViewmodels: () => this.heldViewmodels,
      getPlayCanvas: () => this.playCanvas, getActiveCanvas: () => this.getActiveCanvas(),
      getWorkerPool: () => this.workerPool, getLutTextures: () => this.lutTextures,
      setLutTextures: (l) => (this.lutTextures = l), getOffscreenClient: () => this.offscreenClient,
      getIsOffscreenActive: () => this.isOffscreenActive, getIsSoftwareGl: () => this.isSoftwareGl,
      getIsDisposed: () => this.isDisposed, getEditorFacade: () => this.editorFacade,
      getLastActiveLamps: () => this.lastActiveLamps, setLastActiveLamps: (l) => (this.lastActiveLamps = l),
      getSimDoors: () => this.getSimDoors(), getSimLockers: () => this.getSimLockers(),
      getSimCabinets: () => this.getSimCabinets(), getSimElectricalPanels: () => this.getSimElectricalPanels(),
      getSimChainedBarriers: () => this.getSimChainedBarriers(), getSimNailedCrates: () => this.getSimNailedCrates(),
      getSimVentGrates: () => this.getSimVentGrates(),
      getHeadlessFlags: () => ({ speed: this.headlessAnimSpeed, state: this.headlessAnimState, lightEnraged: this.headlessLightEnraged }),
      onHeadlessAnimUpdate: (sp, s, enr) => { this.headlessAnimSpeed = sp; this.headlessAnimState = s; this.headlessLightEnraged = enr; },
      getLookDeltas: () => ({ dx: this.rts.pendingLookDeltaX, dy: this.rts.pendingLookDeltaY }),
      getVmMotionFlags: () => ({ isMoving: this.rts.vmIsMoving, isSprinting: this.rts.vmIsSprinting }),
      getMainPrewarmStage: () => this.rts.mainPrewarmStage, setMainPrewarmStage: (v) => (this.rts.mainPrewarmStage = v),
      recordMainPerfFrame: (ms) => this.recordMainPerfFrame(ms),
      createPlayCanvas: () => this.createPlayCanvas(), initMainRenderer: (c, s) => this.initMainRenderer(c, s),
      disposeMainRenderer: () => this.disposeMainRenderer(),
      setHeadlessRigs: (dr, vm) => { this.doctorRig = dr; this.heldViewmodels = vm; },
      setWorldSim: (sim) => (this.worldSim = sim), resetGame: () => this.resetGame(), emitHud: () => this.emitHud(),
      setStatus: (m, s) => this.setStatus(m, s), emitNoise: (l, r, x, z, f) => this.emitNoise(l, r, x, z, f),
      syncInventoryUI: () => this.syncInventoryUI(), firstInventoryItemId: () => this.buildInventoryList()[0]?.id ?? null,
      installFlashlightUpgrade: () => this.installFlashlightUpgrade(), handleDrinkPotion: (c, l) => this.handleDrinkPotion(c, l),
      toggleStandardDoor: (d, it, byDoc) => this.toggleStandardDoor(d, it, byDoc),
      renderFrame: (dt, d, pan) => this.renderFrame(dt, d, pan),
    };
  }

  private vibrateIfEnabled(p: number | number[]): void { if (this.settings.vibration && typeof navigator !== 'undefined') navigator.vibrate?.(p); }
  private getSimDoors(): Map<string, Door3D> { return this.worldGeom ? this.worldGeom.doors : this.worldSim!.doors; }
  private getSimLockers(): Map<string, Locker3D> { return this.worldGeom ? this.worldGeom.lockers : this.worldSim!.lockers; }
  private getSimCabinets(): Map<string, Cabinet3D> { return this.worldGeom ? this.worldGeom.cabinets : this.worldSim!.cabinets; }
  private getSimElectricalPanels(): Map<string, ElectricalPanel3D> { return this.worldGeom ? this.worldGeom.electricalPanels : this.worldSim!.electricalPanels; }
  private getSimChainedBarriers(): Map<string, ChainedBarrier3D> { return this.worldGeom ? this.worldGeom.chainedBarriers : this.worldSim!.chainedBarriers; }
  private getSimNailedCrates(): Map<string, NailedCrate3D> { return this.worldGeom ? this.worldGeom.nailedCrates : this.worldSim!.nailedCrates; }
  private getSimVentGrates(): Map<string, VentGrate3D> { return this.worldGeom ? this.worldGeom.ventGrates : this.worldSim!.ventGrates; }
  private getActiveCanvas(): HTMLCanvasElement | null {
    return this.editorFacade.editor?.active && this.renderer?.domElement ? this.renderer.domElement : (this.playCanvas ?? this.renderer?.domElement ?? null);
  }

  private recordMainPerfFrame(frameMs: number): void {
    this.rts.mainPerfSampleFrames++; this.rts.mainPerfFrameMsAccum += frameMs;
    const now = performance.now(), elapsedMs = now - this.rts.mainPerfLastSampleMs;
    if (elapsedMs >= 250 && this.worldGeom) {
      const fps = Math.max(1, Math.min(240, Math.round((this.rts.mainPerfSampleFrames * 1000) / elapsedMs)));
      const avgMs = Math.round((this.rts.mainPerfFrameMsAccum / Math.max(1, this.rts.mainPerfSampleFrames)) * 10) / 10;
      const poolStats = this.worldGeom.particlePool.getStats();
      PerfMetricsStore.update({ fps, frameMs: avgMs, activePooled: poolStats.active, poolCapacity: poolStats.capacity, effectScale: this.settings.effectScale });
      this.rts.mainPerfSampleFrames = 0; this.rts.mainPerfFrameMsAccum = 0; this.rts.mainPerfLastSampleMs = now;
    }
  }

  private createPlayCanvas(): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.style.position = 'absolute'; canvas.style.inset = '0';
    canvas.style.display = 'block'; canvas.style.width = '100%'; canvas.style.height = '100%';
    this.container.appendChild(canvas);
    if (this.inputBundle) { canvas.addEventListener('mousedown', this.inputBundle.onMouseDown); canvas.addEventListener('contextmenu', this.inputBundle.onContextMenu); }
    return canvas;
  }

  private initMainRenderer(targetCanvas: HTMLCanvasElement, syncLiveStates: boolean): void {
    const ctx: MainRendererContext = {
      container: this.container, settings: this.settings, layout: this.layout, camera: this.camera, flashlight: this.flashlight,
      playerBounceLight: this.playerBounceLight, doctor: this.doctor, physicalGrab: this.physicalGrab, interactables: this.interactables,
      culler: this.culler, st: this.st, getLutTextures: () => this.lutTextures, getWorldSim: () => this.worldSim,
      getPlayCanvas: () => this.playCanvas, getWorkerSyncCtx: () => buildWorkerSyncCtx(this.access),
      onMouseDown: (e) => this.inputBundle?.onMouseDown(e), onContextMenu: (e) => this.inputBundle?.onContextMenu(e),
      onMainContextLost: this.onMainContextLost, onMainContextRestored: this.onMainContextRestored,
    };
    const out = initMainThreadRenderer(ctx, targetCanvas, syncLiveStates);
    this.renderer = out.renderer; this.scene = out.scene; this.postProcess = out.postProcess; this.ambientLight = out.ambientLight;
    this.hemiLight = out.hemiLight; this.fogUniforms = out.fogUniforms; this.textures = out.textures; this.worldGeom = out.worldGeom;
    this.doctorRig = out.doctorRig; this.heldViewmodels = out.heldViewmodels; this.isSoftwareGl = out.isSoftwareGl;
    this.rts.mainContextLost = false; this.rts.mainPrewarmStage = 0; this.rts.mainPerfSampleFrames = 0; this.rts.mainPerfFrameMsAccum = 0;
    this.rts.mainPerfLastSampleMs = performance.now();
  }

  private disposeMainRenderer(): void {
    this.editorFacade.editor?.dispose(); this.editorFacade.editor = null;
    disposeMainThreadRendererState({
      container: this.container, playCanvas: this.playCanvas, renderer: this.renderer, scene: this.scene,
      postProcess: this.postProcess, worldGeom: this.worldGeom, textures: this.textures, doctorRig: this.doctorRig,
      heldViewmodels: this.heldViewmodels, physicalGrab: this.physicalGrab,
      onMouseDown: (e) => this.inputBundle?.onMouseDown(e), onContextMenu: (e) => this.inputBundle?.onContextMenu(e),
      onMainContextLost: this.onMainContextLost, onMainContextRestored: this.onMainContextRestored,
    });
    this.postProcess = null; this.worldGeom = null; this.textures = null;
    this.scene = null; this.ambientLight = null; this.hemiLight = null; this.renderer = null;
  }

  private onMainContextLost = (e: Event) => { e.preventDefault(); this.rts.mainContextLost = true; PerfMetricsStore.update({ contextLost: true }); };
  private onMainContextRestored = () => {
    this.rts.mainContextLost = false; this.rts.mainPrewarmStage = 0; this.rts.mainPerfLastSampleMs = performance.now();
    this.postProcess?.recreateAfterContextRestore(); PerfMetricsStore.update({ contextLost: false, prewarmed: false });
  };

  public init(): void {
    PerfMetricsStore.resetSession(); PerfMetricsStore.update({ effectScale: this.settings.effectScale });
    const w = Math.max(320, this.container.clientWidth || window.innerWidth);
    const h = Math.max(240, this.container.clientHeight || window.innerHeight);
    const isHigh = this.settings.shaderQuality === 'high';
    const pixelRatio = Math.min(window.devicePixelRatio || 1, isHigh ? 1.15 : 1.0);
    this.workerPool = new ComputeWorkerPool(); this.pathfinder.bindWorkerPool(this.workerPool);
    this.camera = new THREE.PerspectiveCamera(72, w / h, 0.04, 88); this.camera.rotation.order = 'YXZ';
    this.flashlight = new THREE.SpotLight(0xfff1dc, 42, 36, Math.PI / 4.2, 0.58, 0.88);
    this.playerBounceLight = new THREE.PointLight(0xffe9cf, 1.4, 6.2, 1.4);
    this.fogUniforms = createFlashlightFogUniforms();
    this.interactables = this.layout.createInitialInteractables();
    this.interactables.forEach((it) => this.interactableById.set(it.id, it));

    this.inputBundle = attachEngineInputHandlers({
      st: this.st, player: this.player, audio: this.audio, potionManager: this.potionManager,
      framePacer: this.framePacer, callbacks: this.callbacks,
      getSettings: () => this.settings, getIsPaused: () => this.isPaused, getIsDisposed: () => this.isDisposed,
      getEditor: () => this.editorFacade.editor, getActiveCanvas: () => this.getActiveCanvas(),
      getContainerSize: () => ({ width: Math.max(320, this.container.clientWidth || window.innerWidth), height: Math.max(240, this.container.clientHeight || window.innerHeight) }),
      getIsSoftwareGl: () => this.isSoftwareGl,
      onResizeRenderer: (rw, rh, pr, es) => {
        this.camera.aspect = rw / rh; this.camera.updateProjectionMatrix();
        if (this.renderer) { this.renderer.setSize(rw, rh, false); this.postProcess?.setSize(rw, rh); }
        this.offscreenClient?.sendCommand({ type: 'resize', width: rw, height: rh, pixelRatio: pr, effectScale: es as EffectResolutionScale });
      },
      toggleDebugEditor: () => this.toggleDebugEditor(), toggleFlashlight: () => this.toggleFlashlight(),
      triggerInteract: () => this.triggerInteract(), triggerGrabOrDrop: () => this.triggerGrabOrDrop(),
      triggerStowCarried: () => this.triggerStowCarried(), toggleDoorLock: () => this.toggleDoorLock(),
      toggleEyeVision: () => this.toggleEyeVision(), toggleZoom: () => this.toggleZoom(),
      selectInventorySlot: (idx) => this.selectInventorySlot(idx), cycleInventory: (dir) => this.cycleInventory(dir),
      installFlashlightUpgrade: () => this.installFlashlightUpgrade(), updateCrosshairRaycast: (f) => this.updateCrosshairRaycast(f),
      canStrikeDoctorNow: () => this.canStrikeDoctorNow(), triggerFightBack: () => this.triggerFightBack(),
      addLookDelta: (dx, dy) => { this.rts.pendingLookDeltaX += Math.max(-90, Math.min(90, dx)); this.rts.pendingLookDeltaY += Math.max(-90, Math.min(90, dy)); },
      onResetPerfClock: () => (this.rts.mainPerfLastSampleMs = performance.now()),
      emitNoise: (lvl, r) => this.emitNoise(lvl, r), emitHud: () => this.emitHud(),
    });

    this.playCanvas = this.createPlayCanvas();
    const attached = tryAttachOffscreenEngine(
      this.access, this.playCanvas, w, h, pixelRatio,
      (oldCanvas) => {
        if (this.inputBundle) { oldCanvas.removeEventListener('mousedown', this.inputBundle.onMouseDown); oldCanvas.removeEventListener('contextmenu', this.inputBundle.onContextMenu); }
        if (oldCanvas.parentNode === this.container) this.container.removeChild(oldCanvas);
      },
      (client, bakeMs) => { this.offscreenClient = client; this.isOffscreenActive = true; if (bakeMs > 0) this.workerBakeTimeMs = bakeMs; },
      () => {
        this.offscreenClient = null; this.isOffscreenActive = false; this.playCanvas = this.createPlayCanvas();
        this.worldSim = null; this.initMainRenderer(this.playCanvas, true); this.syncInventoryUI();
      },
    );
    if (!attached) { this.offscreenClient?.dispose(); this.offscreenClient = null; this.isOffscreenActive = false; this.worldSim = null; this.initMainRenderer(this.playCanvas, false); }

    const wctx = buildWorkerSyncCtx(this.access);
    void bakeLutsAsync(wctx); void loadPbrAssetsFromDb(wctx);
    this.resetGame();
    this.framePacer.start((nowMs, dtSeconds) => this.loop(nowMs, dtSeconds));
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
    if (paused) { this.player.resetMovementInputs(); this.st.manualZoom = false; const dom = this.getActiveCanvas(); if (dom && document.pointerLockElement === dom) document.exitPointerLock(); }
    this.framePacer.resetClock();
  }

  public updateSettings(next: GameSettings): void {
    const prev = this.settings; this.settings = { ...next };
    applyEngineSettingsUpdate(this.access, this.framePacer, prev, this.settings);
  }

  public isDebugEditorActive(): boolean { return Boolean(this.editorFacade.editor?.active); }
  public getDebugEditorState(): DebugEditorState | null { return this.editorFacade.getStateSnapshot(); }
  public toggleDebugEditor(force?: boolean): void {
    const wantOpen = force !== undefined ? force : !this.isDebugEditorActive();
    if (wantOpen && this.st.endingMode === 'none' && !this.st.jumpscareActive) this.isPaused = false;
    this.editorFacade.toggleDebugEditor(force);
  }
  public editorSelectObject(id: string | null): void { this.editorFacade.editor?.selectById(id); }
  public editorSelectSubtraction(id: string | null): void { this.editorFacade.selectSubtraction(id); }
  public editorAddSubtraction(): void { this.editorFacade.addSubtraction(); }
  public editorUpdateSubtraction(p: Partial<Omit<SceneSubtractionRecord, 'id'>>): void { this.editorFacade.updateSubtraction(p); }
  public editorSelectArch(id: string | null): void { this.editorFacade.selectArch(id); }
  public editorSelectWallSegment(id: string | null, focus = false): void { this.editorFacade.selectWallSegment(id, focus); }
  public editorConvertWallToArch(id?: string | null): void { this.editorFacade.convertWallToArch(id); }
  public editorAddArchBlock(g: SceneArchGroup): void { this.editorFacade.addArchBlock(g); }
  public editorUpdateArchBlock(p: Partial<Omit<SceneArchBlockRecord, 'id' | 'group'>>): void { this.editorFacade.updateArchBlock(p); }
  public editorBakeCsg(): void { this.editorFacade.editor?.bakeSubtractions(true); }
  public editorSaveAll(): void { this.editorFacade.editor?.saveAllNow(); }
  public editorSetGizmoMode(m: EditorGizmoMode): void { this.editorFacade.setGizmoMode(m); }
  public editorSetSnap(p: Partial<EditorSnapSettings>): void { this.editorFacade.setSnap(p); }
  public editorSetToggles(p: { noclip?: boolean; freezeEnemy?: boolean; brightLight?: boolean; showHelpers?: boolean }): void { this.editorFacade.setToggles(p); }
  public editorUpdateTransform(p: Parameters<EngineEditorFacade['updateTransform']>[0]): void { this.editorFacade.updateTransform(p); }
  public editorUpdateVariant(p: NonNullable<SceneObjectRecord['variant']>): void { this.editorFacade.updateVariant(p); }
  public editorUpdateCollider(p: Partial<SceneObjectRecord['collider']>): void { this.editorFacade.editor?.updateSelectedCollider(p); }
  public editorUpdateTrigger(p: Partial<SceneObjectRecord['trigger']>): void { this.editorFacade.updateTrigger(p); }
  public editorUpdateAiNoiseConfig(p: Partial<AiNoiseConfig>): void { this.editorFacade.updateAiNoiseConfig(p); }
  public editorSnapToFloor(): void { this.editorFacade.editor?.snapSelectedToFloor(); }
  public editorSnapToWall(): void { this.editorFacade.editor?.snapSelectedToWall(); }
  public editorFocusSelected(): void { this.editorFacade.editor?.focusCameraOnSelected(); }
  public editorAddFromTemplate(t: SceneObjectType, id?: string, v?: SceneVariantSpec): void { this.editorFacade.addFromTemplate(t, id, v); }
  public editorDuplicateSelected(): void { this.editorFacade.duplicateSelected(); }
  public editorDeleteSelected(): void { this.editorFacade.deleteSelected(); }
  public editorExportJson(): string { return this.editorFacade.exportJson(); }
  public editorImportJson(raw: string): { ok: boolean; error?: string } { return this.editorFacade.importJson(raw); }
  public editorResetToDefault(): void { this.editorFacade.editor?.resetToDefaultLayout(); }
  public editorUpdateSurfaceMaterial(sk: SurfaceScopeKey, p: Partial<SurfaceMaterialConfig>): void { this.editorFacade.editor?.updateSurfaceMaterial(sk, p); }
  public editorResetSurfaceMaterial(sk: SurfaceScopeKey): void { this.editorFacade.editor?.resetSurfaceMaterial(sk); }
  public editorResetAllSurfaceMaterials(): void { this.editorFacade.editor?.resetAllSurfaceMaterials(); }
  public editorUploadSurfacePbrFile(sk: SurfaceScopeKey, slot: PbrSlotKey, file: File) { return this.editorFacade.uploadSurfacePbrFile(sk, slot, file); }
  public editorGetPbrAssetThumbnails() { return this.editorFacade.getPbrThumbnails(); }

  public setTouchInput(partial: Partial<TouchInputState>): void {
    if (partial.moveX || partial.moveY || partial.sprint || partial.crouch) this.audio.unlockAndStartAmbient(false);
    Object.assign(this.player.touchInput, partial);
  }
  public applyLookDelta(dx: number, dy: number): void {
    if (this.st.wakeUpActive) return;
    const zoomScale = this.st.manualZoom ? Math.max(0.28, 1 / this.st.zoomLevel) : 1;
    this.player.applyLookDelta(dx, dy, this.settings, this.st.eyeVisionActive, zoomScale, this.potionManager.getTurnRateMultiplier());
    this.rts.pendingLookDeltaX += Math.max(-90, Math.min(90, dx)); this.rts.pendingLookDeltaY += Math.max(-90, Math.min(90, dy));
  }
  public toggleZoom(): void { if (this.st.endingMode === 'none' && !this.st.jumpscareActive && !this.st.wakeUpActive) { this.st.manualZoom = !this.st.manualZoom; this.emitHud(); } }
  public setNavTarget(id: string | null): void {
    this.st.activeNavTargetId = id;
    const dest = id ? MAP_DESTINATIONS.find((d) => d.id === id) : null;
    if (dest) { this.pathfinder.prewarmPathAsync(this.player.x, this.player.z, dest.x, dest.z, this.st.basementUnlocked); this.setStatus(`Маршрут проложен: ${dest.name}`, 3.0); }
    else this.setStatus('Маршрут сброшен', 1.8);
    this.emitHud();
  }
  public openMapModal(): void { if (this.st.hasMap && this.st.endingMode === 'none' && !this.st.jumpscareActive && !this.st.wakeUpActive) this.callbacks.onToggleMap?.(); }
  private emitNoise(hudLevel: number, alertRadius: number, x = this.player.x, z = this.player.z, forcePriority = false, noiseLevel = Math.round(hudLevel * 100)): void {
    this.player.addNoiseImpulse(hudLevel); this.doctor.alertToNoise(x, z, alertRadius, this.player.floorY, forcePriority, noiseLevel);
  }
  public toggleFlashlight(): void {
    if (this.st.endingMode !== 'none' || this.st.jumpscareActive || this.st.wakeUpActive) return;
    this.audio.unlockAndStartAmbient(false);
    if (!this.player.flashlightOn && this.player.battery <= 0.5) { this.audio.playFlashlightClick(); this.emitHud(); return; }
    this.player.flashlightOn = !this.player.flashlightOn; this.audio.playFlashlightClick(); this.emitHud();
  }
  public installFlashlightUpgrade(): void {
    if (!this.st.hasFlashlightMod || this.st.endingMode !== 'none' || this.st.jumpscareActive || this.st.wakeUpActive) return;
    this.st.hasFlashlightMod = false; this.player.flashlightUpgraded = true; this.player.battery = 100; this.player.flashlightOn = true; this.st.viewmodelUseTimer = 0.36;
    if (this.st.selectedItemId === 'flashlight_mod') { this.st.selectedItemId = this.buildInventoryList()[0]?.id ?? null; this.st.selectedSlotIndex = 0; }
    this.syncInventoryUI(); this.audio.playPickup('tech'); this.audio.playFlashlightClick();
    this.setStatus('Оптика МК-II установлена на фонарик!', 2.6); this.emitHud();
  }
  public toggleEyeVision(): void {
    if (this.st.endingMode !== 'none' || this.st.jumpscareActive || this.st.wakeUpActive) return;
    if (this.st.eyeVisionActive) { this.st.eyeVisionActive = false; this.st.eyeVisionTimer = 0; this.doctorRig.root.visible = true; this.audio.playEyeVisionToggle(false); this.emitHud(); return; }
    if (this.st.eyeCharges <= 0 || this.doctor.state === 'DEAD_RESPAWN') {
      this.setStatus(this.doctor.state === 'DEAD_RESPAWN' ? 'Врач в отключке.' : 'Дозы «Глаза» закончились!', 2.0); this.emitHud(); return;
    }
    this.st.eyeCharges--; this.st.eyeVisionActive = true; this.st.eyeVisionTimer = 6.5; this.player.resetMovementInputs(); this.audio.playEyeVisionToggle(true); this.emitHud();
  }
  public selectInventoryItem(id: InventoryItemId | null): void {
    if (id !== null) { const idx = this.buildInventoryList().findIndex((s) => s.id === id); if (idx !== -1) this.st.selectedSlotIndex = idx; }
    this.st.selectedItemId = id; this.syncInventoryUI(); this.emitHud();
  }
  public selectInventorySlot(index: number): void {
    const inv = this.buildInventoryList(); const total = Math.max(5, inv.length);
    if (index < 0 || index >= total) return;
    if (index !== this.st.selectedSlotIndex) this.audio.playInventoryScroll();
    this.st.selectedSlotIndex = index; this.st.selectedItemId = inv[index]?.id ?? null; this.syncInventoryUI(); this.emitHud();
  }
  public cycleInventory(dir: 1 | -1): void { const total = Math.max(5, this.buildInventoryList().length); this.selectInventorySlot((this.st.selectedSlotIndex + dir + total) % total); }
  private syncInventoryUI(): void {
    if (this.st.selectedItemId !== null) { const idx = this.buildInventoryList().findIndex((s) => s.id === this.st.selectedItemId); if (idx !== -1) this.st.selectedSlotIndex = idx; }
    this.heldViewmodels.setActive(this.st.selectedItemId);
    this.offscreenClient?.sendCommand({ type: 'activeSlot', itemId: this.st.selectedItemId });
  }
  private handleDrinkPotion(color: PotionColor, sourceLabel?: string): void {
    const res = this.potionManager.drink(color); this.st.potion = this.potionManager.getHudStatus();
    this.audio.playPotionDrink(res.effect, res.isCombo); this.st.viewmodelUseTimer = 0.36;
    this.setStatus(sourceLabel ? `${res.title} (${sourceLabel})` : res.title, 3.6); this.emitHud();
  }

  private canStrikeDoctorNow(): boolean { return canStrikeDoctorNow(buildCombatCtx(this.access)); }
  public triggerFightBack(): void { triggerFightBack(buildCombatCtx(this.access)); }
  public toggleDoorLock(): void { toggleDoorLock(buildInteractionCtx(this.access)); }
  public triggerInteract(): void { triggerInteract(buildInteractionCtx(this.access)); }
  public triggerGrabOrDrop(): void { triggerGrabOrDrop(buildInteractionCtx(this.access)); }
  public triggerStowCarried(): void { triggerStowCarried(buildInteractionCtx(this.access)); }
  private toggleStandardDoor(door: Door3D, item: InteractableItem, byDoctor = false): void { toggleStandardDoor(buildInteractionCtx(this.access), door, item, byDoctor); }
  private updateLockerTransition(dt: number): void { updateLockerTransition(buildInteractionCtx(this.access), dt); }

  public resetGame(): void {
    this.hudCache.reset();
    resetGameWorldState(this.access, this.rts.wakeStartPos, (y) => (this.rts.wakeStartYaw = y), () => {
      this.rts.pendingLookDeltaX = 0; this.rts.pendingLookDeltaY = 0; this.rts.statusTimer = 0; this.framePacer.resetClock();
    });
  }

  private setStatus(msg: string, seconds = 2.8): void { this.st.statusMessage = msg; this.rts.statusTimer = seconds; }
  private buildInventoryList(): InventorySlotItem[] { return buildInventoryList(this.st); }

  private loop = (timestamp: number, pacedDt: number): void => {
    stepMainGameplayFrame(this.access, this.rts, {
      getIsPaused: () => this.isPaused,
      getIsDisposed: () => this.isDisposed,
      toggleEyeVision: () => this.toggleEyeVision(),
      updateLockerTransition: (dt) => this.updateLockerTransition(dt),
      updateCrosshairRaycast: (f) => this.updateCrosshairRaycast(f),
      computeStereoPan: (wx, wz) => this.computeStereoPan(wx, wz),
    }, timestamp, pacedDt);
  };

  private renderFrame(dt: number, danger = 0, doctorPan = 0): void { renderFrameStep(buildRenderLoopHost(this.access), dt, this.rts.timeAccum, danger, doctorPan); }
  private updateCrosshairRaycast(force = false): void { updateCrosshairRaycast(buildInteractionCtx(this.access), force); }
  private computeStereoPan(wx: number, wz: number): number {
    const dx = wx - this.player.x, dz = wz - this.player.z, len = Math.hypot(dx, dz);
    return len < 0.01 ? 0 : Math.max(-1, Math.min(1, (dx / len) * Math.cos(this.player.yaw) - (dz / len) * Math.sin(this.player.yaw)));
  }
  private emitHud(): void {
    buildAndEmitHud({ state: this.st, player: this.player, doctor: this.doctor, layout: this.layout, pathfinder: this.pathfinder, hudCache: this.hudCache, bakeTimeMs: this.worldGeom?.bakeTimeMs ?? this.workerBakeTimeMs, setStatus: (m, s) => this.setStatus(m, s), onHudUpdate: (s) => this.callbacks.onHudUpdate(s) });
  }

  public dispose(): void {
    this.isDisposed = true; this.framePacer.stop(); this.inputBundle?.detach(); PerfMetricsStore.resetSession();
    const dom = this.getActiveCanvas(); if (dom && document.pointerLockElement === dom) document.exitPointerLock();
    if (this.playCanvas) {
      if (this.inputBundle) { this.playCanvas.removeEventListener('mousedown', this.inputBundle.onMouseDown); this.playCanvas.removeEventListener('contextmenu', this.inputBundle.onContextMenu); }
      if (this.playCanvas.parentNode === this.container) this.container.removeChild(this.playCanvas);
      this.playCanvas = null;
    }
    this.physicalGrab.dispose(); this.offscreenClient?.dispose(); this.offscreenClient = null;
    this.workerPool?.dispose(); this.lutTextures?.dispose(); this.lutTextures = null;
    for (const entry of this.pbrTexturesById.values()) { entry.albedo?.dispose(); entry.roughness?.dispose(); entry.metalness?.dispose(); entry.normal?.dispose(); }
    this.pbrTexturesById.clear(); this.disposeMainRenderer(); this.signals.clear(); this.flashlight?.shadow?.map?.dispose();
  }
}
