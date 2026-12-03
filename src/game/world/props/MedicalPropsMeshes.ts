import * as THREE from 'three';
import type { SceneObjectRecord } from '../../../types/editor';
import type { InteractableItem } from '../../../types/game';
import { HorrorSurfaceMaterial } from '../../shaders/HorrorShaderEngine';
import { applyMetricBoxUVs } from '../MeshUvUtils';
import {
  enablePropsShadows,
  syncTriggerHitMesh,
  tagSceneObjectHierarchy,
  type Generator3D,
  type HitMeshEntry,
  type MorgueGlass3D,
  type PropsBuildContext,
  type Safe3D,
} from './PropsTypesAndGeos';

export function buildMorgueGlass3D(
  item: InteractableItem,
  ctx: PropsBuildContext,
  rec?: SceneObjectRecord,
): MorgueGlass3D {
  const { root, disposables, raycastTargets, interactableMeshes, sceneObjectGroups, triggerHitMeshes, mats } = ctx;
  const g = new THREE.Group();
  g.position.set(item.x, item.y ?? 0, item.z);
  g.rotation.y = item.facingAngle ?? 0;
  if (rec) {
    g.scale.set(rec.scale?.x ?? 1, rec.scale?.y ?? 1, rec.scale?.z ?? 1);
  }

  const pedGeo = applyMetricBoxUVs(new THREE.BoxGeometry(0.92, 0.96, 0.72), 1.15);
  const postGeo = new THREE.BoxGeometry(0.05, 0.72, 0.05);
  const glassGeo = new THREE.BoxGeometry(0.76, 0.64, 0.58);

  const ped = new THREE.Mesh(pedGeo, mats.lockerMat);
  ped.position.set(0, 0.48, 0);
  const topCap = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.7), mats.gripMat);
  topCap.position.set(0, 1.68, 0);

  g.add(ped, topCap);

  for (const sx of [-0.41, 0.41]) {
    for (const sz of [-0.31, 0.31]) {
      const post = new THREE.Mesh(postGeo, mats.steelMat);
      post.position.set(sx, 1.32, sz);
      g.add(post);
    }
  }

  const glassPane = new THREE.Mesh(glassGeo, mats.glassMat);
  glassPane.position.set(0, 1.32, 0);
  g.add(glassPane);

  const safeKeyInside = new THREE.Group();
  safeKeyInside.position.set(0, 1.24, 0);
  const ringGeo = new THREE.TorusGeometry(0.065, 0.015, 8, 16);
  const shaftGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.24, 8);
  shaftGeo.rotateZ(Math.PI / 2);
  const ring = new THREE.Mesh(ringGeo, mats.amberMat);
  ring.position.set(-0.1, 0, 0);
  const shaft = new THREE.Mesh(shaftGeo, mats.amberMat);
  shaft.position.set(0.05, 0, 0);
  safeKeyInside.add(ring, shaft);
  g.add(safeKeyInside);

  const brokenShards = new THREE.Group();
  brokenShards.visible = false;
  const shardGeo = new THREE.BoxGeometry(0.14, 0.02, 0.09);
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Mesh(shardGeo, mats.glassMat);
    s.position.set((i - 2.5) * 0.12, 0.98, ((i % 2) - 0.5) * 0.18);
    s.rotation.y = i * 0.6;
    brokenShards.add(s);
  }
  g.add(brokenShards);

  const hitGeo = new THREE.BoxGeometry(1.05, 1.85, 0.85);
  const hit = new THREE.Mesh(hitGeo, mats.invisibleHitMat);
  hit.position.set(0, 1.1, 0);
  hit.userData.interactableId = item.id;
  g.add(hit);
  raycastTargets.push(hit);

  const hitEntry: HitMeshEntry = { mesh: hit, baseSizeX: 1.05, baseSizeY: 1.85, baseSizeZ: 0.85 };
  triggerHitMeshes.set(item.id, hitEntry);
  if (rec) syncTriggerHitMesh(hitEntry, rec);

  disposables.push(pedGeo, postGeo, glassGeo, ringGeo, shaftGeo, shardGeo, hitGeo, topCap.geometry);
  enablePropsShadows(g, mats);
  tagSceneObjectHierarchy(g, item.id);
  root.add(g);
  interactableMeshes.set(item.id, g);
  sceneObjectGroups.set(item.id, g);

  return { group: g, glassPane, safeKeyInside, brokenShards };
}

