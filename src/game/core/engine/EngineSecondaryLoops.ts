import * as THREE from 'three';
import type { GameSettings } from '../../../types/game';
import { rustBevySetFramePacing } from '../../../utils/tauriBridge';
import { applyFlashlightFrameToLights } from '../../lighting/FlashlightFadeController';
import { configureRendererAndFlashlightShadows } from '../../lighting/LightingAndCullingManager';
import { OffscreenRenderClient, supportsOffscreenWebGL2 } from '../../render/OffscreenRenderClient';
import { buildHeadlessWorldSim } from '../../world/HeadlessWorldSim';
import { applyDoorPadlockPose } from '../../world/InteractablesGeometryBuilder';
import { TextureManager } from '../../world/TextureManager';
import { smoothStep } from '../EngineCombatAndEndings';
import type { FramePacer } from '../FramePacer';
import { PerfMetricsStore } from '../PerfMetricsStore';
import { buildWorkerSyncCtx, buildWorldStepHost, type EngineContextAccess } from './EngineContextBuilders';
import { applyMainPerformanceMode } from './EngineMainRenderer';
import { buildHeadlessRigStubs } from './EngineTypes';
import { schedulePvsBake, syncSurfaceMaterialsToWorker } from './EngineWorkerSync';
import { updateCeilingLightsStep, updateWorldAnimationsStep } from './EngineWorldStep';

const TMP_FWD = new THREE.Vector3();
const TMP_TGT = new THREE.Vector3();

export function tryAttachOffscreenEngine(
  a: EngineContextAccess,
  playCanvas: HTMLCanvasElement,
  w: number,
  h: number,
  pixelRatio: number,
  detachInputFromCanvas: (c: HTMLCanvasElement) => void,
  onAttachedClient: (client: OffscreenRenderClient, bakeMs: number) => void,
  onFallbackToMain: () => void,
): boolean {
  if (!supportsOffscreenWebGL2()) return false;
  const settings = a.getSettings();
  try {
    const offscreen = playCanvas.transferControlToOffscreen();
    let readyReceived = false;
    const stubs = buildHeadlessRigStubs(a.onHeadlessAnimUpdate);
    a.setHeadlessRigs(stubs.doctorRig, stubs.heldViewmodels);
    a.setWorldSim(buildHeadlessWorldSim(a.layout, a.interactables, settings.difficulty));
    const client = new OffscreenRenderClient({
      onReady: (isSw, bakeMs, pvsInputs) => {
        readyReceived = true;
        onAttachedClient(client, bakeMs);
        a.sentWorkerPbrKeys.clear();
        PerfMetricsStore.update({
          mapLoadMs: bakeMs,
          rendererMode: 'offscreen',
          effectScale: a.getSettings().effectScale,
          contextLost: false,
        });
        const wctx = buildWorkerSyncCtx(a);
        schedulePvsBake(wctx, pvsInputs);
        syncSurfaceMaterialsToWorker(wctx);
        const luts = a.getLutTextures();
        if (luts) {
          const blueCopy = new Uint8Array(luts.blueNoisePixels);
          const mistCopy = new Uint8Array(luts.volumetricMistPixels);
          client.sendCommand(
            { type: 'setLuts', size: luts.size, blueNoisePixels: blueCopy, volumetricMistPixels: mistCopy },
            [blueCopy.buffer, mistCopy.buffer],
          );
        }
        void isSw;
      },
      onPvsInputs: (pvs) => schedulePvsBake(buildWorkerSyncCtx(a), pvs),
      onRaycastResult: (hitId, hx, hy, hz) => { a.st.lastWorkerHitId = hitId; a.st.lastWorkerHitPoint.set(hx, hy, hz); },
      onPerfMetrics: (m) => PerfMetricsStore.update(m),
      onPrewarmDone: () => { PerfMetricsStore.update({ prewarmed: true }); PerfMetricsStore.logStartupSummary(TextureManager.getStats()); },
      onContextLost: () => PerfMetricsStore.update({ contextLost: true }),
      onContextRestored: () => PerfMetricsStore.update({ contextLost: false, prewarmed: false }),
      onError: (msg) => {
        console.warn('[OffscreenRenderClient]', msg);
        if (!readyReceived && !a.getIsDisposed()) {
          client.dispose();
          detachInputFromCanvas(playCanvas);
          onFallbackToMain();
        }
      },
    });
    client.sendCommand({
      type: 'init', canvas: offscreen, width: w, height: h, pixelRatio,
      difficulty: settings.difficulty, shaderQuality: settings.shaderQuality, effectScale: settings.effectScale,
      fogDensity: settings.fogDensity, targetFps: settings.targetFps, vsync: settings.vsync, sceneLayoutData: a.layout.sceneLayout,
    }, [offscreen]);
    onAttachedClient(client, 0);
    return true;
  } catch {
    return false;
  }
}

