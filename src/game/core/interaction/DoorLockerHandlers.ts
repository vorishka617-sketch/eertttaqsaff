import * as THREE from 'three';
import type { InteractableItem } from '../../../types/game';
import {
  DOOR_OPENING_WIDTH,
  EYE_HEIGHT,
  getFloorHeightAt,
} from '../../map/HospitalLayout';
import type { Door3D, Locker3D } from '../../world/HospitalGeometryBuilder';
import { lerpAngle, smoothStep } from '../EngineCombatAndEndings';
import { updateCrosshairRaycast } from './CrosshairRaycast';
import type { InteractionContext } from './InteractionTypes';

function pushPlayerClearOfDoorway(ctx: InteractionContext, door: Door3D, targetPush = 0.48): void {
  const dx = ctx.player.x - door.worldPos.x;
  const dz = ctx.player.z - door.worldPos.z;
  const cosY = Math.cos(door.facingAngle);
  const sinY = Math.sin(door.facingAngle);
  const lx = dx * cosY - dz * sinY;
  const lz = dx * sinY + dz * cosY;
  if (Math.abs(lx) < DOOR_OPENING_WIDTH * 0.5 + 0.12 && Math.abs(lz) < targetPush) {
    const side = lz >= 0 ? 1 : -1;
    const targetLz = side * (targetPush + 0.02);
    const wx = door.worldPos.x + lx * cosY + targetLz * sinY;
    const wz = door.worldPos.z - lx * sinY + targetLz * cosY;
    const pushed = ctx.collision.resolveCircleCollision(
      wx,
      wz,
      0.34,
      { ignoreClosedDoors: true },
      ctx.tempCollisionOut,
    );
    ctx.player.x = pushed.x;
    ctx.player.z = pushed.z;
  }
}

export function toggleStandardDoor(
  ctx: InteractionContext,
  door: Door3D,
  item: InteractableItem,
  byDoctor = false,
): void {
  if (door.isOpen) {
    pushPlayerClearOfDoorway(ctx, door, 0.45);
  }
  door.isOpen = !door.isOpen;
  item.isOpen = door.isOpen;
  door.targetAngle = door.isOpen ? Math.PI * 0.48 : 0;
  ctx.layout.setDoorOpen(door.col, door.row, door.isOpen, door.id);
  ctx.offscreenClient?.sendCommand({
    type: 'doorState',
    id: door.id,
    isOpen: door.isOpen,
    isLocked: door.isLocked,
    lockTimer: door.lockTimer,
    breachProgress: door.breachProgress,
    targetAngle: door.targetAngle,
  });
  ctx.audio.playDoorToggle(door.isOpen);
  if (!byDoctor) {
    ctx.emitNoise(0.56, 9.5, door.worldPos.x, door.worldPos.z);
  }
  updateCrosshairRaycast(ctx, true);
  ctx.emitHud();
}

export function toggleDoorLock(ctx: InteractionContext): void {
  if (
    ctx.state.wakeUpActive ||
    ctx.state.endingMode !== 'none' ||
    ctx.state.jumpscareActive ||
    ctx.state.lockerTransition ||
    ctx.player.isHiding
  ) {
    return;
  }
  updateCrosshairRaycast(ctx, true);
  const item = ctx.state.crosshairItem;
  if (!item || (item.type !== 'door' && item.type !== 'basement_door')) return;
  const door = ctx.getSimDoors().get(item.id);
  if (!door) return;

  if (item.type === 'basement_door' && !ctx.state.basementUnlocked) {
    ctx.audio.playLockedRattle();
    door.padlockSwingVel += 1.4;
    ctx.setStatus('Сначала отоприте подвал Ключом от подвала [E]', 2.2);
    return;
  }

  const wasOpen = door.isOpen;
  if (wasOpen) {
    pushPlayerClearOfDoorway(ctx, door, 0.48);
    door.isOpen = false;
    item.isOpen = false;
    door.targetAngle = 0;
    ctx.layout.setDoorOpen(door.col, door.row, false, door.id);
    door.isLocked = true;
  } else {
    door.isLocked = !door.isLocked;
  }

  item.isLocked = door.isLocked;
  door.lockTimer = door.isLocked ? 12 : 0;
  door.breachProgress = 0;
  door.nextBashSoundAt = 0;
  door.padlockSwingVel += wasOpen ? -2.8 : door.isLocked ? -1.8 : 2.6;
  door.lockLedMat.color.setHex(door.isLocked ? (door.isBasementEntry ? 0xf59e0b : 0xef4444) : 0x22c55e);
  door.lockLedMat.emissive.setHex(door.isLocked ? (door.isBasementEntry ? 0xd97706 : 0xef4444) : 0x16a34a);
  ctx.offscreenClient?.sendCommand({
    type: 'doorState',
    id: door.id,
    isOpen: door.isOpen,
    isLocked: door.isLocked,
    lockTimer: door.lockTimer,
    breachProgress: door.breachProgress,
    targetAngle: door.targetAngle,
  });
  if (wasOpen) {
    ctx.audio.playDoorToggle(false);
    ctx.audio.playDoorLockToggle(true);
    ctx.emitNoise(0.65, 11.0, door.worldPos.x, door.worldPos.z);
  } else {
    ctx.audio.playDoorLockToggle(door.isLocked);
    ctx.emitNoise(0.42, 6.8, door.worldPos.x, door.worldPos.z);
  }
  ctx.signals.emit('door:locked', { doorId: door.id, locked: door.isLocked });
  updateCrosshairRaycast(ctx, true);
  ctx.emitHud();
}

