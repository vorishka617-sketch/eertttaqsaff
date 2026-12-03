import * as THREE from 'three';
import { triggerJumpscare, updateProceduralEnding } from '../EngineCombatAndEndings';
import { applyDoorPadlockPose } from '../../world/InteractablesGeometryBuilder';
import { buildCombatCtx, buildWorldStepHost, type EngineContextAccess } from './EngineContextBuilders';
import { stepEditorLoopImpl, stepJumpscareLoopImpl } from './EngineSecondaryLoops';
import { applyFlashlightFrameToLights } from '../../lighting/FlashlightFadeController';
import {
  stepPhysicalGrabAndBevySync,
  updateCeilingLightsStep,
  updateWakeUpSequenceStep,
  updateWorldAnimationsStep,
} from './EngineWorldStep';

const TEMP_FORWARD = new THREE.Vector3();
const TEMP_RIGHT = new THREE.Vector3();
const TEMP_UP = new THREE.Vector3(0, 1, 0);
const TEMP_VEC = new THREE.Vector3();
const TEMP_VEC2 = new THREE.Vector3();

export interface EngineLoopRuntimeState {
  timeAccum: number;
  statusTimer: number;
  mainContextLost: boolean;
  mainPrewarmStage: number;
  mainPerfSampleFrames: number;
  mainPerfFrameMsAccum: number;
  mainPerfLastSampleMs: number;
  pendingLookDeltaX: number;
  pendingLookDeltaY: number;
  vmIsMoving: boolean;
  vmIsSprinting: boolean;
  wakeStartPos: THREE.Vector3;
  wakeStartYaw: number;
}

export interface GameplayLoopActions {
  getIsPaused: () => boolean;
  getIsDisposed: () => boolean;
  toggleEyeVision: () => void;
  updateLockerTransition: (dt: number) => void;
  updateCrosshairRaycast: (force: boolean) => void;
  computeStereoPan: (wx: number, wz: number) => number;
}

