import * as THREE from 'three';
import type { InteractableItem } from '../../types/game';
import { applyDoorPadlockPose } from '../world/InteractablesGeometryBuilder';
import type { HospitalGeometryResult } from '../world/HospitalGeometryBuilder';
import {
  applyCabinetOpenPose,
  updateAnimatedDecorEntries,
} from '../world/PropsAndFurnitureBuilder';
import type { RenderWorkerOutMsg } from './RenderProtocol';

export interface WorkerRaycastState {
  raycaster: THREE.Raycaster;
  rayOrigin: THREE.Vector3;
  rayDir: THREE.Vector3;
  rayCandidates: THREE.Object3D[];
  rayHits: THREE.Intersection[];
  accum: number;
  lastSentHitId: string | null | undefined;
  lastSentHx: number;
  lastSentHy: number;
  lastSentHz: number;
}

export function createWorkerRaycastState(): WorkerRaycastState {
  return {
    raycaster: new THREE.Raycaster(),
    rayOrigin: new THREE.Vector3(),
    rayDir: new THREE.Vector3(),
    rayCandidates: [],
    rayHits: [],
    accum: 0,
    lastSentHitId: undefined,
    lastSentHx: 0,
    lastSentHy: 0,
    lastSentHz: 0,
  };
}

function isHierarchyVisible(obj: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (!cur.visible) return false;
    cur = cur.parent;
  }
  return true;
}

export function runWorkerRaycast(
  state: WorkerRaycastState,
  camera: THREE.PerspectiveCamera,
  worldGeom: HospitalGeometryResult,
  interactableById: Map<string, InteractableItem>,
  force: boolean,
  postOut: (msg: RenderWorkerOutMsg) => void,
): void {
  if (!force && state.accum < 0.05) return;
  state.accum = 0;

  camera.updateMatrixWorld();
  camera.getWorldPosition(state.rayOrigin);
  camera.getWorldDirection(state.rayDir);
  state.raycaster.set(state.rayOrigin, state.rayDir);
  state.raycaster.far = 3.6;

  state.rayCandidates.length = 0;
  const allTargets = worldGeom.raycastTargets;
  const ox = state.rayOrigin.x;
  const oy = state.rayOrigin.y;
  const oz = state.rayOrigin.z;

  for (let i = 0; i < allTargets.length; i++) {
    const tgt = allTargets[i];
    const id = tgt.userData?.interactableId as string | undefined;
    if (!id) continue;
    const item = interactableById.get(id);
    if (!item || item.type === 'creaking_floor') continue;
    if (item.collected && item.type !== 'cabinet') continue;
    if (Math.abs((item.y ?? 0) - oy) > 3.6) continue;
    const dx = item.x - ox;
    const dz = item.z - oz;
    if (dx * dx + dz * dz > 25) continue;
    state.rayCandidates.push(tgt);
  }

  state.rayHits.length = 0;
  if (state.rayCandidates.length > 0) {
    state.raycaster.intersectObjects(state.rayCandidates, false, state.rayHits);
  }

  let chosenHit: THREE.Intersection | null = null;
  let chosenId: string | null = null;
  for (let i = 0; i < state.rayHits.length; i++) {
    const h = state.rayHits[i];
    const hid = h.object.userData?.interactableId as string | undefined;
    if (!hid) continue;
    const item = interactableById.get(hid);
    if (!item || item.type === 'creaking_floor') continue;
    if (item.collected && item.type !== 'cabinet') continue;
    const rootMesh = worldGeom.interactableMeshes.get(hid);
    if (rootMesh && !isHierarchyVisible(rootMesh)) continue;
    chosenHit = h;
    chosenId = hid;
    break;
  }

  const hx = chosenHit ? chosenHit.point.x : 0;
  const hy = chosenHit ? chosenHit.point.y : 0;
  const hz = chosenHit ? chosenHit.point.z : 0;
  const pointMovedSq =
    chosenId !== null && chosenHit !== null
      ? (hx - state.lastSentHx) ** 2 + (hy - state.lastSentHy) ** 2 + (hz - state.lastSentHz) ** 2
      : 0;

  if (force || chosenId !== state.lastSentHitId || pointMovedSq > 0.0064) {
    state.lastSentHitId = chosenId;
    state.lastSentHx = hx;
    state.lastSentHy = hy;
    state.lastSentHz = hz;
    postOut({
      type: 'raycastResult',
      hitId: chosenId,
      hx,
      hy,
      hz,
    });
  }
}

