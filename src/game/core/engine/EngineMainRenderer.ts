import * as THREE from 'three';
import type { GameSettings, InteractableItem } from '../../../types/game';
import type { DoctorAI } from '../../entities/DoctorAI';
import { createDoctorModel3D, type DoctorRig3D } from '../../entities/DoctorModel3D';
import { buildHeldViewmodels, type HeldViewmodels } from '../../entities/HeldViewmodels';
import { createFlashlightFogUniforms, type FlashlightFogUniforms } from '../../FogMaterials';
import { createHorrorPostProcess, type HorrorPostProcessPipeline } from '../../HorrorPostProcess';
import { configureRendererAndFlashlightShadows } from '../../lighting/LightingAndCullingManager';
import type { HospitalLayout } from '../../map/HospitalLayout';
import type { PhysicalGrabSystem } from '../../physics/PhysicalGrabSystem';
import type { ShaderLutTextures } from '../../workers/ComputeWorkerPool';
import {
  buildHospitalGeometry,
  type HospitalGeometryResult,
} from '../../world/HospitalGeometryBuilder';
import { applyDoorPadlockPose } from '../../world/InteractablesGeometryBuilder';
import type { HospitalTextureSet } from '../../world/ProceduralTextures';
import { applyCabinetOpenPose } from '../../world/PropsAndFurnitureBuilder';
import type { SceneCuller } from '../../world/SceneCuller';
import { TextureManager } from '../../world/TextureManager';
import type { HeadlessWorldSim } from '../../world/HeadlessWorldSim';
import { PerfMetricsStore } from '../PerfMetricsStore';
import type { EngineCombinedState } from './EngineTypes';
import {
  schedulePvsBake,
  syncSurfaceMaterialsToMainWorld,
  type WorkerSyncContext,
} from './EngineWorkerSync';

export interface MainRendererContext {
  container: HTMLElement;
  settings: GameSettings;
  layout: HospitalLayout;
  camera: THREE.PerspectiveCamera;
  flashlight: THREE.SpotLight;
  playerBounceLight: THREE.PointLight;
  doctor: DoctorAI;
  physicalGrab: PhysicalGrabSystem;
  interactables: InteractableItem[];
  culler: SceneCuller;
  st: EngineCombinedState;
  getLutTextures: () => ShaderLutTextures | null;
  getWorldSim: () => HeadlessWorldSim | null;
  getPlayCanvas: () => HTMLCanvasElement | null;
  getWorkerSyncCtx: () => WorkerSyncContext;
  onMouseDown: (e: MouseEvent) => void;
  onContextMenu: (e: MouseEvent) => void;
  onMainContextLost: (e: Event) => void;
  onMainContextRestored: () => void;
}

export interface MainRendererOutput {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  postProcess: HorrorPostProcessPipeline;
  ambientLight: THREE.AmbientLight;
  hemiLight: THREE.HemisphereLight;
  fogUniforms: FlashlightFogUniforms;
  textures: HospitalTextureSet;
  worldGeom: HospitalGeometryResult;
  doctorRig: DoctorRig3D;
  heldViewmodels: HeldViewmodels;
  isSoftwareGl: boolean;
}

export function applyMainPerformanceMode(params: {
  doctorRig?: DoctorRig3D;
  heldViewmodels?: HeldViewmodels;
  playerBounceLight?: THREE.PointLight;
  renderer: THREE.WebGLRenderer | null;
  flashlight?: THREE.SpotLight;
  fogUniforms?: FlashlightFogUniforms;
  isPerf: boolean;
}): void {
  params.doctorRig?.setPerformanceMode(params.isPerf);
  params.heldViewmodels?.setPerformanceMode(params.isPerf);
  if (params.playerBounceLight) {
    params.playerBounceLight.visible = !params.isPerf;
  }
  if (params.renderer && params.flashlight) {
    configureRendererAndFlashlightShadows(params.renderer, params.flashlight, !params.isPerf);
  }
  if (params.fogUniforms) {
    params.fogUniforms.uQualityLevel.value = params.isPerf ? 0 : 1;
  }
}

