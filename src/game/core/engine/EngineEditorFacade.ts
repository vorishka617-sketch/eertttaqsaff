import * as THREE from 'three';
import type {
  AiNoiseConfig,
  DebugEditorState,
  EditorGizmoMode,
  EditorSnapSettings,
  PbrSlotKey,
  SceneArchBlockRecord,
  SceneArchGroup,
  SceneObjectRecord,
  SceneObjectType,
  SceneSubtractionRecord,
  SceneVariantSpec,
  SurfaceMaterialConfig,
  SurfaceScopeKey,
} from '../../../types/editor';
import type { GameSettings, InteractableItem } from '../../../types/game';
import type { AudioEngine } from '../../audio/AudioEngine';
import { DebugSceneEditor } from '../../editor/DebugSceneEditor';
import { parseAndValidateSceneLayoutJson, serializeSceneLayoutJson } from '../../editor/SceneLayoutStore';
import type { DoctorAI } from '../../entities/DoctorAI';
import type { DoctorRig3D } from '../../entities/DoctorModel3D';
import type { PlayerController } from '../../entities/PlayerController';
import type { FlashlightFogUniforms } from '../../FogMaterials';
import { configureRendererAndFlashlightShadows } from '../../lighting/LightingAndCullingManager';
import { CollisionSystem } from '../../map/CollisionSystem';
import { EYE_HEIGHT, getFloorHeightAt, HospitalLayout, WORLD_DEPTH, WORLD_WIDTH } from '../../map/HospitalLayout';
import type { Pathfinder } from '../../map/Pathfinder';
import type { OffscreenRenderClient } from '../../render/OffscreenRenderClient';
import { buildHeadlessWorldSim, type HeadlessWorldSim } from '../../world/HeadlessWorldSim';
import type { HospitalGeometryResult } from '../../world/HospitalGeometryBuilder';
import { validateAndImportPbrFile, type StoredPbrAssetRecord } from '../../world/PbrTextureAssetStore';
import type { SceneCuller } from '../../world/SceneCuller';
import type { CreakingFloorManager } from '../CreakingFloorManager';
import { PerfMetricsStore } from '../PerfMetricsStore';
import { buildHeadlessRigStubs, collectWorldInteractableStates, type EngineCallbacks, type EngineCombinedState } from './EngineTypes';
import { ensureMainThreadTextureSlot, schedulePvsBake, syncSurfaceMaterialsToMainWorld, syncSurfaceMaterialsToWorker, syncWorkerDiscreteState, type WorkerSyncContext } from './EngineWorkerSync';

export interface EditorFacadeHost {
  st: EngineCombinedState;
  layout: HospitalLayout;
  collision: CollisionSystem;
  pathfinder: Pathfinder;
  player: PlayerController;
  doctor: DoctorAI;
  audio: AudioEngine;
  culler: SceneCuller;
  creakingFloors: CreakingFloorManager;
  interactables: InteractableItem[];
  interactableById: Map<string, InteractableItem>;
  pbrAssetsById: Map<string, StoredPbrAssetRecord>;
  tempCollisionOut: { x: number; z: number };
  lightCullState: { blackedOut: boolean; needsSync: boolean };
  callbacks: EngineCallbacks;
  getSettings: () => GameSettings;
  getContainer: () => HTMLElement;
  getPlayCanvas: () => HTMLCanvasElement | null;
  getActiveCanvas: () => HTMLCanvasElement | null;
  getCamera: () => THREE.PerspectiveCamera;
  getFlashlight: () => THREE.SpotLight;
  getPlayerBounceLight: () => THREE.PointLight;
  getScene: () => THREE.Scene | null;
  getRenderer: () => THREE.WebGLRenderer | null;
  getWorldGeom: () => HospitalGeometryResult | null;
  getAmbientLight: () => THREE.AmbientLight | null;
  getHemiLight: () => THREE.HemisphereLight | null;
  getFogUniforms: () => FlashlightFogUniforms;
  getDoctorRig: () => DoctorRig3D;
  getIsOffscreenActive: () => boolean;
  getIsSoftwareGl: () => boolean;
  getOffscreenClient: () => OffscreenRenderClient | null;
  getWorkerSyncCtx: () => WorkerSyncContext;
  createPlayCanvas: () => HTMLCanvasElement;
  initMainThreadRenderer: (canvas: HTMLCanvasElement, syncLiveStates: boolean) => void;
  disposeMainThreadRenderer: () => void;
  setHeadlessRigs: (doctorRig: DoctorRig3D, heldViewmodels: ReturnType<typeof buildHeadlessRigStubs>['heldViewmodels']) => void;
  setWorldSim: (sim: HeadlessWorldSim | null) => void;
  onHeadlessAnimUpdate: (speed: number, state: string, enraged: boolean) => void;
  resetGame: () => void;
  emitHud: () => void;
}