export function buildBasementGenerator3D(
  x: number,
  y: number,
  z: number,
  ctx: PropsBuildContext,
  rec?: SceneObjectRecord,
): Generator3D {
  const { root, disposables, raycastTargets, interactableMeshes, sceneObjectGroups, triggerHitMeshes, mats } = ctx;
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rec?.yaw ?? 0;
  if (rec) {
    group.scale.set(rec.scale?.x ?? 1, rec.scale?.y ?? 1, rec.scale?.z ?? 1);
  }

  const plinthGeo = new THREE.BoxGeometry(2.55, 0.22, 1.28);
  const engineGeo = applyMetricBoxUVs(new THREE.BoxGeometry(1.85, 1.1, 0.96), 1.15);
  const tankGeo = new THREE.BoxGeometry(0.55, 0.44, 0.4);
  const batBayGeo = new THREE.BoxGeometry(0.42, 0.28, 0.34);
  const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.14, 16);
  wheelGeo.rotateX(Math.PI / 2);
  const pipeGeo = new THREE.CylinderGeometry(0.06, 0.06, 1.9, 10);

  const plinth = new THREE.Mesh(plinthGeo, mats.gripMat);
  plinth.position.set(0, 0.11, 0);
  const engine = new THREE.Mesh(engineGeo, mats.lockerMat);
  engine.position.set(-0.15, 0.77, 0);
  const exhaust = new THREE.Mesh(pipeGeo, mats.steelMat);
  exhaust.position.set(-0.92, 1.85, -0.2);

  const flywheel = new THREE.Mesh(wheelGeo, mats.steelMat);
  flywheel.position.set(0.85, 0.72, 0);

  const dieselVisual = new THREE.Mesh(tankGeo, mats.redMat);
  dieselVisual.position.set(-0.75, 1.48, 0.15);
  dieselVisual.visible = false;

  const batteryVisual = new THREE.Mesh(batBayGeo, mats.amberMat);
  batteryVisual.position.set(0.38, 1.42, 0.15);
  batteryVisual.visible = false;

  const powerLedMat = new HorrorSurfaceMaterial({
    globals: ctx.fogUniforms ?? undefined,
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 2.0,
  });
  const lightsLedMat = new HorrorSurfaceMaterial({
    globals: ctx.fogUniforms ?? undefined,
    color: 0x4ade80,
    emissive: 0x22c55e,
    emissiveIntensity: 2.0,
  });
  const btnGeo = new THREE.BoxGeometry(0.28, 0.28, 0.12);
  const panelGeo = new THREE.BoxGeometry(1.1, 0.55, 0.12);

  const panel = new THREE.Mesh(panelGeo, mats.gripMat);
  panel.position.set(0, 1.05, -0.52);

  const btnA = new THREE.Mesh(btnGeo, powerLedMat);
  btnA.position.set(-0.28, 1.05, -0.57);
  const btnB = new THREE.Mesh(btnGeo, lightsLedMat);
  btnB.position.set(0.28, 1.05, -0.57);

  group.add(plinth, engine, exhaust, flywheel, dieselVisual, batteryVisual, panel, btnA, btnB);

  const hitGeo = new THREE.BoxGeometry(0.85, 1.5, 0.9);
  const hitA = new THREE.Mesh(hitGeo, mats.invisibleHitMat);
  hitA.position.set(-0.52, 0.9, -0.35);
  hitA.userData.interactableId = 'gen_btn_power';

  const hitB = new THREE.Mesh(hitGeo, mats.invisibleHitMat);
  hitB.position.set(0.52, 0.9, -0.35);
  hitB.userData.interactableId = 'gen_btn_lights';

  group.add(hitA, hitB);
  raycastTargets.push(hitA, hitB);

  const ownerId = rec?.id ?? 'gen_btn_power';
  const hitEntryA: HitMeshEntry = { mesh: hitA, baseSizeX: 0.85, baseSizeY: 1.5, baseSizeZ: 0.9 };
  triggerHitMeshes.set(ownerId, hitEntryA);
  if (rec) syncTriggerHitMesh(hitEntryA, rec);

  disposables.push(
    plinthGeo,
    engineGeo,
    tankGeo,
    batBayGeo,
    wheelGeo,
    pipeGeo,
    btnGeo,
    panelGeo,
    hitGeo,
    powerLedMat,
    lightsLedMat,
  );
  enablePropsShadows(group, mats);
  tagSceneObjectHierarchy(group, ownerId);
  root.add(group);
  interactableMeshes.set(ownerId, group);
  sceneObjectGroups.set(ownerId, group);

  return {
    group,
    dieselVisual,
    batteryVisual,
    flywheel,
    powerLedMat,
    lightsLedMat,
  };
}

