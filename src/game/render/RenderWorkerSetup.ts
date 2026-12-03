import * as THREE from 'three';
import type { SurfaceMaterialConfig } from '../../types/editor';
import { createDoctorModel3D } from '../entities/DoctorModel3D';
import { buildHeldViewmodels } from '../entities/HeldViewmodels';
import { createFlashlightFogUniforms } from '../FogMaterials';
import { createHorrorPostProcess } from '../HorrorPostProcess';
import {
  configureRendererAndFlashlightShadows,
  updateCeilingLightsWithCulling,
} from '../lighting/LightingAndCullingManager';
import { syncHorrorShaderGlobals } from '../shaders/HorrorShaderEngine';
import { HospitalLayout } from '../map/HospitalLayout';
import { buildHospitalGeometry } from '../world/HospitalGeometryBuilder';
import { TextureManager } from '../world/TextureManager';
import { runWorkerRaycast, updateWorldAnimationsWorker } from './WorkerRaycastAndAnim';
import {
  decodeDoctorState,
  F_BOUNCE_COLOR,
  F_BOUNCE_INTENSITY,
  F_BOUNCE_X,
  F_BOUNCE_Y,
  F_BOUNCE_Z,
  F_BRIGHTNESS,
  F_CAM_FOV,
  F_CAM_RX,
  F_CAM_RY,
  F_CAM_RZ,
  F_CAM_X,
  F_CAM_Y,
  F_CAM_Z,
  F_DANGER,
  F_DOC_FLAGS,
  F_DOC_SPEED,
  F_DOC_STATE,
  F_DOC_X,
  F_DOC_Y,
  F_DOC_YAW,
  F_DOC_Z,
  F_DT,
  F_ELECTRO_FLASH,
  F_EXIT_DOOR_ANGLE,
  F_FLASH_ANGLE,
  F_FLASH_COLOR,
  F_FLASH_DIST,
  F_FLASH_DX,
  F_FLASH_DY,
  F_FLASH_DZ,
  F_FLASH_FOG_POWER,
  F_FLASH_INTENSITY,
  F_FLASH_LENS_GLOW,
  F_FLASH_X,
  F_FLASH_Y,
  F_FLASH_Z,
  F_FOG_DENSITY,
  F_FORCE_RAYCAST,
  F_HALLUCINATION,
  F_JUMPSCARE,
  F_MAIN_SPARK_OVERRIDE,
  F_NIGHTMARE_BLOOD,
  F_PLAYER_X,
  F_PLAYER_Y,
  F_PLAYER_Z,
  F_POTION_MODE,
  F_POTION_STRENGTH,
  F_SHADER_HIGH,
  F_THREAT_DIR,
  F_TIME,
  F_VHS,
  F_VM_BOB_PHASE,
  F_VM_CARRY_PUSHBACK,
  F_VM_CARRYING,
  F_VM_FLAGS,
  F_VM_REACH,
  F_VM_SWING,
  F_VM_USE,
  F_VM_VISIBLE,
  F_VM_WAKE_UP,
  F_WORLD_FLAGS,
  F_ZOOM_AMT,
  type RenderWorkerCommand,
} from './RenderProtocol';
import { postWorkerOut, type RenderWorkerRuntime } from './RenderWorkerState';

export function applyWorkerPerformanceMode(rt: RenderWorkerRuntime, isPerf: boolean): void {
  rt.doctorRig?.setPerformanceMode(isPerf);
  rt.heldViewmodels?.setPerformanceMode(isPerf);
  if (rt.playerBounceLight) {
    rt.playerBounceLight.visible = !isPerf;
  }
  const extraLight = rt.worldGeom?.pooledLights?.[1];
  if (extraLight) {
    extraLight.visible = !isPerf;
    if (isPerf) extraLight.intensity = 0;
  }
  if (rt.fogUniforms) {
    rt.fogUniforms.uQualityLevel.value = isPerf ? 0 : 1;
  }
  if (rt.renderer && rt.flashlight) {
    configureRendererAndFlashlightShadows(rt.renderer, rt.flashlight, !isPerf);
  }
}