export function applyEngineSettingsUpdate(
  a: EngineContextAccess,
  framePacer: FramePacer,
  prevSettings: GameSettings,
  nextSettings: GameSettings,
): void {
  a.st.targetFps = nextSettings.targetFps;
  a.st.vsync = nextSettings.vsync;
  framePacer.configure(nextSettings.targetFps, nextSettings.vsync);
  void rustBevySetFramePacing({ vsync: nextSettings.vsync, targetFps: nextSettings.targetFps });

  const scene = a.getScene();
  const ed = a.getEditorFacade().editor;
  if (scene?.fog instanceof THREE.FogExp2 && !(ed?.active && ed.brightLight)) {
    scene.fog.density = nextSettings.fogDensity;
  }

  const isHigh = nextSettings.shaderQuality === 'high';
  const pixelRatio = Math.min(window.devicePixelRatio || 1, a.getIsSoftwareGl() ? 1.0 : isHigh ? 1.15 : 1.0);
  a.getOffscreenClient()?.sendCommand({
    type: 'setSettings', shaderQuality: nextSettings.shaderQuality, effectScale: nextSettings.effectScale,
    fogDensity: nextSettings.fogDensity, difficulty: nextSettings.difficulty, pixelRatio,
    targetFps: nextSettings.targetFps, vsync: nextSettings.vsync,
  });

  const pp = a.getPostProcess();
  if (pp && prevSettings.effectScale !== nextSettings.effectScale) pp.setEffectScale(nextSettings.effectScale);

  const renderer = a.getRenderer();
  if (renderer && prevSettings.shaderQuality !== nextSettings.shaderQuality) {
    renderer.setPixelRatio(pixelRatio);
    const flashlight = a.getFlashlight();
    if (flashlight) configureRendererAndFlashlightShadows(renderer, flashlight, isHigh);
    const w = Math.max(320, a.container.clientWidth || window.innerWidth);
    const h = Math.max(240, a.container.clientHeight || window.innerHeight);
    renderer.setSize(w, h, false);
    pp?.setSize(w, h);
    pp?.setQuality(isHigh);
    applyMainPerformanceMode({
      doctorRig: a.getDoctorRig(), heldViewmodels: a.getHeldViewmodels(),
      playerBounceLight: a.getPlayerBounceLight(), renderer, flashlight,
      fogUniforms: a.getFogUniforms(), isPerf: !isHigh,
    });
  }

  if (prevSettings.difficulty !== nextSettings.difficulty && !a.getIsOffscreenActive()) {
    a.getDoctorRig()?.setDifficulty(nextSettings.difficulty);
  }
  PerfMetricsStore.update({ effectScale: nextSettings.effectScale });
  a.emitHud();
}

