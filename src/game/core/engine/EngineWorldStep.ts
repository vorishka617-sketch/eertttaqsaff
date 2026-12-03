import * as THREE from 'three';
import type { GameSettings, InteractableItem } from '../../../types/game';
import { rustBevyStepPhysics } from '../../../utils/tauriBridge';
import type { AudioEngine } from '../../audio/AudioEngine';
import type { DebugSceneEditor } from '../../editor/DebugSceneEditor';
import type { DoctorAI } from '../../entities/DoctorAI';
import type { DoctorRig3D } from '../../entities/DoctorModel3D';
import type { HeldViewmodels } from '../../entities/HeldViewmodels';
import type { PlayerController } from '../../entities/PlayerController';
import type { FlashlightFogUniforms } from '../../FogMaterials';
import {
  applyFlashlightFrameToLights,
  type FlashlightFadeController,
} from '../../lighting/FlashlightFadeController';
import { updateCeilingLightsWithCulling } from '../../lighting/LightingAndCullingManager';
import { EYE_HEIGHT, HospitalLayout } from '../../map/HospitalLayout';
import type { PhysicalGrabSystem } from '../../physics/PhysicalGrabSystem';
import type { OffscreenRenderClient } from '../../render/OffscreenRenderClient';
import type { PooledLampInput } from '../../shaders/HorrorShaderEngine';
import type { Door3D, HospitalGeometryResult, Locker3D } from '../../world/HospitalGeometryBuilder';
import { applyDoorPadlockPose } from '../../world/InteractablesGeometryBuilder';
import { applyCabinetOpenPose, updateAnimatedDecorEntries } from '../../world/PropsAndFurnitureBuilder';
import type { SceneCuller } from '../../world/SceneCuller';
import { smoothStep } from '../EngineCombatAndEndings';
import type { EngineCombinedState } from './EngineTypes';

const TEMP_FWD = new THREE.Vector3();
const TEMP_VEC2 = new THREE.Vector3();

export interface WorldStepHost {
  st: EngineCombinedState;
  settings: GameSettings;
  layout: HospitalLayout;
  player: PlayerController;
  doctor: DoctorAI;
  audio: AudioEngine;
  culler: SceneCuller;
  physicalGrab: PhysicalGrabSystem;
  camera: THREE.PerspectiveCamera;
  flashlight: THREE.SpotLight;
  playerBounceLight: THREE.PointLight;
  fogUniforms: FlashlightFogUniforms;
  flashlightFade: FlashlightFadeController;
  interactableById: Map<string, InteractableItem>;
  lightCullState: { blackedOut: boolean; needsSync: boolean };
  getEditor: () => DebugSceneEditor | null;
  getWorldGeom: () => HospitalGeometryResult | null;
  getAmbientLight: () => THREE.AmbientLight | null;
  getHemiLight: () => THREE.HemisphereLight | null;
  getDoctorRig: () => DoctorRig3D;
  getHeldViewmodels: () => HeldViewmodels;
  getOffscreenClient: () => OffscreenRenderClient | null;
  getIsOffscreenActive: () => boolean;
  getIsSoftwareGl: () => boolean;
  setLastActiveLamps: (lamps: PooledLampInput[]) => void;
  getSimDoors: () => Map<string, Door3D>;
  getSimLockers: () => Map<string, Locker3D>;
  toggleStandardDoor: (door: Door3D, item: InteractableItem, byDoctor: boolean) => void;
  emitNoise: (hudLevel: number, radius: number, x?: number, z?: number, forcePriority?: boolean) => void;
  setStatus: (msg: string, sec?: number) => void;
  emitHud: () => void;
  renderFrame: (dt: number, danger?: number, doctorPan?: number) => void;
}