export function initMainThreadRenderer(
  ctx: MainRendererContext,
  targetCanvas: HTMLCanvasElement,
  syncLiveStates: boolean,
): MainRendererOutput {
  const width = Math.max(320, ctx.container.clientWidth || window.innerWidth);
  const height = Math.max(240, ctx.container.clientHeight || window.innerHeight);
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const isNightmare = ctx.settings.difficulty === 'nightmare';
  const isHighShader = ctx.settings.shaderQuality === 'high';

  const renderer = new THREE.WebGLRenderer({
    canvas: targetCanvas,
    antialias: !isMobile && isHighShader,
    powerPreference: 'high-performance',
    stencil: false,
  });

  const glCtx = renderer.getContext();
  const dbg = glCtx?.getExtension('WEBGL_debug_renderer_info');
  const gpuStr = dbg ? String(glCtx.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
  const isSoftwareGl = /SwiftShader|llvmpipe|Software Rasterizer/i.test(gpuStr);

  renderer.setPixelRatio(
    Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 0.65 : isHighShader ? 1.15 : 1.0),
  );
  renderer.setSize(width, height, false);
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(isNightmare ? 0x090405 : 0x050908);
  scene.fog = new THREE.FogExp2(isNightmare ? 0x100508 : 0x070d0c, ctx.settings.fogDensity);
  ctx.physicalGrab.setScene(scene);

  ctx.camera.aspect = width / height;
  ctx.camera.updateProjectionMatrix();
  scene.add(ctx.camera);

  const ambientLight = new THREE.AmbientLight(
    isNightmare ? 0x3d2228 : 0x2a3b35,
    isNightmare ? 0.17 : 0.21,
  );
  const hemiLight = new THREE.HemisphereLight(
    isNightmare ? 0x5c3038 : 0x456056,
    0x101514,
    isNightmare ? 0.24 : 0.29,
  );
  scene.add(ambientLight, hemiLight);

  configureRendererAndFlashlightShadows(renderer, ctx.flashlight, isHighShader);
  scene.add(ctx.flashlight);
  scene.add(ctx.flashlight.target);
  scene.add(ctx.playerBounceLight);

  const fogUniforms = createFlashlightFogUniforms();
  const luts = ctx.getLutTextures();
  if (luts) {
    fogUniforms.uMistTex.value = luts.volumetricMistTex;
    fogUniforms.uHasMistTex.value = 1;
  }

  targetCanvas.addEventListener('webglcontextlost', ctx.onMainContextLost);
  targetCanvas.addEventListener('webglcontextrestored', ctx.onMainContextRestored);

  const textures = TextureManager.getHospitalTextures(
    renderer.capabilities.getMaxAnisotropy(),
    ctx.settings.difficulty,
  );

  const worldGeom = buildHospitalGeometry(
    ctx.layout,
    textures,
    ctx.interactables,
    fogUniforms,
    ctx.settings.difficulty,
  );
  scene.add(worldGeom.root);

  const doctorRig = createDoctorModel3D(ctx.settings.difficulty, textures, fogUniforms);
  doctorRig.root.position.set(ctx.doctor.x, ctx.doctor.y, ctx.doctor.z);
  doctorRig.root.rotation.set(0, ctx.doctor.yaw, 0);
  scene.add(doctorRig.root);

  for (let i = ctx.camera.children.length - 1; i >= 0; i--) {
    const ch = ctx.camera.children[i];
    if (ch.userData?.isHeldViewmodelRoot) ctx.camera.remove(ch);
  }
  const heldViewmodels = buildHeldViewmodels();
  heldViewmodels.root.userData.isHeldViewmodelRoot = true;
  heldViewmodels.setActive(ctx.st.selectedItemId);
  ctx.camera.add(heldViewmodels.root);

  const postProcess = createHorrorPostProcess(renderer, scene, ctx.camera, isSoftwareGl);
  postProcess.setEffectScale(ctx.settings.effectScale);
  if (luts) {
    postProcess.setLutTextures(luts.blueNoiseTex, luts.volumetricMistTex);
  }

  if (syncLiveStates) {
    syncLiveStatesToMainWorld(ctx, worldGeom);
  }

  applyMainPerformanceMode({
    doctorRig,
    heldViewmodels,
    playerBounceLight: ctx.playerBounceLight,
    renderer,
    flashlight: ctx.flashlight,
    fogUniforms,
    isPerf: !isHighShader,
  });

  const workerSync = ctx.getWorkerSyncCtx();
  syncSurfaceMaterialsToMainWorld(workerSync);
  const pvsInputs = ctx.culler.buildPvsInputs(ctx.layout, worldGeom);
  schedulePvsBake(workerSync, pvsInputs);

  PerfMetricsStore.update({
    mapLoadMs: worldGeom.bakeTimeMs,
    rendererMode: 'main',
    effectScale: ctx.settings.effectScale,
    prewarmed: false,
    contextLost: false,
  });

  return {
    renderer,
    scene,
    postProcess,
    ambientLight,
    hemiLight,
    fogUniforms,
    textures,
    worldGeom,
    doctorRig,
    heldViewmodels,
    isSoftwareGl,
  };
}

