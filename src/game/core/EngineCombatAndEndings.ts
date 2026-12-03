import * as THREE from 'three';
import type { DeathCause, EndingCinematicMode, GameSettings } from '../../types/game';
import type { AudioEngine } from '../audio/AudioEngine';
import type { DoctorAI } from '../entities/DoctorAI';
import type { DoctorRig3D } from '../entities/DoctorModel3D';
import type { PlayerController } from '../entities/PlayerController';
import { CELL_SIZE, EYE_HEIGHT, HospitalLayout } from '../map/HospitalLayout';
import type { Pathfinder } from '../map/Pathfinder';
import type { OffscreenRenderClient } from '../render/OffscreenRenderClient';
import type { SignalBus } from '../signals/SignalBus';
import type { HospitalGeometryResult } from '../world/HospitalGeometryBuilder';

export const AXE_MELEE_RANGE = 2.0;

export function smoothStep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function lerpAngle(a: number, b: number, t: number): number {
  const diff = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + diff * t;
}

export interface CombatEndingState {
  hasWeapon: boolean;
  hasBrokenAxe: boolean;
  basementKeyDropped: boolean;
  hasBasementKey: boolean;
  selectedItemId: import('../../types/game').InventoryItemId | null;
  endingMode: EndingCinematicMode;
  endingTimer: number;
  endingDuration: number;
  jumpscareActive: boolean;
  jumpscareTimer: number;
  electrocuteFlash: boolean;
  exitDoorOpening: boolean;
  exitDoorAngle: number;
  shockDeathCause: DeathCause;
  eyeVisionActive: boolean;
  manualZoom: boolean;
  doorShakeImpulse: number;
  mainSparkOverride: number;
  hudEmitAccum: number;
}

export interface CombatEndingContext {
  state: CombatEndingState;
  player: PlayerController;
  doctor: DoctorAI;
  doctorRig: DoctorRig3D;
  camera: THREE.PerspectiveCamera;
  flashlight: THREE.SpotLight;
  layout: HospitalLayout;
  pathfinder: Pathfinder;
  audio: AudioEngine;
  signals: SignalBus;
  settings: GameSettings;
  worldGeom: HospitalGeometryResult | null;
  offscreenClient: OffscreenRenderClient | null;
  getActiveCanvas: () => HTMLCanvasElement | null;
  clearLockerTransitionForJumpscare: () => void;
  syncInventoryUI: () => void;
  emitNoise: (hudLevel: number, alertRadius: number, x?: number, z?: number, forcePriority?: boolean) => void;
  emitHud: () => void;
  onPlayerDied: (elapsedSeconds: number, cause: DeathCause) => void;
  onPlayerEscaped: (elapsedSeconds: number) => void;
}

export function canStrikeDoctorNow(ctx: CombatEndingContext): boolean {
  if (!ctx.state.hasWeapon || ctx.doctor.state === 'DEAD_RESPAWN') return false;
  const docDist = Math.hypot(ctx.doctor.x - ctx.player.x, ctx.doctor.z - ctx.player.z);
  return (
    docDist <= AXE_MELEE_RANGE &&
    ctx.pathfinder.hasLineOfSight(ctx.player.x, ctx.player.z, ctx.doctor.x, ctx.doctor.z)
  );
}

export function triggerFightBack(ctx: CombatEndingContext): void {
  ctx.audio.unlockAndStartAmbient(false);
  const st = ctx.state;
  if (!st.hasWeapon || st.endingMode !== 'none' || st.jumpscareActive || st.eyeVisionActive) {
    if (
      st.endingMode === 'none' &&
      !st.jumpscareActive &&
      !st.eyeVisionActive &&
      (st.selectedItemId === 'crowbar' || st.selectedItemId === 'broken_axe')
    ) {
      ctx.player.swingTimer = 0.42;
      ctx.audio.playSwingWhoosh(st.selectedItemId === 'crowbar');
      ctx.emitNoise(0.72, 11.5);
    }
    return;
  }

  if (st.selectedItemId !== 'weapon') {
    st.selectedItemId = 'weapon';
    ctx.syncInventoryUI();
  }

  const dist = Math.hypot(ctx.doctor.x - ctx.player.x, ctx.doctor.z - ctx.player.z);
  if (
    ctx.doctor.state === 'DEAD_RESPAWN' ||
    dist > AXE_MELEE_RANGE ||
    !ctx.pathfinder.hasLineOfSight(ctx.player.x, ctx.player.z, ctx.doctor.x, ctx.doctor.z)
  ) {
    ctx.player.swingTimer = 0.42;
    ctx.audio.playSwingWhoosh(false);
    ctx.emitNoise(0.72, 11.5);
    return;
  }

  ctx.player.swingTimer = 0.42;
  ctx.audio.playWeaponStrike();
  ctx.emitNoise(0.95, 18.0, ctx.player.x, ctx.player.z, true);
  st.doorShakeImpulse = Math.max(st.doorShakeImpulse, 0.52);
  ctx.doctor.strikeDown(!st.basementKeyDropped && !st.hasBasementKey, ctx.player.x, ctx.player.z);

  // Fire Axe snaps on impact into Broken Axe
  st.hasWeapon = false;
  st.hasBrokenAxe = true;
  st.selectedItemId = 'broken_axe';
  ctx.syncInventoryUI();
  ctx.signals.emit('axe:broken', { brokeAtX: ctx.player.x, brokeAtZ: ctx.player.z });
}