export function stepPhysicalGrabAndBevySync(host: WorldStepHost, dt: number): void {
  const wg = host.getWorldGeom();
  const client = host.getOffscreenClient();
  const isWorkerDriven = host.getIsOffscreenActive() && !host.getEditor()?.active;

  const events = host.physicalGrab.step(dt, host.camera, (item, pos, quat) => {
    if (wg) {
      const mesh = wg.interactableMeshes.get(item.id);
      if (mesh && mesh.visible) {
        mesh.position.copy(pos);
        mesh.quaternion.copy(quat);
      }
    }
  });

  if (events.impactNoiseLevel > 0) {
    host.emitNoise(events.impactNoiseLevel, events.impactNoiseRange, events.impactX, events.impactZ, false);
  }

  const carried = host.physicalGrab.getCarried();
  if (carried) {
    host.st.carriedItem = {
      id: carried.item.id,
      type: carried.itemType,
      label: carried.spec.label,
      isBlockedByObstacle: carried.isBlocked,
      weightKg: carried.spec.weightKg,
    };
    host.camera.getWorldDirection(TEMP_FWD);
    const tx = host.camera.position.x + TEMP_FWD.x * carried.spec.holdDistance;
    const ty = host.camera.position.y + TEMP_FWD.y * carried.spec.holdDistance - 0.14;
    const tz = host.camera.position.z + TEMP_FWD.z * carried.spec.holdDistance;
    void rustBevyStepPhysics({
      dt,
      targetAnchor: [tx, ty, tz],
      wallObstacles: [],
    });
    if (isWorkerDriven && client) {
      client.sendCommand({
        type: 'carriedPropState',
        active: true,
        itemType: carried.itemType,
        x: carried.position.x,
        y: carried.position.y,
        z: carried.position.z,
        qx: carried.quaternion.x,
        qy: carried.quaternion.y,
        qz: carried.quaternion.z,
        qw: carried.quaternion.w,
      });
    }
  } else if (host.st.carriedItem !== null) {
    host.st.carriedItem = null;
  }

  host.st.handReachActive = host.physicalGrab.getReachProgress() > 0.02;

  if (isWorkerDriven && client) {
    const dropped = host.physicalGrab.getDroppedBodies();
    for (let i = 0; i < dropped.length; i++) {
      const b = dropped[i];
      if (b.settled) continue;
      client.sendCommand({
        type: 'droppedPropState',
        id: b.item.id,
        itemType: b.itemType,
        x: b.position.x,
        y: b.position.y,
        z: b.position.z,
        qx: b.quaternion.x,
        qy: b.quaternion.y,
        qz: b.quaternion.z,
        qw: b.quaternion.w,
      });
    }
  }
}