export class EngineEditorFacade {
  public editor: DebugSceneEditor | null = null;
  public editorBrightApplied = false;
  public lastSwEditorRenderEndMs = 0;

  constructor(private readonly host: EditorFacadeHost) {}

  public ensureEditor(): DebugSceneEditor {
    if (!this.editor) {
      const scene = this.host.getScene();
      const renderer = this.host.getRenderer();
      const worldGeom = this.host.getWorldGeom();
      if (!scene || !renderer || !worldGeom) {
        throw new Error('Main-thread WebGL renderer must be initialized for DebugSceneEditor');
      }
      this.editor = new DebugSceneEditor({
        scene,
        camera: this.host.getCamera(),
        renderer,
        layout: this.host.layout,
        pathfinder: this.host.pathfinder,
        worldGeom,
        interactables: this.host.interactables,
        interactableById: this.host.interactableById,
        getSettings: () => this.host.getSettings(),
        onSyncEngineAfterLayoutImport: () => this.host.resetGame(),
        onAiNoiseConfigChange: (cfg) => this.syncAiAndCreakFromLayout(cfg),
        onSurfaceMaterialsChange: (configs) => {
          const wctx = this.host.getWorkerSyncCtx();
          syncSurfaceMaterialsToMainWorld(wctx, configs);
          if (!this.editor?.active) syncSurfaceMaterialsToWorker(wctx, configs);
        },
        onEditorStateChange: (state) => this.host.callbacks.onEditorStateChange?.(state),
      });
    }
    return this.editor;
  }

  public syncAiAndCreakFromLayout(cfg?: AiNoiseConfig): void {
    this.host.doctor.noiseConfig = {
      ...(this.host.doctor.noiseConfig),
      ...(cfg ?? this.host.layout.sceneLayout.aiNoiseConfig ?? {}),
    };
    this.host.creakingFloors.syncFromLayout(this.host.layout.sceneLayout.objects);
  }

  public applyEditorLighting(): void {
    const ambientLight = this.host.getAmbientLight();
    const hemiLight = this.host.getHemiLight();
    const scene = this.host.getScene();
    const worldGeom = this.host.getWorldGeom();
    if (!ambientLight || !hemiLight || !scene || !worldGeom) return;
    ambientLight.color.setHex(0xd6e6df);
    ambientLight.intensity = 1.85;
    hemiLight.color.setHex(0xeaf5f0);
    hemiLight.groundColor.setHex(0x4a5568);
    hemiLight.intensity = 1.45;
    scene.background = new THREE.Color(0x162220);
    if (scene.fog instanceof THREE.FogExp2) scene.fog.density = 0.003;
    const flashlight = this.host.getFlashlight();
    const bounceLight = this.host.getPlayerBounceLight();
    flashlight.intensity = 0;
    flashlight.castShadow = false;
    const renderer = this.host.getRenderer();
    if (renderer) renderer.shadowMap.autoUpdate = false;
    bounceLight.intensity = 0;
    this.host.getFogUniforms().uFlashDirPower.value.w = 0;

    for (let i = 0; i < worldGeom.ceilingLampVisuals.length; i++) {
      worldGeom.ceilingLampVisuals[i].bulbMat.emissiveIntensity = 1.6;
    }
    for (let i = 0; i < worldGeom.pooledLights.length; i++) {
      worldGeom.pooledLights[i].intensity = 0;
      worldGeom.pooledLights[i].visible = false;
    }
    if (worldGeom.shadowRig) {
      for (const s of worldGeom.shadowRig.shadowSpots) {
        s.intensity = 0;
        s.castShadow = false;
        s.visible = false;
      }
      for (const p of worldGeom.shadowRig.fillPoints) {
        p.intensity = 0;
        p.visible = false;
      }
    }
    this.editorBrightApplied = true;
  }