function syncLiveStatesToMainWorld(
  ctx: MainRendererContext,
  worldGeom: HospitalGeometryResult,
): void {
  const worldSim = ctx.getWorldSim();
  const { st, interactables } = ctx;
  for (const it of interactables) {
    const mesh = worldGeom.interactableMeshes.get(it.id);
    if (mesh) {
      if (it.type === 'basement_key') {
        mesh.visible = st.basementKeyDropped && !it.collected;
      } else if (it.type !== 'cabinet' && it.type !== 'door' && it.type !== 'basement_door') {
        mesh.visible = !it.collected;
      }
      mesh.position.set(it.x, it.y ?? 0, it.z);
    }
    if (it.type === 'cabinet') {
      const cab = worldGeom.cabinets.get(it.id);
      if (cab) {
        cab.setLootType(it.lootType);
        cab.targetOpen = it.isOpen ? 1 : 0;
        cab.currentOpen = cab.targetOpen;
        applyCabinetOpenPose(cab);
        if (cab.lootMesh) cab.lootMesh.visible = !it.collected;
      }
    } else if (it.type === 'electrical_panel') {
      const ep = worldGeom.electricalPanels.get(it.id);
      const simEp = worldSim?.electricalPanels.get(it.id);
      if (ep) {
        ep.targetOpen = it.isOpen ? 1 : 0;
        ep.currentOpen = ep.targetOpen;
        ep.coverPivot.rotation.y = -ep.currentOpen * 1.85;
        ep.isCut = Boolean(it.collected || simEp?.isCut);
        for (const sc of ep.screws) sc.visible = !it.isOpen;
        ep.cutWireMesh.visible = !ep.isCut;
        for (const stub of ep.cutWireBrokenMeshes) stub.visible = ep.isCut;
        ep.ledMat.color.setHex(ep.isCut ? 0x22c55e : 0xef4444);
        ep.ledMat.emissive.setHex(ep.isCut ? 0x16a34a : 0xdc2626);
      }
    } else if (it.type === 'chained_barrier') {
      const cb = worldGeom.chainedBarriers.get(it.id);
      const simCb = worldSim?.chainedBarriers.get(it.id);
      if (cb) {
        const unlocked = Boolean(it.isOpen || simCb?.isUnlocked);
        cb.isUnlocked = unlocked;
        cb.targetAngle = unlocked ? Math.PI * 0.52 : 0;
        cb.currentAngle = cb.targetAngle;
        cb.gatePivot.rotation.y = cb.currentAngle;
        cb.chainGroup.visible = !unlocked;
        cb.padlockGroup.visible = !unlocked;
      }
    } else if (it.type === 'nailed_crate') {
      const nc = worldGeom.nailedCrates.get(it.id);
      const simNc = worldSim?.nailedCrates.get(it.id);
      if (nc) {
        const broken = Boolean(it.isOpen || simNc?.isBroken);
        nc.isBroken = broken;
        nc.plankGroup.visible = !broken;
        nc.lootHolder.visible = broken && !it.collected;
      }
    } else if (it.type === 'vent_grate') {
      const vg = worldGeom.ventGrates.get(it.id);
      const simVg = worldSim?.ventGrates.get(it.id);
      if (vg) {
        const opened = Boolean(it.isOpen || simVg?.isOpen);
        vg.isOpen = opened;
        vg.targetAngle = opened ? Math.PI * 0.62 : 0;
        vg.currentAngle = vg.targetAngle;
        vg.gratePivot.rotation.y = vg.currentAngle;
        for (const sc of vg.screwMeshes) sc.visible = !opened;
      }
    }
  }
  for (const d of worldGeom.doors.values()) {
    const simDoor = worldSim?.doors.get(d.id);
    if (simDoor) {
      d.isOpen = simDoor.isOpen;
      d.isLocked = simDoor.isLocked;
      d.lockTimer = simDoor.lockTimer;
      d.breachProgress = simDoor.breachProgress;
      d.targetAngle = simDoor.targetAngle;
      d.currentAngle = simDoor.targetAngle;
      d.doorPivot.rotation.y = d.currentAngle;
      d.lockProgress = d.isLocked ? 1 : 0;
      d.padlockSwingVel = 0;
      applyDoorPadlockPose(d, 1, 0);
      d.lockLedMat.color.setHex(d.isLocked ? (d.isBasementEntry ? 0xf59e0b : 0xef4444) : 0x22c55e);
      d.lockLedMat.emissive.setHex(d.isLocked ? (d.isBasementEntry ? 0xd97706 : 0x991b1b) : 0x16a34a);
    }
  }
  if (worldGeom.morgueGlass) {
    worldGeom.morgueGlass.glassPane.visible = !st.morgueGlassBroken;
    worldGeom.morgueGlass.safeKeyInside.visible = !st.morgueGlassBroken;
    worldGeom.morgueGlass.brokenShards.visible = st.morgueGlassBroken;
  }
  if (worldGeom.safeBox) {
    worldGeom.safeBox.targetAngle = st.safeOpened ? -Math.PI * 0.58 : 0;
    worldGeom.safeBox.currentAngle = worldGeom.safeBox.targetAngle;
    worldGeom.safeBox.doorPivot.rotation.y = worldGeom.safeBox.currentAngle;
    worldGeom.safeBox.masterKeyVisual.visible = !st.safeOpened;
  }
  if (worldGeom.generator) {
    worldGeom.generator.dieselVisual.visible = st.dieselInstalled;
    worldGeom.generator.batteryVisual.visible = st.genBatteryInstalled;
    worldGeom.generator.powerLedMat.color.setHex(st.powerCut ? 0x22c55e : 0xef4444);
    worldGeom.generator.powerLedMat.emissive.setHex(st.powerCut ? 0x16a34a : 0xef4444);
    worldGeom.generator.lightsLedMat.color.setHex(st.hospitalLightsOn ? 0x4ade80 : 0xef4444);
    worldGeom.generator.lightsLedMat.emissive.setHex(st.hospitalLightsOn ? 0x22c55e : 0x991b1b);
  }
  const exitElectrified = !(st.powerCut && st.electricalPanelBypassed);
  if (worldGeom.mainDoorElectricGroup) {
    worldGeom.mainDoorElectricGroup.visible = exitElectrified;
  }
  if (worldGeom.exitIndicatorMat) {
    worldGeom.exitIndicatorMat.color.setHex(exitElectrified ? 0x38bdf8 : 0x22c55e);
    worldGeom.exitIndicatorMat.emissive.setHex(exitElectrified ? 0x38bdf8 : 0x22c55e);
  }
  worldGeom.mainDoorPlanks.forEach((p, idx) => {
    p.visible = idx < st.planksRemaining;
  });
}