export function updateWorldAnimationsStep(host: WorldStepHost, dt: number, timeAccum: number): void {
  const editor = host.getEditor();
  const isWorkerDriven = host.getIsOffscreenActive() && !editor?.active;
  const doors = host.getSimDoors();
  const lockers = host.getSimLockers();
  const client = host.getOffscreenClient();

  for (const l of lockers.values()) {
    if (l.doorAutoCloseTimer > 0) {
      l.doorAutoCloseTimer -= dt;
      if (l.doorAutoCloseTimer <= 0) {
        l.doorAutoCloseTimer = 0;
        l.targetDoorAngle = host.player.isHiding && host.player.hidingLocker === l ? -0.14 : 0;
      }
    }
    if (!isWorkerDriven) {
      l.currentDoorAngle = THREE.MathUtils.damp(l.currentDoorAngle, l.targetDoorAngle, 18, dt);
      l.doorPivot.rotation.y = l.currentDoorAngle;
    }
  }

  for (const d of doors.values()) {
    if (d.isLocked && !d.isBasementEntry && d.lockTimer > 0) {
      d.lockTimer -= dt;
      if (d.lockTimer <= 0) {
        d.isLocked = false;
        d.breachProgress = 0;
        d.padlockSwingVel += 2.4;
        d.lockLedMat.color.setHex(0x22c55e);
        d.lockLedMat.emissive.setHex(0x16a34a);
        const item = host.interactableById.get(d.id);
        if (item) item.isLocked = false;
        client?.sendCommand({
          type: 'doorState',
          id: d.id,
          isOpen: d.isOpen,
          isLocked: false,
          lockTimer: 0,
          breachProgress: 0,
          targetAngle: d.targetAngle,
        });
      }
    }
    if (!isWorkerDriven) {
      if (d.bashShake > 0) d.bashShake = Math.max(0, d.bashShake - dt * 5);
      d.currentAngle = THREE.MathUtils.damp(d.currentAngle, d.targetAngle, 10, dt);
      d.doorPivot.rotation.y =
        d.currentAngle + (d.bashShake > 0 ? Math.sin(timeAccum * 46) * 0.045 * d.bashShake : 0);
      applyDoorPadlockPose(d, dt, timeAccum);
    }
  }

  const worldGeom = host.getWorldGeom();
  if (isWorkerDriven || !worldGeom) return;

  for (const cab of worldGeom.cabinets.values()) {
    cab.currentOpen = THREE.MathUtils.damp(cab.currentOpen, cab.targetOpen, 11, dt);
    applyCabinetOpenPose(cab);
  }
  for (const ep of worldGeom.electricalPanels.values()) {
    ep.currentOpen = THREE.MathUtils.damp(ep.currentOpen, ep.targetOpen, 10, dt);
    ep.coverPivot.rotation.y = -ep.currentOpen * 1.85;
  }
  for (const cb of worldGeom.chainedBarriers.values()) {
    cb.currentAngle = THREE.MathUtils.damp(cb.currentAngle, cb.targetAngle, 9, dt);
    cb.gatePivot.rotation.y = cb.currentAngle;
  }
  for (const vg of worldGeom.ventGrates.values()) {
    vg.currentAngle = THREE.MathUtils.damp(vg.currentAngle, vg.targetAngle, 11, dt);
    vg.gratePivot.rotation.y = vg.currentAngle;
  }
  if (worldGeom.safeBox) {
    worldGeom.safeBox.currentAngle = THREE.MathUtils.damp(
      worldGeom.safeBox.currentAngle,
      worldGeom.safeBox.targetAngle,
      8,
      dt,
    );
    worldGeom.safeBox.doorPivot.rotation.y = worldGeom.safeBox.currentAngle;
  }
  if (worldGeom.generator && host.st.generatorFueled) {
    worldGeom.generator.flywheel.rotation.z += dt * 7.5;
  }

  const exitElectrified = !(host.st.powerCut && host.st.electricalPanelBypassed);
  if (exitElectrified && worldGeom.mainDoorElectricGroup?.visible) {
    const flickerBurst = Math.sin(timeAccum * 53.0) > 0.78 ? 1.75 : 0;
    if (worldGeom.mainDoorSparkMat) {
      worldGeom.mainDoorSparkMat.emissiveIntensity =
        1.45 + Math.abs(Math.sin(timeAccum * 19.0)) * 2.1 + flickerBurst;
    }
    if (worldGeom.exitIndicatorMat) {
      worldGeom.exitIndicatorMat.emissiveIntensity = 1.75 + Math.sin(timeAccum * 14.0) * 0.42;
    }
    for (let i = 0; i < worldGeom.mainDoorSparks.length; i++) {
      const sp = worldGeom.mainDoorSparks[i];
      const phase = (sp.userData.phase as number) || i * 2.1;
      const baseY = (sp.userData.baseY as number) || sp.position.y;
      sp.position.x = Math.sin(timeAccum * 6.2 + phase) * 0.94;
      sp.position.y = baseY + Math.cos(timeAccum * 14.0 + phase) * 0.045;
      sp.rotation.x += dt * 7.5;
      sp.rotation.y += dt * 9.5;
      sp.scale.setScalar(0.76 + Math.abs(Math.sin(timeAccum * 18.0 + phase)) * 0.45);
    }
    for (let i = 0; i < worldGeom.mainDoorWires.length; i++) {
      const w = worldGeom.mainDoorWires[i];
      const baseY = (w.userData.baseY as number) || w.position.y;
      const baseRz = (w.userData.baseRz as number) || 0;
      w.position.y = baseY + Math.sin(timeAccum * 32.0 + i * 1.9) * 0.008;
      w.rotation.z = baseRz + Math.cos(timeAccum * 24.0 + i * 2.3) * 0.014;
    }
  }

  for (let i = 0; i < worldGeom.floatingProps.length; i++) {
    const prop = worldGeom.floatingProps[i];
    if (prop.parent?.visible !== false) prop.rotation.y += dt * 1.3;
  }
  for (let i = 0; i < worldGeom.potionLiquidUniforms.length; i++) {
    worldGeom.potionLiquidUniforms[i].uTime.value = timeAccum;
  }
  updateAnimatedDecorEntries(worldGeom.animatedDecor, timeAccum);
  worldGeom.particlePool.update(
    dt,
    worldGeom.exitDoorPivot?.parent ?? null,
    exitElectrified && Boolean(worldGeom.mainDoorElectricGroup?.visible),
  );
}