export function triggerJumpscare(ctx: CombatEndingContext): void {
  const st = ctx.state;
  if (st.jumpscareActive || st.endingMode !== 'none') return;
  ctx.clearLockerTransitionForJumpscare();
  st.jumpscareActive = true;
  st.jumpscareTimer = 1.35;
  ctx.player.isHiding = false;
  ctx.player.hidingLocker = null;
  ctx.player.resetMovementInputs();
  st.eyeVisionActive = false;
  ctx.doctorRig.root.visible = true;
  ctx.doctor.state = 'JUMPSCARE';
  ctx.audio.silenceGameplayLoops(0.035);
  ctx.audio.playJumpscare(ctx.settings.difficulty === 'nightmare');
  if (ctx.settings.vibration && navigator.vibrate) {
    navigator.vibrate([120, 40, 220]);
  }
  const activeDom = ctx.getActiveCanvas();
  if (activeDom && document.pointerLockElement === activeDom) {
    document.exitPointerLock();
  }
  ctx.emitHud();
}

export function updateProceduralEnding(
  ctx: CombatEndingContext,
  dt: number,
  timeAccum: number,
  elapsedSeconds: number,
): void {
  const st = ctx.state;
  st.endingTimer += dt;
  const t = Math.min(1, st.endingTimer / st.endingDuration);

  if (st.endingMode === 'escape_walk') {
    if (st.exitDoorOpening) {
      st.exitDoorAngle = THREE.MathUtils.damp(st.exitDoorAngle, Math.PI * 0.58, 5, dt);
      if (ctx.worldGeom?.exitDoorPivot) {
        ctx.worldGeom.exitDoorPivot.rotation.y = st.exitDoorAngle;
      }
    }
    const exitRec = ctx.layout.sceneLayout.objects.find((o) => o.type === 'exit');
    const startX = exitRec?.anchors?.escapeStartPoint?.x ?? 7.5 * CELL_SIZE;
    const startZ = exitRec?.anchors?.escapeStartPoint?.z ?? 14.3 * CELL_SIZE;
    const endX = exitRec?.anchors?.escapeEndPoint?.x ?? startX;
    const endZ = exitRec?.anchors?.escapeEndPoint?.z ?? 16.9 * CELL_SIZE;
    const baseY = exitRec?.y ?? 0;
    const smoothT = t * t * (3 - 2 * t);
    ctx.player.x = THREE.MathUtils.lerp(startX, endX, smoothT);
    ctx.player.z = THREE.MathUtils.lerp(startZ, endZ, smoothT);
    ctx.player.y = baseY + EYE_HEIGHT + Math.sin(t * 14) * 0.04;
    const walkYaw = (exitRec?.yaw ?? 0) + Math.PI;
    ctx.camera.position.set(ctx.player.x, ctx.player.y, ctx.player.z);
    ctx.camera.rotation.set(0.06, walkYaw, 0, 'YXZ');
    ctx.flashlight.intensity = 24 * (1 - t * 0.35);

    if (t >= 1) {
      st.endingMode = 'none';
      const sec = Math.floor(elapsedSeconds);
      ctx.signals.emit('ending:finished', {
        outcome: 'ESCAPED',
        cause: 'doctor',
        elapsedSeconds: sec,
      });
      ctx.onPlayerEscaped(sec);
    }
  } else if (st.endingMode === 'death_saw') {
    const fallHeight = THREE.MathUtils.lerp(EYE_HEIGHT, 0.42, smoothStep(0.0, 0.45, t));
    const slashBurst = Math.pow(Math.max(0, Math.sin(st.endingTimer * 7.8)), 3);
    const joltX = Math.sin(timeAccum * 42) * (0.02 + slashBurst * 0.055);
    const joltY = Math.cos(timeAccum * 36) * (0.015 + slashBurst * 0.045);

    const forwardX = Math.sin(ctx.player.yaw);
    const forwardZ = Math.cos(ctx.player.yaw);
    const loomDist = THREE.MathUtils.lerp(0.86, 0.68, Math.min(1, t * 1.4));
    ctx.doctorRig.root.position.set(
      ctx.player.x - forwardX * loomDist,
      ctx.player.floorY - 0.06,
      ctx.player.z - forwardZ * loomDist,
    );
    ctx.doctorRig.root.rotation.set(0, ctx.player.yaw, 0);

    ctx.camera.position.set(
      ctx.player.x + joltX,
      ctx.player.floorY + fallHeight + joltY,
      ctx.player.z,
    );
    const pitchLook = THREE.MathUtils.lerp(0.14, 0.4, smoothStep(0.0, 0.55, t)) + slashBurst * 0.14;
    const roll = Math.sin(st.endingTimer * 2.4) * 0.34 + slashBurst * Math.sin(timeAccum * 28) * 0.16;
    ctx.camera.rotation.set(pitchLook, ctx.player.yaw, roll, 'YXZ');
    const sawFov = THREE.MathUtils.lerp(56, 66, t);
    if (Math.abs(ctx.camera.fov - sawFov) > 0.25) {
      ctx.camera.fov = sawFov;
      ctx.camera.updateProjectionMatrix();
    }
    ctx.doctorRig.updateAnimation(dt, timeAccum, 0, 'CUTSCENE_SLASH', true);
    if (t >= 1) {
      st.endingMode = 'none';
      const sec = Math.floor(elapsedSeconds);
      ctx.signals.emit('ending:finished', {
        outcome: 'DEAD',
        cause: 'doctor',
        elapsedSeconds: sec,
      });
      ctx.onPlayerDied(sec, 'doctor');
    }
  } else if (st.endingMode === 'death_shock') {
    const et = st.endingTimer;
    if (t < 0.66) {
      const amp = 0.13 * (1 - t * 0.2);
      const sx = (Math.sin(et * 67) * 0.65 + (Math.random() - 0.5) * 0.7) * amp;
      const sy = (Math.cos(et * 53) * 0.6 + (Math.random() - 0.5) * 0.6) * amp;
      const sz = (Math.sin(et * 61 + 1.3) * 0.6 + (Math.random() - 0.5) * 0.6) * amp;
      ctx.camera.position.set(
        ctx.player.x + sx,
        ctx.player.floorY + EYE_HEIGHT * 0.86 + sy,
        ctx.player.z + sz,
      );
      const shockPitch = -0.14 + Math.sin(et * 44) * 0.32 + (Math.random() - 0.5) * 0.12;
      const shockYaw = ctx.player.yaw + Math.sin(et * 37) * 0.24;
      const shockRoll = Math.cos(et * 49) * 0.48 + (Math.random() - 0.5) * 0.14;
      ctx.camera.rotation.set(shockPitch, shockYaw, shockRoll, 'YXZ');

      ctx.camera.fov = 72 + Math.sin(et * 36) * 11;
      ctx.camera.updateProjectionMatrix();
      st.electrocuteFlash = Math.sin(et * 30) > -0.25;
      st.mainSparkOverride = st.electrocuteFlash ? 7.5 : 3.2;
      if (ctx.worldGeom?.mainDoorSparkMat) {
        ctx.worldGeom.mainDoorSparkMat.emissiveIntensity = st.mainSparkOverride;
      }
    } else {
      const dropT = smoothStep(0.66, 1.0, t);
      const fallY = THREE.MathUtils.lerp(EYE_HEIGHT * 0.86, 0.26, dropT);
      const trem = (1 - dropT) * 0.04;
      ctx.camera.position.set(
        ctx.player.x + Math.sin(et * 42) * trem,
        ctx.player.floorY + fallY,
        ctx.player.z + Math.cos(et * 38) * trem,
      );
      ctx.camera.rotation.set(
        THREE.MathUtils.lerp(0.18, 0.42, dropT),
        ctx.player.yaw,
        THREE.MathUtils.lerp(0.28, 0.46, dropT),
        'YXZ',
      );
      ctx.camera.fov = THREE.MathUtils.damp(ctx.camera.fov, 72, 8, dt);
      ctx.camera.updateProjectionMatrix();
      st.electrocuteFlash = false;
      st.mainSparkOverride = -1;
    }

    if (t >= 1) {
      st.endingMode = 'none';
      st.electrocuteFlash = false;
      st.mainSparkOverride = -1;
      const sec = Math.floor(elapsedSeconds);
      ctx.signals.emit('ending:finished', {
        outcome: 'DEAD',
        cause: 'electrocuted',
        elapsedSeconds: sec,
      });
      ctx.onPlayerDied(sec, 'electrocuted');
    }
  }
  st.hudEmitAccum += dt;
  if (st.hudEmitAccum >= 0.08) {
    st.hudEmitAccum = 0;
    ctx.emitHud();
  }
}