export function disposeMainThreadRendererState(params: {
  container: HTMLElement;
  playCanvas: HTMLCanvasElement | null;
  renderer: THREE.WebGLRenderer | null;
  scene: THREE.Scene | null;
  postProcess: HorrorPostProcessPipeline | null;
  worldGeom: HospitalGeometryResult | null;
  textures: HospitalTextureSet | null;
  doctorRig?: DoctorRig3D;
  heldViewmodels?: HeldViewmodels;
  physicalGrab: PhysicalGrabSystem;
  onMouseDown: (e: MouseEvent) => void;
  onContextMenu: (e: MouseEvent) => void;
  onMainContextLost: (e: Event) => void;
  onMainContextRestored: () => void;
}): void {
  params.physicalGrab.setScene(null);
  params.postProcess?.dispose();
  params.worldGeom?.dispose();
  params.textures?.dispose();
  params.doctorRig?.dispose();
  params.heldViewmodels?.root.parent?.remove(params.heldViewmodels.root);
  params.heldViewmodels?.dispose();
  params.scene?.clear();
  if (params.renderer) {
    const dom = params.renderer.domElement;
    dom.removeEventListener('mousedown', params.onMouseDown);
    dom.removeEventListener('contextmenu', params.onContextMenu);
    dom.removeEventListener('webglcontextlost', params.onMainContextLost);
    dom.removeEventListener('webglcontextrestored', params.onMainContextRestored);
    if (dom !== params.playCanvas && dom.parentNode === params.container) {
      params.container.removeChild(dom);
    }
    params.renderer.renderLists?.dispose();
    params.renderer.dispose();
    params.renderer.forceContextLoss();
  }
}