export function updateCeilingLightsStep(host: WorldStepHost, timeAccum: number): void {
  const worldGeom = host.getWorldGeom();
  const ambientLight = host.getAmbientLight();
  const hemiLight = host.getHemiLight();
  if (!worldGeom || !ambientLight || !hemiLight) return;

  const editor = host.getEditor();
  const lamps = updateCeilingLightsWithCulling({
    timeAccum,
    camera: host.camera,
    playerX: host.player.x,
    playerY: host.player.y,
    playerZ: host.player.z,
    lightsOn: host.st.hospitalLightsOn,
    eyeVisionActive: host.st.eyeVisionActive,
    isNightmare: host.settings.difficulty === 'nightmare',
    highQuality: host.settings.shaderQuality === 'high',
    isSoftwareGl: host.getIsSoftwareGl(),
    isEditorBright: Boolean(editor?.active && editor.brightLight),
    lamps: worldGeom.ceilingLampVisuals,
    pooledFillLights: worldGeom.pooledLights,
    shadowRig: worldGeom.shadowRig,
    ambientLight,
    hemiLight,
    culler: host.culler,
    layout: host.layout,
    state: host.lightCullState,
  });
  host.setLastActiveLamps(lamps);
}

export function updateWakeUpSequenceStep(
  host: WorldStepHost,
  dt: number,
  timeAccum: number,
  wakeStartPos: THREE.Vector3,
  wakeStartYaw: number,
): void {
  const { st } = host;
  st.wakeUpTimer = Math.max(0, st.wakeUpTimer - dt);
  const dur = Math.max(0.5, st.wakeUpDuration);
  const t = Math.max(0, Math.min(1, 1 - st.wakeUpTimer / dur));

  let blink = 0;
  if (t < 0.24) blink = 1 - smoothStep(0.05, 0.24, t);
  else if (t < 0.42) blink = 0.72 * Math.sin(((t - 0.24) / 0.18) * Math.PI);
  else if (t < 0.56) blink = 0.38 * Math.sin(((t - 0.42) / 0.14) * Math.PI);
  st.wakeUpBlink = Math.max(0, Math.min(1, blink));
  st.wakeUpBlurPx = Number(((1 - smoothStep(0.18, 0.88, t)) * 14).toFixed(2));

  const standPosFrac = smoothStep(0.32, 0.96, t);
  const riseVerticalFrac = smoothStep(0.14, 0.85, t);
  const targetY = host.player.floorY + EYE_HEIGHT;
  const camX = THREE.MathUtils.lerp(wakeStartPos.x, host.player.x, standPosFrac);
  const camY = THREE.MathUtils.lerp(wakeStartPos.y, targetY, riseVerticalFrac) + Math.sin(riseVerticalFrac * Math.PI) * 0.14;
  const camZ = THREE.MathUtils.lerp(wakeStartPos.z, host.player.z, standPosFrac);

  const camPitch = THREE.MathUtils.lerp(1.04, host.player.pitch, smoothStep(0.12, 0.78, t));
  const camYaw = THREE.MathUtils.lerp(wakeStartYaw, host.player.yaw, smoothStep(0.25, 0.92, t));
  const camRoll = THREE.MathUtils.lerp(0.14, 0, smoothStep(0.08, 0.72, t)) + Math.sin(t * Math.PI * 3.2) * (1 - t) * 0.03;

  host.camera.position.set(camX, camY, camZ);
  host.camera.rotation.set(camPitch, camYaw, camRoll, 'YXZ');
  host.camera.getWorldDirection(TEMP_FWD);

  const flashFrame = host.flashlightFade.step({
    dt,
    timeAccum,
    flashlightOn: host.player.flashlightOn,
    battery: host.player.battery,
    upgraded: host.player.flashlightUpgraded,
    eyeVisionActive: false,
    wakeFadeScale: smoothStep(0.15, 0.7, t),
  });
  host.flashlight.position.copy(host.camera.position);
  applyFlashlightFrameToLights(flashFrame, host.flashlight, host.playerBounceLight);
  st.flashLensGlow = flashFrame.lensGlow;
  host.playerBounceLight.position.copy(host.camera.position).addScaledVector(TEMP_FWD, 0.45);
  TEMP_VEC2.copy(host.flashlight.position).addScaledVector(TEMP_FWD, 12);
  host.flashlight.target.position.copy(TEMP_VEC2);
  host.flashlight.target.updateMatrixWorld();
  host.fogUniforms.uFlashOrigin.value.copy(host.flashlight.position);
  host.fogUniforms.uFlashDirPower.value.set(TEMP_FWD.x, TEMP_FWD.y, TEMP_FWD.z, flashFrame.fogPower);

  const flashOn = host.player.flashlightOn && host.player.battery > 0.2;
  host.getHeldViewmodels().root.visible = t > 0.45;
  host.getHeldViewmodels().updateAnimation({
    dt,
    timeAccum,
    headBobPhase: host.player.headBobPhase,
    isMoving: false,
    isSprinting: false,
    isCrouching: false,
    lookDeltaX: 0,
    lookDeltaY: 0,
    swingProgress: 0,
    useProgress: 0,
    flashlightOn: flashOn,
    flashlightGlow: flashFrame.lensGlow,
    wakeUpProgress: t,
  });

  host.doctor.update(dt, timeAccum, host.getDoctorRig(), {
    playerX: host.player.x,
    playerY: host.player.y,
    playerZ: host.player.z,
    cameraForward: TEMP_FWD,
    isHiding: true,
    hidingLocker: null,
    isCrouching: true,
    flashlightOn: false,
    battery: host.player.battery,
    eyeVisionActive: false,
    playerInvisible: true,
    playerWaking: true,
    hospitalLightsOn: st.hospitalLightsOn,
    basementUnlocked: st.basementUnlocked,
    difficulty: host.settings.difficulty,
    doors: host.getSimDoors(),
    interactableById: host.interactableById,
    onOpenUnlockedDoor: (door, item) => host.toggleStandardDoor(door, item, true),
    onTriggerJumpscare: () => {},
    onDoorBreachStep: () => {},
    onDoorBreachComplete: () => {},
  });

  updateWorldAnimationsStep(host, dt, timeAccum);
  updateCeilingLightsStep(host, timeAccum);
  host.renderFrame(dt, 0, 0);

  if (st.wakeUpTimer <= 0) {
    st.wakeUpActive = false;
    st.wakeUpBlink = 0;
    st.wakeUpBlurPx = 0;
    host.camera.position.set(host.player.x, host.player.y, host.player.z);
    host.camera.rotation.set(host.player.pitch, host.player.yaw, 0, 'YXZ');
    host.setStatus('Вы очнулись в Изоляторе №407. Найдите инструменты и путь к выходу.', 3.6);
    host.emitHud();
    return;
  }

  st.hudEmitAccum += dt;
  if (st.hudEmitAccum >= 0.04) {
    st.hudEmitAccum = 0;
    host.emitHud();
  }
}