export function startLockerEnter(ctx: InteractionContext, l: Locker3D): void {
  const fwdX = Math.sin(l.facingAngle);
  const fwdZ = Math.cos(l.facingAngle);
  const sz = l.scaleZ ?? 1;
  const frontPos = ctx.collision.resolveCircleCollision(
    l.worldPos.x + fwdX * 0.92 * sz,
    l.worldPos.z + fwdZ * 0.92 * sz,
    0.34,
    { exemptLockerId: l.id },
  );
  const endX = l.worldPos.x - fwdX * 0.08 * sz;
  const endZ = l.worldPos.z - fwdZ * 0.08 * sz;
  const endY = getFloorHeightAt(endX, endZ) + 1.6;
  const spottedInside = ctx.doctor.state === 'CHASE' && ctx.doctor.hasLOS;

  ctx.player.crouchToggled = false;
  ctx.player.isCrouching = false;
  ctx.player.resetMovementInputs();
  ctx.state.manualZoom = false;

  l.doorAutoCloseTimer = 0;
  l.targetDoorAngle = -1.48;
  ctx.offscreenClient?.sendCommand({
    type: 'lockerState',
    id: l.id,
    targetDoorAngle: l.targetDoorAngle,
    doorAutoCloseTimer: l.doorAutoCloseTimer,
  });
  ctx.audio.playLockerEnter(true);
  ctx.emitNoise(0.52, 8.0, l.worldPos.x, l.worldPos.z);

  ctx.state.lockerTransition = {
    mode: 'entering',
    locker: l,
    timer: 0,
    duration: 0.68,
    startX: ctx.player.x,
    startY: ctx.player.y,
    startZ: ctx.player.z,
    startYaw: ctx.player.yaw,
    startPitch: ctx.player.pitch,
    frontX: frontPos.x,
    frontZ: frontPos.z,
    endX,
    endY,
    endZ,
    endYaw: l.facingAngle + Math.PI,
    endPitch: 0,
    spottedInside,
    doorStageDone: false,
  };
  ctx.emitHud();
}

export function startLockerExit(ctx: InteractionContext, l: Locker3D): void {
  const fwdX = Math.sin(l.facingAngle);
  const fwdZ = Math.cos(l.facingAngle);
  const sz = l.scaleZ ?? 1;
  const frontPos = ctx.collision.resolveCircleCollision(
    l.worldPos.x + fwdX * 0.68 * sz,
    l.worldPos.z + fwdZ * 0.68 * sz,
    0.34,
    { exemptLockerId: l.id },
  );
  const resolvedExit = ctx.collision.resolveCircleCollision(
    l.worldPos.x + fwdX * 1.15 * sz,
    l.worldPos.z + fwdZ * 1.15 * sz,
    0.34,
    { exemptLockerId: l.id },
  );
  const endY = getFloorHeightAt(resolvedExit.x, resolvedExit.z) + EYE_HEIGHT;
  const baseYaw = l.facingAngle + Math.PI;

  ctx.player.isHiding = false;
  ctx.player.hidingLocker = null;
  ctx.player.resetMovementInputs();
  ctx.state.manualZoom = false;
  l.playerSpottedInside = false;
  l.doorAutoCloseTimer = 0;
  l.targetDoorAngle = -1.52;
  ctx.offscreenClient?.sendCommand({
    type: 'lockerState',
    id: l.id,
    targetDoorAngle: l.targetDoorAngle,
    doorAutoCloseTimer: l.doorAutoCloseTimer,
  });
  ctx.audio.playLockerEnter(false);
  ctx.emitNoise(0.52, 8.0, l.worldPos.x, l.worldPos.z);

  ctx.state.lockerTransition = {
    mode: 'exiting',
    locker: l,
    timer: 0,
    duration: 0.66,
    startX: ctx.player.x,
    startY: ctx.player.y,
    startZ: ctx.player.z,
    startYaw: baseYaw + ctx.player.lockerYawOffset,
    startPitch: ctx.player.lockerPitchOffset,
    frontX: frontPos.x,
    frontZ: frontPos.z,
    endX: resolvedExit.x,
    endY,
    endZ: resolvedExit.z,
    endYaw: baseYaw,
    endPitch: 0,
    spottedInside: false,
    doorStageDone: false,
  };
  ctx.emitHud();
}