export function renderWorkerTick(rt: RenderWorkerRuntime, now: number): void {
  if (rt.disposed) return;
  if (
    rt.contextLost ||
    !rt.workerActive ||
    !rt.hasLatestFrame ||
    !rt.renderer ||
    !rt.scene ||
    !rt.camera ||
    !rt.postProcess ||
    !rt.worldGeom ||
    !rt.layout
  ) {
    rt.perfLastSampleMs = now;
    return;
  }

  const tickStartMs = performance.now();
  const f = rt.latestFrame;
  const dt = Math.min(0.05, Math.max(0.0001, f[F_DT]));
  const t = f[F_TIME];
  const flags = f[F_WORLD_FLAGS] | 0;
  const lightsOn = (flags & 1) !== 0;
  const eyeVisionActive = (flags & 2) !== 0;
  const generatorFueled = (flags & 8) !== 0;
  const basementKeyDropped = (flags & 16) !== 0;
  const exitDoorOpening = (flags & 32) !== 0;
  const editorBrightLight = (flags & 64) !== 0;

  rt.camera.position.set(f[F_CAM_X], f[F_CAM_Y], f[F_CAM_Z]);
  rt.camera.rotation.set(f[F_CAM_RX], f[F_CAM_RY], f[F_CAM_RZ], 'YXZ');
  if (Math.abs(rt.camera.fov - f[F_CAM_FOV]) > 0.05) {
    rt.camera.fov = f[F_CAM_FOV];
    rt.camera.updateProjectionMatrix();
  }

  if (rt.scene.fog instanceof THREE.FogExp2) {
    rt.scene.fog.density = f[F_FOG_DENSITY];
  }

  if (rt.flashlight && rt.playerBounceLight && rt.fogUniforms) {
    rt.flashlight.position.set(f[F_FLASH_X], f[F_FLASH_Y], f[F_FLASH_Z]);
    rt.flashlight.color.setHex(f[F_FLASH_COLOR] | 0);
    rt.flashlight.intensity = f[F_FLASH_INTENSITY];
    rt.flashlight.distance = f[F_FLASH_DIST];
    rt.flashlight.angle = f[F_FLASH_ANGLE];
    rt.flashlight.penumbra = 0.58;
    rt.tempVec2.set(
      f[F_FLASH_X] + f[F_FLASH_DX] * 12,
      f[F_FLASH_Y] + f[F_FLASH_DY] * 12,
      f[F_FLASH_Z] + f[F_FLASH_DZ] * 12,
    );
    rt.flashlight.target.position.copy(rt.tempVec2);
    rt.flashlight.target.updateMatrixWorld();

    rt.playerBounceLight.position.set(f[F_BOUNCE_X], f[F_BOUNCE_Y], f[F_BOUNCE_Z]);
    rt.playerBounceLight.intensity = f[F_BOUNCE_INTENSITY];
    rt.playerBounceLight.color.setHex(f[F_BOUNCE_COLOR] | 0);

    rt.fogUniforms.uFlashOrigin.value.copy(rt.flashlight.position);
    rt.fogUniforms.uFlashDirPower.value.set(f[F_FLASH_DX], f[F_FLASH_DY], f[F_FLASH_DZ], f[F_FLASH_FOG_POWER]);
    rt.fogUniforms.uTime.value = t;
  }

  if (rt.doctorRig) {
    const dFlags = f[F_DOC_FLAGS] | 0;
    rt.doctorRig.root.visible = (dFlags & 2) !== 0;
    rt.doctorRig.root.position.set(f[F_DOC_X], f[F_DOC_Y], f[F_DOC_Z]);
    rt.doctorRig.root.rotation.set(0, f[F_DOC_YAW], 0);
    rt.doctorRig.updateAnimation(
      dt,
      t,
      f[F_DOC_SPEED],
      decodeDoctorState(f[F_DOC_STATE] | 0),
      (dFlags & 1) !== 0,
    );
  }

  if (rt.heldViewmodels) {
    rt.heldViewmodels.root.visible = f[F_VM_VISIBLE] > 0.5;
    const vmFlags = f[F_VM_FLAGS] | 0;
    rt.heldViewmodels.updateAnimation({
      dt,
      timeAccum: t,
      headBobPhase: f[F_VM_BOB_PHASE],
      isMoving: (vmFlags & 1) !== 0,
      isSprinting: (vmFlags & 2) !== 0,
      isCrouching: (vmFlags & 4) !== 0,
      lookDeltaX: rt.pendingLookDX,
      lookDeltaY: rt.pendingLookDY,
      swingProgress: f[F_VM_SWING],
      useProgress: f[F_VM_USE],
      reachProgress: f[F_VM_REACH],
      flashlightOn: f[F_FLASH_LENS_GLOW] > 0.02 || f[F_FLASH_INTENSITY] > 0.05,
      flashlightGlow: f[F_FLASH_LENS_GLOW],
      carryingPhysics: f[F_VM_CARRYING] > 0.5,
      carryPushback: f[F_VM_CARRY_PUSHBACK],
      wakeUpProgress: f[F_VM_WAKE_UP],
    });
    rt.pendingLookDX = 0;
    rt.pendingLookDY = 0;
  }

  if (exitDoorOpening && rt.worldGeom.exitDoorPivot) {
    rt.worldGeom.exitDoorPivot.rotation.y = f[F_EXIT_DOOR_ANGLE];
  }

  updateWorldAnimationsWorker(rt.worldGeom, dt, t, rt.exitElectrified, generatorFueled, f[F_MAIN_SPARK_OVERRIDE]);
  const isHigh = f[F_SHADER_HIGH] > 0.5;
  let activeLamps: { x: number; y: number; z: number; range: number; colorHex: number; intensity: number }[] = [];
  if (rt.ambientLight && rt.hemiLight) {
    activeLamps = updateCeilingLightsWithCulling({
      timeAccum: t,
      camera: rt.camera,
      playerX: f[F_PLAYER_X],
      playerY: f[F_PLAYER_Y],
      playerZ: f[F_PLAYER_Z],
      lightsOn,
      eyeVisionActive,
      isNightmare: rt.curDifficulty === 'nightmare',
      highQuality: isHigh,
      isSoftwareGl: rt.isSoftwareGl,
      isEditorBright: editorBrightLight,
      lamps: rt.worldGeom.ceilingLampVisuals,
      pooledFillLights: rt.worldGeom.pooledLights,
      shadowRig: rt.worldGeom.shadowRig,
      ambientLight: rt.ambientLight,
      hemiLight: rt.hemiLight,
      culler: rt.culler,
      layout: rt.layout,
      state: rt.lightCullState,
    });
  }

  const potionMode = f[F_POTION_MODE];
  const potionStrength = f[F_POTION_STRENGTH];
  const hallucination = f[F_HALLUCINATION];
  const exposureVal =
    (1.02 + Math.max(0, f[F_BRIGHTNESS] - 2.0) * 0.11) *
    (hallucination > 0.02
      ? 1.45
      : potionMode > 0.5 && potionMode < 1.5 && potionStrength > 0.02
        ? 1.0 + 0.95 * potionStrength
        : 1.0);

  if (rt.fogUniforms && rt.ambientLight && rt.hemiLight && rt.scene) {
    syncHorrorShaderGlobals(rt.fogUniforms, {
      time: t,
      qualityLevel: isHigh ? 1 : 0,
      editorBright: editorBrightLight,
      outputSrgb: rt.isSoftwareGl,
      exposure: exposureVal,
      flashlight: rt.flashlight,
      flashPower: f[F_FLASH_FOG_POWER],
      bounceLight: rt.playerBounceLight,
      doctorHeadlamp: rt.doctorRig?.headlamp,
      doctorIntensity: rt.doctorRig?.headlamp?.intensity,
      ambientColorHex: rt.ambientLight.color.getHex(),
      ambientIntensity: rt.ambientLight.intensity,
      hemiSkyHex: rt.hemiLight.color.getHex(),
      hemiGroundHex: rt.hemiLight.groundColor.getHex(),
      hemiIntensity: rt.hemiLight.intensity,
      fogColorHex: (rt.scene.fog as THREE.FogExp2).color.getHex(),
      fogDensity: (rt.scene.fog as THREE.FogExp2).density,
      lamps: activeLamps,
    });
  }

  rt.rayState.accum += dt;
  runWorkerRaycast(
    rt.rayState,
    rt.camera,
    rt.worldGeom,
    rt.interactableById,
    f[F_FORCE_RAYCAST] > 0.5,
    (msg) => postWorkerOut(msg),
  );
  f[F_FORCE_RAYCAST] = 0;

  rt.postProcess.updateUniforms({
    time: t,
    brightness: f[F_BRIGHTNESS],
    danger: f[F_DANGER],
    jumpscare: f[F_JUMPSCARE],
    electroFlash: f[F_ELECTRO_FLASH],
    threatDir: f[F_THREAT_DIR],
    vhsIntensity: f[F_VHS],
    zoomAmount: f[F_ZOOM_AMT],
    hallucination,
    nightmareBlood: f[F_NIGHTMARE_BLOOD],
    highQuality: isHigh,
    flashPower: f[F_FLASH_FOG_POWER],
    flashColorHex: f[F_FLASH_COLOR] | 0,
    potionMode,
    potionStrength,
  });

  rt.culler.update(rt.camera, rt.layout, rt.worldGeom, rt.interactableById, {
    playerY: f[F_PLAYER_Y],
    playerZ: f[F_PLAYER_Z],
    isNoclipFlyover: false,
    basementKeyDropped,
  });

  if (!rt.prewarmDone) {
    rt.prewarmDone = rt.postProcess.stepPrewarm(isHigh);
    if (rt.prewarmDone) {
      postWorkerOut({ type: 'prewarmDone' });
    }
  }

  rt.postProcess.render(isHigh);

  const frameRenderMs = performance.now() - tickStartMs;
  rt.perfSampleFrames++;
  rt.perfFrameMsAccum += frameRenderMs;
  const elapsedMs = now - rt.perfLastSampleMs;
  if (elapsedMs >= 250) {
    const fps = Math.max(1, Math.min(240, Math.round((rt.perfSampleFrames * 1000) / elapsedMs)));
    const avgFrameMs = Math.round((rt.perfFrameMsAccum / Math.max(1, rt.perfSampleFrames)) * 10) / 10;
    const poolStats = rt.worldGeom.particlePool.getStats();
    postWorkerOut({
      type: 'perfMetrics',
      fps,
      frameMs: avgFrameMs,
      activePooled: poolStats.active,
      poolCapacity: poolStats.capacity,
      effectScale: rt.curEffectScale,
    });
    rt.perfSampleFrames = 0;
    rt.perfFrameMsAccum = 0;
    rt.perfLastSampleMs = now;
  }
}