  public restoreGameplayLighting(): void {
    const ambientLight = this.host.getAmbientLight();
    const hemiLight = this.host.getHemiLight();
    const scene = this.host.getScene();
    const renderer = this.host.getRenderer();
    if (!ambientLight || !hemiLight || !scene) return;
    const s = this.host.getSettings();
    const isNightmare = s.difficulty === 'nightmare';
    scene.background = new THREE.Color(isNightmare ? 0x090405 : 0x050908);
    ambientLight.color.setHex(isNightmare ? 0x3d2228 : 0x2a3b35);
    ambientLight.intensity = isNightmare ? 0.17 : 0.21;
    hemiLight.color.setHex(isNightmare ? 0x5c3038 : 0x456056);
    hemiLight.groundColor.setHex(0x101514);
    hemiLight.intensity = isNightmare ? 0.24 : 0.29;
    if (scene.fog instanceof THREE.FogExp2) scene.fog.density = s.fogDensity;
    const flashlight = this.host.getFlashlight();
    if (renderer && flashlight) {
      const highQuality = s.shaderQuality === 'high';
      renderer.shadowMap.autoUpdate = highQuality;
      configureRendererAndFlashlightShadows(renderer, flashlight, highQuality);
    }
    this.host.lightCullState.needsSync = true;
    this.editorBrightApplied = false;
  }

  public toggleDebugEditor(force?: boolean): void {
    const { st, player } = this.host;
    if (st.endingMode !== 'none' || st.jumpscareActive) return;
    const currentlyActive = Boolean(this.editor?.active);
    const nextActive = force !== undefined ? force : !currentlyActive;
    if (nextActive === currentlyActive) return;

    const client = this.host.getOffscreenClient();
    if (nextActive) {
      const activeDom = this.host.getActiveCanvas();
      if (activeDom && document.pointerLockElement === activeDom) document.exitPointerLock();
      player.resetMovementInputs();
      st.wakeUpActive = false;
      st.wakeUpTimer = 0;
      st.wakeUpBlink = 0;
      st.wakeUpBlurPx = 0;
      st.manualZoom = false;
      st.lockerTransition = null;
      if (st.eyeVisionActive) {
        st.eyeVisionActive = false;
        st.eyeVisionTimer = 0;
        this.host.getDoctorRig().root.visible = true;
      }
      this.host.audio.silenceGameplayLoops(0.05);

      if (this.host.getIsOffscreenActive() && client) {
        client.sendCommand({ type: 'setActive', active: false });
        const playCanvas = this.host.getPlayCanvas();
        if (playCanvas) playCanvas.style.display = 'none';
        const editorCanvas = this.host.createPlayCanvas();
        this.host.initMainThreadRenderer(editorCanvas, true);
      }

      const ed = this.ensureEditor();
      this.lastSwEditorRenderEndMs = 0;
      ed.setActive(true, player.yaw, player.pitch);
      if (ed.brightLight) this.applyEditorLighting();
      return;
    }

    if (!this.editor) return;
    const wasNoclip = this.editor.noclip;
    player.resetMovementInputs();
    this.editor.setActive(false, player.yaw, player.pitch);
    this.restoreGameplayLighting();

    if (wasNoclip && !player.isHiding) {
      this.snapPlayerOutOfNoclip();
    }

    if (this.host.getIsOffscreenActive() && client) {
      const s = this.host.getSettings();
      const container = this.host.getContainer();
      const w = Math.max(320, container.clientWidth || window.innerWidth);
      const h = Math.max(240, container.clientHeight || window.innerHeight);
      const isHigh = s.shaderQuality === 'high';
      const pixelRatio = Math.min(window.devicePixelRatio || 1, this.host.getIsSoftwareGl() ? 1.0 : isHigh ? 1.15 : 1.0);
      const exitRec = this.host.layout.sceneLayout.objects.find((o) => o.type === 'exit');
      const initialPlanks = Math.max(0, Math.min(3, exitRec?.variant?.planksCount ?? 3));

      this.host.disposeMainThreadRenderer();
      const stubs = buildHeadlessRigStubs((sp, state, enr) => this.host.onHeadlessAnimUpdate(sp, state, enr));
      this.host.setHeadlessRigs(stubs.doctorRig, stubs.heldViewmodels);
      this.host.setWorldSim(buildHeadlessWorldSim(this.host.layout, this.host.interactables, s.difficulty));
      const playCanvas = this.host.getPlayCanvas();
      if (playCanvas) playCanvas.style.display = 'block';

      client.sendCommand({
        type: 'rebuildLayout',
        sceneLayoutData: this.host.layout.sceneLayout,
        states: collectWorldInteractableStates(this.host.interactables),
        initialPlanks,
        difficulty: s.difficulty,
        fogDensity: s.fogDensity,
      });
      const wctx = this.host.getWorkerSyncCtx();
      wctx.sentWorkerPbrKeys.clear();
      syncSurfaceMaterialsToWorker(wctx);
      syncWorkerDiscreteState(wctx);
      client.sendCommand({ type: 'resize', width: w, height: h, pixelRatio, effectScale: s.effectScale });
      client.sendCommand({ type: 'setActive', active: true });
      PerfMetricsStore.update({ rendererMode: 'offscreen' });
    } else {
      const dr = this.host.getDoctorRig();
      dr.root.position.set(this.host.doctor.x, this.host.doctor.y, this.host.doctor.z);
      dr.root.rotation.set(0, this.host.doctor.yaw, 0);
      const wg = this.host.getWorldGeom();
      if (wg) {
        schedulePvsBake(this.host.getWorkerSyncCtx(), this.host.culler.buildPvsInputs(this.host.layout, wg));
      }
    }

    this.syncAiAndCreakFromLayout();
    st.hudEmitAccum = 0;
    this.host.emitHud();
  }

