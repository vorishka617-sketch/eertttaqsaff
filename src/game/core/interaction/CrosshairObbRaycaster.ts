import * as THREE from 'three';
import type { SceneObjectRecord } from '../../../types/editor';
import type { InteractableItem } from '../../../types/game';
import { getCabinetVariantMeta, getDecorVariantMeta, getTypeDefaultMeta } from '../../editor/ObjectSyncEngine';
import { DOOR_OPENING_WIDTH } from '../../map/HospitalLayout';
import { isRayBlockedByWall, MAX_RAY_DIST, type InteractionContext } from './InteractionTypes';

interface ObbSpec {
  cx: number;
  cy: number;
  cz: number;
  hx: number;
  hy: number;
  hz: number;
  yaw: number;
}

const TMP_HIT = new THREE.Vector3();

/**
 * Analytic Slab Ray-vs-OBB intersection (rotated around Y by `yaw`).
 * Returns entry distance along `dir` in `[0, maxDist]` or `-1` if missed.
 */
export function intersectRayObb(
  origin: THREE.Vector3,
  dir: THREE.Vector3,
  maxDist: number,
  cx: number,
  cy: number,
  cz: number,
  hx: number,
  hy: number,
  hz: number,
  yaw: number,
): number {
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);

  const rx = origin.x - cx;
  const ry = origin.y - cy;
  const rz = origin.z - cz;

  // Transform ray origin & direction into OBB local space (inverse Y rotation)
  const ox = rx * cosY - rz * sinY;
  const oy = ry;
  const oz = rx * sinY + rz * cosY;

  const dx = dir.x * cosY - dir.z * sinY;
  const dy = dir.y;
  const dz = dir.x * sinY + dir.z * cosY;

  let tMin = 0;
  let tMax = maxDist;

  // X slab
  if (Math.abs(dx) < 1e-6) {
    if (ox < -hx || ox > hx) return -1;
  } else {
    const inv = 1 / dx;
    let t1 = (-hx - ox) * inv;
    let t2 = (hx - ox) * inv;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return -1;
  }

  // Y slab
  if (Math.abs(dy) < 1e-6) {
    if (oy < -hy || oy > hy) return -1;
  } else {
    const inv = 1 / dy;
    let t1 = (-hy - oy) * inv;
    let t2 = (hy - oy) * inv;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return -1;
  }

  // Z slab
  if (Math.abs(dz) < 1e-6) {
    if (oz < -hz || oz > hz) return -1;
  } else {
    const inv = 1 / dz;
    let t1 = (-hz - oz) * inv;
    let t2 = (hz - oz) * inv;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return -1;
  }

  return tMin >= 0 && tMin <= maxDist ? tMin : -1;
}

function getFallbackTriggerSpec(item: InteractableItem, rec?: SceneObjectRecord) {
  if (rec?.trigger) return rec.trigger;
  if (item.type === 'cabinet') {
    return getCabinetVariantMeta(rec?.variant?.cabinetStyle ?? 'hinged').trigger;
  }
  if (item.type === 'decor') {
    return getDecorVariantMeta(rec?.variant?.decorStyle).trigger;
  }
  return getTypeDefaultMeta(item.type).trigger;
}

function getObbPriorityBias(type: InteractableItem['type']): number {
  if (type === 'door' || type === 'basement_door') return -0.05;
  if (type === 'cabinet' || type === 'locker' || type === 'decor') return 0.04;
  return -0.08;
}

function collectItemObbs(
  item: InteractableItem,
  rec: SceneObjectRecord | undefined,
  ctx: InteractionContext,
  out: ObbSpec[],
): void {
  out.length = 0;
  const yaw = item.facingAngle ?? rec?.yaw ?? 0;
  const sx = Math.max(0.25, rec?.scale?.x ?? 1);
  const sy = Math.max(0.25, rec?.scale?.y ?? 1);
  const sz = Math.max(0.25, rec?.scale?.z ?? 1);
  const baseY = item.y ?? rec?.y ?? 0;

  if (item.type === 'door' || item.type === 'basement_door') {
    const simDoor = ctx.getSimDoors().get(item.id);
    const doorYaw = simDoor?.facingAngle ?? yaw;
    const isOpen = simDoor ? simDoor.isOpen : Boolean(item.isOpen);
    const curAngle = simDoor ? simDoor.currentAngle : isOpen ? Math.PI * 0.48 : 0;

    // 1. Static doorway threshold OBB so both open and closed doors hit cleanly from both sides
    out.push({
      cx: item.x,
      cy: baseY + 1.18 * sy,
      cz: item.z,
      hx: (DOOR_OPENING_WIDTH * 0.5 + 0.04) * sx,
      hy: 1.2 * sy,
      hz: 0.3 * sz,
      yaw: doorYaw,
    });

    // 2. Swung door leaf OBB when open or animating
    if (Math.abs(curAngle) > 0.06) {
      const dW = (DOOR_OPENING_WIDTH - 0.04) * sx;
      const halfW = dW * 0.5;
      const lx = -halfW + halfW * Math.cos(curAngle);
      const lz = -halfW * Math.sin(curAngle);
      const cosY = Math.cos(doorYaw);
      const sinY = Math.sin(doorYaw);
      out.push({
        cx: item.x + lx * cosY + lz * sinY,
        cy: baseY + 1.18 * sy,
        cz: item.z - lx * sinY + lz * cosY,
        hx: halfW + 0.05,
        hy: 1.18 * sy,
        hz: 0.22,
        yaw: doorYaw + curAngle,
      });
    }
    return;
  }

  const trig = getFallbackTriggerSpec(item, rec);
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const offX = trig.offsetX * sx;
  const offZ = trig.offsetZ * sz;

  out.push({
    cx: item.x + offX * cosY + offZ * sinY,
    cy: baseY + trig.offsetY * sy,
    cz: item.z - offX * sinY + offZ * cosY,
    hx: Math.max(0.24, trig.sizeX * 0.5 * sx),
    hy: Math.max(0.24, trig.sizeY * 0.5 * sy),
    hz: Math.max(0.24, trig.sizeZ * 0.5 * sz),
    yaw,
  });
}