export function buildBasementSafe3D(
  item: InteractableItem,
  ctx: PropsBuildContext,
  rec?: SceneObjectRecord,
): Safe3D {
  const { root, disposables, raycastTargets, interactableMeshes, sceneObjectGroups, triggerHitMeshes, mats } = ctx;
  const group = new THREE.Group();
  group.position.set(item.x, item.y ?? 0, item.z);
  group.rotation.y = item.facingAngle ?? 0;
  if (rec) {
    group.scale.set(rec.scale?.x ?? 1, rec.scale?.y ?? 1, rec.scale?.z ?? 1);
  }

  const backGeo = new THREE.BoxGeometry(0.96, 1.18, 0.08);
  const sideGeo = new THREE.BoxGeometry(0.08, 1.18, 0.86);
  const capGeo = new THREE.BoxGeometry(0.96, 0.08, 0.86);
  const doorGeo = new THREE.BoxGeometry(0.82, 1.02, 0.08);
  const dialGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.06, 14);
  dialGeo.rotateX(Math.PI / 2);

  const back = new THREE.Mesh(backGeo, mats.gripMat);
  back.position.set(0, 0.59, 0.39);
  const left = new THREE.Mesh(sideGeo, mats.gripMat);
  left.position.set(-0.44, 0.59, 0);
  const right = new THREE.Mesh(sideGeo, mats.gripMat);
  right.position.set(0.44, 0.59, 0);
  const top = new THREE.Mesh(capGeo, mats.gripMat);
  top.position.set(0, 1.14, 0);
  const bot = new THREE.Mesh(capGeo, mats.gripMat);
  bot.position.set(0, 0.04, 0);
  group.add(back, left, right, top, bot);

  const doorPivot = new THREE.Group();
  doorPivot.position.set(-0.41, 0.59, -0.4);
  const door = new THREE.Mesh(doorGeo, mats.steelMat);
  door.position.set(0.41, 0, 0);
  const dial = new THREE.Mesh(dialGeo, mats.brassMat);
  dial.position.set(0.58, 0.06, -0.05);
  doorPivot.add(door, dial);
  group.add(doorPivot);

  const masterKeyVisual = new THREE.Group();
  masterKeyVisual.position.set(0, 0.45, 0);
  const ringGeo = new THREE.TorusGeometry(0.085, 0.02, 8, 16);
  const shaftGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.28, 8);
  shaftGeo.rotateZ(Math.PI / 2);
  const mkRing = new THREE.Mesh(ringGeo, mats.amberMat);
  mkRing.position.set(-0.12, 0, 0);
  const mkShaft = new THREE.Mesh(shaftGeo, mats.amberMat);
  mkShaft.position.set(0.06, 0, 0);
  masterKeyVisual.add(mkRing, mkShaft);
  group.add(masterKeyVisual);

  const hitGeo = new THREE.BoxGeometry(1.1, 1.35, 1.0);
  const hit = new THREE.Mesh(hitGeo, mats.invisibleHitMat);
  hit.position.set(0, 0.62, -0.1);
  hit.userData.interactableId = item.id;
  group.add(hit);
  raycastTargets.push(hit);

  const hitEntry: HitMeshEntry = { mesh: hit, baseSizeX: 1.1, baseSizeY: 1.35, baseSizeZ: 1.0 };
  triggerHitMeshes.set(item.id, hitEntry);
  if (rec) syncTriggerHitMesh(hitEntry, rec);

  disposables.push(backGeo, sideGeo, capGeo, doorGeo, dialGeo, ringGeo, shaftGeo, hitGeo);
  enablePropsShadows(group, mats);
  tagSceneObjectHierarchy(group, item.id);
  root.add(group);
  interactableMeshes.set(item.id, group);
  sceneObjectGroups.set(item.id, group);

  return {
    group,
    doorPivot,
    targetAngle: 0,
    currentAngle: 0,
    masterKeyVisual,
  };
}