export function updateLockerTransition(ctx: InteractionContext, dt: number): void {
  const tr = ctx.state.lockerTransition;
  if (!tr) return;
  tr.timer += dt;
  const p = Math.min(1, tr.timer / tr.duration);
  const l = tr.locker;

  if (tr.mode === 'entering') {
    const u1 = smoothStep(0.0, 0.28, p);
    const u2 = smoothStep(0.24, 0.72, p);
    const x1 = THREE.MathUtils.lerp(tr.startX, tr.frontX, u1);
    const z1 = THREE.MathUtils.lerp(tr.startZ, tr.frontZ, u1);
    ctx.player.x = THREE.MathUtils.lerp(x1, tr.endX, u2);
    ctx.player.z = THREE.MathUtils.lerp(z1, tr.endZ, u2);
    ctx.player.floorY = getFloorHeightAt(ctx.player.x, ctx.player.z);
    ctx.player.y = THREE.MathUtils.lerp(tr.startY, tr.endY, smoothStep(0.08, 0.72, p));

    const lookT = smoothStep(0.12, 0.7, p);
    ctx.player.yaw = lerpAngle(tr.startYaw, tr.endYaw, lookT);
    ctx.player.pitch = THREE.MathUtils.lerp(tr.startPitch, tr.endPitch, lookT);

    if (!tr.doorStageDone && p >= 0.66) {
      tr.doorStageDone = true;
      l.targetDoorAngle = -0.14;
      ctx.offscreenClient?.sendCommand({
        type: 'lockerState',
        id: l.id,
        targetDoorAngle: l.targetDoorAngle,
        doorAutoCloseTimer: l.doorAutoCloseTimer,
      });
    }

    ctx.camera.position.set(ctx.player.x, ctx.player.y, ctx.player.z);
    ctx.camera.rotation.set(ctx.player.pitch, ctx.player.yaw, 0, 'YXZ');

    if (p >= 1) {
      ctx.player.isHiding = true;
      ctx.player.hidingLocker = l;
      ctx.player.lockerYawOffset = 0;
      ctx.player.lockerPitchOffset = 0;
      ctx.player.x = tr.endX;
      ctx.player.y = tr.endY;
      ctx.player.z = tr.endZ;
      ctx.player.yaw = tr.endYaw;
      ctx.player.pitch = 0;
      l.playerSpottedInside = tr.spottedInside;
      ctx.state.lockerTransition = null;
      ctx.signals.emit('locker:changed', { hiding: true, lockerId: l.id });
      if (l.playerSpottedInside) {
        ctx.doctor.state = 'OPEN_LOCKER';
        ctx.doctor.targetLocker = l;
        ctx.setStatus('Врач ВИДЕЛ, как вы залезли в этот шкаф!', 2.4);
      }
      ctx.emitHud();
    }
  } else {
    const lookT = smoothStep(0.0, 0.36, p);
    ctx.player.yaw = lerpAngle(tr.startYaw, tr.endYaw, lookT);
    ctx.player.pitch = THREE.MathUtils.lerp(tr.startPitch, tr.endPitch, lookT);

    const u1 = smoothStep(0.24, 0.56, p);
    const u2 = smoothStep(0.46, 0.88, p);
    const x1 = THREE.MathUtils.lerp(tr.startX, tr.frontX, u1);
    const z1 = THREE.MathUtils.lerp(tr.startZ, tr.frontZ, u1);
    ctx.player.x = THREE.MathUtils.lerp(x1, tr.endX, u2);
    ctx.player.z = THREE.MathUtils.lerp(z1, tr.endZ, u2);
    ctx.player.floorY = getFloorHeightAt(ctx.player.x, ctx.player.z);
    ctx.player.y = THREE.MathUtils.lerp(tr.startY, tr.endY, smoothStep(0.24, 0.88, p));

    if (!tr.doorStageDone && p >= 0.72) {
      tr.doorStageDone = true;
      l.targetDoorAngle = 0;
      ctx.offscreenClient?.sendCommand({
        type: 'lockerState',
        id: l.id,
        targetDoorAngle: 0,
        doorAutoCloseTimer: l.doorAutoCloseTimer,
      });
    }

    ctx.camera.position.set(ctx.player.x, ctx.player.y, ctx.player.z);
    ctx.camera.rotation.set(ctx.player.pitch, ctx.player.yaw, 0, 'YXZ');

    if (p >= 1) {
      ctx.player.x = tr.endX;
      ctx.player.z = tr.endZ;
      ctx.player.floorY = getFloorHeightAt(tr.endX, tr.endZ);
      ctx.player.y = tr.endY;
      ctx.player.yaw = tr.endYaw;
      ctx.player.pitch = 0;
      ctx.state.lockerTransition = null;
      ctx.signals.emit('locker:changed', { hiding: false, lockerId: null });
      ctx.emitHud();
    }
  }
}