export function onWorkerContextLost(rt: RenderWorkerRuntime, e: Event): void {
  e.preventDefault();
  rt.contextLost = true;
  postWorkerOut({ type: 'contextLost' });
}

export function onWorkerContextRestored(rt: RenderWorkerRuntime): void {
  rt.contextLost = false;
  rt.prewarmDone = false;
  rt.perfLastSampleMs = performance.now();
  rt.postProcess?.recreateAfterContextRestore();
  postWorkerOut({ type: 'contextRestored' });
}

export function buildWorkerSceneWorld(
  rt: RenderWorkerRuntime,
  cmd: Extract<RenderWorkerCommand, { type: 'init' }>,
): void {
  const {
    canvas,
    width,
    height,
    pixelRatio,
    difficulty,
    shaderQuality,
    effectScale,
    fogDensity,
    sceneLayoutData,
  } = cmd;
  rt.curDifficulty = difficulty;
  rt.curShaderQuality = shaderQuality;
  rt.curEffectScale = effectScale;
  rt.workerCanvas = canvas;
  const isNightmare = difficulty === 'nightmare';
  const isHigh = shaderQuality === 'high';

  canvas.addEventListener('webglcontextlost', (e) => onWorkerContextLost(rt, e));
  canvas.addEventListener('webglcontextrestored', () => onWorkerContextRestored(rt));

  rt.renderer = new THREE.WebGLRenderer({
    canvas: canvas as unknown as HTMLCanvasElement,
    antialias: isHigh,
    powerPreference: 'high-performance',
    stencil: false,
  });

  const glCtx = rt.renderer.getContext();
  const dbg = glCtx?.getExtension('WEBGL_debug_renderer_info');
  const gpuStr = dbg ? String(glCtx.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
  rt.isSoftwareGl = /SwiftShader|llvmpipe|Software Rasterizer/i.test(gpuStr);

  rt.renderer.setPixelRatio(rt.isSoftwareGl ? Math.min(0.85, pixelRatio) : pixelRatio);
  rt.renderer.setSize(width, height, false);
  rt.renderer.toneMapping = THREE.NoToneMapping;
  rt.renderer.toneMappingExposure = 1.0;
  rt.renderer.outputColorSpace = THREE.SRGBColorSpace;

  rt.scene = new THREE.Scene();
  rt.scene.background = new THREE.Color(isNightmare ? 0x090405 : 0x050908);
  rt.scene.fog = new THREE.FogExp2(isNightmare ? 0x100508 : 0x070d0c, fogDensity);

  rt.camera = new THREE.PerspectiveCamera(72, width / height, 0.04, 88);
  rt.camera.rotation.order = 'YXZ';
  rt.scene.add(rt.camera);

  rt.ambientLight = new THREE.AmbientLight(isNightmare ? 0x3d2228 : 0x2a3b35, isNightmare ? 0.17 : 0.21);
  rt.hemiLight = new THREE.HemisphereLight(
    isNightmare ? 0x5c3038 : 0x456056,
    0x101514,
    isNightmare ? 0.24 : 0.29,
  );
  rt.scene.add(rt.ambientLight, rt.hemiLight);

  rt.flashlight = new THREE.SpotLight(0xfff1dc, 42, 36, Math.PI / 4.2, 0.58, 0.88);
  configureRendererAndFlashlightShadows(rt.renderer, rt.flashlight, isHigh);
  rt.scene.add(rt.flashlight, rt.flashlight.target);

  rt.playerBounceLight = new THREE.PointLight(0xffe9cf, 1.35, 6.2, 1.4);
  rt.scene.add(rt.playerBounceLight);

  rt.fogUniforms = createFlashlightFogUniforms();
  rt.textures = TextureManager.getHospitalTextures(
    rt.renderer.capabilities.getMaxAnisotropy(),
    difficulty,
  );

  rt.layout = new HospitalLayout(sceneLayoutData);
  rt.interactables = rt.layout.createInitialInteractables();
  rt.interactableById.clear();
  for (const it of rt.interactables) rt.interactableById.set(it.id, it);

  rt.worldGeom = buildHospitalGeometry(rt.layout, rt.textures, rt.interactables, rt.fogUniforms, difficulty);
  if (sceneLayoutData.surfaceMaterials) {
    rt.lastSurfaceMaterials = { ...sceneLayoutData.surfaceMaterials } as Record<string, SurfaceMaterialConfig>;
    rt.worldGeom.applySurfaceMaterials(
      rt.lastSurfaceMaterials,
      rt.workerPbrCache,
      rt.renderer.capabilities.getMaxAnisotropy(),
    );
  }
  rt.scene.add(rt.worldGeom.root);

  rt.doctorRig = createDoctorModel3D(difficulty, rt.textures, rt.fogUniforms);
  rt.scene.add(rt.doctorRig.root);

  rt.heldViewmodels = buildHeldViewmodels();
  rt.camera.add(rt.heldViewmodels.root);

  rt.postProcess = createHorrorPostProcess(rt.renderer, rt.scene, rt.camera, rt.isSoftwareGl);
  rt.postProcess.setEffectScale(effectScale);
  applyWorkerPerformanceMode(rt, !isHigh);

  const pvsInputs = rt.culler.buildPvsInputs(rt.layout, rt.worldGeom);
  rt.prewarmDone = false;

  postWorkerOut(
    {
      type: 'ready',
      isSoftwareGl: rt.isSoftwareGl,
      bakeTimeMs: rt.worldGeom.bakeTimeMs,
      pvsInputs,
    },
    [pvsInputs.grid.buffer, pvsInputs.carved.buffer, pvsInputs.boxes.buffer],
  );

  rt.perfLastSampleMs = performance.now();
  rt.framePacer.configure(cmd.targetFps, cmd.vsync);
  rt.framePacer.start((nowMs) => renderWorkerTick(rt, nowMs));
}