export function stepMainGameplayFrame(
  a: EngineContextAccess,
  rts: EngineLoopRuntimeState,
  act: GameplayLoopActions,
  timestamp: number,
  pacedDt: number,
): void {
  if (act.getIsDisposed()) return;
  if (document.hidden || rts.mainContextLost) {
    rts.mainPerfLastSampleMs = timestamp;
    return;
  }
  const dt = Math.min(0.05, Math.max(0.0005, pacedDt));
  const editor = a.getEditorFacade().editor;
  if (act.getIsPaused() && !editor?.active) return;

  rts.timeAccum += dt;
  const timeAccum = rts.timeAccum;
  if (a.st.doorShakeImpulse > 0) a.st.doorShakeImpulse = Math.max(0, a.st.doorShakeImpulse - dt * 2.2);
  if (rts.statusTimer > 0) {
    rts.statusTimer -= dt;
    if (rts.statusTimer <= 0) a.st.statusMessage = null;
  }

  if (editor?.active) {
    stepEditorLoopImpl(a, dt, timeAccum, (m, s) => {
      rts.vmIsMoving = m;
      rts.vmIsSprinting = s;
    });
    return;
  }
  if (a.st.endingMode !== 'none') {
    updateProceduralEnding(buildCombatCtx(a), dt, timeAccum, a.st.elapsedSeconds);
    a.renderFrame(dt);
    return;
  }
  if (a.st.jumpscareActive) {
    stepJumpscareLoopImpl(a, dt, timeAccum);
    return;
  }
  if (a.st.wakeUpActive) {
    updateWakeUpSequenceStep(
      buildWorldStepHost(a),
      dt,
      timeAccum,
      rts.wakeStartPos,
      rts.wakeStartYaw,
    );
    return;
  }

  const settings = a.getSettings();
  const camera = a.getCamera();
  const flashlight = a.getFlashlight();
  const bounceLight = a.getPlayerBounceLight();
  const fogUniforms = a.getFogUniforms();
  const doctorRig = a.getDoctorRig();
  const heldViewmodels = a.getHeldViewmodels();
  const offscreen = a.getOffscreenClient();

  a.st.elapsedSeconds += dt;
  if (a.player.swingTimer > 0) a.player.swingTimer = Math.max(0, a.player.swingTimer - dt);
  if (a.st.viewmodelUseTimer > 0) a.st.viewmodelUseTimer = Math.max(0, a.st.viewmodelUseTimer - dt);
  const inputPulseFinished = a.player.updateInputPulses(dt);
  const expiredPotion = a.potionManager.update(dt);
  if (expiredPotion) {
    a.audio.playPotionDrink(expiredPotion.effect, false);
    a.setStatus(expiredPotion.title, 3.4);
  }
  a.st.potion = a.potionManager.getHudStatus();
  const potionCam = a.potionManager.getCameraOffsets(timeAccum);
  a.player.updateBattery(dt, settings.difficulty, () => a.audio.playFlashlightClick());

  const docDist = Math.hypot(a.doctor.x - a.player.x, a.doctor.z - a.player.z);
  const danger = a.doctor.state === 'DEAD_RESPAWN' ? 0 : Math.max(0, Math.min(1, 1 - (docDist - 2.0) / 18.0));
  let isMoving = false;
  let isSprinting = false;

  if (a.st.lockerTransition) {
    act.updateLockerTransition(dt);
  } else if (!a.st.eyeVisionActive) {
    const loco = a.player.updateLocomotion(
      dt,
      timeAccum,
      camera,
      danger,
      a.st.doorShakeImpulse,
      a.st.manualZoom,
      (sprint, crouch) => {
        a.audio.playPlayerStep(sprint, crouch);
        const radius = crouch ? 1.6 : sprint ? 16.5 : 4.5;
        const noiseLvl = sprint ? a.doctor.noiseConfig.sprintNoiseLevel : crouch ? 12 : 34;
        if (!crouch || sprint) a.doctor.alertToNoise(a.player.x, a.player.z, radius, a.player.floorY, false, noiseLvl);
      },
      {
        speedMult: a.potionManager.getMoveSpeedMultiplier(),
        staminaDrainMult: a.potionManager.getStaminaDrainMultiplier(),
        rollOffset: potionCam.rollRad,
        pitchOffset: potionCam.pitchRad,
      },
    );
    isMoving = loco.isMoving;
    isSprinting = loco.canSprint;
  } else {
    a.st.eyeVisionTimer -= dt;
    if (a.st.eyeVisionTimer <= 0) act.toggleEyeVision();
    camera.position.set(
      a.doctor.x + Math.sin(a.doctor.yaw) * 0.34,
      a.doctor.y + 1.88,
      a.doctor.z + Math.cos(a.doctor.yaw) * 0.34,
    );
    camera.rotation.set(
      -0.06 + Math.sin(timeAccum * 3.1) * 0.03,
      a.doctor.yaw + Math.PI,
      Math.sin(timeAccum * 2.2) * 0.05,
      'YXZ',
    );
    doctorRig.root.visible = false;
  }

  if (!a.st.eyeVisionActive) {
    a.creakingFloors.update(
      dt,
      a.player.x,
      a.player.floorY,
      a.player.z,
      isMoving,
      a.player.isHiding || Boolean(a.st.lockerTransition),
      a.audio,
      a.doctor,
      (imp) => a.player.addNoiseImpulse(imp),
    );
  }

  const baseFov = a.st.eyeVisionActive ? 78 : a.st.manualZoom ? Math.max(16, 72 / a.st.zoomLevel) : 72;
  const targetFov = Math.max(14, Math.min(98, baseFov + (a.st.eyeVisionActive ? 0 : potionCam.fovDelta)));
  if (Math.abs(camera.fov - targetFov) > 0.15) {
    camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 11, dt);
    camera.updateProjectionMatrix();
  }

  camera.getWorldDirection(TEMP_FORWARD);
  a.player.flashYaw = THREE.MathUtils.damp(a.player.flashYaw, a.player.yaw, 18, dt);
  a.player.flashPitch = THREE.MathUtils.damp(a.player.flashPitch, a.player.pitch, 18, dt);
  const flashFrame = a.flashlightFade.step({
    dt,
    timeAccum,
    flashlightOn: a.player.flashlightOn,
    battery: a.player.battery,
    upgraded: a.player.flashlightUpgraded,
    eyeVisionActive: a.st.eyeVisionActive,
  });
  applyFlashlightFrameToLights(flashFrame, flashlight, bounceLight);
  a.st.flashLensGlow = flashFrame.lensGlow;

  if (a.st.eyeVisionActive) {
    flashlight.position.copy(camera.position);
    bounceLight.position.copy(camera.position).addScaledVector(TEMP_FORWARD, 0.75);
    TEMP_VEC2.copy(flashlight.position).addScaledVector(TEMP_FORWARD, 14);
    flashlight.target.position.copy(TEMP_VEC2);
    flashlight.target.updateMatrixWorld();
    fogUniforms.uFlashOrigin.value.copy(flashlight.position);
    fogUniforms.uFlashDirPower.value.set(TEMP_FORWARD.x, TEMP_FORWARD.y, TEMP_FORWARD.z, flashFrame.fogPower);
  } else {
    TEMP_VEC.set(a.player.x, a.player.y - 0.08, a.player.z);
    TEMP_RIGHT.crossVectors(TEMP_FORWARD, TEMP_UP).normalize();
    flashlight.position.copy(TEMP_VEC).addScaledVector(TEMP_RIGHT, 0.14);
    if (a.player.isHiding) flashlight.position.addScaledVector(TEMP_FORWARD, 0.38);
    bounceLight.position.copy(flashlight.position).addScaledVector(TEMP_FORWARD, 0.48);
    TEMP_VEC2.copy(flashlight.position).addScaledVector(TEMP_FORWARD, 12);
    flashlight.target.position.copy(TEMP_VEC2);
    flashlight.target.updateMatrixWorld();
    fogUniforms.uFlashOrigin.value.copy(flashlight.position);
    fogUniforms.uFlashDirPower.value.set(TEMP_FORWARD.x, TEMP_FORWARD.y, TEMP_FORWARD.z, flashFrame.fogPower);
  }

  const stepHost = buildWorldStepHost(a);
  stepPhysicalGrabAndBevySync(stepHost, dt);
  const carried = a.physicalGrab.getCarried();
  rts.vmIsMoving = isMoving;
  rts.vmIsSprinting = isSprinting;
  heldViewmodels.root.visible = !a.st.eyeVisionActive && !a.player.isHiding && !a.st.lockerTransition;
  heldViewmodels.updateAnimation({
    dt,
    timeAccum,
    headBobPhase: a.player.headBobPhase,
    isMoving,
    isSprinting,
    isCrouching: a.player.isCrouching,
    lookDeltaX: rts.pendingLookDeltaX,
    lookDeltaY: rts.pendingLookDeltaY,
    swingProgress: Math.min(1, Math.max(0, a.player.swingTimer / 0.42)),
    useProgress: Math.min(1, Math.max(0, a.st.viewmodelUseTimer / 0.36)),
    reachProgress: a.physicalGrab.getReachProgress(),
    flashlightOn: a.player.flashlightOn && a.player.battery > 0.2 && !a.st.eyeVisionActive,
    flashlightGlow: flashFrame.lensGlow,
    carryingPhysics: Boolean(carried),
    carryPushback: carried?.obstaclePushback ?? 0,
    wakeUpProgress: 1,
  });

  a.doctor.update(dt, timeAccum, doctorRig, {
    playerX: a.player.x,
    playerY: a.player.y,
    playerZ: a.player.z,
    cameraForward: TEMP_FORWARD,
    isHiding: a.player.isHiding || a.st.lockerTransition?.mode === 'entering',
    hidingLocker: a.player.hidingLocker ?? (a.st.lockerTransition?.mode === 'entering' ? a.st.lockerTransition.locker : null),
    isCrouching: a.player.isCrouching,
    flashlightOn: flashFrame.isIlluminating,
    battery: a.player.battery,
    eyeVisionActive: a.st.eyeVisionActive,
    playerInvisible: a.potionManager.isPlayerInvisible(),
    playerWaking: false,
    hospitalLightsOn: a.st.hospitalLightsOn,
    basementUnlocked: a.st.basementUnlocked,
    difficulty: settings.difficulty,
    doors: a.getSimDoors(),
    interactableById: a.interactableById,
    onOpenUnlockedDoor: (door, item) => a.toggleStandardDoor(door, item, true),
    onTriggerJumpscare: () => triggerJumpscare(buildCombatCtx(a)),
    onDoorBreachStep: (door, d) => {
      a.audio.playDoorBreachAttempt(act.computeStereoPan(door.worldPos.x, door.worldPos.z), d, door.breachProgress / door.breachRequired);
      if (d < 10) a.st.doorShakeImpulse = Math.max(a.st.doorShakeImpulse, 0.72);
      offscreen?.sendCommand({
        type: 'doorState', id: door.id, isOpen: door.isOpen, isLocked: door.isLocked,
        lockTimer: door.lockTimer, breachProgress: door.breachProgress, targetAngle: door.targetAngle, bashShake: door.bashShake,
      });
    },
    onDoorBreachComplete: (door, item) => {
      door.isLocked = false;
      item.isLocked = false;
      door.lockTimer = 0;
      door.breachProgress = 0;
      door.isOpen = true;
      item.isOpen = true;
      door.targetAngle = Math.PI * 0.54;
      door.lockProgress = 0;
      door.padlockSwingVel += 2.6;
      applyDoorPadlockPose(door, 0.016, timeAccum);
      door.lockLedMat.color.setHex(0x22c55e);
      door.lockLedMat.emissive.setHex(0x16a34a);
      a.layout.setDoorOpen(door.col, door.row, true, door.id);
      offscreen?.sendCommand({
        type: 'doorState', id: door.id, isOpen: true, isLocked: false, lockTimer: 0, breachProgress: 0,
        targetAngle: door.targetAngle, bashShake: 1.0,
      });
      a.audio.playDoorBreachBreak(act.computeStereoPan(door.worldPos.x, door.worldPos.z));
      a.signals.emit('door:breached', { doorId: door.id });
    },
  });

  updateWorldAnimationsStep(stepHost, dt, timeAccum);
  updateCeilingLightsStep(stepHost, timeAccum);
  a.st.raycastAccum += dt;
  act.updateCrosshairRaycast(false);
  const doctorPan = act.computeStereoPan(a.doctor.x, a.doctor.z);
  a.doctor.bearing = doctorPan;
  a.audio.updateGameplayFrame({
    dangerLevel: danger,
    doctorPan,
    doctorDistanceMeters: docDist,
    doctorSpeed: a.doctor.speed,
    doctorHasLOS: a.doctor.hasLOS,
    doctorAlive: a.doctor.state !== 'DEAD_RESPAWN',
    isHiding: a.player.isHiding,
  });
  a.renderFrame(dt, danger, doctorPan);
  rts.pendingLookDeltaX = 0;
  rts.pendingLookDeltaY = 0;
  a.st.hudEmitAccum += dt;
  if (inputPulseFinished || a.st.hudEmitAccum >= 0.12) {
    a.st.hudEmitAccum = 0;
    a.emitHud();
  }
}