export function updateWorldAnimationsWorker(
  worldGeom: HospitalGeometryResult,
  dt: number,
  t: number,
  exitElectrified: boolean,
  generatorFueled: boolean,
  sparkOverride: number,
): void {
  for (const l of worldGeom.lockers.values()) {
    if (l.doorAutoCloseTimer > 0) {
      l.doorAutoCloseTimer -= dt;
      if (l.doorAutoCloseTimer <= 0) {
        l.doorAutoCloseTimer = 0;
        l.targetDoorAngle = 0;
      }
    }
    l.currentDoorAngle = THREE.MathUtils.damp(l.currentDoorAngle, l.targetDoorAngle, 18, dt);
    l.doorPivot.rotation.y = l.currentDoorAngle;
  }

  for (const d of worldGeom.doors.values()) {
    if (d.bashShake > 0) d.bashShake = Math.max(0, d.bashShake - dt * 5);
    d.currentAngle = THREE.MathUtils.damp(d.currentAngle, d.targetAngle, 10, dt);
    d.doorPivot.rotation.y =
      d.currentAngle + (d.bashShake > 0 ? Math.sin(t * 46) * 0.045 * d.bashShake : 0);
    applyDoorPadlockPose(d, dt, t);
  }

  for (const cab of worldGeom.cabinets.values()) {
    cab.currentOpen = THREE.MathUtils.damp(cab.currentOpen, cab.targetOpen, 11, dt);
    applyCabinetOpenPose(cab);
  }

  for (const ep of worldGeom.electricalPanels.values()) {
    ep.currentOpen = THREE.MathUtils.damp(ep.currentOpen, ep.targetOpen, 12, dt);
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

  if (worldGeom.generator && generatorFueled) {
    worldGeom.generator.flywheel.rotation.z += dt * 7.5;
  }

  if (exitElectrified && worldGeom.mainDoorElectricGroup?.visible) {
    const flickerBurst = Math.sin(t * 53.0) > 0.78 ? 1.75 : 0;
    if (worldGeom.mainDoorSparkMat) {
      worldGeom.mainDoorSparkMat.emissiveIntensity =
        sparkOverride >= 0
          ? sparkOverride
          : 1.45 + Math.abs(Math.sin(t * 19.0)) * 2.1 + flickerBurst;
    }
    if (worldGeom.exitIndicatorMat) {
      worldGeom.exitIndicatorMat.emissiveIntensity = 1.75 + Math.sin(t * 14.0) * 0.42;
    }
    const sparks = worldGeom.mainDoorSparks;
    for (let i = 0; i < sparks.length; i++) {
      const sp = sparks[i];
      const phase = (sp.userData.phase as number) || i * 2.1;
      const baseY = (sp.userData.baseY as number) || sp.position.y;
      sp.position.x = Math.sin(t * 6.2 + phase) * 0.94;
      sp.position.y = baseY + Math.cos(t * 14.0 + phase) * 0.045;
      sp.rotation.x += dt * 7.5;
      sp.rotation.y += dt * 9.5;
      const sc = 0.76 + Math.abs(Math.sin(t * 18.0 + phase)) * 0.45;
      sp.scale.setScalar(sc);
    }
    const wires = worldGeom.mainDoorWires;
    for (let i = 0; i < wires.length; i++) {
      const w = wires[i];
      const baseY = (w.userData.baseY as number) || w.position.y;
      const baseRz = (w.userData.baseRz as number) || 0;
      w.position.y = baseY + Math.sin(t * 32.0 + i * 1.9) * 0.008;
      w.rotation.z = baseRz + Math.cos(t * 24.0 + i * 2.3) * 0.014;
    }
  }

  const props = worldGeom.floatingProps;
  for (let i = 0; i < props.length; i++) {
    const prop = props[i];
    if (prop.parent?.visible !== false) {
      prop.rotation.y += dt * 1.3;
    }
  }

  const potionUniforms = worldGeom.potionLiquidUniforms;
  for (let i = 0; i < potionUniforms.length; i++) {
    potionUniforms[i].uTime.value = t;
  }

  updateAnimatedDecorEntries(worldGeom.animatedDecor, t);

  const exitAnchor = worldGeom.exitDoorPivot?.parent ?? null;
  worldGeom.particlePool.update(
    dt,
    exitAnchor,
    exitElectrified && Boolean(worldGeom.mainDoorElectricGroup?.visible),
  );
}