export function findDroppedBodyHit(
  ctx: InteractionContext,
  origin: THREE.Vector3,
  dir: THREE.Vector3,
): { item: InteractableItem; dist: number } | null {
  const bodies = ctx.physicalGrab.getDroppedBodies();
  let bestItem: InteractableItem | null = null;
  let bestDist = MAX_RAY_DIST;
  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i];
    if (b.item.collected) continue;
    const t = intersectRayObb(
      origin,
      dir,
      bestDist,
      b.position.x,
      b.position.y,
      b.position.z,
      Math.max(0.28, b.spec.halfExtents[0] + 0.14),
      Math.max(0.28, b.spec.halfExtents[1] + 0.14),
      Math.max(0.28, b.spec.halfExtents[2] + 0.14),
      0,
    );
    if (t < 0) continue;
    TMP_HIT.copy(origin).addScaledVector(dir, t);
    if (isRayBlockedByWall(origin, TMP_HIT, ctx.collision)) continue;
    bestDist = t;
    bestItem = b.item;
  }
  return bestItem ? { item: bestItem, dist: bestDist } : null;
}

const SCRATCH_OBBS: ObbSpec[] = [];

export function findSynchronousObbRayHit(
  ctx: InteractionContext,
  origin: THREE.Vector3,
  dir: THREE.Vector3,
): { item: InteractableItem; dist: number } | null {
  const recMap = new Map<string, SceneObjectRecord>();
  const sceneObjs = ctx.layout.sceneLayout?.objects;
  if (sceneObjs) {
    for (let i = 0; i < sceneObjs.length; i++) {
      recMap.set(sceneObjs[i].id, sceneObjs[i]);
    }
  }

  let bestItem: InteractableItem | null = null;
  let bestScore = Infinity;
  let bestDist = MAX_RAY_DIST;

  for (let i = 0; i < ctx.interactables.length; i++) {
    const it = ctx.interactables[i];
    if (it.type === 'creaking_floor') continue;
    if (it.collected && it.type !== 'cabinet') continue;
    if (it.type === 'basement_key' && !ctx.state.basementKeyDropped) continue;
    if (Math.abs((it.y ?? 0) - origin.y) > 3.8) continue;

    const dx = it.x - origin.x;
    const dz = it.z - origin.z;
    if (dx * dx + dz * dz > (MAX_RAY_DIST + 1.8) * (MAX_RAY_DIST + 1.8)) continue;

    collectItemObbs(it, recMap.get(it.id), ctx, SCRATCH_OBBS);
    let hitT = -1;
    for (let k = 0; k < SCRATCH_OBBS.length; k++) {
      const obb = SCRATCH_OBBS[k];
      const t = intersectRayObb(
        origin,
        dir,
        MAX_RAY_DIST,
        obb.cx,
        obb.cy,
        obb.cz,
        obb.hx,
        obb.hy,
        obb.hz,
        obb.yaw,
      );
      if (t >= 0 && (hitT < 0 || t < hitT)) {
        hitT = t;
      }
    }
    if (hitT < 0) continue;

    TMP_HIT.copy(origin).addScaledVector(dir, hitT);
    if (isRayBlockedByWall(origin, TMP_HIT, ctx.collision)) continue;

    const score = hitT + getObbPriorityBias(it.type);
    if (score < bestScore) {
      bestScore = score;
      bestDist = hitT;
      bestItem = it;
    }
  }

  return bestItem ? { item: bestItem, dist: bestDist } : null;
}