export function stepEditorLoopImpl(
  a: EngineContextAccess,
  dt: number,
  timeAccum: number,
  setVmFlags: (moving: boolean, sprinting: boolean) => void,
): void {
  const facade = a.getEditorFacade();
  const ed = facade.editor!;
  const vm = a.getHeldViewmodels();
  const cam = a.getCamera();
  const doctorRig = a.getDoctorRig();

  if (ed.noclip) {
    ed.updateCameraNoclip(dt);
    vm.root.visible = false;
  } else {
    a.player.yaw = ed.cameraYaw;
    a.player.pitch = Math.max(-1.28, Math.min(1.28, ed.cameraPitch));
    const loco = a.player.updateLocomotion(dt, timeAccum, cam, 0, 0, false, () => {});
    setVmFlags(loco.isMoving, loco.canSprint);
    vm.root.visible = !a.player.isHiding && !a.st.lockerTransition;
    vm.updateAnimation({
      dt, timeAccum, headBobPhase: a.player.headBobPhase, isMoving: loco.isMoving,
      isSprinting: loco.canSprint, isCrouching: a.player.isCrouching, lookDeltaX: 0, lookDeltaY: 0,
      swingProgress: 0, useProgress: 0,
    });
  }

  if (!ed.freezeEnemy) {
    cam.getWorldDirection(TMP_FWD);
    a.doctor.update(dt, timeAccum, doctorRig, {
      playerX: a.player.x, playerY: a.player.y, playerZ: a.player.z, cameraForward: TMP_FWD,
      isHiding: a.player.isHiding, hidingLocker: a.player.hidingLocker, isCrouching: a.player.isCrouching,
      flashlightOn: a.player.flashlightOn && a.player.battery > 0.2 && !ed.brightLight, battery: a.player.battery,
      eyeVisionActive: false, hospitalLightsOn: a.st.hospitalLightsOn, basementUnlocked: a.st.basementUnlocked,
      difficulty: a.getSettings().difficulty, doors: a.getSimDoors(), interactableById: a.interactableById,
      onOpenUnlockedDoor: (d, i) => a.toggleStandardDoor(d, i, true), onTriggerJumpscare: () => {}, onDoorBreachStep: () => {},
      onDoorBreachComplete: (d, it) => {
        d.isLocked = false; it.isLocked = false; d.lockTimer = 0; d.breachProgress = 0;
        d.isOpen = true; it.isOpen = true; d.targetAngle = Math.PI * 0.54; d.lockProgress = 0;
        d.padlockSwingVel += 2.6; applyDoorPadlockPose(d, 0.016, timeAccum);
        d.lockLedMat.color.setHex(0x22c55e); d.lockLedMat.emissive.setHex(0x16a34a);
        a.layout.setDoorOpen(d.col, d.row, true, d.id);
      },
    });
  } else {
    doctorRig.root.position.set(a.doctor.x, a.doctor.y, a.doctor.z);
    doctorRig.root.rotation.set(0, a.doctor.yaw, 0);
  }

  const stepHost = buildWorldStepHost(a);
  updateWorldAnimationsStep(stepHost, dt, timeAccum);
  if (ed.brightLight) {
    if (!facade.editorBrightApplied) facade.applyEditorLighting();
    a.getFogUniforms().uFlashDirPower.value.w = 0;
  } else {
    if (facade.editorBrightApplied) facade.restoreGameplayLighting();
    updateCeilingLightsStep(stepHost, timeAccum);
    cam.getWorldDirection(TMP_FWD);
    const flashlight = a.getFlashlight();
    const bounce = a.getPlayerBounceLight();
    const fog = a.getFogUniforms();
    const flashFrame = a.flashlightFade.step({
      dt,
      timeAccum,
      flashlightOn: a.player.flashlightOn,
      battery: a.player.battery,
      upgraded: a.player.flashlightUpgraded,
      eyeVisionActive: false,
    });
    applyFlashlightFrameToLights(flashFrame, flashlight, bounce);
    a.st.flashLensGlow = flashFrame.lensGlow;
    flashlight.position.copy(cam.position);
    bounce.position.copy(cam.position).addScaledVector(TMP_FWD, 0.48);
    TMP_TGT.copy(flashlight.position).addScaledVector(TMP_FWD, 12);
    flashlight.target.position.copy(TMP_TGT);
    flashlight.target.updateMatrixWorld();
    fog.uFlashOrigin.value.copy(flashlight.position);
    fog.uFlashDirPower.value.set(TMP_FWD.x, TMP_FWD.y, TMP_FWD.z, flashFrame.fogPower);
  }

  a.audio.silenceGameplayLoops(0.05);
  const nowMs = performance.now();
  if (!a.getIsSoftwareGl() || facade.lastSwEditorRenderEndMs === 0 || nowMs - facade.lastSwEditorRenderEndMs >= (ed.isGizmoDragging ? 24 : 55)) {
    a.renderFrame(dt, 0, 0);
    facade.lastSwEditorRenderEndMs = performance.now();
  }
}

export function stepJumpscareLoopImpl(a: EngineContextAccess, dt: number, timeAccum: number): void {
  a.st.jumpscareTimer -= dt;
  const fx = Math.sin(a.player.yaw);
  const fz = Math.cos(a.player.yaw);
  const jFrac = 1 - Math.max(0, a.st.jumpscareTimer / 1.35);
  const dist = THREE.MathUtils.lerp(1.06, 0.82, Math.min(1, jFrac * 1.35));
  const doctorRig = a.getDoctorRig();
  const cam = a.getCamera();
  doctorRig.root.position.set(a.player.x - fx * dist, a.player.floorY - 0.08, a.player.z - fz * dist);
  doctorRig.root.rotation.set(0, a.player.yaw, 0);
  doctorRig.updateAnimation(dt, timeAccum, 0, 'JUMPSCARE', false);
  cam.position.set(a.player.x + Math.sin(timeAccum * 47) * 0.035, a.player.floorY + 1.66 + Math.cos(timeAccum * 39) * 0.03, a.player.z);
  cam.rotation.set(0.08 + Math.sin(timeAccum * 26) * 0.045, a.player.yaw + Math.cos(timeAccum * 22) * 0.04, Math.sin(timeAccum * 19) * 0.09, 'YXZ');
  const grabFov = THREE.MathUtils.lerp(72, 56, smoothStep(0, 0.65, jFrac));
  if (Math.abs(cam.fov - grabFov) > 0.2) { cam.fov = grabFov; cam.updateProjectionMatrix(); }
  if (a.st.jumpscareTimer <= 0) {
    a.st.jumpscareActive = false;
    a.st.endingMode = 'death_saw';
    a.st.endingTimer = 0;
    a.st.endingDuration = 2.85;
    a.st.shockDeathCause = 'doctor';
    a.audio.silenceGameplayLoops(0.035);
    a.audio.playDeathSawCut();
    a.signals.emit('ending:started', { mode: 'death', cause: 'doctor' });
    a.emitHud();
  }
  a.renderFrame(dt);
}
