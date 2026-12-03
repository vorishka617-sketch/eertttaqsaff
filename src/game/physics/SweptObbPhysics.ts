import * as THREE from 'three';
import type { CollisionSystem } from '../map/CollisionSystem';
import { getFloorHeightAt } from '../map/HospitalLayout';

export interface SweptObbHit {
  position: THREE.Vector3;
  normal: THREE.Vector3;
  collided: boolean;
  penetrationDepth: number;
}

const TEMP_CORNERS: THREE.Vector3[] = Array.from({ length: 5 }, () => new THREE.Vector3());
const TEMP_OUT = { x: 0, z: 0 };

/**
 * Deterministic lightweight swept-OBB + multi-sphere collision solver for TypeScript browser preview,
 * mirroring Rapier3D RigidBody/Collider containment against walls, closed doors, floors, and props.
 */
export function resolveSweptObbPosition(
  targetPos: THREE.Vector3,
  quat: THREE.Quaternion,
  halfExtents: readonly [number, number, number],
  collision: CollisionSystem,
): SweptObbHit {
  const [hx, hy, hz] = halfExtents;
  const sphereRadius = Math.max(0.055, Math.min(0.24, Math.hypot(hx, hz) * 0.72));

  // Sample 5 representative OBB points: center + 4 horizontal diagonal corners in world space
  TEMP_CORNERS[0].set(0, 0, 0);
  TEMP_CORNERS[1].set(hx, 0, hz).applyQuaternion(quat);
  TEMP_CORNERS[2].set(-hx, 0, hz).applyQuaternion(quat);
  TEMP_CORNERS[3].set(hx, 0, -hz).applyQuaternion(quat);
  TEMP_CORNERS[4].set(-hx, 0, -hz).applyQuaternion(quat);

  let resolvedX = targetPos.x;
  let resolvedY = targetPos.y;
  let resolvedZ = targetPos.z;
  let collided = false;
  let maxPen = 0;
  let normX = 0;
  let normY = 0;
  let normZ = 0;

  for (let i = 0; i < TEMP_CORNERS.length; i++) {
    const c = TEMP_CORNERS[i];
    const probeX = resolvedX + c.x;
    const probeZ = resolvedZ + c.z;
    const sampleR = i === 0 ? sphereRadius : 0.045;
    collision.resolveCircleCollision(
      probeX,
      probeZ,
      sampleR,
      { ignoreClosedDoors: false, skipStaticProps: false },
      TEMP_OUT,
    );
    const dx = TEMP_OUT.x - probeX;
    const dz = TEMP_OUT.z - probeZ;
    const mag = Math.hypot(dx, dz);
    if (mag > 1e-4) {
      resolvedX += dx;
      resolvedZ += dz;
      collided = true;
      if (mag > maxPen) {
        maxPen = mag;
        normX = dx / mag;
        normZ = dz / mag;
        normY = 0;
      }
    }
  }

  // Floor & ceiling Y containment
  const floorY = getFloorHeightAt(resolvedX, resolvedZ);
  const minCenterY = floorY + Math.max(0.05, hy * 0.85);
  const maxCenterY = floorY + 2.85 - hy;
  if (resolvedY < minCenterY) {
    const pen = minCenterY - resolvedY;
    resolvedY = minCenterY;
    collided = true;
    if (pen >= maxPen) {
      maxPen = pen;
      normX = 0;
      normY = 1;
      normZ = 0;
    }
  } else if (resolvedY > maxCenterY) {
    const pen = resolvedY - maxCenterY;
    resolvedY = maxCenterY;
    collided = true;
    if (pen >= maxPen) {
      maxPen = pen;
      normX = 0;
      normY = -1;
      normZ = 0;
    }
  }

  return {
    position: new THREE.Vector3(resolvedX, resolvedY, resolvedZ),
    normal: new THREE.Vector3(normX, normY, normZ),
    collided,
    penetrationDepth: maxPen,
  };
}