  public snapPlayerOutOfNoclip(): void {
    const { player, collision } = this.host;
    const camera = this.host.getCamera();
    if (!this.editor) return;
    const clampedX = Math.max(1.2, Math.min(WORLD_WIDTH - 1.2, camera.position.x));
    const clampedZ = Math.max(1.2, Math.min(WORLD_DEPTH - 1.2, camera.position.z));
    const resolved = collision.resolveCircleCollision(clampedX, clampedZ, 0.34, { ignoreClosedDoors: false }, this.host.tempCollisionOut);
    player.x = resolved.x;
    player.z = resolved.z;
    player.floorY = getFloorHeightAt(player.x, player.z);
    player.y = player.floorY + EYE_HEIGHT;
    player.yaw = this.editor.cameraYaw;
    player.pitch = Math.max(-1.28, Math.min(1.28, this.editor.cameraPitch));
    camera.position.set(player.x, player.y, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');
  }

  public setToggles(partial: { noclip?: boolean; freezeEnemy?: boolean; brightLight?: boolean; showHelpers?: boolean }): void {
    if (!this.editor) return;
    const prevNoclip = this.editor.noclip;
    if (partial.noclip !== undefined && partial.noclip !== prevNoclip) {
      this.host.player.resetMovementInputs();
      this.editor.clearInputState();
    }
    this.editor.setToggles(partial);
    if (prevNoclip && !this.editor.noclip && !this.host.player.isHiding) this.snapPlayerOutOfNoclip();
    if (partial.brightLight === false && this.editorBrightApplied) this.restoreGameplayLighting();
    else if (partial.brightLight === true) this.applyEditorLighting();
  }

  public async uploadSurfacePbrFile(scopeKey: SurfaceScopeKey, slot: PbrSlotKey, file: File) {
    const res = await validateAndImportPbrFile(file);
    if (!res.ok) return { ok: false as const, error: res.error };
    const rec = res.record;
    this.host.pbrAssetsById.set(rec.assetId, rec);
    const renderer = this.host.getRenderer();
    const aniso = renderer ? renderer.capabilities.getMaxAnisotropy() : 4;
    ensureMainThreadTextureSlot(this.host.getWorkerSyncCtx(), rec.assetId, slot, aniso);

    const fieldMap: Record<PbrSlotKey, keyof SurfaceMaterialConfig> = {
      albedo: 'albedoAssetId',
      roughness: 'roughnessAssetId',
      metalness: 'metalnessAssetId',
      normal: 'normalAssetId',
    };
    this.editor?.updateSurfaceMaterial(scopeKey, { [fieldMap[slot]]: rec.assetId } as Partial<SurfaceMaterialConfig>);
    return {
      ok: true as const,
      assetId: rec.assetId,
      name: rec.name,
      width: rec.width,
      height: rec.height,
      thumbnailDataUrl: rec.thumbnailDataUrl,
    };
  }

  public getPbrThumbnails(): Record<string, { name: string; width: number; height: number; thumbnailDataUrl: string }> {
    const out: Record<string, { name: string; width: number; height: number; thumbnailDataUrl: string }> = {};
    for (const [id, rec] of this.host.pbrAssetsById) {
      out[id] = { name: rec.name, width: rec.width, height: rec.height, thumbnailDataUrl: rec.thumbnailDataUrl };
    }
    return out;
  }

  public exportJson(): string {
    if (this.editor?.csgDirty) this.editor.bakeSubtractions(false);
    return serializeSceneLayoutJson(this.host.layout.sceneLayout);
  }

  public importJson(raw: string): { ok: boolean; error?: string } {
    const parsed = parseAndValidateSceneLayoutJson(raw);
    if (!parsed.ok) return { ok: false, error: parsed.error };
    this.ensureEditor().applyLayoutData(parsed.data, 'imported', true);
    return { ok: true };
  }

  public getStateSnapshot(): DebugEditorState | null {
    return this.editor ? this.editor.getStateSnapshot() : null;
  }
  public updateTransform(p: Parameters<DebugSceneEditor['updateSelectedTransform']>[0]) { this.editor?.updateSelectedTransform(p); }
  public updateVariant(p: NonNullable<SceneObjectRecord['variant']>) {
    this.editor?.updateSelectedVariant(p);
    this.host.creakingFloors.syncFromLayout(this.host.layout.sceneLayout.objects);
  }
  public updateTrigger(p: Partial<SceneObjectRecord['trigger']>) {
    this.editor?.updateSelectedTrigger(p);
    this.host.creakingFloors.syncFromLayout(this.host.layout.sceneLayout.objects);
  }
  public addFromTemplate(t: SceneObjectType, id?: string, v?: SceneVariantSpec) {
    this.editor?.addFromTemplate(t, id, v);
    this.host.creakingFloors.syncFromLayout(this.host.layout.sceneLayout.objects);
  }
  public duplicateSelected() {
    this.editor?.duplicateSelected();
    this.host.creakingFloors.syncFromLayout(this.host.layout.sceneLayout.objects);
  }
  public deleteSelected() {
    this.editor?.deleteSelected();
    this.host.creakingFloors.syncFromLayout(this.host.layout.sceneLayout.objects);
  }
  public setGizmoMode(m: EditorGizmoMode) { this.editor?.setGizmoMode(m); }
  public setSnap(p: Partial<EditorSnapSettings>) { this.editor?.setSnapSettings(p); }
  public updateAiNoiseConfig(p: Partial<AiNoiseConfig>) { this.editor?.updateAiNoiseConfig(p); }
  public selectSubtraction(id: string | null) { this.editor?.selectSubtractionById(id); }
  public addSubtraction() { this.editor?.addSubtraction(); }
  public updateSubtraction(p: Partial<Omit<SceneSubtractionRecord, 'id'>>) { this.editor?.updateSelectedSubtraction(p); }
  public selectArch(id: string | null) { this.editor?.selectArchById(id); }
  public selectWallSegment(id: string | null, focus = false) { this.editor?.selectWallSegmentById(id, focus); }
  public convertWallToArch(id?: string | null) { this.editor?.convertWallSegmentToArchBlock(id); }
  public addArchBlock(g: SceneArchBlockRecord['group']) { this.editor?.addArchBlock(g); }
  public updateArchBlock(p: Partial<Omit<SceneArchBlockRecord, 'id' | 'group'>>) { this.editor?.updateSelectedArch(p); }
}
