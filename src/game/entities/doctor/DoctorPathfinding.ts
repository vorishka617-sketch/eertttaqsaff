import * as THREE from 'three';
import type { AiNoiseConfig } from '../../../types/editor';
import type { CollisionSystem } from '../../map/CollisionSystem';
import type { HospitalLayout } from '../../map/HospitalLayout';
import type { Pathfinder } from '../../map/Pathfinder';
import type { Door3D } from '../../world/HospitalGeometryBuilder';
import type { DoctorContext } from '../DoctorAI';

export interface DoctorNavState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  targetX: number;
  targetZ: number;
  waypointX: number;
  waypointZ: number;
  pathTimer: number;
  stuckTimer: number;
  breachingDoor: Door3D | null;
  state: string;
}

export function stepDoctorNavigation(
  nav: DoctorNavState,
  dt: number,
  speed: number,
  noiseConfig: AiNoiseConfig,
  layout: HospitalLayout,
  collision: CollisionSystem,
  pathfinder: Pathfinder,
  collisionOut: { x: number; z: number },
  pathOut: { x: number; z: number },
  ctx: DoctorContext,
): { breaching: boolean } {
  const distToWaypoint = Math.hypot(nav.waypointX - nav.x, nav.waypointZ - nav.z);
  if (distToWaypoint < 0.85) {
    nav.pathTimer = 0;
  } else {
    nav.pathTimer -= dt;
  }

  if (nav.pathTimer <= 0) {
    nav.pathTimer = nav.state === 'CHASE' ? 0.16 : 0.32;
    if (pathfinder.hasBodyLineOfSight(nav.x, nav.z, nav.targetX, nav.targetZ, 0.34)) {
      nav.waypointX = nav.targetX;
      nav.waypointZ = nav.targetZ;
    } else {
      const next = pathfinder.findPathNextTarget(
        nav.x,
        nav.z,
        nav.targetX,
        nav.targetZ,
        ctx.basementUnlocked,
        pathOut,
      );
      nav.waypointX = next.x;
      nav.waypointZ = next.z;
    }
  }

  let blockedDoor: Door3D | null = null;
  const moveDx = nav.waypointX - nav.x;
  const moveDz = nav.waypointZ - nav.z;
  const moveLen = Math.hypot(moveDx, moveDz) || 1;
  for (const door of ctx.doors.values()) {
    if (door.isOpen) continue;
    if (Math.abs((door.worldPos.y ?? 0) - nav.y) > 2.0) continue;
    const dxDoor = door.worldPos.x - nav.x;
    const dzDoor = door.worldPos.z - nav.z;
    const distSqDoor = dxDoor * dxDoor + dzDoor * dzDoor;
    const maxRadiusSq = door.isLocked ? (door.isBasementEntry && !ctx.basementUnlocked ? 1.35 * 1.35 : 1.55 * 1.55) : 1.65 * 1.65;
    if (distSqDoor < maxRadiusSq) {
      if (door.isLocked) {
        if (door.isBasementEntry && !ctx.basementUnlocked) {
          const doorDirDot = (dxDoor * moveDx + dzDoor * moveDz) / (Math.sqrt(distSqDoor) * moveLen + 1e-4);
          if (doorDirDot < 0.35 && nav.state !== 'RESTORE_LIGHTS') continue;
        }
        blockedDoor = door;
        break;
      } else {
        const item = ctx.interactableById.get(door.id);
        if (item) ctx.onOpenUnlockedDoor(door, item);
      }
    }
  }

  if (blockedDoor) {
    const door = blockedDoor;
    if (door.isBasementEntry && !ctx.basementUnlocked) {
      if (nav.state !== 'CHASE') {
        const fallbackPt = layout.patrolPoints.find((pt) => Math.hypot(pt.x - nav.x, pt.z - nav.z) > 2.5) ?? layout.patrolPoints[0];
        nav.state = 'PATROL';
        nav.targetX = fallbackPt.x;
        nav.targetZ = fallbackPt.z;
        nav.pathTimer = 0;
      }
    } else {
      nav.breachingDoor = door;
      nav.speed = 0;

      const targetYaw = Math.atan2(door.worldPos.x - nav.x, door.worldPos.z - nav.z);
      let diff = targetYaw - nav.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      nav.yaw += diff * Math.min(1, dt * 8);

      door.breachProgress += dt;
      const playerToDoorDist = Math.hypot(door.worldPos.x - ctx.playerX, door.worldPos.z - ctx.playerZ);

      if (door.breachProgress >= door.nextBashSoundAt) {
        door.nextBashSoundAt = door.breachProgress + 0.85;
        door.bashShake = 1.0;
        ctx.onDoorBreachStep(door, playerToDoorDist);
      }

      if (door.breachProgress >= door.breachRequired) {
        const item = ctx.interactableById.get(door.id);
        if (item) ctx.onDoorBreachComplete(door, item);
        nav.breachingDoor = null;
      }
      return { breaching: true };
    }
  } else {
    nav.breachingDoor = null;
  }

  const dx = nav.waypointX - nav.x;
  const dz = nav.waypointZ - nav.z;
  const wDist = Math.hypot(dx, dz);
  if (wDist > 0.05) {
    let moveDirX = dx / wDist;
    let moveDirZ = dz / wDist;

    const whiskerAngles = [0, 0.42, -0.42, 0.84, -0.84, 1.25, -1.25];
    const baseAngle = Math.atan2(moveDirX, moveDirZ);
    const probeDist = 0.72 * Math.max(0.4, Math.min(2.0, noiseConfig.obstacleAvoidanceStrength));

    for (const offsetAngle of whiskerAngles) {
      const testAngle = baseAngle + offsetAngle;
      const probeX = nav.x + Math.sin(testAngle) * probeDist;
      const probeZ = nav.z + Math.cos(testAngle) * probeDist;
      if (!collision.isCircleBlocked(probeX, probeZ, 0.42, { ignoreClosedDoors: true, skipStaticProps: false })) {
        moveDirX = Math.sin(testAngle);
        moveDirZ = Math.cos(testAngle);
        break;
      }
    }

    const prevX = nav.x;
    const prevZ = nav.z;
    const resolved = collision.resolveCircleCollision(
      nav.x + moveDirX * speed * dt,
      nav.z + moveDirZ * speed * dt,
      0.42,
      { ignoreClosedDoors: true, skipStaticProps: false },
      collisionOut,
    );
    nav.x = resolved.x;
    nav.z = resolved.z;

    const movedX = nav.x - prevX;
    const movedZ = nav.z - prevZ;
    const movedDist = Math.hypot(movedX, movedZ);

    if (speed > 1.0 && movedDist < speed * dt * 0.28) {
      nav.stuckTimer += dt;
      if (nav.stuckTimer > 0.65) {
        const unstickAngle = nav.yaw + (Math.random() < 0.5 ? Math.PI / 2 : -Math.PI / 2);
        nav.x += Math.sin(unstickAngle) * 0.12;
        nav.z += Math.cos(unstickAngle) * 0.12;
        nav.pathTimer = 0;
        nav.stuckTimer = 0;
      }
    } else {
      nav.stuckTimer = Math.max(0, nav.stuckTimer - dt * 2.0);
    }

    nav.speed = dt > 1e-4 ? Math.min(speed * 1.1, movedDist / dt) : speed;

    const targetYaw =
      movedDist > speed * dt * 0.25 ? Math.atan2(movedX, movedZ) : Math.atan2(moveDirX, moveDirZ);
    let diff = targetYaw - nav.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    nav.yaw += diff * Math.min(1, dt * 11);
  } else {
    nav.speed = 0;
  }

  return { breaching: false };
}
